import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const AX_BIN = join(__dirname, "..", "bin", "ax");

/** bin/ax 输出的 AX 树节点(path 为子索引链,如 "0.3.12") */
export type AXNode = {
  path: string;
  role: string;
  title?: string | null;
  value?: string | null;
  focused?: boolean;
  enabled?: boolean;
  actions?: string[];
  children?: AXNode[] | null;
};

export function runAx(args: string[], timeoutMs = 20_000): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(AX_BIN, args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    const t = setTimeout(() => {
      p.kill("SIGKILL");
      reject(new Error(`ax ${args.join(" ")} 超时(${timeoutMs}ms)`));
    }, timeoutMs);
    p.stdout.on("data", d => (out += d));
    p.stderr.on("data", d => (err += d));
    p.on("close", code => {
      clearTimeout(t);
      if (code === 0) resolve(out);
      else reject(new Error(`ax ${args.join(" ")} 失败(exit ${code}): ${err.trim()}`));
    });
  });
}

/** 按 bundle id 找应用 pid,未运行返回 null */
export async function pidOf(bundleId: string): Promise<number | null> {
  const out = await runAx(["app", bundleId]);
  const pid = Number(out.trim());
  return Number.isFinite(pid) && pid > 0 ? pid : null;
}

export async function dumpTree(pid: number, maxDepth = 25): Promise<AXNode> {
  const out = await runAx(["tree", String(pid), String(maxDepth)], 40_000);
  return (JSON.parse(out) as { tree: AXNode }).tree;
}

export async function press(pid: number, path: string, expectRole?: string): Promise<void> {
  const args = ["press", String(pid), path];
  if (expectRole) args.push(expectRole);
  await runAx(args);
}

export async function setValue(pid: number, path: string, value: string): Promise<void> {
  await runAx(["set", String(pid), path, value]);
}

export async function windowBounds(
  pid: number,
): Promise<{ x: number; y: number; w: number; h: number } | null> {
  const out = await runAx(["windows", String(pid)]);
  const arr = JSON.parse(out) as Array<{ x: number; y: number; w: number; h: number }>;
  return arr[0] ?? null;
}
