# Teaching Agent

**翻到一页课件，问一句话，看老师在旁边把它画出来。**

[下载 Windows 版](https://github.com/personoj/Teaching-Agent/releases/latest/download/Teaching-Agent.exe)　·　[版本与校验文件](https://github.com/personoj/Teaching-Agent/releases/latest)　·　[交给安装助手](AGENTS.md)　·　[绘图备课指南](teaching_agent/DRAWING.md)

左边是可以翻页、选中和标注的课件，右边是可继续修改的白板。老师能看见当前课页和选中的内容。点中图里的一层，就能接着问「这里为什么要这样做」，或者直接让老师改这一层。

## 第一次打开

1. 在 **Windows 10 或 11 的 64 位 x64 电脑**上，下载上面的 **Teaching-Agent.exe**，放在以后方便找到的文件夹。只需这一个文件，内含运行环境、课件、图例和字体。
2. 双击打开。在弹出的窗口粘贴自己的 [DeepSeek API Key](https://platform.deepseek.com/api_keys)，点 **保存**。第一次启动会在本地展开资源，随后用默认浏览器打开课堂。建议使用新版 Edge 或 Chrome。
3. 在右侧输入问题，按 Enter。下次直接双击即可。想换密钥，在任务栏右下角展开隐藏图标，右键点击蓝色书本，选择 **配置 DeepSeek API Key…**。

也可以选「稍后设置」，先阅读课程、试用绘图备课。提问需要网络、有效的密钥和可用的 DeepSeek 额度。保存只检查输入格式，第一次提问时才请求模型。

> 想请电脑里的 Agent 帮忙安装？复制下面这段给它即可。**密钥留给自己填写。**
>
> 请从 https://github.com/personoj/Teaching-Agent 获取最新正式版，阅读对应版本的 AGENTS.md 和 install.yaml。优先安装单文件 Windows 版，校验 SHA-256，按文档在隔离环境验证首次启动、重启、课程、图例和课堂连接。可以操作浏览器时再检查翻页和 CNN 改图。修好发现的问题后重验，全部通过再告诉我双击哪个文件。不要索取密钥、替我调用模型或修改系统缩放。

## 三分钟试讲

| 想体验什么 | 可以这样做 |
| --- | --- |
| 从教材讲到板书 | 打开默认的《AI Agent 入门》，输入「帮我翻到讲上下文的那一页，圈出最关键的短语。请在右边画一张图，把能查到和已经读到区分开。」 |
| 让学生参与改图 | 输入「画一张经典 CNN 结构图，标出每层特征图的尺寸。」等图画好，点中第二个池化层，再问「把这一层换成平均池化，其他层和连线保持原样。」 |
| 不带课本讲数学 | 右键托盘图标，打开「自由课堂」。先问「画 y = 2x」，等它画完再问「在同一张图上加 y = x²，标出交点。」 |
| 提前备课 | 打开「绘图备课」，选择「CNN · 卷积神经网络」。点第一个池化层，把步幅改成 1，观察后面各层的尺寸变化，再点「试讲」。 |

讲解气泡会自动收起。点气泡上的图钉可以留下讲解，点「回看」可以找回本次课堂里的回答。托盘的「产品手记与演示词」也提供了一组可复制的示例。

### 内置内容

- **深入理解 AI Agent / AI Agent 入门** 共 116 页，含定义、解释、例子、练习与可交互示意图。课程参考李博杰《深入理解 AI Agent：设计原理与工程实践》第一章，分发包提供重新编排的课堂内容，不含教材原 PDF。
- **生活里的统计 / 平均数和中位数** 共 13 页。点左上角书名打开目录，再点目录顶部的书名即可切换课程。
- **12 组可编辑图例** 覆盖全连接网络、二维卷积、CNN 与 RNN 及各自的技术路线、注意力、两种 Transformer 图、训练与反向传播、强化学习和 Actor–Critic。备课时可以改参数、编辑节点、导出图例。详情见[绘图指南](teaching_agent/DRAWING.md)。

## 使用与数据

- 当前为 **DeepSeek 文字课堂**。模型负责理解问题、选择工具和组织讲解。网页把翻页、标注、板书与图形编辑的实际执行结果交回模型。相同提问的具体回答可能不同。
- EXE 仅在本机启动课堂服务。运行期间可以从托盘重新打开 [课程](http://127.0.0.1:4182/desktop.html?teacher=open)、[自由课堂](http://127.0.0.1:4182/desktop.html?page=classroom) 或 [绘图备课](http://127.0.0.1:4182/desktop.html?studio=drawing)。关闭浏览器标签页后，托盘服务仍在。右键选「退出并停止课堂服务」才会结束进程。
- 密钥由 Windows [当前用户数据保护机制](https://learn.microsoft.com/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata)加密保存在 `%LOCALAPPDATA%\Teaching Agent\deepseek.bin`。密钥用于本机服务向 DeepSeek 认证。请勿把它写进课件、聊天、仓库或安装脚本。要移除密钥，退出程序后删除这个文件。
- 提问时会将问题、相关历史、课堂内容和必要的板书状态发给 DeepSeek。请勿输入敏感的学生信息。对话与板书保存在运行中服务的内存里，退出前请自行保留需要的内容。课程备课修改保存在当前浏览器，换电脑前请先导出图例。
- 桌面入口按可用窗口等比排版，双板、标记和鼠标使用同一坐标系。建议最大化窗口并保持浏览器 100% 缩放。窄窗口会切换到自适应布局，无需修改 Windows 的系统缩放。

## 常见问题

| 现象 | 处理方式 |
| --- | --- |
| 下载的是 Source code 压缩包 | 直接下载 Releases 中的 **Teaching-Agent.exe**。源码压缩包供开发使用。 |
| Windows 提示发布者未知 | 本版本没有代码签名。请核对仓库所有者和发行页的校验值，遵守学校的应用安装要求。 |
| 看不到书本图标 | 打开任务栏右下角的隐藏图标列表。再次双击 EXE 可重新打开课堂。 |
| 密钥未通过验证或余额不足 | 在托盘重新粘贴完整的 DeepSeek API Key，检查账户额度与网络。无需重启课堂。 |
| 端口被占用 | 检查是否已有 Teaching Agent 在运行。保留不认识的进程，请安装助手检查 4182 端口。 |

## 从源码运行

源码版支持 Python 3.12 / 3.13、Node.js 22.12+ 或 24。可使用 [environment.yml](environment.yml) 创建独立 Conda 环境。已有合适的环境时直接从两条 npm 命令开始。

```powershell
conda env create -f environment.yml
conda activate teaching-agent
npm ci --ignore-scripts
npm ci --prefix frontend --ignore-scripts
npm run check
npm run build
python -m unittest discover -s teaching_agent/tests
python -m teaching_agent --no-browser
```

打开 [源码版课堂](http://127.0.0.1:4181/desktop.html?teacher=open)。源码版可读取托盘已保存的密钥，也可使用开发进程的 `DEEPSEEK_API_KEY` 环境变量。发布版 EXE 只使用托盘配置。

**构建 Windows 单文件版**。在 Windows x64 上使用上面的环境、uv 和 .NET Framework 4.8 的 C# 编译器。构建器会校验 [Python 官方嵌入式运行环境](https://www.python.org/downloads/release/python-31317/) 和 Python 包的哈希。生成文件在 `release/` 下。

```powershell
python launcher/package_windows.py
powershell.exe -NoProfile -STA -File .\launcher\verify-install.ps1
```

| 目录 | 作用 |
| --- | --- |
| `teaching_agent/`、`backend/` | 教学上下文、模型适配、工具循环、课程检索、数值计算与执行回执 |
| `teaching_agent/web/`、`frontend/src/` | 课程阅读、流式气泡、手写板书、图形编辑、绘图备课 |
| `handoff/`、`frontend/lessons/`、`teaching_agent/courses/` | 课程目录、分页面生成器与示例课件 |
| `teaching_agent/skills/drawing/` | 绘图指南、图例索引与可编辑结构 |
| `launcher/` | Windows 托盘、密钥设置、打包和安装验证 |

第三方字体、笔画与参考代码的许可文件见 [type](frontend/public/type)、[ink](frontend/public/ink) 和 [licenses](frontend/public/licenses)。独立运行包保留 Python 运行环境和随附依赖的许可文件。
