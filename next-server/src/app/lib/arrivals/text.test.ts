import { describe, expect, it } from "vitest";
import { effectiveTextLength, htmlToText, stripAccents, toKey } from "./text";

describe("stripAccents", () => {
  it("악센트를 뗀다", () => {
    expect(stripAccents("Éclat de Néroli")).toBe("Eclat de Neroli");
  });
});

describe("toKey", () => {
  it("악센트·대소문자·공백·기호를 무시한다", () => {
    expect(toKey("Maison Francis Kurkdjian — Baccarat Rouge 540")).toBe("maisonfranciskurkdjianbaccaratrouge540");
    expect(toKey("Éclat")).toBe(toKey("eclat"));
  });
});

describe("effectiveTextLength", () => {
  it("한글·한자·가나는 2자로, 영문은 1자로 센다", () => {
    expect(effectiveTextLength("ab")).toBe(2);
    expect(effectiveTextLength("향수")).toBe(4);
    expect(effectiveTextLength("香水")).toBe(4);
    expect(effectiveTextLength("향수 ab")).toBe(7);
  });
});

describe("htmlToText", () => {
  it("문단 경계는 줄바꿈으로 남겨 앞뒤 글이 붙지 않게 한다", () => {
    expect(htmlToText("<p>Cashmeran</p><p>Heart notes</p>")).toBe("Cashmeran\nHeart notes");
  });

  it("인라인 태그는 지우고 공백을 하나로 줄인다", () => {
    expect(htmlToText("<span>Top  notes:</span>\n <b>bergamot</b>")).toBe("Top notes: bergamot");
  });

  it("이름·숫자 엔티티를 글자로 되돌리고, 모르는 엔티티는 그대로 둔다", () => {
    expect(htmlToText("Rose &amp; Oud &#39;N&deg;5&#x27; &eacute;t&eacute; &unknown;")).toBe("Rose & Oud 'N°5' été &unknown;");
  });

  it("빈 문단은 버린다", () => {
    expect(htmlToText("<p></p><div> </div><p>Musk</p>")).toBe("Musk");
  });
});
