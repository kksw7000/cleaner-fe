import { fileURLToPath, URL } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/** Vite가 JSX와 Tailwind v4를 빌드하고, @ 별칭으로 src 내부 모듈을 간결하게 찾도록 구성합니다. */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  if (mode === "development" && !env.VITE_API_BASE_URL) {
    throw new Error("VITE_API_BASE_URL must be set in cleaner-fe/.env.local to run the frontend development server.");
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      proxy: {
        "/api": {
          target: env.VITE_API_BASE_URL,
          changeOrigin: true,
        },
        // 브라우저의 Kakao 인가 시작 요청을 개발 백엔드로 전달합니다.
        "/oauth2": {
          target: env.VITE_API_BASE_URL,
          changeOrigin: true,
        },
        "/admin": {
          target: env.VITE_API_BASE_URL,
          changeOrigin: true,
          bypass: (request) => request.headers.accept?.includes("text/html") ? "/index.html" : undefined,
        },
      },
    },
  };
});
