# SimBERT

## BERT+UniLM+对比学习→SimBERT
> [https://kexue.fm/archives/7427](https://kexue.fm/archives/7427)
>

SimBERT属于有监督训练，训练语料是自行收集到的相似句对，通过一句来预测另一句的相似句生成任务来构建Seq2Seq部分，然后前面也提到过[CLS]的向量事实上就代表着输入的句向量，所以可以同时用它来训练一个检索任务，即相似样本之间为正样本，batch内所有的非相似样本都当作负样本。

![](../img/d0a54d921fe5bbf7.png)

SimBERT训练方式示意图

## RoFormer+UniLM+对比学习+BART+蒸馏→RoFormer-Sim（SimBERTv2）
> [https://kexue.fm/archives/8454](https://kexue.fm/archives/8454)
>

RoFormer-Sim是SimBERT的升级版，除了基础架构换成了RoFormer外，RoFormer-Sim用到了更多的训练数据，更大的batch_size和maxlen....

+ 在生成方面：为了增强模型的生成能力，RoFormer-Sim随机地将输入句子的部分token替换为[MASK]，这种预训练方法首先由[**BART**](https://arxiv.org/abs/1910.13461)提出。而苏等.et al跟BART的区别在于：BART是“输入带噪声的句子，输出原句子”，RoFormer-Sim是“输入带噪声的句子，输出原句子的一个相似句”，理论上更难。
+ 在检索方面：在RoFormer-Sim训练完之后，进一步通过**蒸馏**的方式把SimBERT的检索效果转移到RoFormer-Sim上去，从而使得RoFormer-Sim的检索效果基本持平甚至优于SimBERT。
