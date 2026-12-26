# Backpropagation（反向传播）

计算出 Loss 后，我们需要知道每个权重参数 $W$ 对 Loss 的影响有多大，即求偏导数 $\frac{\partial \mathcal{L} }{\partial W} \$。反向传播的本质就是微积分中的**链式法则（Chain Rule）**——从 Loss 开始，沿着前向传播的逆序逐层传递梯度。

### [链式法则](https://relph1119.github.io/my-team-learning/#/lee_ml37/task04?id=_21-%e9%93%be%e5%bc%8f%e6%b3%95%e5%88%99)
![](../img/259f4c3ab3e5d67f.jpeg)

### [反向传播](https://relph1119.github.io/my-team-learning/#/lee_ml37/task04?id=_22-%e5%8f%8d%e5%90%91%e4%bc%a0%e6%92%ad)
![](../img/4eaf3b554d1ca976.jpeg)

### 关键推导：Loss 对 Logits 的梯度
Softmax 与 Cross-Entropy 结合后，求导会得到一个极其优雅的结果：

$\frac{\partial \mathcal{L} }{\partial z_i} = p_i - \mathbb{I}(i = y)$

也就是说，梯度就是**预测概率分布减去真实标签的 One-Hot 向量**。模型在正确词上的概率越接近 $1$，梯度就越接近 $0$。

在train一个百万级别参数的神经网络时，我们都需要loss function对各参数的gradient，但如果每次梯度更新都计算一遍所有参数的gradient是很费时的！反向传播（Backpropagation,  BP）是一个比较有效率的算法，使用 chain rule 让你更高效的计算梯度的向量（Gradient Vector）



### 代码实现
```python
class Linear:

    def __init__(self, in_features, out_features):
        # Kaiming / Xavier 初始化缩放
        self.W = np.random.randn(in_features, out_features) * np.sqrt(
            2.0 / in_features
        )
        self.b = np.zeros(out_features)
        self.x_cache = None

    def forward(self, x):
        self.x_cache = x  # 缓存输入，反向传播时要用
        return x @ self.W + self.b

    def backward(self, dy):
        # dy: 上游传来的梯度, shape (batch, out_features)
        self.dW = self.x_cache.T @ dy
        self.db = np.sum(dy, axis=0)
        dx = dy @ self.W.T
        return dx

```


