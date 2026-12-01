import { describe, expect, it } from "vitest";
import { summarizeCspReport } from "./summarizeCspReport";

describe("summarizeCspReport", () => {
  it("위반 보고를 한 줄로 줄이고 주소의 쿼리를 지운다", () => {
    const line = summarizeCspReport({
      "csp-report": {
        "document-uri": "https://www.iloveperfume.co.kr/perfume?search=장미#top",
        "violated-directive": "script-src-elem",
        "effective-directive": "script-src-elem",
        "blocked-uri": "https://evil.example/x.js?token=abc",
        "source-file": "https://www.iloveperfume.co.kr/_next/static/chunks/app.js",
        "line-number": 12,
      },
    });
    expect(line).toBe(
      "directive=script-src-elem blocked=https://evil.example/x.js page=https://www.iloveperfume.co.kr/perfume source=https://www.iloveperfume.co.kr/_next/static/chunks/app.js:12",
    );
  });

  it("effective-directive가 없으면 violated-directive를 쓰고, 빈 칸은 -로 둔다", () => {
    expect(summarizeCspReport({ "csp-report": { "violated-directive": "style-src", "blocked-uri": "inline" } })).toBe(
      "directive=style-src blocked=inline page=- source=-",
    );
  });

  it("형식이 다르면 null", () => {
    expect(summarizeCspReport(null)).toBeNull();
    expect(summarizeCspReport("x")).toBeNull();
    expect(summarizeCspReport({ other: {} })).toBeNull();
  });
});
