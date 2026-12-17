import { describe, expect, it } from "vitest";
import { resolveImageSrc } from "./imageSrc";

const CLOUDINARY = "https://res.cloudinary.com/demo/image/upload/v1/scan/a.jpg";

describe("resolveImageSrc", () => {
  it("Cloudinary 사진은 Vercel 변환 없이 f_auto,q_auto를 붙인다", () => {
    expect(resolveImageSrc(CLOUDINARY)).toEqual({
      src: "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1/scan/a.jpg",
      unoptimized: true,
    });
  });

  it("폭을 주면 Cloudinary가 그 폭 이하로 줄인다", () => {
    expect(resolveImageSrc(CLOUDINARY, { width: 900 })).toEqual({
      src: "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_900/v1/scan/a.jpg",
      unoptimized: true,
    });
  });

  it("이미 변환이 붙은 Cloudinary 주소는 그대로 둔다", () => {
    const src = "https://res.cloudinary.com/demo/image/upload/w_200/v1/a.jpg";
    expect(resolveImageSrc(src, { width: 900 })).toEqual({ src, unoptimized: true });
  });

  it("허용 목록에 없는 외부 사진은 원본 주소로 그린다", () => {
    expect(resolveImageSrc("https://brand.example.com/a.jpg").unoptimized).toBe(true);
  });

  it("허용 목록 호스트와 저장소 안 그림은 Vercel 변환을 쓴다", () => {
    expect(resolveImageSrc("https://cdn.shopify.com/a.jpg").unoptimized).toBe(false);
    expect(resolveImageSrc("/image/ilp_chat.png").unoptimized).toBe(false);
  });
});
