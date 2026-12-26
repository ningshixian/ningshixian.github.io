# SpanBERT

顾名思义，使用Span片段进行Mask操作；与Roberta一样，舍弃了NSP任务，但是增加了SBO任务；Mask token的占比依然为15%，并按照811的规则替换。

![](../img/b4bdd645bb125d91.png)

+ Span Masking
    - 根据长度为10，p为0.2的几何分布对span内的连续多个tokens进行遮掩，而不是随机的选择若干tokens进行遮掩 。平均span长为3.8。值得注意的是，由于几何分布，最大数只取到10，后面采用截断的方式，因此，后面的概率会分布到前面1-10的概率上，与正常几何分布概率不同。
    - span长度为1 的概率是 p/(1-q^10)=0.224，
    - span长度的期望是 p(1+2q+3q^2+...10q^9)/(1-q^10) = 3.797。
+ SBO任务是什么？
    - Span Boundary Objective任务，通过边界两侧的token，预测span里面全部的token。
    - 在训练时获取Span掩码边界的前后两个token（注意，不是边界token，是边界前后的token），然后将这两个token的向量加上 Span被掩掉token的位置向量，来预测被掩掉token的原词是什么，其实，就是将词向量和位置向量拼接起来，过两层全连接层，进行词表预测。
+ MLM with no NSP


