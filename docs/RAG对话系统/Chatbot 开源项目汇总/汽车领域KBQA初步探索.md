# 汽车领域KBQA初步探索

## KBQA 介绍
### <mark>KBQA概念与基本原理</mark>
KBQA知识图谱问答，旨在给定结构化的知识图谱结构化元组，通过解析用户自然问句，转换为查询语句，以完成单跳、多跳等问题类型。

![](../img/bc027bb5a3a00aef.png)

### <mark>两类主流技术范式：语义解析与信息检索</mark>
KBQA主流的解决方案可分为两种：

+ 基于语义解析（Semantic Parsing-based，SP）：对问句进行深度句法解析，并将解析结果组合成可执行的逻辑表达式（SparQL），直接从图数据库中查询答案；这种方案的范式是“解析-执行”
+ 基于信息抽取（Information Retrieval-based，IR）：先解析出问句的主实体，再从KG中查询出主实体关联的多个三元组，组成子图路径（也称多跳子图），之后分别对问句和子图路径编码、排序，返回分数最高的路径作为答案；这种方案的范式是“检索-排序”

![](../img/6a7a8c6ae345b40d.png)

本质上来看，这两种方案的思想是一致的。只不过，SP的方案在语义解析层面做的更细致，所以在查询答案时，搜索空间更小，由于涉及深度的语义解析，这种方案偏linguistic，也往往涉及很多手工规则；而IR的方案在语义解析层面做的工作很少，更多的工作体现在后续的检索、排序阶段，这种方案更偏端到端一些。



### **<mark>可支持的问题类型与能力范围</mark>**
KBQA所能支持的问题类型是与给定的结构化知识库直接相关的，得益于知识图谱的结构特性，可以进一步靠上图这一特定，完成多跳、多限定、序数、是否、计数等类型

![](../img/047f42c0979051af.png)

### 适用场景和数据要求
KBQA作为一种结构化的问答方式，其有着十分严苛的强依赖，需要事先将数据结构化为结构化形式，才能进行问答，并且在问答类型上，一定会有所问、有所不问，要求问题必须是与数据库直接相关的。也就是说，其问答场景必须是可控的、并且预先知道问题边界的场景。

KBQA问答需要事先给定结构化的知识元组数据，例如结构化三元组、neo4j等图数据库等。

![](../img/19714055cb1e645b.png)



## KBQA 实践
### 项目总体架构设计
![](../img/03db7591bb9f5613.png)

### Schema 设计流程
![](../img/2b328e124b77024d.png)



#### 语义类型设计
![汽车知识图谱语义类型设计](../img/058e2815308d633e.png)

![汽车之家](../img/f2f1f8a722c2521f.png)

长宽高是个指标，包括轴距、轮距、车身结构等抽象成‘尺寸’或者‘xx指标’就是概念实体；把结构化数据里面的字段抽象出我们的实体对象（就是我们的本体）

车门数–座位 座位数–座椅 油箱容积–油箱 行李箱容积—行李箱，整备质量是属性不是实体对象 整备质量可以作为指标抽取出来



#### 语义关系设计
### ![汽车知识图谱语义关系抽象](../img/43ee405bd69f1490.png)
实体与实体，实体与事件，均可以在上图找到对应关系！

#### 实体对象设计
...



### 汽车售后服务包括哪些内容
1.  安装和调试产品：为消费者提供安装和调试服务，确保汽车能够正常运行。 
2.  技术指导：根据消费者的要求，提供相关的技术指导，帮助消费者解决使用过程中的问题。 
3.  维修备件供应：确保维修所需的备件能够及时供应，以便进行维修服务。 
4.  产品三包服务：包括包修、包换、包退，以保障消费者的权益。 
5.  处理消费者咨询：通过各种方式收集消费者对产品质量的意见，并及时改进，以提升产品质量。 
6.  新车售后保修：整车保修和动力总成保修，按部件进行保修，以保障消费者的权益。 
7.  养护、检测、维修、美容、改装等服务：包括定期更换润滑油、轮胎、易损件等，对发动机、变速器等部件进行检测，以及汽车生产商质量保修外的故障修理。 
8.  汽车美容装饰用品的销售和安装：如各种坐垫、转向盘套、地毯、车用香水、车上的小饰件等。 
9.  汽车故障救援服务：包括车辆故障的临时加油服务、现场故障诊断和抢修服务、拖车服务、交通事故报案和协助公安交通管理部门处理交通事故等。 
10.  汽车租赁服务：向短期或临时性的汽车用户提供使用车辆，并以计时或计程方式收取相应租金，满足临时用户和有证无车用户的需求。 
11.  汽车保险服务：保险公司向汽车用户销售汽车保险产品，为车主提供金融保险服务。 
12.  二手车交易：满足汽车车主及二手车需求者交易二手车的需求。 



### 信息抽取
![](../img/35eebbd8697271d6.png)



### 数据清洗
清洗数据，去除脏数据，保留资料较为全面的属性，切分并录入符合Neo4J导入要求的csv文件



### py2neo 建图
[汽车之家｜面向推荐的汽车知识图谱构建](https://www.6aiq.com/article/1660275230621)

基本组成单位是【实体-关系-实体】，【实体-属性-属性值】的三元组（Triplet），实体之间通过关系相互联结，从而构成语义网络。



前置工作

```plain
#下载 neo4j
wget -c http://dist.neo4j.org/neo4j-community-3.4.5-unix.tar.gz

# 解压安装：
tar -axvf neo4j-community-3.4.5-unix.tar.gz

# 在安装目录下找到conf目录下的neo4j.conf文件，修改相应配置
# https://www.cnblogs.com/TheGCC/p/14471559.html

# 进入bin目录执行
~/neo4j/neo4j-community-3.4.5/bin/neo4j start

# web访问测试 
# http://服务器ip地址:7474/browser/
# user="neo4j", password="12345678"

# 可以在neo4j中执行以下语句，查看图谱
MATCH p=()-[x:param]-()-[r:relation]->() RETURN p LIMIT 100
```



使用py2neo库导入三元组数据

```python
pip install py2neo
#初始化账号密码都是neo4j
```

```python
# step 1：导包
from py2neo import Graph, Node, Relationship
from py2neo import NodeMatcher, RelationshipMatcher

# step 2：连接 neo4j
g = Graph('http://localhost:7474/browser/', auth=('neo4j', 'neo4j'), name="neo4j")
g = Graph(host="server ip", user="neo4j", password="12345678")

# 删除数据库中以前的图
g.delete_all()

# step 3：创建节点
qiang=Node("Person",name="闫强",age=24)
xiong=Node("Person",name="熊高雄",age=23)
ming=Node("Drink",name="小明",calories=90)
hong=Node("Drink",name="小红",calories=0)
g.create(qiang|xiong|ming|hong)

# step 4：创建边
g.create(Relationship(qiang,"合作",ming))
g.create(Relationship(xiong,"合作",hong))
# 提交transaction，将所有的节点创建操作固化到数据库中
# g.commit()
```

从CSV文件批量导入大量数据，适合初次大批量导入数据

```python
# 导入汽车品牌表
LOAD CSV WITH HEADERS FROM "file:///bank.csv" AS line
CREATE (:Bank{name:line.bank, count:line.count})

# 导入品牌系列表
LOAD CSV WITH HEADERS FROM "file:///series.csv" AS line
CREATE (:Series{name:line.series, count:line.count})

# 导入关系表【这里关系表和品牌系列表一样】
LOAD CSV WITH HEADERS FROM "file:///series.csv" AS line
MATCH (entity1: Bank{name:line.bank}), (entity2: Series{name:line.series})
CREATE (entity1) - [:Subtype{type:line.relation}] -> (entity2)
```



节点/关系查询

```python
macher1 = NodeMatcher(g)
macher2 = RelationshipMatcher(g)
node1 = macher1.match("Person", ID="123")  # 匹配ID为123的节点
node2 = macher2.match(r_type="KNOWS").limit(25)  # 找出关系类型为KNOWS的前25个关系

result1 = list(node1)
print(result1)
result2 = list(node2)
print(result2)
```

复杂查询采用 Cypher

```python
#两跳查询
cursor = g.run("MATCH (p:Person)-[:FRIEND]->(:Person {name:'xx'})-[:FRIEND]->(friend_of_friend) RETURN friend_of_friend.name")
with cursor.forward():
    record = cursor.current
    print(record)

#模糊查询-关系
cursor = g.run("MATCH (p:Person{name:'xx'})-[r:FRIEND]->(answer) WHERE r.relation CONTAINS 'xx' RETURN answer.name as a")
with cursor.forward():
    record = cursor.current
    print(record)

#模糊查询-实体
cypyer_ = """
MATCH (p:Person{name:'xx'})-[r:FRIEND]->(answer) 
WHERE ANY (x in keys(p) WHERE fuzzyMatch(p[x], 'entity', 0.8))
RETURN answer.name as a
"""
cursor = g.run(cypher_)
with cursor.forward():
    record = cursor.current
    print(record)
```

删除所有节点和关系

```python
def del_all_graph(graph):
    #删除节点
    # 图中所有节点及关系都删除
    y = input("请确认是否要删除图库中所有节点及关系（y/n）：")
    if y == 'y':
        graph.delete_all()
        print("已确认删除图库所有节点和关系\n")
    elif y == 'n':
        print("已确认不删除图库所有节点和关系\n")
        pass
    else:
        print("=========请输入正确的提示引导=========\n")
        del_all_graph(graph)
 
 del_all_graph(graph)
```



### 问句解析
包括命名实体识别和关系映射，首先构建实体的AC自动机，当用户输入时，快速匹配实体。如果匹配到多个实体，则根据语义混合相似度计算找到最相似的实体。如果未匹配到实体，则对问句分词，去除停用词后，将剩余实体与词典中的实体一一进行语义混合相似度的计算，返回最相似的匹配结果。



### 图谱问答
根据实体和关系，生成相应数据库查询语句，得到相应回答。

查询是neo4j图数据库的基础功能，运行Cypher图数据库查询语言，在库内按操作者的意愿进行检索，以点、线组成的平面图显示检索结果。


