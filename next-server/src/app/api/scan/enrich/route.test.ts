import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/** DB는 가짜로 바꾼다. 스캔 한 건을 읽고(findUnique) 빈 칸을 채운다(update). */
const db = vi.hoisted(() => ({
  scanResult: { findUnique: vi.fn(), update: vi.fn() },
}));
vi.mock("@/prisma/db", () => ({ default: db }));

import { POST } from "./route";

/** OpenAI가 이 JSON을 답한 것처럼 보이는 가짜 응답 */
const openAiAnswers = (answer: object) =>
  vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(answer) } }] }), { status: 200 }),
  );

let ip = 0;
/** 요청마다 IP를 바꿔 분당 횟수 제한에 걸리지 않게 한다 */
const enrich = (body: object) =>
  POST(
    new NextRequest("http://localhost/api/scan/enrich", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "x-forwarded-for": `10.0.0.${++ip}` },
    }),
  );

const scan = (fields: { description: string | null; notes: string | null }) => ({
  id: "scan-1",
  brand: "Dior",
  name: "Sauvage",
  ...fields,
});

beforeEach(() => {
  for (const name of ["OPENAI_API_KEY_DEV", "OPENAI_API_KEY_APP", "OPENAI_API_KEY_COLLECT"]) vi.stubEnv(name, "");
  vi.stubEnv("OPENAI_API_KEY", "test-key");
  vi.spyOn(console, "error").mockImplementation(() => {});
  db.scanResult.update.mockResolvedValue({});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  db.scanResult.findUnique.mockReset();
  db.scanResult.update.mockReset();
});

describe("POST /api/scan/enrich", () => {
  it("이미 채워진 스캔이면 OpenAI를 부르지 않고 저장된 값을 준다", async () => {
    const fetch = openAiAnswers({ confident: true, description: "새 설명", notes: "새 노트" });
    vi.stubGlobal("fetch", fetch);
    db.scanResult.findUnique.mockResolvedValue(scan({ description: "저장된 설명", notes: "" }));

    const res = await enrich({ scanId: "scan-1" });

    expect(await res.json()).toEqual({ description: "저장된 설명", notes: "" });
    expect(fetch).not.toHaveBeenCalled();
    expect(db.scanResult.update).not.toHaveBeenCalled();
  });

  it("빈 칸만 채워 저장하고, 이미 있는 설명(갤러리 설명)은 덮어쓰지 않는다", async () => {
    vi.stubGlobal("fetch", openAiAnswers({ confident: true, description: "AI 설명", notes: "TOP: 베르가못" }));
    db.scanResult.findUnique.mockResolvedValue(scan({ description: "갤러리 설명", notes: null }));

    const res = await enrich({ scanId: "scan-1" });

    expect(await res.json()).toEqual({ description: "갤러리 설명", notes: "TOP: 베르가못" });
    expect(db.scanResult.update).toHaveBeenCalledWith({ where: { id: "scan-1" }, data: { notes: "TOP: 베르가못" } });
  });

  it("모르는 향수면 빈 문자열로 저장해 다음에 다시 묻지 않는다", async () => {
    vi.stubGlobal("fetch", openAiAnswers({ confident: false, description: "추측한 설명", notes: "TOP: 장미" }));
    db.scanResult.findUnique.mockResolvedValue(scan({ description: null, notes: null }));

    const res = await enrich({ scanId: "scan-1" });

    expect(await res.json()).toEqual({ description: "", notes: "" });
    expect(db.scanResult.update).toHaveBeenCalledWith({ where: { id: "scan-1" }, data: { description: "", notes: "" } });
  });

  it("OpenAI가 실패하면 저장하지 않아 다음에 다시 시도한다", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 500 })));
    db.scanResult.findUnique.mockResolvedValue(scan({ description: null, notes: null }));

    const res = await enrich({ scanId: "scan-1" });

    expect(await res.json()).toEqual({ description: "", notes: "" });
    expect(db.scanResult.update).not.toHaveBeenCalled();
  });

  it("없는 스캔이면 404를 주고 OpenAI를 부르지 않는다", async () => {
    const fetch = openAiAnswers({ confident: true, description: "x", notes: "y" });
    vi.stubGlobal("fetch", fetch);
    db.scanResult.findUnique.mockResolvedValue(null);

    const res = await enrich({ scanId: "missing" });

    expect(res.status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("scanId 없이 브랜드·이름만 보내면 400을 주고 OpenAI를 부르지 않는다", async () => {
    const fetch = openAiAnswers({ confident: true, description: "x", notes: "y" });
    vi.stubGlobal("fetch", fetch);

    const res = await enrich({ brand: "Dior", name: "Sauvage" });

    expect(res.status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });
});
