import { describe, expect, it, vi } from "vitest";

vi.mock("@/prisma/db", () => ({ default: {} }));

import { toImageUrls } from "./filterArrivals";

const PAGE = "https://www.loewe.com/int/en/perfumes/solo.html";
const PATH = "/dw/image/v2/BBPC_PRD/on/demandware.static/-/Sites-Loewe_master/default/dw1/images_rd/1F.jpg";

describe("저장할 사진 주소", () => {
  it("Salesforce 내부 서버 주소는 공식 사이트 주소로 바꾸고, 잘리는 세로 크기(sh)는 뺀다", () => {
    const images = [`https://loewe-composable-production.mobify-storefront.com${PATH}?sw=1200&sh=630`];

    expect(toImageUrls(images, PAGE)).toEqual([`https://www.loewe.com${PATH}?sw=1200`]);
  });

  it("다른 사이트의 주소는 그대로 두고, 상대 주소만 푼다", () => {
    const shopify = "https://cdn.shopify.com/s/files/1/a.png?v=1&sh=630";

    expect(toImageUrls([shopify, "/img/b.png", "http://x.com/c.png"], PAGE)).toEqual([shopify, "https://www.loewe.com/img/b.png"]);
  });
});
