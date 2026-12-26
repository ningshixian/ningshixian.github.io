import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitepress'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const sidebarPath = path.join(__dirname, 'sidebar.json')

let sidebar = []
if (fs.existsSync(sidebarPath)) {
  try {
    sidebar = JSON.parse(fs.readFileSync(sidebarPath, 'utf8'))
  } catch (err) {
    console.warn('[vitepress] 读取 sidebar.json 失败，使用空侧边栏:', err.message)
  }
}

export default defineConfig({
  lang: 'zh-CN',
  title: 'Ningshixian Notes',
  description: '由语雀自动同步与永久备份的个人知识库',
  ignoreDeadLinks: true,
  lastUpdated: true,
  markdown: {
    math: true,
    attrs: {
      disable: true
    }
  },

  // 避免隐藏文件或临时状态进入构建
  srcExclude: ['**/.*'],

  themeConfig: {
    nav: [
      { text: '首页', link: '/' },
      ...(() => {
        const findFirstLink = (nodes) => {
          for (const n of nodes || []) {
            if (n.link) return n.link
            const nested = findFirstLink(n.items)
            if (nested) return nested
          }
          return null
        }
        const first = findFirstLink(sidebar)
        return first ? [{ text: '知识库', link: first }] : []
      })()
    ],
    sidebar,
    search: {
      provider: 'local',
      options: {
        translations: {
          button: {
            buttonText: '搜索文档',
            buttonAriaLabel: '搜索文档'
          },
          modal: {
            noResultsText: '未找到相关内容',
            resetButtonTitle: '清除搜索条件',
            footer: {
              selectText: '选择',
              navigateText: '切换',
              closeText: '关闭'
            }
          }
        }
      }
    },
    outline: {
      level: [2, 3],
      label: '本页目录'
    },
    docFooter: {
      prev: '上一篇',
      next: '下一篇'
    },
    lastUpdated: {
      text: '最近更新'
    },
    returnToTopLabel: '返回顶部',
    sidebarMenuLabel: '目录',
    darkModeSwitchLabel: '外观',
    socialLinks: [
      { icon: 'github', link: 'https://github.com/ningshixian/ningshixian.github.io' }
    ]
  }
})
