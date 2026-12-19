import { beforeEach, expect, it, vi } from "vitest";

const dns = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock("node:dns/promises", () => dns);

import { publicFetch } from "./publicFetch";

const respond = (map: Record<string, Response>) => vi.stubGlobal("fetch", vi.fn(async (url: string) => map[url] ?? new Response("ok")));
const redirect = (to: string) => new Response(null, { status: 302, headers: { location: to } });

beforeEach(() => {
  dns.lookup.mockReset().mockImplementation(async (host: string) => [{ address: host === "inside.example.com" ? "10.0.0.5" : "93.184.216.34", family: 4 }]);
  respond({});
});

it.each([
  "http://127.0.0.1/",
  "http://169.254.169.254/latest/meta-data",
  "http://192.168.0.1/",
  "http://[::1]/",
  "http://[::ffff:10.0.0.1]/",
  "http://[fd00::1]/",
  "https://inside.example.com/a.png",
  "file:///etc/passwd",
])("내부 주소(%s)에는 요청하지 않는다", async (url) => {
  await expect(publicFetch(url)).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
});

it("공개 주소는 요청하고, 옮겨 간 주소도 따라간다", async () => {
  respond({ "https://a.com/1": redirect("/2"), "https://a.com/2": new Response("끝") });

  expect(await (await publicFetch("https://a.com/1")).text()).toBe("끝");
});

it("옮겨 간 곳이 내부 주소면 따라가지 않는다", async () => {
  respond({ "https://a.com/1": redirect("http://169.254.169.254/") });

  await expect(publicFetch("https://a.com/1")).rejects.toThrow();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("끝없이 옮겨 다니면 멈춘다", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => redirect("https://a.com/1")));

  await expect(publicFetch("https://a.com/1")).rejects.toThrow();
});

it("DNS가 답하지 않아도 정한 시간에 끝낸다", async () => {
  dns.lookup.mockReturnValue(new Promise(() => {}));

  await expect(publicFetch("https://a.com/", { signal: AbortSignal.timeout(50) })).rejects.toThrow(/timeout/i);
  expect(fetch).not.toHaveBeenCalled();
}, 1_000);
