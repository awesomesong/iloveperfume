import { describe, expect, it } from "vitest";
import {
    BLEND_PAGE_TITLE,
    blendPageTitle,
    blendResultTitle,
    parseBlendParams,
    parseBlendSearch,
    toBlendSearch,
} from "./blendParams";
import { DEFAULT_BOTTLE_ID } from "./bottleShapes";
import { DEFAULT_COLOR_ID } from "./perfumeColors";
import { MAX_LAYER_NOTES } from "./scentNotes";

describe("parseBlendParams", () => {
    it("값이 없으면 병 고르기부터 기본 병·기본 색으로 시작한다", () => {
        expect(parseBlendParams({})).toEqual({
            step: "bottle",
            bottleId: DEFAULT_BOTTLE_ID,
            colorId: DEFAULT_COLOR_ID,
            notes: { top: [], middle: [], base: [] },
        });
    });

    it("주소를 손으로 고쳐 모르는 병·색·단계·향이 들어와도 기본값으로 연다", () => {
        const state = parseBlendParams({ step: "nope", bottle: "nope", color: "nope", top: "nope,lemon" });
        expect(state.step).toBe("bottle");
        expect(state.bottleId).toBe(DEFAULT_BOTTLE_ID);
        expect(state.colorId).toBe(DEFAULT_COLOR_ID);
        expect(state.notes.top).toEqual(["lemon"]);
    });

    it("앞 층에 담은 향은 다음 층에서 버린다", () => {
        const { notes } = parseBlendParams({ top: "bergamot,rose", middle: "rose,jasmine" });
        expect(notes.top).toEqual(["bergamot", "rose"]);
        expect(notes.middle).toEqual(["jasmine"]);
    });

    it(`한 층에는 ${MAX_LAYER_NOTES}개까지만 담는다`, () => {
        const { notes } = parseBlendParams({ top: "bergamot,lemon,lime" });
        expect(notes.top).toHaveLength(MAX_LAYER_NOTES);
        expect(notes.top).toEqual(["bergamot", "lemon"]);
    });

    it("결과 단계인데 빈 층이 있으면 그 층 고르기로 보낸다", () => {
        expect(parseBlendParams({ step: "result", top: "lemon", base: "vanilla" }).step).toBe("middle");
        expect(parseBlendParams({ step: "result", top: "lemon", middle: "rose", base: "vanilla" }).step).toBe("result");
    });

    it("층이 없던 옛 링크(?notes=)는 향마다 흔한 층으로 나눈다", () => {
        const { notes } = parseBlendParams({ notes: "black-pepper,rose,vanilla" });
        expect(notes).toEqual({ top: ["black-pepper"], middle: ["rose"], base: ["vanilla"] });
    });

    it("층 값이 하나라도 있으면 옛 notes 값은 보지 않는다", () => {
        const { notes } = parseBlendParams({ top: "lemon", notes: "rose,vanilla" });
        expect(notes).toEqual({ top: ["lemon"], middle: [], base: [] });
    });

    it("같은 이름이 여러 번 오면 첫 값을 쓴다", () => {
        expect(parseBlendParams({ top: ["lemon", "rose"] }).notes.top).toEqual(["lemon"]);
    });
});

describe("toBlendSearch", () => {
    it("병 단계의 step, 기본 색, 빈 층은 주소에서 뺀다", () => {
        const search = toBlendSearch({
            step: "bottle",
            bottleId: DEFAULT_BOTTLE_ID,
            colorId: DEFAULT_COLOR_ID,
            notes: { top: ["lemon"], middle: [], base: [] },
        });
        expect(search).toBe(`?bottle=${DEFAULT_BOTTLE_ID}&top=lemon`);
    });

    it("만든 주소를 다시 읽으면 같은 상태가 된다", () => {
        const state = parseBlendParams({
            step: "result",
            bottle: DEFAULT_BOTTLE_ID,
            color: "ruby",
            top: "bergamot,lemon",
            middle: "rose",
            base: "vanilla,musk",
        });
        expect(parseBlendSearch(toBlendSearch(state))).toEqual(state);
    });
});

describe("parseBlendSearch", () => {
    it("브라우저 주소도 서버처럼 같은 이름의 첫 값을 쓴다", () => {
        expect(parseBlendSearch("?top=lemon&top=rose").notes.top).toEqual(["lemon"]);
    });
});

describe("blendResultTitle", () => {
    it("처음 향부터 남는 향 순서로 이름을 잇는다", () => {
        expect(blendResultTitle({ top: ["lemon"], middle: ["rose"], base: ["vanilla"] })).toBe(
            "레몬, 장미, 바닐라로 만든 나만의 향수",
        );
    });

    it("마지막 글자 받침에 맞춰 '로'와 '으로'를 고른다", () => {
        expect(blendResultTitle({ top: [], middle: [], base: ["musk"] })).toBe("머스크로 만든 나만의 향수");
        expect(blendResultTitle({ top: ["lemon"], middle: [], base: [] })).toBe("레몬으로 만든 나만의 향수");
    });
});

describe("blendPageTitle", () => {
    it("결과 단계가 아니면 기본 제목을 쓴다", () => {
        expect(blendPageTitle({ step: "top", notes: { top: ["lemon"], middle: [], base: [] } })).toBe(BLEND_PAGE_TITLE);
    });
});
