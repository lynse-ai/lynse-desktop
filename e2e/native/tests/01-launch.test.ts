import { test } from "node:test";
import assert from "node:assert/strict";
import { launchLynse } from "../src/lynse.ts";

test("冒烟:冷启动后进程、导航栏与首页渲染", async () => {
  const lynse = await launchLynse();
  const s = await lynse.snapshot();
  const text = s.text();

  assert.ok(s.navPath("主页"), "左侧导航栏(主页/闪记/待办/笔记/AI 助手)存在");
  assert.ok(/最近记录/.test(text), "首页「最近记录」区块渲染");
  assert.ok(s.find("AXButton", { title: "AI 助手" }), "AI 助手导航按钮存在");
  assert.ok(s.find("AXButton", { title: "开始录音" }) ?? /开始录音/.test(text), "开始录音入口存在");
});
