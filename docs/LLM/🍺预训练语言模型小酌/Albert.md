# Albert

> 苏剑林. (Oct. 29, 2020). 《用ALBERT和ELECTRA之前，请确认你真的了解它们 》[Blog post]. Retrieved from [https://kexue.fm/archives/7846](https://kexue.fm/archives/7846)
>



ALBERT 出自论文[《ALBERT: A Lite BERT for Self-supervised Learning of Language Representations》](https://arxiv.org/abs/1909.11942)，其模型结构与 BERT 基本一致，简单来说，ALBERT其实就是一个参数共享的BERT，相当于将函数 $y=f_n(f_{n−1}(⋯(f_1(x))))$改为了 $y=f(f(⋯(f(x))))$，其中 $f$代表模型的每一层，这样本来有n层参数，现在只有1层了，因此参数量大大减少。除以之外，ALBERT对Embedding层用了矩阵分解，将参数量由_**V**_**∗**_**H **_变为_**V**_**∗**_**E**_**+**_**E**_**∗**_**H**_，当 _**E**_**<<**_**H **_时，参数量减少明显，其中_V_是词表大小。



[通过矩阵分解和参数共享进行参数压缩，通俗解释如下：](https://mp.weixin.qq.com/s/UTq7JuqFlzUpwj3X8zltVA)

> 1、矩阵分解
>
> 将词表*输出维度，变成词表*小维度+小维度*输出维度。
>
> 举例：如果BERT-base模型的词表为30K，输出维度维度为768，那么embedding部分的参数量为23,040,000。进行矩阵分解，小维度为128，那么embedding部分的参数量为3,840,000+98,304=3,938,304。缩小了20M。
>
>   
2、参数共享
>
> 原来BERT-base模型有12层transformer-encode，每层大概7M，共84M参数。ALBERT将12层参数共享，相当于只有7M参数，缩小了77M。
>



通过这2项减少参数的技术，参数量可以缩小到原来的1/n，但相比 BERT_base，ALBERT_base 训练速度大概只是快10%～20%，而在推理阶段参数共享不会带来加速，推理的过程只不过是从串行计算12个transformer encoder block变成了循环计算transformer encoder block 12次。



至于效果，其实ALBERT的原论文已经说得很清楚，如下表所示。参数共享会限制模型的表达能力，如果不到xlarge版，那么没必要用ALBERT，同一速度的ALBERT效果比BERT差，同一效果的ALBERT速度比BERT慢。所以，小规格ALBERT不如BERT基本是实锤的了。



![ALBERT实验结果](../img/9da1337a89ffa6d2.png)



ps: 1、ALBERT很快跟ALBERT没什么关系，重点是tiny/small，对应的BERT tiny/small也很快...；

ps: 2、ALBERT 放弃了NSP任务，改为词序预测任务 sentence order prediction (SOP)

+ ALBERT 认为 NSP 将 topic prediction 和 coherence prediction糅合到了一个任务中，模型仅依靠较容易的topic prediction 任务就可以完成分类。而SOP使用同一文档中的两个连续片段作为正例，顺序互换作为反例，可以让模型更关注于coherence prediction，从而提高句对关系推理上的能力。
