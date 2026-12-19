import { beforeEach, expect, it, vi } from "vitest";

vi.mock("node:dns/promises", () => ({ lookup: vi.fn(async () => [{ address: "93.184.216.34", family: 4 }]) }));

import { describeArrivals } from "./describeArrivals";
import type { ArrivalCandidate } from "./types";

const candidate = (name: string, images: string[]) =>
  ({ brand: "Brand", name, title: name, nameKey: name, brandNames: ["Brand"], officialUrl: `https://b.com/${name}`, bodyText: "", category: "", images, firstSeenAt: new Date(0) }) as ArrivalCandidate;

/** 사진 응답: bad는 늘 404, flaky는 처음 한 번만 404. OpenAI 호출은 본문만 기록한다 */
const prompts: string[] = [];
beforeEach(() => {
  prompts.length = 0;
  vi.stubEnv("OPENAI_API_KEY", "test");
  const tries = new Map<string, number>();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes("openai")) {
        prompts.push(String(init?.body));
        return Response.json({ choices: [{ message: { content: JSON.stringify({ items: [] }) } }] });
      }
      const count = (tries.get(url) ?? 0) + 1;
      tries.set(url, count);
      if (url.includes("slow")) throw new Error("timeout");
      const status = url.includes("bad") || (url.includes("flaky") && count === 1) ? 404 : 200;
      return new Response(null, { status, headers: { "content-type": "image/png" } });
    }),
  );
});

it("새 향수는 열리는 사진만 남기고, 열리는 사진이 없으면 LLM에 넘기지 않고 버린다", async () => {
  const some = candidate("some", ["https://c.com/bad.png", "https://c.com/ok.png", "https://c.com/flaky.png"]);
  const none = candidate("none", ["https://c.com/bad2.png"]);

  const { rejected } = await describeArrivals([some, none]);

  expect(some.images).toEqual(["https://c.com/ok.png", "https://c.com/flaky.png"]);
  expect(rejected).toContainEqual({ brand: "Brand", title: "none", officialUrl: "https://b.com/none", reason: "imageNotOpen" });
  expect(prompts).toHaveLength(1);
  expect(prompts[0]).not.toContain("none\\\"");
});

it("시간 초과처럼 잠깐일 수 있는 실패는 지워진 것과 구별해 다음에 다시 보게 한다", async () => {
  const { rejected } = await describeArrivals([candidate("gone", ["https://c.com/bad.png"]), candidate("slow", ["https://c.com/bad.png", "https://c.com/slow.png"])]);

  expect(rejected.map(({ title, reason }) => [title, reason])).toEqual([
    ["gone", "imageNotOpen"],
    ["slow", "imageUnchecked"],
  ]);
});

it("모두 안 열리면 LLM을 부르지 않는다", async () => {
  await describeArrivals([candidate("none", ["https://c.com/bad.png"])]);

  expect(prompts).toEqual([]);
});
