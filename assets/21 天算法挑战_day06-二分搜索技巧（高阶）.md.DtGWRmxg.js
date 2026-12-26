import{_ as a,o as n,c as p,a4 as i}from"./chunks/framework.CDVCf0yS.js";const e="/assets/8a0d3ec564c5898c.DC1eRKaf.png",l="/assets/fd36272ab61df24c.BUjJpNsS.png",t="/assets/f8488d9351162b7b.DaYcLskw.png",c="/assets/f6fbaddda0f25fa4.BarFw28W.png",b=JSON.parse('{"title":"day06-二分搜索技巧（高阶）","description":"","frontmatter":{},"headers":[],"relativePath":"21 天算法挑战/day06-二分搜索技巧（高阶）.md","filePath":"21 天算法挑战/day06-二分搜索技巧（高阶）.md"}'),d={name:"21 天算法挑战/day06-二分搜索技巧（高阶）.md"};function h(o,s,r,g,k,f){return n(),p("div",null,[...s[0]||(s[0]=[i(`<h1 id="day06-二分搜索技巧-高阶" tabindex="-1">day06-二分搜索技巧（高阶） <a class="header-anchor" href="#day06-二分搜索技巧-高阶" aria-label="Permalink to &quot;day06-二分搜索技巧（高阶）&quot;">​</a></h1><div class="info custom-block"><p class="custom-block-title">INFO</p><p>前面讲的二分查找，本质上是在<strong>有序数组中寻找元素</strong>。</p><p>更一般地，二分搜索解决的是：</p><p><strong>在一个单调的函数/答案空间中，寻找满足条件的最小值或最大值。</strong></p></div><p>我们前文详细介绍了二分搜索的细节问题，探讨了「搜索一个元素」，「搜索左侧边界」，「搜索右侧边界」这三个情况，教你如何写出正确无 bug 的二分搜索算法。</p><p><strong>但是前文总结的二分搜索代码框架仅仅局限于「在有序数组中搜索指定元素」这个基本场景，具体的算法问题没有这么直接，可能你都很难看出这个问题能够用到二分搜索</strong>。</p><p>所以本文就来总结一套二分搜索算法运用的框架套路，帮你在遇到二分搜索算法相关的实际问题时，能够有条理地思考分析，步步为营，写出答案。</p><h2 id="二分搜索问题的泛化" tabindex="-1">二分搜索问题的泛化 <a class="header-anchor" href="#二分搜索问题的泛化" aria-label="Permalink to &quot;二分搜索问题的泛化&quot;">​</a></h2><blockquote><p>什么问题可以运用二分搜索算法技巧？</p></blockquote><h3 id="_1-抽象出-x、f-x-、target" tabindex="-1">1. 抽象出 <code>x、f(x)、target</code> <a class="header-anchor" href="#_1-抽象出-x、f-x-、target" aria-label="Permalink to &quot;1. 抽象出 \`x、f(x)、target\`&quot;">​</a></h3><p>首先问自己三个问题：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>x：我要二分的变量是什么？</span></span>
<span class="line"><span>f(x)：如何根据 x 计算结果？</span></span>
<span class="line"><span>target：我要让 f(x) 满足什么条件？</span></span></code></pre></div><h3 id="_2-确定搜索区间" tabindex="-1">2. 确定搜索区间 <a class="header-anchor" href="#_2-确定搜索区间" aria-label="Permalink to &quot;2. 确定搜索区间&quot;">​</a></h3><p>确定 <code>x</code> 的取值范围：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>left = x_min</span></span>
<span class="line"><span>right = x_max</span></span></code></pre></div><p>使用左闭右闭区间：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>while left &lt;= right:</span></span></code></pre></div><h3 id="_3-根据-f-mid-调整区间" tabindex="-1">3. 根据 <code>f(mid)</code> 调整区间 <a class="header-anchor" href="#_3-根据-f-mid-调整区间" aria-label="Permalink to &quot;3. 根据 \`f(mid)\` 调整区间&quot;">​</a></h3><p>假设 <code>f(x)</code> 单调递增：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>if f(mid) &lt; target:</span></span>
<span class="line"><span>    left = mid + 1      # f 太小，x 往右</span></span>
<span class="line"><span></span></span>
<span class="line"><span>elif f(mid) &gt; target:</span></span>
<span class="line"><span>    right = mid         # f 太大，x 往左</span></span>
<span class="line"><span></span></span>
<span class="line"><span>else:</span></span>
<span class="line"><span>    # 找到了 target</span></span>
<span class="line"><span>    # 根据题目决定找左边界还是右边界</span></span></code></pre></div><h3 id="_4-通用模板" tabindex="-1">4. 通用模板 <a class="header-anchor" href="#_4-通用模板" aria-label="Permalink to &quot;4. 通用模板&quot;">​</a></h3><p>想要运用二分搜索解决具体的算法问题，可以从以下代码框架着手思考：</p><div class="language-python vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">python</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">def</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> f</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(x):</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">    # 根据 x 计算结果</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    pass</span></span>
<span class="line"></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">def</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> solution</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(target):</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">    left </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> ...</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">    right </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> ...</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    while</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> left </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">&lt;=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> right:</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        mid </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> left </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">+</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> (right </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> left) </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">//</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> 2</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        if</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> f(mid) </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">&lt;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> target:</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">            left </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> mid </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">+</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> 1</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        elif</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> f(mid) </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">&gt;</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> target:</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">            right </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> mid </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> 1</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        else</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">:</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">            # 找左边界 right = mid -1</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">            # 找右边界则：left = mid + 1</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    return</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> left</span></span></code></pre></div><p>具体来说，想要用二分搜索算法解决问题，分为以下几步：</p><p>① 找 x、f(x)、target</p><p>② 确定 x 的搜索范围/<strong>区间，初始化 <strong><code>**left**</code></strong> 和 <strong><code>**right**</code></strong> 变量。</strong></p><p>③ 根据 f(mid) 判断向左还是向右</p><hr><h2 id="leetcode-例题讲解" tabindex="-1">leetcode 例题讲解 <a class="header-anchor" href="#leetcode-例题讲解" aria-label="Permalink to &quot;leetcode 例题讲解&quot;">​</a></h2><p>下面用几道例题来讲解这个流程。</p><h3 id="例题一、珂珂吃香蕉" tabindex="-1">例题一、珂珂吃香蕉 <a class="header-anchor" href="#例题一、珂珂吃香蕉" aria-label="Permalink to &quot;例题一、珂珂吃香蕉&quot;">​</a></h3><p>这是力扣第 875 题「爱吃香蕉的珂珂」：</p><p><img src="`+e+`" alt=""></p><p>珂珂每小时最多只能吃一堆香蕉，如果吃不完的话留到下一小时再吃；如果吃完了这一堆还有胃口，也只会等到下一小时才会吃下一堆。</p><p>他想在警卫回来之前吃完所有香蕉，让我们确定吃香蕉的<strong>最小速度</strong> <code>**K**</code>。函数签名如下：<code>int minEatingSpeed(int[] piles, int H);</code></p><p>那么，对于这道题，如何运用刚才总结的套路，写出二分搜索解法代码？</p><p>按步骤思考即可：</p><p><strong>1、确定</strong> <code>**x, f(x), target**</code> <strong>分别是什么，并写出函数</strong> <code>**f**</code> <strong>的代码</strong>。</p><p>自变量 <code>x</code> 是什么呢？回忆之前的函数图像，二分搜索的本质就是在搜索自变量。</p><p>所以，题目让求什么，就把什么设为自变量，珂珂吃香蕉的速度就是自变量 <code>x</code>。</p><p>那么，在 <code>x</code> 上单调的函数关系 <code>f(x)</code> 是什么？</p><p>显然，吃香蕉的速度越快，吃完所有香蕉堆所需的时间就越少，速度和时间就是一个单调函数关系。</p><p>所以，<code>f(x)</code> 函数就可以这样定义：</p><p>若吃香蕉的速度为 <code>x</code> 根/小时，则需要 <code>f(x)</code> 小时吃完所有香蕉。</p><p>代码实现如下：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>// 定义：速度为 x 时，需要 f(x) 小时吃完所有香蕉</span></span>
<span class="line"><span>// f(x) 随着 x 的增加单调递减</span></span>
<span class="line"><span>int f(int[] piles, int x) {</span></span>
<span class="line"><span>    int hours = 0;</span></span>
<span class="line"><span>    for (int i = 0; i ‹ piles.length; i++) {</span></span>
<span class="line"><span>        hours += piles[i] / x;</span></span>
<span class="line"><span>        if (piles[i] % x › 0) {</span></span>
<span class="line"><span>            hours++;</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    return hours;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p><code>target</code> 就很明显了，吃香蕉的时间限制 <code>H</code> 自然就是 <code>target</code>，是对 <code>f(x)</code> 返回值的最大约束。</p><p><strong>2、找到</strong> <code>**x**</code> <strong>的取值范围作为二分搜索的搜索区间，初始化</strong> <code>**left**</code> <strong>和</strong> <code>**right**</code> <strong>变量</strong>。</p><p>珂珂吃香蕉的速度最小是多少？多大是多少？</p><p>显然，最小速度应该是 1，最大速度是 <code>piles</code> 数组中元素的最大值，因为每小时最多吃一堆香蕉，胃口再大也白搭嘛。</p><p>这里可以有两种选择，要么你用一个 for 循环去遍历 <code>piles</code> 数组，计算最大值，要么你看题目给的约束，<code>piles</code> 中的元素取值范围是多少，然后给 <code>right</code> 初始化一个取值范围之外的值。</p><p>我选择第二种，题目说了 <code>1 ‹= piles[i] ‹= 10^9</code>，那么我就可以确定二分搜索的区间边界：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>public int minEatingSpeed(int[] piles, int H) {</span></span>
<span class="line"><span>    int left = 1;</span></span>
<span class="line"><span>    // 注意，right 是开区间，所以再加一</span></span>
<span class="line"><span>    int right = 1000000000 + 1;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    // ...</span></span>
<span class="line"><span>}</span></span></code></pre></div><p><strong>3、根据题目的要求，确定应该使用搜索左侧还是搜索右侧的二分搜索算法，写出解法代码</strong>。</p><p>现在我们确定了自变量 <code>x</code> 是吃香蕉的速度，<code>f(x)</code> 是单调递减的函数，<code>target</code> 就是吃香蕉的时间限制 <code>H</code>，题目要我们计算最小速度，也就是 <code>x</code> 要尽可能小：</p><p><img src="`+l+`" alt=""></p><p>这就是搜索左侧边界的二分搜索嘛，不过注意 <code>f(x)</code> 是单调递减的，不要闭眼睛套框架，需要结合上图进行思考，写出代码：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>public int minEatingSpeed(int[] piles, int H) {</span></span>
<span class="line"><span>    int left = 1;</span></span>
<span class="line"><span>    int right = 1000000000 + 1;</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    while (left ‹ right) {</span></span>
<span class="line"><span>        int mid = left + (right - left) / 2;</span></span>
<span class="line"><span>        if (f(piles, mid) == H) {</span></span>
<span class="line"><span>            // 搜索左侧边界，则需要收缩右侧边界</span></span>
<span class="line"><span>            right = mid;</span></span>
<span class="line"><span>        } else if (f(piles, mid) ‹ H) {</span></span>
<span class="line"><span>            // 需要让 f(x) 的返回值大一些</span></span>
<span class="line"><span>            right = mid;</span></span>
<span class="line"><span>        } else if (f(piles, mid) › H) {</span></span>
<span class="line"><span>            // 需要让 f(x) 的返回值小一些</span></span>
<span class="line"><span>            left = mid + 1;</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    return left;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>至此，这道题就解决了，现在可以把多余的 if 分支合并一下，最终代码如下：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>public int minEatingSpeed(int[] piles, int H) {</span></span>
<span class="line"><span>    int left = 1;</span></span>
<span class="line"><span>    int right = 1000000000 + 1;</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    while (left ‹ right) {</span></span>
<span class="line"><span>        int mid = left + (right - left) / 2;</span></span>
<span class="line"><span>        if (f(piles, mid) ‹= H) {</span></span>
<span class="line"><span>            right = mid;</span></span>
<span class="line"><span>        } else {</span></span>
<span class="line"><span>            left = mid + 1;</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    return left;</span></span>
<span class="line"><span>}</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>// f(x) 随着 x 的增加单调递减</span></span>
<span class="line"><span>int f(int[] piles, int x) {</span></span>
<span class="line"><span>    // 见上文</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>PS：我们代码框架中多余的 if 分支主要是帮助理解的，写出正确解法后建议合并多余的分支，可以提高算法运行的效率。</p><h3 id="例题二、运送货物" tabindex="-1">例题二、运送货物 <a class="header-anchor" href="#例题二、运送货物" aria-label="Permalink to &quot;例题二、运送货物&quot;">​</a></h3><p>再看看力扣第 1011 题「在 D 天内送达包裹的能力」：</p><p><img src="`+t+`" alt=""></p><p>要在 <code>D</code> 天内按顺序运输完所有货物，货物不可分割，如何确定运输的最小载重呢？</p><p>函数签名如下：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>int shipWithinDays(int[] weights, int days);</span></span></code></pre></div><p>和上一道题一样的，我们按照流程来就行：</p><p><strong>1、确定</strong> <code>**x, f(x), target**</code> <strong>分别是什么，并写出函数</strong> <code>**f**</code> <strong>的代码</strong>。</p><p>题目问什么，什么就是自变量，也就是说船的运载能力就是自变量 <code>x</code>。</p><p>运输天数和运载能力成反比，所以可以让 <code>f(x)</code> 计算 <code>x</code> 的运载能力下需要的运输天数，那么 <code>f(x)</code> 是单调递减的。</p><p>函数 <code>f(x)</code> 的实现如下：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>// 定义：当运载能力为 x 时，需要 f(x) 天运完所有货物</span></span>
<span class="line"><span>// f(x) 随着 x 的增加单调递减</span></span>
<span class="line"><span>int f(int[] weights, int x) {</span></span>
<span class="line"><span>    int days = 0;</span></span>
<span class="line"><span>    for (int i = 0; i ‹ weights.length; ) {</span></span>
<span class="line"><span>        // 尽可能多装货物</span></span>
<span class="line"><span>        int cap = x;</span></span>
<span class="line"><span>        while (i ‹ weights.length) {</span></span>
<span class="line"><span>            if (cap ‹ weights[i]) break;</span></span>
<span class="line"><span>            else cap -= weights[i];</span></span>
<span class="line"><span>            i++;</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        days++;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    return days;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>对于这道题，<code>target</code> 显然就是运输天数 <code>D</code>，我们要在 <code>f(x) == D</code> 的约束下，算出船的最小载重。</p><p><strong>2、找到</strong> <code>**x**</code> <strong>的取值范围作为二分搜索的搜索区间，初始化</strong> <code>**left**</code> <strong>和</strong> <code>**right**</code> <strong>变量</strong>。</p><p>船的最小载重是多少？最大载重是多少？</p><p>显然，船的最小载重应该是 <code>weights</code> 数组中元素的最大值，因为每次至少得装一件货物走，不能说装不下嘛。</p><p>最大载重显然就是<code>weights</code> 数组所有元素之和，也就是一次把所有货物都装走。</p><p>这样就确定了搜索区间 <code>[left, right)</code>：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>public int shipWithinDays(int[] weights, int days) {</span></span>
<span class="line"><span>    int left = 0;</span></span>
<span class="line"><span>    // 注意，right 是开区间，所以额外加一</span></span>
<span class="line"><span>    int right = 1;</span></span>
<span class="line"><span>    for (int w : weights) {</span></span>
<span class="line"><span>        left = Math.max(left, w);</span></span>
<span class="line"><span>        right += w;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    // ...</span></span>
<span class="line"><span>}</span></span></code></pre></div><p><strong>3、需要根据题目的要求，确定应该使用搜索左侧还是搜索右侧的二分搜索算法，写出解法代码</strong>。</p><p>现在我们确定了自变量 <code>x</code> 是船的载重能力，<code>f(x)</code> 是单调递减的函数，<code>target</code> 就是运输总天数限制 <code>D</code>，题目要我们计算船的最小载重，也就是 <code>x</code> 要尽可能小：</p><p><img src="`+c+`" alt=""></p><p>这就是搜索左侧边界的二分搜索嘛，结合上图就可写出二分搜索代码：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>public int shipWithinDays(int[] weights, int days) {</span></span>
<span class="line"><span>    int left = 0;</span></span>
<span class="line"><span>    // 注意，right 是开区间，所以额外加一</span></span>
<span class="line"><span>    int right = 1;</span></span>
<span class="line"><span>    for (int w : weights) {</span></span>
<span class="line"><span>        left = Math.max(left, w);</span></span>
<span class="line"><span>        right += w;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    while (left ‹ right) {</span></span>
<span class="line"><span>        int mid = left + (right - left) / 2;</span></span>
<span class="line"><span>        if (f(weights, mid) == days) {</span></span>
<span class="line"><span>            // 搜索左侧边界，则需要收缩右侧边界</span></span>
<span class="line"><span>            right = mid;</span></span>
<span class="line"><span>        } else if (f(weights, mid) ‹ days) {</span></span>
<span class="line"><span>            // 需要让 f(x) 的返回值大一些</span></span>
<span class="line"><span>            right = mid;</span></span>
<span class="line"><span>        } else if (f(weights, mid) › days) {</span></span>
<span class="line"><span>            // 需要让 f(x) 的返回值小一些</span></span>
<span class="line"><span>            left = mid + 1;</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    return left;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>到这里，这道题的解法也写出来了，我们合并一下多余的 if 分支，提高代码运行速度，最终代码如下：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>public int shipWithinDays(int[] weights, int days) {</span></span>
<span class="line"><span>    int left = 0;</span></span>
<span class="line"><span>    int right = 1;</span></span>
<span class="line"><span>    for (int w : weights) {</span></span>
<span class="line"><span>        left = Math.max(left, w);</span></span>
<span class="line"><span>        right += w;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    while (left ‹ right) {</span></span>
<span class="line"><span>        int mid = left + (right - left) / 2;</span></span>
<span class="line"><span>        if (f(weights, mid) ‹= days) {</span></span>
<span class="line"><span>            right = mid;</span></span>
<span class="line"><span>        } else {</span></span>
<span class="line"><span>            left = mid + 1;</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    return left;</span></span>
<span class="line"><span>}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>int f(int[] weights, int x) {</span></span>
<span class="line"><span>    // 见上文</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>好了，本文就讲到这里，相信你已经掌握了二分搜索算法运用的核心逻辑。</p><p>总结来说，如果发现题目中存在单调关系，就可以尝试使用二分搜索的思路来解决。搞清楚单调性和二分搜索的种类，通过分析和画图，就能够写出最终的代码。</p><hr><h2 id="作业" tabindex="-1">作业 <a class="header-anchor" href="#作业" aria-label="Permalink to &quot;作业&quot;">​</a></h2><p><a href="https://leetcode-cn.com/problems/koko-eating-bananas/" target="_blank" rel="noreferrer">875.爱吃香蕉的珂珂（中等）</a>（再做一遍）</p><h2 id="附加题" tabindex="-1">附加题 <a class="header-anchor" href="#附加题" aria-label="Permalink to &quot;附加题&quot;">​</a></h2><p><a href="https://leetcode-cn.com/problems/capacity-to-ship-packages-within-d-days/" target="_blank" rel="noreferrer">1011.在D天内送达包裹的能力（中等）</a></p>`,92)])])}const m=a(d,[["render",h]]);export{b as __pageData,m as default};
