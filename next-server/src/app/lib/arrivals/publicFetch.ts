import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

/**
 * 밖에서 받은 주소로 보내는 요청 — 공개 인터넷 주소에만 보낸다.
 * 상품 목록·사이트맵·기사에 적힌 주소가 내부망(클라우드 메타데이터 169.254.169.254 등)을 가리킬 수 있다.
 * 옮겨 간 주소(redirect)도 한 단계씩 확인한다. 확인과 연결 사이에 DNS 답이 바뀌는 경우까지는 막지 못한다.
 */

const MAX_REDIRECTS = 5;

const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked.addSubnet(net, prefix, "ipv4");
for (const [net, prefix] of [["::", 127], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const) blocked.addSubnet(net, prefix, "ipv6");

/** "::ffff:10.0.0.1"처럼 IPv4를 감싼 주소는 BlockList가 IPv4 규칙으로 본다 */
const isPrivate = (address: string) => blocked.check(address, isIP(address) === 6 ? "ipv6" : "ipv4");

/** DNS 조회는 스스로 중단되지 않으므로, 요청의 시간 제한이 되면 기다리기를 그만둔다 */
function untilAborted<T>(task: Promise<T>, signal?: AbortSignal | null): Promise<T> {
  if (!signal) return task;
  return new Promise<T>((resolve, reject) => {
    const abort = () => reject(signal.reason);
    if (signal.aborted) abort();
    signal.addEventListener("abort", abort, { once: true });
    task.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

async function assertPublic(url: URL, signal?: AbortSignal | null): Promise<void> {
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error(`허용하지 않는 주소 형식: ${url.protocol}`);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host) ? [host] : (await untilAborted(lookup(host, { all: true }), signal)).map((entry) => entry.address);
  if (addresses.length === 0 || addresses.some(isPrivate)) throw new Error(`내부 주소라 요청하지 않음: ${host}`);
}

export async function publicFetch(url: string, init: RequestInit = {}): Promise<Response> {
  let current = new URL(url);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublic(current, init.signal);
    const res = await fetch(current.href, { ...init, redirect: "manual" });
    const location = res.headers.get("location");
    if (res.status < 300 || res.status >= 400 || !location) return res;
    await res.body?.cancel();
    current = new URL(location, current);
  }
  throw new Error(`주소가 ${MAX_REDIRECTS}번 넘게 옮겨짐: ${url}`);
}
