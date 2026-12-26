#!/usr/bin/env node
/**
 * VitePress 防崩溃 Markdown 预处理、脱敏硬门禁 & 自动侧边栏生成脚本。
 *
 * 特性：
 * 1. 仅在转义后文本与原文件不一致时写盘，严格保护文件 mtime 以命中 VitePress 增量编译缓存。
 * 2. 跳过 YAML frontmatter、围栏代码块（``` / ~~~）、行内代码（`...`）及 LaTeX 数学公式（$$...$$ / $...$）。
 * 3. 转义非白名单裸尖括号（如 <1000、List<String>、<username>）及正文中的 Vue Mustache {{ }}。
 * 4. 优先根据公开版 docs/.yuque_toc.json 生成侧边栏；当 sync_rules.json 指定 created_desc 时按创建时间逆序排列。
 * 5. 执行硬脱敏断言：扫描公开 docs 目录下的 Markdown 是否命中 scrub_keywords 或残留 yuque.com 链接，命中即非零退出中止构建！
 */

import fs from 'node:fs'
import path from 'node:path'

const REPO_ROOT = process.cwd()
const DOCS_DIR = path.join(REPO_ROOT, 'docs')
const VITEPRESS_DIR = path.join(DOCS_DIR, '.vitepress')
const SIDEBAR_PATH = path.join(VITEPRESS_DIR, 'sidebar.json')
const TOC_PATH = path.join(DOCS_DIR, '.yuque_toc.json')
const RULES_PATH = path.join(REPO_ROOT, 'sync_rules.json')

const SAFE_HTML_TAGS = new Set([
  'a', 'abbr', 'b', 'blockquote', 'br', 'caption', 'code', 'col', 'colgroup',
  'dd', 'del', 'details', 'div', 'dl', 'dt', 'em', 'figcaption', 'figure',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'img', 'ins', 'kbd', 'li',
  'mark', 'ol', 'p', 'pre', 'q', 'samp', 'small', 'span', 'strong', 'sub',
  'summary', 'sup', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'u',
  'ul', 'var', 'wbr', 'video', 'source', 'audio', 'iframe'
])

const IGNORED_DIRS = new Set(['.vitepress', 'node_modules', 'img', 'assets', '.sync_runtime'])

function loadGithubRules() {
  if (!fs.existsSync(RULES_PATH)) return {}
  try {
    const parsed = JSON.parse(fs.readFileSync(RULES_PATH, 'utf8'))
    return parsed.github || {}
  } catch (err) {
    console.warn(`[prepare_vitepress] 读取 sync_rules.json 失败: ${err.message}`)
    return {}
  }
}

function escapeAngleBracketsAndMustache(segment) {
  const commentParts = segment.split(/(<!--[\s\S]*?-->)/g)
  for (let i = 0; i < commentParts.length; i++) {
    const part = commentParts[i]
    if (part.startsWith('<!--') && part.endsWith('-->')) continue

    let out = part
      .replace(/\\?\{\\?\{/g, '&#123;&#123;')
      .replace(/\\?\}\\?\}/g, '&#125;&#125;')
      .replace(/\{\{/g, '&#123;&#123;')
      .replace(/\}\}/g, '&#125;&#125;')

    out = out.replace(/<(\/?)([A-Za-z][A-Za-z0-9-]*)([^<>]*?)(\/?)>/g, (full, slash, tag, attrs, selfClose) => {
      const lower = tag.toLowerCase()
      if (SAFE_HTML_TAGS.has(lower)) {
        return full
      }
      if (!slash && (lower === 'http' || lower === 'https' || lower === 'mailto') && attrs.startsWith(':')) {
        return full
      }
      if (!slash && /^@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(attrs.trim()) && !selfClose) {
        return full
      }
      return `&lt;${slash}${tag}${attrs}${selfClose}&gt;`
    })

    out = out.replace(/<(?=\s|\d|=|!|[_\u4e00-\u9fa5])/g, '&lt;')
    commentParts[i] = out
  }
  return commentParts.join('')
}

function safeLatexBraces(tex) {
  // 防止 LaTeX 中的 {{ }} 被 Vue 误判为插值表达式，并避免 </ 触发 markdown-it-mathjax3 的 HandlerList 异常
  let out = tex
  while (out.includes('{{') || out.includes('}}')) {
    out = out.replace(/\{\{/g, '{ {').replace(/\}\}/g, '} }')
  }
  out = out.replace(/<\//g, '\\lt /')
  return out
}

function processInlineCodeAndMath(line) {
  let result = ''
  let i = 0
  let buf = ''
  const n = line.length

  while (i < n) {
    // 跳过行内代码 `...`
    if (line[i] === '`') {
      if (buf) {
        result += escapeAngleBracketsAndMustache(buf)
        buf = ''
      }
      let tickEnd = i
      while (tickEnd < n && line[tickEnd] === '`') tickEnd++
      const ticks = line.slice(i, tickEnd)
      const closeIdx = line.indexOf(ticks, tickEnd)
      if (closeIdx !== -1) {
        result += line.slice(i, closeIdx + ticks.length)
        i = closeIdx + ticks.length
        continue
      }
      result += ticks
      i = tickEnd
      continue
    }

    // 处理单行块公式 $$...$$ 与行内公式 $...$（去内侧空格以便 mathjax3 识别 + 防 Vue {{ }} 冲突）
    if (line[i] === '$' && (i === 0 || line[i - 1] !== '\\')) {
      const isDouble = (i + 1 < n && line[i + 1] === '$')
      const delim = isDouble ? '$$' : '$'
      const startSearch = i + delim.length
      let closeIdx = line.indexOf(delim, startSearch)
      while (closeIdx !== -1 && line[closeIdx - 1] === '\\') {
        closeIdx = line.indexOf(delim, closeIdx + delim.length)
      }
      if (closeIdx !== -1) {
        const innerRaw = line.slice(startSearch, closeIdx)
        const innerTrim = innerRaw.trim()
        if (innerTrim.length > 0) {
          if (buf) {
            result += escapeAngleBracketsAndMustache(buf)
            buf = ''
          }
          const safeInner = safeLatexBraces(isDouble ? innerRaw : innerTrim)
          result += `${delim}${safeInner}${delim}`
          i = closeIdx + delim.length
          continue
        }
      }
    }

    buf += line[i]
    i++
  }

  if (buf) {
    result += escapeAngleBracketsAndMustache(buf)
  }
  return result
}

function sanitizeMarkdown(content) {
  const eol = content.includes('\r\n') ? '\r\n' : '\n'
  const lines = content.split(/\r?\n/)
  const out = []

  let i = 0
  if (lines.length > 0 && lines[0].trim() === '---') {
    out.push(lines[0])
    i = 1
    while (i < lines.length) {
      const fmLine = lines[i]
      // 净化旧博客 frontmatter 中的不间断空格（\u00a0），防止 VitePress YAML 解析失败
      out.push(fmLine.replace(/\u00a0/g, ' '))
      if (fmLine.trim() === '---' || fmLine.trim() === '...') {
        i++
        break
      }
      i++
    }
  }

  let inFence = false
  let fenceChar = ''
  let fenceLen = 0
  let inDisplayMath = false

  for (; i < lines.length; i++) {
    const line = lines[i]

    if (!inDisplayMath) {
      const fenceMatch = line.match(/^\s{0,3}(`{3,}|~{3,})/)
      if (fenceMatch) {
        const marker = fenceMatch[1]
        if (!inFence) {
          inFence = true
          fenceChar = marker[0]
          fenceLen = marker.length
        } else if (marker[0] === fenceChar && marker.length >= fenceLen && /^\s*$/.test(line.slice(fenceMatch[0].length))) {
          inFence = false
          fenceChar = ''
          fenceLen = 0
        }
        out.push(line)
        continue
      }
    }

    if (inFence) {
      out.push(line)
      continue
    }

    const trimmed = line.trim()
    if (inDisplayMath) {
      out.push(safeLatexBraces(line))
      if (trimmed.includes('$$')) {
        inDisplayMath = false
      }
      continue
    }
    if (trimmed === '$$') {
      inDisplayMath = true
      out.push(line)
      continue
    }
    if (trimmed.startsWith('$$') && trimmed.slice(2).indexOf('$$') === -1) {
      inDisplayMath = true
      out.push(safeLatexBraces(line))
      continue
    }

    out.push(processInlineCodeAndMath(line))
  }

  return out.join(eol)
}

function stripCodeForLinkScan(content) {
  const lines = content.split(/\r?\n/)
  const out = []
  let inFence = false
  let fenceChar = ''
  let fenceLen = 0
  for (const line of lines) {
    const fm = line.match(/^\s{0,3}(`{3,}|~{3,})/)
    if (fm) {
      const marker = fm[1]
      if (!inFence) {
        inFence = true
        fenceChar = marker[0]
        fenceLen = marker.length
      } else if (marker[0] === fenceChar && marker.length >= fenceLen && /^\s*$/.test(line.slice(fm[0].length))) {
        inFence = false
      }
      continue
    }
    if (!inFence) {
      out.push(line.replace(/`[^`\n]+`/g, ''))
    }
  }
  return out.join('\n')
}

function assertPublicClean(mdFiles, ghRules) {
  const scrubKeywords = Array.isArray(ghRules.scrub_keywords) ? ghRules.scrub_keywords.filter(Boolean) : []
  const blockYuque = Boolean(ghRules.block_yuque_links)
  if (scrubKeywords.length === 0 && !blockYuque) return

  const violations = []
  for (const filePath of mdFiles) {
    const rel = path.relative(REPO_ROOT, filePath).split(path.sep).join('/')
    const content = fs.readFileSync(filePath, 'utf8')
    for (const kw of scrubKeywords) {
      if (content.includes(kw)) {
        violations.push(`${rel}: 命中脱敏禁用词「${kw}」`)
      }
    }
    if (blockYuque && stripCodeForLinkScan(content).toLowerCase().includes('yuque.com')) {
      violations.push(`${rel}: 残留语雀链接 (yuque.com)`)
    }
  }
  if (violations.length > 0) {
    console.error('[prepare_vitepress] 脱敏硬门禁未通过，已中止构建：')
    for (const v of violations.slice(0, 20)) {
      console.error(`  - ${v}`)
    }
    process.exit(1)
  }
}

function walkMarkdownFiles(dir, result = []) {
  if (!fs.existsSync(dir)) return result
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const ent of entries) {
    if (ent.name.startsWith('.')) continue
    if (ent.isDirectory()) {
      if (IGNORED_DIRS.has(ent.name)) continue
      walkMarkdownFiles(path.join(dir, ent.name), result)
    } else if (ent.isFile() && ent.name.endsWith('.md')) {
      const fullPath = path.join(dir, ent.name)
      const relFromDocs = path.relative(DOCS_DIR, fullPath).split(path.sep).join('/')
      if (relFromDocs === 'index.md') continue
      result.push(fullPath)
    }
  }
  return result
}

function toVitePressLink(relFromRepo) {
  const withoutDocs = relFromRepo.replace(/^docs\//, '').replace(/\.md$/i, '')
  const encoded = withoutDocs
    .split('/')
    .map((seg) => encodeURI(seg))
    .join('/')
  return `/${encoded}`
}

function buildSidebarFromToc(tocData, sortOrder) {
  const entries = (tocData.entries || []).slice()
  if (sortOrder === 'created_desc') {
    entries.sort((a, b) => {
      if (a.node_kind === 'doc' && b.node_kind === 'doc') {
        const da = a.yuque_created_at || ''
        const db = b.yuque_created_at || ''
        if (da && db && da !== db) return db.localeCompare(da)
        if (da && !db) return -1
        if (!da && db) return 1
      }
      return (a.order ?? 0) - (b.order ?? 0)
    })
  } else {
    entries.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  }

  const childrenMap = new Map()
  const coveredRelPaths = new Set()

  for (const e of entries) {
    const p = e.parent_key || ''
    if (!childrenMap.has(p)) childrenMap.set(p, [])
    childrenMap.get(p).push(e)
    if (e.node_kind === 'doc' && e.rel_path) {
      coveredRelPaths.add(e.rel_path)
    }
  }

  function buildNode(entry) {
    const kids = (childrenMap.get(entry.key) || [])
      .map(buildNode)
      .filter(Boolean)

    if (entry.node_kind === 'doc') {
      const fullPath = path.join(REPO_ROOT, entry.rel_path)
      if (!fs.existsSync(fullPath)) {
        if (kids.length === 0) return null
        return { text: entry.title, collapsed: false, items: kids }
      }
      const item = {
        text: entry.title,
        link: toVitePressLink(entry.rel_path)
      }
      if (kids.length > 0) {
        item.collapsed = false
        item.items = kids
      }
      return item
    }

    if (kids.length === 0) return null
    return {
      text: entry.title,
      collapsed: entry.depth >= 2,
      items: kids
    }
  }

  const roots = (childrenMap.get('') || [])
    .map(buildNode)
    .filter(Boolean)

  return { sidebar: roots, coveredRelPaths }
}

function buildSidebarFromFs(dir, relPrefix = '') {
  if (!fs.existsSync(dir)) return []
  const items = []
  const entries = fs.readdirSync(dir, { withFileTypes: true })
    .filter((ent) => !ent.name.startsWith('.') && !(ent.isDirectory() && IGNORED_DIRS.has(ent.name)))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }))

  for (const ent of entries) {
    const full = path.join(dir, ent.name)
    const rel = relPrefix ? `${relPrefix}/${ent.name}` : ent.name
    if (ent.isDirectory()) {
      const kids = buildSidebarFromFs(full, rel)
      if (kids.length > 0) {
        items.push({
          text: ent.name,
          collapsed: relPrefix !== '',
          items: kids
        })
      }
    } else if (ent.isFile() && ent.name.endsWith('.md') && rel !== 'index.md') {
      items.push({
        text: ent.name.replace(/\.md$/i, ''),
        link: toVitePressLink(`docs/${rel}`)
      })
    }
  }
  return items
}

function main() {
  if (!fs.existsSync(DOCS_DIR)) {
    console.error(`[prepare_vitepress] 未找到目录: ${DOCS_DIR}`)
    process.exit(1)
  }

  const ghRules = loadGithubRules()
  const mdFiles = walkMarkdownFiles(DOCS_DIR)

  // 1. 脱敏硬门禁前置拦截
  assertPublicClean(mdFiles, ghRules)

  // 2. 按需转义 Markdown（保护 mtime 与数学公式）
  let updatedCount = 0
  for (const filePath of mdFiles) {
    const original = fs.readFileSync(filePath, 'utf8')
    const sanitized = sanitizeMarkdown(original)
    if (sanitized !== original) {
      fs.writeFileSync(filePath, sanitized, 'utf8')
      updatedCount++
    }
  }

  // 3. 生成侧边栏
  let sidebar = []
  let covered = new Set()
  if (fs.existsSync(TOC_PATH)) {
    try {
      const tocData = JSON.parse(fs.readFileSync(TOC_PATH, 'utf8'))
      const built = buildSidebarFromToc(tocData, ghRules.sort_order || '')
      sidebar = built.sidebar
      covered = built.coveredRelPaths
    } catch (err) {
      console.warn(`[prepare_vitepress] 解析 .yuque_toc.json 失败，回退目录扫描: ${err.message}`)
      sidebar = buildSidebarFromFs(DOCS_DIR)
    }
  } else {
    sidebar = buildSidebarFromFs(DOCS_DIR)
  }

  if (covered.size > 0) {
    const extras = []
    for (const filePath of mdFiles) {
      const relFromRepo = path.relative(REPO_ROOT, filePath).split(path.sep).join('/')
      if (!covered.has(relFromRepo)) {
        extras.push({
          text: path.basename(filePath, '.md'),
          link: toVitePressLink(relFromRepo)
        })
      }
    }
    if (extras.length > 0) {
      extras.sort((a, b) => a.text.localeCompare(b.text, 'zh-CN', { numeric: true }))
      sidebar.push({ text: '其他文档', collapsed: true, items: extras })
    }
  }

  // 4. 仅在侧边栏变化时写入，保护 mtime
  fs.mkdirSync(VITEPRESS_DIR, { recursive: true })
  const nextJson = JSON.stringify(sidebar, null, 2) + '\n'
  let sidebarUpdated = false
  if (!fs.existsSync(SIDEBAR_PATH) || fs.readFileSync(SIDEBAR_PATH, 'utf8') !== nextJson) {
    fs.writeFileSync(SIDEBAR_PATH, nextJson, 'utf8')
    sidebarUpdated = true
  }

  console.log(
    `[prepare_vitepress] 扫描 ${mdFiles.length} 篇公开 Markdown（脱敏门禁通过），按需覆写 ${updatedCount} 篇，侧边栏${sidebarUpdated ? '已更新' : '未变化（保 mtime）'}。`
  )
}

main()
