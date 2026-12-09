/**
 * 模型调用层
 * ---------------------------------------------------------------
 * 两种模式，自动切换：
 *   1. 配了 API Key  → 走真实模型（OpenAI 兼容接口，流式）
 *   2. 没配           → 走本地模拟，用于先跑通交互
 *
 * 配置方式（本地直连调试用）：项目根目录建 .env.local
 *   VITE_AI_BASE_URL=https://open.bigmodel.cn/api/paas/v4
 *   VITE_AI_API_KEY=你的智谱Key
 *   VITE_AI_MODEL=glm-4-flash
 *
 * 注意：VITE_ 开头的变量会被打进前端包，Key 是公开的。
 * 所以正式环境走 api/chat.js 代理：生产构建时自动启用 /api/chat，
 * 密钥只存在于 Vercel 服务端环境变量里，前端永远碰不到。
 */

import { SCENES, PERSONA, buildSystemPrompt } from "./persona";

const CONFIG = {
  baseUrl:
    import.meta.env.VITE_AI_BASE_URL ||
    "https://open.bigmodel.cn/api/paas/v4",
  apiKey: import.meta.env.VITE_AI_API_KEY || "",
  model: import.meta.env.VITE_AI_MODEL || "glm-4-flash",
  /**
   * 服务端代理地址。生产构建默认走 /api/chat（api/chat.js）；
   * 本地开发想测真实模型，用 `vercel dev` 后设 VITE_AI_PROXY=http://localhost:3000/api/chat
   */
  proxyUrl:
    import.meta.env.VITE_AI_PROXY || (import.meta.env.PROD ? "/api/chat" : ""),
};

export const isMockMode = () =>
  !CONFIG.apiKey && !CONFIG.proxyUrl;

/** 简单意图匹配，模拟模式下用 */
function matchScene(text) {
  const t = (text || "").toLowerCase();
  let best = null;
  let bestScore = 0;
  for (const scene of SCENES) {
    let score = 0;
    for (const kw of scene.triggers) {
      if (t.includes(kw.toLowerCase())) score += kw.length;
    }
    if (score > bestScore) {
      bestScore = score;
      best = scene;
    }
  }
  return best;
}

/** 模拟回答 */
function buildMockReply(text) {
  if (/带我去|带我逛|带我走|带我看看|逛逛|随便看看|转一圈/.test(text)) {
    return "走吧，先去夏天那片，我做过的事都摆在那儿。\n[[goto:summer]]";
  }

  const scene = matchScene(text);
  if (scene) {
    const lines = {
      winter: "跟我来，2023 年的那间小木屋，是我故事的起点。",
      spring: "往这边走。2024 年，我同时伺候着三套系统，能力就是那时候长出来的。",
      summer: "2025 年的夏天最实——我主导开发的调达可视化模块就在这儿。",
      fall: "最后这一片是 2026 年。我转进了数字化部门，还有你现在站的这个网站。",
    };
    return `${lines[scene.id]}\n[[goto:${scene.id}]]`;
  }
  if (/你好|hi|hello|在吗/.test(text)) {
    return `你好，我是${PERSONA.name}。这地方不大，四季各讲一件事，你想先看哪一季？`;
  }
  return "这个我记不清了。你可以问我做过什么、会些什么，或者让我带你逛逛。";
}

/** 模拟流式输出 */
function mockStream(text, onDelta, signal) {
  return new Promise((resolve) => {
    let i = 0;
    const tick = () => {
      if (signal?.aborted) return resolve();
      if (i >= text.length) return resolve();
      const step = 1 + Math.floor(Math.random() * 2);
      onDelta(text.slice(i, i + step));
      i += step;
      setTimeout(tick, 28);
    };
    setTimeout(tick, 260);
  });
}

/**
 * 真正走模型（流式）。失败直接抛错，由 chat() 决定要不要降级。
 */
async function streamFromModel(messages, onDelta, signal) {
  const useProxy = Boolean(CONFIG.proxyUrl);
  const url = useProxy
    ? CONFIG.proxyUrl
    : `${CONFIG.baseUrl.replace(/\/$/, "")}/chat/completions`;

  const headers = { "Content-Type": "application/json" };
  if (!useProxy && CONFIG.apiKey) {
    headers.Authorization = `Bearer ${CONFIG.apiKey}`;
  }

  const res = await fetch(url, {
    method: "POST",
    headers,
    signal,
    body: JSON.stringify({
      model: CONFIG.model,
      stream: true,
      temperature: 0.8,
      max_tokens: 300,
      messages: [
        { role: "system", content: buildSystemPrompt() },
        ...messages.slice(-8),
      ],
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`模型请求失败 ${res.status} ${detail.slice(0, 120)}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const raw of lines) {
      const line = raw.trim();
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const json = JSON.parse(payload);
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) onDelta(delta);
      } catch {
        /* 忽略不完整的分片 */
      }
    }
  }
}

/**
 * 发起对话
 * ---------------------------------------------------------------
 * 生产环境走 /api/chat 代理，Key 在 Vercel 环境变量里。
 * 但服务端可能还没配 Key、或额度用尽、或函数冷启动失败——
 * 访客不该看到「出了点问题」这种字眼，所以一旦代理不可用就退回本地剧本，
 * 小夏照样能答（内容少一些，但不会崩）。
 *
 * @param {Array<{role:string, content:string}>} messages
 * @param {(delta:string)=>void} onDelta
 * @param {AbortSignal} signal
 */
export async function chat(messages, onDelta, signal) {
  const last = messages[messages.length - 1]?.content || "";

  if (isMockMode()) {
    return mockStream(buildMockReply(last), onDelta, signal);
  }

  let emitted = 0;
  try {
    await streamFromModel(
      messages,
      (delta) => {
        emitted += delta.length;
        onDelta(delta);
      },
      signal,
    );
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    // 已经吐了一半就别中途换台词
    if (emitted > 0) return;
    // 本地直连模式（自带 Key）保持报错，方便调试
    if (CONFIG.apiKey) throw err;
    console.warn("[小夏] 模型暂不可用，改用本地剧本：", err?.message);
    await mockStream(buildMockReply(last), onDelta, signal);
  }
}
