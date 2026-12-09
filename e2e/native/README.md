# lynse-ax-tests — Lynse macOS 原生 AX 确定性 UI 测试

基于 macOS **Accessibility(API)** 的确定性 UI 自动化测试,驱动真实的 `/Applications/Lynse.app`:

- 精确断言:直接读控件语义状态(如"发送按钮 disabled"、输入框 value),不靠视觉模型猜
- 零依赖、零 AI 成本、跑得快(整套 ~25s)
- 不碰 System Events / Apple Events,只走原生 AXUIElement C API

```
tools/ax.swift   Swift 编写的 AX 桥接 CLI(编译到 bin/ax)
src/ax.ts        bin/ax 的 Node 包装
src/lynse.ts     应用生命周期(冷启动/等待渲染)+ 元素查找 + 操作
tests/           用例(node:test,顺序执行,每个用例独立冷启动)
```

## 运行要求

- macOS + Node ≥ 22.18(直接跑 .ts,无需编译)
- Xcode CLT(首次编译桥接工具用,`swiftc` 已随 CLT 提供)
- **辅助功能权限**:系统设置 → 隐私与安全性 → 辅助功能,给**运行测试的终端/IDE**授权
  (屏幕录制权限仅失败截图需要)

## 用法

```bash
npm run build   # 首次/修改 ax.swift 后编译桥接
npm test        # 跑全部用例(会冷启动 Lynse,期间不要操作电脑)
```

## 现有用例

| 文件 | 覆盖 |
| --- | --- |
| `01-launch` | 冷启动、导航栏存在、首页「最近记录」渲染、录音入口 |
| `02-assistant-input` | AI 助手输入框写入/清空,「发送」按钮启用/禁用联动 |
| `03-navigation` | 闪记/笔记/主页/AI 助手 页面切换与内容渲染 |

## 写新用例

常用操作都在 `src/lynse.ts` 的 `Lynse` 类上:

```ts
const lynse = await launchLynse();                    // 冷启动 + 等首页渲染
const s = await lynse.navTo("笔记", "全部文件");        // 点导航,等 marker 出现
await lynse.setInput("文字");                          // 写输入框(AXValue)
await lynse.clickButton("发送");                       // 按标题点按钮
const st = await lynse.findRole("AXButton", "发送");   // 读实时状态 {value, enabled}
const snap = await lynse.snapshot();                   // 全树快照(找元素/断言文本)
```

注意:

- 页面上可能有与导航同名的按钮(如主页的「待办」筛选),**导航切换必须用 `navTo`**,
  它按"主页/闪记/待办/笔记/AI 助手 五兄弟分组"定位,不会点错
- `findRole`/`setInput`/`clickButton` 在一次遍历内完成查找+操作,不会遇到 WKWebView
  动态树重排导致的 path 过期问题;只有快照(`snapshot`)里的 path 只读、不可用于后续操作

## 故障排查

- **`AXValue 不可写` / 元素找不到**:确认测试运行进程有辅助功能权限;确认 Lynse 处于
  已登录、无全屏弹窗状态
- **`waitFor ... 超时`**:错误信息里带当前页面文本片段,通常是页面状态与预期不符
  (如停在了别的页面、出现了更新弹窗)
- 修改了 `tools/ax.swift` 记得先 `npm run build`
