# RoBERTa (2019)

Facebook的[RoBERTa: A Robustly Optimized BERT Pretraining Approach](https://arxiv.org/pdf/1907.11692)，主要工作是复现 `BERT`，然后对 `BERT` 的模型架构、训练目标、训练细节（如数据集大小、训练时间）的重要性进行探索，从而提出了改进方案，这个改进方案称为 `RoBERTa` 。



roberta的创新点主要有4点：



1. 第1点是**动态mask**，之前bert使用的是静态mask，就是数据预处理的时候完成mask操作，之后训练的时候同一个样本都是相同的mask结果，动态mask就是在训练的时候每输入一个样本都要重新mask，动态mask相比静态mask有更多不同mask结果的数据用于训练，效果很好。
2. 模型**去掉了 NSP 任务**，修改了样本的构造方式，发现可以略微提升下游任务的性能。将输入2个segment修改为从一个文本中连续sample句子直到塞满512的长度。当到达文本的末尾且未塞满512的长度时，先增加一个“[sep]”，再从另一个文本接着sample，直到塞满512的长度。
3. **更大的训练数据**（从16G变成了160G）和**更大的 Batch 大小**（256改为2K甚至8K）
4. 原始 BERT 采用一个 30K 的 BPE 词表，RoBERTa 采用了一个**更大的 50K 的词表** 
