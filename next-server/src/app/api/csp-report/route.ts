import { summarizeCspReport } from "@/src/app/lib/csp/summarizeCspReport";

export const runtime = "nodejs";

const MAX_BODY = 8_000;

/**
 * 브라우저가 보내는 CSP 위반 보고(next.config.js의 report-uri)를 받아 서버 로그에 한 줄씩 남긴다.
 * 로그인 없이 누구나 부를 수 있으므로 본문 크기를 제한하고, 답은 항상 204로 짧게 한다.
 */
export async function POST(req: Request) {
  const text = await req.text();
  if (text.length <= MAX_BODY) {
    try {
      const line = summarizeCspReport(JSON.parse(text));
      if (line) console.warn(`[csp-report] ${line}`);
    } catch {
      // 형식이 맞지 않는 본문은 버린다
    }
  }
  return new Response(null, { status: 204 });
}
