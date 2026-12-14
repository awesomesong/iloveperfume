import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * 수집 향수의 사진은 공식 사이트 주소를 그대로 링크한다. 브랜드가 사진을 다시 올려 옛 파일이 지워지면(404)
 * 상품 목록의 새 주소로 바꾸고, 목록에서 읽지 못한 향수는 지워진 사진만 뺀다.
 */
const db = vi.hoisted(() => ({ fragrance: { findMany: vi.fn(), update: vi.fn() } }));
vi.mock("@/prisma/db", () => ({ default: db }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { refreshImages } from "./refreshImages";
import type { ArrivalSource, RawArrival } from "./types";

const PAGE = "https://shop.example.com/products/rose";
const raw = (url: string, images: string[]): RawArrival => ({
  source: { host: "shop.example.com", kind: "SHOPIFY" } as ArrivalSource,
  title: "Rose",
  url,
  bodyText: "",
  category: "",
  tags: [],
  variantTitles: [],
  images,
  publishedAt: new Date(0),
});
const row = (slug: string, images: string[], officialUrl: string | null = null) => ({ id: slug, slug, images, officialUrl });

/** 주소별 응답 상태 — 목록에 없으면 200, "timeout"이면 네트워크 실패 */
let statusOf: Record<string, number | "timeout"> = {};
const later = () => Date.now() + 60_000;

beforeEach(() => {
  statusOf = {};
  db.fragrance.findMany.mockReset();
  db.fragrance.update.mockReset().mockResolvedValue({});
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const status = statusOf[url] ?? 200;
      if (status === "timeout") throw new Error("timeout");
      return new Response(null, { status });
    }),
  );
});

const savedImages = () => Object.fromEntries(db.fragrance.update.mock.calls.map(([arg]) => [arg.where.id, arg.data.images]));

describe("수집 향수 사진 주소 살리기", () => {
  it("이번 수집에서 읽은 상품의 사진 주소가 바뀌었으면 새 주소로 바꾼다", async () => {
    db.fragrance.findMany.mockResolvedValue([row("rose", ["https://cdn.example.com/old.png"], PAGE)]);

    const result = await refreshImages([raw(PAGE, ["https://cdn.example.com/new.png"])], { deadline: later() });

    expect(savedImages()).toEqual({ rose: ["https://cdn.example.com/new.png"] });
    expect(result.replaced).toBe(1);
  });

  it("상품 목록에서 읽지 못한 향수는 404·410 사진만 빼고 나머지는 남긴다", async () => {
    statusOf = { "https://cdn.example.com/a.png": 404, "https://cdn.example.com/c.png": 410 };
    db.fragrance.findMany.mockResolvedValue([
      row("oud", ["https://cdn.example.com/a.png", "https://cdn.example.com/b.png", "https://cdn.example.com/c.png"]),
    ]);

    const result = await refreshImages([], { deadline: later() });

    expect(savedImages()).toEqual({ oud: ["https://cdn.example.com/b.png"] });
    expect(result).toMatchObject({ pruned: 1, removedImages: 2, checked: 1, unchecked: 0 });
  });

  it("지워졌다고 단정할 수 없는 실패(403·시간 초과)는 사진을 남긴다", async () => {
    statusOf = { "https://cdn.example.com/a.png": 403, "https://cdn.example.com/b.png": "timeout" };
    db.fragrance.findMany.mockResolvedValue([row("oud", ["https://cdn.example.com/a.png", "https://cdn.example.com/b.png"])]);

    await refreshImages([], { deadline: later() });

    expect(db.fragrance.update).not.toHaveBeenCalled();
  });

  it("저장 없이 보기(dryRun)는 바꿀 것을 세기만 하고 DB를 바꾸지 않는다", async () => {
    statusOf = { "https://cdn.example.com/a.png": 404 };
    db.fragrance.findMany.mockResolvedValue([
      row("rose", ["https://cdn.example.com/old.png"], PAGE),
      row("oud", ["https://cdn.example.com/a.png"]),
    ]);

    const result = await refreshImages([raw(PAGE, ["https://cdn.example.com/new.png"])], { deadline: later(), dryRun: true });

    expect(db.fragrance.update).not.toHaveBeenCalled();
    expect(result).toMatchObject({ replaced: 1, pruned: 1, removedImages: 1 });
  });
});
