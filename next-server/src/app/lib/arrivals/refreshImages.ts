import prisma from "@/prisma/db";
import { revalidatePath } from "next/cache";
import { DESKTOP_USER_AGENT, IMAGE_CHECK_CONCURRENCY, IMAGE_CHECK_TIMEOUT_MS, MAX_IMAGES } from "./config";
import { brandNamesOf, cleanName, toImageUrls } from "./filterArrivals";
import { isPerfumeArrival } from "./perfumeSignals";
import { isPast } from "./siteData";
import { toKey } from "./text";
import type { RawArrival } from "./types";

export type ImageRefreshResult = {
  /** 지워진 사진을 새 주소로 바꾼 향수 수 */
  replaced: number;
  /** 사진을 확인한 향수 수, 시간이 모자라 다음 실행으로 넘긴 향수 수 */
  checked: number;
  unchecked: number;
};

type ImageStatus = "ok" | "gone" | "unknown";

/**
 * 저장된 수집 향수(source = AI_AGENT)의 사진 주소를 살아 있게 둔다.
 * 사진은 공식 사이트 주소를 그대로 링크하는데, 브랜드가 사진을 다시 올리면 옛 파일이 지워져 404가 난다(톰포드 2026-12).
 * 이번 수집에서 같은 향수를 읽었고, 저장된 사진이 지워졌고(404·410), 열리는 새 사진이 있을 때만 그 사진으로 바꾼다.
 * 사진을 지우기만 하지는 않는다 — 404가 잠깐 나는 일이 있고, 지워진 사진은 화면이 대체 그림으로 보여 준다.
 */
export async function refreshImages(
  collected: readonly RawArrival[],
  { deadline, dryRun = false }: { deadline: number; dryRun?: boolean },
): Promise<ImageRefreshResult> {
  // 이 값이 없으면 관리자가 올린 사진을 알아보지 못해 덮어쓴다
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  if (!cloudName) throw new Error("CLOUDINARY_CLOUD_NAME이 없어 사진 주소를 확인하지 않음");

  // 브랜드가 상품 주소를 향초 같은 다른 상품에 다시 쓰는 일이 있어 향수만 본다
  const listed = new Map(collected.filter(isPerfumeArrival).map((raw) => [raw.url, raw]));
  const rows = await prisma.fragrance.findMany({
    where: { source: "AI_AGENT", officialUrl: { in: [...listed.keys()] } },
    select: { id: true, slug: true, name: true, images: true, officialUrl: true },
  });

  const queue = rows.flatMap((row) => {
    const raw = listed.get(row.officialUrl ?? "");
    if (!raw || toKey(cleanName(raw.title, brandNamesOf(raw))) !== toKey(row.name)) return [];
    const latest = toImageUrls(raw.images, raw.url);
    return latest.length > 0 && latest.join("\n") !== row.images.join("\n") ? [{ ...row, latest }] : [];
  });
  const total = queue.length;
  // 시간이 모자라 끊기면 매번 같은 향수만 확인되지 않도록 순서를 섞는다
  queue.sort(() => Math.random() - 0.5);

  let checked = 0;
  let replaced = 0;
  await Promise.all(
    Array.from({ length: IMAGE_CHECK_CONCURRENCY }, async () => {
      while (queue.length > 0 && !isPast(deadline)) {
        const { id, slug, images: before, latest } = queue.shift()!;
        checked += 1;
        // 관리자가 올린 사진은 확인하지 않고 늘 남긴다
        const own = before.filter((url) => isUploaded(url, cloudName));
        const fromBrand = before.filter((url) => !own.includes(url));
        const current = await Promise.all(fromBrand.map((url) => imageStatus(url, deadline)));
        if (before.length > 0 && !current.includes("gone")) continue;

        // 새 사진은 열리는 것만 쓴다. 하나도 없거나, 바꾸면 열리는 사진이 더 줄어들 때는 그대로 둔다
        const status = await Promise.all(latest.map((url) => imageStatus(url, deadline)));
        const fresh = latest.filter((_, i) => status[i] === "ok");
        if (fresh.length === 0 || fresh.length < current.filter((s) => s === "ok").length) continue;

        const images = [...own, ...fresh].slice(0, Math.max(MAX_IMAGES, own.length));
        if (!dryRun) {
          // 확인하는 사이 관리자가 사진을 고쳤으면 덮어쓰지 않는다
          const { count } = await prisma.fragrance.updateMany({ where: { id, images: { equals: before } }, data: { images } });
          if (count === 0) continue;
          revalidatePath(`/perfume/${slug}`);
        }
        replaced += 1;
      }
    }),
  );

  return { replaced, checked, unchecked: total - checked };
}

/** 향수 수정 화면에서 올린 사진인지 — 우리 Cloudinary 계정 주소다 (브랜드도 Cloudinary를 쓸 수 있어 계정 이름까지 본다) */
const isUploaded = (url: string, cloudName: string) => url.includes(`//res.cloudinary.com/${cloudName}/`);

/**
 * 사진이 열리는지 — 본문은 받지 않고 상태 코드와 형식만 본다. 403·시간 초과는 지워졌다고 볼 수 없어 unknown이다.
 * HEAD는 쓰지 않는다: 일부 뉴스 사이트(cdn.slist.kr 등)는 HEAD에 404, GET에 200을 준다.
 */
async function imageStatus(url: string, deadline: number): Promise<ImageStatus> {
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
