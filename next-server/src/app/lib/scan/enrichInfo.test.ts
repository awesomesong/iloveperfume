import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enrichFragranceInfo } from "./enrichInfo";

/** OpenAI가 이 JSON을 답한 것처럼 보이는 가짜 응답 (실제 OpenAI는 부르지 않는다) */
const openAiAnswers = (answer: object) =>
  vi.fn().mockResolvedValue(
    new Response(
      JSON.stringify({ choices: [{ message: { content: JSON.stringify(answer) } }], usage: { total_tokens: 120 } }),
      { status: 200 },
    ),
  );

beforeEach(() => {
  for (const name of ["OPENAI_API_KEY_DEV", "OPENAI_API_KEY_APP", "OPENAI_API_KEY_COLLECT"]) vi.stubEnv(name, "");
  vi.stubEnv("OPENAI_API_KEY", "test-key");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("enrichFragranceInfo (스캔 결과용)", () => {
  it("잘 아는 향수면 설명과 노트를 준다", async () => {
    vi.stubGlobal(
      "fetch",
      openAiAnswers({ confident: true, description: "시원한 아로마틱 향", notes: "TOP: 베르가못\nHEART: 라벤더\nBASE: 앰버" }),
    );
    const info = await enrichFragranceInfo("Dior", "Sauvage", { forScan: true });
    expect(info).toMatchObject({ answered: true, confident: true, description: "시원한 아로마틱 향" });
    expect(info.notes).toContain("TOP: 베르가못");
  });

  it("확신이 없다고 답하면 지어낸 설명과 노트를 버리고 빈 값을 준다", async () => {
    vi.stubGlobal(
      "fetch",
      openAiAnswers({ confident: false, description: "아마도 플로럴 계열일 것", notes: "TOP: 장미" }),
    );
    const info = await enrichFragranceInfo("LOE", "Peach & Tea", { forScan: true });
    expect(info).toMatchObject({ answered: true, confident: false, description: "", notes: "" });
  });

  it("OpenAI가 오류를 내면 답을 받지 못한 것으로 표시한다 (나중에 다시 묻게)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 500 })));
    const info = await enrichFragranceInfo("Dior", "Sauvage", { forScan: true });
    expect(info).toMatchObject({ answered: false, description: "", notes: "" });
  });

  it("스캔 프롬프트는 모르면 비워 두라고 하고, 무조건 쓰라고 하지 않는다", async () => {
    const fetch = openAiAnswers({ confident: false, description: "", notes: "" });
    vi.stubGlobal("fetch", fetch);
    await enrichFragranceInfo("Dior", "Sauvage", { forScan: true });

    const body = JSON.parse(fetch.mock.calls[0][1].body as string) as { messages: { content: string }[] };
    const prompt = body.messages.map((m) => m.content).join("\n");
    expect(prompt).not.toContain("빈 값은 허용하지 않습니다");
    expect(prompt).not.toContain("반드시 작성");
    expect(prompt).toContain("빈 문자열");
  });
});
