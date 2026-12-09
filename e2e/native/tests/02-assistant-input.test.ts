import { test } from "node:test";
import assert from "node:assert/strict";
import { launchLynse } from "../src/lynse.ts";

test("AI 助手:输入框写入/清空与发送按钮状态联动", async () => {
  const lynse = await launchLynse();

  // 进入 AI 助手页,等待输入框出现
  const page = await lynse.navTo("AI 助手", "询问关于你的录音");
  const ta = page.find("AXTextArea");
  assert.ok(ta, "消息输入框(AXTextArea)存在");
  assert.equal(ta?.value ?? "", "", "初始输入框为空");

  // 写入 → 输入框有值,发送按钮启用
  await lynse.setInput("自动化测试");
  const afterType = await lynse.waitFor(
    "输入框出现「自动化测试」",
    s => (s.find("AXTextArea")?.value ?? "").includes("自动化测试"),
  );
  const sendBtn = afterType.find("AXButton", { title: "发送" });
  assert.ok(sendBtn, "发送按钮存在");
  assert.equal(sendBtn?.enabled, true, "输入文字后发送按钮应为可用");

  // 清空 → 发送按钮回到禁用
  await lynse.setInput("");
  const afterClear = await lynse.waitFor(
    "输入框清空",
    s => !(s.find("AXTextArea")?.value ?? "").includes("自动化测试"),
  );
  const sendAfter = afterClear.find("AXButton", { title: "发送" });
  assert.equal(sendAfter?.enabled, false, "清空后发送按钮应为禁用");
});
