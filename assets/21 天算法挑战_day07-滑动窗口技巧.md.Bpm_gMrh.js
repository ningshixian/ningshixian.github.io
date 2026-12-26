import{_ as n,o as a,c as p,a4 as e}from"./chunks/framework.CDVCf0yS.js";const l="/assets/dfd66b77b6d571a3.P8UUwJHA.png",i="/assets/5bbd2a4da5d603e2.uC4YSede.png",c="/assets/ceee7a67888cbcf7.BHwIrsAL.png",t="/assets/0eabebc6cbb1d40b.D6xgTxuq.png",d="/assets/23e02ea36e33ecce.DJPphHSu.png",o="/assets/397a3341c83ae3d6.CUL4R_Eo.png",r="/assets/e5983232a01af681.Bx75kdSF.png",_=JSON.parse('{"title":"day07-滑动窗口技巧","description":"","frontmatter":{},"headers":[],"relativePath":"21 天算法挑战/day07-滑动窗口技巧.md","filePath":"21 天算法挑战/day07-滑动窗口技巧.md"}'),h={name:"21 天算法挑战/day07-滑动窗口技巧.md"};function g(u,s,f,b,m,w){return a(),p("div",null,[...s[0]||(s[0]=[e(`<h1 id="day07-滑动窗口技巧" tabindex="-1">day07-滑动窗口技巧 <a class="header-anchor" href="#day07-滑动窗口技巧" aria-label="Permalink to &quot;day07-滑动窗口技巧&quot;">​</a></h1><h2 id="滑动窗口技巧" tabindex="-1">滑动窗口技巧 <a class="header-anchor" href="#滑动窗口技巧" aria-label="Permalink to &quot;滑动窗口技巧&quot;">​</a></h2><p>本文就解决一类最难掌握的双指针技巧：滑动窗口技巧。总结出一套框架，可以保你闭着眼睛都能写出正确的解法。</p><p>说起滑动窗口算法，很多读者都会头疼。这个算法技巧的思路非常简单，就是维护一个窗口，不断滑动，然后更新答案么。LeetCode 上有起码 10 道运用滑动窗口算法的题目，难度都是中等和困难。该算法的大致逻辑如下：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>int left = 0, right = 0;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>while (right ‹ s.size()) {</span></span>
<span class="line"><span>    // 增大窗口</span></span>
<span class="line"><span>    window.add(s[right]);</span></span>
<span class="line"><span>    right++;</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    while (window needs shrink) {</span></span>
<span class="line"><span>        // 缩小窗口</span></span>
<span class="line"><span>        window.remove(s[left]);</span></span>
<span class="line"><span>        left++;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>这个算法技巧的时间复杂度是 O(N)，比字符串暴力算法要高效得多。</p><p>其实困扰大家的，不是算法的思路，而是各种细节问题。比如说如何向窗口中添加新元素，如何缩小窗口，在窗口滑动的哪个阶段更新结果。即便你明白了这些细节，也容易出 bug，找 bug 还不知道怎么找，真的挺让人心烦的。</p><p><strong>所以今天我就写一套滑动窗口算法的代码框架，我连再哪里做输出 debug 都给你写好了，以后遇到相关的问题，你就默写出来如下框架然后改三个地方就行，还不会出 bug</strong>：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>/* 滑动窗口算法框架 */</span></span>
<span class="line"><span>void slidingWindow(string s, string t) {</span></span>
<span class="line"><span>    unordered_map‹char, int› need, window;</span></span>
<span class="line"><span>    for (char c : t) need[c]++;</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    int left = 0, right = 0;</span></span>
<span class="line"><span>    int valid = 0; </span></span>
<span class="line"><span>    while (right ‹ s.size()) {</span></span>
<span class="line"><span>        // c 是将移入窗口的字符</span></span>
<span class="line"><span>        char c = s[right];</span></span>
<span class="line"><span>        // 右移窗口</span></span>
<span class="line"><span>        right++;</span></span>
<span class="line"><span>        // 进行窗口内数据的一系列更新</span></span>
<span class="line"><span>        ...</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        /*** debug 输出的位置 ***/</span></span>
<span class="line"><span>        printf(&quot;window: [%d, %d)\\n&quot;, left, right);</span></span>
<span class="line"><span>        /********************/</span></span>
<span class="line"><span>        </span></span>
<span class="line"><span>        // 判断左侧窗口是否要收缩</span></span>
<span class="line"><span>        while (window needs shrink) {</span></span>
<span class="line"><span>            // d 是将移出窗口的字符</span></span>
<span class="line"><span>            char d = s[left];</span></span>
<span class="line"><span>            // 左移窗口</span></span>
<span class="line"><span>            left++;</span></span>
<span class="line"><span>            // 进行窗口内数据的一系列更新</span></span>
<span class="line"><span>            ...</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>}</span></span></code></pre></div><p><strong>其中两处</strong> <code>**...**</code> <strong>表示的更新窗口数据的地方，到时候你直接往里面填就行了</strong>。</p><p>而且，这两个 <code>...</code> 处的操作分别是右移和左移窗口更新操作，等会你会发现它们操作是完全对称的。</p><p>下面就直接上<strong>四道</strong> LeetCode 原题来套这个框架，其中第一道题会详细说明其原理，后面四道就直接闭眼睛秒杀了。</p><p>因为滑动窗口很多时候都是在处理字符串相关的问题，Java 处理字符串不方便，所以本文代码为 C++ 实现。不会用到什么编程方面的奇技淫巧，但是还是简单介绍一下一些用到的数据结构，以免有的读者因为语言的细节问题阻碍对算法思想的理解：</p><p><code>unordered_map</code> 就是哈希表（字典），它的一个方法 <code>count(key)</code> 相当于 Java 的 <code>containsKey(key)</code> 可以判断键 key 是否存在。</p><p>可以使用方括号访问键对应的值 <code>map[key]</code>。需要注意的是，如果该 <code>key</code> 不存在，C++ 会自动创建这个 key，并把 <code>map[key]</code> 赋值为 0。</p><p>所以代码中多次出现的 <code>map[key]++</code> 相当于 Java 的 <code>map.put(key, map.getOrDefault(key, 0) + 1)</code>。</p><h3 id="一、最小覆盖子串" tabindex="-1">一、最小覆盖子串 <a class="header-anchor" href="#一、最小覆盖子串" aria-label="Permalink to &quot;一、最小覆盖子串&quot;">​</a></h3><p>LeetCode 76 题，Minimum Window Substring，难度 Hard：</p><p><img src="`+l+`" alt=""></p><p>就是说要在 <code>S</code>(source) 中找到包含 <code>T</code>(target) 中全部字母的一个子串，且这个子串一定是所有可能子串中最短的。</p><p>如果我们使用暴力解法，代码大概是这样的：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>for (int i = 0; i ‹ s.size(); i++)</span></span>
<span class="line"><span>    for (int j = i + 1; j ‹ s.size(); j++)</span></span>
<span class="line"><span>        if s[i:j] 包含 t 的所有字母:</span></span>
<span class="line"><span>            更新答案</span></span></code></pre></div><p>思路很直接，但是显然，这个算法的复杂度肯定大于 O(N^2) 了，不好。</p><p><strong>滑动窗口算法的思路是这样</strong>：</p><p>1、我们在字符串 <code>S</code> 中使用双指针中的左右指针技巧，初始化 <code>left = right = 0</code>，把索引<strong>左闭右开</strong>区间 <code>[left, right)</code> 称为一个「窗口」。</p><p>2、我们先不断地增加 <code>right</code> 指针扩大窗口 <code>[left, right)</code>，直到窗口中的字符串符合要求（包含了 <code>T</code> 中的所有字符）。</p><p>3、此时，我们停止增加 <code>right</code>，转而不断增加 <code>left</code> 指针缩小窗口 <code>[left, right)</code>，直到窗口中的字符串不再符合要求（不包含 <code>T</code> 中的所有字符了）。同时，每次增加 <code>left</code>，我们都要更新一轮结果。</p><p>4、重复第 2 和第 3 步，直到 <code>right</code> 到达字符串 <code>S</code> 的尽头。</p><p>这个思路其实也不难，**第 2 步相当于在寻找一个「可行解」，然后第 3 步在优化这个「可行解」，最终找到最优解，**也就是最短的覆盖子串。左右指针轮流前进，窗口大小增增减减，窗口不断向右滑动，这就是「滑动窗口」这个名字的来历。</p><p>下面画图理解一下，<code>needs</code> 和 <code>window</code> 相当于计数器，分别记录 <code>T</code> 中字符出现次数和「窗口」中的相应字符的出现次数。</p><p>初始状态：</p><p><img src="`+i+'" alt=""></p><p>增加 <code>right</code>，直到窗口 <code>[left, right]</code> 包含了 <code>T</code> 中所有字符：</p><p><img src="'+c+'" alt=""></p><p>现在开始增加 <code>left</code>，缩小窗口 <code>[left, right]</code>。</p><p><img src="'+t+'" alt=""></p><p>直到窗口中的字符串不再符合要求，<code>left</code> 不再继续移动。</p><p><img src="'+d+`" alt=""></p><p>之后重复上述过程，先移动 <code>right</code>，再移动 <code>left</code>…… 直到 <code>right</code> 指针到达字符串 <code>S</code> 的末端，算法结束。</p><p>如果你能够理解上述过程，恭喜，你已经完全掌握了滑动窗口算法思想。<strong>现在我们来看看这个滑动窗口代码框架怎么用</strong>：</p><p>首先，初始化 <code>window</code> 和 <code>need</code> 两个哈希表，记录窗口中的字符和需要凑齐的字符：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>unordered_map‹char, int› need, window;</span></span>
<span class="line"><span>for (char c : t) need[c]++;</span></span></code></pre></div><p>然后，使用 <code>left</code> 和 <code>right</code> 变量初始化窗口的两端，不要忘了，区间 <code>[left, right)</code> 是左闭右开的，所以初始情况下窗口没有包含任何元素：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>int left = 0, right = 0;</span></span>
<span class="line"><span>int valid = 0; </span></span>
<span class="line"><span>while (right ‹ s.size()) {</span></span>
<span class="line"><span>    // 开始滑动</span></span>
<span class="line"><span>}</span></span></code></pre></div><p><strong>其中</strong> <code>**valid**</code> <strong>变量表示窗口中满足</strong> <code>**need**</code> <strong>条件的字符个数</strong>，如果 <code>valid</code> 和 <code>need.size</code> 的大小相同，则说明窗口已满足条件，已经完全覆盖了串 <code>T</code>。</p><p><strong>现在开始套模板，只需要思考以下四个问题</strong>：</p><p>1、当移动 <code>right</code> 扩大窗口，即加入字符时，应该更新哪些数据？</p><p>2、什么条件下，窗口应该暂停扩大，开始移动 <code>left</code> 缩小窗口？</p><p>3、当移动 <code>left</code> 缩小窗口，即移出字符时，应该更新哪些数据？</p><p>4、我们要的结果应该在扩大窗口时还是缩小窗口时进行更新？</p><p>如果一个字符进入窗口，应该增加 <code>window</code> 计数器；如果一个字符将移出窗口的时候，应该减少 <code>window</code> 计数器；当 <code>valid</code> 满足 <code>need</code> 时应该收缩窗口；应该在收缩窗口的时候更新最终结果。</p><p>下面是完整代码：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>string minWindow(string s, string t) {</span></span>
<span class="line"><span>    unordered_map‹char, int› need, window;</span></span>
<span class="line"><span>    for (char c : t) need[c]++;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    int left = 0, right = 0;</span></span>
<span class="line"><span>    int valid = 0;</span></span>
<span class="line"><span>    // 记录最小覆盖子串的起始索引及长度</span></span>
<span class="line"><span>    int start = 0, len = INT_MAX;</span></span>
<span class="line"><span>    while (right ‹ s.size()) {</span></span>
<span class="line"><span>        // c 是将移入窗口的字符</span></span>
<span class="line"><span>        char c = s[right];</span></span>
<span class="line"><span>        // 右移窗口</span></span>
<span class="line"><span>        right++;</span></span>
<span class="line"><span>        // 进行窗口内数据的一系列更新</span></span>
<span class="line"><span>        if (need.count(c)) {</span></span>
<span class="line"><span>            window[c]++;</span></span>
<span class="line"><span>            if (window[c] == need[c])</span></span>
<span class="line"><span>                valid++;</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        // 判断左侧窗口是否要收缩</span></span>
<span class="line"><span>        while (valid == need.size()) {</span></span>
<span class="line"><span>            // 在这里更新最小覆盖子串</span></span>
<span class="line"><span>            if (right - left ‹ len) {</span></span>
<span class="line"><span>                start = left;</span></span>
<span class="line"><span>                len = right - left;</span></span>
<span class="line"><span>            }</span></span>
<span class="line"><span>            // d 是将移出窗口的字符</span></span>
<span class="line"><span>            char d = s[left];</span></span>
<span class="line"><span>            // 左移窗口</span></span>
<span class="line"><span>            left++;</span></span>
<span class="line"><span>            // 进行窗口内数据的一系列更新</span></span>
<span class="line"><span>            if (need.count(d)) {</span></span>
<span class="line"><span>                if (window[d] == need[d])</span></span>
<span class="line"><span>                    valid--;</span></span>
<span class="line"><span>                window[d]--;</span></span>
<span class="line"><span>            }                    </span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    // 返回最小覆盖子串</span></span>
<span class="line"><span>    return len == INT_MAX ?</span></span>
<span class="line"><span>        &quot;&quot; : s.substr(start, len);</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>需要注意的是，当我们发现某个字符在 <code>window</code> 的数量满足了 <code>need</code> 的需要，就要更新 <code>valid</code>，表示有一个字符已经满足要求。而且，你能发现，两次对窗口内数据的更新操作是完全对称的</p><p>当 <code>valid == need.size()</code> 时，说明 <code>T</code> 中所有字符已经被覆盖，已经得到一个可行的覆盖子串，现在应该开始收缩窗口了，以便得到「最小覆盖子串」。</p><p>移动 <code>left</code> 收缩窗口时，窗口内的字符都是可行解，所以应该在收缩窗口的阶段进行最小覆盖子串的更新，以便从可行解中找到长度最短的最终结果。</p><p>至此，应该可以完全理解这套框架了，滑动窗口算法又不难，就是细节问题让人烦得很。<strong>以后遇到滑动窗口算法，你就按照这框架写代码，保准没有 bug，还省事儿</strong>。</p><p>下面就直接利用这套框架秒杀几道题吧，你基本上一眼就能看出思路了。</p><h3 id="二、字符串排列" tabindex="-1">二、字符串排列 <a class="header-anchor" href="#二、字符串排列" aria-label="Permalink to &quot;二、字符串排列&quot;">​</a></h3><p>LeetCode 567 题，Permutation in String，难度 Medium：</p><p><img src="`+o+`" alt=""></p><p>注意哦，输入的 <code>s1</code> 是可以包含重复字符的，所以这个题难度不小。</p><p>这种题目，是明显的滑动窗口算法，<strong>相当给你一个</strong> <code>**S**</code> <strong>和一个</strong> <code>**T**</code><strong>，请问你</strong> <code>**S**</code> <strong>中是否存在一个子串，包含</strong> <code>**T**</code> <strong>中所有字符且不包含其他字符</strong>？</p><p>首先，先复制粘贴之前的算法框架代码，然后明确刚才提出的 4 个问题，即可写出这道题的答案：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>// 判断 s 中是否存在 t 的排列</span></span>
<span class="line"><span>bool checkInclusion(string t, string s) {</span></span>
<span class="line"><span>    unordered_map‹char, int› need, window;</span></span>
<span class="line"><span>    for (char c : t) need[c]++;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    int left = 0, right = 0;</span></span>
<span class="line"><span>    int valid = 0;</span></span>
<span class="line"><span>    while (right ‹ s.size()) {</span></span>
<span class="line"><span>        char c = s[right];</span></span>
<span class="line"><span>        right++;</span></span>
<span class="line"><span>        // 进行窗口内数据的一系列更新</span></span>
<span class="line"><span>        if (need.count(c)) {</span></span>
<span class="line"><span>            window[c]++;</span></span>
<span class="line"><span>            if (window[c] == need[c])</span></span>
<span class="line"><span>                valid++;</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        // 判断左侧窗口是否要收缩</span></span>
<span class="line"><span>        while (right - left ›= t.size()) {</span></span>
<span class="line"><span>            // 在这里判断是否找到了合法的子串</span></span>
<span class="line"><span>            if (valid == need.size())</span></span>
<span class="line"><span>                return true;</span></span>
<span class="line"><span>            char d = s[left];</span></span>
<span class="line"><span>            left++;</span></span>
<span class="line"><span>            // 进行窗口内数据的一系列更新</span></span>
<span class="line"><span>            if (need.count(d)) {</span></span>
<span class="line"><span>                if (window[d] == need[d])</span></span>
<span class="line"><span>                    valid--;</span></span>
<span class="line"><span>                window[d]--;</span></span>
<span class="line"><span>            }</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    // 未找到符合条件的子串</span></span>
<span class="line"><span>    return false;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>对于这道题的解法代码，基本上和最小覆盖子串一模一样，只需要改变两个地方：</p><p>1、本题移动 <code>left</code> 缩小窗口的时机是窗口大小大于 <code>t.size()</code> 时，应为排列嘛，显然长度应该是一样的。</p><p>2、当发现 <code>valid == need.size()</code> 时，就说明窗口中就是一个合法的排列，所以立即返回 <code>true</code>。</p><p>至于如何处理窗口的扩大和缩小，和最小覆盖子串完全相同。</p><h3 id="三、最长无重复子串" tabindex="-1">三、最长无重复子串 <a class="header-anchor" href="#三、最长无重复子串" aria-label="Permalink to &quot;三、最长无重复子串&quot;">​</a></h3><p>这是 LeetCode 第 3 题，Longest Substring Without Repeating Characters，难度 Medium：</p><p><img src="`+r+`" alt=""></p><p>这个题终于有了点新意，不是一套框架就出答案，不过反而更简单了，稍微改一改框架就行了：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>int lengthOfLongestSubstring(string s) {</span></span>
<span class="line"><span>    unordered_map‹char, int› window;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    int left = 0, right = 0;</span></span>
<span class="line"><span>    int res = 0; // 记录结果</span></span>
<span class="line"><span>    while (right ‹ s.size()) {</span></span>
<span class="line"><span>        char c = s[right];</span></span>
<span class="line"><span>        right++;</span></span>
<span class="line"><span>        // 进行窗口内数据的一系列更新</span></span>
<span class="line"><span>        window[c]++;</span></span>
<span class="line"><span>        // 判断左侧窗口是否要收缩</span></span>
<span class="line"><span>        while (window[c] › 1) {</span></span>
<span class="line"><span>            char d = s[left];</span></span>
<span class="line"><span>            left++;</span></span>
<span class="line"><span>            // 进行窗口内数据的一系列更新</span></span>
<span class="line"><span>            window[d]--;</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        // 在这里更新答案</span></span>
<span class="line"><span>        res = max(res, right - left);</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    return res;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>这就是变简单了，连 <code>need</code> 和 <code>valid</code> 都不需要，而且更新窗口内数据也只需要简单的更新计数器 <code>window</code> 即可。</p><p>当 <code>window[c]</code> 值大于 1 时，说明窗口中存在重复字符，不符合条件，就该移动 <code>left</code> 缩小窗口了嘛。</p><p>唯一需要注意的是，在哪里更新结果 <code>res</code> 呢？我们要的是最长无重复子串，哪一个阶段可以保证窗口中的字符串是没有重复的呢？</p><p>这里和之前不一样，要在收缩窗口完成后更新 <code>res</code>，因为窗口收缩的 while 条件是存在重复元素，换句话说收缩完成后一定保证窗口中没有重复嘛。</p><p>好了，本文就讲到这里，相信你已经掌握了滑动窗口算法的核心逻辑。</p><h3 id="作业" tabindex="-1">作业 <a class="header-anchor" href="#作业" aria-label="Permalink to &quot;作业&quot;">​</a></h3><p><a href="https://leetcode-cn.com/problems/longest-substring-without-repeating-characters" target="_blank" rel="noreferrer">3.无重复字符的最长子串（中等）</a></p><h3 id="附加题" tabindex="-1">附加题 <a class="header-anchor" href="#附加题" aria-label="Permalink to &quot;附加题&quot;">​</a></h3><p><a href="https://leetcode-cn.com/problems/permutation-in-string" target="_blank" rel="noreferrer">567.字符串的排列（中等）</a></p><p><a href="https://leetcode-cn.com/problems/find-all-anagrams-in-a-string" target="_blank" rel="noreferrer">438.找到字符串中所有字母异位词（中等）</a></p><p><a href="https://leetcode-cn.com/problems/minimum-window-substring" target="_blank" rel="noreferrer">76.最小覆盖子串（困难）</a></p>`,85)])])}const k=n(h,[["render",g]]);export{_ as __pageData,k as default};
