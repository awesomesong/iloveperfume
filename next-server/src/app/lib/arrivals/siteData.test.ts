import { gzipSync } from "node:zlib";
import { expect, it, vi } from "vitest";

vi.mock("node:dns/promises", () => ({ lookup: vi.fn(async () => [{ address: "93.184.216.34", family: 4 }]) }));

import { fetchText, MAX_BODY_BYTES } from "./siteData";

const respond = (body: BodyInit) => vi.stubGlobal("fetch", vi.fn(async () => new Response(body)));

it("압축된 사이트맵을 풀어 읽는다", async () => {
  respond(new Uint8Array(gzipSync("<urlset/>")));

  expect((await fetchText("https://a.com/sitemap.xml.gz"))?.text).toBe("<urlset/>");
});

it("끝없이 보내는 응답은 한도에서 끊는다", async () => {
  const chunk = new Uint8Array(1024 * 1024);
  let sent = 0;
  respond(new ReadableStream({ pull: (controller) => void (sent++, controller.enqueue(chunk)) }));

  expect(await fetchText("https://a.com/")).toBeNull();
  expect(sent * chunk.length).toBeLessThan(MAX_BODY_BYTES + 5 * chunk.length);
});

it("작게 압축했다가 풀면 커지는 응답도 읽지 않는다", async () => {
  respond(new Uint8Array(gzipSync(Buffer.alloc(MAX_BODY_BYTES + 1))));

  expect(await fetchText("https://a.com/sitemap.xml.gz")).toBeNull();
});
