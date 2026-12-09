# Changelog

> The 1.0.0 – 1.0.4 entries below were backfilled on 2026-09-20 from tag and
> release history — those four releases shipped without CHANGELOG entries. The
> v1.0.3 release commit squashed ~113 files into a single commit, so its entry
> is coarser than the ones around it. 1.0.0 shipped as the commit
> `release: v1.0.0(1)` and was never tagged; 1.0.1 and 1.0.2 appear nowhere in
> the history (that commit documents a `vA.B.C(N)` build-counter tag
> convention), so they are not listed either.
>
> Entries since 1.1.7 ship in both English and Chinese, grouped into three
> categories: New Features / Improvements / Fixed plus 新功能 / 改进 / 错误修复.
> Legacy headings (Changed, Bug Fixes, Performance, 变更, 调整, 修复) were
> renamed into these on 2026-11-06; the update dialog maps heading aliases onto
> the same three groups regardless. The release pipeline extracts the whole
> version section verbatim, so the in-app update notes render both languages.
>
> The 1.3.0 numbering was retired on 2026-11-04 before the updater channel ever
> advertised it (its manifest mirror failed and the rollout was cancelled), so
> that work plus the todo card redesign shipped together as 1.2.7. The number
> returned to service with the 2026-12-05 release below.

## 1.3.3 (2026-12-09)

### New Features

- A lighter chat box: the composer is now a single-line floating capsule that grows as you type more lines, and the welcome state (greeting, input and quick prompts) sits vertically centered. The model picker and in-box shortcut hints are gone; the domestic edition keeps the "Lynse | WorkBuddy" segmented switch inside the chat, while the international edition hides WorkBuddy (including its settings authorization card) and falls back to Lynse automatically.
- Thumbs-down now captures feedback on the spot: a quick attribution tag panel opens right after a dislike, and each tag is written through to Langfuse so reactions stay traceable per reply.

### Fixed

- Meeting summaries with recording mark photos load instantly: embedded photos render as server-resized thumbnails, and the full-size original only downloads when you open it in the new fullscreen viewer (wheel / pinch zoom, drag to pan, Esc to close).
- Clicking a regular photo in a summary opens the zoom viewer instead of the mind map — only the mind map image opens the mind map dialog.
- Mark photos inside older summaries no longer break after their temporary download links expire; expired links self-heal and the stored note keeps its original URLs.

### 新功能

- 更轻的聊天输入框：输入框升级为单行悬浮胶囊，多行输入自适应撑开；新对话的欢迎语、输入框与快捷建议整体垂直居中。移除模型选择器与框内快捷键提示；国内版聊天内保留「小灵同学 | WorkBuddy」分段切换，海外版隐藏 WorkBuddy（含设置页授权卡片）并自动回退小灵同学。
- 点踩即时记分：点踩后立即弹出快捷归因标签面板，标签随会话写入 Langfuse，反馈可按条追溯。

### 错误修复

- 带标记图片的会议总结秒开：正文图片以服务端缩略图渲染，点开新的全屏查看器（滚轮/捏合缩放、拖拽平移、Esc 关闭）时才下载原图。
- 修复点击总结里任意图片都会弹出思维导图的问题——现在只有思维导图图片会打开导图弹窗，普通照片打开缩放查看器。
- 修复旧总结里标记图片的临时下载链接过期后裂图的问题：过期链接自愈，存储的正文保持原始链接不变。

## 1.3.2 (2026-12-09)

### Improvements

- Steadier thinking display: streaming thoughts no longer expand a large box and snap it shut — thinking stays a single calm line with a live trailing preview of the latest thought, and expands on demand into a readable, scrollable view.
- Unified work timeline: thinking and tool calls in a reply now merge into one collapsible work group that rolls smoothly through the current step while running, and settles into a one-line semantic summary such as "thought for 3s · read 2 items, ran 1 command".
- Quieter tool rows: target summaries use the regular UI font, details appear on hover, and only the running verb shimmers while icons stay still; the assistant sidebar no longer draws the work timeline above the avatar.

### 改进

- 更稳的思考展示：流式思考不再先撑开大框再猛然收起——思考保持单行并实时追尾最新一行内容，需要时点开即可在可滚动的视图中阅读完整推理。
- 统一工作过程时间线：回复中的思考与工具调用合并为同一个可折叠工作组，执行中平滑滚动播报当前步骤，结束后归纳为一行语义摘要（如「思考 3 秒 · 已查阅 2 项，已执行 1 项」）。
- 更安静的工具行：目标摘要回归正文无衬线字体，详情悬停才露出，仅运行中的动词带扫光、图标保持静止；侧边栏助手面板不再把工作过程画在头像上方。

## 1.3.1 (2026-12-08)

### New Features

- Chat work timeline: tool calls in AI replies now show what actually happened — which file was read, which command ran, what was searched — with per-step duration and status. Tap any step to inspect its full input and output, long runs collapse into a scrollable list, and finished turns fold into a one-line "worked for Xs · N steps" summary.
- Plugin Center model families: transcription models are now grouped by family, with selectable specs on each card.

### Improvements

- Calmer progress display: thinking, tool execution and waiting states no longer light up in four places at once — the current step is the single focus, with a subtle shimmer while it runs.
- Organizing follow-through: after the AI sorts meetings into folders, the sidebar and note lists refresh immediately, and confirmation follow-up rounds keep the extended long-task time budget.

### Fixed

- Attachment downloads no longer save an HTML fallback page as a corrupt PDF file.
- Unknown server error codes now fall back to a readable message instead of raw codes.

### 新功能

- 聊天工作时间线：AI 回复中的工具调用会显示真实目标——读了哪个文件、跑了哪条命令、搜了什么——并附带每步耗时与状态；点击任一步骤可查看完整输入输出，长任务自动折叠为可滚动列表，回合结束后收拢为一行「耗时 X · 已执行 N 个步骤」摘要。
- 插件中心模型家族：转写模型按家族分组展示，卡片内可直接选择规格。

### 改进

- 更安静的进度展示：思考、工具执行与等待状态不再四处同时闪烁，当前步骤是唯一焦点，运行时带柔和扫光。
- 整理动作有始有终：AI 整理分组完成后，侧边栏与笔记列表立即刷新，二次确认续接轮保留长任务超时预算。

### 错误修复

- 附件下载不再把 HTML 兜底页存成损坏的 PDF 文件。
- 未知服务端错误码回退为可读文案，不再显示原始代码。

## 1.3.0 (2026-12-05)

### New Features

- Plugin Center: added a unified Plugin Center page where plugin management and offline transcription models live in one place, with refreshed plugin cards, brand marks, and a sidebar entry.
- Interactive mind map: the meeting mind map now embeds as a static image in the note panel; clicking it opens an interactive viewer of the full map with expand/collapse and zoom controls.
- Chat HTML report preview: HTML report cards attached to AI replies can now be opened in a dedicated sandboxed preview window.
- Smarter quick prompts: the quick prompt suggestions on the chat page are now delivered by the backend and can run the matching skill with one click.

### Improvements

- Dark theme polish: rebalanced dark-mode surface colors across the app for better contrast and consistency, especially in the Plugin Center and the mind map panel.
- Typography consistency: unified typography tokens shared by the Plugin Center and related settings surfaces.

### Fixed

- Removed the broken Oscurange theme: its light-mode palette was mistakenly authored as a dark palette, which rendered white text on white cards and made the interface unreadable in light mode.

### 新功能

- 插件中心：新增统一的插件中心页面，插件管理与离线转写模型集中一处，插件卡片、品牌标识与侧栏入口全面翻新。
- 交互式思维导图：会议思维导图在笔记面板内嵌为静态图片，点击图片即可打开交互式查看器浏览完整导图，支持展开/收起与缩放。
- 聊天 HTML 报告预览：AI 回复附带的 HTML 报告卡片支持在独立的沙盒预览窗口中打开查看。
- 更智能的快捷输入：聊天页快捷输入推荐改为由服务端下发，可一键运行对应的技能。

### 改进

- 暗色主题打磨：重新平衡全应用暗色模式的表面配色，对比度与一致性更佳，插件中心与思维导图面板尤为明显。
- 排版一致性：统一排版字号令牌，插件中心与相关设置界面共用同一体系。

### 错误修复

- 移除异常的 Oscurange 主题：其浅色模式色板误用了深色配色，导致浅色模式下白底白字、界面不可读。

## 1.2.20 (2026-12-03)

### New Features

- Interactive mind map tab: added a Mind Map tab in meeting details to view and expand/collapse cloud-generated mind maps interactively, with empty-state guidance and retry while generating.
- AI reply feedback: added icon-only thumbs up and thumbs down actions on assistant replies in both the chat page and workspace side panel, with optional dislike comments, rating switching, and cancellation.

### Improvements

- Localization coverage: completed missing Traditional Chinese, Japanese, and Korean translations across recording card management, AI chat, and todo board views.

### Fixed

- macOS system dialog localization: native file pickers, save sheets, and permission prompts on macOS now follow the system language instead of defaulting to English.
- PNG screenshot annotation: fixed annotation failures when editing attached PNG images in the problem report dialog.
- Chat error recovery: cleared the stuck "Generating a response…" composer state when an assistant turn ends with an error, and removed duplicated error messages.
- Knowledge base error copy: fixed raw double-prefixed localization keys appearing when knowledge base requests fail.

### 新功能

- 会议详情新增交互式思维导图标签页：支持直接查看并展开/收起云端生成的思维导图，生成中自动展示状态提示与重试入口。
- 小灵助手回复新增点赞/点踩反馈：主聊天页与工作台右侧聊天面板均支持纯图标赞/踩操作，点踩可附可选说明，支持随时切换与取消反馈。

### 改进

- 多语言翻译补全：补齐录音卡管理、AI 聊天与待办看板在繁体中文、日语和韩语下的缺失文案。

### 错误修复

- macOS 系统弹窗语言适配：修复中文等非英文系统下文件选择框、保存对话框与系统权限弹窗显示为英文的问题。
- 问题反馈 PNG 图片标注：修复在问题反馈窗口中对上传的 PNG 图片进行涂鸦标注时报错失败的问题。
- 聊天报错状态与文案修复：修复对话中途出错后输入框卡在「正在生成回复」且重复显示错误提示的问题。
- 知识库错误提示修复：修复知识库连接失败时偶现原始多语言键名的问题。

## 1.2.19 (2026-11-28)

### New Features

- Multi-language & multi-timezone AI alignment: sends validated 15-language codes and IANA timezones across AI chat, polling/cancellation, attachment URL refresh, session binding, summaries, semantic chapters, and live meeting notes, while omitting unsupported values to prevent HTTP 422 errors.
- Live streaming Markdown formatting & build metadata: repairs unclosed code fences, links, tables, and emphasis mid-stream inside a single stable wrapper to prevent flicker, and surfaces build number and git SHA in About, diagnostics, and feedback.

### Improvements

- International support & error handling: parses FastAPI `detail` strings and 422 validation errors in `ApiClient`, localizes assistant session-binding fallbacks across all five app languages, extends English report polling deadlines, and adds a shared `mailto:` support card with one-click copy and clipboard fallback.
- Auth, recording card & workspace polish: refines native Google desktop OAuth and recording-card credential fetching (`lynse-agent-auth`), unifies cloud credentials and credit balance syncing with locale selection, and improves model configuration, note cleanup, and workspace toolbar styling.

### Fixed

- Agent session preflight & timestamp consistency: waits for `/api/session/backend` binding before calling summarize, chapter, notes, and attachment refresh endpoints on the agent origin, normalizes `recording_started_at` to timezone-aware ISO-8601, and avoids opening blank tabs on `mailto:` support links in the workspace panel.

### 新功能

- 多语言与多时区 AI 全面适配：在 AI 对话、轮询/取消、附件链接续签、会话绑定、录音纪要、语义章节与实时笔记请求中统一透传经校验的 15 语种标准码与 IANA 时区，并自动过滤非法值以避免 HTTP 422。
- 流式 Markdown 实时补全与构建元信息：流式输出期间自动补全未闭合的代码块、链接、表格与强调语法并在单一稳定容器中渲染以消除闪烁；在「关于」、诊断与反馈中展示构建号与 Git SHA。

### 改进

- 国际服客服与错误提示体验：`ApiClient` 兼容提取 FastAPI `detail` 与 422 校验错误信息，会话绑定兜底提示全面五语种本地化；扩展英文报告类查询轮询超时预算；抽取统一 `mailto:` 人工客服卡片，支持一键复制邮箱及无邮件客户端自动复制兜底。
- 登录、录音卡与工作台细节优化：优化桌面端原生 Google OAuth 登录与录音卡 `lynse-agent-auth` 凭据获取，统一云凭据与积分余额逻辑并同步区域设置，完善模型配置、笔记清理与工作台工具栏样式。

### 错误修复

- Agent 会话绑定门禁与时间戳修复：总结、章节、实时笔记与附件续签接口在发送至 Agent 域名时自动等待 `/api/session/backend` 绑定完成；规范化 `recording_started_at` 为带时区偏移的 ISO-8601 字符串；修复侧边栏聊天点击 `mailto:` 链接残留空白标签页的问题。

## 1.2.18 (2026-11-26)

### New Features

- Native Google sign-in for desktop: supports RFC 8252 loopback OAuth in the system browser (with embedded relay fallback), streamlining international-edition sign-in and account binding.
- Dedicated SSO consent page (`/app/login/sso`) with OIDC scope support, separating browser SSO login from MCP client authorizations.

### Improvements

- Assistant renamed: the AI assistant is now "Lynse" (小灵同学 in Chinese) across menus, chat, and settings copy in every language.
- CN edition language: the sign-in page now switches to Chinese automatically on the CN edition.
- Live captions & streaming transcription: improved floating subtitle window presets and streaming text merging across DashScope and Volcengine protocols.
- Edition & login polish: streamlined international-edition login options to Email, Google, and Apple; refined login layout, todo due-date reminders, and AI chat reasoning display.

### Fixed

- Windows recording card reliability: fixed USB ownership verification, passcode synchronization, USB handshake stability, and USB configuration activation crashes, with clearer driver error guidance.

### 新功能

- 桌面端原生 Google 登录：支持通过系统浏览器完成 RFC 8252 回环 OAuth 登录（并保留内嵌中继页回退），优化国际站登录与账号绑定体验。
- 新增专属 SSO 登录授权页（`/app/login/sso`）并支持 OIDC scopes，与 MCP 客户端授权完全分离。

### 改进

- 助手更名：AI 助手更名为「小灵同学」（英文界面为 Lynse），菜单、聊天与设置文案全语言同步更新。
- 国内版语言优化：简体中文版登录页自动切换为中文显示。
- 实时字幕与流式转录优化：优化实时字幕浮窗预设与流式文本合并效果，完善 DashScope 与火山引擎协议字幕处理。
- 登录与体验细节优化：国际站仅保留邮箱、Google 和 Apple 登录，优化登录页布局、待办到期提醒与 AI 助手思考过程展示。

### 错误修复

- 修复 Windows 录音卡连接与同步问题：解决归属验证失败、口令同步、USB 握手及 USB 配置激活崩溃问题，并完善驱动错误提示。

## 1.2.17 (2026-11-24)

### Improvements

- Recording card & device management UI overhaul: modernized visual hierarchy with typography aligned across cards, borderless smooth progress tracks for device storage, refined spacing, and updated high-fidelity hardware device graphics.
- Windows cross-platform device readiness: ensured device management and USB direct connection support is fully enabled and compiled in on Windows desktop builds.
- Maintenance actions and layout: improved bottom viewport clearance and scroll padding so maintenance actions remain fully accessible without clipping.

### 改进

- 录音卡设备管理界面全面升级：对齐各卡片字号与信息层级，精简嵌套边框，设备存储进度条升级为无边框平滑微圆角轨道，并更新全新高清晰度硬件设备渲染图。
- 确保 Windows 桌面端设备管理支持：全面启用并验证 Windows 平台录音卡直连与设备管理编译配置，保持跨平台一致体验。
- 布局与维护操作优化：优化页面底部滚动留白与视口自适应，确保格式化、恢复出厂等维护选项在各类窗口尺寸下均不被截断。

## 1.2.16 (2026-11-23)

### Improvements

- Knowledge base organization overhauled: removed daytime Dream Mode restrictions so historical and recent meetings organize immediately without waiting for late-night windows; isolated the knowledge graph extraction queue and boosted compilation concurrency up to 8 workers in parallel.
- Robust cloud authorization & fallback: bounded cloud eligibility and capabilities checks with a strict 5-second timeout, falling back gracefully to local access policies on network timeouts or gateway errors to eliminate organize pipeline stalls.
- Retry deadlock resolved: resetting idle state fingerprints and clearing validation/authorization failures so that clicking "Retry" in the supervisor immediately wakes up and executes pending tasks.
- Chat UI and hotwords library: improved reasoning foldouts, citation sources, and follow-up prompts; added hotword library configuration in settings.

### 改进

- 知识库整理全面提速与时间限制解除：取消白天的整理限制（Dream Mode），历史与最新会议无需推迟至夜间、即时处理；开辟独立的知识图谱提取队列，主题编译并发上限提升至 8 路并行。
- 云端鉴权弹性降级：云端权限与合规检查增加 5 秒超时保护，遇到网络抖动或服务端异常时自动安全降级至本地策略，彻底解决整理流程被外部网络异常中断的问题。
- 修复重试死锁：点击重试时强制清除空闲指纹并重置失败任务状态，使处于校验或授权失败的任务能够立即被唤醒并重新执行。
- 聊天与热词设置优化：优化思考链折叠展示、引用来源与追问建议交互，设置中新增热词库管理与查看功能。

## 1.2.15 (2026-11-23)

### New Features

- Real-time translation overhaul: a rebuilt floating caption bar with three display modes (bilingual / translation-only / original), three scenario presets (meeting / listen / stage that also enlarge the window), adjustable font size and line count, pin-to-top/bottom, scroll-back through recent captions, and a latency HUD that honestly shows how far translation trails the speaker.
- Qwen-MT translation engine: a dedicated machine-translation model (Alibaba DashScope) joins the translation chain — it reuses the same key as Qwen realtime ASR, supports international-station endpoints, and ships with a glossary pipeline ready for the upcoming term library.
- Translation engine chain picker: order Qwen-MT / Ling / Google / Apple as fallbacks right on the translation page; failed translations retry with backoff, and anything missed during a stream drop is back-filled automatically once the connection recovers.
- In-session quick bookmarks: ⌘M / ⌘⇧M / ⌘⌥M (or toolbar buttons) mark the sentence just spoken as a highlight, decision, or todo; badges show inline in the transcript and markers persist with the recording.
- Bilingual transcripts persist: translations produced by the fallback chain are now written back into the saved session, so saved transcripts keep both languages.
- Todo upgrades: due-date reminders (in-app toast plus system notification), natural-language dates typed straight into titles ("周五下午3点" is parsed automatically), saved filter views, and an owner view.
- One-tap convert to todos: assistant replies and live meeting notes with checklist items gain a convert action; inspiration quick-capture also parses natural-language dates.
- Sign in with Apple on desktop: a native authorization window intercepts the landing page, covering CN and international sites, first-login account binding, and error surfacing.

### Improvements

- Caption stability: finalized sentences hold for 2.5 seconds before scrolling and in-flight speech renders dimmed with a breathing ellipsis, so captions stop flickering.
- The transcript page shows a status banner while a stream is reconnecting, and the subtitle bar mirrors stream health in its HUD.

### 新功能

- 实时字幕浮窗全面重构：双语对照 / 只看译文 / 只看原文三种显示模式，会议 / 旁听 / 演讲三种场景预设（演讲档联动放大窗口），字号与行数可调，可钉在屏幕顶部或底部，滚轮回看最近字幕，延迟 HUD 诚实显示翻译落后讲者多少秒。
- Qwen-MT 专用翻译引擎：阿里 DashScope 机器翻译大模型加入翻译链——与 Qwen 实时识别共用同一密钥，支持国际站端点，并内置术语表管道为后续术语库铺路。
- 翻译引擎链可编排：在翻译页直接调整 Qwen-MT / Ling / Google / Apple 的回退顺序；翻译失败自动退避重试，断流恢复后自动补翻缺失译文。
- 会中快书签：⌘M / ⌘⇧M / ⌘⌥M（或工具栏按钮）随手把刚说的句子标为重点 / 决定 / 待办；徽标内嵌在转录行里，书签随录音持久保存。
- 会后转写保留双语：回退链产出的翻译现在会写回会话，保存的转写稿自带双语对照。
- 待办升级：到期提醒（应用内提醒 + 系统通知）、标题里直接写自然语言日期自动识别（如「周五下午3点」）、筛选保存视图、负责人视图。
- 一键转待办：小灵回复和实时会议纪要中带清单条目的内容可一键转成待办；灵感速记同样支持自然语言日期。
- 桌面端支持 Apple 登录：原生授权窗口 + 落地页拦截，覆盖国内 / 国际站点，支持首次登录绑定账号与错误提示。

### 改进

- 字幕稳定性：定稿句停留 2.5 秒再滚动、正在说的内容半透明呈现（带呼吸省略号），字幕不再闪变。
- 识别流断线重连时转录页显示状态横幅，字幕条 HUD 同步呈现流健康状态。

## 1.2.14 (2026-11-21)

### New Features

- Sign in with your Lynse account: the login page gains account-center SSO (OAuth with PKCE, no app secret) — desktop completes authorization in an embedded window, web via redirect, and the account-center session unlocks one-click sign-in for companion services.
- Agent authorization management (previously MCP-only): review new device connections with a one-time code on the web console, see CLI connections alongside MCP apps with their status (valid / expired / reset required), and unbind or reset grants — resetting invalidates existing tokens immediately.
- Knowledge-base memory distillation: memory items distilled while organizing are no longer discarded — they land in a local store and MEMORY.md becomes a budgeted dashboard of memory observations and open questions; workbench search and AI review recall these memories with one-click jumps back to the exact meeting moment; a knowledge-base "purpose" steers what gets remembered; idle nights merge duplicates and fix clear contradictions while original rows stay traceable.

### Improvements

- Completed recordings can auto-save: with "remember my choice" enabled the completion dialog is skipped — the recording lands locally and cloud uploads start on their own when that was the remembered choice; a failed auto-save still returns to the dialog instead of stranding audio.
- New recordings default to M4A (previously WAV): much smaller files with the same compatibility.
- Wiki topic storage is sharded per topic: large knowledge bases start and save noticeably faster with lower memory use.

### 新功能

- 使用 Lynse 账号登录：登录页新增账号中心 SSO（OAuth + PKCE 公共客户端，应用侧无密钥）——桌面端在内嵌授权窗口完成登录，网页端经跳转完成，账号中心会话也为配套服务解锁一键登录。
- Agent 授权管理（原「MCP 授权管理」）：网页控制台用一次性授权码审批新设备接入，授权列表同时呈现 CLI 连接与 MCP 应用及其状态（有效 / 过期 / 待重新授权），支持解绑与重置——重置后现有令牌立即失效。
- 知识库记忆沉淀：整理过程中提炼的记忆条目不再丢弃——本地记忆库落盘，MEMORY.md 收敛为带预算的「记忆观察 + 开放问题」仪表盘；工作台搜索与 AI 回顾可召回这些记忆并一键跳回会议原声；设置知识库「用途」后，记忆提取围绕该目标进行；夜间空闲时段自动合并重复记忆、纠正明显矛盾，原始记录保持可追溯。

### 改进

- 录音完成可自动保存：勾选「记住选择」后不再弹窗——录音自动落本地，记住的是「保存到云」时自动开始上传；自动保存失败仍会回到完成弹窗，不会静默丢失音频。
- 新录音默认改为 M4A 格式（原 WAV），体积大幅减小，兼容性不变。
- 知识库专题存储按专题分片：大规模知识库启动与保存明显更快、内存占用更低。

## 1.2.13 (2026-11-18)

### New Features

- Recording card management moves into the desktop app: connect your card over USB from the devices page, see device info, storage and clock sync at a glance, browse and download the recordings stored on the card with progress and resume support, and adjust device settings (auto power-off, microphone gain, device binding) plus maintenance actions in place.
- Offline transcription models collapse into a directory row showing how many models are installed; expand it to manage downloads per engine.

### Improvements

- The card manager is simplified: a single Connect/Disconnect button on the device card handles the USB link — no manual vendor/product IDs.
- Notes list metadata icons are refreshed, the recording card plugin is renamed "Recording card manager", and a unified app mark now covers navigation, device pages and the plugin row.

### Fixed

- Wiki retries now regenerate failed pages for real: a retry bypasses every cache layer so poisoned cached output can no longer replay forever, and rejected citations log exactly which source drifted to speed up diagnosis.

### 新功能

- 录音卡管理进入桌面端：在设备页通过 USB 连接录音卡，一眼查看设备信息、存储与对时状态，浏览卡内录音并下载（带进度与断点续传），就地调整设备设置（空闲关机、麦克风增益、设备绑定）与维护操作。
- 「离线模型」收起为目录行并显示已安装数量，展开后可按引擎管理下载。

### 改进

- 录音卡管理页简化：设备卡上的「连接设备 / 断开设备」一个按钮完成 USB 连接与断开，无需手动填写 Vendor/Product ID。
- 笔记列表元信息图标更新；录音卡插件更名为「录音卡管理」，导航、设备页与插件行共用统一图标。

### 错误修复

- 知识整理重试现在会真正重新生成失败页面：重试绕过所有缓存层，中毒的缓存输出不再无限重放；被拒引用会记录具体漂移的来源，便于排查。

## 1.2.12 (2026-11-17)

### New Features

- Recording card USB plugin: install it from Settings → Plugins, then manage your recording card from the new web management page — connect over USB in Chrome or Edge, review the recordings stored on the card, download them to your computer with progress and resume support, and delete files behind a confirm step.
- The recording island can now dock centered at the top of the screen even on displays without a hardware notch; on notched Macs it can hug the notch with a solid black backdrop. The preference lives in settings.
- Wiki organization gains a dream mode: knowledge older than 30 days is deferred to the 23:00–7:00 night window, so long re-analysis no longer interrupts daytime work.
- The knowledge base becomes a first-class plugin (beta): enable, disable or uninstall it from the plugin community — your knowledge data is never touched by uninstalling.

### Improvements

- The Markdown editor toolbar moved from the left sidebar to a floating bar at the bottom of the editor.
- Annotated report screenshots can be copied straight to the clipboard, and cloud requests tolerate transient failures with spaced retries.
- Knowledge organization caches authorization results and optimizes transfer scheduling, cutting redundant network round trips during Wiki runs.

### 新功能

- 录音卡 USB 插件：在「设置 → 插件社区」安装后，可在浏览器（Chrome 或 Edge）打开管理页，通过 USB 连接录音卡：查看卡内录音、下载到本机（带进度与断点续传），删除文件需二次确认。
- 录制岛支持停靠在屏幕顶部居中位置，没有硬件刘海的屏幕也能使用；有刘海的 Mac 可吸附刘海并以纯黑不透明绘制，偏好可在设置中调整。
- 知识整理新增「梦境模式」：超过 30 天的旧知识延迟到 23:00–7:00 夜间窗口分析，白天不再被长耗时整理打断。
- 知识库成为一等插件（Beta）：可在插件社区中启用、停用或卸载，卸载不会动你的知识数据。

### 改进

- Markdown 编辑器工具栏从左侧栏改为编辑器底部悬浮条。
- 报告标注截图支持直接复制到剪贴板；云端请求对瞬时故障增加间隔重试。
- 知识整理缓存授权结果并优化传输调度，减少 Wiki 运行中的冗余网络往返。

## 1.2.11 (2026-11-15)

### New Features

- Rebuilt the knowledge base around source passages, with original-text search and recording navigation when timestamps are available.
- Compare conflicting Wiki revisions side by side, review suggested merges, and publish while keeping both versions in history.
- Search authorized account knowledge on the web with keyword and semantic matching when the service is configured.
- Open the feedback center in its own window.

### Improvements

- Update only the Wiki sections affected by new or revised sources. Reuse completed work after a restart, repeat sync, or writing-model change.
- Prepare meeting-memory candidates independently from Wiki organization and prefer meeting summaries as evidence.
- Refresh desktop navigation and shared views.

### 新功能

- 知识库支持原文段落检索，有可靠时间戳时可从引文跳到对应录音位置。
- Wiki 支持并排比较冲突版本、确认合并稿，并在历史中保留原版本。
- Web 支持检索已授权的账号知识，服务配置完成后可融合关键词与语义匹配。
- 反馈中心支持独立窗口。

### 改进

- 新增或修订来源时，只更新受影响的 Wiki 小节。重启、重复同步或切换写作模型时复用已完成的结果。
- 会议候选记忆独立提取，并优先使用会议纪要作为证据。
- 更新桌面导航与共享页面布局。

## 1.2.10 (2026-11-12)

### New Features

- The todo page now opens as a task board: cards flow across Unsorted (no date yet), Near-term (dated) and a starred Focus column. Dragging a card into Near-term asks for a date, and the star icon files any card into Focus with one click; completed cards tuck away behind a toggle.
- Multi-channel sign-in: the international edition adds email-code, Google and Apple sign-in with first-time binding flows; the China edition adds WeChat QR sign-in.
- Feedback is now triaged by channel: problem reports keep going to the issue tracker, while feature requests go straight to a Feishu board you can follow from the in-app feedback center.
- Settings gains custom model keys: bring your own model API keys and let the knowledge organizer run on your own models.
- The knowledge base gains full-text search with word segmentation.
- Daily notes now sync across devices through the cloud.
- A new Agent configuration console centralizes agent-related settings.
- Knowledge organization enhancements: meeting candidate memory, direct-mode distillation, and a resilient publish uplink for meeting notes that recovers from interruptions.

### Improvements

- The todo page and home dashboard fill maximized windows, and the web home gets a responsive shell with an icon-rail sidebar.
- Update notes now render in the app language only instead of bilingual side-by-side.
- The notes editor gets a docked Markdown toolbar.
- Notes on the web show list and editor side by side without accordion coupling.
- The login page adopts a centered, social-first layout; the web About panel shows the app version.

### Fixed

- Windows: console windows no longer flash when spawning audio tools, builds are now code-signed, and a secondary backend returning 401 no longer logs you out.
- Knowledge organizer: compiling now tolerates unlabeled model-output rejections.
- Google sign-in: errors surface properly and the popup flow falls back to a redirect when needed.

### 新功能

- 待办页升级为任务看板：卡片在「未整理」（未安排时间）、「近期任务」（已定日期）与「重点追踪」（星标）三列间流转。拖拽卡片到「近期任务」会弹出日期确认；点卡片上的星星即可一键归入重点追踪；已完成的卡片默认收起，可随时展开查看。
- 多通道登录：国际版新增邮箱验证码、Google 与 Apple 登录及首次绑定流程；中国版新增微信扫码登录。
- 反馈按渠道分诊：报告问题照旧进入事项跟踪，功能建议直达飞书看板，可在应用内反馈中心跟进进度。
- 设置新增自定义模型密钥：自带模型 API 密钥，知识整理可运行在你自己的模型上。
- 知识库新增分词全文检索。
- 每日笔记支持云端跨设备同步。
- 新增 Agent 配置控制台，集中管理 Agent 相关设置。
- 知识整理增强：新增会议候选记忆与直接模式提炼，纪要发布上行链路支持中断恢复。

### 改进

- 待办页与主页在最大化窗口下铺满内容区；网页版主页获得响应式外壳与图标栏侧边栏。
- 更新说明按应用语言单独渲染，不再双语并排。
- 笔记编辑器新增常驻 Markdown 工具栏。
- 网页版笔记列表与编辑器三栏并列，不再联动折叠。
- 登录页改为居中 Logo、社交优先的布局；网页版关于面板显示应用版本。

### 错误修复

- Windows：拉起音频工具不再闪现控制台窗口；安装包已进行代码签名；次要后端返回 401 不再导致误登出。
- 知识整理：编译阶段可容忍未标注的模型输出拒绝。
- Google 登录：错误信息正常展示，弹窗流程失败时自动回退到重定向。

## 1.2.9 (2026-11-09)

### New Features

- Knowledge insights: the knowledge base now surfaces discovered topic clusters, bridge topics and isolated topics, and the knowledge graph supports coloring by community.
- Knowledge-base goal: declare your focus in knowledge-base settings and new meetings are organized with that goal in mind. Editing the goal never recomputes existing pages.
- Knowledge organization results sync across devices, so switching devices no longer requires re-organizing the same meetings.
- A knowledge-base health panel shows organization progress, outdated topics and candidates awaiting review at a glance.
- The AI assistant automatically cites knowledge-base topics in answers: semantic retrieval matches topic pages, appends related-topic hints, and source cards open the underlying evidence.

### Improvements

- The staging test deployment is retired: all services now point to the single production deployment, and previously saved staging addresses migrate automatically at startup.

### 新功能

- 知识整理新增「知识洞察」：自动发现知识簇、桥接专题与孤立专题，知识图谱支持按社区着色切换。
- 知识库设置新增「知识库目标」：声明关注方向后，新会议的归类会参考目标；修改目标不会重算已生成的页面。
- 知识整理结果支持跨设备云同步，更换设备无需重新整理。
- 新增「知识库体检」面板：整理进度、过期专题与待审阅候选一目了然。
- AI 助手回答会自动引用知识库专题：语义检索匹配专题页并附相关专题提示，来源卡片可查看底层证据。

### 改进

- 测试服退役：所有服务统一切换至生产部署；此前保存的测试服地址会在启动时自动迁移，无需手动处理。

## 1.2.8 (2026-11-08)

### New Features

- Recording details gain a Marks panel: text marks (title/outline at a playback position) and photo marks are listed alongside the transcript, and Lynclaw deep summaries now weave them in — text marks emphasise the topics at their timestamps, and photos are inserted at the matching positions as permanent OSS links.
- Lynclaw summaries can be filed into the notes list and browsed from a dedicated panel, with Markdown/HTML formats selectable when generating from a recording.
- Recordings synced from the cloud can fetch their audio on demand for playback.
- Report-a-problem screenshots can be annotated before sending.
- Knowledge-base synthesis no longer fails as a whole when a single source fails: completed sections are kept, failing sources are recorded, and the next retry runs automatically once before manual retry is needed.

### 新功能

- 录音详情新增「标记」面板：支持在播放位置打文字标记（标题/备注）与图片标记；Lynclaw 深度总结会读取标记——文字标记强调对应时段主题，图片按时间对位以 OSS 永久链接插入总结正文。
- Lynclaw 总结可存入笔记列表并从专属面板查看，录音侧生成时可选择 Markdown/HTML 格式。
- 云端录音可按需拉取音频进行播放。
- 问题反馈截图发送前支持标注。
- 知识库整理遇到单个来源失败不再整体失败：已成功的部分会保留并记录失败来源，下一轮自动重试一次，之后可手动重试。

### Improvements

- Update notes now render grouped sections such as New Features, Improvements and Fixes, with clearer target/current version details, a wider reading layout, download progress and retry actions.
- Chat history opens and closes with smoother interruptible motion, preserves its list position and keyboard focus, switches to an overlay on narrow content areas, and respects reduced-motion settings.
- Chat and recording-side chat auto-scrolling now follows streaming content only while the reader is already near the bottom, avoiding forced jumps while reviewing older messages.
- Summary failures now stay in their own tab with an in-place retry action, while existing summaries, outlines and transcripts remain readable; completed summaries are shown once even if task responses and refreshes race.
- Summary generation, local transcription, upload and retry states use a shared, clearer task feedback layout with consistent controls and activity treatment.
- Summary tabs gained a right-click menu action to delete a summary, using the same confirmation flow as the ··· menu.

### Fixed

- The main update dialog no longer mounts twice or allows duplicate dialogs to compete for focus and assistive-technology visibility.
- Mark photo captions now show the playback position in the recording (e.g. 00:08) instead of rendering the recording-relative timestamp as a 1970 date.
- Sharing a Lynclaw summary now shares the tab you are viewing instead of the whole summary collection.
- Images in shared cards are force-loaded before the screenshot is taken, so PNG/PDF exports no longer contain blank placeholders for lazy-loaded images.

### 改进

- 更新说明支持按“新功能”“改进”“错误修复”等分组渲染，显示更清晰的目标/当前版本信息，并采用更宽的阅读版式、下载进度与重试操作。
- 聊天历史的开合动画更流畅且可中断，会保留列表位置和键盘焦点；窄内容区自动切换为覆盖层，并尊重系统减少动态设置。
- 聊天页与录音侧栏聊天只在用户已经阅读到底部附近时自动跟随流式内容，回看旧消息时不再被强制拉到底部。
- 总结失败会保留在对应页签并提供原位重试，原有总结、大纲和转写仍可查看；任务回包与刷新竞争时，完成的总结只会显示一次。
- 总结生成、本地转写、上传和重试状态使用统一且更清晰的任务反馈布局，控件与活动指示表现一致。
- 总结标签的右击菜单新增「删除总结」，确认流程与「···」更多菜单一致。

### 错误修复

- 主界面的更新弹窗不再重复挂载，避免多个弹窗争夺焦点或影响辅助技术可见性。
- 标记图片的时间说明改为显示录音内播放位置（如 00:08），不再把相对时间戳渲染成 1970 年的日期。
- Lynclaw 总结的「分享」现在分享当前正在查看的总结 tab，而不是全部总结合集。
- 分享卡片截图前强制加载懒加载图片，PNG/PDF 导出不再出现空白占位。

## 1.2.7 (2026-11-04)

### New Features

- Recording details now include AI semantic chapters. Chapters are generated from the transcript after transcription completes, support local and cloud recordings, and can be edited or regenerated while keeping manually edited content protected as stale rather than silently overwritten.
- Chapter playback is tightly linked to the transcript: timestamps always use hours, minutes and seconds, click through to the chapter start, and speaker mentions expand the matching transcript lines without inventing unattributed content.
- Added Apple on-device speech recognition for supported macOS versions and richer persisted live meeting notes.
- The todo page now presents items as a responsive card grid instead of a single-column list. Each card shows its due date and owner as icon chips on one line, plus a source chip that jumps straight to the note the todo was extracted from.
- Todo titles can be renamed in place on the card (double-click), kept in sync with the edit panel; due dates turn red on overdue cards.
- When the edit panel opens, the list collapses to a focused single column and springs back to the multi-column grid on close.

### Fixed

- Long recordings now clearly show that waveform generation is intentionally skipped when they exceed the browser decode limit, instead of showing the same failure message and an ineffective retry.
- Completed locale parity for chapter, Apple speech and live-notes strings across all shipped languages.
- Renaming a cloud todo now actually persists: the update request previously omitted the title field, so the renamed title reverted on the next refresh.

### 新功能

- 录音详情新增 AI 语义章节：转写完成后基于原文自动划分章节，支持本地与云端录音；章节可编辑或重新生成，手动编辑会被保留并标记过期，不会被静默覆盖。
- 章节与播放联动增强：时间统一显示时、分、秒，点击可跳到章节开头；发言人名称可点击展开对应转写内容，不虚构无法确认的发言人。
- 新增受支持 macOS 版本的 Apple 端上语音识别，并增强实时会议纪要的持久化与呈现。
- 待办页由单列列表改为响应式卡片网格：每张卡片以带图标的胶囊同行展示日期与负责人，并提供来源胶囊，点击直达提取该待办的笔记。
- 待办标题支持在卡片上双击行内改名，与右侧编辑面板联动；已过期卡片上的到期时间红色高亮。
- 打开右侧编辑面板时列表自动切为单列聚焦，关闭后恢复多列排布。

### 错误修复

- 超过浏览器解码上限的长录音会明确提示“暂不生成波形”，不再误显示为失败或提供无效重试。
- 补齐章节、Apple 语音识别和实时纪要文案在全部发布语言中的翻译一致性。
- 修复云端待办改名不生效的问题：更新请求此前缺少标题字段，刷新后名称会被打回。

## 1.2.6 (2026-11-03)

### Fixed

- Knowledge base auto-organization could discard freshly compiled pages on every pass and never reach "completed": page validation compared citations against the raw meeting document, while the compiler only ever saw the markdown-filtered version (meetings with a rendered HTML outline failed for every citation that spanned the removed section). Validation now reads the same filtered documents the compiler sees, so those pages publish normally.
- Failed knowledge pages are retried automatically on the next pass instead of latching as permanent errors, and transient model-service failures recover within the run instead of stopping it.
- Idle passes no longer rescan the whole catalog every two minutes; the "organizing" banner now clears once everything is processed, and real per-topic failures are reported honestly instead of being masked by a perpetual progress bar.

### Improvements

- The knowledge base (Wiki) feature is hidden in official builds while its release quality is being stabilized: the sidebar entry, the page, the home progress card and the desktop chat context are gated to debug-channel builds, development shells and the runtime test mode (five taps on the login logo). Existing knowledge bases stay intact on disk and the feature reappears unchanged for the team under test mode.

### 错误修复

- 知识库自动整理可能每一轮都丢弃刚编译完成的页面、永远到不了"完成"：页面校验对比的是原始会议文档，而编译时模型只看到经过 markdown 过滤的版本（带 HTML 可视化摘要大纲的会议，凡引用跨越被过滤段落的引文全部失败）。现在校验与编译使用同一份过滤后的文档，这类页面正常发布。
- 编译失败的专题改为下一轮自动重试，不再永久记为错误；模型服务的瞬态故障在运行内自动恢复，不再中断整轮整理。
- 空闲轮次不再每两分钟全量扫描目录；全部处理完后"整理中"横幅会正常消失，真实的专题级失败如实展示，不再被常驻进度条掩盖。

### 改进

- 正式版构建暂时隐藏知识库（Wiki）功能：侧边栏入口、页面、首页进度卡与桌面聊天上下文统一收进调试渠道门控（调试构建、开发环境与运行时测试模式可见，登录页 logo 五击开启）。已有知识库数据完整保留在本地磁盘，团队在测试模式下功能原样恢复。

## 1.2.5 (2026-11-02)

### New Features

- Local recordings that were saved without cloud sync gain in-app recovery paths: transcribe locally, upload to the cloud later (live-session recordings), and a prominent retry button below a failed summary — retrying a summary on a never-transcribed local recording now runs local transcription instead of failing again.
- After a local transcription completes, a deep summary is generated automatically through the AI assistant backend and shown as a new "Deep summary" tab on the recording (editable, regenerable, deletable).

### Fixed

- Offline transcription provisions its MLX engine environment with a compatible Python interpreter (3.12/3.11/3.13 preferred, GUI PATH fallbacks), fixing the silent first-time `mlx-qwen3-asr` install failure on the system Python 3.9; existing environments self-heal via lazy installs.
- HTML and image-text report requests reuse the extended report polling deadline instead of timing out early.

### 新功能

- 未上传云端的本地录音补齐恢复入口：本地模型转写、事后上传到云端（实时录音），总结失败提示下方新增醒目重试按钮——对从未转写的本地录音，重试会先跑本地转写而不是再次失败。
- 本地转写完成后自动经 AI 助手后端生成深度总结，录音详情页新增「深度总结」页签（可编辑、可重新生成、可删除）。

### 错误修复

- 离线转写的 MLX 引擎环境改用兼容的 Python 解释器装配（优先 3.12/3.11/3.13，并兜底 GUI 应用的最小 PATH），修复系统 Python 3.9 下首次安装 mlx-qwen3-asr 静默失败的问题；旧环境通过懒安装自愈。
- HTML / 图文报告请求复用加长的报告轮询时限，不再提前超时。

## 1.2.4 (2026-11-02)

### New Features

- Chat answers can suggest follow-up questions, show the sources behind an answer, and present tool activity as compact status chips.
- The first knowledge-base organization now runs its model calls concurrently (configurable via `LYNSE_WIKI_CONCURRENCY`, default 4) and reuses one connection pool, cutting a large first run from hours to roughly a quarter of the time.

### Fixed

- Recording source toggles (system audio / microphone) now sit under the timeline instead of the window's top-left corner.
- Waiting-state labels render as plain text without the shimmer sweep.

### 错误修复

- 录音来源开关（电脑声音 / 麦克风）从窗口左上角移到时间进度条下方。
- 等待状态文字不再带流光扫过效果。

## 1.2.3 (2026-11-01)

### Fixed

- Let monthly, weekly and quarterly report turns run to completion: the chat poll deadline now follows the server's extended report budget (up to 10 minutes) instead of timing out after about 3 minutes while the answer was still being written.

### 错误修复

- 周报/月报/季报生成现在会等待服务端完整跑完：轮询时限跟随服务端放宽后的报告预算（最长 10 分钟），不再在大约 3 分钟后、正文还在生成时就提示超时。

## 1.2.2 (2026-10-31)

### New Features

- Make the knowledge base available in the official desktop app without a Beta badge or test-mode unlock.
- Browse broad knowledge topics, expand their issues and source meetings, and group existing issues while preserving manual choices and completed analysis.
- Switch the knowledge graph's text model and reuse unchanged analysis when organizing or retrying material.
- Authorize proactive suggestions directly from the assistant settings switch.

### Fixed

- Preserve source links and successful analysis after failures; explain citation problems and offer targeted retries and a prefilled problem report.
- Let the knowledge graph fill the available window height, including when excluded topics are present.
- Recover from knowledge-service connection and permission failures with clearer explanations and a retry action.
- Use one login surface and route the assistant and memory services to the server selected at login, including saved service presets.
- Show chat activity from actual response, tool and confirmation states, and keep interrupted Markdown readable.
- Keep unavailable recording folders from blocking the desktop interface during recovery scans.

### 新功能

- 知识库作为正式功能开放，移除 Beta 标记，无需开启测试模式即可使用。
- 按大专题浏览知识库，展开内部议题和来源会议；支持归类现有议题，并保留人工选择与已完成的分析。
- 支持切换知识图谱文本模型，整理或重试时复用未变化的分析。
- 在助手设置中直接通过开关授权主动建议。

### 错误修复

- 整理失败后保留来源关联与成功结果；明确说明引用问题，支持只重试失败项，并预填问题反馈。
- 知识图谱填满窗口可用高度，存在已排除专题时也不会在下方留下大片空白。
- 知识服务连接或权限异常时显示清晰说明，并提供重试入口。
- 统一登录界面，AI 助手与记忆服务跟随登录时所选服务器，已有预设地址也随环境切换。
- 聊天进度跟随实际响应、工具与确认状态，中断后的 Markdown 仍正常排版。
- 录音恢复扫描遇到不可用文件夹时不再阻塞桌面界面。

## 1.2.1 (2026-10-26)

### Fixed

- Re-check vault folder access after an update and guide through re-granting when macOS withholds the Documents folder, instead of sync failing silently.
- Explain folder-permission sync failures clearly, jump straight to the matching privacy pane, and offer a consent reset as a fallback.
- Keep the permission onboarding fully visible in every window state with a roomier layout and a photo backdrop.

### 错误修复

- 升级后自动复查知识库文件夹访问权限，当 macOS 未授权「文稿」文件夹时给出引导，不再静默同步失败。
- 因文件夹权限导致的同步失败给出明确说明，可一键跳转对应隐私设置面板，并提供重置授权兜底。
- 权限引导页在任意窗口状态下保持完整显示，排版更舒展并采用照片背景。

## 1.2.0 build 247 (2026-10-25)

### Fixed

- Restore the stable update channel so older desktop versions can find 1.2.0.
- Show release notes in the selected interface language, including when switching languages without restarting.
- Keep the website download alias, signed updater archive and release manifest synchronized.

### 错误修复

- 恢复正式自动更新通道，使旧版桌面应用可以发现 1.2.0。
- 更新说明跟随所选界面语言，切换语言后立即生效。
- 同步官网最新版入口、签名更新包与正式更新清单。

## 1.2.0 build 246 (2026-10-25)

### New Features

- Add photos, pasted images and common documents to the assistant with the new + menu.
- Combine attachments, the current question and conversation context to understand requests.
- Preview or remove attachments before sending; keep original file bytes out of durable chat history.

### 新功能

- 小灵助手新增「＋」菜单，支持拍照、相册、粘贴图片和常用文档输入。
- 结合附件内容、本轮提问和对话上下文理解意图。
- 发送前可预览或移除附件，聊天历史不持久保存原始附件数据。

## 1.2.0 (2026-10-24)

### New Features

- Manage shared work memory from the assistant, with candidate review, source explanations, corrections and forgetting previews.
- Set shared source ranges and separately authorize memory extraction and local transcript synchronization.
- Publish Wiki topics automatically with linked sources, browse the graph and retry failed topics individually.
- Track local to-dos as open, doing, done or cancelled, with a visible change history.

### Fixed

- Preserve chat drafts and memory-file drafts when navigating away and returning.
- Recheck source authorization before supplying local knowledge or MCP results to the assistant.
- Keep forgotten sources available for manual browsing while blocking their automatic AI use.

### Improvements

- Start the new shared memory system with an empty data space. Existing memory is not imported.
- Enable cloud-dependent features only when the deployed service advertises the required capabilities.

### 新功能

- 从助手进入共用记忆管理，审阅候选、查看来源解释、纠正记忆，并预览遗忘范围。
- 设置账号共享的来源范围，分别授权记忆提取和本地转写文本同步。
- Wiki 专题自动发布并保留来源，可浏览知识图谱、单独重试失败专题。
- 本地待办支持未开始、进行中、已完成和已取消四种状态，并保留变更历史。

### 错误修复

- 离开页面再返回时保留聊天草稿、记忆文件草稿及文件选择。
- 本地知识和 MCP 结果交给助手前重新检查来源授权。
- 遗忘后保留来源和 Wiki 的人工浏览能力，同时阻断相关内容的自动 AI 使用。

### 改进

- 新版共用记忆使用空白数据空间，不导入旧版记忆。
- 云端相关功能仅在服务声明具备所需能力时启用。

## 1.1.16 (2026-10-21)

### New Features

- Read, create and edit Markdown memory shared with Lynclaw chat, including a memory overview, long-term notes and existing chat memories.
- Keep offline edits on this device, sync them after reconnecting and retain drafts when cloud changes conflict.
- Manage meeting memory, Wiki pages and source settings from the Memory page, with Beta labels and access controls.
- Explore a knowledge graph of projects, topics, goals, Wiki pages and meeting sources; automatically discover and track changes with source citations.
- Read Wiki pages and meeting notes beside the linked graph, with a shared note sidebar and adjustable reading width.
- Review generated Wiki candidates before publishing and query authorized local meeting knowledge with the assistant.

### Fixed

- Process only new or changed sources, reuse completed Wiki batches and avoid repeating unchanged project status sections.
- Hide completed Wiki progress cards and keep failed topics visible with a specific reason, a direct link and a targeted retry.
- Keep existing graph nodes visible during background progress updates and show loading or failure states when graph data is unavailable.
- Open the configured local knowledge folder through the native desktop command and let ready meetings proceed while unavailable recordings are skipped.
- Preserve source citations across Wiki batches and exclude generated markup from discovery input.
- Reuse same-name topics and repair existing duplicates automatically, preserving published content, candidates, review history and old links.
- Reuse existing local meeting files before downloading missing content, with a separate action to check cloud updates.
- Preserve existing vectors when saving unchanged embedding settings, and only index missing or changed sources.
- Restore screenshot previews and recovery guidance on Windows.

### 新功能

- 在程序中查看、新建和修改与 Lynclaw 聊天共用的 Markdown 记忆，包括记忆概览、长期笔记和已有聊天记忆。
- 离线修改先保存在本机，恢复连接后同步；云端冲突时保留草稿，旧版本地会议记忆单独保留。
- 「记忆」页面集中管理会议记忆、Wiki 和来源设置，统一标注 Beta 并控制功能入口。
- 新增知识图谱，查看项目、专题、目标、Wiki 页面与会议来源的关系，自动发现并跟踪变化，保留来源依据。
- Wiki 与知识图谱合并展示，使用同一笔记侧边栏，左侧阅读对应内容、右侧查看关联，支持调整阅读宽度。
- Wiki 生成候选内容后经审阅发布，小灵助手可查询已授权的本地会议知识。

### 错误修复

- 仅处理新增或变更资料，复用已完成的 Wiki 批次，避免重复生成相同项目状态。
- 整理完成后隐藏进度卡片；失败专题显示具体原因、直达入口和单独重试按钮。
- 后台进度刷新时保留已有图谱节点，数据尚未就绪或读取失败时显示明确状态。
- 修复本地知识库「打开文件夹」失败；待转写、同步失败的记录不再阻塞已就绪资料的整理。
- 保留跨批次整理的来源引用，自动发现时过滤生成页面中的标记内容。
- 同名专题自动复用并修复已有重复，保留发布内容、候选稿、审阅历史和旧链接。
- 优先复用已有本地会议文件，仅下载缺失正文，单独提供「检查云端更新」操作。
- 保存相同向量模型配置时复用已有索引，仅为缺失或变更的资料计算向量。
- 修复 Windows 截图预览，补充加载失败和重拍恢复提示。

## 1.1.15 (2026-10-17)

### New Features

- Run FunASR transcription with a native GGUF runtime on macOS and Windows, with SenseVoice and optional Fun-ASR-Nano models.
- Choose the spoken language for a local transcription import; Chinese defaults keep SenseVoice on the intended language.
- Answer assistant confirmation cards directly in the conversation and retain the selected answer in chat history.

### Fixed

- Validate WeChat login callbacks against the server-provided authorization configuration and show clearer guidance for accounts already linked to a phone number.
- Upload problem-report screenshots through temporary upload slots while keeping issue-tracker credentials on the server.
- Preserve local-media error responses so unavailable audio files can be distinguished from connection failures.
- Include and verify every required transcription runtime binary in release archives, and complete missing WeChat translations.

### Improvements

- Remove the NewView recording-card integration and its device page. Microphone and system-audio recording remain available.
- Update the client license to AGPL-3.0-only and clarify the license boundaries in the repository notices.

### 新功能

- macOS 与 Windows 的 FunASR 本地转写改用原生 GGUF 运行时，支持 SenseVoice 和可选的 Fun-ASR-Nano 模型。
- 导入音频时可选择本地转写语种，中文默认配置会固定 SenseVoice 识别语言。
- 助手确认卡片直接显示在对话中，选择结果保留在聊天记录里。

### 错误修复

- 微信登录使用服务端下发的授权配置校验回调，手机号已绑定账号时提供更明确的提示。
- 问题报告截图改用临时上传槽位直传，问题跟踪服务凭证仅保留在服务端。
- 补全本地媒体错误响应，便于区分音频文件不可用和连接失败。
- 发布时逐项校验转写运行时文件，补齐微信登录缺失的多语言文案。

### 改进

- 移除 NewView 录音卡集成及设备页面；麦克风与系统声音录制继续可用。
- 客户端许可更新为 AGPL-3.0-only，并在仓库声明中明确许可范围。

## 1.1.14 (2026-10-15)

### New Features

- Sign in with WeChat: scan a QR code on the login page to sign in, or link WeChat to an existing account from the login screen.
- Revamped "Report a Problem": the app captures a screenshot of itself automatically (compressed as JPEG) and submissions are filed directly to our issue tracker with the description, environment info and recent app logs attached — no browser detour.
- Cloud chat answers now stream over server-sent events (with polling fallback), so replies start faster and progress survives flaky connections.

### 新功能

- 支持微信扫码登录：在登录页扫码即可登录，也可在登录页将微信绑定到已有账号。
- 「报告问题」全新改版：自动截取应用窗口截图（JPEG 压缩），提交后直达问题跟踪仓库并自动附上环境信息与最近日志，无需跳转浏览器。
- 云端聊天切换为 SSE 流式传输（保留轮询回退），回复出字更快，弱网更稳。

## 1.1.13 (2026-10-12)

### New Features

- Show assistant submission, processing, tool progress and elapsed waiting time immediately, while preserving streamed typewriter replies.
- Add a per-account personal-context inbox switch in Settings, disabled by default; enabling it exposes the inbox in the notification center.
- Add the local desktop MCP host and assistant model selection.

### Fixed

- Prevent a macOS startup crash after an upgrade when the launcher closes stdout and stderr; logging now tolerates write failures and panic diagnostics avoid recursive logging.
- Render successful assistant replies as Markdown; show errors separately without coloring a normal reply red. Preserve partial replies on failures and correctly mark failed tools.
- Keep polling progress after the server event window rolls over, and apply stop/deadline handling throughout submission and polling.
- Back off failed inbox polling and skip inbox synchronization while the setting is disabled.

### 新功能

- 小灵助手即时显示提交、处理及工具进度和等待时长，保留正文打字机流式输出。
- 设置中增加按账号保存的个人上下文收件箱开关，默认关闭；开启后可从通知中心查看。
- 增加桌面端本地 MCP 服务和助手模型选择。

### 错误修复

- 修复 macOS 从旧版本升级后首次启动时，启动器关闭标准输出和错误输出引起的闪退；日志写入失败不再触发递归崩溃。
- AI 正常回复按 Markdown 显示，错误信息独立提示；失败时保留已有回复，并正确标记失败工具。
- 修复进度事件滚动后客户端停止更新的问题，提交和轮询均支持停止及等待截止时间。
- 收件箱关闭时停止轮询和同步，获取失败时自动延长重试间隔。

## 1.1.12 (2026-10-10)

### New Features

- Connect the Xiaoling assistant straight to the CloudBase-hosted AI service by default on every environment — no gateway hop — and simplify the assistant server setting to CloudBase direct or a custom URL.
- Serve the assistant and inspiration cloud sync from their CloudBase default domains, with automatic migration of previously saved addresses.

### Fixed

- Standardize phone sign-in verification codes at 6 digits and drop the legacy 4-digit input handling.

### 新功能

- 小灵助手在所有环境默认直连 CloudBase 上的 AI 服务，不再经网关中转；助手服务器设置简化为「CloudBase 直连」与自定义地址两项。
- 小灵助手与灵感云同步统一切换到 CloudBase 默认域名，历史保存的旧地址自动迁移。

### 错误修复

- 手机登录验证码统一为 6 位，移除 4 位码的兼容输入逻辑。

## 1.1.11 (2026-10-09)

### New Features

- Add WorkBuddy Cloud to the desktop AI assistant, with independent conversations, streaming replies, follow-up questions, conversation history and cloud artifact previews.
- Run local audio imports in the background, show transcription progress in notes, and notify completion or failure across pages. Offer cloud upload when the account has the required membership entitlement.

### Fixed

- Fix WorkBuddy cloud connection setup, authorization scopes, reply completion and stopping; allow resetting the displayed authorization state before reconnecting.
- Prevent duplicate local transcription jobs while checking configuration and installed models.
- Keep Windows audio device callbacks alive across device changes and select the VibeVoice executable that supports the streaming protocol.
- Show useful FFmpeg diagnostics when audio export fails, bound diagnostic memory use, and clean up failed or cancelled output files.

### 新功能

- 桌面 AI 助手接入 WorkBuddy 云端，支持独立会话、流式回复、连续追问、会话历史和云端产物预览。
- 本地音频导入改为后台转写，笔记中显示转写进度，切换页面后仍可收到完成或失败通知；拥有对应会员权益的账号可选择云端上传。

### 错误修复

- 修复 WorkBuddy 云端连接、授权权限、回复结束和停止操作；支持重置显示的授权状态后重新连接。
- 防止检查转写配置和已安装模型时重复创建本地转写任务。
- 修复 Windows 切换音频设备时的回调对象生命周期，并选用支持流式协议的 VibeVoice 可执行文件。
- 音频导出失败时显示有效的 FFmpeg 错误详情，限制诊断日志占用，并清理失败或取消的输出文件。

## 1.1.10 (2026-10-09)

### Fixed

- Fixed cross-device sync for Records (quick notes): a note created on one computer now shows up on the other after opening the Records page. The cloud pull step was silently discarding incoming changes — uploading was never affected.

### 错误修复

- 修复「记录」跨设备同步：在一台电脑新建的记录，另一台打开记录页即可看到。此前云端拉取步骤会静默丢弃变更，上传一直正常。

## 1.1.9 (2026-10-08)

### Fixed

- Internal maintenance release: refinements around the sign-in page and day-to-day housekeeping, with no changes to normal sign-in or update behavior.

### 错误修复

- 内部维护版本：登录页相关细节优化与日常维护，正常登录与更新行为均无变化。

## 1.1.8 (2026-10-07)

### New Features

- Feishu joins the Connections section as a self-serve row: one authorization binds the account and covers calendar sync/notify, task export and docs exports inline, with a guided setup dialog on first connect. Connections is now split by edition — domestic platforms render as one row per platform, international services keep their per-service groups (dev builds can flip either view).
- Inspirations sync to the cloud for the first time: notes and images written on desktop now back up to the user's Lynse Memory account space, with per-note AI-context consent on by default and an editable opt-out, so the assistant can recall them without ever publishing them anywhere else. The sync engine is account-partitioned, journals pending operations offline and re-uploads media through signed links.
- The assistant's personal-context inbox ships on desktop: a notification-center feed of account-isolated, evidence-cited goal previews and follow-ups pulled from the user's own meetings and (now) inspirations, with snooze/dismiss and a display quota so it stays quiet by design.
- Chat supports attachment cards with lazy signed download links, and the assistant backend address is configurable in settings (follow the main server, pin the dedicated CloudRun service, or enter a custom origin).
- Distribution moves from TestFlight to the website: new installs come from the download page and updates arrive in-app. Sandbox (TestFlight) builds are now steered to the website for a one-time manual reinstall instead of an update that could never apply.

### Fixed

- The update channel now serves from dl.lynse.cn, the custom domain bound to the same CloudBase hosting (the long tcloudbaseapp.com address stays as a fallback); release mirroring, repair jobs and the daily staleness check all publish to it.
- The inspiration cloud endpoint now points at the current lynse-memory service instead of the pending-retirement one.
- Chat errors are surfaced honestly: a backend 503 no longer masquerades as "server busy", backend detail text passes through, and a failed identity check asks for re-login instead of retrying forever.
- Native ffmpeg is bundled with the audio editor so export does not depend on a system copy.

### 新功能

- 飞书接入「连接」设置：一次授权完成绑定，日历同步/提醒、任务导出、文档导出在同一行内管理，首次连接有引导设置。连接页按版本拆分——国内平台一行一平台，国际服务保持分组展示。
- 灵感首次支持云同步：桌面记录的图文备份到用户的 Lynse Memory 账号空间，每条灵感默认参与 AI 上下文召回且可单独关闭；同步引擎按账号隔离、离线操作有日志续传、媒体走签名链路上传。
- 助手的个人上下文收件箱上线桌面端：通知中心里展示按账号隔离、带证据引用的目标预览与跟进建议（来源含会议与灵感），支持稍后/忽略，并带展示配额保持克制。
- 聊天支持附件卡片与懒签名下载链接；助手后端地址可在设置中配置（跟随主服务 / 指定云托管服务 / 自定义地址）。
- 分发渠道从 TestFlight 切换为官网直发：新用户从下载页安装，老用户应用内升级；沙盒（TestFlight）构建改为引导到官网手动重装一次。

### 错误修复

- 更新通道切换到自定义域名 dl.lynse.cn（同一 CloudBase 托管，原长域名保留兜底）；发版镜像、修复任务与每日巡检同步发布到新地址。
- 灵感云同步端点从待退役的旧服务切换到现役 lynse-memory 服务。
- 聊天报错如实透出：后端 503 不再统一显示「人太多」，后端 detail 文案直达用户，身份校验失败提示重新登录而不是无限重试。
- 音频编辑器内置原生 ffmpeg，导出不再依赖系统安装。

## 1.1.7 (2026-10-04)

### New Features

- The Connections section ships on desktop: a single place to browse the third-party services Lynse will integrate with, with per-service permission scopes and a connect flow. The UI goes live first; the backend link-up rolls out next.
- Voiceprints work on Windows too: the sherpa-onnx venv is now located through the platform's own layout (`Scripts\python.exe` instead of the POSIX `bin/python`), dependencies install through `python -m pip`, and the interpreter probe accepts the names Windows actually provides (`python`, `py`).
- VibeVoice-ASR-BitNet 1.5B (Microsoft, MIT) is now available on Windows: the `vibeasr` sidecar ships in the shared runtime statically linked (no MinGW runtime DLLs needed), the model card joins the plugin community with pinned sizes and SHA-256, and the engine is selectable in STT settings outside macOS. Verified end-to-end on Windows (speech → transcript via the streaming protocol).
- Downloaded model files are now verified against pinned SHA-256 digests (previously only the voiceprint model was pinned), and model sizes in the catalog match the real artifacts byte-for-byte, so download progress is exact.

### Fixed

- The in-app update channel is repaired. The served update manifest had been stuck at 1.1.0 since the CloudBase mirror job was accidentally dropped, so 1.1.5 and 1.1.6 never reached installed clients. Releases mirror to CloudBase again, the release pipeline now verifies the live manifest after publishing (and fails loudly when the mirror is missing), and a daily check watches for the manifest trailing the newest tag. Clients from any recent version pick up this release on their next update check.
- Startup crashes are no longer silent. The panic logger now installs after the file log backend exists, so panics during plugin init, tray setup or window creation land in the daily log file instead of the app just vanishing (the "Lynse quits itself" report shape on Windows).
- Guarded Tauri's non-idempotent event unlisten, so component cleanups that race their own listener teardown (unmount before the listen resolves, StrictMode double-mount) no longer throw unhandled rejections or leak native event handlers.
- On Windows the app drew its own 34px bar *under* the native title bar, leaving a dead strip across the top. Windows now runs frameless (`tauri.windows.conf.json` sets `decorations: false`) so that bar *is* the title bar — it carries minimize/maximize/close on its right edge, and the sign-in window gets the same buttons since it has no title bar of its own. macOS layout is untouched.
- Windows offline Whisper transcription failed with "无法读取 Whisper 输出": newer whisper-cli builds write their JSON next to the input file (`input.wav.json`) instead of the `-of` base (`whisper-output.json`). The adapter now accepts both layouts. Verified end-to-end on Windows via real UI-driven transcription (model download → SHA-256 check → transcript persisted).
- Model and runtime downloads no longer fail SHA-256 verification on Chinese-locale Windows: certutil's localized output header ("SHA256 的 … 哈希:") was being parsed as the digest. The parser now scans for the 64-hex-digit token, which is locale-independent.

### 新功能

- 桌面端全新「Connections（集成连接）」区块上线：一个入口浏览 Lynse 将接入的第三方服务，展示每项服务的权限范围和连接流程。本期界面先行，后端联通随后跟上。
- Windows 也支持声纹了：sherpa-onnx venv 改为按 Windows 平台自身布局定位（`Scripts\python.exe` 取代 POSIX 的 `bin/python`），依赖通过 `python -m pip` 安装，解释器探测接受 Windows 实际提供的名称（`python`、`py`）。
- Windows 上可用 VibeVoice-ASR-BitNet 1.5B（微软，MIT 协议）：`vibeasr` sidecar 以静态链接方式随共享运行时发布（无需 MinGW 运行时 DLL），模型卡进入插件社区（固定大小与 SHA-256），非 macOS 平台可在转写设置中选择该引擎。已在 Windows 端到端实测（语音 → 流式协议转写）。
- 下载的模型文件现在全部校验固定 SHA-256（此前只有声纹模型校验），目录中的模型大小与真实产物逐字节一致，下载进度因此精确。

### 错误修复

- 应用内更新通道已修复：CloudBase 镜像任务此前被误删，线上更新清单一直停留在 1.1.0，1.1.5 和 1.1.6 从未推送给已安装用户。现在发版会重新镜像到 CloudBase，发版流水线在发布后校验线上清单（镜像缺失时直接失败），并有每日巡检盯住清单落后。任意近期版本的客户端下次检查更新即可收到本版本。
- 启动期崩溃不再无声无息：panic 记录器现在等文件日志后端就绪后才安装，插件初始化、托盘创建、窗口创建阶段的崩溃都能写入每日日志文件，而不是应用直接消失（Windows 上「Lynse 自己退出」类反馈的根因）。
- 修复 Tauri 事件 unlisten 不幂等的问题：组件卸载与监听清理竞态（listen 未返回就卸载、StrictMode 双挂载）不再抛出未处理 rejection，也不再泄漏原生事件处理器。
- Windows 上应用自绘的 34px 条画在原生标题栏下方，顶部留下一条死区。现在 Windows 以无边框运行（`tauri.windows.conf.json` 设 `decorations: false`），该条就是标题栏——右缘带最小化/最大化/关闭按钮，登录窗同样带这三个按钮（它没有系统标题栏）。macOS 布局不受影响。
- Windows 离线 Whisper 转写报「无法读取 Whisper 输出」：新版 whisper-cli 把 JSON 写在输入文件旁（`input.wav.json`）而不是 `-of` 指定的基名（`whisper-output.json`）。适配器现在两种布局都接受。已在 Windows 通过真实 UI 驱动转写端到端验证（模型下载 → SHA-256 校验 → 转写持久化）。
- 中文系统的 Windows 上模型与运行时下载不再因 SHA-256 校验失败：certutil 本地化输出的表头（「SHA256 的 … 哈希：」）曾被当成摘要解析。解析器现在扫描 64 位十六进制 token，与系统语言无关。

## 1.1.6 (2026-10-02)

### New Features

- Voiceprint engine rebuilt on sherpa-onnx with the 3D-Speaker CAM++ model (Apache-2.0, safe for commercial use): a ~28 MB download from the STT settings replaces the old bundled engine, and matching now runs in a lightweight environment without the heavy transcription stack.
- The sign-in window is redesigned as a compact welcome screen with a 1:1 split layout and an illustration card, returning to the dashboard size after signing in.

### Improvements

- Voiceprints enrolled with an earlier engine no longer participate in matching; they stay listed with their engine badge and a hint to re-save them from the original transcript.
- The onboarding page adapts to narrower windows (900 px breakpoint) with a smaller logo.

## 1.1.5 (2026-10-02)

### New Features

- First-launch permission onboarding: after signing in, a guided page walks through microphone and transcription permissions once, can open the macOS privacy pane directly when something is denied, and never shows again once done.
- While a recording or live-transcription session is running, the title bar shows a floating pill with the session title, timer, and pause/stop controls; page titles pad out of its way.
- Chat attachments: images open in a zoomable viewer, and any attachment can be saved to the Downloads folder through the native save dialog.
- List queries (notes, files, meetings) are cached locally and restored instantly on return visits; the cache is cleared on sign-out.
- On a note page, opening the AI chat panel now collapses the list to give it room, and closing the panel restores the list (unless it was collapsed manually).

### Fixed

- "Insert into note" from chat now verifies the target note exists on the signed-in server before filing, names it in the success toast, and keeps the assistant pinned to the backend its session was created on — no more silent "success" into a note that isn't there.
- Entering the notes page always refetches notes and folders so stale lists can't linger.
- Numbered lists in replies no longer trigger the option picker: the choice modal only opens when the text actually reads as a menu.

### Improvements

- The AI assistant now connects to the new backend service endpoint for improved reliability.

## 1.1.4(2) (2026-09-28)

### Fixed

- Fixed adding a to-do item to the system calendar: the desktop bridge passed snake_case argument names, which Tauri rejected as `missing required key todoId`.

## 1.1.4 (2026-09-28)

### Fixed

- Fixed a memory leak in the Markdown note editor: an editor instance created asynchronously was left alive when the editor unmounted.

## 1.1.3 (2026-09-27)

### New Features

- The appearance settings are rebuilt around three simple choices: theme preview cards (system / light / dark), a theme preset — Lynse, Linear, or Notion — that restyles surfaces in both light and dark modes at once, and a single accent color (quick swatches, a color picker, or a hex value). Picking Lynse again resets everything; an accent override recolors buttons, links, highlights and the sidebar selection while the preset's surfaces stay.
- AI assistant replies can be inserted into a note with one click.
- Local transcription gains a MECT-B2 voiceprint engine, with model download and switching in the STT settings.

### Fixed

- Dark Linear/Notion presets no longer paint an opaque sidebar over the macOS vibrancy frost — the rail dissolves into the frosted material like the default dark theme.

### Improvements

- Build channels are restructured to official/debug, and the runtime archives and update feeds now use CloudBase static hosting as the primary source (GitHub remains a fallback for older tags). The "new version" fallback link points at www.lynse.cn.
## 1.1.1 (2026-09-27)

### New Features

- 聊天回复支持附件：图片卡片（全屏查看、下载、转发）与 PDF 文件卡片。过期的下载链接会在打开前重新签名，不再出现点开后链接已失效的情况。
- AI 助手可以配置独立的后端地址，常规业务请求不受影响。

### Improvements

- 流式回答不会再闪出半个 emoji 或把英文单词截断——打字机切片现在对齐到字符与单词边界。
- 流式输出时活跃会话的状态写入合并为一次更新，每帧的渲染开销明显下降。
- 侧边栏收窄，macOS 红绿灯间距与位置随之调整；首页隐藏滚动条。

### Fixed

- 录音保存到云不再依赖云存储桶对桌面端跨域（CORS）的放行配置：音频由应用原生层签名后直传，失败时日志会记录上传地址与云端返回的具体内容。
- 上传失败现在会指明是三步中的哪一步（创建占位 / 获取上传凭证 / 通知上传完成）以及服务端返回码，不再只显示一句「系统繁忙」。
- 在笔记列表里删除本地录音后，该行不再残留在列表中；删除失败也会显示原因，而不是看起来毫无反应。
- 删除本地录音会一并清理它在磁盘上的音频目录，不再留下孤立的 WAV 文件。

## 1.1.0 (2026-09-23)

### New Features

- Recordings can now be saved straight to the cloud. Choosing 保存到云 uploads the finished recording directly to cloud storage — the app fetches short-lived STS credentials and pushes the audio itself, so the bytes never detour through the API server — then kicks off server-side transcription and summarization as usual. The recording's start time travels with the upload, so the cloud file list sorts by when the meeting actually happened.
- A failed cloud upload no longer strands a recording locally forever. The note's detail panel gains an 上传到云 action that re-runs the upload against the same cloud record — retrying never duplicates the file, and a successful retry cleans up the local cache as usual.

### Fixed

- Crash-recovered recordings could fail to open or upload: a capture sidecar killed mid-write left track files with zeroed or missing WAV headers. Headers are now rebuilt from a frozen per-track format table, so every reader (mixdown, per-track picker, reprocessing, playback) sees the real audio again.
- Clearing the local recordings cache no longer deletes the audio behind saved recordings — only session directories that never produced a note are removed, and pending cloud uploads keep their source file.
- Tray "start recording" failures (permission denied, no audio device, capture engine error) now surface as a toast instead of reading as a dead click. The crash-recovery prompt stays dismissed for the rest of the app run once closed, and a failed recovery attempt re-prompts instead of silently retiring the stranded audio.

## 1.0.8 (2026-09-21)

### New Features

- Windows local transcription gets a GPU path: the whisper engine ships with a Vulkan-enabled runtime archive (vulkan-1.dll included), the default local STT engine is now chosen per platform, and whisper models are installable from the plugin marketplace.
- The Settings card shows the WorkBuddy profile (nickname and avatar, first-letter placeholder when no avatar is set). WorkBuddy OpenAPI traffic now runs through the desktop relay — the endpoint returns no CORS headers, so webview calls could never reach it directly.

### Fixed

- Windows: the app could quit by itself mid-recording. When every webview window was destroyed at once (a WebView2 browser-process crash does exactly that), Tauri exited the process silently and the recording died with it. An active recording now blocks that exit and re-creates the island window as the on-screen control surface; a second app launch focuses the running instance instead of stacking another hidden process, and window-destroy/exit events are logged so any recurrence is diagnosable from the log file.
- Windows: the sidebar's top padding no longer reserves space for the macOS traffic lights it does not have.

## 1.0.7 (2026-09-20)

### Fixed

- Windows: the recording island (capsule and expanded transcript drawer) was see-through — the translucent surface assumes a native frosted material that only exists on macOS, and without it the desktop showed straight through with no blur. The surface now falls back to a near-opaque card whenever the native material is absent.

## 1.0.6 (2026-09-20)

### New Features

- WorkBuddy joins the chat page. The assistant picker at the top now reads 小灵助手 and switches to Work buddy, and the conversation runs through your authorized WorkBuddy account — ask it for a document and it arrives as an attachment in the reply. When authorization is missing, the chat itself walks you through it instead of sending you to settings.
- The About page shows what's new: the published release notes are read from the update source (CloudBase) and displayed next to the version, so checking for updates also tells you what you would be getting.

### Improvements

- Live translation switches to the qwen3.8-livetranslate-flash-realtime model; older sessions keep working through the migration, and a toast confirms which engine is actually serving the session.
- The voice-enhancement control on the recording page is a real switch now, with a slash-marked icon for the off state instead of a caption toggle.

### Fixed

- Windows: the About and Feedback windows that sometimes failed to appear now surface an error toast and fall back to the in-app dialog / feedback board instead of doing nothing.
- Windows: the recording island anchors above the taskbar and grows upward — capsule at the bottom edge, live transcript unfolding above it, mirroring the macOS layout.
- Live translation reports capture-layer failures (missing microphone, wedged engine) as a toast before recording starts, so the reason is visible rather than buried in the corner alert.
- Windows capture logging gained step markers (probe results, track writers opened) so a start that hangs on one machine can be told apart from a start that fails.

## 1.0.5 (2026-09-20)

### New Features

- Playback audio is a real master now. Each recording writes `master.wav` — 48 kHz stereo, the echo-cancelled microphone folded into the system audio at unity gain with the voice centred — and it is what playback and upload use. The 16 kHz tracks go back to what they were always meant to be: input for recognition only, not something you listen to.
- Speech enhancement on the microphone path (WebRTC noise suppression + high-pass), reached from a switch beside the start-recording line. Off by default, because archiving faithfully was judged more useful than archiving quietly: mild suppression measures ≈13.8 dB less noise floor for ≈2.8 dB of near-end level, aggressive ≈19.7 dB for ≈3.8 dB. The raw tracks are never touched by it, so a recording can be reprocessed with enhancement off afterwards. Applies to the microphone only — system audio is a digital source and suppression would only damage it.
- The microphone is captured through the same Core Audio path as the system's own recorder (via `AVAudioEngine`); ScreenCaptureKit keeps just the system audio. The old capture route stays reachable behind `--mic-sck` for A/B comparison on one machine.
- Plugin architecture: engines and integrations register through a plugin host with install/enable lifecycle hooks and migrations, surfaced in a community section of settings — including model cards that refuse to delete a model the default engine still references.
- Local transcription grows three routes: the MOSS engine on MLX, a WhisperX engine, and Tencent Cloud real-time recognition as a streaming provider. WorkBuddy joins the sign-in methods.
- Dual-channel echo-cancelled recording is in place on both platforms (raw 48 kHz tracks + a processed recognition track, with a `tracks.json` manifest that Windows and macOS read the same way).

### Improvements

- Echo cancellation defaults to off on macOS (`LYNSE_AEC=1` to enable) until it passes a listening acceptance: measured against silent system audio it removed only ~1 dB of echo while leaving processing artefacts in the archive, and the capture without it showed zero clipping, no impulse events and a self-consistent timeline.
- MOSS-on-MLX transcription runs chunked prefill and batched audio-tower forward passes, which is what makes long recordings fit in memory; generation reports per-token progress instead of going quiet.

### Fixed

- Every single-microphone recording used to crash on finalize, so its WAV header was never written back and the file played as an unknown length. The gap arithmetic that trapped has been replaced with a real sequential-append interface, and absurd timestamps are now treated as callback jitter rather than as licence to pad in gigabytes of silence.
- Card recordings decoded their Opus payload against a 20 ms buffer while devices negotiate 40 ms, so every packet failed to decode and became silence — the upload "succeeded" with empty content. The decode buffer covers 120 ms.
- WAV reading walks the chunk list instead of assuming a 44-byte header, and tracks declared length separately from on-disk length, so a header left with a zero-length data section (killed mid-finalize) self-heals before persist and before offline reprocessing. Raw tracks are covered too — they were the case where reprocessing failed *after* deleting the finished output.
- Cloud sync keeps the raw tracks and the master and clears only the 16 kHz recognition tracks, instead of deleting the 48 kHz audio along with any chance to reprocess.
- Windows: switching echo cancellation off no longer panics looking for `mic_raw.wav` and no longer leaves `mic.wav` open but unwritten.
- The audio editor stops upsampling 16 kHz sources to 44.1 kHz.
- Recording no longer silently attaches recognition: opening the Dynamic Island drawer no longer switches the session to live, the recording page starts capture before minting credentials, and an unreachable provider is now a toast rather than an empty meeting.
- Interpolation placeholders in every locale were corrected to the `{{ }}` form, so counted and named strings stop rendering their placeholders.

## 1.0.4 (2026-09-14)

### New Features

- Sign-in options and a redesigned login page: phone with SMS code, QR code, and WeChat. The API configuration page replaced a hand-typed server URL with a test/production preset selection that applies to the running session and persists.
- Feishu (Lark) bot integration: long-connection setup with read/write config, start/stop and a connection test; answers stream into cards as a typewriter effect, and a one-click reset clears the secret and restores defaults so the bot can be re-registered. The app secret is kept in secure storage.
- An audio editing page: cut, merge and silence removal, with export able to overwrite the original recording.
- Storage management, to see what is on disk and open the storage location directly.
- Qwen3-ASR on MLX becomes the default local transcription engine, installed into the MLX environment on first use; note, audio and capture content converge on one storage root with a migration for existing data.
- A help-and-feedback window in the app, in all five languages.
- Theme follows the system by default and the native window appearance is kept in sync; gateway `{ code, msg }` error wrappers are decoded into readable messages instead of raw payloads.

### Improvements

- In-app updates and the STT runtime archives are served from Tencent CloudBase static hosting with GitHub Releases as fallback, because GitHub downloads are blocked or throttled from mainland China; the release workflow mirrors both to CloudBase and rewrites `latest.json`.
- An API-key login entry is available in development builds only, and the endpoint fallback chain is saved address → build-time environment → production default.
- A recording session with no transcript text is saved as `recorded` rather than being mislabelled as finished.
- Bot events were folded into one channel event stream with a `reason` alongside each status; live-transcription playback files are named by the time the recording ended.

### Fixed

- macOS App Store signing: nested executables are signed with stable identifiers and the audio-capture helper gets `app-sandbox` + `inherit`, so the sandboxed build launches.
- Build-number parsing is hardened so a corrupted plist cannot leak XML into the interface, and the screen-recording / system-audio usage descriptions match macOS 15+.

## 1.0.3 (2026-09-10)

### New Features

- Meeting auto-record: a platform meeting detector (macOS and Windows) starts a recording when a meeting starts, configured from a settings card.
- QR-code sign-in, global search across the library, and a weather card on the home page.
- A Playwright end-to-end suite with a mock server and scripted scenarios covering chat, navigation and recording flows.

### Improvements

- The chat transport and chat store were reworked around multi-turn history and streaming; the markdown vault mirror was extended accordingly.
- The Apple build number is decoupled from the version string — decimal and auto-incremented.

### Fixed

- Mind-map images render again in summaries (a bogus URI scheme was stripped and the markdown image syntax dropped); summary content padding tightened.

## 1.0.0 (2026-09-09)

### New Features

- An editorial typography system for notes and summaries, with switchable themes.
- A frosted-glass float dock that keeps transport controls available while the window is hidden.
- The desktop app moves from 0.x to 1.x versioning.

## 0.1.33 (2026-09-07)

### New Features

- Inspiration (灵感速记): saved cards are no longer read-only thumbnails — clicking one opens a detail sheet with the full text, tags, voice memo and every attachment, and from there you can **edit** the note: a Markdown editor for the text, tag chips, and a keep-list of images where you can delete existing ones (removed files are pruned from disk) or add new ones. **Delete** is available from the same sheet.
- Inspiration images open in a lightbox: click an image on a card and it opens full-screen with left/right paging (← / →) and Esc to close, instead of the click falling through to navigating into the note.
- Settings → About gained **Report an issue** and **View logs**. "Report an issue" opens GitHub with a pre-filled, structured bug report carrying the app version, platform, user agent and timestamp (the issue form itself moved from free-form Markdown to a required-field YAML template), so reports arrive reproducible; "View logs" reveals the log folder in Finder/Explorer for attaching evidence.

### Improvements

- Diagnostics now land in one persistent file. Everything written to `console.error` / `console.warn`, plus uncaught exceptions and unhandled promise rejections in the webview — including third-party library noise — is forwarded through `tauri-plugin-log` into the same file the Rust side writes, so a bug report only ever needs one folder. The bridge swallows its own failures instead of rethrowing them, so logging can never turn into an unhandled-rejection feedback loop.
- Rust panics are persisted too: the previous default hook wrote only to stderr, which is invisible for a packaged app launched from Finder. Log rotation keeps archived files so crash history survives post-mortem.
- The inspiration page is split into focused modules (card list, detail/edit sheet, lightbox, voice player, date formatting) instead of one large file.

### Fixed

- Voice-memo capture now builds on Windows: the `cpal::Stream` (deliberately `!Send`) is constructed inside the capture thread instead of being moved into `thread::spawn`, `cpal::Sample` is imported where `f32::from_sample` is used, and the `MutexGuard` is dropped before `.await` in `inspiration_voice_cancel` so the command future stays `Send`. macOS was unaffected; the Windows MSI build was broken by these since the feature landed.

## 0.1.32 (2026-09-06)

### New Features

- Update dialog: a single in-place update dialog now opens from every entry point — notification center, profile menu ("Check for updates"), sidebar, and settings — instead of routing through Settings → About. It shows what's new, then downloads, signature-verifies, installs and relaunches without leaving the page, with Later / Close / Retry actions (en / ja / zh).

### Improvements

- Recording waveform: the band scrolls at a continuous 62 px/s instead of jumping in 200 ms steps — a local clock extrapolates between the capture sidecar's updates (clamped, frozen while paused), the mic level is smoothed with a fast attack / slow release plus peak-hold, and canvas size, theme colours and the bar path are cached so no frame forces a layout read.
- Elapsed timer: the `MM:SS.cs` readout now ticks at display refresh rate (`SmoothTimer` writes the interpolated value straight to the DOM) instead of stuttering five times a second.
- Live transcript feed is memoized with stable callbacks, so the 5 Hz level/elapsed updates no longer re-render long transcripts.

## 0.1.31 (2026-09-06)

### New Features

- Recording page: the pure-recording stage is redesigned after the iOS Voice Memos / Huawei recorder UI — a time ruler over a full-width waveform band with a red centre playhead, a large `MM:SS.cs` centisecond timer, and a proper transport bar (bookmark · stop · pause) while recording. Bookmarks drop red markers on the waveform band floor and clear when the session ends; the waveform freezes while paused and truncates on restart.
- Chat: opening Chat from the sidebar now lands on the conversation the unread badge points at (latest unread, else the most recent) instead of a blank new-chat view, and chat notifications deep-link straight into their conversation.

### Improvements

- The notes audio player scrubber is restyled: neutral muted bars with a red playhead, replacing the previous primary-tinted look.

## 0.1.30 (2026-09-06)

### New Features

- Notes list: recordings whose transcription has finished but that you have not opened yet now show a small red dot (list and grid view). Opening the note clears it.
- In-app auto-update: the app now checks GitHub Releases for new versions and can download, signature-verify, install, and relaunch itself — no more manual download in the browser. Update prompts appear in the sidebar reminder card and the settings About tab, with live download progress. Clients on 0.1.29 or older still use the manual flow; from 0.1.30 on, upgrading is one click.
- Releases are now minisign-signed and published with an update manifest (latest.json) by CI on every version tag.

### Fixed

- Right-click → Delete on a recording in the notes list now also removes local (on-device) transcriptions; previously those deletes were sent to the cloud API with a local id and silently failed, so the row never disappeared. Delete failures now surface as a toast instead of doing nothing.

### Improvements

- The Inspiration and Devices features are temporarily hidden while they are being finished; they will return in a future release.


## 0.1.29 (2026-09-01)

### New Features

- Notes list: right-click a note (list or grid view) to delete it or move it to another group. The filter dropdown now shows each group's recording count, and the header keeps the current group's name and count visible while browsing.
- Transcription/summary completion now leaves a "《name》转写完成" entry in the notification center (Bell), so finishing pipelines are no longer signaled only by a fleeting toast — this covers the generate button, the summary dialog flows, and batch transcription from the file list.

### Fixed

- Un-transcribed recordings once again fill the content panel width in the notes page; previously the audio player and generate button collapsed into a narrow left column with a large blank area on the right (the panel sized itself to its content instead of stretching).
- The notes list now refreshes after generation, rename, delete, or move-to-group, so titles update instead of going stale until reload.
- Chat notifications from the AI assistant now carry the assistant's mascot avatar instead of a generic message icon, and blank conversation titles no longer render empty 《》 brackets.

### Improvements

- Profile dropdown: the membership row now shows remaining credits; removed the redundant "Check for Updates" item (startup auto-check, notification center, and the About tab already cover it).

## 0.1.28 (2026-08-31)

### Fixed
- Restore the AI-assistant (chat) icon unread badge. In 0.1.27 chat unread was folded into the Bell only, forcing an extra step to learn the assistant had replied; the chat icon now shows the total unseen reply count again, while the Bell stays the unified notification center.

### Improvements
- Version-update availability now also appears as an entry in the notification center (Bell drawer): an available update shows as a "New version available" item that opens the release page in your browser. The avatar upgrade-arrow cue is retained.

## 0.1.27 (2026-08-31)

### New Features

- Unified notification center: the Bell icon now shows an unread count badge (capped 99+) and opens a notification drawer with a scrollable list, "mark all as read", and deep links back to the source (recording / chat). Chat unread replies are aggregated into this center instead of a separate chat badge.
- Recording & transcription events (upload complete, saved locally) now persist as reviewable notifications instead of a toast that vanishes after a few seconds.
- Cloud-backed Todo list: todos now sync with lynse.ai (list / update / delete / clear-completed) and fall back to local storage when signed out.
- Maximized-window UX: double-click the title bar to maximize / restore; on very wide windows the reading column stays centered instead of stretching edge-to-edge.

### Improvements

- Rename the main 68px sidebar component `TencentMeetingSidebar` → `LynseSidebar` (it was never Tencent-meeting-specific).
- Recording-page empty state redesigned: lighter import / record cards with semantic icons and a calm animated waveform backdrop.
- i18n: add a scripted audit (`pnpm i18n:check`); settings modules (STT config, settings dialog) fully localized; fixed several bare i18n keys; replaced dark-mode-only hover backgrounds (`bg-white/[0.06]`) with theme-aware `hover:bg-accent` across the sidebar, file list, and user menu.
- CI: harden `fetch-sidecars.sh` for bash 3.2 on macOS (unblocks the release build).

## 0.1.26 (2026-08-31)

### New Features

- Add VibeVoice-ASR-BitNet (Microsoft, MIT) as a new local offline STT engine — a pure-CPU ggml engine supporting 7 languages (zh/en/fr/it/ko/pt/vi). It appears as "VibeVoice-ASR-BitNet（本地·CPU）" in the STT engine dropdown and downloads its two GGUF weights on first use.
- Notes list is now grouped by time — 今天 / 昨天 / 本周 / 本月 / 上个月, then by month — so recent recordings and notes are easy to scan.
- Add an "About" entry to the avatar dropdown that shows the current version at a glance; when a newer release is available, an upgrade-arrow badge appears on the avatar itself.
- Integrate the Qoder Cloud Agent chat (cloud-hosted agent backend) alongside recording-first local capture, plus a native macOS menu bar, tray, and live waveform.

### Improvements

- Remove the MOSS-Transcribe-Diarize offline engine: its hosted model weights (the `moss-transcribe-diarize-0.9b-q5_0.gguf` download URL) are no longer available, so the engine could not be installed. VibeVoice replaces it in the engine list and in the shared STT runtime (the `moss-transcribe` sidecar is replaced by `vibeasr`).
- Notes list now shows ALL files on first entry (previously it only showed uncategorized files).
- Notes list caches the last successful listing locally, eliminating the blank flash when you click refresh.
- Fix: the notes time-section header sometimes rendered the raw i18n key (`notes.time_thisMonth`) instead of a readable label.

## 0.1.25 (2026-08-19)

## 0.1.25 (2026-08-19)

### New Features

- Add date, recording duration, and recording type tags to the Notes list, including 会议录音 and 通话录音 labels.
- Add a draggable divider between the note list and note content, with keyboard controls and persisted width.

### Improvements

- Improve the Notes layout, startup window sizing, and metadata readability across desktop resolutions.

## 0.1.24 (2026-08-19)

### New Features

- Rename "记忆" (Memory) to "笔记" (Notes) across the sidebar, the zh/en/ja locales, and routing. The Notes page is the home for your meeting recordings and the notes attached to them.

### Improvements

- Reconnect the Notes page to the correct backend listing. It now calls `GET /api/business/file/timeRange/list` (the same endpoint `lynse meetings list` uses) instead of the generic all-files endpoint, so it shows your recordings and notes rather than every uploaded file. The "Recordings" tab also matches cloud audio/video files by MIME type, not just local transcriptions.
- Overhaul the live-translation transcript detail page and refine the floating dynamic-island and recording-complete dialog; remove the now-unused realtime-session completion call.
- Refine the workspace file list, sidebar, and dashboard layout, plus small tweaks to the settings dialog and web settings page.
- Remove the Feishu (飞书) account authorization feature — its OAuth flow, settings card, and the related Rust/permission wiring are gone.
- Repo hygiene: ignore local Python virtualenvs, Playwright CLI state, and AI-tooling state; stop tracking those accidentally-committed artifacts.

## 0.1.23 (2026-08-12)

### New Features

- Add Volcengine AST v4 as a real-time transcription provider, with credentials stored in the operating system keychain and results normalized into the existing live-segment pipeline.
- Unify recording and live transcription in one session page with pure recording, live transcription, and simultaneous translation modes, plus a real-time waveform and a completion dialog for saving the result.

### Improvements

- Redesign the shared dark interface around an Apple-inspired graphite palette with one restrained indigo accent, removing cyan/teal controls, decorative colour glows, and idle waveform motion while improving text and border contrast.
- Improve todo refresh and clear-completed feedback with visible progress states and automatic reconciliation with local storage.
- Refine the sidebar, live-translation controls, workspace empty states, recording actions, and AI assistant surfaces for a clearer visual hierarchy.

## 0.1.22 (2026-07-31)

### New Features

- Add switchable AI assistant IP avatars: five transparent-background GIF personas (Default / Star Hat / Top Hat / Bow / Beret) are bundled with the app; click the assistant avatar in the chat header, empty state, or chat page to cycle through them, and the new persona animates in from small to large on each switch.
- Add an AI assistant confirmation dialog (a2UI-style): when the assistant reply needs user confirmation, a clickable dialog pops up instead of requiring you to type "A/B/C". It supports the backend a2UI `type:"confirm"` protocol event directly, and also auto-detects a sequential option list (`A)` / `B)` / `C)` or `1.` / `2.` / `3.`) in the assistant's finished text to trigger the dialog; clicking an option sends it as the next message, while cancel closes the dialog without sending.

### Improvements

- Move the AI Assistant entry in the sidebar from the bottom Tools section to directly under Live Translation (always visible).
- Shrink the AI assistant avatar inside chat messages and align it to the first text line so it no longer dominates the message row.

### Fixed

- Remove the duplicate AI Assistant navigation entry that previously appeared both in the bottom Tools section and the workspace nav.

## 0.1.21 (2026-07-31)

### New Features

- Add a local offline transcription engine powered by Apple MLX (MLX-Whisper) on macOS with Apple Silicon. It appears as a new option in the STT engine dropdown alongside FunASR / Whisper / MOSS, runs fully on-device for faster and more power-efficient transcription, downloads its model weights on first use, and decodes audio with a bundled ffmpeg so it needs no shared STT runtime. On non-Apple-Silicon platforms it shows a clear prompt to switch back to FunASR / Whisper.
- Add Alibaba Cloud Qwen (DashScope `qwen3.5-livetranslate-flash-realtime`) as a selectable real-time translation engine, joining the existing iLiveData backend and iLiveData direct options.

### Improvements

- Real-time translation engine is now user-selectable (lynse_backend / ilivedata_direct / qwen) from a dropdown; real-time translation remains cloud-only and does not use local/offline MLX inference.

### Fixed

- Fix macOS "Load failed" when connecting to a plaintext `http://` backend: inject `NSAppTransportSecurity` / `NSAllowsArbitraryLoads` into the bundled `Info.plist` so the WKWebView is allowed to reach HTTP test servers (App Transport Security was silently blocking non-localhost plaintext requests).
- Change the default API base URL from the `http://119.97.160.133:10060` test server to the official HTTPS endpoint `https://api.lynse.cn` across the desktop settings dialog, settings page, and web proxy route.
- Fix AI chat markdown table rendering: the first column was pinned to 40 px (`first:w-10`) and cells were force-truncated, causing dates to collapse into "2...", headers to overflow and visually merge (e.g. "截止时间负责人"), and owner cells to disappear. Switched minimal-mode tables to auto-layout with `min-w-[100px]` per cell, `break-words` wrapping, and visible row/column borders.

## 0.1.20 (2026-07-28)

### New Features

- Add one-click Feishu (飞书) account authorization in the desktop settings page: opens the system browser for OAuth with PKCE and random state validation; the short-term user access token is stored in the OS Keychain and account display info is saved in the app data directory, with re-authorize and disconnect options
- Add live-translation quick controls to the system tray menu: start or pause real-time recording directly from the tray without opening the main window
- Improve the macOS system-audio permission flow: requesting system-audio permission now opens System Settings directly to the Screen & System Audio Recording section, and the audio-capture helper pre-checks microphone and screen-capture permissions before starting with clear Chinese error messages

### Improvements

- Permission status now includes a `system_audio_required` field; the live-translation start button checks both microphone and system-audio permissions before enabling
- The Swift audio-capture helper now uses the return value of `CGRequestScreenCaptureAccess()` to determine whether a restart is needed, instead of always returning `restartRequired = true`

### Fixed

- Fix the macOS audio-capture helper always reporting `restartRequired = true` regardless of whether screen-capture permission was actually granted

## 0.1.19 (2026-07-23)

### New Features

- Redesign the live-translation floating subtitle window with an Apple-style Liquid Glass look: translucent frosted-glass card with gradient fill, backdrop blur + saturation, thin specular rim highlight, and high-contrast dark text
- Add minimize-to-status-bar for the floating subtitle window: a hover-revealed button hides the window, and a new system tray icon (menu: 显示主窗口 / 显示实时字幕 / 退出) can bring it back

## 0.1.18 (2026-07-23)

### Fixed

- Fix live translation rendering the same spoken sentence as multiple duplicated dialog bubbles: each utterance now maps to a single segment, and the recognizer's rolling-buffer corrections (which are not always strict prefixes) refresh that bubble in place instead of spawning a new card

## 0.1.17 (2026-07-23)

### New Features

- Add real-time translation support on Windows (stage 1): capture the default microphone with cpal, resample to 16 kHz mono 16-bit PCM, and feed the existing cloud STT + translation + subtitle pipeline; system-audio loopback capture is planned for a later stage

### Improvements

- Enable the real live_translation module on Windows (previously a stub); isolate macOS-only Unix-socket, Swift sidecar, and process-signal code behind `cfg(target_os = "macos")`

## 0.1.16 (2026-07-22)

### New Features

- Show the software-update reminder under the username and membership in the sidebar, checked automatically on app launch

### Improvements

- Live translation real-time view shows the source text on top and the translation below, segmented by semantics; the backend now merges rolling-buffer updates into a single in-place refreshing segment instead of appending duplicate segments

### Fixed

- Shrink the desktop installer to ~6.4 MB by downloading the STT runtime on demand
- Fix Windows CI packaging so the Windows msi is produced (it was missing due to an MSYS tar path bug)

## 0.1.13 (2026-07-22)

### New Features

- Add real-time bilingual transcription and translation on macOS with separate microphone and system-audio streams, floating subtitles, pause/resume, and local recovery
- Add switchable live-translation providers, including test-only iLiveData direct client authentication with credentials stored in the operating system keychain

### Improvements

- Require macOS 15 for dual-stream capture and bundle the native audio-capture helper in the desktop installer
- Preserve API keys after failed connection attempts and display source and translated text in local transcription details
- Improve Markdown table sizing and truncation

### Fixed

- Hide internal meeting identifiers from assistant replies while preserving Markdown links
- Bundle the MOSS transcription engine and Windows FFmpeg as self-contained binaries, and validate sidecars before publishing installers
- Keep the macOS-only audio-capture helper from breaking Windows packaging

## 0.1.11 (2026-07-19)

### New Features

- Multi-engine local transcription: choose between FunASR, Whisper, and MOSS-Transcribe-Diarize as the local STT engine, with per-engine settings (Whisper model, CAM++ diarization, expected speaker count, hotwords)
- STT routing UI in Settings with an engine picker and engine-specific configuration, localized in English, Japanese, and Chinese
- Bundle STT engine and media binaries (whisper, moss-transcribe, ffmpeg, ffprobe) as Tauri sidecar resources

### Improvements

- CI fetches/builds the STT sidecars and smoke-tests whisper, moss-transcribe, and ffmpeg on both Windows and macOS before bundling
- Refactor the local transcription adapter to route by STT provider and resolve per-model status
- Auto-migrate legacy FunASR transcription configs to the new provider-tagged format; normalize Whisper and MOSS configs with sensible defaults

## 0.1.6 (2026-07-13)

### New Features

- Local todos in the desktop app, with the option to add a todo to the macOS system Calendar

### Improvements

- Simplify web app state and remove obsolete code paths
- Redesign the desktop sidebar header with the Lynse wordmark and a draggable region for the frameless window

### Fixed

- Fix TypeScript errors that broke `pnpm typecheck` (i18next selector form did not resolve across packages; correct a test helper call)

## 0.1.5 (2026-07-06)

### Improvements

- Refine voiceprint settings and the enrollment flow
- Simplify web app routing and remove obsolete code

## 0.1.4 (2026-06-21)

### New Features

- Upload dialog for adding new recordings to the workspace
- Template manager and template selector with search, filtering, and selection
- Resummarize dialog to regenerate summaries with a chosen template and processing feedback
- SSE streaming support in the API client with abort control and chunk parsing

### Improvements

- Add API proxy in the Electron Vite config for reliable streaming and request body forwarding
- Extend localization with upload, template, and resummarize texts in English, Japanese, and Chinese
- Adapt content-preview styles for desktop and override mobile-fixed widths
- Add RefreshCw and Square icons for the new UI actions
- Add a resummarize button to the content panel toolbar

## 0.1.3 (2026-06-17)

### New Features

- Floating Markdown toolbar with formatting, heading, list, blockquote, image, and undo actions integrated with the Milkdown editor
- Draggable desktop title bar with folder/file breadcrumb and outline, source, and chat panel toggles
- Source view mode to inspect raw HTML or Markdown for outlines and summaries
- User membership tier display in sidebar with localized plan names
- Detailed minutes and credits usage popover in user profile dropdown
- API hook to fetch membership quota and details

### Improvements

- Move file list search query and sort state (field + direction) into the workspace store for persistence
- Relocate chat panel, outline sidebar, and source view toggles from the content panel into the title bar
- Polish Markdown toolbar interactions and summary editor layout
- Conditionally open desktop DevTools based on a debug environment variable

## 0.1.2 (2026-06-12)

### New Features

- Editable Markdown editor for meeting summaries with auto-save
- Dynamic tab system: one tab per summary with template names, "+" to add notes
- Floating shadow system for overlays (dialog, popover, dropdown, select)
- 4-level stroke hierarchy (primary → quaternary) for consistent border strength
- Brand-derived accent fills via color-mix for tab active/hover states
- Authenticated image loading (blob URL proxy) for mind maps in summaries

### Fixed

- Fix API error field handling (msg vs message) for correct error reporting
- Fix user info endpoint to use /current instead of /detail
- Tokenize speaker colors from hardcoded hex to oklch with dark mode support

### Improvements

- Extract layout constants (tab bar height, page inset) for consistent spacing
- Remove debug logging from content panel
- Upgrade overlay components from ring-based to shadow-based elevation

## 0.1.1 (2026-06-12)

### New Features

- Add settings dialog with theme switching and API configuration
- Add drag-and-drop file moving in workspace
- Add user credits display in workspace UI

## 0.1.0 (2026-06-11)

### New Features

- Initial Lynse webapp monorepo with Next.js, Electron, and shared packages
- App sidebar with navigation sections and workspace management
- i18n support with English, Chinese, and Japanese locales
- Workspace content panel with folder and file management
- Audio player component for workspace recordings
- Workspace hooks for folder counts, mutations, and file operations
- Shared tsconfig for React libraries
- Desktop app with electron-vite configuration

### Improvements

- Improved workspace store with expanded state management
- Updated settings, recordings, meetings, and knowledge-base pages
- Enhanced desktop app styling and configuration
