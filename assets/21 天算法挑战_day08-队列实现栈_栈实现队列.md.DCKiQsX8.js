import{_ as a,o as n,c as p,a4 as e}from"./chunks/framework.CDVCf0yS.js";const l="/assets/cf4752d0767ae0c2.CQC5QKdq.png",i="/assets/7358a408db9a6289.B8pVsEmk.png",c="/assets/88e74b4e9e57a44d.BdFi5rLK.png",t="/assets/3625d6031dafe7ea.TvpWY8Z6.png",o="/assets/165ceaee606dc060.BxAYDiP8.png",d="/assets/d3ecb68be41f7ebc.C8qcdEfJ.png",r="/assets/3625d6031dafe7ea.TvpWY8Z6.png",y=JSON.parse('{"title":"day08-队列实现栈|栈实现队列","description":"","frontmatter":{},"headers":[],"relativePath":"21 天算法挑战/day08-队列实现栈_栈实现队列.md","filePath":"21 天算法挑战/day08-队列实现栈_栈实现队列.md"}'),h={name:"21 天算法挑战/day08-队列实现栈_栈实现队列.md"};function u(g,s,b,m,v,k){return n(),p("div",null,[...s[0]||(s[0]=[e('<h1 id="day08-队列实现栈-栈实现队列" tabindex="-1">day08-队列实现栈|栈实现队列 <a class="header-anchor" href="#day08-队列实现栈-栈实现队列" aria-label="Permalink to &quot;day08-队列实现栈|栈实现队列&quot;">​</a></h1><h2 id="队列实现栈-栈实现队列" tabindex="-1">队列实现栈|栈实现队列 <a class="header-anchor" href="#队列实现栈-栈实现队列" aria-label="Permalink to &quot;队列实现栈|栈实现队列&quot;">​</a></h2><p>队列是一种先进先出的数据结构，栈是一种先进后出的数据结构，形象一点就是这样：</p><p><img src="'+l+`" alt=""></p><p>这两种数据结构底层其实都是数组或者链表实现的，只是 API 限定了它们的特性，那么今天就来看看如何使用「栈」的特性来实现一个「队列」，如何用「队列」实现一个「栈」。</p><h3 id="一、用栈实现队列" tabindex="-1">一、用栈实现队列 <a class="header-anchor" href="#一、用栈实现队列" aria-label="Permalink to &quot;一、用栈实现队列&quot;">​</a></h3><p>首先，队列的 API 如下：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class MyQueue {</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    /** 添加元素到队尾 */</span></span>
<span class="line"><span>    public void push(int x);</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    /** 删除队头的元素并返回 */</span></span>
<span class="line"><span>    public int pop();</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    /** 返回队头元素 */</span></span>
<span class="line"><span>    public int peek();</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    /** 判断队列是否为空 */</span></span>
<span class="line"><span>    public boolean empty();</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>我们使用两个栈 <code>s1, s2</code> 就能实现一个队列的功能（这样放置栈可能更容易理解）：</p><p><img src="`+i+`" alt=""></p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class MyQueue {</span></span>
<span class="line"><span>    private Stack‹Integer› s1, s2;</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    public MyQueue() {</span></span>
<span class="line"><span>        s1 = new Stack‹›();</span></span>
<span class="line"><span>        s2 = new Stack‹›();</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    // ...</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>当调用 <code>push</code> 让元素入队时，只要把元素压入 <code>s1</code> 即可，比如说 <code>push</code> 进 3 个元素分别是 1,2,3，那么底层结构就是这样：</p><p><img src="`+c+`" alt=""></p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>/** 添加元素到队尾 */</span></span>
<span class="line"><span>public void push(int x) {</span></span>
<span class="line"><span>    s1.push(x);</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>那么如果这时候使用 <code>peek</code> 查看队头的元素怎么办呢？按道理队头元素应该是 1，但是在 <code>s1</code> 中 1 被压在栈底，现在就要轮到 <code>s2</code> 起到一个中转的作用了：当 <code>s2</code> 为空时，可以把 <code>s1</code> 的所有元素取出再添加进 <code>s2</code>，<strong>这时候</strong> <code>**s2**</code> <strong>中元素就是先进先出顺序了</strong>。</p><p><img src="`+t+`" alt=""></p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>/** 返回队头元素 */</span></span>
<span class="line"><span>public int peek() {</span></span>
<span class="line"><span>    if (s2.isEmpty())</span></span>
<span class="line"><span>        // 把 s1 元素压入 s2</span></span>
<span class="line"><span>        while (!s1.isEmpty())</span></span>
<span class="line"><span>            s2.push(s1.pop());</span></span>
<span class="line"><span>    return s2.peek();</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>同理，对于 <code>pop</code> 操作，只要操作 <code>s2</code> 就可以了。</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>/** 删除队头的元素并返回 */</span></span>
<span class="line"><span>public int pop() {</span></span>
<span class="line"><span>    // 先调用 peek 保证 s2 非空</span></span>
<span class="line"><span>    peek();</span></span>
<span class="line"><span>    return s2.pop();</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>最后，如何判断队列是否为空呢？如果两个栈都为空的话，就说明队列为空：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>/** 判断队列是否为空 */</span></span>
<span class="line"><span>public boolean empty() {</span></span>
<span class="line"><span>    return s1.isEmpty() &amp;&amp; s2.isEmpty();</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>至此，就用栈结构实现了一个队列，核心思想是利用两个栈互相配合。</p><p>值得一提的是，这几个操作的时间复杂度是多少呢？有点意思的是 <code>peek</code> 操作，调用它时可能触发 <code>while</code> 循环，这样的话时间复杂度是 O(N)，但是大部分情况下 <code>while</code> 循环不会被触发，时间复杂度是 O(1)。由于 <code>pop</code> 操作调用了 <code>peek</code>，它的时间复杂度和 <code>peek</code> 相同。</p><p>像这种情况，可以说它们的<strong>最坏时间复杂度</strong>是 O(N)，因为包含 <code>while</code> 循环，<strong>可能</strong>需要从 <code>s1</code> 往 <code>s2</code> 搬移元素。</p><p>但是它们的<strong>均摊时间复杂度</strong>是 O(1)，这个要这么理解：对于一个元素，最多只可能被搬运一次，也就是说 <code>peek</code> 操作平均到每个元素的时间复杂度是 O(1)。</p><h3 id="二、用队列实现栈" tabindex="-1">二、用队列实现栈 <a class="header-anchor" href="#二、用队列实现栈" aria-label="Permalink to &quot;二、用队列实现栈&quot;">​</a></h3><p>如果说双栈实现队列比较巧妙，那么用队列实现栈就比较简单粗暴了，只需要一个队列作为底层数据结构。首先看下栈的 API：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class MyStack {</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    /** 添加元素到栈顶 */</span></span>
<span class="line"><span>    public void push(int x);</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    /** 删除栈顶的元素并返回 */</span></span>
<span class="line"><span>    public int pop();</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    /** 返回栈顶元素 */</span></span>
<span class="line"><span>    public int top();</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    /** 判断栈是否为空 */</span></span>
<span class="line"><span>    public boolean empty();</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>先说 <code>push</code> API，直接将元素加入队列，同时记录队尾元素，因为队尾元素相当于栈顶元素，如果要 <code>top</code> 查看栈顶元素的话可以直接返回：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class MyStack {</span></span>
<span class="line"><span>    Queue‹Integer› q = new LinkedList‹›();</span></span>
<span class="line"><span>    int top_elem = 0;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    /** 添加元素到栈顶 */</span></span>
<span class="line"><span>    public void push(int x) {</span></span>
<span class="line"><span>        // x 是队列的队尾，是栈的栈顶</span></span>
<span class="line"><span>        q.offer(x);</span></span>
<span class="line"><span>        top_elem = x;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    /** 返回栈顶元素 */</span></span>
<span class="line"><span>    public int top() {</span></span>
<span class="line"><span>        return top_elem;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>我们的底层数据结构是先进先出的队列，每次 <code>pop</code> 只能从队头取元素；但是栈是后进先出，也就是说 <code>pop</code> API 要从队尾取元素。</p><p><img src="`+o+'" alt=""></p><p>解决方法简单粗暴，把队列前面的都取出来再加入队尾，让之前的队尾元素排到队头，这样就可以取出了：</p><p><img src="'+d+`" alt=""></p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>/** 删除栈顶的元素并返回 */</span></span>
<span class="line"><span>public int pop() {</span></span>
<span class="line"><span>    int size = q.size();</span></span>
<span class="line"><span>    while (size › 1) {</span></span>
<span class="line"><span>        q.offer(q.poll());</span></span>
<span class="line"><span>        size--;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    // 之前的队尾元素已经到了队头</span></span>
<span class="line"><span>    return q.poll();</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>这样实现还有一点小问题就是，原来的队尾元素被提到队头并删除了，但是 <code>top_elem</code> 变量没有更新，我们还需要一点小修改：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>/** 删除栈顶的元素并返回 */</span></span>
<span class="line"><span>public int pop() {</span></span>
<span class="line"><span>    int size = q.size();</span></span>
<span class="line"><span>    // 留下队尾 2 个元素</span></span>
<span class="line"><span>    while (size › 2) {</span></span>
<span class="line"><span>        q.offer(q.poll());</span></span>
<span class="line"><span>        size--;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    // 记录新的队尾元素</span></span>
<span class="line"><span>    top_elem = q.peek();</span></span>
<span class="line"><span>    q.offer(q.poll());</span></span>
<span class="line"><span>    // 删除之前的队尾元素</span></span>
<span class="line"><span>    return q.poll();</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>最后，API <code>empty</code> 就很容易实现了，只要看底层的队列是否为空即可：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>/** 判断栈是否为空 */</span></span>
<span class="line"><span>public boolean empty() {</span></span>
<span class="line"><span>    return q.isEmpty();</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>很明显，用队列实现栈的话，<code>pop</code> 操作时间复杂度是 O(N)，其他操作都是 O(1)。</p><p>个人认为，用队列实现栈是没啥亮点的问题，但是<strong>用双栈实现队列是值得学习的</strong>。</p><p><img src="`+r+'" alt=""></p><p>从栈 <code>s1</code> 搬运元素到 <code>s2</code> 之后，元素在 <code>s2</code> 中就变成了队列的先进先出顺序，这个特性有点类似「负负得正」，确实不太容易想到。</p><p>那么本文就讲到这里，相信你已经掌握了队列和栈互相转化的核心逻辑。</p><h3 id="作业" tabindex="-1">作业 <a class="header-anchor" href="#作业" aria-label="Permalink to &quot;作业&quot;">​</a></h3><p><a href="https://leetcode-cn.com/problems/implement-queue-using-stacks" target="_blank" rel="noreferrer">232.用栈实现队列（简单）</a></p><p><a href="https://leetcode-cn.com/problems/implement-stack-using-queues" target="_blank" rel="noreferrer">225.用队列实现栈（简单）</a></p>',47)])])}const f=a(h,[["render",u]]);export{y as __pageData,f as default};
