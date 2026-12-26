import{_ as a,o as n,c as p,a2 as i}from"./chunks/framework.BHh_Wo17.js";const e="/assets/6b28a54ec2b9d911.9cDcBqCl.png",l="/assets/0602c88630cbdabd.DmlxFN-d.png",t="/assets/88a7380f55d5aaf1.C5_B0pMP.png",c="/assets/a1eeda77bded563a.BjmIk_-4.png",h="/assets/1d11f3f0b3e2306d.Chejceus.png",u=JSON.parse('{"title":"day15-LRU 算法实现","description":"","frontmatter":{},"headers":[],"relativePath":"21 天算法挑战/day15-LRU 算法实现.md","filePath":"21 天算法挑战/day15-LRU 算法实现.md"}'),k={name:"21 天算法挑战/day15-LRU 算法实现.md"};function d(o,s,r,y,g,E){return n(),p("div",null,[...s[0]||(s[0]=[i('<h1 id="day15-lru-算法实现" tabindex="-1">day15-LRU 算法实现 <a class="header-anchor" href="#day15-lru-算法实现" aria-label="Permalink to &quot;day15-LRU 算法实现&quot;">​</a></h1><h2 id="lru-算法实现" tabindex="-1">LRU 算法实现 <a class="header-anchor" href="#lru-算法实现" aria-label="Permalink to &quot;LRU 算法实现&quot;">​</a></h2><p>LRU 算法就是一种<strong>缓存淘汰策略</strong>，原理不难，但是面试中写出没有 bug 的算法比较有技巧，需要对数据结构进行层层抽象和拆解，本文就教你写一手漂亮的代码。</p><p>计算机的缓存容量有限，如果缓存满了就要删除一些内容，给新内容腾位置。但问题是，删除哪些内容呢？我们肯定希望删掉哪些没什么用的缓存，而把有用的数据继续留在缓存里，方便之后继续使用。那么，什么样的数据，我们判定为「有用的」的数据呢？</p><p>LRU 缓存淘汰算法就是一种常用策略。<strong>LRU 的全称是 Least Recently Used，也就是说我们认为最近使用过的数据应该是是「有用的」，很久都没用过的数据应该是无用的，内存满了就优先删那些很久没用过的数据。</strong></p><p>举个简单的例子，安卓手机都可以把软件放到后台运行，比如我先后打开了「设置」「手机管家」「日历」，那么现在他们在后台排列的顺序是这样的：</p><p><img src="'+e+'" alt=""></p><p>但是这时候如果我访问了一下「设置」界面，那么「设置」就会被提前到第一个，变成这样：</p><p><img src="'+l+'" alt=""></p><p>假设我的手机只允许我同时开 3 个应用程序，现在已经满了。那么如果我新开了一个应用「时钟」，就必须关闭一个应用为「时钟」腾出一个位置，关那个呢？</p><p>按照 LRU 的策略，就关最底下的「手机管家」，因为那是最久未使用的，然后把新开的应用放到最上面：</p><p><img src="'+t+`" alt=""></p><p>现在你应该理解 LRU（Least Recently Used）策略了。当然还有其他缓存淘汰策略，比如不要按访问的时序来淘汰，而是按访问频率（LFU 策略）来淘汰等等，各有应用场景。本文讲解 LRU 算法策略。</p><h3 id="一、lru-算法描述" tabindex="-1">一、LRU 算法描述 <a class="header-anchor" href="#一、lru-算法描述" aria-label="Permalink to &quot;一、LRU 算法描述&quot;">​</a></h3><p>力扣第 146 题「LRU缓存机制」就是让你设计数据结构：</p><p>首先要接收一个 <code>capacity</code> 参数作为缓存的最大容量，然后实现两个 API，一个是 <code>put(key, val)</code> 方法存入键值对，另一个是 <code>get(key)</code> 方法获取 <code>key</code> 对应的 <code>val</code>，如果 <code>key</code> 不存在则返回 -1。</p><p>注意哦，<code>get</code> 和 <code>put</code> 方法必须都是 <code>O(1)</code> 的时间复杂度，我们举个具体例子来看看 LRU 算法怎么工作。</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>/* 缓存容量为 2 */</span></span>
<span class="line"><span>LRUCache cache = new LRUCache(2);</span></span>
<span class="line"><span>// 你可以把 cache 理解成一个队列</span></span>
<span class="line"><span>// 假设左边是队头，右边是队尾</span></span>
<span class="line"><span>// 最近使用的排在队头，久未使用的排在队尾</span></span>
<span class="line"><span>// 圆括号表示键值对 (key, val)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>cache.put(1, 1);</span></span>
<span class="line"><span>// cache = [(1, 1)]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>cache.put(2, 2);</span></span>
<span class="line"><span>// cache = [(2, 2), (1, 1)]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>cache.get(1);       // 返回 1</span></span>
<span class="line"><span>// cache = [(1, 1), (2, 2)]</span></span>
<span class="line"><span>// 解释：因为最近访问了键 1，所以提前至队头</span></span>
<span class="line"><span>// 返回键 1 对应的值 1</span></span>
<span class="line"><span></span></span>
<span class="line"><span>cache.put(3, 3);</span></span>
<span class="line"><span>// cache = [(3, 3), (1, 1)]</span></span>
<span class="line"><span>// 解释：缓存容量已满，需要删除内容空出位置</span></span>
<span class="line"><span>// 优先删除久未使用的数据，也就是队尾的数据</span></span>
<span class="line"><span>// 然后把新的数据插入队头</span></span>
<span class="line"><span></span></span>
<span class="line"><span>cache.get(2);       // 返回 -1 (未找到)</span></span>
<span class="line"><span>// cache = [(3, 3), (1, 1)]</span></span>
<span class="line"><span>// 解释：cache 中不存在键为 2 的数据</span></span>
<span class="line"><span></span></span>
<span class="line"><span>cache.put(1, 4);    </span></span>
<span class="line"><span>// cache = [(1, 4), (3, 3)]</span></span>
<span class="line"><span>// 解释：键 1 已存在，把原始值 1 覆盖为 4</span></span>
<span class="line"><span>// 不要忘了也要将键值对提前到队头</span></span></code></pre></div><h3 id="二、lru-算法设计" tabindex="-1">二、LRU 算法设计 <a class="header-anchor" href="#二、lru-算法设计" aria-label="Permalink to &quot;二、LRU 算法设计&quot;">​</a></h3><p>分析上面的操作过程，要让 <code>put</code> 和 <code>get</code> 方法的时间复杂度为 O(1)，我们可以总结出 <code>cache</code> 这个数据结构必要的条件：</p><p>1、显然 <code>cache</code> 中的元素必须有时序，以区分最近使用的和久未使用的数据，当容量满了之后要删除最久未使用的那个元素腾位置。</p><p>2、我们要在 <code>cache</code> 中快速找某个 <code>key</code> 是否已存在并得到对应的 <code>val</code>；</p><p>3、每次访问 <code>cache</code> 中的某个 <code>key</code>，需要将这个元素变为最近使用的，也就是说 <code>cache</code> 要支持在任意位置快速插入和删除元素。</p><p>那么，什么数据结构同时符合上述条件呢？哈希表查找快，但是数据无固定顺序；链表有顺序之分，插入删除快，但是查找慢。所以结合一下，形成一种新的数据结构：哈希链表 <code>LinkedHashMap</code>。</p><p><mark>LRU 缓存算法的核心数据结构就是</mark><strong><mark>哈希链表</mark></strong><mark>，</mark><strong><mark>双向链表和哈希表的结合体</mark></strong><mark>。</mark>这个数据结构长这样：</p><p><img src="`+c+`" alt=""></p><p>借助这个结构，我们来逐一分析上面的 3 个条件：</p><p>1、如果我们每次默认从链表尾部添加元素，那么显然越靠尾部的元素就是最近使用的，越靠头部的元素就是最久未使用的。</p><p>2、对于某一个 <code>key</code>，我们可以通过哈希表快速定位到链表中的节点，从而取得对应 <code>val</code>。</p><p>3、链表显然是支持在任意位置快速插入和删除的，改改指针就行。只不过传统的链表无法按照索引快速访问某一个位置的元素，而这里借助哈希表，可以通过 <code>key</code> 快速映射到任意一个链表节点，然后进行插入和删除。</p><p><strong>也许读者会问，为什么要是双向链表，单链表行不行？另外，既然哈希表中已经存了</strong> <code>**key**</code><strong>，为什么链表中还要存</strong> <code>**key**</code> <strong>和</strong> <code>**val**</code> <strong>呢，只存</strong> <code>**val**</code> <strong>不就行了</strong>？</p><p>想的时候都是问题，只有做的时候才有答案。这样设计的原因，必须等我们亲自实现 LRU 算法之后才能理解，所以我们开始看代码吧～</p><h3 id="三、代码实现" tabindex="-1">三、代码实现 <a class="header-anchor" href="#三、代码实现" aria-label="Permalink to &quot;三、代码实现&quot;">​</a></h3><p>很多编程语言都有内置的哈希链表或者类似 LRU 功能的库函数，但是为了帮大家理解算法的细节，我们先自己造轮子实现一遍 LRU 算法，然后再使用 Java 内置的 <code>LinkedHashMap</code> 来实现一遍。</p><p>首先，我们把双链表的节点类写出来，为了简化，<code>key</code> 和 <code>val</code> 都认为是 int 类型：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class Node {</span></span>
<span class="line"><span>    public int key, val;</span></span>
<span class="line"><span>    public Node next, prev;</span></span>
<span class="line"><span>    public Node(int k, int v) {</span></span>
<span class="line"><span>        this.key = k;</span></span>
<span class="line"><span>        this.val = v;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>然后依靠我们的 <code>Node</code> 类型构建一个双链表，实现几个 LRU 算法必须的 API：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class DoubleList {  </span></span>
<span class="line"><span>    // 头尾虚节点</span></span>
<span class="line"><span>    private Node head, tail;  </span></span>
<span class="line"><span>    // 链表元素数</span></span>
<span class="line"><span>    private int size;</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    public DoubleList() {</span></span>
<span class="line"><span>        // 初始化双向链表的数据</span></span>
<span class="line"><span>        head = new Node(0, 0);</span></span>
<span class="line"><span>        tail = new Node(0, 0);</span></span>
<span class="line"><span>        head.next = tail;</span></span>
<span class="line"><span>        tail.prev = head;</span></span>
<span class="line"><span>        size = 0;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    // 在链表尾部添加节点 x，时间 O(1)</span></span>
<span class="line"><span>    public void addLast(Node x) {</span></span>
<span class="line"><span>        x.prev = tail.prev;</span></span>
<span class="line"><span>        x.next = tail;</span></span>
<span class="line"><span>        tail.prev.next = x;</span></span>
<span class="line"><span>        tail.prev = x;</span></span>
<span class="line"><span>        size++;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    // 删除链表中的 x 节点（x 一定存在）</span></span>
<span class="line"><span>    // 由于是双链表且给的是目标 Node 节点，时间 O(1)</span></span>
<span class="line"><span>    public void remove(Node x) {</span></span>
<span class="line"><span>        x.prev.next = x.next;</span></span>
<span class="line"><span>        x.next.prev = x.prev;</span></span>
<span class="line"><span>        size--;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    // 删除链表中第一个节点，并返回该节点，时间 O(1)</span></span>
<span class="line"><span>    public Node removeFirst() {</span></span>
<span class="line"><span>        if (head.next == tail)</span></span>
<span class="line"><span>            return null;</span></span>
<span class="line"><span>        Node first = head.next;</span></span>
<span class="line"><span>        remove(first);</span></span>
<span class="line"><span>        return first;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    // 返回链表长度，时间 O(1)</span></span>
<span class="line"><span>    public int size() { return size; }</span></span>
<span class="line"><span></span></span>
<span class="line"><span>}</span></span></code></pre></div><p>到这里就能回答刚才「为什么必须要用双向链表」的问题了，因为我们需要删除操作。删除一个节点不光要得到该节点本身的指针，也需要操作其前驱节点的指针，而双向链表才能支持直接查找前驱，保证操作的时间复杂度 O(1)。</p><p><strong>注意我们实现的双链表 API 只能从尾部插入，也就是说靠尾部的数据是最近使用的，靠头部的数据是最久为使用的</strong>。</p><p>有了双向链表的实现，我们只需要在 LRU 算法中把它和哈希表结合起来即可，先搭出代码框架：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class LRUCache {</span></span>
<span class="line"><span>    // key -› Node(key, val)</span></span>
<span class="line"><span>    private HashMap‹Integer, Node› map;</span></span>
<span class="line"><span>    // Node(k1, v1) ‹-› Node(k2, v2)...</span></span>
<span class="line"><span>    private DoubleList cache;</span></span>
<span class="line"><span>    // 最大容量</span></span>
<span class="line"><span>    private int cap;</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    public LRUCache(int capacity) {</span></span>
<span class="line"><span>        this.cap = capacity;</span></span>
<span class="line"><span>        map = new HashMap‹›();</span></span>
<span class="line"><span>        cache = new DoubleList();</span></span>
<span class="line"><span>    }</span></span></code></pre></div><p>先不慌去实现 LRU 算法的 <code>get</code> 和 <code>put</code> 方法。由于我们要同时维护一个双链表 <code>cache</code> 和一个哈希表 <code>map</code>，很容易漏掉一些操作，比如说删除某个 <code>key</code> 时，在 <code>cache</code> 中删除了对应的 <code>Node</code>，但是却忘记在 <code>map</code> 中删除 <code>key</code>。</p><p><strong>解决这种问题的有效方法是：在这两种数据结构之上提供一层抽象 API</strong>。</p><p>说的有点玄幻，实际上很简单，就是尽量让 LRU 的主方法 <code>get</code> 和 <code>put</code> 避免直接操作 <code>map</code> 和 <code>cache</code> 的细节。我们可以先实现下面几个函数：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>/* 将某个 key 提升为最近使用的 */</span></span>
<span class="line"><span>private void makeRecently(int key) {</span></span>
<span class="line"><span>    Node x = map.get(key);</span></span>
<span class="line"><span>    // 先从链表中删除这个节点</span></span>
<span class="line"><span>    cache.remove(x);</span></span>
<span class="line"><span>    // 重新插到队尾</span></span>
<span class="line"><span>    cache.addLast(x);</span></span>
<span class="line"><span>}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>/* 添加最近使用的元素 */</span></span>
<span class="line"><span>private void addRecently(int key, int val) {</span></span>
<span class="line"><span>    Node x = new Node(key, val);</span></span>
<span class="line"><span>    // 链表尾部就是最近使用的元素</span></span>
<span class="line"><span>    cache.addLast(x);</span></span>
<span class="line"><span>    // 别忘了在 map 中添加 key 的映射</span></span>
<span class="line"><span>    map.put(key, x);</span></span>
<span class="line"><span>}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>/* 删除某一个 key */</span></span>
<span class="line"><span>private void deleteKey(int key) {</span></span>
<span class="line"><span>    Node x = map.get(key);</span></span>
<span class="line"><span>    // 从链表中删除</span></span>
<span class="line"><span>    cache.remove(x);</span></span>
<span class="line"><span>    // 从 map 中删除</span></span>
<span class="line"><span>    map.remove(key);</span></span>
<span class="line"><span>}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>/* 删除最久未使用的元素 */</span></span>
<span class="line"><span>private void removeLeastRecently() {</span></span>
<span class="line"><span>    // 链表头部的第一个元素就是最久未使用的</span></span>
<span class="line"><span>    Node deletedNode = cache.removeFirst();</span></span>
<span class="line"><span>    // 同时别忘了从 map 中删除它的 key</span></span>
<span class="line"><span>    int deletedKey = deletedNode.key;</span></span>
<span class="line"><span>    map.remove(deletedKey);</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>这里就能回答之前的问答题「为什么要在链表中同时存储 key 和 val，而不是只存储 val」，注意 <code>removeLeastRecently</code> 函数中，我们需要用 <code>deletedNode</code> 得到 <code>deletedKey</code>。</p><p>也就是说，当缓存容量已满，我们不仅仅要删除最后一个 <code>Node</code> 节点，还要把 <code>map</code> 中映射到该节点的 <code>key</code> 同时删除，而这个 <code>key</code> 只能由 <code>Node</code> 得到。如果 <code>Node</code> 结构中只存储 <code>val</code>，那么我们就无法得知 <code>key</code> 是什么，就无法删除 <code>map</code> 中的键，造成错误。</p><p>上述方法就是简单的操作封装，调用这些函数可以避免直接操作 <code>cache</code> 链表和 <code>map</code> 哈希表，下面我先来实现 LRU 算法的 <code>get</code> 方法：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>public int get(int key) {</span></span>
<span class="line"><span>    if (!map.containsKey(key)) {</span></span>
<span class="line"><span>        return -1;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    // 将该数据提升为最近使用的</span></span>
<span class="line"><span>    makeRecently(key);</span></span>
<span class="line"><span>    return map.get(key).val;</span></span>
<span class="line"><span>}</span></span></code></pre></div><p><code>put</code> 方法稍微复杂一些，我们先来画个图搞清楚它的逻辑：</p><p><img src="`+h+`" alt=""></p><p>这样我们可以轻松写出 <code>put</code> 方法的代码：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>public void put(int key, int val) {</span></span>
<span class="line"><span>    if (map.containsKey(key)) {</span></span>
<span class="line"><span>        // 删除旧的数据</span></span>
<span class="line"><span>        deleteKey(key);</span></span>
<span class="line"><span>        // 新插入的数据为最近使用的数据</span></span>
<span class="line"><span>        addRecently(key, val);</span></span>
<span class="line"><span>        return;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    if (cap == cache.size()) {</span></span>
<span class="line"><span>        // 删除最久未使用的元素</span></span>
<span class="line"><span>        removeLeastRecently();</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    // 添加为最近使用的元素</span></span>
<span class="line"><span>    addRecently(key, val);</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>至此，你应该已经完全掌握 LRU 算法的原理和实现了，我们最后用 Java 的内置类型 <code>LinkedHashMap</code> 来实现 LRU 算法，逻辑和之前完全一致，我就不过多解释了：</p><div class="language-plain vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">plain</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class LRUCache {</span></span>
<span class="line"><span>    int cap;</span></span>
<span class="line"><span>    LinkedHashMap‹Integer, Integer› cache = new LinkedHashMap‹›();</span></span>
<span class="line"><span>    public LRUCache(int capacity) { </span></span>
<span class="line"><span>        this.cap = capacity;</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    public int get(int key) {</span></span>
<span class="line"><span>        if (!cache.containsKey(key)) {</span></span>
<span class="line"><span>            return -1;</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        // 将 key 变为最近使用</span></span>
<span class="line"><span>        makeRecently(key);</span></span>
<span class="line"><span>        return cache.get(key);</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    public void put(int key, int val) {</span></span>
<span class="line"><span>        if (cache.containsKey(key)) {</span></span>
<span class="line"><span>            // 修改 key 的值</span></span>
<span class="line"><span>            cache.put(key, val);</span></span>
<span class="line"><span>            // 将 key 变为最近使用</span></span>
<span class="line"><span>            makeRecently(key);</span></span>
<span class="line"><span>            return;</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        </span></span>
<span class="line"><span>        if (cache.size() ›= this.cap) {</span></span>
<span class="line"><span>            // 链表头部就是最久未使用的 key</span></span>
<span class="line"><span>            int oldestKey = cache.keySet().iterator().next();</span></span>
<span class="line"><span>            cache.remove(oldestKey);</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        // 将新的 key 添加链表尾部</span></span>
<span class="line"><span>        cache.put(key, val);</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>    private void makeRecently(int key) {</span></span>
<span class="line"><span>        int val = cache.get(key);</span></span>
<span class="line"><span>        // 删除 key，重新插入到队尾</span></span>
<span class="line"><span>        cache.remove(key);</span></span>
<span class="line"><span>        cache.put(key, val);</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>}</span></span></code></pre></div><p>至此，LRU 算法就没有什么神秘的了。</p><h3 id="作业" tabindex="-1">作业 <a class="header-anchor" href="#作业" aria-label="Permalink to &quot;作业&quot;">​</a></h3><p><a href="https://leetcode-cn.com/problems/lru-cache/" target="_blank" rel="noreferrer">146.LRU缓存机制（中等）</a></p><blockquote><p>collections.OrderedDict 有序字典在迭代操作的时候会保持元素被插入时的顺序，其背后实现就是一个哈希链表。哈希链表是哈希表和链表的结合体，哈希表的每一个位置存放的实际上是一个链表的节点，这些节点又通过首尾相连形成双向链表。</p></blockquote><ul><li><strong>Python 实现如下：</strong></li></ul><div class="language-python vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">python</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">class</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> LRUCache</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">:</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    def</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> __init__</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(self, capacity: </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">int</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">):</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">        self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.cap </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> capacity</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">        # from collections import OrderedDict</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">        # OrderedDict = dict + 双向链表</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">        self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.od </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> OrderedDict()</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    def</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> get</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(self, key: </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">int</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">) -&gt; </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">int</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">:</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        if</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> key </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">in</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.od:</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">            self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.od.move_to_end(key)</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">            return</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.od[key]</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        else</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">:</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">            return</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> -</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">1</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    def</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> put</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(self, key: </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">int</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">, value: </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">int</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">) -&gt; </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">None</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">:</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        if</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> key </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">in</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.od:</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">            self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.od.move_to_end(key)</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">        self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.od[key] </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> value</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        if</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> len</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.od)</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">&gt;</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.cap:</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">            self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.od.popitem(</span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">last</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">False</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">)</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;"># Your LRUCache object will be instantiated and called as such:</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;"># obj = LRUCache(capacity)</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;"># param_1 = obj.get(key)</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;"># obj.put(key,value)</span></span></code></pre></div><div class="language-python vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">python</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">class</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> LRUCache</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">:</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    def</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> __init__</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(self, capacity: </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">int</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">):</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">        self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.capacity </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> capacity</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">        # from collections import OrderedDict</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">        # OrderedDict = dict + 双向链表</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">        self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.cache </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> OrderedDict()  </span><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;"># key -&gt; value</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    def</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> get</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(self, key: </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">int</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">) -&gt; </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">int</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">:</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        if</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> key </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">not</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> in</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.cache:  </span><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;"># 没有这本书</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">            return</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;"> -</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">1</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">        # 有这本书，把这本书抽出来，放到最上面（last=False 表示移到链表头）</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">        self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.cache.move_to_end(key, </span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">last</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">False</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">)</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        return</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.cache[key]</span></span>
<span class="line"></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">    def</span><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;"> put</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(self, key: </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">int</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">, value: </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">int</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">) -&gt; </span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">None</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">:</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">        self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.cache[key] </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;"> value  </span><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;"># 添加 key value 或者更新 value</span></span>
<span class="line"><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;">        # 把这本书抽出来，放到最上面（last=False 表示移到链表头）</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">        self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.cache.move_to_end(key, </span><span style="--shiki-light:#E36209;--shiki-dark:#FFAB70;">last</span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">=</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">False</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">)</span></span>
<span class="line"><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">        if</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> len</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">(</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.cache) </span><span style="--shiki-light:#D73A49;--shiki-dark:#F97583;">&gt;</span><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;"> self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.capacity:  </span><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;"># 书太多了</span></span>
<span class="line"><span style="--shiki-light:#005CC5;--shiki-dark:#79B8FF;">            self</span><span style="--shiki-light:#24292E;--shiki-dark:#E1E4E8;">.cache.popitem()  </span><span style="--shiki-light:#6A737D;--shiki-dark:#6A737D;"># 去掉最后一本书</span></span></code></pre></div>`,63)])])}const v=a(k,[["render",d]]);export{u as __pageData,v as default};
