# 英伟达最新成果GDPO，解决多奖励 RL 训练的优势崩溃

> 链接：https://huggingface.co/papers/2601.05242  
代码：https://github.com/NVlabs/GDPO
>



NVlabs团队在最新论文中发现了一个关键问题：在多奖励设置下，GRPO的group-wise normalization（组内归一化）会把不同奖励组合压缩成几乎相同的advantage（优势值），导致训练信号分辨率大幅下降。

简单来说，当多个奖励信号被组合后，它们的相对差异被"抹平"了，模型无法有效区分哪些行为是真正更好的。这就像把不同颜色的颜料混合在一起，最终只剩下一种模糊的灰色，导致训练信号丢失。

结果就是：

+ 训练收敛变慢
+ 模型性能不稳定
+ 甚至在早期训练阶段就失败

这就是我们所说的"advantage collapse"（优势崩溃）。



# GDPO：解耦归一化，保留奖励差异
![](../img/45bf13d870d75f50.png)

GDPO的核心思想很简单，但非常有效：**"多奖励RL的关键不是'加更多reward'，而是'别让advantage先坍塌'"**

<mark>GDPO通过"解耦归一化"来解决这个问题：</mark>

1、 逐reward做group-wise normalization（解耦归一化）：先对每个奖励信号单独进行组内归一化，保留它们的相对差异  
2、 再聚合奖励：将处理后的奖励信号组合起来  
3、 最后做batch-wise normalization：确保数值尺度不会随着奖励数量增加而膨胀，保证更新稳定性

这种设计确保了每个奖励的相对重要性被保留，避免了GRPO中的优势崩溃问题。



# GDPO vs GRPO：技术实现差异
已在VERL、TRL和Nemo-RL三个主流框架中实现

![](../img/7936f9db19c3e0ed.png)




