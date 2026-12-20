import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  search: vi.fn(),
  describe: vi.fn(),
  save: vi.fn(),
  record: vi.fn(),
  cronRun: vi.fn(),
  urls: [] as string[],
  failedOnce: new Set<string>(),
}));
vi.mock("@/src/app/lib/ai/openaiKey", () => ({ openaiKey: () => "test" }));
vi.mock("./webSearch", () => ({ webSearchJson: mocks.search }));
vi.mock("./describeArrivals", () => ({ describeArrivals: mocks.describe }));
vi.mock("./saveAsFragrances", () => ({ saveAsFragrances: mocks.save }));
vi.mock("./probeSource", () => ({ checkAccess: async () => ({ ok: true, robots: {} }) }));
vi.mock("./sourceStore", () => ({
  loadClosedBrands: async () => [{ sourceId: "dior", brand: "DIOR", aliases: [] as string[], hosts: ["www.dior.com"] }],
  newsStore: { seenArticles: async () => new Set() },
  loadFailedSearches: async () => mocks.failedOnce,
  recordArticles: mocks.record,
}));
vi.mock("./filterArrivals", async (original) => ({ ...(await original<object>()), excludeExisting: async (list: unknown[]) => list }));
vi.mock("./siteData", async (original) => ({
  ...(await original<object>()),
  sleep: async () => {},
  readSitemap: async () => ({ productUrls: mocks.urls }),
  fetchText: async () => ({ status: 200, text: "", contentType: "text/html" }),
  parseProductPage: (url: string) => ({ url, name: `Dior ${url.split("/").pop()} 오 드 퍼퓸`, brand: "DIOR", category: "", images: ["https://img.com/a.jpg"] }),
}));
vi.mock("@/prisma/db", () => ({ default: { cronRun: { create: mocks.cronRun } } }));

import { runRetailerFill } from "./retailerArrivals";
import type { ArrivalCandidate } from "./types";

/** 실제 상품 주소처럼 숫자만 다르다 (productShaped가 주소 모양으로 상품을 가린다) */
const url = (id: number) => `https://www.perfumegraphy.com/products/${id}`;
/** Vercel 크론과 같은 시간 (perfume-arrivals/route.ts의 MANUAL_MAINTENANCE_MS) */
const cronDeadline = () => Date.now() + 50_000;
const found = { text: JSON.stringify({ found: true, name: "Sauvage", url: "https://www.dior.com/p", text: "베르가못과 앰버 향이 어우러진 향수입니다. ".repeat(10) }), sourceUrls: ["https://www.dior.com/p"] };
const outcomes = () => mocks.record.mock.calls.flatMap(([list]) => list).map((o: { url: string; saved: boolean | null }) => [o.url, o.saved]);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.urls = [1, 2, 3, 4].map(url);
  mocks.failedOnce = new Set();
  mocks.search.mockResolvedValue(found);
  mocks.describe.mockImplementation(async (list: ArrivalCandidate[]) => ({ accepted: list.map((candidate) => ({ candidate, name: candidate.name })), rejected: [] }));
  mocks.save.mockImplementation(async (list: unknown[]) => ({ saved: list.length, skippedDuplicate: 0 }));
});

describe("판매처 크론", () => {
  it("크론 시간 안에서 검색을 시작해 저장하고, 하루 검색은 2건까지만 한다", async () => {
    const result = await runRetailerFill({ deadline: cronDeadline() });

    expect(mocks.search).toHaveBeenCalledTimes(2);
    expect(mocks.search.mock.calls[0][0].timeoutMs).toBeLessThanOrEqual(35_000);
    expect(result.saved).toBe(2);
    expect(outcomes()).toEqual([[url(1), true], [url(2), true]]);
  });

  it("등록하지 못한 이유와 검색 수를 실행 결과로 남긴다", async () => {
    mocks.search.mockResolvedValue({ text: JSON.stringify({ found: false }), sourceUrls: [] });

    await runRetailerFill({ deadline: cronDeadline() });

    const [{ data }] = mocks.cronRun.mock.calls[0];
    expect(data).toMatchObject({ job: "retailer", ok: true, summary: { saved: 0, searched: 2, skipped: { officialPageNotFound: 2 } } });
  });

  it("한꺼번에 채울 때(pages 지정)는 그 수만큼 검색할 수 있다", async () => {
    await runRetailerFill({ deadline: cronDeadline(), pages: 4 });

    expect(mocks.search).toHaveBeenCalledTimes(4);
  });

  it("검색이 시간 초과되면 앞에서 찾은 향수는 저장하고, 실패를 기록하고 멈춘다", async () => {
    mocks.search.mockResolvedValueOnce(found).mockRejectedValue(new DOMException("timeout", "TimeoutError"));

    const result = await runRetailerFill({ deadline: cronDeadline(), pages: 4 });

    expect(result.saved).toBe(1);
    expect(mocks.search).toHaveBeenCalledTimes(2);
    expect(outcomes()).toEqual(expect.arrayContaining([[url(1), true], [url(2), null]]));
  });

  it("두 번째 시간 초과면 끝낸 것으로 기록해 다시 검색하지 않는다", async () => {
    mocks.failedOnce = new Set([url(1)]);
    mocks.search.mockRejectedValue(new DOMException("timeout", "TimeoutError"));

    await runRetailerFill({ deadline: cronDeadline() });

    expect(outcomes()).toEqual([[url(1), false]]);
  });

  it("OpenAI가 요청을 거절하면(한도·키 문제) 향수 탓이 아니므로 실패로 세지 않는다", async () => {
    mocks.search.mockRejectedValue(new Error("OpenAI Responses API 429"));

    await runRetailerFill({ deadline: cronDeadline() });

    expect(mocks.search).toHaveBeenCalledTimes(1);
    expect(outcomes()).toEqual([]);
  });

  it("검색 뒤 소개문 작성이 실패해도 검색한 횟수로 센다 — 같은 향수에 검색 비용을 되풀이해 쓰지 않는다", async () => {
    mocks.describe.mockRejectedValue(new Error("OpenAI API 500"));

    await runRetailerFill({ deadline: cronDeadline() });

    expect(outcomes()).toEqual([[url(1), null], [url(2), null]]);
  });
});
