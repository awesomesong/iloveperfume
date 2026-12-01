// CSP 위반 보고(report-uri 형식: {"csp-report": {...}})를 서버 로그 한 줄로 줄인다.
// 주소의 쿼리·해시는 지운다 — 검색어 같은 사용자 입력이 로그에 남지 않게 한다

const MAX_FIELD = 200;

function stripQuery(value: unknown): string {
  if (typeof value !== "string" || !value) return "-";
  return value.split(/[?#]/)[0].slice(0, MAX_FIELD);
}

/** 형식이 맞지 않으면 null */
export function summarizeCspReport(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const report = (body as Record<string, unknown>)["csp-report"];
  if (!report || typeof report !== "object") return null;
  const r = report as Record<string, unknown>;

  const directive = r["effective-directive"] ?? r["violated-directive"];
  const line = r["source-file"] && typeof r["line-number"] === "number" ? `:${r["line-number"]}` : "";
  return [
    `directive=${typeof directive === "string" ? directive.slice(0, MAX_FIELD) : "-"}`,
    `blocked=${stripQuery(r["blocked-uri"])}`,
    `page=${stripQuery(r["document-uri"])}`,
    `source=${stripQuery(r["source-file"])}${line}`,
  ].join(" ");
}
