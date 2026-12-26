# 🤗HuggingFace-Dataset

## 简介
数据是模型训练与评估的基础。HuggingFace 提供了强大的 `<font style="color:rgb(36, 41, 46);">datasets</font>` 库，支持从大量开源数据集中加载数据，并提供数据预处理、增强和格式化功能。



## 安装
Hugging Face Datasets 库可以通过 pip 或 conda 安装

```python
pip install dataset
```



## 数据集加载
**(1) 加载内置数据集：**HuggingFace 提供了许多开源数据集，可以直接通过 `<font style="color:rgb(36, 41, 46);">load_dataset</font>` 加载。例如，我们可以加载中文情感分类数据集 `<font style="color:rgb(36, 41, 46);">ChnSentiCorp</font>`：

```python
from datasets import load_dataset

def load_builtin_dataset():
    # 加载 HuggingFace 提供的内置数据集
    dataset = load_dataset("seamew/ChnSentiCorp")
    print(f"数据集结构: {dataset}")
    print(f"训练集样本: {dataset['train'][0]}")

load_builtin_dataset()
```

****

**（2）加载远程数据集**

```python
# #数据集下载到硬盘disk
# from datasets import load_dataset
# dataset = load_dataset("pfb30/multi_woz_v22", cache_dir="./data")
# dataset.save_to_disk('multi_woz_v22')

#加载数据集.
import datasets
dataset = datasets.load_from_disk("multi_woz_v22")
print(len(dataset['train']))

```

****

**(3) 从本地文件加载数据集：** 如果你有自己的 CSV 或 JSON 数据集，也可以通过 `<font style="color:rgb(36, 41, 46);">load_dataset</font>` 加载：

```python
def load_local_dataset():
    # 从本地 CSV 文件加载数据
    dataset = load_dataset("csv", data_files="data.csv")
    print(f"数据集: {dataset}")

load_local_dataset()
```

```python
def load_local_dataset():
    # 从本地多个 json 文件加载数据
    d = {'train': ['text_1.json', 'text_2.json'], 'test': 'test_file.json'}
    dataset = load_dataset('json', data_files=d)
    print(f"数据集: {dataset}")

load_local_dataset()
# field='data'解释，这里Json文件格式的是嵌套的，data这个对应是文件的数据；
# 如果你是一行一行的数据，无需指定field，直接读入就可以
```



**（4）从内存加载数据**

```python
from datasets import Dataset 

my_dict = {"a": [1, 2, 3]} 
dataset = Dataset.from_dict(my_dict) # 从dataFrame导入数据 
import pandas as pd 
df = pd.DataFrame({"a": [1, 2, 3]}) 
dataset = Dataset.from_pandas(df)
```



## 数据预处理
为公共数据集以及你自己的本地数据集（CSV、JSON、文本、PNG、JPEG、WAV、MP3、Parquet 等）提供简单、快速和可复制的数据预处理。



**(1) 数据清洗：** 清洗数据是保证模型性能的关键。我们可以通过 `<font style="color:rgb(36, 41, 46);">map</font>` 函数对数据集进行逐行处理，例如移除特殊字符、统一大小写等：

```python
import re

def clean_text(examples):
    """清理文本中的特殊字符"""
    cleaned_texts = []
    for text in examples["text"]:
        text = re.sub(r"[^\w\s]", "", text)  # 移除特殊字符
        text = text.strip()  # 去掉首尾空格
        cleaned_texts.append(text)
    return {
   "text": cleaned_texts}

def preprocess_dataset():
    dataset = load_dataset("seamew/ChnSentiCorp")
    cleaned_dataset = dataset.map(clean_text, batched=True)
    print(f"清理后的样本: {cleaned_dataset['train'][0]}")

preprocess_dataset()
```

**(2) 数据编码：** 将文本数据转换为模型可识别的格式（如 `<font style="color:rgb(36, 41, 46);">input_ids</font>` 和 `<font style="color:rgb(36, 41, 46);">attention_mask</font>`）是预处理的核心步骤。

```python
def encode_dataset():
    tokenizer = AutoTokenizer.from_pretrained("bert-base-chinese")
    dataset = load_dataset("seamew/ChnSentiCorp")

    def encode(examples):
        return tokenizer(examples["text"], truncation=True, padding="max_length", max_length=128)

    encoded_dataset = dataset.map(encode, batched=True)
    print(f"编码后的样本: {encoded_dataset['train'][0]}")

encode_dataset()
```



## 数据增强
在训练数据不足的情况下，数据增强可以帮助提高模型的泛化能力。例如，我们可以对文本进行随机删除、随机交换等增强操作：

```python
import random

def random_deletion(text, p=0.1):
    """随机删除字符"""
    words = list(text)
    return "".join([w for w in words if random.random() > p])

def data_augmentation(examples):
    """对文本进行数据增强"""
    augmented_texts = []
    for text in examples["text"]:
        augmented_texts.append(random_deletion(text))
    return {
        "text": augmented_texts}

def augment_dataset():
    dataset = load_dataset("seamew/ChnSentiCorp")
    augmented_dataset = dataset.map(data_augmentation, batched=True)
    print(f"增强后的样本: {augmented_dataset['train'][0]}")

augment_dataset()
```



## 数据加载器
在模型训练时，我们需要将数据组织为批次。HuggingFace 支持通过 `<font style="color:rgb(36, 41, 46);">DataLoader</font>` 创建高效的数据加载器：

```python
from torch.utils.data import DataLoader

def create_dataloader():
    tokenizer = AutoTokenizer.from_pretrained("bert-base-chinese")
    dataset = load_dataset("seamew/ChnSentiCorp")

    # 编码并格式化
    def encode(examples):
        return tokenizer(examples["text"], truncation=True, padding="max_length", max_length=128)

    encoded_dataset = dataset.map(encode, batched=True)
    encoded_dataset.set_format(type="torch", columns=["input_ids", "attention_mask", "label"])

    # 创建 DataLoader
    train_loader = DataLoader(encoded_dataset["train"], batch_size=16, shuffle=True)
    for batch in train_loader:
        print(batch)
        break

create_dataloader()
```



  

