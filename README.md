# Codex ChatGPT Bridge

[简体中文](README.zh-CN.md) | English

Use the official ChatGPT web app as the planning and review layer for Codex,
while Codex keeps full control of local execution.

> ChatGPT plans and reviews. Codex edits, runs commands, tests, and delivers.

## Why this repository

This is a compatibility-focused distribution of
[Codex with ChatGPT](https://github.com/XiaoDuoYa/codex-with-chatgpt), maintained
at [Lgun-code/codex-chatgpt-bridge](https://github.com/Lgun-code/codex-chatgpt-bridge).

It keeps the original read-only security model and adds practical Quick Tunnel
fixes verified on Windows networks using an ordinary HTTP proxy:

- Quick Tunnel ignores an existing `~/.cloudflared/config.yml`, preventing
  named-tunnel ingress rules from hijacking the temporary tunnel.
- Cloudflare transport uses HTTP/2 instead of relying on unstable QUIC paths.
- The public endpoint is checked before a pairing code is returned.
- Failed starts clean up temporary configuration and tunnel processes.
- No virtual network adapter is required; every computer creates its own
  independent Quick Tunnel.

## What it does

ChatGPT can inspect the connected workspace through eight read-only tools:

- workspace information and directory listing
- file reading and workspace search
- Git status and diff inspection
- test status and Codex execution summaries

ChatGPT produces plans and reviews. Codex remains responsible for modifying
files, running commands, executing tests, and making commits. The bridge does
not expose write, delete, shell, or commit tools to ChatGPT.

## What it does not do

- It does not bypass ChatGPT usage limits or paid-plan restrictions.
- It does not share accounts, cookies, tokens, or tunnel addresses between users.
- It does not turn ChatGPT web access into an unofficial API proxy.
- It does not upload an entire repository. ChatGPT requests only the permitted
  read-only workspace data it needs.

Each user signs in to their own ChatGPT account and creates a separate local
connection for their own workspace.

## Requirements

- Windows 10/11 or macOS
- Git
- Node.js 20 or newer
- `cloudflared`
- Codex desktop with browser control
- A ChatGPT account with access to custom connectors/developer mode

Install `cloudflared` manually when needed:

```powershell
# Windows
winget install Cloudflare.cloudflared
```

```bash
# macOS
brew install cloudflared
```

## One-paste automatic installation

Paste the following prompt into Codex. It asks Codex to perform the environment
check, installation, connection setup, and final file-read verification.

```text
Please install and configure Codex ChatGPT Bridge automatically:

1. Check for Git, Node.js 20+, Corepack, and cloudflared. Install missing
   requirements with Homebrew on macOS or winget on Windows.
2. Clone https://github.com/Lgun-code/codex-chatgpt-bridge to
   ~/codex-chatgpt-bridge, or run git pull if it already exists.
3. Run corepack pnpm install and corepack pnpm build in the repository.
4. Copy skill/SKILL.md to ~/.codex/skills/codex-with-chatgpt/SKILL.md and replace
   the checkout-path placeholder with the actual clone path.
5. Follow the SKILL.md first-time setup workflow, run c2c setup for my current
   workspace, create or update the ChatGPT connector, and enter the pairing code.
6. Use the built-in browser by default. Ask me only when login, CAPTCHA, or 2FA
   is required, and give me one action at a time.
7. Finish by running c2c doctor and verify that ChatGPT can read a harmless
   top-level file from the workspace. Show me a completion checklist.
```

## Manual installation

```bash
git clone https://github.com/Lgun-code/codex-chatgpt-bridge.git
cd codex-chatgpt-bridge
corepack pnpm install
corepack pnpm build
```

Install the Skill:

```bash
mkdir -p ~/.codex/skills/codex-with-chatgpt
cp skill/SKILL.md ~/.codex/skills/codex-with-chatgpt/SKILL.md
```

Edit the installed `SKILL.md` and replace `<replace with the actual checkout
path>` with the absolute path of this repository. Then tell Codex:

```text
Set up Codex with ChatGPT for this workspace.
```

After setup, start a task with:

```text
Use Codex with ChatGPT to implement this task: ...
```

## Connection workflow

1. `c2c setup -w <workspace>` starts the local bridge, creates a verified Quick
   Tunnel, and returns a one-time pairing code.
2. Codex creates or updates the `Codex with ChatGPT` connector in ChatGPT using
   OAuth authentication.
3. The pairing page binds the connector to one local workspace.
4. ChatGPT plans the task after inspecting the workspace through read-only tools.
5. Codex executes the plan and records the result.
6. ChatGPT independently reads the diff and test summary, then returns another
   plan or marks the task complete.

## Ordinary proxy and Quick Tunnel

Every computer creates its own temporary `trycloudflare.com` address. Users do
not need a Cloudflare account, a shared named tunnel, or a virtual network
adapter.

On networks that require an HTTP proxy, keep the ordinary system/Mihomo/Clash
proxy running. The bridge checks common local mixed ports on Windows and also
honors `HTTPS_PROXY` and `HTTP_PROXY` environment variables. It does not modify
VPN, proxy, or virtual-adapter settings.

Quick Tunnel addresses change after the bridge stops. Run this command first
when ChatGPT can no longer connect:

```bash
c2c doctor -w <workspace>
```

The Skill will update the existing connector rather than create duplicates.

## Security model

- The bridge binds only to loopback; public access goes through HTTPS.
- OAuth 2.1, PKCE S256, rotating refresh tokens, and one-time pairing codes
  protect the read-only endpoint.
- Tokens are bound to one workspace.
- `.env*`, private keys, SSH files, credentials, and `.c2cignore` matches are
  denied by default.
- Public knowledge of the tunnel URL grants no workspace access.
- Local administration requires a random token and rejects proxied requests.

Read the full [security model](docs/security.md) before using the project with
sensitive source code.

## Useful commands

```bash
c2c setup -w <workspace>       # start bridge, tunnel, and pairing
c2c doctor -w <workspace>      # diagnose and repair the connection
c2c pair -w <workspace>        # create a fresh one-time pairing code
c2c status -w <workspace>      # show current status
c2c logs -w <workspace>        # inspect local logs
c2c unpair -w <workspace>      # revoke connected tokens
c2c stop -w <workspace>        # stop the bridge and tunnel
```

## Development

```bash
corepack pnpm install
corepack pnpm build
corepack pnpm test
```

Documentation:
[architecture](docs/architecture.md) ·
[protocol](docs/protocol.md) ·
[security](docs/security.md) ·
[troubleshooting](docs/troubleshooting.md)

## Known limitations

- Quick Tunnel addresses are temporary and have no uptime guarantee.
- Connector availability depends on the user's ChatGPT account and product UI.
- Some Windows tests require symlink privileges or Developer Mode.
- This project cannot increase, reset, or bypass ChatGPT usage quotas.

## Attribution and license

Based on the original
[XiaoDuoYa/codex-with-chatgpt](https://github.com/XiaoDuoYa/codex-with-chatgpt)
project. Compatibility changes in this repository focus on Quick Tunnel,
ordinary-proxy networks, public endpoint readiness, and deployment guidance.

Released under the [MIT License](LICENSE). This is an unofficial community
project and is not affiliated with or endorsed by OpenAI or Cloudflare.
