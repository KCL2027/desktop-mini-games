# 桌面图标钓鱼 · Desktop Icon Fishing

你能从水里认出自己的桌面吗？文件夹、回收站和应用图标会跟着鱼群游过湖面。看准水圈抛一竿，钓上来的图标鱼会记进自己的鱼谱。

**Windows 10 / 11 x64**　·　单文件 EXE　·　离线游玩　·　全屏与桌面小窗

## 下载

**[下载桌面图标钓鱼 v0.6.0 · Windows x64](https://github.com/KCL2027/desktop-mini-games/releases/download/desktop-icon-fishing-v0.6.0/DesktopIconFishing-v0.6.0-win-x64.zip)**　·　[查看发布页](https://github.com/KCL2027/desktop-mini-games/releases/tag/desktop-icon-fishing-v0.6.0)

把 ZIP 解压到任意文件夹，双击唯一的 **`DesktopIconFishing.exe`**。首次启动直接进入芦湾，无需登录。若系统提示缺少 WebView2，请安装微软的 [Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/#download)。

![芦湾实机画面，右岸钓手和湖里的图标鱼](docs/lake.png)

## 玩法

**第一竿**　水圈会自己移动。等它靠近想钓的鱼头，点一下湖面或按空格。点在哪里都一样，时机越准，越容易钓上来。抛竿后，钓手会自己放线、收线、抄鱼。

**桌面挂机**　按 **A** 开启挂机，游戏会缩成置顶小窗。按住顶部白色短条拖动，找个不挡工作的角落。按 **W** 恢复全屏，挂机继续。再按 **A** 切回手动。设置里可以查看本次挂机的时长、鱼获和收入。

![挂机小窗，顶部白色短条可拖动](docs/mini.png)

**第一笔金币**　攒到 150 金币，可以到湖畔小店换一根白蜡竿。一条平时值 30 金币的珍稀鱼，换竿后能卖 45 金币。也可以先攒 600 金币修整荷汀，那里开始有鱼王出没。

| 鱼竿 | 金币 | 基础成功率 | 鱼价倍率 |
| --- | ---: | ---: | ---: |
| 青竹 | 初始 | 55% | ×1 |
| 白蜡 | 150 | 63% | ×1.5 |
| 乌木 | 800 | 72% | ×2 |
| 赤漆 | 3,200 | 81% | ×3 |
| 归潮 | 9,600 | 90% | ×5 |

挂机按鱼竿的基础成功率结算。手动抛竿时，水圈与鱼头的距离还会影响成功率。衣柜里的帽子、外套和钓箱可以先试穿，两位钓手各自记住上一次搭配。

| 湖畔小店 | 湖畔鱼谱 |
| --- | --- |
| ![选择钓手和试穿衣装](docs/shop.png) | ![文件夹鱼的长度和初遇鱼塘](docs/journal.png) |

### 快捷键

| 按键 | 操作 |
| --- | --- |
| 空格 | 手动抛竿 |
| A | 手动 / 挂机 |
| W 或 F | 全屏 / 置顶小窗 |
| B / E / G | 湖畔小店 / 鱼塘修整 / 鱼谱 |
| O | 图标、音效、挂机统计和存档 |
| T / H | 动作回放 / 隐藏界面，右键可恢复 |
| Alt + F4 | 退出游戏，也可以点右上角的 × |

## 桌面与存档

- 游戏通过 Windows Shell 获取最多 40 个桌面项目的图标，按图案去重。它不会移动或删除桌面文件，也不会把文件名、路径或图标上传到服务器。上面的截图使用系统示例图标。
- 游戏全屏且位于前台时暂时隐藏原本可见的桌面图标。切到其他应用、进入小窗或退出时恢复显示。异常退出时，独立的恢复进程会尝试还原。若仍未显示，可右键桌面，检查「查看 → 显示桌面图标」。
- 想保留桌面原样，可在程序所在文件夹运行 `.\DesktopIconFishing.exe --sample`，只使用示例图标。也可按 **O** 手动导入 PNG、ICO、JPG 或 WebP。
- 进度自动保存在本机的 `%LOCALAPPDATA%\DesktopIconFishing`。换电脑前按 **O → 导出存档**，再在新电脑导入 JSON。旧版导出的进度也可以导入。备份不含图标图片，手动添加的图案需要重新选择。

## 构建与测试

在 Windows x64 上安装 .NET Framework 4.8 和 WebView2 运行时。从本游戏目录打开 PowerShell，运行以下命令。

```powershell
.\windows\build.ps1 -Package
.\tests\verify.ps1
```

构建脚本优先使用本机缓存或 Visual Studio 中的 [WebView2 SDK 1.0.3967.48](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3967.48)。缺少时会从 NuGet 获取，也可以用 `-SdkPath` 指向已解压的 SDK。成品在 `dist\`。

测试会解压游戏包，用独立存档和示例图标启动 EXE，检查抛竿、入账、存档重载、窗口切换、小店和鱼谱。实机截图保存在 `dist\check-*\report\`。

Windows 窗口与桌面操作位于 [windows](windows/)，游戏逻辑和素材位于 [game](game/)。程序通过嵌入式 WebView2 渲染，从 EXE 读取素材，无需启动浏览器或本地服务器。

[返回桌面小游戏合集](../README.md)
