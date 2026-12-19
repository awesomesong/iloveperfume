import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:dns/promises", () => ({ lookup: vi.fn(async () => [{ address: "93.184.216.34", family: 4 }]) }));

/**
 * 수집 향수의 사진은 공식 사이트 주소를 그대로 링크한다. 안 열리는 사진은 새 주소로 바꾸거나 빼 두고(brokenImages),
 * 열리는 사진이 하나도 없으면 images를 비워 숨긴다. 열리는 사진과 관리자가 올린 사진은 건드리지 않는다.
 */
const db = vi.hoisted(() => ({ fragrance: { findMany: vi.fn(), updateMany: vi.fn() } }));
vi.mock("@/prisma/db", () => ({ default: db }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { revalidatePath } from "next/cache";
import { refreshImages } from "./refreshImages";
import type { ArrivalSource, RawArrival } from "./types";

const PAGE = "https://shop.example.com/products/rose";
const [OLD, OLD2, OLD3, NEW, NEW2] = ["old", "old2", "old3", "new", "new2"].map((name) => `https://cdn.example.com/${name}.png`);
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

type Status = number | "timeout";
/** 저장된 향수 하나를 두고 실행한다. statusOf에 없는 주소는 200 */
async function run({
  images,
  broken = [],
  listed = [],
  statusOf = {},
  deadline = Date.now() + 60_000,
  dryRun,
}: {
  images: string[];
  broken?: string[];
  listed?: RawArrival[];
  statusOf?: Record<string, Status>;
  deadline?: number;
  dryRun?: boolean;
}) {
  db.fragrance.findMany.mockResolvedValue([{ id: "rose", slug: "brand-1", name: "Rose", images, brokenImages: broken, officialUrl: PAGE }]);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const status = statusOf[url] ?? 200;
      if (status === "timeout") throw new Error("timeout");
      return new Response(null, { status, headers: { "content-type": "image/png" } });
    }),
  );
  const result = await refreshImages(listed, { deadline, dryRun });
  return { result, saved: db.fragrance.updateMany.mock.calls[0]?.[0].data };
}

beforeEach(() => {
  vi.stubEnv("CLOUDINARY_CLOUD_NAME", "x");
  vi.mocked(revalidatePath).mockReset();
  db.fragrance.findMany.mockReset();
  db.fragrance.updateMany.mockReset().mockResolvedValue({ count: 1 });
});

describe("안 열리는 사진 빼기", () => {
  it.each([404, 410])("하나라도 열리면 안 열리는(%i) 사진만 빼고 향수를 남긴다", async (status) => {
    const { saved, result } = await run({ images: [OLD, OLD2, OLD3], statusOf: { [OLD]: status, [OLD3]: status } });

    expect(saved).toEqual({ images: [OLD2], brokenImages: [OLD, OLD3] });
    expect(result).toEqual({ changed: 1, hidden: [], shown: [], checked: 1, unchecked: 0 });
    expect(revalidatePath).toHaveBeenCalledWith("/perfume/brand-1");
  });

  it("모두 안 열리면 images를 비워 숨긴다", async () => {
    const { saved, result } = await run({ images: [OLD, OLD2], statusOf: { [OLD]: 404, [OLD2]: 404 } });

    expect(saved).toEqual({ images: [], brokenImages: [OLD, OLD2] });
    expect(result.hidden).toEqual(["brand-1"]);
  });

  it("뺀 사진이 다시 열리면 되돌려 다시 보인다", async () => {
    const { saved, result } = await run({ images: [], broken: [OLD, OLD2], statusOf: { [OLD2]: 404 } });

    expect(saved).toEqual({ images: [OLD], brokenImages: [OLD2] });
    expect(result.shown).toEqual(["brand-1"]);
  });

  it.each([200, 403, 500, "timeout"] as const)("지워졌다고 볼 수 없으면(%s) 그대로 둔다", async (status) => {
    expect((await run({ images: [OLD], listed: [raw([NEW])], statusOf: { [OLD]: status } })).saved).toBeUndefined();
  });

  it("여전히 안 열리는 사진은 다시 저장하지 않는다", async () => {
    expect((await run({ images: [], broken: [OLD], statusOf: { [OLD]: 404 } })).saved).toBeUndefined();
  });
});

describe("상품 목록의 새 사진으로 바꾸기", () => {
  it("열리는 새 사진만으로 바꾸고, 안 열린 새 사진은 다시 열릴 때를 위해 남겨 둔다", async () => {
    const { saved } = await run({ images: [OLD], listed: [raw([NEW, NEW2])], statusOf: { [OLD]: 404, [NEW]: 404 } });

    expect(saved).toEqual({ images: [NEW2], brokenImages: [NEW] });
  });

  it("목록의 사진이 지금 사진과 같으면 잠깐 안 열린 사진의 주소를 잃지 않는다", async () => {
    const { saved } = await run({ images: [OLD, OLD2], listed: [raw([OLD, OLD2])], statusOf: { [OLD]: 404 } });

    expect(saved).toEqual({ images: [OLD2], brokenImages: [OLD] });
  });

  it("숨긴 향수도 새 사진이 생기면 다시 보인다", async () => {
    const { saved, result } = await run({ images: [], broken: [OLD], listed: [raw([NEW])], statusOf: { [OLD]: 404 } });

    expect(saved).toEqual({ images: [NEW], brokenImages: [] });
    expect(result.shown).toEqual(["brand-1"]);
  });

  it("바꾸면 열리는 사진이 더 줄어들 때는 안 열리는 것만 뺀다", async () => {
    const { saved } = await run({ images: [OLD, OLD2, OLD3], listed: [raw([NEW])], statusOf: { [OLD]: 404 } });

    expect(saved).toEqual({ images: [OLD2, OLD3], brokenImages: [OLD] });
  });

  it.each(["Rose Scented Candle", "Oud Eau de Parfum"])("같은 주소가 다른 상품(%s)이 됐으면 그 사진을 가져오지 않는다", async (title) => {
    const { saved } = await run({ images: [OLD], listed: [raw([NEW], title)], statusOf: { [OLD]: 404 } });

    expect(saved).toEqual({ images: [], brokenImages: [OLD] });
  });
});

describe("관리자가 올린 사진", () => {
  it("안 열려도 빼지 않고, 브랜드 사진을 바꿀 때도 남긴다", async () => {
    expect((await run({ images: [ADMIN], listed: [raw([NEW])], statusOf: { [ADMIN]: 404 } })).saved).toBeUndefined();

    const { saved } = await run({ images: [ADMIN, OLD], listed: [raw([NEW])], statusOf: { [ADMIN]: 404, [OLD]: 404 } });
    expect(saved).toEqual({ images: [ADMIN, NEW], brokenImages: [] });
  });

  it("사진 순서를 바꾸지 않는다 — 첫 사진이 대표 사진이다", async () => {
    expect((await run({ images: [OLD, ADMIN] })).saved).toBeUndefined();

    const { saved } = await run({ images: [OLD, ADMIN], listed: [raw([NEW])], statusOf: { [OLD]: 404 } });
    expect(saved).toEqual({ images: [NEW, ADMIN], brokenImages: [] });
  });

  it("브랜드도 Cloudinary를 쓰면 계정 이름으로 구별한다", async () => {
    const brandImage = "https://res.cloudinary.com/brand/old.png";

    const { saved } = await run({ images: [ADMIN, brandImage], statusOf: { [brandImage]: 404 } });

    expect(saved).toEqual({ images: [ADMIN], brokenImages: [brandImage] });
  });

  it("Cloudinary 설정이 없으면 구별할 수 없으므로 아무것도 바꾸지 않는다", async () => {
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "");

    await expect(run({ images: [ADMIN, OLD], statusOf: { [OLD]: 404 } })).rejects.toThrow();

    expect(db.fragrance.updateMany).not.toHaveBeenCalled();
  });

  it("확인하는 사이 관리자가 사진을 고쳤으면 덮어쓰지 않는다", async () => {
    db.fragrance.updateMany.mockResolvedValue({ count: 0 });

    const { result } = await run({ images: [OLD], statusOf: { [OLD]: 404 } });

    expect(db.fragrance.updateMany.mock.calls[0][0].where).toEqual({ id: "rose", images: { equals: [OLD] }, brokenImages: { equals: [] } });
    expect(result).toMatchObject({ changed: 0, hidden: [] });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("시간과 저장 없이 보기", () => {
  it("시간이 지났으면 요청하지 않고 다음 실행으로 넘긴다", async () => {
    const { result } = await run({ images: [OLD], deadline: Date.now() - 1 });

    expect(fetch).not.toHaveBeenCalled();
    expect(result).toMatchObject({ checked: 0, unchecked: 1 });
  });

  it("새 사진을 확인하다 시간이 다 되면 숨기지 않고 다음 실행으로 넘긴다", async () => {
    db.fragrance.findMany.mockResolvedValue([{ id: "rose", slug: "brand-1", name: "Rose", images: [OLD], brokenImages: [], officialUrl: PAGE }]);
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init: RequestInit) =>
        url === OLD
          ? Promise.resolve(new Response(null, { status: 404 }))
          : new Promise((_, reject) => init.signal!.addEventListener("abort", () => reject(new Error("timeout")))),
      ),
    );
    const startedAt = Date.now();

    const result = await refreshImages([raw([NEW])], { deadline: startedAt + 200 });

    expect(Date.now() - startedAt).toBeLessThan(1_000);
    expect(db.fragrance.updateMany).not.toHaveBeenCalled();
    expect(result).toMatchObject({ checked: 0, unchecked: 1 });
  });

  it("저장 없이 보기(dryRun)는 세기만 하고 DB를 바꾸지 않는다", async () => {
    const { saved, result } = await run({ images: [OLD], statusOf: { [OLD]: 404 }, dryRun: true });

    expect(saved).toBeUndefined();
    expect(result).toMatchObject({ changed: 1, hidden: ["brand-1"] });
  });
});
