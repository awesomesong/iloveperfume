import { describe, expect, it } from "vitest";
import { compactText, createTitleSimilarity, isSimilarToAny, titleGrams } from "./dedupe";

describe("titleGrams", () => {
  it("[속보]·(종합) 같은 머리말은 비교에서 뺀다", () => {
    const grams = titleGrams("[속보] (종합) 샤넬");
    expect([...grams]).toEqual(["샤넬"]);
  });

  it("단어 경계를 넘는 바이그램은 만들지 않는다", () => {
    expect([...titleGrams("샤넬 향수")]).toEqual(["샤넬", "향수"]);
  });

  it("한 글자 단어는 그 글자를 그대로 쓴다", () => {
    expect([...titleGrams("美 향수")]).toEqual(["美", "향수"]);
  });
});

describe("compactText", () => {
  it("소문자로 바꾸고 글자와 숫자만 남긴다", () => {
    expect(compactText("Jo Malone, London!")).toBe("jomalonelondon");
  });
});

describe("createTitleSimilarity", () => {
  // news/config.ts의 실측 예시 제목
  const sameA = "샤넬 뷰티, 정국과 향수 3종 화보 공개";
  const sameB = "정국, 샤넬 향수 3종 담은 보그 코리아 12월호 커버";
  const otherA = "디올, 성수 향수 팝업 오픈";
  const otherB = "디올 소바쥬 엘릭서 국내 출시";
  const similarity = createTitleSimilarity([sameA, sameB, otherA, otherB, "향수 신제품 출시", "겨울 향수 추천"]);

  it("같은 제목은 1이다", () => {
    expect(similarity(sameA, sameA)).toBeCloseTo(1);
  });

  it("겹치는 글자가 없으면 0이다", () => {
    expect(similarity("샤넬", "디올")).toBe(0);
    expect(similarity("", sameA)).toBe(0);
  });

  it("고유명사가 겹치는 같은 소식이, 같은 브랜드의 다른 소식보다 더 비슷하다", () => {
    expect(similarity(sameA, sameB)).toBeGreaterThan(similarity(otherA, otherB));
  });

  it("흔한 단어(향수)만 겹치는 제목은 고유명사가 겹치는 제목보다 덜 비슷하다", () => {
    expect(similarity(sameA, "겨울 향수 추천")).toBeLessThan(similarity(sameA, sameB));
  });
});

describe("isSimilarToAny", () => {
  const similarity = createTitleSimilarity(["샤넬 향수", "디올 향수"]);

  it("하나라도 기준 이상이면 true", () => {
    expect(isSimilarToAny(similarity, "샤넬 향수", ["디올 향수", "샤넬 향수"], 0.9)).toBe(true);
  });

  it("모두 기준 미만이거나 비교 대상이 없으면 false", () => {
    expect(isSimilarToAny(similarity, "샤넬 향수", ["디올"], 0.5)).toBe(false);
    expect(isSimilarToAny(similarity, "샤넬 향수", [], 0)).toBe(false);
  });
});
