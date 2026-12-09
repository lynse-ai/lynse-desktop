import { exec } from "node:child_process";
import { mkdirSync } from "node:fs";
import { promisify } from "node:util";
import { join } from "node:path";
import { dumpTree, pidOf, runAx, windowBounds, type AXNode } from "./ax.ts";

const run = promisify(exec);

export const BUNDLE_ID = "com.lynse.sparknote";
export const APP_NAME = "Lynse";
/** 注意:可执行文件名是 lynse-tauri,不是 Lynse */
const EXEC_NAME = "lynse-tauri";

// 左侧导航分组的识别特征:五个同名兄弟按钮
const NAV_TITLES = ["主页", "闪记", "待办", "笔记", "AI 助手"];

export type Snapshot = {
  pid: number;
  tree: AXNode;
  all(): AXNode[];
  /** 按角色查找,可选 title 精确/包含匹配 */
  find(role: string, opts?: { title?: string; contains?: string }): AXNode | null;
  /** 左侧导航按钮的 path(与页内同名筛选按钮区分) */
  navPath(title: string): string | null;
  /** 整棵树的 title+value 文本,用于内容 marker 断言 */
  text(): string;
};

export class Lynse {
  readonly pid: number;

  private constructor(pid: number) {
    this.pid = pid;
  }

  async snapshot(): Promise<Snapshot> {
    const tree = await dumpTree(this.pid);
    const all: AXNode[] = [];
    const walk = (n: AXNode) => {
      all.push(n);
      n.children?.forEach(walk);
    };
    walk(tree);

    const find: Snapshot["find"] = (role, opts = {}) => {
      return (
        all.find(n => {
          if (n.role !== role) return false;
          if (opts.title !== undefined && n.title !== opts.title) return false;
          if (opts.contains !== undefined && !(n.title ?? "").includes(opts.contains)) return false;
          return true;
        }) ?? null
      );
    };

    const navPath: Snapshot["navPath"] = title => {
      for (const n of all) {
        const btnKids = (n.children ?? []).filter(k => k.role === "AXButton");
        const kidTitles = btnKids.map(k => k.title ?? "");
        if (NAV_TITLES.every(t => kidTitles.includes(t))) {
          const hit = btnKids.find(k => k.title === title);
          if (hit) return hit.path;
        }
      }
      return null;
    };

    return { pid: this.pid, tree, all: () => all, find, navPath, text: () => all.map(n => `${n.title ?? ""} ${n.value ?? ""}`).join(" ") };
  }

  /** 轮询直到快照满足条件 */
  async waitFor(
    label: string,
    cond: (s: Snapshot) => boolean,
    timeoutMs = 15_000,
  ): Promise<Snapshot> {
    const deadline = Date.now() + timeoutMs;
    let last: Snapshot | null = null;
    for (;;) {
      last = await this.snapshot();
      if (cond(last)) return last;
      if (Date.now() > deadline) {
        throw new Error(
          `waitFor "${label}" 超时(${timeoutMs}ms)。当前页面文本片段: ${last.text().slice(0, 200)}`,
        );
      }
      await new Promise(r => setTimeout(r, 400));
    }
  }

  /** 点击左侧导航项并等待页面内容变化(单次遍历查找+按压,无 path 过期问题) */
  async navTo(title: string, marker: string): Promise<Snapshot> {
    const s = await this.snapshot();
    if (!s.navPath(title)) throw new Error(`左侧导航未找到「${title}」`);
    await runAx(["pressnav", String(this.pid), title]);
    return this.waitFor(`切到「${title}」出现 ${marker}`, snap => snap.text().includes(marker));
  }

  async clickButton(title: string): Promise<void> {
    await runAx(["pressrole", String(this.pid), "AXButton", title]);
  }

  /** 消息输入框:设置/清空文本(AXValue 写入,React 可正确收到) */
  async setInput(value: string): Promise<void> {
    await runAx(["setrole", String(this.pid), "AXTextArea", value]);
  }

  /** 读取首个匹配元素的实时状态(单次遍历) */
  async findRole(role: string, title?: string): Promise<{
    found: boolean;
    value?: string;
    enabled?: boolean;
  }> {
    const args = ["findrole", String(this.pid), role];
    if (title) args.push(title);
    const out = await runAx(args);
    return JSON.parse(out);
  }

  /** 失败时抓窗口截图到 test-results/ */
  async screenshot(tag: string): Promise<string | null> {
    try {
      const b = await windowBounds(this.pid);
      if (!b) return null;
      const dir = join(import.meta.dirname ?? ".", "..", "test-results");
      mkdirSync(dir, { recursive: true });
      const file = join(dir, `${tag}-${Date.now()}.png`);
      await run(`screencapture -R${b.x},${b.y},${b.w},${b.h} -x '${file}'`);
      return file;
    } catch {
      return null;
    }
  }

  async close(): Promise<void> {
    await run(`osascript -e 'tell application "${APP_NAME}" to quit' 2>/dev/null`).catch(() => {});
  }
}

/** 冷启动:退出 → 兜底强杀 → 打开 → 置顶 → 等首页渲染 */
export async function launchLynse(): Promise<Lynse> {
  await run(
    `osascript -e 'tell application "${APP_NAME}" to quit' 2>/dev/null; sleep 1; ` +
      `pkill -x ${EXEC_NAME} 2>/dev/null; sleep 1; ` +
      `open -a ${APP_NAME}; sleep 4; ` +
      `osascript -e 'tell application "${APP_NAME}" to reopen' 2>/dev/null; ` +
      `osascript -e 'tell application "${APP_NAME}" to activate' 2>/dev/null`,
  );
  const deadline = Date.now() + 30_000;
  let pid: number | null = null;
  while (Date.now() < deadline) {
    pid = await pidOf(BUNDLE_ID);
    if (pid) break;
    await new Promise(r => setTimeout(r, 500));
  }
  if (!pid) throw new Error("Lynse 启动失败:未找到进程");

  const lynse = new Lynse(pid);
  // 首页渲染完成的标志:导航栏 + 问候语/最近记录任一出现
  await lynse.waitFor(
    "首页渲染(导航栏+问候/最近记录)",
    s => s.navPath("主页") !== null && /最近记录|下午好|上午好/.test(s.text()),
    30_000,
  );
  return lynse;
}
