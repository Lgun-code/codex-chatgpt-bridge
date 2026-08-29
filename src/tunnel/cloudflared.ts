import { execFile, spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { promisify } from "node:util";
import type { Logger } from "../logger/index.js";
import { nullLogger } from "../logger/index.js";
import { findBinary } from "./detect.js";
import type { TunnelDoctorReport, TunnelProvider, TunnelStatus } from "./provider.js";

const QUICK_TUNNEL_URL_RE = /https:\/\/[a-z0-9][a-z0-9-]*\.trycloudflare\.com/i;
const execFileAsync = promisify(execFile);

/** Extract a Quick Tunnel public URL from a cloudflared log line. */
export function parseQuickTunnelUrl(line: string): string | null {
  const match = line.match(QUICK_TUNNEL_URL_RE);
  return match ? match[0] : null;
}

/**
 * Cloudflare Quick Tunnel provider.
 * Quick Tunnels need no account/login; the URL changes on every start,
 * which the bridge and the Skill handle by reconfiguring automatically.
 */
export class CloudflaredQuickTunnel implements TunnelProvider {
  readonly name = "cloudflare-quick";
  private child: ChildProcess | null = null;
  private url: string | null = null;
  private lastError: string | null = null;
  private configPath: string | null = null;

  constructor(
    private readonly logger: Logger = nullLogger,
    private readonly binaryOverride?: string
  ) {}

  private binary(): string | null {
    return this.binaryOverride ?? findBinary("cloudflared");
  }

  async start(localPort: number): Promise<string> {
    if (this.child && this.url) return this.url;
    const bin = this.binary();
    if (!bin) {
      throw new Error(
        "cloudflared is not installed. Install it (e.g. `brew install cloudflared`) and retry."
      );
    }
    return new Promise<string>((resolve, reject) => {
      // A user's default cloudflared config may contain named-tunnel ingress
      // rules. Quick Tunnel must be completely independent from that config.
      const configDir = fs.mkdtempSync(path.join(os.tmpdir(), "c2c-cloudflared-"));
      const configPath = path.join(configDir, "config.yml");
      fs.writeFileSync(configPath, "c2c: quick-tunnel\n", "utf8");
      this.configPath = configPath;
      const child = spawn(
        bin,
        [
          "tunnel",
          "--config",
          configPath,
          "--url",
          `http://127.0.0.1:${localPort}`,
          "--no-autoupdate",
          "--protocol",
          "http2",
        ],
        { stdio: ["ignore", "pipe", "pipe"] }
      );
      this.child = child;
      this.url = null;
      this.lastError = null;

      const timeout = setTimeout(() => {
        if (!this.url) {
          this.logger.error("Quick tunnel did not produce a URL within 45s");
          child.kill("SIGTERM");
          this.cleanupConfig();
          reject(new Error("Tunnel start timed out"));
        }
      }, 45_000);

      const waitForPublicHealth = async (url: string): Promise<void> => {
        const deadline = Date.now() + 20_000;
        let lastStatus = "no response";
        const proxies = [
          process.env.HTTPS_PROXY,
          process.env.HTTP_PROXY,
          ...(process.platform === "win32"
            ? ["http://127.0.0.1:7897", "http://127.0.0.1:7890", "http://127.0.0.1:7893"]
            : []),
        ].filter((value, index, all): value is string => Boolean(value) && all.indexOf(value) === index);
        while (Date.now() < deadline) {
          try {
            const response = await fetch(`${url}/health`, { signal: AbortSignal.timeout(3_000) });
            if (response.ok) return;
            lastStatus = `HTTP ${response.status}`;
          } catch (error) {
            lastStatus = error instanceof Error ? error.message : String(error);
          }
          for (const proxy of [undefined, ...proxies]) {
            try {
              const args = ["-fsS", "--max-time", "3"];
              if (proxy) args.push("--proxy", proxy);
              args.push(`${url}/health`);
              await execFileAsync(process.platform === "win32" ? "curl.exe" : "curl", args, {
                windowsHide: true,
              });
              return;
            } catch (error) {
              lastStatus = error instanceof Error ? error.message : String(error);
            }
          }
          await new Promise((wait) => setTimeout(wait, 500));
        }
        throw new Error(`Quick tunnel public endpoint is not reachable (${lastStatus})`);
      };

      const scan = (stream: NodeJS.ReadableStream): void => {
        const rl = readline.createInterface({ input: stream });
        rl.on("line", (line) => {
          const url = parseQuickTunnelUrl(line);
          if (url && !this.url) {
            this.url = url;
            this.logger.info(`Quick tunnel URL announced: ${url}; checking public access`);
            void waitForPublicHealth(url)
              .then(() => {
                clearTimeout(timeout);
                this.logger.info(`Quick tunnel established: ${url}`);
                resolve(url);
              })
              .catch((error: Error) => {
                clearTimeout(timeout);
                this.logger.error(error.message);
                child.kill("SIGTERM");
                this.child = null;
                this.url = null;
                this.cleanupConfig();
                reject(error);
              });
          }
          if (/error/i.test(line)) {
            this.lastError = line.slice(0, 400);
            this.logger.debug(`cloudflared: ${line.slice(0, 400)}`);
          }
        });
      };
      if (child.stdout) scan(child.stdout);
      if (child.stderr) scan(child.stderr);

      child.on("error", (error) => {
        clearTimeout(timeout);
        this.child = null;
        this.cleanupConfig();
        reject(error);
      });
      child.on("exit", (code) => {
        clearTimeout(timeout);
        const wasStarting = this.url === null;
        this.logger.warn(`cloudflared exited with code ${code}`);
        this.child = null;
        this.url = null;
        this.cleanupConfig();
        if (wasStarting) {
          reject(new Error(`cloudflared exited (code ${code}) before establishing a tunnel${this.lastError ? `: ${this.lastError}` : ""}`));
        }
      });
    });
  }

  async stop(): Promise<void> {
    if (this.child) {
      this.child.kill("SIGTERM");
      this.child = null;
    }
    this.url = null;
    this.cleanupConfig();
  }

  private cleanupConfig(): void {
    if (!this.configPath) return;
    try {
      fs.rmSync(path.dirname(this.configPath), { recursive: true, force: true });
    } catch {
      // Cleanup is best effort; the next start uses a fresh directory.
    }
    this.configPath = null;
  }

  async restart(localPort: number): Promise<string> {
    await this.stop();
    return this.start(localPort);
  }

  status(): TunnelStatus {
    return {
      running: this.child !== null && this.url !== null,
      url: this.url,
      provider: this.name,
      detail: this.lastError ?? undefined,
    };
  }

  getPublicUrl(): string | null {
    return this.url;
  }

  async doctor(): Promise<TunnelDoctorReport> {
    const bin = this.binary();
    const problems: string[] = [];
    if (!bin) problems.push("cloudflared binary not found");
    if (bin && !this.child) problems.push("tunnel process not running");
    if (this.child && !this.url) problems.push("tunnel running but no public URL yet");
    return {
      provider: this.name,
      binaryFound: bin !== null,
      binaryPath: bin,
      running: this.child !== null,
      url: this.url,
      problems,
    };
  }
}
