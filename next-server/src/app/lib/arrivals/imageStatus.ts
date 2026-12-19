import { DESKTOP_USER_AGENT, IMAGE_CHECK_TIMEOUT_MS } from "./config";
import { isPast } from "./siteData";
import type { ArrivalCandidate } from "./types";

/** gone: 지워졌다(404·410). unknown: 403·시간 초과처럼 지워졌다고 볼 수 없는 실패 */
export type ImageStatus = "ok" | "gone" | "unknown";

/** 새 향수의 사진을 확인하는 데 쓰는 시간 — LLM 호출 앞에 있어 짧게 둔다 */
const NEW_IMAGE_BUDGET_MS = 3_000;

/**
 * 사진이 열리는지 — 본문은 받지 않고 상태 코드와 형식만 본다.
 * HEAD는 쓰지 않는다: 일부 뉴스 사이트(cdn.slist.kr 등)는 HEAD에 404, GET에 200을 준다.
 */
export async function imageStatus(url: string, deadline: number): Promise<ImageStatus> {
  if (isPast(deadline)) return "unknown";
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": DESKTOP_USER_AGENT },
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(Math.max(1, Math.min(IMAGE_CHECK_TIMEOUT_MS, deadline - Date.now()))),
    });
    await res.body?.cancel();
    if (res.status === 404 || res.status === 410) return "gone";
    return res.ok && res.headers.get("content-type")?.startsWith("image/") ? "ok" : "unknown";
  } catch {
    return "unknown";
  }
}

/** 새로 등록할 후보에서 열리는 사진만 남긴다. 한 번 실패한 사진은 다시 한번 확인한다 */
export async function keepOpenImages(candidates: readonly ArrivalCandidate[]): Promise<void> {
  const deadline = Date.now() + NEW_IMAGE_BUDGET_MS;
  const opens = async (url: string) => (await imageStatus(url, deadline)) === "ok" || (await imageStatus(url, deadline)) === "ok";
  await Promise.all(
    candidates.map(async (candidate) => {
      const open = await Promise.all(candidate.images.map(opens));
      candidate.images = candidate.images.filter((_, i) => open[i]);
    }),
  );
}
