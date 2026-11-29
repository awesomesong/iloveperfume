import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { transliterateNameToKorean } from "./transliterate";

/**
 * OpenAI를 실제로 부르지 않는다. fetch를 가짜로 바꿔 OpenAI가 이렇게 답하면 우리 코드가 어떻게 하는지만 본다.
 * 음역이 맞는지(실제 OpenAI의 답)는 여기서 보지 않는다.
 */

/** OpenAI가 { korean } 을 답한 것처럼 보이는 가짜 응답 */
const openAiAnswers = (korean: string) =>
  vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ korean }) } }] }), { status: 200 }),
  );

beforeEach(() => {
  // 셸에 실제 키(개발용·기능별)가 있어도 테스트 결과가 바뀌지 않게 모두 비우고, 기본 키 하나만 둔다
  for (const name of ["OPENAI_API_KEY_DEV", "OPENAI_API_KEY_APP", "OPENAI_API_KEY_COLLECT"]) vi.stubEnv(name, "");
  vi.stubEnv("OPENAI_API_KEY", "test-key");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("transliterateNameToKorean", () => {
  it("OpenAI가 띄어 써서 답해도 한글 사이 공백을 붙인다", async () => {
    vi.stubGlobal("fetch", openAiAnswers("피치 앤 티"));
    await expect(transliterateNameToKorean("Peach & Tea")).resolves.toBe("피치앤티");
  });

  it("영문 뒤 공백은 남기고 한글끼리만 붙인다", async () => {
    vi.stubGlobal("fetch", openAiAnswers("LOE 피치 앤 티"));
    await expect(transliterateNameToKorean("LOE Peach & Tea")).resolves.toBe("LOE 피치앤티");
  });

  it("답이 입력과 같으면(대소문자 무시) 저장하지 않게 빈 값을 준다", async () => {
    vi.stubGlobal("fetch", openAiAnswers("N°5"));
    await expect(transliterateNameToKorean("N°5")).resolves.toBe("");

    vi.stubGlobal("fetch", openAiAnswers("sauvage"));
    await expect(transliterateNameToKorean("Sauvage")).resolves.toBe("");
  });

  it("OpenAI가 오류를 내면 빈 값을 준다 (영문 이름으로 링크를 만든다)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 500 })));
    await expect(transliterateNameToKorean("Sauvage")).resolves.toBe("");
  });

  it("응답이 없거나(시간 초과) 네트워크가 끊겨도 오류 없이 빈 값을 준다", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("timeout", "TimeoutError")));
    await expect(transliterateNameToKorean("Sauvage")).resolves.toBe("");
  });

  it("API 키가 없거나 이름이 비어 있으면 OpenAI를 부르지 않는다", async () => {
    const fetch = openAiAnswers("사베지");
    vi.stubGlobal("fetch", fetch);

    await expect(transliterateNameToKorean("   ")).resolves.toBe("");
    vi.stubEnv("OPENAI_API_KEY", "");
    await expect(transliterateNameToKorean("Sauvage")).resolves.toBe("");

    expect(fetch).not.toHaveBeenCalled();
  });
});
