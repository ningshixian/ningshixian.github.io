import{_ as a,o as n,c as e,a4 as p}from"./chunks/framework.CDVCf0yS.js";const o="/assets/e29f2e02926e7174.BWESaWZT.png",c="/assets/116c6c5b47886200.qaCqIzls.png",d="/assets/ce07fbad3a760d7e.CLURz3jf.png",l="/assets/d92b6428ca3809fb.DlWhiuMu.png",t="/assets/c2659c3dd324588d.DnX39kwt.png",i="/assets/615be9de8ed06cac.Dl8DBaXY.png",_=JSON.parse('{"title":"day09-链表技巧汇总","description":"","frontmatter":{},"headers":[],"relativePath":"21 天算法挑战/day09-链表技巧汇总.md","filePath":"21 天算法挑战/day09-链表技巧汇总.md"}'),r={name:"21 天算法挑战/day09-链表技巧汇总.md"};function h(g,s,u,f,k,b){return n(),e("div",null,[...s[0]||(s[0]=[p('<h1 id="day09-链表技巧汇总" tabindex="-1">day09-链表技巧汇总 <a class="header-anchor" href="#day09-链表技巧汇总" aria-label="Permalink to &quot;day09-链表技巧汇总&quot;">​</a></h1><h2 id="链表技巧汇总" tabindex="-1">链表技巧汇总 <a class="header-anchor" href="#链表技巧汇总" aria-label="Permalink to &quot;链表技巧汇总&quot;">​</a></h2><p>单链表有很多巧妙的操作，本文就来总结几个常规思维不容易想到的小技巧。</p><h3 id="单链表的倒数第-k-个节点" tabindex="-1">单链表的倒数第 k 个节点 <a class="header-anchor" href="#单链表的倒数第-k-个节点" aria-label="Permalink to &quot;单链表的倒数第 k 个节点&quot;">​</a></h3><p>从前往后寻找单链表的第 <code>k</code> 个节点很简单，一个 for 循环遍历过去就找到了，但是如何寻找从后往前数的第 <code>k</code> 个节点呢？</p><p>那你可能说，假设链表有 <code>n</code> 个节点，倒数第 <code>k</code> 个节点就是正数第 <code>n - k</code> 个节点，不也是一个 for 循环的事儿吗？</p><p>是的，但是算法题一般只给你一个 <code>ListNode</code> 头结点代表一条单链表，你不能直接得出这条链表的长度 <code>n</code>，而需要先遍历一遍链表算出 <code>n</code> 的值，然后再遍历链表计算第 <code>n - k</code> 个节点。</p><p>也就是说，这个解法需要遍历两次链表，遍历 <code>n + n - k</code> 个节点，才能得到出倒数第 <code>k</code> 个节点。</p><p>那么，我们能不能<strong>只遍历一次链表</strong>，即只遍历 <code>n</code> 个节点，就算出倒数第 <code>k</code> 个节点？</p><p>可以的，这就比较巧妙了，假设 <code>k = 2</code>，思路如下：</p><p>首先，我们先让一个指针 <code>p1</code> 指向链表的头节点 <code>head</code>，然后走 <code>k</code> 步：</p><p><img src="'+o+'" alt=""></p><p>现在的 <code>p1</code>，只要再走 <code>n - k</code> 步，就能走到链表末尾的空指针了对吧？</p><p>趁这个时候，再用一个指针 <code>p2</code> 指向链表头节点 <code>head</code>：</p><p><img src="'+c+'" alt=""></p><p>接下来就很显然了，让 <code>p2</code> 跟着 <code>p1</code> 同时向前走，<code>p1</code> 走到链表末尾的空指针时走了 <code>n - k</code> 步，<code>p2</code> 也走了 <code>n - k</code> 步，也就是链表的倒数第 <code>k</code> 个节点：</p><p><img src="'+d+`" alt=""></p><p>这样，只遍历了一次链表，就获得了倒数第 <code>k</code> 个节点 <code>p2</code>。</p><p>没想到吧？上述逻辑的代码如下：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>// 返回链表的倒数第 k 个节点</span></span>
<span class="line"><span>ListNode findFromEnd(ListNode head, int k) {</span></span>
<span class="line"><span>    ListNode p1 = head;</span></span>
<span class="line"><span>    // p1 先走 k 步</span></span>
<span class="line"><span>    for (int i = 0; i ‹ k; i++) {</span></span>
<span class="line"><span>        p1 = p1.next;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    ListNode p2 = head;</span></span>
<span class="line"><span>    // p1 和 p2 同时走 n - k 步</span></span>
<span class="line"><span>    while (p1 != null) {</span></span>
<span class="line"><span>        p2 = p2.next;</span></span>
<span class="line"><span>        p1 = p1.next;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    // p2 现在指向第 n - k 个节点</span></span>
<span class="line"><span>    return p2;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>很多链表相关的算法题都会用到这个技巧，如果你知道了这个套路就手到擒来，我就不一一列举了，浪费篇幅。</p><p>当然，如果用 big O 表示法来计算时间复杂度，无论遍历一次链表和遍历两次链表的时间复杂度都是 <code>O(N)</code>，但上述这个算法的实际速度肯定更快，也更有技巧性。</p><h3 id="单链表的中点" tabindex="-1">单链表的中点 <a class="header-anchor" href="#单链表的中点" aria-label="Permalink to &quot;单链表的中点&quot;">​</a></h3><p>问题的关键也在于我们无法直接得到单链表的长度 <code>n</code>，常规方法也是先遍历链表计算 <code>n</code>，再遍历一次得到第 <code>n / 2</code> 个节点，也就是中间节点。</p><p>如果想一次遍历就得到中间节点，也需要耍点小聪明，使用「快慢指针」的技巧：</p><p>我们让两个指针 <code>slow</code> 和 <code>fast</code> 分别指向链表头结点 <code>head</code>。</p><p><strong>每当慢指针</strong> <code>**slow**</code> <strong>前进一步，快指针</strong> <code>**fast**</code> <strong>就前进两步，这样，当</strong> <code>**fast**</code> <strong>走到链表末尾时，</strong><code>**slow**</code> <strong>就指向了链表中点</strong>。</p><p>上述思路的代码实现如下：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>ListNode middleNode(ListNode head) {</span></span>
<span class="line"><span>    // 快慢指针初始化指向 head</span></span>
<span class="line"><span>    ListNode slow = head, fast = head;</span></span>
<span class="line"><span>    // 快指针走到末尾时停止</span></span>
<span class="line"><span>    while (fast != null &amp;&amp; fast.next != null) {</span></span>
<span class="line"><span>        // 慢指针走一步，快指针走两步</span></span>
<span class="line"><span>        slow = slow.next;</span></span>
<span class="line"><span>        fast = fast.next.next;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    // 慢指针指向中点</span></span>
<span class="line"><span>    return slow;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>需要注意的是，如果链表长度为偶数，也就是说中点有两个的时候，我们这个解法返回的节点是靠后的那个节点。</p><p>力扣第 876 题「链表的中间结点」就可以直接套这个解法。</p><p>另外，这段代码稍加修改就可以直接用到判断链表成环的算法题上。</p><h3 id="判断链表是否包含环" tabindex="-1">判断链表是否包含环 <a class="header-anchor" href="#判断链表是否包含环" aria-label="Permalink to &quot;判断链表是否包含环&quot;">​</a></h3><p>判断链表是否包含环属于经典问题了，解决方案也是用快慢指针：</p><p>每当慢指针 <code>slow</code> 前进一步，快指针 <code>fast</code> 就前进两步。</p><p>如果 <code>fast</code> 最终遇到空指针，说明链表中没有环；如果 <code>fast</code> 最终和 <code>slow</code> 相遇，那肯定是 <code>fast</code> 超过了 <code>slow</code> 一圈，说明链表中含有环。</p><p>只需要把寻找链表中点的代码稍加修改就行了：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>boolean hasCycle(ListNode head) {</span></span>
<span class="line"><span>    // 快慢指针初始化指向 head</span></span>
<span class="line"><span>    ListNode slow = head, fast = head;</span></span>
<span class="line"><span>    // 快指针走到末尾时停止</span></span>
<span class="line"><span>    while (fast != null &amp;&amp; fast.next != null) {</span></span>
<span class="line"><span>        // 慢指针走一步，快指针走两步</span></span>
<span class="line"><span>        slow = slow.next;</span></span>
<span class="line"><span>        fast = fast.next.next;</span></span>
<span class="line"><span>        // 快慢指针相遇，说明含有环</span></span>
<span class="line"><span>        if (slow == fast) {</span></span>
<span class="line"><span>            return true;</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    // 不包含环</span></span>
<span class="line"><span>    return false;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>当然，这个问题还有进阶版：如果链表中含有环，如何计算这个环的起点？这个留作作业。</p><h3 id="两个链表是否相交" tabindex="-1">两个链表是否相交 <a class="header-anchor" href="#两个链表是否相交" aria-label="Permalink to &quot;两个链表是否相交&quot;">​</a></h3><p>这个问题有意思，也是力扣第 160 题「相交链表」函数签名如下：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>ListNode getIntersectionNode(ListNode headA, ListNode headB);</span></span></code></pre></div><p>给你输入两个链表的头结点 <code>headA</code> 和 <code>headB</code>，这两个链表可能存在相交。</p><p>如果相交，你的算法应该返回相交的那个节点；如果没相交，则返回 null。</p><p>比如题目给我们举的例子，如果输入的两个链表如下图：</p><p><img src="`+l+'" alt=""></p><p>那么我们的算法应该返回 <code>c1</code> 这个节点。</p><p>这个题直接的想法可能是用 <code>HashSet</code> 记录一个链表的所有节点，然后和另一条链表对比，但这就需要额外的空间。</p><p>如果不用额外的空间，只使用两个指针，你如何做呢？</p><p>难点在于，由于两条链表的长度可能不同，两条链表之间的节点无法对应：</p><p><img src="'+t+'" alt=""></p><p>如果用两个指针 <code>p1</code> 和 <code>p2</code> 分别在两条链表上前进，并不能<strong>同时</strong>走到公共节点，也就无法得到相交节点 <code>c1</code>。</p><p><strong>所以，解决这个问题的关键是，通过某些方式，让</strong> <code>**p1**</code> <strong>和</strong> <code>**p2**</code> <strong>能够同时到达相交节点</strong> <code>**c1**</code>。</p><p>所以，我们可以让 <code>p1</code> 遍历完链表 <code>A</code> 之后开始遍历链表 <code>B</code>，让 <code>p2</code> 遍历完链表 <code>B</code> 之后开始遍历链表 <code>A</code>，这样相当于「逻辑上」两条链表接在了一起。</p><p>如果这样进行拼接，就可以让 <code>p1</code> 和 <code>p2</code> 同时进入公共部分，也就是同时到达相交节点 <code>c1</code>：</p><p><img src="'+i+`" alt=""></p><p>那你可能会问，如果说两个链表没有相交点，是否能够正确的返回 null 呢？</p><p>这个逻辑可以覆盖这种情况的，相当于 <code>c1</code> 节点是 null 空指针嘛，可以正确返回 null。</p><p>按照这个思路，可以写出如下代码：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>ListNode getIntersectionNode(ListNode headA, ListNode headB) {</span></span>
<span class="line"><span>    // p1 指向 A 链表头结点，p2 指向 B 链表头结点</span></span>
<span class="line"><span>    ListNode p1 = headA, p2 = headB;</span></span>
<span class="line"><span>    while (p1 != p2) {</span></span>
<span class="line"><span>        // p1 走一步，如果走到 A 链表末尾，转到 B 链表</span></span>
<span class="line"><span>        if (p1 == null) p1 = headB;</span></span>
<span class="line"><span>        else            p1 = p1.next;</span></span>
<span class="line"><span>        // p2 走一步，如果走到 B 链表末尾，转到 A 链表</span></span>
<span class="line"><span>        if (p2 == null) p2 = headA;</span></span>
<span class="line"><span>        else            p2 = p2.next;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    return p1;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>这样，这道题就解决了，空间复杂度为 <code>O(1)</code>，时间复杂度为 <code>O(N)</code>。</p><p>好了，本文就讲到这里，相信你已经掌握了链表一系列操作的核心逻辑。</p><h3 id="作业" tabindex="-1">作业 <a class="header-anchor" href="#作业" aria-label="Permalink to &quot;作业&quot;">​</a></h3><p><a href="https://leetcode-cn.com/problems/linked-list-cycle" target="_blank" rel="noreferrer">141.环形链表（简单）</a></p><p><a href="https://leetcode-cn.com/problems/middle-of-the-linked-list/" target="_blank" rel="noreferrer">876. 链表的中间结点</a></p><h3 id="附加题" tabindex="-1">附加题 <a class="header-anchor" href="#附加题" aria-label="Permalink to &quot;附加题&quot;">​</a></h3><p><a href="https://leetcode-cn.com/problems/intersection-of-two-linked-lists/" target="_blank" rel="noreferrer">160. 相交链表</a></p><p><a href="https://leetcode-cn.com/problems/linked-list-cycle-ii" target="_blank" rel="noreferrer">142.环形链表II（简单）</a></p><p><a href="https://leetcode-cn.com/problems/remove-nth-node-from-end-of-list" target="_blank" rel="noreferrer">19.删除链表倒数第 N 个元素（中等）</a></p>`,69)])])}const x=a(r,[["render",h]]);export{_ as __pageData,x as default};
