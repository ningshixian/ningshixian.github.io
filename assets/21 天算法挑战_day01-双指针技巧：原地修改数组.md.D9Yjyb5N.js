import{_ as a,o as n,c as e,a2 as p}from"./chunks/framework.BHh_Wo17.js";const l="/assets/d0b0054bf06fea18.Djdkro3a.png",t="/assets/b548503888c35abf.dqK3jybI.gif",o="/assets/824ed99d7cfa1806.BKcJt8H9.gif",i="/assets/7408bc026def8aac.DB5utJSd.png",g=JSON.parse('{"title":"day01-双指针技巧：原地修改数组","description":"","frontmatter":{},"headers":[],"relativePath":"21 天算法挑战/day01-双指针技巧：原地修改数组.md","filePath":"21 天算法挑战/day01-双指针技巧：原地修改数组.md"}'),c={name:"21 天算法挑战/day01-双指针技巧：原地修改数组.md"};function d(r,s,h,u,m,f){return n(),e("div",null,[...s[0]||(s[0]=[p('<h1 id="day01-双指针技巧-原地修改数组" tabindex="-1">day01-双指针技巧：原地修改数组 <a class="header-anchor" href="#day01-双指针技巧-原地修改数组" aria-label="Permalink to &quot;day01-双指针技巧：原地修改数组&quot;">​</a></h1><h2 id="双指针技巧-原地修改数组" tabindex="-1">双指针技巧：原地修改数组 <a class="header-anchor" href="#双指针技巧-原地修改数组" aria-label="Permalink to &quot;双指针技巧：原地修改数组&quot;">​</a></h2><p>我们知道对于数组来说，在尾部插入、删除元素是比较高效的，时间复杂度是 O(1)，但是如果在中间或者开头插入、删除元素，就会涉及数据的搬移，时间复杂度为 O(N)，效率较低。</p><p>那么这篇文章我们来看几个场景，讲一讲如何在原地修改数组，避免数据的搬移。</p><h3 id="有序数组-链表去重" tabindex="-1">有序数组/链表去重 <a class="header-anchor" href="#有序数组-链表去重" aria-label="Permalink to &quot;有序数组/链表去重&quot;">​</a></h3><p>先讲讲如何对一个有序数组去重，先看下题目：</p><p><img src="'+l+`" alt=""></p><p>函数签名如下：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>int removeDuplicates(int[] nums);</span></span></code></pre></div><p>显然，由于数组已经排序，所以重复的元素一定连在一起，找出它们并不难，但如果毎找到一个重复元素就立即删除它，就是在数组中间进行删除操作，整个时间复杂度是会达到 O(N^2)。</p><p>简单解释一下什么是原地修改：</p><p>如果不是原地修改的话，我们直接 new 一个 <code>int[]</code> 数组，把去重之后的元素放进这个新数组中，然后返回这个新数组即可。</p><p>但是原地删除，不允许我们 new 新数组，只能在原数组上操作，然后返回一个长度，这样就可以通过返回的长度和原始数组得到我们去重后的元素有哪些了。</p><p>这种需求在数组相关的算法题中时非常常见的，通用解法就是使用快慢指针技巧。</p><p>我们让慢指针 <code>slow</code> 走在后面，快指针 <code>fast</code> 走在前面探路，找到一个不重复的元素就告诉 <code>slow</code> 并让 <code>slow</code> 前进一步。这样当 <code>fast</code> 指针遍历完整个数组 <code>nums</code> 后，<code>**nums[0..slow]**</code> <strong>就是不重复元素</strong>。</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>int removeDuplicates(int[] nums) {</span></span>
<span class="line"><span>    if (nums.length == 0) {</span></span>
<span class="line"><span>        return 0;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    int slow = 0, fast = 0;</span></span>
<span class="line"><span>    while (fast ‹ nums.length) {</span></span>
<span class="line"><span>        if (nums[fast] != nums[slow]) {</span></span>
<span class="line"><span>            slow++;</span></span>
<span class="line"><span>            // 维护 nums[0..slow] 无重复</span></span>
<span class="line"><span>            nums[slow] = nums[fast];</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        fast++;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    // 数组长度为索引 + 1</span></span>
<span class="line"><span>    return slow + 1;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>看下算法执行的过程：</p><p><img src="`+t+`" alt=""></p><p>再简单扩展一下，如果给你一个有序链表，如何去重呢？这是力扣第 83 题，其实和数组去重是一模一样的，唯一的区别是把数组赋值操作变成操作指针而已：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>ListNode deleteDuplicates(ListNode head) {</span></span>
<span class="line"><span>    if (head == null) return null;</span></span>
<span class="line"><span>    ListNode slow = head, fast = head;</span></span>
<span class="line"><span>    while (fast != null) {</span></span>
<span class="line"><span>        if (fast.val != slow.val) {</span></span>
<span class="line"><span>            // nums[slow] = nums[fast];</span></span>
<span class="line"><span>            slow.next = fast;</span></span>
<span class="line"><span>            // slow++;</span></span>
<span class="line"><span>            slow = slow.next;</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        // fast++</span></span>
<span class="line"><span>        fast = fast.next;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    // 断开与后面重复元素的连接</span></span>
<span class="line"><span>    slow.next = null;</span></span>
<span class="line"><span>    return head;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p><img src="`+o+'" alt=""></p><h3 id="移除元素" tabindex="-1">移除元素 <a class="header-anchor" href="#移除元素" aria-label="Permalink to &quot;移除元素&quot;">​</a></h3><p>这是力扣第 27 题，看下题目：</p><p><img src="'+i+`" alt=""></p><p>函数签名如下：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>int removeElement(int[] nums, int val);</span></span></code></pre></div><p>题目要求我们把 <code>nums</code> 中所有值为 <code>val</code> 的元素原地删除，依然需要使用 <a href="https://app6aigdwnl3832.h5.xiaoeknow.com/v1/course/%E7%AE%97%E6%B3%95%E6%80%9D%E7%BB%B4%E7%B3%BB%E5%88%97/%E5%8F%8C%E6%8C%87%E9%92%88%E6%8A%80%E5%B7%A7.md" target="_blank" rel="noreferrer">双指针技巧</a> 中的快慢指针：</p><p>如果 <code>fast</code> 遇到需要去除的元素，则直接跳过，否则就告诉 <code>slow</code> 指针，并让 <code>slow</code> 前进一步。</p><p>这和前面说到的数组去重问题解法思路是完全一样的，就不画 GIF 了，直接看代码：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>int removeElement(int[] nums, int val) {</span></span>
<span class="line"><span>    int fast = 0, slow = 0;</span></span>
<span class="line"><span>    while (fast ‹ nums.length) {</span></span>
<span class="line"><span>        if (nums[fast] != val) {</span></span>
<span class="line"><span>            nums[slow] = nums[fast];</span></span>
<span class="line"><span>            slow++;</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        fast++;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    return slow;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p><strong>注意这里和有序数组去重的解法有一个重要不同</strong>，我们这里是先给 <code>nums[slow]</code> 赋值然后再给 <code>slow++</code>，这样可以保证 <code>nums[0..slow-1]</code> 是不包含值为 <code>val</code> 的元素的，最后的结果数组长度就是 <code>slow</code>。</p><p>本文就到这里，请你完成如下作业，进行巩固。</p><h3 id="作业" tabindex="-1">作业 <a class="header-anchor" href="#作业" aria-label="Permalink to &quot;作业&quot;">​</a></h3><p><a href="https://leetcode-cn.com/problems/remove-duplicates-from-sorted-array/" target="_blank" rel="noreferrer">26.删除排序数组中的重复项（简单）</a></p><p><a href="https://leetcode-cn.com/problems/remove-element/" target="_blank" rel="noreferrer">27.移除元素（简单）</a></p><h3 id="附加题" tabindex="-1">附加题 <a class="header-anchor" href="#附加题" aria-label="Permalink to &quot;附加题&quot;">​</a></h3><p><a href="https://leetcode-cn.com/problems/move-zeroes/" target="_blank" rel="noreferrer">283.移动零（简单）</a></p><p><a href="https://leetcode-cn.com/problems/remove-duplicates-from-sorted-list/" target="_blank" rel="noreferrer">83.删除排序链表中的重复元素（简单）</a></p>`,38)])])}const _=a(c,[["render",d]]);export{g as __pageData,_ as default};
