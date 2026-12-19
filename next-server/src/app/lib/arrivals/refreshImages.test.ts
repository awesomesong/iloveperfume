import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * 수집 향수의 사진은 공식 사이트 주소를 그대로 링크한다. 브랜드가 사진을 다시 올려 옛 파일이 지워지면(404)
 * 상품 목록의 새 주소로 바꾼다. 열리는 사진과 관리자가 올린 사진은 건드리지 않는다.
 */
const db = vi.hoisted(() => ({ fragrance: { findMany: vi.fn(), updateMany: vi.fn() } }));
vi.mock("@/prisma/db", () => ({ default: db }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { revalidatePath } from "next/cache";
import { refreshImages } from "./refreshImages";
import type { ArrivalSource, RawArrival } from "./types";

const PAGE = "https://shop.example.com/products/rose";
const OLD = "https://cdn.example.com/old.png";
const NEW = "https://cdn.example.com/new.png";
const ADMIN = "https://res.cloudinary.com/x/admin.png";

const raw = (images: string[], title = "Rose Eau de Parfum"): RawArrival => ({
  source: { host: "shop.example.com", kind: "SHOPIFY", brand: "Brand", aliases: [] as string[] } as ArrivalSource,
  title,
  url: PAGE,
  bodyText: "",
  category: "",
  tags: [],
  variantTitles: [],
  images,
  publishedAt: new Date(0),
});

/** 주소별 응답 상태 — 목록에 없으면 200, "timeout"이면 네트워크 실패 */
let statusOf: Record<string, number | "timeout"> = {};
const later = () => Date.now() + 60_000;
const stored = (images: string[]) =>
  db.fragrance.findMany.mockResolvedValue([{ id: "rose", slug: "brand-1", name: "Rose", images, officialUrl: PAGE }]);
const saved = () => db.fragrance.updateMany.mock.calls.map(([arg]) => arg.data.images);

beforeEach(() => {
  vi.stubEnv("CLOUDINARY_CLOUD_NAME", "x");
  statusOf = {};
  vi.mocked(revalidatePath).mockReset();
  db.fragrance.findMany.mockReset();
  db.fragrance.updateMany.mockReset().mockResolvedValue({ count: 1 });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const status = statusOf[url] ?? 200;
      if (status === "timeout") throw new Error("timeout");
      return new Response(null, { status, headers: { "content-type": "image/png" } });
    }),
  );
});

describe("수집 향수 사진 주소 살리기", () => {
  it.each([404, 410])("저장된 사진이 지워졌으면(%i) 상품 목록의 새 사진으로 바꾼다", async (status) => {
    statusOf = { [OLD]: status };
    stored([OLD]);

    const result = await refreshImages([raw([NEW])], { deadline: later() });

    expect(saved()).toEqual([[NEW]]);
    expect(result).toEqual({ replaced: 1, checked: 1, unchecked: 0 });
    expect(revalidatePath).toHaveBeenCalledWith("/perfume/brand-1");
  });

  it.each([200, 403, 500, "timeout"] as const)("지워졌다고 볼 수 없으면(%s) 그대로 둔다", async (status) => {
    statusOf = { [OLD]: status };
    stored([OLD]);

    await refreshImages([raw([NEW])], { deadline: later() });

    expect(saved()).toEqual([]);
  });

  it("관리자가 올린 사진은 404여도 바꾸지 않고, 브랜드 사진이 지워져도 남긴다", async () => {
    stored([ADMIN]);
    await refreshImages([raw([NEW])], { deadline: later() });
    expect(saved()).toEqual([]);

    statusOf = { [ADMIN]: 404 };
    await refreshImages([raw([NEW])], { deadline: later() });
    expect(saved()).toEqual([]);

    statusOf = { [ADMIN]: 404, [OLD]: 404 };
    stored([ADMIN, OLD]);
    await refreshImages([raw([NEW])], { deadline: later() });
    expect(saved()).toEqual([[ADMIN, NEW]]);
  });

  it("브랜드도 Cloudinary를 쓰거나 사진 서버를 옮겨도, 우리 계정에 올린 사진만 남긴다", async () => {
    const brandOld = "https://res.cloudinary.com/brand/old.png";
    const brandNew = "https://res.cloudinary.com/brand/new.png";
    statusOf = { [brandOld]: 404 };
    stored([ADMIN, brandOld]);
    await refreshImages([raw([brandNew])], { deadline: later() });
    expect(saved()).toEqual([[ADMIN, brandNew]]);

    db.fragrance.updateMany.mockClear();
    statusOf = { [OLD]: 404 };
    stored([OLD, "https://cdn.example.com/old-2.png"]);
    await refreshImages([raw([brandNew])], { deadline: later() });
    expect(saved()).toEqual([[brandNew]]);
  });

  it("Cloudinary 설정이 없으면 관리자 사진을 구별할 수 없으므로 아무것도 바꾸지 않는다", async () => {
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "");
    statusOf = { [OLD]: 404 };
    stored([ADMIN, OLD]);

    await refreshImages([raw([NEW])], { deadline: later() }).catch(() => {});

    expect(saved()).toEqual([]);
  });

  it("사진을 확인하다 시간이 다 되면 새 사진까지 확인하지 않고 멈춘다", async () => {
    stored([OLD]);
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init: RequestInit) => new Promise((_, reject) => init.signal!.addEventListener("abort", () => reject(new Error("timeout"))))),
    );
    const startedAt = Date.now();

    await refreshImages([raw([NEW])], { deadline: startedAt + 200 });

    expect(Date.now() - startedAt).toBeLessThan(1_000);
  });

  it.each([404, 403, "timeout"] as const)("새 사진이 열리지 않으면(%s) 바꾸지 않는다", async (status) => {
    statusOf = { [OLD]: 404, [NEW]: status };
    stored([OLD]);

    await refreshImages([raw([NEW])], { deadline: later() });

    expect(saved()).toEqual([]);
  });

  it("새 사진 가운데 일부만 열리면 열리는 것만으로 바로 바꾼다", async () => {
    const [broken, slow] = ["https://cdn.example.com/broken.png", "https://cdn.example.com/slow.png"];
    statusOf = { [OLD]: 404, [broken]: 404, [slow]: "timeout" };
    stored([OLD]);

    await refreshImages([raw([broken, NEW, slow])], { deadline: later() });

    expect(saved()).toEqual([[NEW]]);
  });

  it("바꾸면 열리는 사진이 더 줄어들 때는 바꾸지 않는다", async () => {
    statusOf = { [OLD]: 404, "https://cdn.example.com/broken.png": 404 };
    stored([OLD, "https://cdn.example.com/a.png", "https://cdn.example.com/b.png"]);

    await refreshImages([raw([NEW, "https://cdn.example.com/broken.png"])], { deadline: later() });

    expect(saved()).toEqual([]);
  });

  it.each(["Rose Scented Candle", "Oud Eau de Parfum"])("같은 주소가 다른 상품(%s)이 됐으면 사진을 가져오지 않는다", async (title) => {
    statusOf = { [OLD]: 404 };
    stored([OLD]);

    await refreshImages([raw([NEW], title)], { deadline: later() });

    expect(saved()).toEqual([]);
  });

  it("확인하는 사이 관리자가 사진을 고쳤으면 덮어쓰지 않는다", async () => {
    statusOf = { [OLD]: 404 };
    stored([OLD]);
    db.fragrance.updateMany.mockResolvedValue({ count: 0 });

    const result = await refreshImages([raw([NEW])], { deadline: later() });

    expect(db.fragrance.updateMany.mock.calls[0][0].where).toEqual({ id: "rose", images: { equals: [OLD] } });
    expect(result.replaced).toBe(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("시간이 지났으면 요청하지 않고 다음 실행으로 넘긴다", async () => {
    stored([OLD]);

    const result = await refreshImages([raw([NEW])], { deadline: Date.now() - 1 });

    expect(fetch).not.toHaveBeenCalled();
    expect(result).toEqual({ replaced: 0, checked: 0, unchecked: 1 });
  });

  it("저장 없이 보기(dryRun)는 바꿀 것을 세기만 하고 DB를 바꾸지 않는다", async () => {
    statusOf = { [OLD]: 404 };
    stored([OLD]);

    const result = await refreshImages([raw([NEW])], { deadline: later(), dryRun: true });

    expect(db.fragrance.updateMany).not.toHaveBeenCalled();
    expect(result.replaced).toBe(1);
  });
});
