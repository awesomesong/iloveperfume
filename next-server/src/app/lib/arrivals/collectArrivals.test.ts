import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:dns/promises", () => ({ lookup: vi.fn(async () => [{ address: "93.184.216.34", family: 4 }]) }));

import { collectShopify, collectSitemapBacklog, fillThinBodies, type SeenChanges, type SeenStore, type SeenUrl } from "./collectArrivals";
import { FEED_PAGE_SIZE } from "./config";
import type { ArrivalCandidate, ArrivalSource } from "./types";

const source = { id: "s", host: "shop.example.com", brand: "Brand", aliases: [] as string[], baselineAt: new Date(0) } as unknown as ArrivalSource;
const later = () => Date.now() + 60_000;

let statusOf: (url: string) => number;
let bodyOf: (url: string) => string;
beforeEach(() => {
  statusOf = () => 200;
  bodyOf = () => "";
  vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(bodyOf(url), { status: statusOf(url), headers: { "content-type": "application/json" } })));
});

describe("Shopify 상품 목록", () => {
  const products = Array.from({ length: FEED_PAGE_SIZE }, (_, i) => ({ title: `Rose ${i}`, handle: `rose-${i}`, published_at: "2020-01-01T00:00:00Z" }));

  it("뒤 페이지를 읽지 못하면 일부만 돌려주지 않고 실패로 알린다", async () => {
    bodyOf = () => JSON.stringify({ products });
    statusOf = (url) => (url.includes("page=2") ? 500 : 200);

    await expect(collectShopify(source, later())).rejects.toThrow();
  });

  it("마지막 페이지까지 읽으면 모두 돌려준다", async () => {
    bodyOf = (url) => JSON.stringify({ products: url.includes("page=2") ? products.slice(0, 3) : products });

    expect(await collectShopify(source, later())).toHaveLength(FEED_PAGE_SIZE + 3);
  });
});

describe("사이트맵 상품 페이지의 일시 오류", () => {
  const url = (name: string) => `https://shop.example.com/products/${name}-eau-de-parfum`;
  const run = async (names: string[]) => {
    const entries: SeenUrl[] = names.map((name) => ({ url: url(name), perfume: null, firstSeenAt: new Date(0) }));
    let marked: SeenChanges["marked"] = [];
    const store: SeenStore = { load: async () => entries, unsaved: async () => new Set(), save: async (_, changes) => void (marked = changes.marked) };
    const result = await collectSitemapBacklog(source, store, 1, later());
    return { marked, ...result };
  };

  it("사이트가 5xx를 주면 '향수 아님'으로 기록하지 않고 남겨 둔다", async () => {
    statusOf = () => 503;

    expect(await run(["rose"])).toMatchObject({ marked: [], opened: 0, pending: 1 });
  });

  it("오류 나는 상품이 앞에 있어도 다음 상품을 연다", async () => {
    statusOf = (u) => (u.includes("amber") ? 500 : 404);

    expect(await run(["amber", "rose"])).toMatchObject({ marked: [{ url: url("rose"), perfume: false }], opened: 1, pending: 1 });
  });

  it("사이트는 열리는데 남은 상품만 계속 오류면 끝낸 것으로 기록한다 — 채우기가 영영 끝나지 않는 것을 막는다", async () => {
    statusOf = (u) => (u.includes("amber") ? 500 : 200);

    expect(await run(["amber"])).toMatchObject({ marked: [{ url: url("amber"), perfume: false }], pending: 0 });
  });
});

describe("용량만 다른 상품", () => {
  const entry = (name: string): SeenUrl => ({ url: `https://shop.example.com/products/${name}`, perfume: null, firstSeenAt: new Date(0) });
  const run = async (names: string[]) => {
    let marked: SeenChanges["marked"] = [];
    const store: SeenStore = { load: async () => names.map(entry), unsaved: async () => new Set(), save: async (_, changes) => void (marked = changes.marked) };
    const { pending } = await collectSitemapBacklog(source, store, 1, later());
    return { marked: marked.map(({ url }) => url.split("/").pop()), pending };
  };

  it("대표 상품을 아직 열지 않았으면 나머지 용량도 끝낸 것으로 기록하지 않는다", async () => {
    statusOf = () => 404;

    expect(await run(["amber-parfum", "rose-parfum-50ml", "rose-parfum-100ml"])).toEqual({ marked: ["amber-parfum"], pending: 2 });
  });

  it("대표 상품만 계속 오류면 나머지 용량까지 끝낸 것으로 기록한다", async () => {
    statusOf = (u) => (u.includes("rose") ? 500 : 200);

    const { marked, pending } = await run(["rose-parfum-50ml", "rose-parfum-100ml"]);

    expect(marked).toHaveLength(2);
    expect(pending).toBe(0);
  });

  it("대표 상품을 열어 판정했으면 나머지 용량은 열지 않고 끝낸다", async () => {
    statusOf = () => 404;

    const { marked, pending } = await run(["rose-parfum-50ml", "rose-parfum-100ml"]);

    expect(marked).toHaveLength(2);
    expect(pending).toBe(0);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("여러 번에 나눠 채우기", () => {
  /** DB처럼 기록을 이어 가는 저장소 — 저장된 향수는 없다 */
  const memoryStore = (names: string[]) => {
    const entries: SeenUrl[] = names.map((name) => ({ url: `https://shop.example.com/products/${name}`, perfume: null, firstSeenAt: new Date(0) }));
    const store: SeenStore = {
      load: async () => entries.map((entry) => ({ ...entry })),
      unsaved: async (urls) => new Set(urls),
      save: async (_, { marked }) => {
        for (const { url, perfume } of marked) entries.find((entry) => entry.url === url)!.perfume = perfume;
      },
    };
    return { entries, store };
  };
  afterEach(() => void vi.useRealTimers());

  it("향수로 확인했지만 저장하지 못한 상품은 다른 용량이 끝났어도 다시 연다", async () => {
    const { store } = memoryStore(["rose-parfum-100ml", "rose-parfum-50ml"]);
    bodyOf = () => `<script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: "Rose Eau de Parfum", image: "https://img.com/a.jpg", description: "향" })}</script>`;

    expect((await collectSitemapBacklog(source, store, 1, later())).collected).toHaveLength(1);
    expect((await collectSitemapBacklog(source, store, 1, later())).collected).toHaveLength(1);
  });

  it("계속 오류 나는 상품이 앞에 많아도 며칠 안에 뒤의 상품을 연다", async () => {
    const { entries, store } = memoryStore([..."abcdefghijkl"].map((letter) => `amber-${letter}x-parfum`).concat("rose-parfum"));
    statusOf = (u) => (u.includes("amber") ? 500 : 404);
    vi.useFakeTimers({ toFake: ["Date", "setTimeout"] });

    for (let day = 0; day < 4; day++) {
      vi.setSystemTime(day * 86_400_000);
      const run = collectSitemapBacklog(source, store, 1, Date.now() + 60_000);
      await vi.advanceTimersByTimeAsync(30_000);
      await run;
    }

    expect(entries.filter((entry) => entry.perfume !== null).map((entry) => entry.url)).toEqual(["https://shop.example.com/products/rose-parfum"]);
  });
});

describe("짧은 소개문 보충", () => {
  const candidate = (host: string) => ({ officialUrl: `https://${host}/p`, bodyText: "", images: [] as string[] }) as unknown as ArrivalCandidate;

  it("5xx는 근거 없음이 아니라 아직 읽지 못한 것으로 남긴다", async () => {
    statusOf = () => 502;

    expect((await fillThinBodies([candidate("a.com")], later())).unread).toHaveLength(1);
  });

  it("한 사이트가 요청을 막아도 다른 사이트는 읽는다", async () => {
    statusOf = (u) => (u.includes("a.com") ? 429 : 404);

    const { unread } = await fillThinBodies([candidate("a.com"), candidate("a.com"), candidate("b.com")], later());

    expect(unread.map((item) => item.officialUrl)).toEqual(["https://a.com/p", "https://a.com/p"]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
