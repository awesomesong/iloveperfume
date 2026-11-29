import { describe, expect, it } from "vitest";
import { looksLikePerfume, perfumeUrlScore } from "./perfumeSignals";

describe("looksLikePerfume", () => {
  it("이름이나 유형에 향수 표현이 있으면 향수다", () => {
    expect(looksLikePerfume("Santal 33 Eau de Parfum", "")).toBe(true);
    expect(looksLikePerfume("Flashpoint", "Eau de Parfum")).toBe(true);
    expect(looksLikePerfume("블랑쉬 오 드 퍼퓸", "")).toBe(true);
  });

  it("세트·샘플·다른 제품은 향수가 아니다", () => {
    expect(looksLikePerfume("Discovery Set", "Fragrance")).toBe(false);
    expect(looksLikePerfume("블랑쉬 향수 세트", "")).toBe(false);
    expect(looksLikePerfume("Santal", "Candle")).toBe(false);
  });

  it("15ml 이하 소용량은 빼고, 100ml는 남긴다", () => {
    expect(looksLikePerfume("Rose Eau de Parfum 10ml", "")).toBe(false);
    expect(looksLikePerfume("Rose Eau de Parfum 100ml", "")).toBe(true);
  });

  it("품번만 있는 이름은 향수가 아니다", () => {
    expect(looksLikePerfume("DIFFMLM15", "Eau de Parfum")).toBe(false);
  });

  it("이름이 향 이름뿐이면 소개문 첫머리로 판단한다", () => {
    expect(looksLikePerfume("Hakuna Matata", "", "A warm scent of amber and fig.")).toBe(true);
    expect(looksLikePerfume("Hakuna Matata", "", "Scented candle with amber and fig.")).toBe(false);
    expect(looksLikePerfume("Hakuna Matata", "", "")).toBe(false);
  });
});

describe("perfumeUrlScore", () => {
  it("주소에 향수 단품 표현이 있으면 2, 힌트만 있으면 1", () => {
    expect(perfumeUrlScore("https://shop.example/products/santal-eau-de-parfum")).toBe(2);
    expect(perfumeUrlScore("https://shop.example/collections/fragrance/santal")).toBe(1);
  });

  it("홈·바디 제품 표현이 있으면 깎는다", () => {
    expect(perfumeUrlScore("https://shop.example/home-fragrance/santal")).toBe(-2);
  });

  it("사이트 이름은 보지 않는다", () => {
    expect(perfumeUrlScore("https://room1015.com/products/abc")).toBe(0);
    expect(perfumeUrlScore("https://bdkparfums.com/products/abc")).toBe(0);
  });
});
