# Rasa X
+  layers on top of Rasa Open Source and helps you build a better assistant 
+  is a free, closed source tool available to all developers 
+  can be deployed anywhere, so your training data stays secure and proprietary 



Rasa X可以以本地模式安装，也可以使用Kubernetes / Openshift或Docker Compose安装在服务器上。请考虑以下哪种描述最能描述您的情况，并相应地选择一种安装方法。



## 本地模式


如果以下任何一种描述您的用例，则最好的方法是：



+ 您正在开发自己的Rasa助手，并希望在用户界面中与其聊天并与他人共享
+ 您是第一次浏览Rasa X，只想了解它在本地的工作方式



在以下情况下，您将需要使用其他安装选项之一：



+ 您已经准备好部署助手并将其提供给最终用户



[本地模式安装指南](https://rasa.com/docs/rasa-x/installation-and-setup/install/local-mode)



## 服务器快速安装


这是在服务器或群集上安装Rasa X的最简单，最快的方法。如果您不确定选择哪种方法，请尝试这种方法。



如果以下任何一种描述您的用例，则最好的方法是：



+ 您正在安装要在生产中使用的Rasa X，并且不需要太多自定义
+ 您是第一次浏览Rasa X，并想了解它在服务器上的工作方式



在以下情况下，您将需要使用其他服务器安装选项之一：



+ 您的系统不符合[要求](https://rasa.com/docs/rasa-x/installation-and-setup/install/quick-install-script#requirements)
+ 除了[此方法可用的](https://rasa.com/docs/rasa-x/installation-and-setup/customize#server-quick-install)定制之外，您还需要其他定制
+ 您期望机器人有大量流量（数百个并发用户），并且需要扩展
+ 您正在安装Rasa Enterprise



[服务器快速安装指南](https://rasa.com/docs/rasa-x/installation-and-setup/install/quick-install-script)



## Docker撰写


如果满足以下条件，则使用Docker Compose在服务器上安装Rasa X是一个不错的选择：



+ 您不能或不想使用Kubernetes / Openshift
+ 您需要比快速安装脚本提供的更多自定义设置
+ 您不会期望大量的用户流量（即数百个并发用户）



安装脚本可用于满足[硬件和操作系统要求的](https://rasa.com/docs/rasa-x/installation-and-setup/install/docker-compose#requirements)服务器 。对于其他操作系统，您可以通过Docker Compose手动安装RasaX。



[Docker Compose安装指南](https://rasa.com/docs/rasa-x/installation-and-setup/install/docker-compose)



## 注意❤❤❤


启动 `rasa x` 的过程中，windows下可能会遇到如下问题



```plain
rasa.shared.exceptions.FileIOException: Failed to read file 'C:\Users\NINGSH~1\AppData\Local\Temp\tmpmqoghnak', could not read the file using utf-8 to decode it. Please make sure the file is stored with this encoding.
```



解决：win10下需保证所有 XXX.yml 等配置文件不包含中文，或者是修改rasa\shared\utils\io.py代码：



```plain
def read_file(filename: Union[Text, Path], encoding: Text = DEFAULT_ENCODING) -> Any:
    """Read text from a file."""

    import codecs
    try:
        with codecs.open(filename, 'r', encoding=encoding) as f:
            return f.read()
    except FileNotFoundError:
        raise FileNotFoundException(
            f"Failed to read file, " f"'{os.path.abspath(filename)}' does not exist."
        )
    except UnicodeDecodeError:
        try:
            with codecs.open(filename, 'r', encoding='gb2312') as f:
                return f.read()
        except Exception:
            raise FileIOException(
                f"Failed to read file '{os.path.abspath(filename)}', "
                f"could not read the file using {encoding} to decode "
                f"it. Please make sure the file is stored with this "
                f"encoding."
            )
```



# 遇到的坑


1. 训练数据JSON格式实体entity为中文，报错`UnicodeEncodeError: 'ascii' codec can't encode characters`，entity命名应使用英文
2. 根目录不要有文件`test.py`，启动API服务时会运行该文件，可能会报错
3. 项目名不要带中文，启动Rasa X时可能报错
4. YAML文件涉及字符串最好用`"`包围起来，特别为了调用Rasa API时。如`- payload: "/inform{\"gender\": \"男\"}"`
5. 一个Form激活时输入了无关数据报错`Failed to extract slot xxx with action xxx_form`，可在Stories中添加`action_deactivate_form`停止




