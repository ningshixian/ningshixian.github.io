# ♨Pytorch笔记

初衷：如何从小白开始构建AI应用？

HuggingFace(预训练的模型库) -> Pytorch（构建深度学习模型） -> DeepSpeed（放到多台设备推理）

# 安装PyTorch
首先，确认 CUDA和显卡驱动以及pytorch版本的对应关系

+ [**cuda与pytorch版本对应关系及下载地址**](https://pytorch.org/get-started/previous-versions/)**（pytorch 官网）**

自行下载：

+ **pytorch wheel 下载地址 **[**https://download.pytorch.org/whl/torch/**](https://download.pytorch.org/whl/torch/)
+ **pytorch wheel 下载地址（阿里云镜像）**[**https://mirrors.aliyun.com/pytorch-wheels**](https://mirrors.aliyun.com/pytorch-wheels)

```bash
# CUDA 11.8
pip install torch==2.2.2 torchvision==0.17.2 torchaudio==2.2.2 --index-url https://download.pytorch.org/whl/cu118
# CUDA 12.1
pip install torch==2.2.2 torchvision==0.17.2 torchaudio==2.2.2 --index-url https://download.pytorch.org/whl/cu121
```

**验证是否安装成功**

```python
import torch
# 输出cuda版本，和 nvcc --version 一致
print(torch.version.cuda)
# 检查CUDA是否可用
print(torch.cuda.is_available())
# 查看PyTorch版本
print(torch.__version__)
```

```python
# 查看当前使用的GPU设备名称：
print(torch.cuda.get_device_name())
# 查看CUDA版本
print(torch.version.cuda, torch.cuda.device_count())
# 查看剩余GPU显存：
print(torch.cuda.memory_reserved() - torch.cuda.memory_allocated())
# 查看当前使用的GPU设备索引：
print(torch.cuda.current_device())
print("NCCL 是否可用：", torch.cuda.nccl.is_available(torch.rand(10).cuda()))
```

指定可用 GPU

```python
import os
os.environ['CUDA_VISIBLE_DEVICES'] = "0,1"  #（代表仅使用第0，1号GPU）
```

# PyTorch基础知识
> [https://datawhalechina.github.io/thorough-pytorch/%E7%AC%AC%E4%BA%8C%E7%AB%A0/index.html](https://datawhalechina.github.io/thorough-pytorch/%E7%AC%AC%E4%BA%8C%E7%AB%A0/index.html)
>

## 张量 Tensor
+ 创建张量：常用 dtype 包括 float32 和 int64。
    - 全1`<font style="color:rgb(232, 62, 140);">torch.ones(3,3)</font>`
    - 全 0`<font style="color:rgb(232, 62, 140);">torch.zeros(3,3)</font>`
    - 对角矩阵`<font style="color:rgb(232, 62, 140);">torch.eye(3,3)</font>`
    - 随机均匀/正态分布`<font style="color:rgb(232, 62, 140);">torch.rand/randn(3,3)</font>`
    - 从 numpy 数组或列表生成 `<font style="color:rgb(51, 51, 51);">torch.tensor([[1,2,3],[4,5,6]])</font>`
+ 形状操作：
    - `<font style="color:rgb(232, 62, 140);">t.shape</font>`、`<font style="color:rgb(232, 62, 140);">t.T</font>`
    - ~~reshape()~~、view()、flatten()、squeeze()，灵活变换是避免开发常见错误的秘诀。
+ 矩阵乘法 `<font style="color:rgb(232, 62, 140);">t.matmul(t.T)</font>`、`<font style="color:rgb(232, 62, 140);">t @ t.T</font>`
+ 数据转换：张量与 numpy 数组、Python 列表的互转，便于多场景应用。
+ 取值操作 如果我们有一个元素 `<font style="color:rgb(232, 62, 140);">tensor</font>` ，我们可以使用 `<font style="color:rgb(232, 62, 140);">.item()</font>` 来获得这个 `<font style="color:rgb(232, 62, 140);">value</font>`，而不获得其他性质

## 自动求导 autograd
+ autograd 为张量上的所有操作提供了自动求导机制。设置torch.Tensor.requires_grad=True 将会追踪对于该张量的所有操作。当完成计算后可以通过调用`<font style="color:rgb(232, 62, 140);">.backward()</font>`，来自动计算所有的梯度。这个张量的所有梯度将会自动累加到`<font style="color:rgb(232, 62, 140);">.grad</font>`属性。<mark>要阻止一个张量被跟踪历史，可以调用</mark>`<font style="color:rgb(232, 62, 140);background-color:#FBF5CB;">.detach()</font>`<mark>方法；要防止跟踪历史记录(和使用内存），可以将代码块包装在 </mark>`<font style="color:rgb(232, 62, 140);background-color:#FBF5CB;">with torch.no_grad(): </font>`<mark>中</mark>。
+ 反向传播求梯度：`<font style="color:rgb(232, 62, 140);">out.backward()</font>`输出导数`<font style="color:rgb(232, 62, 140);"> d(out)/dx</font>`
+ 注意：grad在反向传播过程中是累加的(accumulated)，这意味着每一次运行反向传播，梯度都会累加之前的梯度，所以一般在反向传播之前需把梯度清零。

## torch.nn.Embedding
torch.nn.Embedding 是 [PyTorch](https://maeiee-garden.vercel.app/000.wiki/PyTorch/) 中的一个模块，它是一个简单的查找表，用于存储固定字典和大小的嵌入。这个模块通常用于存储[词嵌入](https://maeiee-garden.vercel.app/000.wiki/%E8%AF%8D%E5%B5%8C%E5%85%A5/)并使用索引检索它们。模块的输入是索引列表，输出是相应的词嵌入。

**示例**

Embedding 模块的使用非常简单。首先，你需要创建一个 Embedding 对象，指定你想要的嵌入字典的大小和每个嵌入向量的大小。然后，你可以使用这个对象来获取索引的嵌入。

```python
# 示例1：使用 Embedding 模块
embedding = nn.Embedding(10, 3)
input = torch.LongTensor([[1, 2, 4, 5], [4, 3, 2, 9]])
output = embedding(input)
```

```python
# 示例2：使用 padding_idx
embedding = nn.Embedding(10, 3, padding_idx=0)
input = torch.LongTensor([[0, 2, 0, 5]])
output = embedding(input)
```

```python
# 示例3：更改 `pad` 向量
padding_idx = 0
embedding = nn.Embedding(3, 3, padding_idx=padding_idx)
with torch.no_grad():
    embedding.weight[padding_idx] = torch.ones(3)
```

```python
# 示例4：从预训练权重创建 Embedding
weight = torch.FloatTensor([[1, 2.3, 3], [4, 5.1, 6.3]])
# 从预训练权重创建 Embedding
embedding = nn.Embedding.from_pretrained(weight)
# 获取索引 1 的嵌入
input = torch.LongTensor([1])
output = embedding(input)
```

在这个例子中，我们首先创建了一个包含预训练权重的 FloatTensor。然后，我们使用这个 FloatTensor 创建了一个 Embedding 实例。最后，我们获取了索引 1 的嵌入。

这种从预训练权重创建 Embedding 的能力非常有用，特别是当我们想要使用预训练的词嵌入（如 GloVe 或 Word2Vec）来初始化我们的 Embedding 层时。



## torch.nn.Loss
二分类交叉熵损失函数。在二分类中，label是{0,1}。对于进入交叉熵函数的input为概率分布的形式。一般来说，input为sigmoid激活层的输出，或者softmax的输出。

```python
torch.nn.BCELoss(weight=None, size_average=None, reduce=None, reduction='mean')
```

**主要参数**：

`<font style="color:rgb(232, 62, 140);">weight</font>`:每个类别的loss设置权值

`<font style="color:rgb(232, 62, 140);">size_average</font>`:数据为bool，为True时，返回的loss为平均值；为False时，返回的各样本的loss之和。

`<font style="color:rgb(232, 62, 140);">reduce</font>`:数据类型为bool，为True时，loss的返回是标量。

```python
m = nn.Sigmoid()
loss = nn.BCELoss()
input = torch.randn(3, requires_grad=True)
target = torch.empty(3).random_(2)
output = loss(m(input), target)
output.backward()

print('BCELoss损失函数的计算结果为',output)
# BCELoss损失函数的计算结果为 tensor(0.5732, grad_fn=<BinaryCrossEntropyBackward>)
```



交叉熵损失函数

```python
torch.nn.CrossEntropyLoss(weight=None, size_average=None, ignore_index=-100, reduce=None, reduction='mean')
```

```python
loss = nn.CrossEntropyLoss()
input = torch.randn(3, 5, requires_grad=True)
target = torch.empty(3, dtype=torch.long).random_(5)
output = loss(input, target)
output.backward()

print(output)
# tensor(2.0115, grad_fn=<NllLossBackward>)
```



MSE损失函数**：** 计算输出`<font style="color:rgb(232, 62, 140);">y</font>`和真实标签`<font style="color:rgb(232, 62, 140);">target</font>`之差的平方。

```plain
torch.nn.MSELoss(size_average=None, reduce=None, reduction='mean')
```

```python
loss = nn.MSELoss()
input = torch.randn(3, 5, requires_grad=True)
target = torch.randn(3, 5)
output = loss(input, target)
output.backward()

print('MSE损失函数的计算结果为',output)
# MSE损失函数的计算结果为 tensor(1.6968, grad_fn=<MseLossBackward>)
```



KL散度：计算KL散度，也就是计算相对熵。用于连续分布的距离度量，并且对离散采用的连续输出空间分布进行回归通常很有用。

```python
torch.nn.KLDivLoss(size_average=None, reduce=None, reduction='mean', log_target=False)
```

**主要参数:**

`<font style="color:rgb(232, 62, 140);">reduction</font>`：计算模式，可为 `<font style="color:rgb(232, 62, 140);">none</font>`/`<font style="color:rgb(232, 62, 140);">sum</font>`/`<font style="color:rgb(232, 62, 140);">mean</font>`/`<font style="color:rgb(232, 62, 140);">batchmean</font>`。

```python
inputs = torch.tensor([[0.5, 0.3, 0.2], [0.2, 0.3, 0.5]])
target = torch.tensor([[0.9, 0.05, 0.05], [0.1, 0.7, 0.2]], dtype=torch.float)
loss = nn.KLDivLoss()
output = loss(inputs,target)

print('KLDivLoss损失函数的计算结果为',output)
# KLDivLoss损失函数的计算结果为 tensor(-0.3335)
```



余弦相似度**：** 对两个向量做余弦相似度

```python
torch.nn.CosineEmbeddingLoss(margin=0.0, size_average=None, reduce=None, reduction='mean')
```



自定义损失函数

```python
def my_loss(output, target):
    loss = torch.mean((output - target)**2)
    return loss
```

```python
class DiceLoss(nn.Module):
    def __init__(self,weight=None,size_average=True):
        super(DiceLoss,self).__init__()
        
    def forward(self,inputs,targets,smooth=1):
        inputs = F.sigmoid(inputs)       
        inputs = inputs.view(-1)
        targets = targets.view(-1)
        intersection = (inputs * targets).sum()                   
        dice = (2.*intersection + smooth)/(inputs.sum() + targets.sum() + smooth)  
        return 1 - dice

# 使用方法    
criterion = DiceLoss()
loss = criterion(input,targets)
```



## torch.optim
PyTorch很人性化的给我们提供了一个优化器的库`<font style="color:rgb(232, 62, 140);">torch.optim</font>`，在这里面提供了多种优化器。

+ torch.optim.SGD
+ torch.optim.ASGD
+ torch.optim.Adadelta
+ torch.optim.Adagrad
+ torch.optim.Adam
+ torch.optim.AdamW
+ torch.optim.Adamax
+ torch.optim.RAdam
+ torch.optim.NAdam
+ torch.optim.SparseAdam
+ torch.optim.LBFGS
+ torch.optim.RMSprop
+ torch.optim.Rprop



# 训练和评估
首先是训练数据预处理方法

```python
# 训练数据预处理方法
def preprocess(tokenizer,batch_messages):
    input_list=[]
    target_list=[]
    
    im_start=tokenizer('<|im_start|>').input_ids
    im_end=tokenizer('<|im_end|>').input_ids
    newline=tokenizer('\n').input_ids
    pad=tokenizer('<|endoftext|>').input_ids
    ignore=[-100]
    
    for group in batch_messages:
        input_ids=[]
        target_ids=[]
        for msg in group:
            role=tokenizer(msg['role']).input_ids
            content=tokenizer(msg['content']).input_ids
            if msg['role'] in ['system','user']:
                ignore_parts=role+newline+content
                input_ids+=im_start+ignore_parts+im_end+newline
                target_ids+=im_start+ignore*len(ignore_parts)+im_end+newline
            else:	# assistant
                ignore_parts=role+newline
                input_ids+=im_start+ignore_parts+content+im_end+newline
                target_ids+=im_start+ignore*len(ignore_parts)+content+im_end+newline
        input_list.append(input_ids)
        target_list.append(target_ids)
    
    # padding
    max_len=max([len(ids) for ids in input_list])
    for input_ids,target_ids in zip(input_list,target_list):
        input_ids+=pad*(max_len-len(input_ids))
        target_ids+=ignore*(max_len-len(target_ids))
    batch_input_ids=torch.tensor(input_list,dtype=torch.long)
    batch_target_ids=torch.tensor(target_list,dtype=torch.long)
    batch_mask=batch_input_ids.ne(pad[0]).type(torch.long)
    return batch_input_ids,batch_target_ids,batch_mask
```



然后 应该设置模型的状态：如果是训练状态，那么模型的参数应该支持反向传播的修改；如果是验证/测试状态，则不应该修改模型参数。在PyTorch中，模型的状态设置非常简便，如下的两个操作二选一即可：

```python
model.train()   # 训练状态
model.eval()   # 验证/测试状态
```

验证/测试的流程基本与训练过程一致，不同点在于：

+ 需要预先设置torch.no_grad，以及将model调至eval模式
+ 不需要将优化器的梯度置零
+ 不需要将loss反向回传到网络
+ 不需要更新optimizer

## 一个完整的训练过程
```python
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Dataset, TensorDataset
from transformers import AutoTokenizer, AutoModelForCausalLM, AdamW, get_linear_schedule_with_warmup
from torch.cuda.amp import autocast, GradScaler # For Mixed Precision
from tqdm.auto import tqdm # For progress bar

# --- 0. 配置参数 ---
model_name = "Qwen2.5-7B-Instruct"
batch_size = 16
learning_rate = 2e-5
num_epochs = 1 # 示例只跑1个epoch
max_length = 128 # Tokenizer 最大长度
use_amp = True # 是否启用混合精度训练

# --- 1. 设备设置 ---
if torch.cuda.is_available():
    device = torch.device("cuda")
    print(f"Using GPU: {torch.cuda.get_device_name(0)}")
else:
    device = torch.device("cpu")
    print("Using CPU")
    use_amp = False # CPU 不支持 AMP

# --- 2. 加载模型和分词器 ---
print("Loading tokenizer and model...")
tokenizer = AutoTokenizer.from_pretrained(model_name)
model = AutoModelForCausalLM.from_pretrained(
    model_name, 
    torch_dtype="auto",
    device_map="auto"
)
model.to(device) # 将模型移动到指定设备
print("Model and tokenizer loaded.")

# 3 创建 DataLoader
train_dataset = ...
train_loader = DataLoader(xxx, batch_size=batch_size, shuffle=True)

# --- 4. 定义优化器、调度器和损失函数 ---
optimizer = AdamW(model.parameters(), lr=learning_rate)
criterion = nn.CrossEntropyLoss()

# --- 5. 训练循环 ---
def train(epoch):
    model.train()
    train_loss = 0
    # 使用 tqdm 创建进度条
    progress_bar = tqdm(train_loader, desc=f"Epoch {epoch+1}/{num_epochs}", leave=False)
    
    for batch in progress_bar:
        optimizer.zero_grad() # 清空梯度

        # 将批次数据移动到设备
        input_ids = batch['input_ids'].to(device)
        attention_mask = batch['attention_mask'].to(device)
        labels = batch['labels'].to(device)
        
        outputs = model(input_ids=input_ids, attention_mask=attention_mask)
        # 从模型输出中获取 logits
        logits = outputs.logits
        loss = criterion(logits, labels)
        
        # 反向传播求梯度
        loss.backward()
        # 梯度下降
        optimizer.step()
        
        # 累加损失 (使用 .item() 获取标量值，乘以批次大小)
        train_loss += loss.item() * labels.size(0) # 使用 labels.size(0) 获取实际批次大小

        # 更新进度条显示当前批次的损失 (可选)
        progress_bar.set_postfix({'loss': loss.item():.4f})
    
    train_loss = train_loss/len(train_loader.dataset)
	print('Epoch: {} \tTraining Loss: {:.6f}'.format(epoch, train_loss))
    return train_loss

# --- 开始训练 ---
print("Starting training...")
for epoch in range(num_epochs):
    train(epoch)

print("Training finished.")

# --- (可选) 6. 评估和保存模型 ---
# 在这里添加评估代码 (使用 model.eval() 模式)
# model.eval()
# ... evaluation loop ...

# # 保存整个网络
# torch.save(model, PATH) 
# # 保存网络中的参数, 速度快，占空间少
# torch.save(model.state_dict(),PATH)

# 也可以使用Transformers库保存模型和分词器
# output_dir = "./saved_model"
# model.save_pretrained(output_dir)
# tokenizer.save_pretrained(output_dir)
# print(f"Model saved to {output_dir}")
```

## 对应的，一个完整的验证过程
```python
def val(epoch):       
    model.eval()
    val_loss = 0
    with torch.no_grad():
        for data, label in val_loader:
            data, label = data.cuda(), label.cuda()
            output = model(data)
            preds = torch.argmax(output, 1)
            loss = criterion(output, label)
            val_loss += loss.item()*data.size(0)
            running_accu += torch.sum(preds == label.data)
    val_loss = val_loss/len(val_loader.dataset)
    print('Epoch: {} \tTraining Loss: {:.6f}'.format(epoch, val_loss))
```



## 使用argparse进行调参
argparse的作用就是将命令行传入的其他参数进行解析、保存和使用。在使用argparse后，我们在命令行输入的参数就可以以这种形式`<font style="color:rgb(232, 62, 140);">python file.py --lr 1e-4 --batch_size 32</font>`来完成对常见超参数的设置。

通常情况下，为了使代码更加简洁和模块化，我一般会将有关超参数的操作写在`<font style="color:rgb(232, 62, 140);">config.py</font>`，然后在`<font style="color:rgb(232, 62, 140);">train.py</font>`或者其他文件导入就可以。具体的`<font style="color:rgb(232, 62, 140);">config.py</font>`可以参考如下内容。

```python
import argparse  
  
def get_options(parser=argparse.ArgumentParser()):  
  
    parser.add_argument('--workers', type=int, default=0,  
                        help='number of data loading workers, you had better put it '  
                              '4 times of your gpu')  
    parser.add_argument('--batch_size', type=int, default=4, help='input batch size, default=64')  
    parser.add_argument('--niter', type=int, default=10, help='number of epochs to train for, default=10')  
    parser.add_argument('--lr', type=float, default=3e-5, help='select the learning rate, default=1e-3')  
    parser.add_argument('--seed', type=int, default=118, help="random seed")  
    parser.add_argument('--cuda', action='store_true', default=True, help='enables cuda')  
    parser.add_argument('--checkpoint_path',type=str,default='',  
                        help='Path to load a previous trained model if not empty (default empty)')  
    parser.add_argument('--output',action='store_true',default=True,help="shows output")  
    opt = parser.parse_args()  
  
    if opt.output:  
        print(f'num_workers: {opt.workers}')  
        print(f'batch_size: {opt.batch_size}')  
        print(f'epochs (niters) : {opt.niter}')  
        print(f'learning rate : {opt.lr}')  
        print(f'manual_seed: {opt.seed}')  
        print(f'cuda enable: {opt.cuda}')  
        print(f'checkpoint_path: {opt.checkpoint_path}')  
  
    return opt  
  
if __name__ == '__main__':  
    opt = get_options()
```

随后在`<font style="color:rgb(232, 62, 140);">train.py</font>`等其他文件，我们就可以使用下面的这样的结构来调用参数。

```python
# 导入必要库
...
import config

opt = config.get_options()

manual_seed = opt.seed
num_workers = opt.workers
batch_size = opt.batch_size
lr = opt.lr
niters = opt.niters
checkpoint_path = opt.checkpoint_path

if __name__ == '__main__':
	for epoch in range(epochs):
		train(model,lr,batch_size,num_workers,checkpoint_path)
		val(model,lr,batch_size,num_workers,checkpoint_path)
```



## 使用wandb可视化训练过程
wandb是Weights & Biases的缩写，它能够自动记录模型训练过程中的超参数和输出指标，然后可视化和比较结果，并快速与其他人共享结果。[https://github.com/OpenRL-Lab/Wandb_Tutorial/blob/main/README_zh.md](https://github.com/OpenRL-Lab/Wandb_Tutorial/blob/main/README_zh.md)

![](./img/8940fe5e9dc90376.png)



# PyTorch 模型定义
我们可以通过`<font style="color:rgb(232, 62, 140);">Sequential</font>`，`<font style="color:rgb(232, 62, 140);">ModuleList</font>`和`<font style="color:rgb(232, 62, 140);">ModuleDict</font>`三种方式定义PyTorch模型。

+ `<font style="color:rgb(232, 62, 140);">nn.Sequential()</font>`将传入的 Module 实例按添加的顺序逐⼀串联，好处在于简单、易读，同时不需要再写`<font style="color:rgb(232, 62, 140);">forward</font>`，因为顺序已经定义好了。但使用`<font style="color:rgb(232, 62, 140);">Sequential</font>`也会使得模型定义丧失灵活性，比如需要在模型中间加入一个外部输入时就不适合用`<font style="color:rgb(232, 62, 140);">Sequential</font>`的方式实现。
+ `<font style="color:rgb(232, 62, 140);">nn.ModuleList()</font>`将传入的 Module 实例类似`<font style="color:rgb(232, 62, 140);">List</font>`那样存储在一起，需要经过forward函数指定各个层的先后顺序后才算完成了模型的定义。
+ `<font style="color:rgb(232, 62, 140);">nn.ModuleDict()</font>`和`<font style="color:rgb(232, 62, 140);">ModuleList</font>`的作用类似，只是`<font style="color:rgb(232, 62, 140);">ModuleDict</font>`能够更方便地为神经网络的层添加名称。

```python
class NeuralNet(nn.module):
    def __init__(self, num_inputs, num_outputs):
        super.__init__()
        self.layer = nn.Sequential(
            nn.Linear(num_inputs, 30),
            nn.ReLU(),
            nn.Linear(30, 20), 
            nn.ReLU(), 
            nn.Linear(20, num_outputs), 
            torch.softmax(dim=1)
        )
    def forward(self, x):
        logits = self.layer(x)
        return logits

# model = NeuralNetwork(50, 3).to('cuda')
```

## 自定义层
+ `<font style="color:rgb(232, 62, 140);">Module</font>` 类是 `<font style="color:rgb(232, 62, 140);">torch.nn</font>` 模块里提供的一个模型构造类 (`<font style="color:rgb(232, 62, 140);">nn.Module</font>`)，是所有神经⽹网络模块的基类，我们可以继承它来定义我们想要的模型；
+ PyTorch模型定义应包括两个主要部分：各个部分的初始化（`<font style="color:rgb(232, 62, 140);">__init__</font>`）；数据流向定义（`<font style="color:rgb(232, 62, 140);">forward</font>`）

```python
class Model(nn.Module):
    def __init__(self, net):
        super(Model, self).__init__()
        self.net = net
        self.relu = nn.ReLU()
        self.dropout = nn.Dropout(0.5)
        self.fc1 = nn.Linear(1000, 10, bias=True)
        self.output = nn.Softmax(dim=1)
        
    def forward(self, x, add_variable):
        x1000 = self.net(x)
        x10 = self.dropout(self.relu(x1000))
        x10 = self.fc1(x10)
        x10 = self.output(x10)
        return x10, x1000
```



## 实现一个 Transformer
+ [手撕Transformer🔥](/LLM/2.%E6%89%8B%E6%92%95Transformer%E2%9D%97)
+ Andrej Karpathy的《让我们从头开始构建GPT2》 项目[(nanoGPT)](https://github.com/karpathy/nanoGPT/tree/master) ✔，还有 YouTube 视频
    - [Let's build GPT: from scratch, in code, spelled out.](https://www.youtube.com/watch?v=kCc8FmEb1nY)
    - [Let's reproduce GPT-2 (124M) YouTube lecture](https://youtu.be/l8pRSuU81PU)
+ [Implementing a GPT model from Scratch To Generate Text - ch04.ipynb](https://github.com/rasbt/LLMs-from-scratch/blob/main/ch04/01_main-chapter-code/ch04.ipynb)
+ Andrej Karpathy的 nanoGPT style version of Llama 3.1 项目 [nano-llama31](https://github.com/karpathy/nano-llama31)
+ [hand-bert/docs/3 Bert模型构建/3.2 模型框架构建.md](https://github.com/datawhalechina/hand-bert/blob/main/docs/3%20Bert%E6%A8%A1%E5%9E%8B%E6%9E%84%E5%BB%BA/3.2%20%E6%A8%A1%E5%9E%8B%E6%A1%86%E6%9E%B6%E6%9E%84%E5%BB%BA.md)



# PyTorch 常见显存优化
> 【【Pytorch训练技巧】AMP自动混合精度训练】 [https://www.bilibili.com/video/BV1W7VKzGEXz/?share_source=copy_web&vd_source=e4fd7e911eae2521fc75720c4adb53a3](https://www.bilibili.com/video/BV1W7VKzGEXz/?share_source=copy_web&vd_source=e4fd7e911eae2521fc75720c4adb53a3)
>
> 【【Pytorch训练技巧】激活值检查点Activation Checkpoint】 [https://www.bilibili.com/video/BV1s7VKzGEMH/?share_source=copy_web&vd_source=e4fd7e911eae2521fc75720c4adb53a3](https://www.bilibili.com/video/BV1s7VKzGEMH/?share_source=copy_web&vd_source=e4fd7e911eae2521fc75720c4adb53a3)
>
> 【【Pytorch训练技巧】梯度累计Gradient Accumulation】 [https://www.bilibili.com/video/BV1sLVKzCEoT/?share_source=copy_web&vd_source=e4fd7e911eae2521fc75720c4adb53a3](https://www.bilibili.com/video/BV1sLVKzCEoT/?share_source=copy_web&vd_source=e4fd7e911eae2521fc75720c4adb53a3)
>
> 《大模型显存优化方法 - OOM》 [已移除外部语雀链接]
>

## 混合精度训练
PyTorch默认的浮点数存储方式用的是`<font style="color:rgb(232, 62, 140);">torch.float32</font>`，小数点后位数更多固然能保证数据的精确性，但绝大多数场景其实并不需要这么精确，只保留一半的信息也不会影响结果，也就是使用`<font style="color:rgb(232, 62, 140);">torch.float16</font>`格式。由于数位减了一半，因此被称为“半精度”，具体如下图：

![](./img/514be8bfb73a0da9.png)

在PyTorch中使用autocast配置半精度训练，同时需要在下面三处加以设置：

```python
from torch.cuda.amp import GradScaler, autocast

scaler = GradScaler()
model = MyModel().cuda()
optimizer = torch.optim.Adam(model.parameters(), lr=0.001)

for inputs, labels in dataloader:
    optimizer.zero_grad()
    with autocast():
        outputs = model(inputs)
        loss = loss_fn(outputs, labels)
    scaler.scale(loss).backward()
    scaler.step(optimizer)
    scaler.update()
```



# 参考
1. [深入浅出 PyTorch - Datawhale教程](https://datawhalechina.github.io/thorough-pytorch/)
2. [PyTorch官方文档](https://pytorch.org/docs/stable/index.html)：官方发布的文档，十分丰富。
3. [PyTorch官方tutorials](https://pytorch.org/tutorials/)：官方编写的tutorials，可以结合colab边动手边学习
4. [动手学深度学习](https://zh.d2l.ai/)：动手学深度学习是由李沐老师主讲的一门深度学习入门课，拥有成熟的书籍资源和课程资源，在B站，Youtube均有回放。
5. [**labml.ai Deep Learning Paper Implementations**](https://github.com/labmlai/annotated_deep_learning_paper_implementations)**：手把手实现经典网络代码**
6. [YSDA course in Natural Language Processing](https://github.com/yandexdataschool/nlp_course):YSDA course in Natural Language Processing

  

