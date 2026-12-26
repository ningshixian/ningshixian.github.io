import{_ as a,o as n,c as i,a4 as p}from"./chunks/framework.CDVCf0yS.js";const e="/assets/1e65388112750749.DEzwnYUa.png",l="/assets/49d6a0fef08f24bf.C7V0RNAC.png",g=JSON.parse('{"title":"day02-前缀和技巧","description":"","frontmatter":{},"headers":[],"relativePath":"21 天算法挑战/day02-前缀和技巧.md","filePath":"21 天算法挑战/day02-前缀和技巧.md"}'),t={name:"21 天算法挑战/day02-前缀和技巧.md"};function h(r,s,k,c,d,o){return n(),i("div",null,[...s[0]||(s[0]=[p('<h1 id="day02-前缀和技巧" tabindex="-1">day02-前缀和技巧 <a class="header-anchor" href="#day02-前缀和技巧" aria-label="Permalink to &quot;day02-前缀和技巧&quot;">​</a></h1><h2 id="前缀和技巧" tabindex="-1">前缀和技巧 <a class="header-anchor" href="#前缀和技巧" aria-label="Permalink to &quot;前缀和技巧&quot;">​</a></h2><p>前缀和技巧适用于快速计算一个索引区间内的元素之和。</p><p>这道力扣题目 <a href="https://leetcode-cn.com/problems/range-sum-query-immutable/" target="_blank" rel="noreferrer">303. 区域和检索 - 数组不可变（中等）</a> 就是前缀和的基本使用场景：</p><p><img src="'+e+`" alt=""></p><p>题目要求你实现这样一个类：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class NumArray {</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    public NumArray(int[] nums) {</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    public int sumRange(int left, int right) {</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>}</span></span></code></pre></div><p><code>sumRange</code> 函数需要计算并返回一个索引区间之内的元素和，没学过前缀和的人可能写出如下代码：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class NumArray {</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    private int[] nums;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    public NumArray(int[] nums) {</span></span>
<span class="line"><span>        this.nums = nums;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    public int sumRange(int left, int right) {</span></span>
<span class="line"><span>        int res = 0;</span></span>
<span class="line"><span>        for (int i = left; i ‹= right; i++) {</span></span>
<span class="line"><span>            res += nums[i];</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        return res;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>这样，可以达到效果，但是效率很差，因为 <code>sumRange</code> 的时间复杂度是 <code>O(N)</code>，其中 <code>N</code> 代表 <code>nums</code> 数组的长度。</p><p>这道题的最优解法是使用前缀和技巧，将 <code>sumRange</code> 函数的时间复杂度降为 <code>O(1)</code>。</p><h3 id="前缀和技巧-1" tabindex="-1">前缀和技巧 <a class="header-anchor" href="#前缀和技巧-1" aria-label="Permalink to &quot;前缀和技巧&quot;">​</a></h3><p>说回到前缀和技巧，我们说要将 <code>sumRange</code> 函数的时间复杂度降为 <code>O(1)</code>，说白了就是不要在 <code>sumRange</code> 里面用 for 循环，咋整？</p><p>直接看代码实现：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class NumArray {</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    // 前缀和数组</span></span>
<span class="line"><span>    private int[] preSum;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    /* 输入一个数组，构造前缀和 */</span></span>
<span class="line"><span>    public NumArray(int[] nums) {</span></span>
<span class="line"><span>        preSum = new int[nums.length + 1];</span></span>
<span class="line"><span>        // 计算 nums 的累加和</span></span>
<span class="line"><span>        for (int i = 1; i ‹ preSum.length; i++) {</span></span>
<span class="line"><span>            preSum[i] = preSum[i - 1] + nums[i - 1];</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    /* 查询闭区间 [left, right] 的累加和 */</span></span>
<span class="line"><span>    public int sumRange(int left, int right) {</span></span>
<span class="line"><span>        return preSum[right + 1] - preSum[left];</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>核心思路是我们 new 一个新的数组 <code>preSum</code> 出来，<code>preSum[i]</code> 记录 <code>nums[0..i-1]</code> 的累加和，看图 10 = 3 + 5 + 2：</p><p><img src="`+l+`" alt=""></p><p>看这个 <code>preSum</code> 数组，如果我想求索引区间 <code>[1, 4]</code> 内的所有元素之和，就可以通过 <code>preSum[5] - preSum[1]</code> 得出。</p><p>这样，<code>sumRange</code> 函数仅仅需要做一次减法运算，避免了每次进行 for 循环调用，最坏时间复杂度为常数 <code>O(1)</code>。</p><p>这个技巧在生活中运用也挺广泛的，比方说，你们班上有若干同学，每个同学有一个期末考试的成绩（满分 100 分），那么请你实现一个 API，输入任意一个分数段，返回有多少同学的成绩在这个分数段内。</p><p>那么，你可以先通过计数排序的方式计算每个分数具体有多少个同学，然后利用前缀和技巧来实现分数段查询的 API：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>int[] scores; // 存储着所有同学的分数</span></span>
<span class="line"><span>// 试卷满分 100 分</span></span>
<span class="line"><span>int[] count = new int[100 + 1]</span></span>
<span class="line"><span>// 记录每个分数有几个同学</span></span>
<span class="line"><span>for (int score : scores)</span></span>
<span class="line"><span>    count[score]++</span></span>
<span class="line"><span>// 构造前缀和</span></span>
<span class="line"><span>for (int i = 1; i ‹ count.length; i++)</span></span>
<span class="line"><span>    count[i] = count[i] + count[i-1];</span></span>
<span class="line"><span></span></span>
<span class="line"><span>// 利用 count 这个前缀和数组进行分数段查询</span></span></code></pre></div><h3 id="作业" tabindex="-1">作业 <a class="header-anchor" href="#作业" aria-label="Permalink to &quot;作业&quot;">​</a></h3><p><a href="https://leetcode-cn.com/problems/subarray-sum-equals-k" target="_blank" rel="noreferrer">560.和为K的子数组（中等）</a></p><ul><li>方法：前缀和 + 哈希表优化</li></ul><div class="language-python vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">python</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">def</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> subarraySum</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(self, nums: List[</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">int</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">], k: </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">int</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">) -&gt; </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">int</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">:</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">    preSum </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> 0</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">    freq </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> {</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">: </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">1</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">}</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">    cnt </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> 0</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    for</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> v </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">in</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> nums:</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        preSum </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">+=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> v</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        cnt </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">+=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> freq.get(preSum </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> k, </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">)</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        freq[preSum] </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> freq.get(preSum, </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">) </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">+</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> 1</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    return</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> cnt</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">nums </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> [</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">1</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">3</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">1</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">4</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">,</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">2</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">] </span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">k</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">2</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">print</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(sum_k(nums, k))</span></span></code></pre></div><ul><li>思路&amp;题解：<a href="https://mp.weixin.qq.com/s/U-01AVzmw3PdRZmPLoMEkA" target="_blank" rel="noreferrer">https://mp.weixin.qq.com/s/U-01AVzmw3PdRZmPLoMEkA</a></li></ul><p>设 k 为 2，示例数组如下图所示，记红色指针为 rrr，我们来查找以 rrr 为右边界且元素和为 k(2) 的子数组。</p><p>我们先找到右边界 r′&lt;rr&#39; &lt; rr′&lt;r 且前缀和为 3 (5 - k) 的两个绿色子数组如下所示，相应黄色子数组即为所求。</p><p>我们可以采用 hash map 记录这些前缀和的数量。但要注意：</p><ul><li>如果 k = 5，即当前 rrr 处前缀和恰为 k，按以上方式寻找的是前缀和为 0 (k - k) 的数量。如下所示，两个黄色子数组都能满足要求，但 hash map 中前缀和为 0 的数量正常为 1，即少记录了一次绿色子数组不存在的情况。所以我们应该先在 hash map 中将其设为 1，而后可能增加。</li><li>因为 r′&lt;rr&#39; &lt; rr′&lt;r，所以我们应在 rrr 处累计过数量之后再将 rrr 处的前缀和计入 hash map，详见算法实现。</li></ul><h3 id="附加题" tabindex="-1">附加题 <a class="header-anchor" href="#附加题" aria-label="Permalink to &quot;附加题&quot;">​</a></h3><p><a href="https://leetcode-cn.com/problems/range-sum-query-2d-immutable/" target="_blank" rel="noreferrer">304. 二维区域和检索 - 矩阵不可变</a></p><p>这里我提个醒，题目给的是一个二维数组 <code>matrix</code>，那么你可以构造一个二维的前缀和数组 <code>preSum</code>，然后 <code>preSum[i][j]</code> 就记录 <code>matrix[0..i][0..j]</code> 的和。</p><p>题目让你算 <code>(x1, y1, x2, y2)</code> 这个的矩形的和，相当于图中红色矩形之和减去绿色矩形减去蓝色矩形最后加上黄色矩形的和，而红绿蓝黄这几个矩形的和都是在你的 <code>preSum</code> 里面记录着的。</p>`,35)])])}const u=a(t,[["render",h]]);export{g as __pageData,u as default};
