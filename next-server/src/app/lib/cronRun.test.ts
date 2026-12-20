import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ create: vi.fn(), retailer: vi.fn(), news: vi.fn() }));
vi.mock("@/prisma/db", () => ({ default: { cronRun: { create: mocks.create } } }));
vi.mock("@/src/app/lib/arrivals/backfill", () => ({ runBackfill: vi.fn() }));
vi.mock("@/src/app/lib/arrivals/maintainSources", () => ({ maintainSources: vi.fn() }));
vi.mock("@/src/app/lib/arrivals/retailerArrivals", () => ({ runRetailerFill: mocks.retailer }));
vi.mock("@/src/app/lib/arrivals/runPipeline", () => ({ runArrivalsPipeline: vi.fn() }));
vi.mock("@/src/app/lib/news/runPipeline", () => ({ runNewsPipeline: mocks.news }));

import { GET as newsCron } from "@/src/app/api/cron/perfume-news/route";
import { GET as retailerCron } from "@/src/app/api/cron/perfume-retailer/route";
import { recordCronRun } from "./cronRun";

const request = (path: string) => new NextRequest(`http://localhost${path}`, { headers: { authorization: "Bearer secret" } });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("CRON_SECRET", "secret");
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.create.mockResolvedValue({});
});

describe("크론 결과 기록", () => {
  it("결과를 DB에 한 줄 남긴다", async () => {
    await recordCronRun("retailer", { saved: 0, skipped: { officialPageNotFound: 1 }, preview: undefined });

    expect(mocks.create).toHaveBeenCalledExactlyOnceWith({
      data: { job: "retailer", ok: true, summary: { saved: 0, skipped: { officialPageNotFound: 1 } } },
    });
  });

  it("시험 실행(dryRun)은 로그만 찍고 DB에 남기지 않는다", async () => {
    await recordCronRun("retailer", { saved: 0, dryRun: true });

    expect(console.log).toHaveBeenCalledOnce();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("DB에 남기지 못해도 크론은 실패하지 않는다", async () => {
    mocks.create.mockRejectedValue(new Error("table missing"));

    await expect(recordCronRun("news", { published: 1 })).resolves.toBeUndefined();
  });

  it("DB가 응답하지 않으면 3초만 기다리고 크론을 끝낸다", async () => {
    vi.useFakeTimers();
    mocks.create.mockReturnValue(new Promise(() => {}));
    const done = vi.fn();

    void recordCronRun("arrivals", { saved: 3 }).then(done);
    await vi.advanceTimersByTimeAsync(3_000);
    vi.useRealTimers();

    expect(done).toHaveBeenCalledOnce();
  });

  it("오류 글에 섞인 API 키와 DB 비밀번호는 가리고, 상품 주소는 그대로 둔다", async () => {
    const url = "https://shop.com/products/musk-amber-eau-de-parfum-100ml";
    await recordCronRun("arrivals", {
      maintenance: { error: "401 Incorrect API key provided: sk-proj-abcd1234****************wxyz." },
      images: { error: "connect postgresql://postgres.abc:p4ssw0rd@db.host:5432/postgres" },
      rejected: [{ officialUrl: url }],
    });

    const saved = JSON.stringify(mocks.create.mock.calls[0][0]);
    expect(saved).not.toMatch(/abcd1234|wxyz|p4ssw0rd/);
    expect(saved).toContain(url);
    expect(vi.mocked(console.log).mock.calls.flat().join(" ")).not.toMatch(/abcd1234|wxyz|p4ssw0rd/);
  });

  it("판매처 크론이 오류로 끝나면 실패와 이유를 남긴다", async () => {
    mocks.retailer.mockRejectedValue(new Error("OPENAI_API_KEY missing"));

    const res = await retailerCron(request("/api/cron/perfume-retailer"));

    expect(res.status).toBe(500);
    expect(mocks.create).toHaveBeenCalledExactlyOnceWith({ data: { job: "retailer", ok: false, summary: { error: "OPENAI_API_KEY missing" } } });
  });

  it("긴 오류 글이 비밀번호 중간에서 잘려도 비밀번호를 남기지 않는다", async () => {
    mocks.news.mockRejectedValue(new Error(`${"x".repeat(470)} postgresql://user:p4ssw0rd-long-enough@db.host/postgres`));

    await newsCron(request("/api/cron/perfume-news"));

    expect(JSON.stringify(mocks.create.mock.calls[0][0])).not.toContain("p4ss");
  });

  it("뉴스 크론이 오류로 끝나면 실패와 이유를 남기고, 시험 실행이면 남기지 않는다", async () => {
    mocks.news.mockRejectedValue(new Error("naver down"));

    await newsCron(request("/api/cron/perfume-news?dryRun=1"));
    expect(mocks.create).not.toHaveBeenCalled();

    await newsCron(request("/api/cron/perfume-news"));
    expect(mocks.create).toHaveBeenCalledExactlyOnceWith({ data: { job: "news", ok: false, summary: { error: "naver down" } } });
  });
});
