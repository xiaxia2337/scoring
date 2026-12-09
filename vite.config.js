import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // 读取 .env.local（不进 Git），用于本地代理注入模型 Key
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [react()],
    server: {
      proxy: {
        /**
         * 本地开发代理：浏览器直连智谱会被 CORS 拦截，
         * 所以让 vite 开发服务器转发，并在这里注入 Authorization。
         * 生产环境不使用这个，走 api/chat.js（Vercel 函数）。
         */
        "/api/zhipu": {
          target: "https://open.bigmodel.cn/api/paas/v4",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/zhipu/, ""),
          configure: (proxy) => {
            proxy.on("proxyReq", (proxyReq) => {
              if (env.VITE_AI_API_KEY) {
                proxyReq.setHeader(
                  "Authorization",
                  `Bearer ${env.VITE_AI_API_KEY}`,
                );
              }
            });
          },
        },
      },
    },
  };
});
