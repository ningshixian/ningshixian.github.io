import{_ as n,o as a,c as i,a4 as p}from"./chunks/framework.CDVCf0yS.js";const l="/assets/01cbfb90b567634e.CfBZgcQK.png",e="/assets/6c1ea9994a504089.3LXIRnDg.png",t="/assets/4d6dc7ab9c816587.Cau-o4My.png",h="/assets/15b6b7106ad517d0.vrJ_1htQ.png",F=JSON.parse('{"title":"day13-BFS +DFS 算法","description":"","frontmatter":{},"headers":[],"relativePath":"21 天算法挑战/day13-BFS +DFS 算法.md","filePath":"21 天算法挑战/day13-BFS +DFS 算法.md"}'),k={name:"21 天算法挑战/day13-BFS +DFS 算法.md"};function r(d,s,c,o,g,E){return a(),i("div",null,[...s[0]||(s[0]=[p(`<h1 id="day13-bfs-dfs-算法" tabindex="-1">day13-BFS +DFS 算法 <a class="header-anchor" href="#day13-bfs-dfs-算法" aria-label="Permalink to &quot;day13-BFS +DFS 算法&quot;">​</a></h1><h2 id="dfs-回溯算法" tabindex="-1">DFS/回溯算法 <a class="header-anchor" href="#dfs-回溯算法" aria-label="Permalink to &quot;DFS/回溯算法&quot;">​</a></h2><p><strong>其实回溯算法和我们常说的 DFS 算法基本可以认为是同一种算法</strong></p><p>抽象地说，解决一个回溯问题，实际上就是遍历一棵决策树的过程，树的每个叶子节点存放着一个合法答案。你把整棵树遍历一遍，把叶子节点上的答案都收集起来，就能得到所有的合法答案。</p><p>代码方面，回溯算法的框架：</p><div class="language-python vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">python</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">result </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> []</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">def</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> backtrack</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(路径, 选择列表):</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    if</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> 满足结束条件:</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        result.add(路径)</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        return</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    for</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> 选择 </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">in</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> 选择列表:</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        做选择</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        backtrack(路径, 选择列表)</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        撤销选择</span></span></code></pre></div><p>其核心就是 for 循环里面的递归，在递归调用之前「做选择」，在递归调用之后「撤销选择」，特别简单。</p><p>什么叫做选择和撤销选择呢，这个框架的底层原理是什么呢？下面我们就通过「全排列」这个问题来解开之前的疑惑，详细探究一下其中的奥妙！</p><h3 id="岛屿问题" tabindex="-1">岛屿问题 <a class="header-anchor" href="#岛屿问题" aria-label="Permalink to &quot;岛屿问题&quot;">​</a></h3><p>给定一个由 &#39;1&#39;（陆地）和 &#39;0&#39;（水）组成的的二维网格，计算岛屿的数量。一个岛被水包围，并且它是通过水平方向或垂直方向上相邻的陆地连接而成的。</p><p>示例 1：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>输入：grid = [</span></span>
<span class="line"><span>  [&#39;1&#39;,&#39;1&#39;,&#39;1&#39;,&#39;1&#39;,&#39;0&#39;],</span></span>
<span class="line"><span>  [&#39;1&#39;,&#39;1&#39;,&#39;0&#39;,&#39;1&#39;,&#39;0&#39;],</span></span>
<span class="line"><span>  [&#39;1&#39;,&#39;1&#39;,&#39;0&#39;,&#39;0&#39;,&#39;0&#39;],</span></span>
<span class="line"><span>  [&#39;0&#39;,&#39;0&#39;,&#39;0&#39;,&#39;0&#39;,&#39;0&#39;]</span></span>
<span class="line"><span>]</span></span>
<span class="line"><span>输出：1</span></span></code></pre></div><p>示例 2：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>输入：grid = [</span></span>
<span class="line"><span>  [&#39;1&#39;,&#39;1&#39;,&#39;0&#39;,&#39;0&#39;,&#39;0&#39;],</span></span>
<span class="line"><span>  [&#39;1&#39;,&#39;1&#39;,&#39;0&#39;,&#39;0&#39;,&#39;0&#39;],</span></span>
<span class="line"><span>  [&#39;0&#39;,&#39;0&#39;,&#39;1&#39;,&#39;0&#39;,&#39;0&#39;],</span></span>
<span class="line"><span>  [&#39;0&#39;,&#39;0&#39;,&#39;0&#39;,&#39;1&#39;,&#39;1&#39;]</span></span>
<span class="line"><span>]</span></span>
<span class="line"><span>输出：3</span></span></code></pre></div><p>注意点：</p><ol><li>无论DFS还是BFS，在涉及到图中上下左右搜索的问题时，一般都要建立方向数组，表示向四个方向依次遍历（dx = [-1,1,0,0]、dy = [0,0,-1,1]）</li><li>python中的可变对象和不可变对象传值问题。list、dict为可变对象，作为参数传递时，对象位置不发生改变。string、tuple以及int为不可变对象。</li></ol><h3 id="dfs算法思路" tabindex="-1">DFS算法思路 <a class="header-anchor" href="#dfs算法思路" aria-label="Permalink to &quot;DFS算法思路&quot;">​</a></h3><p>我们可以将二维网格看成一个无向图，竖直或水平相邻的 1 之间有边相连。</p><p>为了求出岛屿的数量，我们可以扫描整个二维网格。<mark>如果一个位置为 1，则以其为起始节点开始进行深度优先搜索。</mark>在深度优先搜索的过程中，每个搜索到的 1 都会被重新标记为 0。</p><p>最终岛屿的数量就是我们进行深度优先搜索的次数。</p><div class="language-python vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">python</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">class</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> Solution</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">object</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">):</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    def</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> numIslands</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(self, grid):</span></span>
<span class="line"><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">        &quot;&quot;&quot;</span></span>
<span class="line"><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">        :type grid: List[List[str]]</span></span>
<span class="line"><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">        :rtype: int</span></span>
<span class="line"><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">        &quot;&quot;&quot;</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        res </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> 0</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        if</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> len</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(grid) </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">==</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> 0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">:</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">            return</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> res</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        m </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> len</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(grid)</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        n </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> len</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(grid[</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">])</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        mark </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> [[</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">] </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">*</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> n </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">for</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> i </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">in</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> range</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(m)]</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        for</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> i </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">in</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> range</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(m):</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">            for</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> j </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">in</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> range</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(n):</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">                if</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> mark[i][j] </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">==</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> 0</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> and</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> grid[i][j] </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">==</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> &#39;1&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">:</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">                    self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.dfs(mark, grid, i, j)</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">                    res </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">+=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> 1</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        return</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> res</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">    # 深度优先搜索:时间优于宽度优先搜索</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    def</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> dfs</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(self, mark, grid, x, y):</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        mark[x][y] </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> 1</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        dx </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> [</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">1</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">, </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">1</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">, </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">, </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">]  </span><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;"># 方向数组</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        dy </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> [</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">, </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">, </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">1</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">, </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">1</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">]</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        m </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> len</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(grid)</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        n </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> len</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(grid[</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">])</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">        # 遍历上下左右四个方向</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        for</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> i </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">in</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> range</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">4</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">):</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">            newx </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> dx[i] </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">+</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> x</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">            newy </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> dy[i] </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">+</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> y</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">            if</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> newx </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">&lt;</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> 0</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> or</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> newx </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">&gt;=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> m </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">or</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> newy </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">&gt;=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> n </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">or</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> newy </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">&lt;</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> 0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">:</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">                continue</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">            if</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> mark[newx][newy] </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">==</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> 0</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> and</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> grid[newx][newy] </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">==</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> &#39;1&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">:</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">                self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.dfs(mark, grid, newx, newy)</span></span>
<span class="line"></span>
<span class="line"></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">s </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> Solution()</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">nums </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> [[</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;1&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;1&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">],[</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;1&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;1&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">],[</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;1&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;">&#39;1&#39;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">]]</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">print</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(s.numIslands(nums))</span></span></code></pre></div><h2 id="bfs-算法框架套路详解" tabindex="-1">BFS 算法框架套路详解 <a class="header-anchor" href="#bfs-算法框架套路详解" aria-label="Permalink to &quot;BFS 算法框架套路详解&quot;">​</a></h2><p>BFS（Breadth-First-Search），BFS同样属于暴力搜索算法，常常使用队列（先进先出）的数据结构来辅助实现。在python中，可以使用堆栈（pop（0））的性质进行实现。BFS是从源节点开始，沿着树(图)的宽度遍历树(图)的节点。将未被访问的节点依次压入队列，再依次读取进行遍历，直到队列为空，所有节点均被访问，算法终止。</p><p>BFS 相对 DFS 的最主要的区别是：<strong>BFS 找到的路径一定是最短的，但代价就是空间复杂度可能比 DFS 大很多</strong>，至于为什么，我们后面介绍了框架就很容易看出来了。</p><p>本文就由浅入深写两道 BFS 的典型题目，分别是「二叉树的最小高度」和「打开密码锁的最少步数」，手把手教你怎么写 BFS 算法。</p><h3 id="一、算法框架" tabindex="-1">一、算法框架 <a class="header-anchor" href="#一、算法框架" aria-label="Permalink to &quot;一、算法框架&quot;">​</a></h3><p>要说框架的话，我们先举例一下 BFS 出现的常见场景好吧，<strong>问题的本质就是让你在一幅「图」中找到从起点</strong> <code>**start**</code> <strong>到终点</strong> <code>**target**</code> <strong>的最近距离，这个例子听起来很枯燥，但是 BFS 算法问题其实都是在干这个事儿</strong>，把枯燥的本质搞清楚了，再去欣赏各种问题的包装才能胸有成竹嘛。</p><p>这个广义的描述可以有各种变体，比如走迷宫，有的格子是围墙不能走，从起点到终点的最短距离是多少？如果这个迷宫带「传送门」可以瞬间传送呢？</p><p>再比如说两个单词，要求你通过某些替换，把其中一个变成另一个，每次只能替换一个字符，最少要替换几次</p><p>再比如说连连看游戏，两个方块消除的条件不仅仅是图案相同，还得保证两个方块之间的最短连线不能多于两个拐点。你玩连连看，点击两个坐标，游戏是如何判断它俩的最短连线有几个拐点的？</p><p>再比如……</p><p>净整些花里胡哨的，这些问题都没啥奇技淫巧，本质上就是一幅「图」，让你从一个起点，走到终点，问最短路径。这就是 BFS 的本质，框架搞清楚了直接默写就好。</p><p>记住下面这个框架就 OK 了：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>// 计算从起点 start 到终点 target 的最近距离</span></span>
<span class="line"><span>int BFS(Node start, Node target) {</span></span>
<span class="line"><span>    Queue‹Node› q; // 核心数据结构</span></span>
<span class="line"><span>    Set‹Node› visited; // 避免走回头路</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    q.offer(start); // 将起点加入队列</span></span>
<span class="line"><span>    visited.add(start);</span></span>
<span class="line"><span>    int step = 0; // 记录扩散的步数</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    while (q not empty) {</span></span>
<span class="line"><span>        int sz = q.size();</span></span>
<span class="line"><span>        /* 将当前队列中的所有节点向四周扩散 */</span></span>
<span class="line"><span>        for (int i = 0; i ‹ sz; i++) {</span></span>
<span class="line"><span>            Node cur = q.poll();</span></span>
<span class="line"><span>            /* 划重点：这里判断是否到达终点 */</span></span>
<span class="line"><span>            if (cur is target)</span></span>
<span class="line"><span>                return step;</span></span>
<span class="line"><span>            /* 将 cur 的相邻节点加入队列 */</span></span>
<span class="line"><span>            for (Node x : cur.adj())</span></span>
<span class="line"><span>                if (x not in visited) {</span></span>
<span class="line"><span>                    q.offer(x);</span></span>
<span class="line"><span>                    visited.add(x);</span></span>
<span class="line"><span>                }</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        /* 划重点：更新步数在这里 */</span></span>
<span class="line"><span>        step++;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>队列 <code>q</code> 就不说了，BFS 的核心数据结构；<code>cur.adj()</code> 泛指 <code>cur</code> 相邻的节点，比如说二维数组中，<code>cur</code> 上下左右四面的位置就是相邻节点；<code>visited</code> 的主要作用是防止走回头路，大部分时候都是必须的，但是像一般的二叉树结构，没有子节点到父节点的指针，不会走回头路就不需要 <code>visited</code>。</p><h3 id="二、二叉树的最小高度" tabindex="-1">二、二叉树的最小高度 <a class="header-anchor" href="#二、二叉树的最小高度" aria-label="Permalink to &quot;二、二叉树的最小高度&quot;">​</a></h3><p>先来个简单的问题实践一下 BFS 框架吧，判断一棵二叉树的<strong>最小</strong>高度，这也是 LeetCode 第 111 题，看一下题目：</p><p><img src="`+l+`" alt=""></p><p>怎么套到 BFS 的框架里呢？首先明确一下起点 <code>start</code> 和终点 <code>target</code> 是什么，怎么判断到达了终点？</p><p><strong>显然起点就是</strong> <code>**root**</code> <strong>根节点，终点就是最靠近根节点的那个「叶子节点」嘛</strong>，叶子节点就是两个子节点都是 <code>null</code> 的节点：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>if (cur.left == null &amp;&amp; cur.right == null) </span></span>
<span class="line"><span>    // 到达叶子节点</span></span></code></pre></div><p>那么，按照我们上述的框架稍加改造来写解法即可：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>int minDepth(TreeNode root) {</span></span>
<span class="line"><span>    if (root == null) return 0;</span></span>
<span class="line"><span>    Queue‹TreeNode› q = new LinkedList‹›();</span></span>
<span class="line"><span>    q.offer(root);</span></span>
<span class="line"><span>    // root 本身就是一层，depth 初始化为 1</span></span>
<span class="line"><span>    int depth = 1;</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    while (!q.isEmpty()) {</span></span>
<span class="line"><span>        int sz = q.size();</span></span>
<span class="line"><span>        /* 将当前队列中的所有节点向四周扩散 */</span></span>
<span class="line"><span>        for (int i = 0; i ‹ sz; i++) {</span></span>
<span class="line"><span>            TreeNode cur = q.poll();</span></span>
<span class="line"><span>            /* 判断是否到达终点 */</span></span>
<span class="line"><span>            if (cur.left == null &amp;&amp; cur.right == null) </span></span>
<span class="line"><span>                return depth;</span></span>
<span class="line"><span>            /* 将 cur 的相邻节点加入队列 */</span></span>
<span class="line"><span>            if (cur.left != null)</span></span>
<span class="line"><span>                q.offer(cur.left);</span></span>
<span class="line"><span>            if (cur.right != null) </span></span>
<span class="line"><span>                q.offer(cur.right);</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        /* 这里增加步数 */</span></span>
<span class="line"><span>        depth++;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    return depth;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>二叉树是很简单的数据结构，我想上述代码你应该可以理解的吧，其实其他复杂问题都是这个框架的变形，再探讨复杂问题之前，我们解答两个问题：</p><p><strong>1、为什么 BFS 可以找到最短距离，DFS 不行吗</strong>？</p><p>首先，你看 BFS 的逻辑，<code>depth</code> 每增加一次，队列中的所有节点都向前迈一步，这保证了第一次到达终点的时候，走的步数是最少的</p><p>DFS 不能找最短路径吗？其实也是可以的，但是时间复杂度相对高很多。你想啊，DFS 实际上是靠递归的堆栈记录走过的路径，你要找到最短路径，肯定得把二叉树中所有树杈都探索完才能对比出最短的路径有多长对不对？而 BFS 借助队列做到一次一步「齐头并进」，是可以在不遍历完整棵树的条件下找到最短距离的。</p><p>形象点说，DFS 是线，BFS 是面；DFS 是单打独斗，BFS 是集体行动。这个应该比较容易理解吧。</p><p><strong>2、既然 BFS 那么好，为啥 DFS 还要存在</strong>？</p><p>BFS 可以找到最短距离，但是空间复杂度高，而 DFS 的空间复杂度较低。</p><p>还是拿刚才我们处理二叉树问题的例子，假设给你的这个二叉树是满二叉树，节点数为 <code>N</code>，对于 DFS 算法来说，空间复杂度无非就是递归堆栈，最坏情况下顶多就是树的高度，也就是 <code>O(logN)</code>。</p><p>但是你想想 BFS 算法，队列中每次都会储存着二叉树一层的节点，这样的话最坏情况下空间复杂度应该是树的最底层节点的数量，也就是 <code>N/2</code>，用 Big O 表示的话也就是 <code>O(N)</code>。</p><p>由此观之，BFS 还是有代价的，一般来说在找最短路径的时候使用 BFS，其他时候还是 DFS 使用得多一些（主要是递归代码好写）。</p><p>好了，现在你对 BFS 了解得足够多了，下面来一道难一点的题目，深化一下框架的理解吧。</p><h3 id="三、解开密码锁的最少次数" tabindex="-1">三、解开密码锁的最少次数 <a class="header-anchor" href="#三、解开密码锁的最少次数" aria-label="Permalink to &quot;三、解开密码锁的最少次数&quot;">​</a></h3><p>这道 LeetCode 题目是第 752 题，比较有意思：</p><p><img src="`+e+`" alt=""></p><p>题目中描述的就是我们生活中常见的那种密码锁，若果没有任何约束，最少的拨动次数很好算，就像我们平时开密码锁那样直奔密码拨就行了。</p><p>但现在的难点就在于，不能出现 <code>deadends</code>，应该如何计算出最少的转动次数呢？</p><p><strong>第一步，我们不管所有的限制条件，不管</strong> <code>**deadends**</code> <strong>和</strong> <code>**target**</code> <strong>的限制，就思考一个问题：如果让你设计一个算法，穷举所有可能的密码组合，你怎么做</strong>？</p><p>穷举呗，再简单一点，如果你只转一下锁，有几种可能？总共有 4 个位置，每个位置可以向上转，也可以向下转，也就是有 8 种可能对吧。</p><p>比如说从 <code>&quot;0000&quot;</code> 开始，转一次，可以穷举出 <code>&quot;1000&quot;, &quot;9000&quot;, &quot;0100&quot;, &quot;0900&quot;...</code> 共 8 种密码。然后，再以这 8 种密码作为基础，对每个密码再转一下，穷举出所有可能...</p><p><strong>仔细想想，这就可以抽象成一幅图，每个节点有 8 个相邻的节点</strong>，又让你求最短距离，这不就是典型的 BFS 嘛，框架就可以派上用场了，先写出一个「简陋」的 BFS 框架代码再说别的：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>// 将 s[j] 向上拨动一次</span></span>
<span class="line"><span>String plusOne(String s, int j) {</span></span>
<span class="line"><span>    char[] ch = s.toCharArray();</span></span>
<span class="line"><span>    if (ch[j] == &#39;9&#39;)</span></span>
<span class="line"><span>        ch[j] = &#39;0&#39;;</span></span>
<span class="line"><span>    else</span></span>
<span class="line"><span>        ch[j] += 1;</span></span>
<span class="line"><span>    return new String(ch);</span></span>
<span class="line"><span>}</span></span>
<span class="line"><span>// 将 s[i] 向下拨动一次</span></span>
<span class="line"><span>String minusOne(String s, int j) {</span></span>
<span class="line"><span>    char[] ch = s.toCharArray();</span></span>
<span class="line"><span>    if (ch[j] == &#39;0&#39;)</span></span>
<span class="line"><span>        ch[j] = &#39;9&#39;;</span></span>
<span class="line"><span>    else</span></span>
<span class="line"><span>        ch[j] -= 1;</span></span>
<span class="line"><span>    return new String(ch);</span></span>
<span class="line"><span>}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>// BFS 框架，打印出所有可能的密码</span></span>
<span class="line"><span>void BFS(String target) {</span></span>
<span class="line"><span>    Queue‹String› q = new LinkedList‹›();</span></span>
<span class="line"><span>    q.offer(&quot;0000&quot;);</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    while (!q.isEmpty()) {</span></span>
<span class="line"><span>        int sz = q.size();</span></span>
<span class="line"><span>        /* 将当前队列中的所有节点向周围扩散 */</span></span>
<span class="line"><span>        for (int i = 0; i ‹ sz; i++) {</span></span>
<span class="line"><span>            String cur = q.poll();</span></span>
<span class="line"><span>            /* 判断是否到达终点 */</span></span>
<span class="line"><span>            System.out.println(cur);</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            /* 将一个节点的相邻节点加入队列 */</span></span>
<span class="line"><span>            for (int j = 0; j ‹ 4; j++) {</span></span>
<span class="line"><span>                String up = plusOne(cur, j);</span></span>
<span class="line"><span>                String down = minusOne(cur, j);</span></span>
<span class="line"><span>                q.offer(up);</span></span>
<span class="line"><span>                q.offer(down);</span></span>
<span class="line"><span>            }</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        /* 在这里增加步数 */</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    return;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>PS：这段代码当然有很多问题，但是我们做算法题肯定不是一蹴而就的，而是从简陋到完美的。不要完美主义，咱要慢慢来，好不。</p><p><strong>这段 BFS 代码已经能够穷举所有可能的密码组合了，但是显然不能完成题目，有如下问题需要解决</strong>：</p><p>1、会走回头路。比如说我们从 <code>&quot;0000&quot;</code> 拨到 <code>&quot;1000&quot;</code>，但是等从队列拿出 <code>&quot;1000&quot;</code> 时，还会拨出一个 <code>&quot;0000&quot;</code>，这样的话会产生死循环。</p><p>2、没有终止条件，按照题目要求，我们找到 <code>target</code> 就应该结束并返回拨动的次数。</p><p>3、没有对 <code>deadends</code> 的处理，按道理这些「死亡密码」是不能出现的，也就是说你遇到这些密码的时候需要跳过。</p><p>如果你能够看懂上面那段代码，真得给你鼓掌，只要按照 BFS 框架在对应的位置稍作修改即可修复这些问题：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>int openLock(String[] deadends, String target) {</span></span>
<span class="line"><span>    // 记录需要跳过的死亡密码</span></span>
<span class="line"><span>    Set‹String› deads = new HashSet‹›();</span></span>
<span class="line"><span>    for (String s : deadends) deads.add(s);</span></span>
<span class="line"><span>    // 记录已经穷举过的密码，防止走回头路</span></span>
<span class="line"><span>    Set‹String› visited = new HashSet‹›();</span></span>
<span class="line"><span>    Queue‹String› q = new LinkedList‹›();</span></span>
<span class="line"><span>    // 从起点开始启动广度优先搜索</span></span>
<span class="line"><span>    int step = 0;</span></span>
<span class="line"><span>    q.offer(&quot;0000&quot;);</span></span>
<span class="line"><span>    visited.add(&quot;0000&quot;);</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    while (!q.isEmpty()) {</span></span>
<span class="line"><span>        int sz = q.size();</span></span>
<span class="line"><span>        /* 将当前队列中的所有节点向周围扩散 */</span></span>
<span class="line"><span>        for (int i = 0; i ‹ sz; i++) {</span></span>
<span class="line"><span>            String cur = q.poll();</span></span>
<span class="line"><span>            </span></span>
<span class="line"><span>            /* 判断是否到达终点 */</span></span>
<span class="line"><span>            if (deads.contains(cur))</span></span>
<span class="line"><span>                continue;</span></span>
<span class="line"><span>            if (cur.equals(target))</span></span>
<span class="line"><span>                return step;</span></span>
<span class="line"><span>            </span></span>
<span class="line"><span>            /* 将一个节点的未遍历相邻节点加入队列 */</span></span>
<span class="line"><span>            for (int j = 0; j ‹ 4; j++) {</span></span>
<span class="line"><span>                String up = plusOne(cur, j);</span></span>
<span class="line"><span>                if (!visited.contains(up)) {</span></span>
<span class="line"><span>                    q.offer(up);</span></span>
<span class="line"><span>                    visited.add(up);</span></span>
<span class="line"><span>                }</span></span>
<span class="line"><span>                String down = minusOne(cur, j);</span></span>
<span class="line"><span>                if (!visited.contains(down)) {</span></span>
<span class="line"><span>                    q.offer(down);</span></span>
<span class="line"><span>                    visited.add(down);</span></span>
<span class="line"><span>                }</span></span>
<span class="line"><span>            }</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        /* 在这里增加步数 */</span></span>
<span class="line"><span>        step++;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    // 如果穷举完都没找到目标密码，那就是找不到了</span></span>
<span class="line"><span>    return -1;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>至此，我们就解决这道题目了。有一个比较小的优化：可以不需要 <code>dead</code> 这个哈希集合，可以直接将这些元素初始化到 <code>visited</code> 集合中，效果是一样的，可能更加优雅一些。</p><h3 id="四、双向-bfs-优化" tabindex="-1">四、双向 BFS 优化 <a class="header-anchor" href="#四、双向-bfs-优化" aria-label="Permalink to &quot;四、双向 BFS 优化&quot;">​</a></h3><p>你以为到这里 BFS 算法就结束了？恰恰相反。BFS 算法还有一种稍微高级一点的优化思路：<strong>双向 BFS</strong>，可以进一步提高算法的效率。</p><p>篇幅所限，这里就提一下区别：<strong>传统的 BFS 框架就是从起点开始向四周扩散，遇到终点时停止；而双向 BFS 则是从起点和终点同时开始扩散，当两边有交集的时候停止</strong>。</p><p>为什么这样能够能够提升效率呢？其实从 Big O 表示法分析算法复杂度的话，它俩的最坏复杂度都是 <code>O(N)</code>，但是实际上双向 BFS 确实会快一些，我给你画两张图看一眼就明白了：</p><p><img src="`+t+'" alt=""></p><p><img src="'+h+`" alt=""></p><p>图示中的树形结构，如果终点在最底部，按照传统 BFS 算法的策略，会把整棵树的节点都搜索一遍，最后找到 <code>target</code>；而双向 BFS 其实只遍历了半棵树就出现了交集，也就是找到了最短距离。从这个例子可以直观地感受到，双向 BFS 是要比传统 BFS 高效的。</p><p><strong>不过，双向 BFS 也有局限，因为你必须知道终点在哪里</strong>。比如我们刚才讨论的二叉树最小高度的问题，你一开始根本就不知道终点在哪里，也就无法使用双向 BFS；但是第二个密码锁的问题，是可以使用双向 BFS 算法来提高效率的，代码稍加修改即可：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>int openLock(String[] deadends, String target) {</span></span>
<span class="line"><span>    Set‹String› deads = new HashSet‹›();</span></span>
<span class="line"><span>    for (String s : deadends) deads.add(s);</span></span>
<span class="line"><span>    // 用集合不用队列，可以快速判断元素是否存在</span></span>
<span class="line"><span>    Set‹String› q1 = new HashSet‹›();</span></span>
<span class="line"><span>    Set‹String› q2 = new HashSet‹›();</span></span>
<span class="line"><span>    Set‹String› visited = new HashSet‹›();</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    int step = 0;</span></span>
<span class="line"><span>    q1.add(&quot;0000&quot;);</span></span>
<span class="line"><span>    q2.add(target);</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    while (!q1.isEmpty() &amp;&amp; !q2.isEmpty()) {</span></span>
<span class="line"><span>        // 哈希集合在遍历的过程中不能修改，用 temp 存储扩散结果</span></span>
<span class="line"><span>        Set‹String› temp = new HashSet‹›();</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        /* 将 q1 中的所有节点向周围扩散 */</span></span>
<span class="line"><span>        for (String cur : q1) {</span></span>
<span class="line"><span>            /* 判断是否到达终点 */</span></span>
<span class="line"><span>            if (deads.contains(cur))</span></span>
<span class="line"><span>                continue;</span></span>
<span class="line"><span>            if (q2.contains(cur))</span></span>
<span class="line"><span>                return step;</span></span>
<span class="line"><span>            visited.add(cur);</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            /* 将一个节点的未遍历相邻节点加入集合 */</span></span>
<span class="line"><span>            for (int j = 0; j ‹ 4; j++) {</span></span>
<span class="line"><span>                String up = plusOne(cur, j);</span></span>
<span class="line"><span>                if (!visited.contains(up))</span></span>
<span class="line"><span>                    temp.add(up);</span></span>
<span class="line"><span>                String down = minusOne(cur, j);</span></span>
<span class="line"><span>                if (!visited.contains(down))</span></span>
<span class="line"><span>                    temp.add(down);</span></span>
<span class="line"><span>            }</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        /* 在这里增加步数 */</span></span>
<span class="line"><span>        step++;</span></span>
<span class="line"><span>        // temp 相当于 q1</span></span>
<span class="line"><span>        // 这里交换 q1 q2，下一轮 while 就是扩散 q2</span></span>
<span class="line"><span>        q1 = q2;</span></span>
<span class="line"><span>        q2 = temp;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    return -1;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>双向 BFS 还是遵循 BFS 算法框架的，只是<strong>不再使用队列，而是使用 HashSet 方便快速判断两个集合是否有交集</strong>。</p><p>另外的一个技巧点就是 <strong>while 循环的最后交换</strong> <code>**q1**</code> <strong>和</strong> <code>**q2**</code> <strong>的内容</strong>，所以只要默认扩散 <code>q1</code> 就相当于轮流扩散 <code>q1</code> 和 <code>q2</code>。</p><p>其实双向 BFS 还有一个优化，就是在 while 循环开始时做一个判断：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>// ...</span></span>
<span class="line"><span>while (!q1.isEmpty() &amp;&amp; !q2.isEmpty()) {</span></span>
<span class="line"><span>    if (q1.size() › q2.size()) {</span></span>
<span class="line"><span>        // 交换 q1 和 q2</span></span>
<span class="line"><span>        temp = q1;</span></span>
<span class="line"><span>        q1 = q2;</span></span>
<span class="line"><span>        q2 = temp;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    // ...</span></span></code></pre></div><p>为什么这是一个优化呢？</p><p>因为按照 BFS 的逻辑，队列（集合）中的元素越多，扩散之后新的队列（集合）中的元素就越多；在双向 BFS 算法中，如果我们每次都选择一个较小的集合进行扩散，那么占用的空间增长速度就会慢一些，效率就会高一些。</p><p>不过话说回来，<strong>无论传统 BFS 还是双向 BFS，无论做不做优化，从 Big O 衡量标准来看，时间复杂度都是一样的</strong>，只能说双向 BFS 是一种 trick，算法运行的速度会相对快一点，掌握不掌握其实都无所谓。最关键的是把 BFS 通用框架记下来，反正所有 BFS 算法都可以用它套出解法。</p><p>好了，本文就讲到这里，相信你已经掌握了 BFS 算法的核心逻辑。</p><h3 id="作业" tabindex="-1">作业 <a class="header-anchor" href="#作业" aria-label="Permalink to &quot;作业&quot;">​</a></h3><p><a href="https://leetcode-cn.com/problems/binary-tree-level-order-traversal/" target="_blank" rel="noreferrer">102. 二叉树的层序遍历</a></p><p><a href="https://leetcode-cn.com/problems/minimum-depth-of-binary-tree" target="_blank" rel="noreferrer">111.二叉树的最小深度（简单）</a></p><h3 id="附加题" tabindex="-1">附加题 <a class="header-anchor" href="#附加题" aria-label="Permalink to &quot;附加题&quot;">​</a></h3><p><a href="https://leetcode-cn.com/problems/open-the-lock" target="_blank" rel="noreferrer">752.打开转盘锁（中等）</a></p>`,94)])])}const u=n(k,[["render",r]]);export{F as __pageData,u as default};
