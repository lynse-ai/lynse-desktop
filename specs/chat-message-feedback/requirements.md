# 聊天回复点赞 / 点踩（Langfuse Score）

状态：前端已实现；后端契约待 Lynclaw 服务对接。本轮只做显式赞/踩，不实现 PRD 中的动态标签、隐式信号、自动定责与评测集闭环。

## 目标

用户对单条 AI 助手回复点赞或点踩，反馈作为 `user_feedback` score 写入该轮对话的 Langfuse trace，便于按分数筛选、分析有问题的 trace。对话正文、引用来源、工具参数等仍由 Lynclaw 原有 trace 记录，反馈不重复携带这些内容。

## 前端行为

- 主聊天页助手消息工具栏、右侧聊天面板的单条消息均可操作；仅在回复完成且消息带 `traceId` 时显示按钮。
- 点赞直接提交；点踩可附选填文字说明。
- 再次点击已选中的按钮取消反馈；赞改踩替换原 score，不堆叠重复 score。
- `scoreId` 和反馈状态随聊天历史保存在本地；提交失败回滚并提示，不阻塞聊天。

## 后端契约

### 1. 聊天响应透传 trace id

SSE `done` 帧（以及 poll 完成响应）增加任一字段名：

- `traceId`
- `trace_id`
- `langfuse_trace_id`

前端解析后存为 `ChatMessage.traceId`。一个 trace 必须只对应一轮问答；若服务端以 trace 分组整个会话，还需额外返回 observation / message id 才能定位到具体回复。

### 2. 写入 score

```http
POST /api/feedback/chat-score
Content-Type: application/json

{
  "traceId": "tr_98a7bc12",
  "value": 1,
  "comment": "漏掉了附件页",
  "scoreId": "existing-score-id",
  "messageId": "local-message-id"
}
```

- `value`：`1` 赞，`0` 踩（Langfuse BOOLEAN score 语义）。
- `comment`：选填，用户文字说明。
- `scoreId`：选填。存在时先删除该 score，再新建，实现"替换"。
- 返回 `{ "scoreId": "<新建 score id>" }`。

服务端用 Langfuse secret key 调用 `POST /api/public/scores`：

```json
{
  "id": "<new uuid>",
  "traceId": "tr_98a7bc12",
  "name": "user_feedback",
  "value": 1,
  "comment": "漏掉了附件页"
}
```

secret key 只能留在服务端，不能下发浏览器。

### 3. 取消反馈

```http
DELETE /api/feedback/chat-score?scoreId=<score id>
```

服务端调用 `DELETE /api/public/scores/{scoreId}`（404 按成功处理）。

若部署的 Langfuse 不支持按 id 删除，退回"固定 id + 固定 timestamp 覆盖"方案，但需要保证 id、name、timestamp（日期粒度）完全一致。

## 安全与隐私

- 只上报 trace id、评分、选填评论；不上报消息正文和本地文件信息。
- 评论框提示用户不要填写个人信息；服务端对评论做必要脱敏、限流与鉴权（确认 trace 属于当前用户）。
- Langfuse score 的保留期与访问权限沿用现有 Langfuse 配置。

## 验证

- 单测覆盖按钮显隐、赞/踩提交、取消、替换、评论、失败回滚，以及 SSE done 帧 trace id 解析。
- 后端联调后，用 Langfuse API 按 trace id / score 查询确认写入结果；现有 `e2e/scripts/langfuse-report.mjs` 可作为查询参考。
