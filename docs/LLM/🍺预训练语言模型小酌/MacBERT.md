# MacBERT

> Take Away：MLM->纠错任务，解决MASK在预训练和微调的不一致性
>
> Paper：MacBert, [Revisiting Pre-trained Models for Chinese Natural Language Processing](https://www.aclweb.org/anthology/2020.findings-emnlp.58)
>
> MacBERT论文解读见：[https://zhuanlan.zhihu.com/p/250595837](https://zhuanlan.zhihu.com/p/250595837)
>



**Q：MacBert对原始的MLM任务做了哪些调整？**

**A1：**使用**全词掩蔽WWM和N-Gram掩蔽**策略来选择候选tokens进行MASK；

**A2：用相似词替代[MASK]进行掩码。**由于原始BERT模型在预训练时使用[MASK] token进行替换，但是[MASK] token在微调阶段从未出现，这会造成预训练任务与下游微调任务不一致，因此使用了同义词 or 近义词来掩蔽需要被掩蔽的单词，这里的相似词是基于 word2vec similarity 来召回候选，如果没有召回就降级为随机掩码，于是完形填空任务其实变成了纠错任务（这里限制召回的词和原词长度相同）；使用15%的百分比输入单词进行掩蔽，其中80%将替换为相似的单词，10%将替换为随机单词，剩下的10%将保留原始单词。

****

**Q：全词掩蔽和N-Gram掩蔽的比例是多少？**

**A：**从单字符到4字符的掩蔽百分比为40%、30%、20%、10%。

![](../img/dc875fc4f0f2a3a0.png)

****

**Q：相似词是如何获取的？**

**A：**相似词通过[Synonyms toolkit (Wang and Hu, 2017)](https://github.com/chatopera/Synonyms)工具获取，算法基于word2vec (Mikolov et al., 2013)相似度计算。选择一个N-gram进行掩码时，该工具将分别找到相似的单词。在极少数情况下，当没有相似的词时，会降级使用随机词替换。

****

**Q：是否包含其他任务？**

**A：**使用ALBERT提出的句子顺序预测（SOP）任务替换BERT原始的NSP任务，通过切换两个连续句子的原顺序创建负样本。

****

**Q：ALBERT模型？**

**A：**ALBERT模型主要采用了权重共享的方法，说句心里话，ALBERT，我差你那点硬盘空间吗？我差的是推理速度。
