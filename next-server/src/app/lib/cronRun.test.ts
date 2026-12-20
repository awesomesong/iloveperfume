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

  it("판매처 크론이 오류로 끝나면 실패와 이유를 남긴다", async () => {
    mocks.retailer.mockRejectedValue(new Error("OPENAI_API_KEY missing"));

    const res = await retailerCron(request("/api/cron/perfume-retailer"));

    expect(res.status).toBe(500);
    expect(mocks.create).toHaveBeenCalledExactlyOnceWith({ data: { job: "retailer", ok: false, summary: { error: "OPENAI_API_KEY missing" } } });
  });

  it("뉴스 크론이 오류로 끝나면 실패와 이유를 남기고, 시험 실행이면 남기지 않는다", async () => {
    mocks.news.mockRejectedValue(new Error("naver down"));

    await newsCron(request("/api/cron/perfume-news?dryRun=1"));
    expect(mocks.create).not.toHaveBeenCalled();

    await newsCron(request("/api/cron/perfume-news"));
    expect(mocks.create).toHaveBeenCalledExactlyOnceWith({ data: { job: "news", ok: false, summary: { error: "naver down" } } });
  });
});
