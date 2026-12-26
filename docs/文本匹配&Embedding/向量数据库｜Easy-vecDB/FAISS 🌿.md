# FAISS 🌿

> [Faiss入门及应用经验记录 - 知乎](https://zhuanlan.zhihu.com/p/357414033) ✔
>
> [向量数据库入坑指南：聊聊来自元宇宙大厂 Meta 的相似度检索技术 Faiss](https://soulteary.com/2022/09/03/vector-database-guide-talk-about-the-similarity-retrieval-technology-from-metaverse-big-company-faiss.html)
>
> [【向量库】FAISS向量库的介绍和基本使用（增删改查）](https://9d88.com/thread-72-1-1.html)
>
> [【RAG入门必备技能】Faiss框架使用与FaissRetriever实现](https://mp.weixin.qq.com/s/63iMAW0Z3BAh2xKCr23Zqg) ✔
>

## 什么是Faiss？
Faiss的全称是[Facebook AI Similarity Search](https://link.zhihu.com/?target=https%3A//github.com/facebookresearch/faiss)，FaceBook 公司开发的一种<mark>专注于大规模的最近邻搜索的</mark><mark>向量索引库</mark>，使用C++编写，有python接口，**对10亿量级的索引可以做到毫秒级检索的性能**。

简单来说，Faiss的工作，就是把我们自己的<mark>候选向量集封装成一个index数据库，它可以加速我们检索相似向量TopK的过程</mark>，其中有些索引还支持GPU构建，可谓是强上加强。

## Faiss 优缺点
优点：

1. **高效性能** ：FAISS专门为大规模的最近邻搜索设计，它的性能非常高。
2. **丰富的索引类型** ：FAISS支持多种类型的索引，包括精确索引，近似索引，和量化索引，可以根据具体的需求选择合适的索引类型。
3. **文档和社区支持** ：FAISS有丰富的文档和一个活跃的社区，如果遇到问题可以很容易地找到解决方案。
4. **深度学习集成** ：FAISS与PyTorch深度学习框架有良好的集成，方便在深度学习模型中使用。

缺点：

1. **不支持持久化存储** ：FAISS主要专注于向量的索引和搜索，它本身并不提供数据的持久化存储。 
2. **<mark>缺乏元数据支持</mark>** ：FAISS主要关注于向量的存储和搜索，而不支持与向量相关联的元数据的存储和查询。 
3. **<mark>不支持动态更新</mark>** ：FAISS构建的索引不支持动态添加、删除和更新向量。如果数据发生改变，通常需要重新构建整个索引。 
4. **不支持分布式存储和查询** ：虽然可以通过第三方库和工具进行一些扩展，但FAISS本身并不原生支持分布式存储和查询。

## 常用 index 介绍及使用场景
Faiss之所以能加速，是因为它用的检索方式并非精确检索，而是模糊检索。既然是模糊检索，那么必定有所损失，我们用**召回率来表示模糊检索相对于精确检索的损失**。

在我们实际的工程中，候选向量的数量级、index所占内存的大小、检索所需时间（是离线检索还是在线检索）、index构建时间、检索的召回率等都是我们选择index时常常需要考虑的地方。



Faiss 的安装

```python
pip install faiss-cpu
# pip install faiss-gpu  # gpu安装，绝大部分情况下cpu已经能hold住了，后续会专门写关于faiss-gpu的使用
```

首先，我建议关于Faiss的所有索引的构建，**都统一使用faiss.index_factory**，基本所有的index都支持这种构建索引方法。

```python
dim, measure = 64, faiss.METRIC_L2
param = 'Flat'
index = faiss.index_factory(dim, param, measure)
```

三个参数中，

+ dim为向量维数；
+ **param 代表需要构建什么类型的索引，最重要的参数；**
+ measure为向量之间的度量方法，包括 8 种。Faiss 不直接提供余弦距离计算，而是提供了内积度量经过L2正则后的向量点积结果即为余弦距离。
    - METRIC_INNER_PRODUCT（内积）
    - METRIC_L1（[曼哈顿距离](https://link.zhihu.com/?target=https%3A//blog.csdn.net/hy592070616/article/details/121569933%3Fspm%3D1001.2014.3001.5501)）
    - METRIC_L2（欧氏距离）
    - METRIC_Linf（无穷范数）
    - METRIC_Lp（p范数）
    - METRIC_BrayCurtis（[BC相异度](https://zhuanlan.zhihu.com/p/440130486?utm_id=0)）
    - METRIC_Canberra（[兰氏距离/堪培拉距离](https://link.zhihu.com/?target=https%3A//blog.csdn.net/hy592070616/article/details/122271656)）
    - METRIC_JensenShannon（[JS散度](https://link.zhihu.com/?target=https%3A//blog.csdn.net/hy592070616/article/details/122387046%3Fspm%3D1001.2014.3001.5501)）



:::color3
Faiss提供了很多的索引算法，能构建不同的索引类型，有些索引类型是简单的基线，例如精确搜索。大多数可用的索引结构需要考虑搜索时间，搜索质量，每个索引向量使用的内存等。

:::

接下来笔者将介绍几种最核心的index类型的用法及优缺点 ↓↓↓



**Flat：暴力检索 / 精确搜索**

+ 优点：<mark>该方法是Faiss所有index中最准确的，召回率最高的方法，没有之一</mark>；
+ 缺点：速度慢，占内存大。
+ <mark>使用情况：向量候选集很少，在50万以内，并且内存不紧张。</mark>
+ 注：虽然都是暴力检索，**faiss的暴力检索速度比一般程序猿自己写的暴力检索要快上不少**，所以并不代表其无用武之地，建议有暴力检索需求的同学还是用下faiss。

```python
import faiss
from faiss import normalize_L2

dim, measure = embX.shape[1], faiss.METRIC_INNER_PRODUCT
param = 'Flat'
index = faiss.index_factory(dim, param, measure)

print(index.is_trained)         # 输出为True，代表该类index不需要训练，只需要add向量进去即可
index.add(embX.astype(np.float32))     # 向index中添加向量
print(index.ntotal)             # 输出index中包含的向量总数，为100000 

# 检索TopK相似query：
D, I = index.search(xq, k=4)# xq为待检索向量，返回的I为每个待检索query最相似TopK的索引list，D为其对应的距离
print(I[:5])
print(D[-5:])
```



**IVFx Flat ：倒排暴力检索**

+ 优点：IVF主要利用倒排的思想，在文档检索场景下的倒排技术是指，一个kw后面挂上很多个包含该词的doc，由于kw数量远远小于doc，因此会大大减少了检索的时间。在向量中如何使用倒排呢？<u>可以拿出每个聚类中心下的向量ID，每个中心ID后面挂上一堆非中心向量，每次查询向量的时候找到最近的几个中心ID，分别搜索这几个中心下的非中心向量。通过减小搜索范围，提升搜索效率。</u>
+ 缺点：速度也还不是很快。
+ 使用情况：<mark>相比Flat会大大增加检索的速度，建议百万级别向量可以使用</mark>。
+ 参数：IVFx中的x是k-means聚类中心的个数

```python
dim, measure = 64, faiss.METRIC_L2 
param = 'IVF100,Flat'                           # 代表k-means聚类中心为100,   
index = faiss.index_factory(dim, param, measure)

print(index.is_trained)         # 此时输出为False，因为倒排索引需要训练k-means，
index.train(embX.astype(np.float32))	# 因此需要先训练index，再add向量
index.add(embX.astype(np.float32))
print(index.ntotal)             # 输出index中包含的向量总数，为100000 

# 保存加载索引
faiss.write_index(index, "large.index")
index_loaded = faiss.read_index('large.index')
print('index_loaded.ntotal=', index_loaded.ntotal)
```



**PQx ：乘积量化**

+ 优点：利用乘积量化的方法，改进了普通检索，将一个向量的维度切成x段，每段分别进行检索，每段向量的检索结果取交集后得出最后的TopK。因此速度很快，而且占用内存较小，召回率也相对较高。
+ 缺点：召回率相较于暴力检索，下降较多。
+ 使用情况：<mark>内存及其稀缺，并且需要较快的检索速度，不那么在意召回率</mark>
+ 参数：PQx中的x为将向量切分的段数，因此，**x需要能被向量维度整除**，且x越大，切分越细致，时间复杂度越高

```python
dim, measure = 64, faiss.METRIC_L2 
param =  'PQ16' 
index = faiss.index_factory(dim, param, measure)

print(index.is_trained)                          # 此时输出为False，因为倒排索引需要训练k-means，
index.train(embX)                                  # 因此需要先训练index，再add向量
index.add(embX)
```



**IVFxPQy 倒排乘积量化**

+ 优点：工业界大量使用此方法，各项指标都均可以接受，利用乘积量化的方法，改进了IVF的k-means，将一个向量的维度切成x段，每段分别进行k-means再检索。
+ 缺点：集百家之长，自然也集百家之短
+ <mark>使用情况：一般来说，各方面没啥特殊的极端要求的话，</mark>**<mark>最推荐使用该方法！</mark>**
+ 参数：IVFx，PQy，其中的x和y同上

```python
dim, measure = 64, faiss.METRIC_L2  
param =  'IVF100,PQ16'
index = faiss.index_factory(dim, param, measure) 

print(index.is_trained)                          # 此时输出为False，因为倒排索引需要训练k-means， 
index.train(xb)                                  # 因此需要先训练index，再add向量 index.add(xb)  
```



**HNSWx （最重要的放在最后说）**

+ 优点：<mark>该方法为基于图检索的改进方法，检索速度极快，10亿级别秒出检索结果，而且召回率几乎可以媲美Flat</mark>，最高能达到惊人的97%。检索的时间复杂度为loglogn，几乎可以无视候选向量的量级了。并且支持分批导入，<mark>极其适合线上任务，毫秒级别体验</mark>。
+ 缺点：构建索引极慢，占用内存极大（是Faiss中最大的，大于原向量占用的内存大小）
+ 参数：HNSWx中的x为构建图时每个点最多连接多少个节点，x越大，构图越复杂，查询越精确，当然构建index时间也就越慢，x取4~64中的任何一个整数。
+ 使用情况：不在乎内存，并且有充裕的时间来构建index

```python
dim, measure = 64, faiss.METRIC_L2   
param =  'HNSW64' 
index = faiss.index_factory(dim, param, measure)  

print(index.is_trained)                          # 此时输出为True 
index.add(xb)
```



## 构建 GPU 索引并搜索
启用 从 CPU 到GPU 的转换，包括：`<font style="color:rgb(199, 37, 78);background-color:rgb(249, 242, 244);">index_cpu_to_gpu</font>`、`<font style="color:rgb(199, 37, 78);background-color:rgb(249, 242, 244);">index_cpu_to_gpu_multiple</font>`

传输到 GPU 的两个函数中，一个可选的<mark> GpuClonerOptions </mark>对象，该对象可用于调整 GPU 存储对象的方式。默认值适用于内存不受限制的情况。当内存不足时，可以调整这些字段。一个`<font style="color:rgb(145, 37, 131);background-color:rgb(243, 244, 245);">StandardGpuResources</font>`。它包含每个正在使用的 GPU 所需的所有资源。默认情况下，它将分配总显存的 18% 作为临时暂存空间。**<mark>耗时！</mark>**

### 单 GPU：
```python
# use a single GPU
def cpu_index_to_gpu(cpu_index_flat, gpu):
    ngpu = faiss.get_num_gpus()
    assert gpu < ngpu
    res = faiss.StandardGpuResources()  # use a single GPU
    co = faiss.GpuClonerOptions()
    gpu_index_flat = faiss.index_cpu_to_gpu(
        provider=res, 
        device=gpu, 
        index=cpu_index_flat, 
        options=co
    )  # 将cpu版的索引转换成gpu版  第二个参数用于指定使用那块GPU设备
    return gpu_index_flat

# 加载到显存0
cpu_index_flat = faiss.IndexFlatIP(dim)   # 创建一个cpu版的Flat索引
gpu_index_flat = cpu_index_to_gpu(0)
```

```python
# 其他跟CPU都一样
gpu_index_flat.add(corpus)
D, I = index_gpu.search(corpus, 4)
```

### All Available GPUs
如果您的系统包含多个 GPU，Faiss 提供部署所有可用 GPU 的选项。您可以通过 控制它们的使用情况`<font style="color:rgb(145, 37, 131);background-color:rgb(243, 244, 245);">GpuMultipleClonerOptions</font>`，例如，是否跨 GPU 对索引进行分片或复制。

```python
# cloner options for multiple GPUs
co = faiss.GpuMultipleClonerOptions()

# 加载到所有可用GPU上
index_cpu = faiss.IndexFlatIP(dim)   # 创建一个cpu版的Flat索引
index_gpu = faiss.index_cpu_to_all_gpus(index=index_cpu, co=co)
```

```python
# 其他跟CPU都一样
index_gpu.add(corpus)
D, I = index_gpu.search(corpus, 4)
```



## 使用Faiss时踩过的坑和一些经验
1. **对不同index的一些对比实验结果：**

![](https://cdn.nlark.com/yuque/0/2024/webp/8420697/1709879739228-6b30ba20-3da3-4378-9805-941b711aa30e.webp)

召回率、搜索时间对比

![](https://cdn.nlark.com/yuque/0/2024/webp/8420697/1709879739258-30d737ff-1a2d-44ac-9d87-3dba74db26f4.webp)

召回率、检索时间、内存消耗、构建时间对比



2. **Faiss可以组合传参**

Faiss内部支持先将向量PCA降维后再构建index，param设置如下：

```plain
param = 'PCA32,IVF100,PQ16'
```

代表将向量先降维成32维，再用IVF100 PQ16的方法构建索引。

同理可以使用：

```plain
param = 'PCA32,HNSW32'
```

可以用来处理HNSW内存占用过大的问题。



3. **Faiss在构建索引时，有时生成的vecs会很大，向index中添加的向量很有可能无法一次性放入内存中，怎么办呢？**
    - 这时候，索引的可分批导入index的性质就起了大作用了；
    - 如何来知道一种index是否可以分批add呢？一般来说在未对index进行train操作前，如果一个index.is_trained = True，那么它就是可以分批add的；
    - 如果是index.is_trained = False，就不能分批导入，当然，其实强行对index.is_trained = False的索引分批add向量是不会报错的，只不过内部构建索引的逻辑和模型都在第一个batch数据的基础上构建的，比如PCA降维，其实是拿第一个batch训练了一个PCA模型，后续add进入的新向量都用这个模型降维，这样会**导致后续batch的向量失真，影响精度，当然如果不在意这点精度损失那也可以直接add；**
    - **由上可得，只要一个index的param中包含PCA，那他就不能分批add；**
    - **可以分批导入的index为：HNSW、Flat、LSH。**



4. **如果我们的需求，既想PCA降维减小index占用内存，还想分批add向量，该怎么办？**

可以使用sklean中的增量pca方法，先把数据降维成低维的，再将降维后的向量分批add进索引中，增量pca使用方法和pca一致：

```plain
from sklearn.decomposition import IncrementalPCA
```



5. **关于HNSW**

HNSW虽好，可不要贪杯哦，这里坑还是蛮多的：

+ HNSW的构建过程有时很短，有时却又很长，500万量级的向量快时可以15分钟构建完毕，慢则有可能花费两小时，这和HNSW构建多层图结构时的生成函数有关。
+ 老版本faiss的HNSW在使用以下这种构建索引方式时，有一个bug，这个bug会导致如果measure选用内积的方法度量，但最后构建的索引的度量方式仍然是欧氏距离：

```plain
index = faiss.index_factory(dim, param, measure)
```

如果想构建以内积（余弦相似度）为基准的HNSW索引，可以这样构建：

```plain
index = faiss.IndexHNSWFlat(dim, x,measure)  # measure 选为内积，x为4~64之间的整数
```

+ 所以直接建议使用新版本faiss，版本最好 > 1.7，无此bug。
+ HNSW占用内存真的很大，500万条768维的向量构建的索引占用内存17G，而同样数据下LSH仅占用500M，emmm所以自行体会吧。
+ HNSW的检索候选可能不会很多，笔者的经验是一般500w的候选集，用HNSW64构建索引，检索top1000的时候就开始出现尾部重复现象，这其实就是HNSW在他的构建图中搜索不到近邻向量了，所以最后会用一个重复的id将尾部padding，让输出list补满至1000个，虽然IVF、PQ都会出现这个问题，但是HNSW会特别明显，这个和算法本身的原理有关。



6. **Faiss所有的index仅支持浮点数为float32格式**

Faiss仅支持浮点数为np.float32格式，其余一律不支持，所以用Faiss前需要将向量数据转化为float32，否则会报错！**这也告诉大家，想用降低精度来实现降低index内存占用是不可能的！**
