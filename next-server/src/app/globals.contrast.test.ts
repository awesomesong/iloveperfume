/**
 * 색 대비 자동 검사 — globals.css의 :root(라이트)·.dark(다크) 토큰 값을 직접 읽어 WCAG 대비를 계산한다.
 * 색을 바꾸면 이 테스트가 다시 잰다. 문서에 값이나 대비 숫자를 적지 않는다.
 *
 * - 일반 글자 4.5:1, 아이콘·굵은 큰 글자·상태 표시(비텍스트) 3:1 (WCAG 1.4.3 / 1.4.11)
 * - 반투명 색은 아래 색 위에 합성해서 잰다. 사진 위에 뜨는 것은 흰 바탕·검은 바탕 둘 다 잰다
 * - 새 배경 토큰(--bg-*, *-bg)을 만들면 아래 세 목록 중 하나에 넣어야 통과한다
 * - 반투명 글자, 사진 위 글자, 그라데이션은 계산하지 않는다 → docs/design-system.md 4절 규칙
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

type Mode = "light" | "dark";
type Rgba = [number, number, number, number];
/** 토큰 이름(--x)이나 색 값. 모드마다 다르면 { light, dark } */
type ColorRef = string | Record<Mode, string>;
/** 배경 아래에 깔리는 것 — 페이지 배경, 또는 사진처럼 무엇이든(흰·검 둘 다 잰다) */
type Base = "page" | "any";

const TEXT = 4.5;
const NON_TEXT = 3;
const MODES: Mode[] = ["light", "dark"];

// ── globals.css 읽기 ─────────────────────────────────────────

const css = readFileSync(fileURLToPath(new URL("./globals.css", import.meta.url)), "utf8");

/** 줄 첫머리에서 시작하는 첫 `selector {` 블록의 --토큰 */
function readBlock(selector: string): Record<string, string> {
  const start = css.search(new RegExp(`^${selector.replace(".", "\\.")} \\{`, "m"));
  if (start < 0) throw new Error(`globals.css에 ${selector} 블록이 없다`);
  const body = css.slice(start, css.indexOf("\n}", start));
  const tokens: Record<string, string> = {};
  for (const m of body.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)) tokens[m[1]] = m[2].trim();
  return tokens;
}

const light = readBlock(":root");
const TOKENS: Record<Mode, Record<string, string>> = { light, dark: { ...light, ...readBlock(".dark") } };

// ── 색 계산 ──────────────────────────────────────────────────

function resolve(ref: string, mode: Mode, seen: string[] = []): string | undefined {
  if (!ref.startsWith("--") && !ref.startsWith("var(")) return ref;
  const name = ref.startsWith("var(") ? ref.slice(4, -1).trim() : ref;
  if (seen.includes(name)) throw new Error(`순환 참조: ${[...seen, name].join(" → ")}`);
  const value = TOKENS[mode][name];
  return value === undefined ? undefined : resolve(value, mode, [...seen, name]);
}

function parseColor(value: string): Rgba | undefined {
  if (value === "white") return [255, 255, 255, 1];
  if (value === "black") return [0, 0, 0, 1];
  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1) as Rgba;
  }
  const rgb = value.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), rgb[4] === undefined ? 1 : Number(rgb[4])];
  return undefined; // 그라데이션 등 — 계산하지 않는다
}

/** 반투명 색을 아래 색 위에 합성 */
const over = ([r, g, b, a]: Rgba, [br, bg, bb]: Rgba): Rgba => [
  r * a + br * (1 - a),
  g * a + bg * (1 - a),
  b * a + bb * (1 - a),
  1,
];

const luminance = ([r, g, b]: Rgba) => {
  const lin = (v: number) => (v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};

const ratio = (a: Rgba, b: Rgba) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const refFor = (ref: ColorRef, mode: Mode) => (typeof ref === "string" ? ref : ref[mode]);

function colorOf(ref: ColorRef, mode: Mode): Rgba | undefined {
  const value = resolve(refFor(ref, mode), mode);
  return value === undefined ? undefined : parseColor(value);
}

/** 가장 나쁜 대비 — base가 any면 흰 바탕·검은 바탕 중 낮은 쪽. 모드에 토큰이 없으면 undefined */
function contrast(fg: ColorRef, bg: ColorRef, mode: Mode, base: Base = "page"): number | undefined {
  const f = colorOf(fg, mode);
  const b = colorOf(bg, mode);
  if (!f || !b) return undefined;
  const page = colorOf("--bg-page", mode)!;
  const bases: Rgba[] = base === "page" ? [page] : [[255, 255, 255, 1], [0, 0, 0, 1]];
  return Math.min(
    ...bases.map((under) => {
      const back = over(b, under);
      return ratio(over(f, back), back);
    }),
  );
}

// ── 무엇을 잴지 ──────────────────────────────────────────────

/** 본문 글자(primary·secondary)를 올리는 배경 — 둘 다 4.5:1 이상 */
const TEXT_SURFACES = [
  "--bg-page",
  "--color-card-bg",
  "--color-ivory-soft",
  "--color-accent-pale", // 구매처 행·안내 박스·향 고르기 판(--blend-plate)·filled 배지(라이트)
  "--color-sidebar-state-bg",
  "--guide-card-surface-bg",
  "--chat-bubble-ai",
  "--chat-bubble-other",
  "--header-bg",
  "--footer-badge-bg",
  "--color-hero-dark-bg", // 다크에만 있다
];
const BODY_TEXT = ["--color-text-primary", "--color-text-secondary"];

/** 정해진 글자색과 짝을 이루는 배경 */
const PAIRS: { name: string; fg: ColorRef; bg: ColorRef; min: number; base?: Base }[] = [
  // 버튼·제출
  { name: "ilp 버튼 흰 글자", fg: "white", bg: "--color-accent-solid", min: TEXT },
  { name: "accent 배경 위 글자(전송 버튼 등)", fg: "--color-on-accent", bg: "--color-accent", min: TEXT },
  { name: ".action-btn 반전 글자", fg: "--bg-page", bg: "--color-text-primary", min: TEXT },
  { name: "슬라이더 버튼 아이콘", fg: "--slider-nav-icon", bg: "--slider-nav-bg", min: NON_TEXT, base: "any" },
  { name: "슬라이더 버튼 아이콘(hover)", fg: "--slider-nav-icon", bg: "--slider-nav-bg-hover", min: NON_TEXT },
  // 글자로 쓰는 포인트 색
  { name: "링크·인터랙티브 글자", fg: "--color-accent-interactive", bg: "--bg-page", min: TEXT },
  {
    name: "향 고르기 포인트 글자(--blend-accent-text) on 판",
    fg: { light: "--color-accent", dark: "--color-accent-light" },
    bg: "--color-accent-pale",
    min: TEXT,
  },
  {
    name: "향 고르기 포인트 글자(--blend-accent-text) on 페이지",
    fg: { light: "--color-accent", dark: "--color-accent-light" },
    bg: "--bg-page",
    min: TEXT,
  },
  {
    name: "outline 배지 글자",
    fg: { light: "--color-accent-muted", dark: "--color-accent-light" },
    bg: "--bg-page",
    min: TEXT,
  },
  // 배지·드롭다운·채팅
  { name: "안 읽은 메시지 배지", fg: "--unread-badge-text", bg: "--unread-badge-bg", min: TEXT },
  { name: "드롭다운 메뉴 글자", fg: "--color-select-option-text", bg: "--ilp-select-menu-bg", min: TEXT },
  { name: "내 메시지 말풍선 글자", fg: "--chat-bubble-own-text", bg: "--chat-bubble-own", min: TEXT },
  { name: "그룹 멤버 배지", fg: "--chat-badge-group-text", bg: "--chat-badge-group-bg", min: TEXT },
  {
    name: "아바타·그룹 아이콘 흰 글자",
    fg: "white",
    bg: { light: "--color-accent", dark: "--color-avatar-dark-bg" },
    min: TEXT,
  },
  // 비텍스트(상태 표시·구분)
  { name: "고른 향 동그라미", fg: "--color-accent-solid", bg: "--bg-page", min: NON_TEXT },
  { name: "사이드바 좌측 바(active 표시)", fg: "--color-accent", bg: "--bg-page", min: NON_TEXT },
  { name: "내 메시지 말풍선과 페이지 구분", fg: "--chat-bubble-own", bg: "--bg-page", min: NON_TEXT },
];

/** 글자를 올리지 않는 배경 — 이유를 적는다 */
const NOT_TEXT_SURFACES: Record<string, string> = {
  "--bg-page-reverse": "반전 장식 면, 글자는 따로 지정",
  "--slider-nav-bg": "아이콘만 — PAIRS에서 잰다",
  "--slider-nav-bg-hover": "아이콘만 — PAIRS에서 잰다",
  "--unread-badge-bg": "PAIRS에서 전용 글자색과 잰다",
  "--ilp-select-menu-bg": "PAIRS에서 전용 글자색과 잰다",
  "--chat-badge-group-bg": "PAIRS에서 전용 글자색과 잰다",
  "--color-avatar-dark-bg": "PAIRS에서 흰 글자와 잰다",
};

// ── 테스트 ───────────────────────────────────────────────────

describe("globals.css 색 대비 (WCAG AA)", () => {
  it("globals.css에서 라이트·다크 토큰을 읽는다", () => {
    expect(resolve("--color-text-primary", "light")).toMatch(/^#/);
    expect(resolve("--color-text-primary", "dark")).toMatch(/^#/);
    expect(resolve("--color-text-primary", "light")).not.toBe(resolve("--color-text-primary", "dark"));
  });

  for (const mode of MODES) {
    for (const bg of TEXT_SURFACES) {
      for (const fg of BODY_TEXT) {
        it(`${mode}: ${fg} on ${bg} ≥ ${TEXT}`, () => {
          const value = contrast(fg, bg, mode);
          if (value === undefined) return; // 이 모드에는 없는 토큰
          expect(value, `${fg} on ${bg}`).toBeGreaterThanOrEqual(TEXT);
        });
      }
    }

    for (const p of PAIRS) {
      it(`${mode}: ${p.name} ≥ ${p.min}`, () => {
        const value = contrast(p.fg, p.bg, mode, p.base);
        expect(value, `${refFor(p.fg, mode)} on ${refFor(p.bg, mode)}`).toBeDefined();
        expect(value!).toBeGreaterThanOrEqual(p.min);
      });
    }
  }

  it("배경 토큰은 모두 분류돼 있다 — 새 배경을 만들면 위 목록 중 하나에 넣는다", () => {
    const backgrounds = Object.keys(TOKENS.dark).filter(
      (name) => (/^--bg-|-bg$|-bg-hover$/.test(name)) && parseColor(resolve(name, "dark") ?? "") !== undefined,
    );
    const classified = new Set([
      ...TEXT_SURFACES,
      ...Object.keys(NOT_TEXT_SURFACES),
      ...PAIRS.flatMap((p) => [p.bg].flatMap((bg) => (typeof bg === "string" ? [bg] : Object.values(bg)))),
    ]);
    expect(backgrounds.filter((name) => !classified.has(name))).toEqual([]);
  });
});
