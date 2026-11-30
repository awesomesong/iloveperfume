import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // tsconfig의 "@/*" → 패키지 루트
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      // Next.js 빌드는 서버 쪽에서 server-only를 빈 모듈로 바꾼다. 테스트도 서버 코드를 돌리므로 똑같이 맞춘다
      "server-only": fileURLToPath(new URL("./node_modules/next/dist/compiled/server-only/empty.js", import.meta.url)),
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
