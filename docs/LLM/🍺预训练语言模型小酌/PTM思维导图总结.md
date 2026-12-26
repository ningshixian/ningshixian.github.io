# PTM思维导图总结

![](../img/e9476ecc983eb6cb.png)

## 模型对比
针对大家比较关心的一些模型细节进行汇总如下。

| **-** | **BERTGoogle** | **BERT-wwm** | **BERT-wwm-ext** | **RoBERTa-wwm-ext** | **RoBERTa-wwm-ext-large** |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Masking | WordPiece | WWM[1] | WWM | WWM | WWM |
| Type | base | base | base | base | **large** |
| Data Source | wiki | wiki | wiki+ext[2] | wiki+ext | wiki+ext |
| Training Tokens # | 0.4B | 0.4B | 5.4B | 5.4B | 5.4B |
| Device | TPU Pod v2 | TPU v3 | TPU v3 | TPU v3 | **TPU Pod v3-32[3]** |
| Training Steps | ? | 100KMAX128 +100KMAX512 | 1MMAX128 +400KMAX512 | 1MMAX512 | 2MMAX512 |
| Batch Size | ? | 2,560 / 384 | 2,560 / 384 | 384 | 512 |
| Optimizer | AdamW | LAMB | LAMB | AdamW | AdamW |
| Vocabulary | 21,128 | ~BERT[4] | ~BERT | ~BERT | ~BERT |
| Init Checkpoint | Random Init | ~BERT | ~BERT | ~BERT | Random Init |

