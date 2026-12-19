import { describe, expect, it } from "vitest";
import { resolveImageSrc } from "./imageSrc";

const CLOUDINARY = "https://res.cloudinary.com/demo/image/upload/v1/scan/a.jpg";
const SHOPIFY = "https://cdn.shopify.com/s/files/1/a_2000x2000.png?v=1797300090";

describe("resolveImageSrc", () => {
  it("Cloudinary 사진은 f_auto,q_auto를 붙이고, 폭을 주면 그 폭 이하로 줄인다", () => {
    expect(resolveImageSrc(CLOUDINARY)).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1/scan/a.jpg",
    );
    expect(resolveImageSrc(CLOUDINARY, 900)).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_900/v1/scan/a.jpg",
    );
  });

  it("이미 변환이 붙은 Cloudinary 주소는 그대로 둔다", () => {
    const src = "https://res.cloudinary.com/demo/image/upload/w_200/v1/a.jpg";
    expect(resolveImageSrc(src, 900)).toBe(src);
  });

  it("Shopify 사진은 v를 지키고 폭만 정한다. 이미 있던 폭은 바꾼다", () => {
    expect(resolveImageSrc(SHOPIFY, 800)).toBe(`${SHOPIFY}&width=800`);
    expect(resolveImageSrc(`${SHOPIFY}&width=200`, 800)).toBe(`${SHOPIFY}&width=800`);
    expect(resolveImageSrc(SHOPIFY)).toBe(SHOPIFY);
  });

  it("http로 저장된 카카오 프로필은 https로 받는다", () => {
    expect(resolveImageSrc("http://k.kakaocdn.net/a.jpg")).toBe("https://k.kakaocdn.net/a.jpg");
    expect(resolveImageSrc("http://img1.kakaocdn.net/a.jpg")).toBe("https://img1.kakaocdn.net/a.jpg");
  });

  it("그 밖의 주소는 그대로 둔다", () => {
    for (const src of ["https://brand.example.com/a.jpg", "http://brand.example.com/a.jpg", "/image/ilp_chat.png"]) {
      expect(resolveImageSrc(src, 800)).toBe(src);
    }
  });
});
