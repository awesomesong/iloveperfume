import prisma from "@/prisma/db";
import { revalidatePath } from "next/cache";
import { generateBrandIndexSlug } from "@/src/app/lib/fragranceSlug";
import type { DescribedArrival } from "./types";

/** 이미 있는 값이라 저장하지 못했으면 어느 칸인지 (DB 종류에 따라 칸 이름 목록이거나 제약 이름이다) */
const conflictOn = (e: unknown, column: "slug" | "officialUrl") => {
  const { code, meta } = (e ?? {}) as { code?: unknown; meta?: { target?: unknown } };
  return code === "P2002" && String(meta?.target).includes(column);
};
/** 두 크론이 같은 브랜드를 동시에 저장하면 slug가 겹칠 수 있다 — 다른 번호로 이만큼까지 시도한다 */
const SLUG_TRIES = 3;

/**
 * 검증을 통과한 향수(신제품·기존 향수)를 Fragrance로 저장한다. 저장 즉시 공개된다 (source = AI_AGENT, 작성자 없음).
 * officialUrl unique 제약 덕분에 크론이 두 번 실행돼도 같은 제품이 중복 저장되지 않는다(멱등).
 */
export async function saveAsFragrances(
  items: DescribedArrival[],
): Promise<{ saved: number; skippedDuplicate: number }> {
  let saved = 0;
  let skippedDuplicate = 0;

  for (const item of items) for (let tries = 1; ; tries++) {
    try {
      const slug = await generateBrandIndexSlug(item.candidate.brand);
      await prisma.fragrance.create({
        data: {
          brand: item.candidate.brand,
          name: item.name,
          slug,
          images: item.candidate.images,
          description: item.description,
          notes: item.notes,
          source: "AI_AGENT",
          officialUrl: item.candidate.officialUrl,
          // 처음 등장한 날을 모르는 기존 향수는 비워 둔다 — "신제품"으로 표시되지 않는다
          firstSeenAt: item.candidate.firstSeenAt.getTime() > 0 ? item.candidate.firstSeenAt : null,
        },
      });
      // 정적으로 빌드된 slug 목록에 없는 새 향수라, 첫 조회 전에 캐시를 채워둔다 (POST /api/fragrance와 동일)
      revalidatePath(`/perfume/${slug}`);
      saved += 1;
      break;
    } catch (e) {
      if (conflictOn(e, "officialUrl")) {
        skippedDuplicate += 1;
        break;
      }
      if (!conflictOn(e, "slug") || tries >= SLUG_TRIES) throw e;
    }
  }

  return { saved, skippedDuplicate };
}
