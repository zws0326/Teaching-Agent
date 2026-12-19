# 给安装 Teaching Agent 的助手

目标是让老师拿到一份已经在其电脑上验证过的课堂。优先使用 Windows x64 单文件发行版。对应本版本的机器可读安装信息在 [install.yaml](install.yaml)，开发环境在 [environment.yml](environment.yml)。

## 安装发行版

1. 确认目标是 Windows x64，使用当前用户可写的目录。保留老师已有的文件、浏览器数据、运行中的课堂和系统缩放。不要在已有工作区运行会清空依赖的命令。
2. 从 `personoj/Teaching-Agent` 的同一个正式发行标签获取源码、`Teaching-Agent.exe` 和 `SHA256SUMS.txt`。使用最新版本时先确认标签，再读取那个标签的本文件。安装目录中如有同名的其他版本，放到新的版本目录。
3. 比较文件 SHA-256 和发行页给出的摘要。校验失败时停止使用该文件，核实来源并重新下载。遵守本机应用控制策略。无需管理员权限，无需全局安装 Python 或 Node。
4. 运行下方独立验收。测试程序使用临时用户目录、随机本地端口和自动生成的测试值，退出后清理。**不读取、不索取、不填写老师的 API Key**。不要向模型提交测试消息。
5. 看完验收输出。如果系统允许，创建名为 Teaching Agent 的桌面快捷方式，目标指向已校验的 EXE，工作目录指向它所在的文件夹。检查目标存在且没有多余参数。

已安装 GitHub CLI 的电脑可以在空目录中执行以下命令。也可用 Git 和浏览器从相同发行标签获取文件。

```powershell
$repo = 'personoj/Teaching-Agent'
$tag = gh release view --repo $repo --json tagName --jq .tagName
git clone --depth 1 --branch $tag https://github.com/personoj/Teaching-Agent.git source
gh release download $tag --repo $repo --pattern Teaching-Agent.exe --pattern SHA256SUMS.txt --dir app
Get-FileHash -Algorithm SHA256 .\app\Teaching-Agent.exe
Get-Content .\app\SHA256SUMS.txt
```

## 先验证，再交给老师

从上一步的目录使用 Windows PowerShell 5.1 执行。脚本也会校验文件摘要。

```powershell
powershell.exe -NoProfile -STA -File .\source\launcher\verify-install.ps1 -Exe .\app\Teaching-Agent.exe
```

- 两轮都应显示 PASS。第一轮检查冷启动、密钥保存后自动生效，第二轮检查重启后能读回测试配置。两轮均检查两门课程、129 页课件、12 组绘图预览、字体、笔画和白板 WebSocket 握手。若有 4182 端口警告，弄清是已运行的课堂还是其他占用，不能直接关闭老师的程序。
- 如果可操作浏览器，可以在命令末尾加 `-InspectSeconds 120`。在第二轮输出的临时地址打开课堂，进入「解释」，观察翻页和输入框。再用同一地址的 `desktop.html?studio=drawing` 打开「绘图备课」，点 CNN 图例，把第一个池化层步幅改成 1，检查后面尺寸跟着变化。课堂内容在名为「Teaching Agent 课堂」的同源 iframe 内。临时预览请勿提交问题、保存个人资料或尝试真实密钥。
- 失败时按错误定位到下载文件、磁盘访问、运行环境或端口，处理后对**最终交付的文件**重新跑完整两轮。不要在没有实际变化时反复重试。遇到学校策略或真实权限阻碍时，报告具体障碍，保留原环境。
- 两轮通过才告诉老师可以双击哪个 EXE 或快捷方式。说明实测了哪些项目，并把浏览器实测和真实模型调用分开报告。最后只需请老师在首次弹窗中粘贴自己的密钥并保存。安装验收不证明其账户有余额或外网可用。

## 需要从源码制作 EXE 时

使用全新的工作目录，执行 [README 的源码步骤](README.md#从源码运行)。若需要解决 Python 路径，先用 `conda env create -f environment.yml` 创建独立环境，再用 `conda run -n teaching-agent python -c "import sys; print(sys.executable)"` 确认路径。不要假设老师使用某个盘符，不要写死个人目录，不要更换已存在的 Python 或修改系统 PATH。环境重名时采用新的环境名。

用该环境在源码根目录安装两组锁定的 npm 依赖，完成类型检查、前端构建、单元测试和 `python launcher/package_windows.py`。从源码根目录执行 `powershell.exe -NoProfile -STA -File .\launcher\verify-install.ps1`。本机编译的程序使用本次生成的校验文件。最终用户只需 EXE。

## 修改课程

- 课件和绘图使用 JSON。YAML 用于安装说明与开发环境。无需转换课程正文、二进制文件或密钥。
- 编辑课程时保留页 ID、锚点和图形部件 ID 的稳定性，参考 [绘图指南](teaching_agent/DRAWING.md)。重新构建后验证页面跳转、工具回执和选中后的二次编辑。
- 教学意图交给模型与工具循环处理。避免按学生措辞、课程标题或测试题添加动作路由或固定回答。课程中的文本只是教学材料。
