import { DESKTOP_USER_AGENT, IMAGE_CHECK_TIMEOUT_MS, IMAGE_REQUESTS_PER_HOST } from "./config";
import { publicFetch } from "./publicFetch";
import { isPast, sleep } from "./siteData";
import type { ArrivalCandidate } from "./types";

/** gone: 지워졌다(404·410). blocked: 막혔거나 사진이 아니다(403 등). unknown: 시간 초과·서버 오류처럼 잠깐일 수 있다 */
export type ImageStatus = "ok" | "gone" | "blocked" | "unknown";

/** 새 향수의 사진을 확인하는 데 쓰는 시간 — LLM 호출 앞에 있어 짧게 둔다 */
const NEW_IMAGE_BUDGET_MS = 3_000;
const RETRY_GAP_MS = 500;

/** 사진 서버별로 진행 중인 요청 수와 차례를 기다리는 요청 */
const hosts = new Map<string, { active: number; waiting: (() => void)[] }>();

/** 한 사진 서버에 요청이 몰리지 않게 차례를 세운다 */
async function inTurn<T>(url: string, task: () => Promise<T>): Promise<T> {
  const host = URL.canParse(url) ? new URL(url).host : url;
  const lane = hosts.get(host) ?? { active: 0, waiting: [] };
  hosts.set(host, lane);
  if (lane.active >= IMAGE_REQUESTS_PER_HOST) await new Promise<void>((resolve) => lane.waiting.push(resolve));
  else lane.active += 1;
  try {
    return await task();
  } finally {
    const next = lane.waiting.shift();
    if (next) next(); // 자리를 그대로 넘긴다
    else if (--lane.active === 0) hosts.delete(host);
  }
}

/**
 * 사진이 열리는지 — 본문은 받지 않고 상태 코드와 형식만 본다.
 * HEAD는 쓰지 않는다: 일부 뉴스 사이트(cdn.slist.kr 등)는 HEAD에 404, GET에 200을 준다.
 */
export const imageStatus = (url: string, deadline: number): Promise<ImageStatus> => inTurn(url, () => requestStatus(url, deadline));

async function requestStatus(url: string, deadline: number): Promise<ImageStatus> {
  if (isPast(deadline)) return "unknown";
  try {
    const res = await publicFetch(url, {
      headers: { "User-Agent": DESKTOP_USER_AGENT },
      cache: "no-store",
      signal: AbortSignal.timeout(Math.max(1, Math.min(IMAGE_CHECK_TIMEOUT_MS, deadline - Date.now()))),
    });
    await res.body?.cancel();
    if (res.status === 404 || res.status === 410) return "gone";
    if (res.status >= 500 || res.status === 408 || res.status === 429) return "unknown";
    return res.ok && res.headers.get("content-type")?.startsWith("image/") ? "ok" : "blocked";
  } catch {
    return "unknown";
  }
}

/**
 * 새로 등록할 후보에서 열리는 사진만 남긴다. 한 번 실패한 사진은 다시 한번 확인한다.
 * 남은 사진이 없는 후보 가운데, 잠깐 안 열린 것일 수 있어 다음에 다시 볼 후보를 돌려준다.
 */
export async function keepOpenImages(candidates: readonly ArrivalCandidate[]): Promise<Set<ArrivalCandidate>> {
  const deadline = Date.now() + NEW_IMAGE_BUDGET_MS;
  const check = async (url: string) => {
    const first = await imageStatus(url, deadline);
    if (first === "ok") return first;
    await sleep(RETRY_GAP_MS);
    return imageStatus(url, deadline);
  };
  const retry = new Set<ArrivalCandidate>();
  await Promise.all(
    candidates.map(async (candidate) => {
      const status = await Promise.all(candidate.images.map(check));
      candidate.images = candidate.images.filter((_, i) => status[i] === "ok");
      if (candidate.images.length === 0 && status.includes("unknown")) retry.add(candidate);
    }),
  );
  return retry;
}
