import prisma from "@/prisma/db";
import { revalidatePath } from "next/cache";
import { DESKTOP_USER_AGENT, IMAGE_CHECK_CONCURRENCY, IMAGE_CHECK_TIMEOUT_MS } from "./config";
import { toImageUrls } from "./filterArrivals";
import { isPast } from "./siteData";
import type { RawArrival } from "./types";

export type ImageRefreshResult = {
  /** 이번 수집에서 읽은 상품 목록의 새 사진 주소로 바꾼 향수 수 */
  replaced: number;
  /** 지워진(404·410) 사진을 뺀 향수 수와 뺀 사진 수 */
  pruned: number;
  removedImages: number;
  /** 사진을 확인한 향수 수, 시간이 모자라 다음 실행으로 넘긴 향수 수 */
  checked: number;
  unchecked: number;
};

type Row = { id: string; slug: string; images: string[]; officialUrl: string | null };

/**
 * 저장된 수집 향수(source = AI_AGENT)의 사진 주소를 살아 있게 둔다.
 * 사진은 공식 사이트 주소를 그대로 링크하는데, 브랜드가 사진을 다시 올리면 옛 파일이 지워져 404가 난다(톰포드 2026-12).
 * 1. 이번 수집에서 그 향수의 상품을 읽었으면(Shopify 상품 목록 등) 그 사진 주소로 바꾼다 — 추가 요청이 없다.
 * 2. 읽지 않은 향수는 사진마다 요청해 보고 404·410인 사진만 뺀다. 다른 실패(403·시간 초과)는 지워졌다고 볼 수 없어 남긴다.
 *    다 빠진 향수는 사진 없이 남고, 나중에 상품 목록에서 다시 읽히면 1에서 사진이 돌아온다.
 */
export async function refreshImages(
  collected: readonly RawArrival[],
  { deadline, dryRun = false }: { deadline: number; dryRun?: boolean },
): Promise<ImageRefreshResult> {
  const latest = new Map(collected.map((raw) => [raw.url, toImageUrls(raw.images, raw.url)]));
  const rows: Row[] = await prisma.fragrance.findMany({
    where: { source: "AI_AGENT" },
    select: { id: true, slug: true, images: true, officialUrl: true },
  });

  const updates: Row[] = [];
  const toCheck: Row[] = [];
  for (const row of rows) {
    const images = row.officialUrl ? latest.get(row.officialUrl) : undefined;
    if (images?.length) {
      if (images.join("\n") !== row.images.join("\n")) updates.push({ ...row, images });
    } else if (row.images.length > 0) {
      toCheck.push(row);
    }
  }
  const replaced = updates.length;

  // 시간이 모자라 끊기면 매번 같은 향수만 확인되지 않도록 순서를 섞는다
  const queue = [...toCheck].sort(() => Math.random() - 0.5);
  let checked = 0;
  let removedImages = 0;
  await Promise.all(
    Array.from({ length: IMAGE_CHECK_CONCURRENCY }, async () => {
      while (queue.length > 0 && !isPast(deadline)) {
        const row = queue.shift()!;
        const gone = await Promise.all(row.images.map(isGone));
        checked += 1;
        const kept = row.images.filter((_, i) => !gone[i]);
        if (kept.length < row.images.length) {
          removedImages += row.images.length - kept.length;
          updates.push({ ...row, images: kept });
        }
      }
    }),
  );

  if (!dryRun) {
    for (const { id, slug, images } of updates) {
      await prisma.fragrance.update({ where: { id }, data: { images } });
      revalidatePath(`/perfume/${slug}`);
    }
  }

  return {
    replaced,
    pruned: updates.length - replaced,
    removedImages,
    checked,
    unchecked: toCheck.length - checked,
  };
}

/**
 * 사진 파일이 지워졌는지 — 본문은 받지 않고 상태 코드만 본다.
 * HEAD는 쓰지 않는다: 일부 뉴스 사이트(cdn.slist.kr 등)는 HEAD에 404, GET에 200을 준다.
 */
async function isGone(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": DESKTOP_USER_AGENT },
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(IMAGE_CHECK_TIMEOUT_MS),
    });
    await res.body?.cancel();
    return res.status === 404 || res.status === 410;
  } catch {
    return false;
  }
}
