import{_ as n,o as a,c as p,a2 as i}from"./chunks/framework.BHh_Wo17.js";const e="/assets/7227f4c75d271e09.KL_t1RUL.png",l="/assets/4cb7c52513fd2c10.nfHiMdvz.png",t="/assets/49593bcccf80e9ce.B1nW7Sac.png",c="/assets/8392e23a2b5e4876.BDiBwpLi.png",h="/assets/c0cf36aace6ddaaf.gU7mJ59y.png",y=JSON.parse('{"title":"day10-单调栈与单调队列","description":"","frontmatter":{},"headers":[],"relativePath":"21 天算法挑战/day10-单调栈与单调队列.md","filePath":"21 天算法挑战/day10-单调栈与单调队列.md"}'),o={name:"21 天算法挑战/day10-单调栈与单调队列.md"};function d(r,s,k,g,u,E){return a(),p("div",null,[...s[0]||(s[0]=[i('<h1 id="day10-单调栈与单调队列" tabindex="-1">day10-单调栈与单调队列 <a class="header-anchor" href="#day10-单调栈与单调队列" aria-label="Permalink to &quot;day10-单调栈与单调队列&quot;">​</a></h1><h2 id="单调栈与单调队列" tabindex="-1">单调栈与单调队列 <a class="header-anchor" href="#单调栈与单调队列" aria-label="Permalink to &quot;单调栈与单调队列&quot;">​</a></h2><h3 id="单调栈技巧" tabindex="-1">单调栈技巧 <a class="header-anchor" href="#单调栈技巧" aria-label="Permalink to &quot;单调栈技巧&quot;">​</a></h3><p>栈（stack）是很简单的一种数据结构，先进后出的逻辑顺序，符合某些问题的特点，比如说函数调用栈。</p><p>单调栈实际上就是栈，只是利用了一些巧妙的逻辑，<strong>使得每次新元素入栈后，栈内的元素都保持有序（单调递增或单调递减）</strong>。</p><p>听起来有点像堆（heap）？不是的，单调栈用途不太广泛，只处理一种典型的问题，叫做 Next Greater Element，本文教你用单调队列的算法模版解决这类问题。</p><h4 id="_1-1-单调栈模板" tabindex="-1">1.1 单调栈模板 <a class="header-anchor" href="#_1-1-单调栈模板" aria-label="Permalink to &quot;1.1 单调栈模板&quot;">​</a></h4><p>现在给你出这么一道题：</p><p>给你一个数组 <code>nums</code>，请你返回一个等长的结果数组，结果数组中对应索引存储着下一个更大元素，如果没有更大的元素，就存 -1。</p><p>函数签名如下：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>int[] nextGreaterElement(int[] nums);</span></span></code></pre></div><p>比如说，输入一个数组 <code>nums = [2,1,2,4,3]</code>，你返回数组 <code>[4,2,4,-1,-1]</code>。</p><p>解释：第一个 2 后面比 2 大的数是 4; 1 后面比 1 大的数是 2；第二个 2 后面比 2 大的数是 4; 4 后面没有比 4 大的数，填 -1；3 后面没有比 3 大的数，填 -1。</p><p>这道题的暴力解法很好想到，就是对每个元素后面都进行扫描，找到第一个更大的元素就行了。但是暴力解法的时间复杂度是 <code>O(n^2)</code>。</p><p>这个问题可以这样抽象思考：把数组的元素想象成并列站立的人，元素大小想象成人的身高。这些人面对你站成一列，如何求元素「2」的 Next Greater Number 呢？</p><p>很简单，如果能够看到元素「2」，那么他后面可见的第一个人就是「2」的 Next Greater Number，因为比「2」小的元素身高不够，都被「2」挡住了，第一个露出来的就是答案。</p><p><img src="'+e+`" alt=""></p><p>这个情景很好理解吧？带着这个抽象的情景，先来看下代码。</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>int[] nextGreaterElements(int[] nums) {</span></span>
<span class="line"><span>    int[] res = new int[nums.length]; // 存放答案的数组</span></span>
<span class="line"><span>    Stack‹Integer› s = new Stack‹›();</span></span>
<span class="line"><span>    // 倒着往栈里放</span></span>
<span class="line"><span>    for (int i = nums.length - 1; i ›= 0; i--) {</span></span>
<span class="line"><span>        // 判定个子高矮</span></span>
<span class="line"><span>        while (!s.isEmpty() &amp;&amp; s.peek() ‹= nums[i]) {</span></span>
<span class="line"><span>            // 矮个起开，反正也被挡着了。。。</span></span>
<span class="line"><span>            s.pop();</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        // nums[i] 身后的 next great number</span></span>
<span class="line"><span>        res[i] = s.isEmpty() ? -1 : s.peek();</span></span>
<span class="line"><span>        s.push(nums[i]);</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    return res;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>这就是单调队列解决问题的模板。for 循环要从后往前扫描元素，因为我们借助的是栈的结构，倒着入栈，其实是正着出栈。while 循环是把两个「个子高」元素之间的元素排除，因为他们的存在没有意义，前面挡着个「更高」的元素，所以他们不可能被作为后续进来的元素的 Next Great Number 了。</p><p>这个算法的时间复杂度不是那么直观，如果你看到 for 循环嵌套 while 循环，可能认为这个算法的复杂度也是 <code>O(n^2)</code>，但是实际上这个算法的复杂度只有 <code>O(n)</code>。</p><p>分析它的时间复杂度，要从整体来看：总共有 <code>n</code> 个元素，每个元素都被 <code>push</code> 入栈了一次，而最多会被 <code>pop</code> 一次，没有任何冗余操作。所以总的计算规模是和元素规模 <code>n</code> 成正比的，也就是 <code>O(n)</code> 的复杂度。</p><h3 id="单调队列技巧" tabindex="-1">单调队列技巧 <a class="header-anchor" href="#单调队列技巧" aria-label="Permalink to &quot;单调队列技巧&quot;">​</a></h3><p>前文用介绍了单调栈这种特殊数据结构，接下来写一个类似的数据结构「单调队列」(or <strong>双端队列</strong>)。</p><p>也许这种数据结构的名字你没听过，其实没啥难的，就是一个「队列」，只是使用了一点巧妙的方法，使得<strong>队列中的元素全都是单调递增（或递减）的</strong>。</p><p>「单调栈」主要解决 Next Great Number 一类算法问题，而「单调队列」这个数据结构可以解决滑动窗口相关的问题，比如说力扣第 239 题「滑动窗口最大值」，难度 Hard：</p><p>给你输入一个数组 <code>nums</code> 和一个正整数 <code>k</code>，有一个大小为 <code>k</code> 的窗口在 <code>nums</code> 上从左至右滑动，请你输出每次窗口中 <code>k</code> 个元素的最大值。</p><p>函数签名如下：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>int[] maxSlidingWindow(int[] nums, int k);</span></span></code></pre></div><p>比如说力扣给出的一个示例：</p><p><img src="`+l+`" alt=""></p><h4 id="_2-1-搭建解题框架" tabindex="-1">2.1 搭建解题框架 <a class="header-anchor" href="#_2-1-搭建解题框架" aria-label="Permalink to &quot;2.1 搭建解题框架&quot;">​</a></h4><p>这道题不复杂，难点在于如何在 <code>O(1)</code> 时间算出每个「窗口」中的最大值，使得整个算法在线性时间完成。这种问题的一个特殊点在于，「窗口」是不断滑动的，也就是你得<strong>动态地</strong>计算窗口中的最大值。</p><p>对于这种动态的场景，很容易得到一个结论：</p><p><strong>在一堆数字中，已知最值为</strong> <code>**A**</code><strong>，如果给这堆数添加一个数</strong> <code>**B**</code><strong>，那么比较一下</strong> <code>**A**</code> <strong>和</strong> <code>**B**</code> <strong>就可以立即算出新的最值；但如果减少一个数，就不能直接得到最值了，因为如果减少的这个数恰好是</strong> <code>**A**</code><strong>，就需要遍历所有数重新找新的最值</strong>。</p><p>回到这道题的场景，每个窗口前进的时候，要添加一个数同时减少一个数，所以想在 O(1) 的时间得出新的最值，不是那么容易的，需要「单调队列」这种特殊的数据结构来辅助。</p><p>一个普通的队列一定有这两个操作：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class Queue {</span></span>
<span class="line"><span>    // enqueue 操作，在队尾加入元素 n</span></span>
<span class="line"><span>    void push(int n);</span></span>
<span class="line"><span>    // dequeue 操作，删除队头元素</span></span>
<span class="line"><span>    void pop();</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>一个「单调队列」的操作也差不多：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class MonotonicQueue {</span></span>
<span class="line"><span>    // 在队尾添加元素 n</span></span>
<span class="line"><span>    void push(int n);</span></span>
<span class="line"><span>    // 返回当前队列中的最大值</span></span>
<span class="line"><span>    int max();</span></span>
<span class="line"><span>    // 队头元素如果是 n，删除它</span></span>
<span class="line"><span>    void pop(int n);</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>当然，这几个 API 的实现方法肯定跟一般的 Queue 不一样，不过我们暂且不管，而且认为这几个操作的时间复杂度都是 O(1)，先把这道「滑动窗口」问题的解答框架搭出来：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>int[] maxSlidingWindow(int[] nums, int k) {</span></span>
<span class="line"><span>    MonotonicQueue window = new MonotonicQueue();</span></span>
<span class="line"><span>    List‹Integer› res = new ArrayList‹›();</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    for (int i = 0; i ‹ nums.length; i++) {</span></span>
<span class="line"><span>        if (i ‹ k - 1) {</span></span>
<span class="line"><span>            //先把窗口的前 k - 1 填满</span></span>
<span class="line"><span>            window.push(nums[i]);</span></span>
<span class="line"><span>        } else {</span></span>
<span class="line"><span>            // 窗口开始向前滑动</span></span>
<span class="line"><span>            // 移入新元素</span></span>
<span class="line"><span>            window.push(nums[i]);</span></span>
<span class="line"><span>            // 将当前窗口中的最大元素记入结果</span></span>
<span class="line"><span>            res.add(window.max());</span></span>
<span class="line"><span>            // 移出最后的元素</span></span>
<span class="line"><span>            window.pop(nums[i - k + 1]);</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    // 将 List 类型转化成 int[] 数组作为返回值</span></span>
<span class="line"><span>    int[] arr = new int[res.size()];</span></span>
<span class="line"><span>    for (int i = 0; i ‹ res.size(); i++) {</span></span>
<span class="line"><span>        arr[i] = res.get(i);</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    return arr;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p><img src="`+t+`" alt=""></p><p>这个思路很简单，能理解吧？下面我们开始重头戏，单调队列的实现。</p><h4 id="_2-2-实现单调队列数据结构" tabindex="-1">2.2 实现单调队列数据结构 <a class="header-anchor" href="#_2-2-实现单调队列数据结构" aria-label="Permalink to &quot;2.2 实现单调队列数据结构&quot;">​</a></h4><p>观察滑动窗口的过程就能发现，实现「单调队列」必须使用一种数据结构支持在头部和尾部进行插入和删除，很明显双链表是满足这个条件的。</p><p>「单调队列」的核心思路和「单调栈」类似，<code>push</code> 方法依然在队尾添加元素，但是要把前面比自己小的元素都删掉：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class MonotonicQueue {</span></span>
<span class="line"><span>// 双链表，支持头部和尾部增删元素</span></span>
<span class="line"><span>private LinkedList‹Integer› q = new LinkedList‹›();</span></span>
<span class="line"><span></span></span>
<span class="line"><span>public void push(int n) {</span></span>
<span class="line"><span>    // 将前面小于自己的元素都删除</span></span>
<span class="line"><span>    while (!q.isEmpty() &amp;&amp; q.getLast() ‹ n) {</span></span>
<span class="line"><span>        q.pollLast();</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    q.addLast(n);</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>你可以想象，加入数字的大小代表人的体重，把前面体重不足的都压扁了，直到遇到更大的量级才停住。</p><p><img src="`+c+`" alt=""></p><p>如果每个元素被加入时都这样操作，最终单调队列中的元素大小就会保持一个<strong>单调递减</strong>的顺序，因此我们的 <code>max</code> 方法可以可以这样写：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>public int max() {</span></span>
<span class="line"><span>    // 队头的元素肯定是最大的</span></span>
<span class="line"><span>    return q.getFirst();</span></span>
<span class="line"><span>}</span></span></code></pre></div><p><code>pop</code> 方法在队头删除元素 <code>n</code>，也很好写：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>public void pop(int n) {</span></span>
<span class="line"><span>    if (n == q.getFirst()) {</span></span>
<span class="line"><span>        q.pollFirst();</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>之所以要判断 <code>data.front() == n</code>，是因为我们想删除的队头元素 <code>n</code> 可能已经被「压扁」了，可能已经不存在了，所以这时候就不用删除了：</p><p><img src="`+h+`" alt=""></p><p>至此，单调队列设计完毕，看下完整的解题代码：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>/* 单调队列的实现 */</span></span>
<span class="line"><span>class MonotonicQueue {</span></span>
<span class="line"><span>    LinkedList‹Integer› q = new LinkedList‹›();</span></span>
<span class="line"><span>    public void push(int n) {</span></span>
<span class="line"><span>        // 将小于 n 的元素全部删除</span></span>
<span class="line"><span>        while (!q.isEmpty() &amp;&amp; q.getLast() ‹ n) {</span></span>
<span class="line"><span>            q.pollLast();</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        // 然后将 n 加入尾部</span></span>
<span class="line"><span>        q.addLast(n);</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    public int max() {</span></span>
<span class="line"><span>        return q.getFirst();</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    public void pop(int n) {</span></span>
<span class="line"><span>        if (n == q.getFirst()) {</span></span>
<span class="line"><span>            q.pollFirst();</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>/* 解题函数的实现 */</span></span>
<span class="line"><span>int[] maxSlidingWindow(int[] nums, int k) {</span></span>
<span class="line"><span>    MonotonicQueue window = new MonotonicQueue();</span></span>
<span class="line"><span>    List‹Integer› res = new ArrayList‹›();</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    for (int i = 0; i ‹ nums.length; i++) {</span></span>
<span class="line"><span>        if (i ‹ k - 1) {</span></span>
<span class="line"><span>            //先填满窗口的前 k - 1</span></span>
<span class="line"><span>            window.push(nums[i]);</span></span>
<span class="line"><span>        } else {</span></span>
<span class="line"><span>            // 窗口向前滑动，加入新数字</span></span>
<span class="line"><span>            window.push(nums[i]);</span></span>
<span class="line"><span>            // 记录当前窗口的最大值</span></span>
<span class="line"><span>            res.add(window.max());</span></span>
<span class="line"><span>            // 移出旧数字</span></span>
<span class="line"><span>            window.pop(nums[i - k + 1]);</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    // 需要转成 int[] 数组再返回</span></span>
<span class="line"><span>    int[] arr = new int[res.size()];</span></span>
<span class="line"><span>    for (int i = 0; i ‹ res.size(); i++) {</span></span>
<span class="line"><span>        arr[i] = res.get(i);</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    return arr;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>有一点细节问题不要忽略，在实现 <code>MonotonicQueue</code> 时，我们使用了 Java 的 <code>LinkedList</code>，因为链表结构支持在头部和尾部快速增删元素；而在解法代码中的 <code>res</code> 则使用的 <code>ArrayList</code> 结构，因为后续会按照索引取元素，所以数组结构更合适。</p><p>读者可能疑惑，<code>push</code> 操作中含有 while 循环，时间复杂度应该不是 <code>O(1)</code> 呀，那么本算法的时间复杂度应该不是线性时间吧？</p><p>单独看 <code>push</code> 操作的复杂度确实不是 <code>O(1)</code>，但是算法整体的复杂度依然是 <code>O(N)</code> 线性时间。要这样想，<code>nums</code> 中的每个元素最多被 <code>push</code> 和 <code>pop</code> 一次，没有任何多余操作，所以整体的复杂度还是 <code>O(N)</code>。</p><p>空间复杂度就很简单了，就是窗口的大小 <code>O(k)</code>。</p><p>好了，本文就讲到这里，相信你已经掌握了单调队列和单调栈的核心逻辑。</p><p>注意 Python 默认的优先队列是小根堆，对应单调队列代码如下：</p><div class="language-python vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">python</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">class</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> Solution</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">:</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    def</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> maxSlidingWindow</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(self, nums: List[</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">int</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">], k: </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">int</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">) -&gt; List[</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">int</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">]:</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        n </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> len</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(nums)</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">        # 注意 Python 默认的优先队列是小根堆</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        q </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> [(</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">nums[i], i) </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">for</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> i </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">in</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> range</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(k)]</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        heapq.heapify(q)</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        ans </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> [</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">q[</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">][</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">]]</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        for</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> i </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">in</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> range</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(k, n):</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">            heapq.heappush(q, (</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">nums[i], i))</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">            while</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> q[</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">][</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">1</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">] </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">&lt;=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> i </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> k:</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">                heapq.heappop(q)</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">            ans.append(</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">-</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">q[</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">][</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">0</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">])</span></span>
<span class="line"><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">        </span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        return</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> ans</span></span></code></pre></div><h3 id="作业" tabindex="-1">作业 <a class="header-anchor" href="#作业" aria-label="Permalink to &quot;作业&quot;">​</a></h3><p><a href="https://leetcode-cn.com/problems/next-greater-element-i" target="_blank" rel="noreferrer">496.下一个更大元素I（简单）</a></p><h3 id="附加题" tabindex="-1">附加题 <a class="header-anchor" href="#附加题" aria-label="Permalink to &quot;附加题&quot;">​</a></h3><p><a href="https://leetcode-cn.com/problems/sliding-window-maximum" target="_blank" rel="noreferrer">239.滑动窗口最大值（困难）</a></p><p><a href="https://leetcode-cn.com/problems/daily-temperatures/" target="_blank" rel="noreferrer">739.每日温度（中等）</a></p><p>提示：这个问题本质上也是找 Next Greater Number，只不过现在不是问你 Next Greater Number 是多少，而是问你当前距离 Next Greater Number 的距离而已。</p><p><a href="https://leetcode-cn.com/problems/next-greater-element-ii" target="_blank" rel="noreferrer">503.下一个更大元素II（中等）</a></p>`,72)])])}const b=n(o,[["render",d]]);export{y as __pageData,b as default};
