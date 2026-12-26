# 🤗HuggingFace-peft

[Hugging Face](https://maeiee-garden.vercel.app/notes/000.wiki/Hugging%20Face) 的 peft 库是一种实现参数高效微调（Parameter-Efficient Fine-Tuning，PEFT）的方法，它可以有效地将预训练的语言模型（PLMs）适应到各种下游应用，而无需微调所有模型的参数。微调大规模 PLMs 通常代价高昂，因此，PEFT 方法只微调少量（额外的）模型参数，从而大大降低了计算和存储成本。最新的 SOTA PEFT 技术实现了与全微调相当的性能。



peft 库与 [Hugging Face Accelerate](https://maeiee-garden.vercel.app/notes/000.wiki/Hugging%20Face%20Accelerate) 库无缝集成，支持利用 [DeepSpeed](https://maeiee-garden.vercel.app/notes/000.wiki/DeepSpeed) 和 [Big Model Inference](https://maeiee-garden.vercel.app/notes/000.wiki/Big%20Model%20Inference) 来处理大规模模型。它支持的方法包括：



+ [LoRA](https://maeiee-garden.vercel.app/notes/000.wiki/LoRA)：低秩适应大型语言模型
+ [Prefix Tuning](https://maeiee-garden.vercel.app/notes/Prefix%20Tuning)：优化连续提示以进行生成，[P-Tuning v2](https://maeiee-garden.vercel.app/notes/P-Tuning%20v2)：提示调整可以在各种规模和任务中与微调相媲美
+ [P-Tuning](https://maeiee-garden.vercel.app/notes/000.wiki/P-Tuning)：GPT 也能理解
+ [Prompt Tuning](https://maeiee-garden.vercel.app/notes/Prompt%20Tuning)：参数高效提示调整的规模力量
+ [AdaLoRA](https://maeiee-garden.vercel.app/000.wiki/AdaLoRA/)：参数高效微调的自适应预算分配
+ [IA3](https://maeiee-garden.vercel.app/notes/IA3)：通过抑制和放大内部激活来注入适配器



peft 库提供了一些使用案例，包括使用消费级硬件通过适应 LLMs 来获得与全微调相当的性能，以及参数高效调整扩散模型等。此外，peft 库还支持使用 Accelerate 进行分布式训练和推理，以及使用 Accelerate 的 DeepSpeed 集成进行 PEFT 模型训练等。



peft 库可以应用于各种场景，包括：

+ 通过适应 LLMs 来获得与全微调相当的性能
+ 参数高效调整扩散模型
+ 保存计算和存储，即使对于中等和小型模型
+ 使用 Accelerate 进行分布式训练和推理
+ 使用 Accelerate 的 Big Model 推理功能进行 PEFT 模型推理



以下是一个简单的示例，展示了如何使用 peft 库进行模型微调：

```python
# Step1 导入相关包
from datasets import Dataset
from transformers import AutoTokenizer, AutoModelForCausalLM
from peft import get_peft_config, get_peft_model, LoraConfig, TaskType

# Step2 加载数据集
ds = Dataset.load_from_disk("../data/alpaca_data_zh/")

# Step3 数据集预处理
tokenizer = AutoTokenizer.from_pretrained("Langboat/bloom-1b4-zh")

def process_func(example):
    MAX_LENGTH = 256
    input_ids, attention_mask, labels = [], [], []
    instruction = tokenizer("\n".join(["Human: " + example["instruction"], example["input"]]).strip() + "\n\nAssistant: ")
    response = tokenizer(example["output"] + tokenizer.eos_token)
    input_ids = instruction["input_ids"] + response["input_ids"]
    attention_mask = instruction["attention_mask"] + response["attention_mask"]
    labels = [-100] * len(instruction["input_ids"]) + response["input_ids"]
    if len(input_ids) > MAX_LENGTH:
        input_ids = input_ids[:MAX_LENGTH]
        attention_mask = attention_mask[:MAX_LENGTH]
        labels = labels[:MAX_LENGTH]
    return {
        "input_ids": input_ids,
        "attention_mask": attention_mask,
        "labels": labels
    }
tokenized_ds = ds.map(process_func, remove_columns=ds.column_names)


# Step4 创建模型
peft_config = LoraConfig(
	task_type=TaskType.CAUSAL_LM, 
    target_modules=".*\.1.*query_key_value", 
	inference_mode=False, 
	r=8, 
	lora_alpha=32, 
	lora_dropout=0.1
)
model = AutoModelForCausalLM.from_pretrained("Langboat/bloom-1b4-zh")
model = get_peft_model(model, peft_config)
model.print_trainable_parameters()
# output: trainable params: 2359296 || all params: 1231940608 || trainable%: 0.19151053100118282

# Step5 配置训练参数
args = TrainingArguments(
    output_dir="./chatbot",
    per_device_train_batch_size=1,
    gradient_accumulation_steps=8,
    logging_steps=10,
    num_train_epochs=1
)

# Step6 创建训练器
trainer = Trainer(
    model=model,
    args=args,
    tokenizer=tokenizer,
    train_dataset=tokenized_ds,
    data_collator=DataCollatorForSeq2Seq(tokenizer=tokenizer, padding=True),
)

# Step7 模型训练
trainer.train()

# Step8 模型推理
model = model.cuda()
ipt = tokenizer("Human: {}\n{}".format("考试有哪些技巧？", "").strip() + "\n\nAssistant: ", return_tensors="pt").to(model.device)
tokenizer.decode(model.generate(**ipt, max_length=128, do_sample=True)[0], skip_special_tokens=True)
```



部署推理 inference

```python
from transformers import AutoModelForCausalLM, AutoTokenizer
from peft import PeftModel

model = AutoModelForCausalLM.from_pretrained("Langboat/bloom-1b4-zh")
tokenizer = AutoTokenizer.from_pretrained("Langboat/bloom-1b4-zh")

# 加载Lora模型
p_model = PeftModel.from_pretrained(model, model_id="./chatbot/checkpoint-500/")

ipt = tokenizer("Human: {}\n{}".format("考试有哪些技巧？", "").strip() + "\n\nAssistant: ", return_tensors="pt")
tokenizer.decode(p_model.generate(**ipt, do_sample=False)[0], skip_special_tokens=True)

# 模型合并
merge_model = p_model.merge_and_unload()
merge_model.save_pretrained("./chatbot/merge_model")
```
