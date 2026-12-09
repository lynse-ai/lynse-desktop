import { test } from "node:test";
import assert from "node:assert/strict";
import { launchLynse } from "../src/lynse.ts";

test("导航:闪记 / 笔记 / 主页 / AI 助手 页面切换与内容渲染", async () => {
  const lynse = await launchLynse();

  // 闪记页:标语可见
  const flash = await lynse.navTo("闪记", "想到什么");
  assert.ok(flash.text().includes("闪记"), "闪记页标题渲染");

  // 笔记页:文件列表标题可见
  const notes = await lynse.navTo("笔记", "全部文件");
  assert.ok(notes.text().includes("全部文件"), "笔记页「全部文件」渲染");

  // 回主页:最近记录可见
  const home = await lynse.navTo("主页", "最近记录");
  assert.ok(home.text().includes("最近记录"), "主页「最近记录」渲染");

  // 再进 AI 助手:输入框在位
  const ai = await lynse.navTo("AI 助手", "询问关于你的录音");
  assert.ok(ai.find("AXTextArea"), "AI 助手输入框在位");
});
