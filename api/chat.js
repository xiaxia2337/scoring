/**
 * Vercel Serverless Function：模型代理
 * ---------------------------------------------------------------
 * 作用：把 API Key 藏在服务端，前端永远不接触密钥。
 * 部署后在 Vercel 项目的 Environment Variables 里配置：
 *   AI_API_KEY   你的智谱（或其他 OpenAI 兼容接口）Key（必填）
 *   AI_BASE_URL  接口地址，默认 https://open.bigmodel.cn/api/paas/v4（智谱 GLM）
 *   AI_MODEL     模型名，默认 glm-4-flash（免费档）
 *
 * 前端把 OpenAI 格式的请求体原样 POST 过来，这里加上密钥转发，
 * 并把流式响应原样透传回去。
 *
 * 本地调试：用 `vercel dev` 启动，前端把 VITE_AI_PROXY 指向
 * http://localhost:3000/api/chat 即可在本地测真实模型。
 */

export const config = { runtime: "edge" };

export default async function handler(request) {
  if (request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: "服务端未配置 AI_API_KEY" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  const baseUrl = (
    process.env.AI_BASE_URL || "https://open.bigmodel.cn/api/paas/v4"
  ).replace(/\/$/, "");
  const model = process.env.AI_MODEL || "glm-4-flash";

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "请求体不是合法 JSON" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const upstream = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      stream: true,
      temperature: body.temperature ?? 0.8,
      max_tokens: body.max_tokens ?? 300,
      messages: body.messages ?? [],
    }),
  });

  if (!upstream.ok) {
    const detail = await upstream.text().catch(() => "");
    return new Response(
      JSON.stringify({ error: `上游模型错误 ${upstream.status}`, detail }),
      { status: upstream.status, headers: { "Content-Type": "application/json" } },
    );
  }

  // 流式透传：上游的 SSE 直接转发给前端
  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
