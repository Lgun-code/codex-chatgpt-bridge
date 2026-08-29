# Codex ChatGPT Bridge

**简体中文** | [English](README.md)

让 ChatGPT 网页版负责规划和审查，让 Codex 继续负责本地执行。

> ChatGPT 规划与复核，Codex 修改文件、运行命令、执行测试并交付结果。

## 这个仓库是什么

这是 [Codex with ChatGPT](https://github.com/XiaoDuoYa/codex-with-chatgpt)
的兼容增强发行版，发布地址为
[Lgun-code/codex-chatgpt-bridge](https://github.com/Lgun-code/codex-chatgpt-bridge)。

本仓库保留原项目的只读安全设计，并加入经过 Windows 普通代理网络验证的
Quick Tunnel 修复：

- Quick Tunnel 使用独立配置，不会被电脑已有的
  `~/.cloudflared/config.yml` 和固定 Tunnel 规则覆盖。
- 固定使用 HTTP/2，避免部分网络环境下 QUIC 不稳定。
- 生成配对码前先检查公网地址是否真正可访问。
- 启动失败时自动清理临时配置和残留进程。
- 每台电脑建立自己的独立连接，不要求虚拟网卡或共享固定 Tunnel。

## 它能做什么

ChatGPT 可以通过八个只读工具检查当前工作区，包括：

- 获取工作区信息和目录列表
- 读取文件和搜索代码
- 查看 Git 状态和差异
- 查看测试状态和 Codex 执行摘要

ChatGPT 根据实际项目制定计划，并在 Codex 执行后独立检查结果。Codex 始终负责
修改文件、运行命令、测试和提交。服务端没有向 ChatGPT 暴露写入、删除、Shell
或提交工具。

## 它不能做什么

- 不能绕过 ChatGPT 使用额度或付费套餐限制。
- 不会在用户之间共享账号、Cookie、令牌或连接地址。
- 不会把 ChatGPT 网页版变成非官方 API 中转。
- 不会一次性上传整个仓库，只按需读取允许访问的工作区内容。

每个部署者必须使用自己的 ChatGPT 账号，并为自己的电脑和工作区建立独立连接。

## 环境要求

- Windows 10/11 或 macOS
- Git
- Node.js 20 或更高版本
- `cloudflared`
- 支持浏览器控制的 Codex 桌面端
- 能使用开发人员模式和自定义连接器的 ChatGPT 账号

缺少 `cloudflared` 时可手动安装：

```powershell
# Windows
winget install Cloudflare.cloudflared
```

```bash
# macOS
brew install cloudflared
```

## 一段话自动安装

把下面整段内容发送给 Codex。它会完成环境检查、安装、连接配置和文件读取验证。

```text
请帮我完整安装并配置 Codex ChatGPT Bridge，全程自动执行：

1. 检查 Git、Node.js 20+、Corepack 和 cloudflared。缺少时，macOS 使用
   Homebrew，Windows 使用 winget 自动安装。
2. 把 https://github.com/Lgun-code/codex-chatgpt-bridge 克隆到
   ~/codex-chatgpt-bridge；目录已存在就执行 git pull 更新。
3. 在仓库中运行 corepack pnpm install 和 corepack pnpm build。
4. 把 skill/SKILL.md 复制到
   ~/.codex/skills/codex-with-chatgpt/SKILL.md，并将其中的仓库路径占位符
   替换成实际克隆路径。
5. 按 SKILL.md 的首次配置流程，为我当前的工作区运行 c2c setup，创建或更新
   ChatGPT 中的 Codex with ChatGPT 连接器，并输入一次性配对码。
6. 默认使用内置浏览器。只有需要登录、验证码或两步验证时才叫我，而且一次只
   告诉我一个动作。
7. 最后运行 c2c doctor，并让 ChatGPT 读取工作区中一个无敏感内容的顶层文件，
   确认文件读取成功后给我完成清单。遇到问题先自动修复。
```

## 手动安装

```bash
git clone https://github.com/Lgun-code/codex-chatgpt-bridge.git
cd codex-chatgpt-bridge
corepack pnpm install
corepack pnpm build
```

安装 Skill：

```bash
mkdir -p ~/.codex/skills/codex-with-chatgpt
cp skill/SKILL.md ~/.codex/skills/codex-with-chatgpt/SKILL.md
```

打开安装后的 `SKILL.md`，把 `<replace with the actual checkout path>` 替换成
当前仓库的绝对路径，然后告诉 Codex：

```text
使用 Codex with ChatGPT 为当前工作区完成首次配置。
```

以后执行任务时使用：

```text
使用 Codex with ChatGPT 帮我完成这个任务：……
```

## 工作流程

1. `c2c setup -w <工作区>` 启动本地服务，建立经过验证的 Quick Tunnel，并
   生成一次性配对码。
2. Codex 在 ChatGPT 中创建或更新 `Codex with ChatGPT` 连接器，认证方式为 OAuth。
3. 配对页面把连接器绑定到一个本地工作区。
4. ChatGPT 通过只读工具检查项目并输出计划。
5. Codex 执行计划并记录结果。
6. ChatGPT 独立检查代码差异和测试摘要，决定继续修改或标记完成。

## 普通代理与 Quick Tunnel

每台电脑会生成自己的临时 `trycloudflare.com` 地址。部署者不需要 Cloudflare
账号，不需要共享固定 Tunnel，也不需要开启虚拟网卡。

如果当前网络必须使用代理访问 ChatGPT，请保持系统、Mihomo 或 Clash 的普通
HTTP 代理运行。程序会读取 `HTTPS_PROXY` 和 `HTTP_PROXY`，并在 Windows 上检查
常见的本地 mixed-port。程序不会修改 VPN、代理或虚拟网卡设置。

Quick Tunnel 地址在服务停止后会失效。ChatGPT 无法连接时先运行：

```bash
c2c doctor -w <工作区>
```

Skill 会更新已有连接器，不会反复创建重复连接器。

## 安全设计

- 本地服务只监听回环地址，公网入口通过 HTTPS 提供。
- 使用 OAuth 2.1、PKCE S256、轮换刷新令牌和一次性配对码。
- 每个令牌只允许访问一个工作区。
- `.env*`、私钥、SSH 文件、凭据和 `.c2cignore` 命中的内容默认禁止读取。
- 只知道公网地址不能获得工作区访问权限。
- 本地管理接口需要随机令牌，并拒绝经过代理转发的请求。

涉及敏感代码前，请先阅读完整的[安全说明](docs/security.md)。

## 常用命令

```bash
c2c setup -w <工作区>       # 启动服务、连接和配对
c2c doctor -w <工作区>      # 检查并修复连接
c2c pair -w <工作区>        # 生成新的一次性配对码
c2c status -w <工作区>      # 查看当前状态
c2c logs -w <工作区>        # 查看本地日志
c2c unpair -w <工作区>      # 撤销已连接令牌
c2c stop -w <工作区>        # 停止本地服务和连接
```

## 开发与测试

```bash
corepack pnpm install
corepack pnpm build
corepack pnpm test
```

详细文档：
[架构](docs/architecture.md) ·
[协议](docs/protocol.md) ·
[安全](docs/security.md) ·
[故障排查](docs/troubleshooting.md)

## 已知限制

- Quick Tunnel 是临时地址，Cloudflare 不承诺可用性。
- 连接器是否可用取决于用户的 ChatGPT 账号和产品界面。
- Windows 上部分符号链接测试需要开发者模式或相应权限。
- 本项目不能增加、重置或绕过 ChatGPT 使用额度。

## 来源、声明与许可

本仓库基于原项目
[XiaoDuoYa/codex-with-chatgpt](https://github.com/XiaoDuoYa/codex-with-chatgpt)。
本发行版的兼容修改主要集中在 Quick Tunnel、普通代理网络、公网可用性检查和
部署说明。

项目采用 [MIT License](LICENSE)。这是非官方社区项目，与 OpenAI、Cloudflare
无关联，也未获得其背书。
