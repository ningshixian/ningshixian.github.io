# Python Tricks for LeetCode Questions

I've been spending a lot of time practicing on LeetCode recently, so I thought I'd share some of my favorite intermediate-level Python tricks. I'll also cover some newer features of Python you may not have started using yet. I'll start with basic tips and then move to more advanced ones.  
我最近花了很多时间在 LeetCode 上练习，所以我想分享一些我最喜欢的中级 Python 技巧。我也会涵盖一些你可能还没有开始使用的 Python 新特性。我会从基本技巧开始，然后逐步深入到更高级的内容。

### Get help()
Python's documentation is pretty great, and some of these examples are taken from there.  
Python 的文档非常棒，其中一些示例就来自那里。

For instance, if you just google "heapq", you'll see the official docs for heapq, which are often enough.  
例如，如果你直接在谷歌搜索 "heapq"，你会看到 heapq 的官方文档，这些文档通常就足够了。

However, it's also helpful to sometimes just quickly use `<font style="color:rgb(51, 51, 51);">help()</font>` in the shell. Here, I can't remember that `<font style="color:rgb(51, 51, 51);">push()</font>` is actually called `<font style="color:rgb(51, 51, 51);">append()</font>`.  
然而，有时候在 shell 中快速使用 `<font style="color:rgb(51, 51, 51);">help()</font>` 也很有帮助。在这里，我记不住 `<font style="color:rgb(51, 51, 51);">push()</font>` 实际上叫做 `<font style="color:rgb(51, 51, 51);">append()</font>` 。

```python
>>> help([])

>>> dir([])

>>> help([].append)
```

### enumerate()
If you need to loop over a list, you can use `<font style="color:rgb(51, 51, 51);">enumerate()</font>` to get both the item as well as the index. As a mnemonic, I like to think `<font style="color:rgb(51, 51, 51);">for (i, x) in enumerate(...)</font>`:  
如果你需要遍历一个列表，可以使用 `<font style="color:rgb(51, 51, 51);">enumerate()</font>` 来同时获取元素及其索引。作为一个助记符，我喜欢这样思考 `<font style="color:rgb(51, 51, 51);">for (i, x) in enumerate(...)</font>` ：

```python
for (i, x) in enumerate(some_list):
    ...
```

### items()
Similarly, you can get both the key and the value at the same time when looping over a dict using `<font style="color:rgb(51, 51, 51);">items()</font>`:  
同样地，当你在循环遍历字典时，可以使用 `<font style="color:rgb(51, 51, 51);">items()</font>` 同时获取键和值：

```python
for (k, v) in some_dict.items():
    ...
```

### [] vs. get()
Remember, when you use `<font style="color:rgb(51, 51, 51);">[]</font>` with a dict, if the value doesn't exist, you'll get a `<font style="color:rgb(51, 51, 51);">KeyError</font>`. Rather than see if an item is in the dict and then look up its value, you can use `<font style="color:rgb(51, 51, 51);">get()</font>`:  
记住，当你在字典中使用 `<font style="color:rgb(51, 51, 51);">[]</font>` 时，如果值不存在，你会得到 `<font style="color:rgb(51, 51, 51);">KeyError</font>` 。与其先检查一个项是否在字典中，然后再查找它的值，你可以使用 `<font style="color:rgb(51, 51, 51);">get()</font>` ：

```python
val = some_dict.get(key)  # It defaults to None.
if val is None:
    ...
```

Similarly, `<font style="color:rgb(51, 51, 51);">.setdefault()</font>` is sometimes helpful.  
类似地， `<font style="color:rgb(51, 51, 51);">.setdefault()</font>` 有时也很有用。

Some people prefer to just use `<font style="color:rgb(51, 51, 51);">[]</font>` and handle the `<font style="color:rgb(51, 51, 51);">KeyError</font>` since exceptions aren't as expensive in Python as they are in other languages.  
有些人更喜欢直接使用 `<font style="color:rgb(51, 51, 51);">[]</font>` 并处理 `<font style="color:rgb(51, 51, 51);">KeyError</font>` ，因为在 Python 中异常不像在其他语言中那么昂贵。

### range()比你想象的更智能
```python
for item in range(items):
    ...
    
for index in range(len(items)):
    ...
    
# Count by 2s.
for i in range(0, 100, 2):
    ...

# Count backward from 100 to 0 inclusive.
for i in range(100, -1, -1):
    ...
    
# Okay, Mr. Smarty Pants, I'm sure you knew all that, but did you know
# that you can pass a range object around, and it knows how to reverse
# itself via slice notation? :-P
r = range(100)
r = r[::-1]  # range(99, -1, -1)
```

### print(f'') 调试
Have you switched to Python's new format strings yet? They're more convenient and safer (from injection vulnerabilities) than `<font style="color:rgb(51, 51, 51);">%</font>` and `<font style="color:rgb(51, 51, 51);">.format()</font>`. They even have a syntax for outputing the thing as well as its value:  
你是否已经切换到 Python 的新格式字符串了？它们比 `<font style="color:rgb(51, 51, 51);">%</font>` 和 `<font style="color:rgb(51, 51, 51);">.format()</font>` 更方便和安全（防止注入漏洞）。它们甚至有一种语法可以同时输出对象及其值：

```python
# Got 2+2=4
print(f'Got {2+2=}')
```

### for else
Python has a feature that I haven't seen in other programming languages. Both `<font style="color:rgb(51, 51, 51);">for</font>` and `<font style="color:rgb(51, 51, 51);">while</font>` can be followed by an `<font style="color:rgb(51, 51, 51);">else</font>` clause, which is useful when you're searching for something.  
Python 有一个其他编程语言中未见过的特性。 `<font style="color:rgb(51, 51, 51);">for</font>` 和 `<font style="color:rgb(51, 51, 51);">while</font>` 都可以后接一个 `<font style="color:rgb(51, 51, 51);">else</font>` 子句，这在搜索时很有用。

```python
for item in some_list:
    if is_what_im_looking_for(item):
        print(f"Yay! It's {item}.")
        break
else:
    print("I couldn't find what I was looking for.")
```

### 使用列表作为栈
The cost of using a list as a stack is (amortized) O(1):  
使用列表作为栈的成本是（摊销）O(1)：

```python
elements = []
elements.append(element)  # Not push
element = elements.pop()
```

Note that inserting something at the beginning of the list or in the middle is more expensive it has to shift everything to the right--see `<font style="color:rgb(51, 51, 51);">deque</font>` below.  
注意在列表开头或中间插入内容更昂贵，因为它需要将所有内容向右移动——见下文 `<font style="color:rgb(51, 51, 51);">deque</font>` 。

### sort() vs. sorted()
```plain
# sort() sorts a list in place.
my_list.sort()

# Whereas sorted() returns a sorted *copy* of an iterable:
my_sorted_list = sorted(some_iterable)
```

And, both of these can take a `<font style="color:rgb(51, 51, 51);">key</font>` function if you need to sort objects.  
而且，如果你需要根据函数排序对象，这两个方法都可以接受一个 `<font style="color:rgb(51, 51, 51);">key</font>` 函数。

### set 和 frozenset
Sets are so useful for so many problems! Just in case you didn't know some of these tricks:  
集合在解决许多问题时非常实用！如果你不知道这些技巧，这里有一些：

```python
# There is now syntax for creating sets.
s = {'Von'}

# There are set "comprehensions" which are like list comprehensions, but for sets.
s2 = {f'{name} the III' for name in s}
{'Von the III'}

# If you can't remember how to use union, intersection, difference, etc.
help(set())

# If you need an immutable set, for instance, to use as a dict key, use frozenset.
frozenset((1, 2, 3))
```

### deque
If you find yourself needing a queue or a list that you can push and pop from either side, use a deque:  
如果你需要一个可以从两边推入和弹出元素的队列或列表，可以使用 deque：

```python
>>> from collections import deque
>>> 
>>> d = deque()
>>> d.append(3)
>>> d.append(4)
>>> d.appendleft(2)
>>> d.appendleft(1)
>>> d
deque([1, 2, 3, 4])
>>> d.popleft()
1
>>> d.pop()
4
```

### 用栈代替递归
Instead of using recursion (which has a depth of about 1024 frames), you can use a while loop and manually manage a stack yourself. Here's a slightly contrived example:  
你可以使用 while 循环并手动管理栈，而不是使用递归（递归的深度大约为 1024 帧）。这里有一个稍微人为编造的例子：

```python
work = [create_initial_work()]
while work:
    work_item = work.pop()
    result = process(work_item)
    if is_done(result):
        return result
    work.append(result.pieces[0])
    work.append(result.pieces[1])
```

### 使用 yield from
If you don't know about yield, you can go spend some time learning about that. It's awesome.  
如果你不知道 yield，可以去花点时间学习一下。它非常棒。

Sometimes, when you're in one generator, you need to call another generator. Python now has `<font style="color:rgb(51, 51, 51);">yield from</font>` for that:  
有时候，当你在一个生成器中时，需要调用另一个生成器。Python 现在有了 `<font style="color:rgb(51, 51, 51);">yield from</font>` 来实现这个功能：

```python
def my_generator():
    yield 1
    yield from some_other_generator()
    yield 6
```

So, here's an example of backtracking:  
所以，这里是一个回溯的例子：

```python
class Solution:
    def problem(self, digits: str) -> List[str]:
        def generate_possibilities(work_so_far, remaining_work):
            if not remaining_work:
                if work_so_far:
                    yield work_so_far
                return
            first_part, remaining_part = remaining_work[0], remaining_work[1:]
            for i in things_to_try:
                yield from generate_possibilities(work_so_far + i, remaining_part)
        
        output = list(generate_possibilities(no_work_so_far, its_all_remaining_work))
        return output
```

This is appropriate if you have less than 1000 "levels" but a ton of possibilities for each of those levels. This won't work if you're going to need more than 1000 layers of recursion. In that case, switch to "Using a stack instead of recursion".  
如果你层级少于 1000 层，但每个层级都有很多可能性，这是合适的。如果你需要超过 1000 层的递归，那就行不通了。在这种情况下，切换到"使用栈代替递归"。

**Updated: **On the other hand, if you can have the recursive function append to some list of answers instead of yielding it all the way back to the caller, that's faster.  
更新：另一方面，如果你可以让递归函数将答案追加到某个列表中，而不是一路返回给调用者，那会更快。

### 预初始化你的列表
If you know how long your list is going to be ahead of time, you can avoid needing to resize it multiple times by just pre-initializing it:  
如果你提前知道你的列表有多长，可以通过预初始化它来避免多次调整大小：

```python
dp = [None] * len(items)
```

### collections.Counter()
How many times have you used a dict to count up something? It's built-in in Python:  
你使用过 dict 来计数多少次？Python 内置了这个功能：

```python
>>> from collections import Counter
>>> c = Counter('abcabcabcaaa')
>>> c
Counter({'a': 6, 'b': 3, 'c': 3})
```

### defaultdict
Similarly, there's `<font style="color:rgb(51, 51, 51);">defaultdict</font>`:  同样地，还有 `<font style="color:rgb(51, 51, 51);">defaultdict</font>` ：

```python
>>> from collections import defaultdict
>>> d = defaultdict(list)
>>> d['girls'].append('Jocylenn')
>>> d['boys'].append('Greggory')
>>> d
defaultdict(<class 'list'>, {'girls': ['Jocylenn'], 'boys': ['Greggory']})
```

Notice that I didn't need to set `<font style="color:rgb(51, 51, 51);">d['girls']</font>` to an empty list before I started appending to it.  
注意，我在开始向它追加元素之前，不需要将 `<font style="color:rgb(51, 51, 51);">d['girls']</font>` 设置为空列表。

### heapq
I had heard of heaps in school, but I didn't really know what they were. Well, it turns out they're pretty helpful for several of the problems, and Python has a list-based heap implementation built-in.  
我在学校里听说过堆，但并不真正了解它们是什么。不过，事实证明它们对解决几个问题非常有帮助，而且 Python 内置了基于列表的堆实现。

If you don't know what a heap is, I recommend [this video](https://www.youtube.com/watch?v=qXdt1AHMB2o) and [this video](https://www.youtube.com/watch?v=pLIajuc31qk). They'll explain what a heap is and how to implement one using a list.  
如果你不知道什么是堆，我推荐这个视频和这个视频。它们会解释什么是堆以及如何使用列表实现一个堆。

The heapq module is a built-in module for managing a heap. It builds on top of an existing list:  
heapq 模块是一个用于管理堆的内置模块。它基于现有的列表构建：

```python
import heapq

some_list = ...
heapq.heapify(some_list)

# The head of the heap is some_list[0].
# The len of the heap is still len(some_list).

heapq.heappush(some_list, item)
head_item = heapq.heappop(some_list)
```

The `<font style="color:rgb(51, 51, 51);">heapq</font>` module also has `<font style="color:rgb(51, 51, 51);">nlargest</font>` and `<font style="color:rgb(51, 51, 51);">nsmallest</font>` built-in so you don't have to implement those things yourself.  
`<font style="color:rgb(51, 51, 51);">heapq</font>` 模块还内置了 `<font style="color:rgb(51, 51, 51);">nlargest</font>` 和 `<font style="color:rgb(51, 51, 51);">nsmallest</font>` ，所以你不必自己实现这些功能。

Keep in mind that `<font style="color:rgb(51, 51, 51);">heapq</font>` is a minheap. Let's say that what you really want is a maxheap, and you're not working with ints, you're working with objects. Here's how to tweak your data to get it to fit `<font style="color:rgb(51, 51, 51);">heapq</font>`'s way of thinking:  
请记住 `<font style="color:rgb(51, 51, 51);">heapq</font>` 是一个最小堆。假设你真正想要的是一个最大堆，而且你处理的是对象而不是整数。以下是如何调整你的数据以适应 `<font style="color:rgb(51, 51, 51);">heapq</font>` 的思维方式：

```python
heap = []
heapq.heappush(heap, (-obj.value, obj))

(ignored, first_obj) = heapq.heappop()
```

Here, I'm using `<font style="color:rgb(51, 51, 51);">-</font>` to make it a maxheap. I'm wrapping things in a tuple so that it's sorted by the `<font style="color:rgb(51, 51, 51);">obj.value</font>`, and I'm including the `<font style="color:rgb(51, 51, 51);">obj</font>` as the second value so that I can get it.  
这里我使用 `<font style="color:rgb(51, 51, 51);">-</font>` 来把它变成最大堆。我把东西包在元组里，这样它会根据 `<font style="color:rgb(51, 51, 51);">obj.value</font>` 排序，并且我把 `<font style="color:rgb(51, 51, 51);">obj</font>` 作为第二个值，这样我就能得到它。

### 使用 bisect 进行二分搜索
I'm sure you've implemented binary search before. Python has it built-in. It even has keyword arguments that you can use to search in only part of the list:  
我确信你之前已经实现过二分搜索了。Python 内置了这个功能。它甚至有可以用来只搜索列表部分内容的可选参数：

```python
import bisect

insertion_point = bisect.bisect_left(sorted_list, some_item, lo=lo, high=high)
```

Pay attention to the `<font style="color:rgb(51, 51, 51);">key</font>` argument which is sometimes useful, but may take a little work for it to work the way you want.  
注意 `<font style="color:rgb(51, 51, 51);">key</font>` 这个参数，它有时很有用，但可能需要一些工作才能让它按你想要的方式工作。

### namedtuple 和 dataclasses
Tuples are great, but it can be a pain to deal with remembering the order of the elements or unpacking just a single element in the tuple. That's where namedtuple comes in.  
元组很棒，但处理元素顺序或解包元组中的单个元素可能会很麻烦。这就是 namedtuple 的用武之地。

```python
>>> from collections import namedtuple
>>> Point = namedtuple('Point', ['x', 'y'])
>>> p = Point(5, 7)
>>> p
Point(x=5, y=7)
>>> p.x
5
>>> q = p._replace(x=92)
>>> p
Point(x=5, y=7)
>>> q
Point(x=92, y=7)
```

Keep in mind that tuples are immutable. I particularly like using namedtuples for backtracking problems. In that case, the immutability is actually a huge asset. I use a namedtuple to represent the state of the problem at each step. I have this much stuff done, this much stuff left to do, this is where I am, etc. At each step, you take the old namedtuple and create a new one in an immutable way.  
请记住元组是不可变的。我特别喜欢用 namedtuple 来处理回溯问题。在这种情况下，不可变性实际上是一个巨大的优势。我用 namedtuple 来表示每一步问题的状态。我已经完成了这么多，还剩这么多要完成，我现在在哪里等等。每一步，你都会用不可变的方式从旧的 namedtuple 创建一个新的。

**Updated:** Python 3.7 introduced dataclasses. These have multiple advantages:  
更新：Python 3.7 引入了 dataclasses。这些具有多个优势：

+ They can be mutable or immutable (although, there's a small performance penalty).  
它们可以是可变的或不可变的（尽管，会有轻微的性能损失）。
+ You can use type annotations.  
你可以使用类型注解。
+ You can add methods.  你可以添加方法。

```python
from dataclasses import dataclass

@dataclass  # Or: @dataclass(frozen=True)
class InventoryItem:
    """Class for keeping track of an item in inventory."""
    name: str
    unit_price: float
    quantity_on_hand: int = 0

    def total_cost(self) -> float:
        return self.unit_price * self.quantity_on_hand

item = InventoryItem(name='Box', unit_price=19, quantity_on_hand=2)
```

dataclasses are great when you want a little class to hold some data, but you don't want to waste much time writing one from scratch.  
当你需要一个简单的类来存储一些数据，但又不想花太多时间从头开始编写时，dataclasses 非常有用。

**Updated:** Here's a [comparison](https://medium.com/@jacktator/dataclass-vs-namedtuple-vs-object-for-performance-optimization-in-python-691e234253b9) between namedtuples and dataclasses. It leads me to favor dataclasses since they have faster property access and use 30% less memory :-/ Per the Python docs, using frozen=True is slightly slower than not using it. In my (extremely unscientific) testing, using a normal class with __slots__ is faster and uses less memory than a dataclass.  
更新：这是 namedtuples 和 dataclasses 之间的比较。这让我更倾向于使用 dataclasses，因为它们具有更快的属性访问速度，并且内存使用量减少了 30% :-/ 根据 Python 文档，使用 frozen=True 会稍微慢一些。在我的（极其不科学的）测试中，使用带有__slots__的普通类比 dataclass 更快，并且内存使用量也更少。

### int, decimal, math.inf, etc.
Thankfully, Python's int type supports arbitrarily large values by default:  
幸运的是，Python 的 int 类型默认支持任意大的数值：

```python
>>> 1 << 128
340282366920938463463374607431768211456
```

There's also the [decimal](https://docs.python.org/3/library/decimal.html) module if you need to work with things like money where a float isn't accurate enough or when you need a lot of decimal places of precision.  
如果你需要处理金钱等需要高精度小数的情况，可以使用 decimal 模块，因为 float 的精度可能不够或者需要很多小数位。

Sometimes, they'll say the range is -2 ^ 32 to 2 ^ 32 - 1. You can get those values via bitshifting:  
有时，他们会说范围是-2 ^ 32 到 2 ^ 32 - 1。你可以通过位移操作得到这些值：

```python
>>> -(2 ** 32) == -(1 << 32)
True
>>> (2 ** 32) - 1 == (1 << 32) - 1
True
```

Sometimes, it's useful to initialize a variable with `<font style="color:rgb(51, 51, 51);">math.inf</font>` (i.e. infinity) and then try to find new values less than that.  
有时，将变量初始化为 `<font style="color:rgb(51, 51, 51);">math.inf</font>` （即无穷大），然后尝试找到比它小的值会很有用。

**Updated:** If you want to save memory by not importing the math module, just use float("inf").  
更新：如果你想通过不导入 math 模块来节省内存，只需使用 float("inf")。

### Closures  闭包
I'm not sure every interviewer is going to like this, but I tend to skip the OOP stuff and use a bunch of local helper functions so that I can access things via closure:  
我不确定每个面试官都会喜欢这个，但我倾向于跳过面向对象的内容，使用一堆本地辅助函数，这样可以通过闭包来访问东西：

```python
class Solution():  # This is what LeetCode gave me.
    def solveProblem(self, arg1, arg2):  # Why they used camelCase, I have no idea.
      
        def helper_function():
            # I have access to arg1 and arg2 via closure.
            # I don't have to store them on self or pass them around
            # explicitly.
            return arg1 + arg2
          
        counter = 0
        
        def can_mutate_counter():
            # By using nonlocal, I can even mutate counter.
            # I rarely use this approach in practice. I usually pass in it
            # as an argument and return a value.
            nonlocal counter
            counter += 1
            
       can_mutate_counter()
       return helper_function() + counter
```

### match 匹配语句
Did you know Python now has a match statement?  
你知道 Python 现在有 match 语句吗？

```python
# Taken from: https://learnpython.com/blog/python-match-case-statement/

>>> command = 'Hello, World!'
>>> match command:
...     case 'Hello, World!':
...         print('Hello to you too!')
...     case 'Goodbye, World!':
...         print('See you later')
...     case other:
...         print('No match found')
```

It's actually much more sophisticated than a switch statement, so take a look, especially if you've never used match in a functional language like Haskell.  
它实际上比 switch 语句复杂得多，所以看看吧，特别是如果你以前从未在 Haskell 这样的函数式语言中使用过 match。

### OrderedDict
If you ever need to implement an LRU cache, it'll be quite helpful to have an [OrderedDict](https://docs.python.org/3/library/collections.html#collections.OrderedDict).  
如果你曾经需要实现 LRU 缓存，那么拥有一个 OrderedDict 会非常有帮助。

Python's dicts are now ordered by default. However, the docs for OrderedDict say that there are still some cases where you might need to use OrderedDict. I can't remember. If you never need your dicts to be ordered, just read the docs and figure out if you need an OrderedDict or if you can use just a normal dict.  
Python 的 dict 现在默认是有序的。然而，OrderedDict 的文档说在某些情况下你可能仍然需要使用 OrderedDict。我不记得了。如果你从未需要你的 dict 有序，那就阅读文档，看看你是否需要 OrderedDict，或者是否可以使用普通的 dict。

### @functools.cache
If you need a cache, sometimes you can just wrap your code in a function and use `<font style="color:rgb(51, 51, 51);">functools.cache</font>`:  
如果你需要一个缓存，有时你只需要将你的代码包装在一个函数中，并使用 `<font style="color:rgb(51, 51, 51);">functools.cache</font>` ：

```python
from functools import cache

@cache
def factorial(n):
    return n * factorial(n - 1) if n else 1
  
print(factorial(5))
...
factorial.cache_info()  # CacheInfo(hits=3, misses=8, maxsize=32, currsize=8)
```

### 调试 ListNode
A lot of the problems involve a ListNode class that's provided by LeetCode. It's not very "debuggable". Add this code _temporarily_ to improve that:  
很多问题涉及由 LeetCode 提供的 ListNode 类，它不太“可调试”。暂时添加以下代码来改善这种情况：

```python
def list_node_str(head):
    seen_before = set()
    pieces = []
    p = head
    while p is not None:
        if p in seen_before:
            pieces.append(f'loop at {p.val}')
            break
        pieces.append(str(p.val))
        seen_before.add(p)
        p = p.next
    joined_pieces = ', '.join(pieces)  
    return f'[{joined_pieces}]'


ListNode.__str__ = list_node_str
```

### 使用 array 模块节省内存
Sometimes you need a really long list of simple numeric (or boolean) values. The [array](https://docs.python.org/3/library/array.html) module can help with this, and it's an easy way to decrease your memory usage _after you've already gotten your algorithm working_.  
有时你需要一个非常长的简单数值（或布尔值）列表。array 模块可以提供帮助，并且是在你已经完成算法设计后减少内存使用的一种简单方法。

```python
>>> import array
>>> array_of_bytes = array.array('b')
>>> array_of_bytes.frombytes(b'\0' * (array_of_bytes.itemsize * 10_000_000))
```

Pay close attention to the type of values you configure the array to accept. Read the docs.  
仔细注意你配置数组接受的值类型。阅读文档。

I'm sure there's a way to use individual bits for an array of booleans to save even more space, but it'd probably cost more CPU, and I generally care about CPU more than memory.  
我确信有一种方法可以用单个比特位来表示一个布尔数组，以节省更多空间，但这可能会消耗更多 CPU，而我通常更关心 CPU 而不是内存。

### 对于成功的情况使用异常而不是错误的情况
A lot of Python programmers don't like this trick because it's equivalent to goto, but I still occasionally find it convenient:  
很多 Python 程序员不喜欢这个技巧，因为它相当于 goto 语句，但我偶尔还是觉得它很方便：

```python
class Eureka(StopIteration):
    """Eureka means "I found it!" """
    pass

  
def do_something_else():
    some_value = 5
    raise Eureka(some_value)


def do_something():
    do_something_else()


try:
    do_something()
except Eureka as exc:
    print(f'I found it: {exc.args[0]}')
```

### 更新: Enums枚举
Python now has a built-in enums:  
Python 现在有一个内置的枚举：

```plain
from enum import Enum

# Either:
class Color(Enum):
    RED = 1
    GREEN = 2
    BLUE = 3

# Or:
Color = Enum('Color', ['RED', 'GREEN', 'BLUE'])
```

However, in my experience, when coding for LeetCode, just having some local constants (even if the values are strings) is a tad faster and requires a tad less memory:  
然而，根据我的经验，在为 LeetCode 编程时，仅仅使用一些本地常量（即使值是字符串）会稍微快一些，并且需要的内存也稍微少一些：

```plain
RED = "RED"
GREEN = "GREEN"
BLUE = "BLUE"
```

Using strings isn't actually slow if all you're doing is pointer comparisons.  
如果你只是进行指针比较，使用字符串实际上并不慢。

### Updated: Using a profiler
You'll need some sample data. Make your code crash when it sees a test case with a lot of data. Grab the data in order to get your code to run on its own. Run something like the following. It'll print out enough information to figure out how to improve your code.  
你需要一些示例数据。让你的代码在遇到包含大量数据的测试用例时崩溃。获取数据以便让代码自行运行。运行类似以下操作。它会打印出足够的信息来帮助你改进代码。

```plain
import cProfile
cProfile.run("Solution().someMethod(sampleData)")
```

### 使用 VS Code 等工具
VS Code has a pretty nice Python extension. If you highlight the code and hit shift-enter, it'll run it in a shell. That's more convenient than just typing everything directly in the shell. Other editors have something similar, or perhaps you use a Jupyter notebook for this.  
VS Code 有一个相当不错的 Python 扩展。如果你高亮代码并按下 shift-enter，它会在 shell 中运行它。这比直接在 shell 中输入所有内容更方便。其他编辑器也有类似的功能，或者你可能使用 Jupyter 笔记本来完成这个任务。

Another thing that helps me is that I'll often have separate files open with separate attempts at a solution. I guess you can call this the "fast" approach to branching.  
另一个帮助我的方法是，我经常打开不同的文件，尝试不同的解决方案。我想你可以称这为“快速”的分支方法。

### 先写英语再写 Python
One thing that helps me a lot is to write English before writing Python. Just write all your thoughts. Keep adding to your list of thoughts. Sometimes you have to start over with a new list of thoughts. Get all the thoughts out, and then pick which thoughts you want to start coding first.  
对我帮助很大的一件事是先写英语再写 Python。先写下你的所有想法。不断添加到你的想法列表中。有时你需要用一个新的想法列表重新开始。把所有想法都写出来，然后选择你想先开始编写的想法。

### Conclusion  结论
Well, those are my favorite tricks off the top of my head. I'll add more if I think of any.  
好吧，这些是我临时想到的最喜欢的技巧。如果我想到更多，我会补充的。

This is just a single blog post, but if you want more, check out [Python 3 Module of the Week](https://pymotw.com/3/).  
这只是单篇博客文章，但如果你还想看更多，可以查看每周 Python 3 模块。
