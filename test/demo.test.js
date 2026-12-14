import test from "node:test";
import assert from "node:assert/strict";

import {
  createDemoResponse,
  renderDemoPage,
} from "../src/demo.js";

test("demo page contains the portfolio scenario", () => {
  const html = renderDemoPage();

  assert.match(html, /^<!doctype html>/);
  assert.match(html, /Напомни мне через 2 минуты/);
  assert.match(html, /автоматических тестов/);
  assert.match(html, /Демонстрация изолирована/);
  assert.doesNotMatch(html, /TELEGRAM_BOT_TOKEN|OPENAI_API_KEY/);
  assert.doesNotMatch(html, /<script/i);
});

test("demo response has safe browser headers", async () => {
  const response = createDemoResponse();

  assert.equal(response.status, 200);
  assert.equal(
    response.headers.get("content-type"),
    "text/html; charset=UTF-8"
  );
  assert.match(
    response.headers.get("content-security-policy"),
    /default-src 'none'/
  );
  assert.match(await response.text(), /My AI Assistant/);
});
