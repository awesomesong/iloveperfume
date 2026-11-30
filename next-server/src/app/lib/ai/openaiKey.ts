import "server-only";

// OpenAI 키를 기능별 프로젝트로 나눠 쓴다 — OpenAI 사용량 화면에서 프로젝트마다 비용·한도를 따로 본다.

/** collect: 크론이 자동으로 부르는 수집·뉴스 / app: 사용자가 눌러서 부르는 채팅·스캔·등록 검사 */
export type OpenAIKeyScope = "collect" | "app";

const SCOPE_ENV: Record<OpenAIKeyScope, string> = {
  collect: "OPENAI_API_KEY_COLLECT",
  app: "OPENAI_API_KEY_APP",
};

/**
 * 개발(로컬 dev 서버·스크립트)에서는 OPENAI_API_KEY_DEV를 먼저 쓴다 — 시험 비용이 운영과 섞이지 않게.
 * 운영(NODE_ENV=production)은 기능별 키를 쓰고, 없으면 기존 OPENAI_API_KEY로 돌아간다.
 */
export function openaiKey(scope: OpenAIKeyScope): string | undefined {
  const env = process.env;
  if (env.NODE_ENV !== "production" && env.OPENAI_API_KEY_DEV) return env.OPENAI_API_KEY_DEV;
  return env[SCOPE_ENV[scope]] || env.OPENAI_API_KEY;
}
