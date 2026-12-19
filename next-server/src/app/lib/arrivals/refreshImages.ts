import prisma from "@/prisma/db";
import { revalidatePath } from "next/cache";
import { IMAGE_CHECK_CONCURRENCY, MAX_IMAGES } from "./config";
import { brandNamesOf, cleanName, toImageUrls } from "./filterArrivals";
import { imageStatus } from "./imageStatus";
import { isPerfumeArrival } from "./perfumeSignals";
import { isPast } from "./siteData";
import { toKey } from "./text";
import type { RawArrival } from "./types";

export type ImageRefreshResult = {
  /** 사진 주소가 바뀐 향수 수 (새 주소로 바꿈·안 열리는 사진을 뺌·다시 열린 사진을 되돌림) */
  changed: number;
  /** 열리는 사진이 없어 이번에 숨긴 향수, 사진이 다시 생겨 이번에 다시 보이는 향수 */
  hidden: string[];
  shown: string[];
  /** 사진을 확인한 향수 수, 시간이 모자라 다음 실행으로 넘긴 향수 수 */
  checked: number;
  unchecked: number;
};

/**
 * 저장된 수집 향수(source = AI_AGENT)의 사진을 열리는 것만 남긴다.
 * 사진은 공식 사이트 주소를 그대로 링크하는데, 브랜드가 사진을 다시 올리면 옛 파일이 지워져 404가 난다(톰포드 2026-12).
 * 1. 지워진 사진(404·410)은 images에서 빼 brokenImages에 둔다. 몇 시간 뒤 다시 열리는 일이 있어 주소는 버리지 않고, 열리면 되돌린다.
 * 2. 이번 수집에서 같은 향수를 읽었으면 그 사진 가운데 열리는 것으로 바꾼다.
 * 3. 남은 사진이 없으면 images가 비고, 화면에서 숨는다(PUBLISHED_FRAGRANCE).
 * 403·시간 초과는 지워졌다고 볼 수 없어 그대로 둔다. 관리자가 올린 사진은 확인하지 않고 늘 남긴다.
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
  const latestOf = (row: { name: string; officialUrl: string | null }) => {
    const raw = listed.get(row.officialUrl ?? "");
    return raw && toKey(cleanName(raw.title, brandNamesOf(raw))) === toKey(row.name) ? toImageUrls(raw.images, raw.url) : [];
  };
  const queue = await prisma.fragrance.findMany({
    where: { source: "AI_AGENT" },
    select: { id: true, slug: true, name: true, images: true, brokenImages: true, officialUrl: true },
  });
  const total = queue.length;
  // 시간이 모자라 끊기면 매번 같은 향수만 확인되지 않도록 순서를 섞는다
  queue.sort(() => Math.random() - 0.5);

  const result: ImageRefreshResult = { changed: 0, hidden: [], shown: [], checked: 0, unchecked: 0 };
  const check = (urls: string[]) => Promise.all(urls.map((url) => imageStatus(url, deadline)));
  await Promise.all(
    Array.from({ length: IMAGE_CHECK_CONCURRENCY }, async () => {
      while (queue.length > 0 && !isPast(deadline)) {
        const row = queue.shift()!;
        const uploaded = row.images.filter((url) => isUploaded(url, cloudName));
        const linked = row.images.filter((url) => !uploaded.includes(url));
        const [now, before] = await Promise.all([check(linked), check(row.brokenImages)]);
        let replaced = false;
        let open = [...linked.filter((_, i) => now[i] !== "gone"), ...row.brokenImages.filter((_, i) => before[i] === "ok")];
        let broken = [...linked, ...row.brokenImages].filter((url) => !open.includes(url));

        if (broken.length > 0 || row.images.length === 0) {
          const latest = latestOf(row);
          const status = await check(latest);
          const fresh = latest.filter((_, i) => status[i] === "ok");
          // 바꾸면 열리는 사진이 더 줄어들 때는 바꾸지 않는다
          if (fresh.length > 0 && fresh.length >= open.length) {
            replaced = true;
            open = fresh.slice(0, Math.max(0, MAX_IMAGES - uploaded.length));
            broken = latest.filter((_, i) => status[i] !== "ok"); // 다시 열리면 되돌린다
          }
        }
        // 확인을 끝내지 못했으면 새 사진이 있는데도 숨길 수 있다 — 다음 실행에서 다시 본다
        if (isPast(deadline)) break;
        result.checked += 1;

        // 첫 사진이 대표 사진이라 관리자가 정한 순서를 지킨다
        const images = !replaced
          ? [...row.images.filter((url) => uploaded.includes(url) || open.includes(url)), ...open.filter((url) => !row.images.includes(url))]
          : uploaded.includes(row.images[0]) ? [...uploaded, ...open] : [...open, ...uploaded];
        if (images.join("\n") === row.images.join("\n") && broken.join("\n") === row.brokenImages.join("\n")) continue;
        if (!dryRun) {
          // 확인하는 사이 관리자가 사진을 고쳤으면 덮어쓰지 않는다
          const { count } = await prisma.fragrance.updateMany({
            where: { id: row.id, images: { equals: row.images }, brokenImages: { equals: row.brokenImages } },
            data: { images, brokenImages: broken },
          });
          if (count === 0) continue;
          revalidatePath(`/perfume/${row.slug}`);
        }
        result.changed += 1;
        if (images.length === 0 && row.images.length > 0) result.hidden.push(row.slug);
        if (images.length > 0 && row.images.length === 0) result.shown.push(row.slug);
      }
    }),
  );

  return { ...result, unchecked: total - result.checked };
}

/** 향수 수정 화면에서 올린 사진인지 — 우리 Cloudinary 계정 주소다 (브랜드도 Cloudinary를 쓸 수 있어 계정 이름까지 본다) */
const isUploaded = (url: string, cloudName: string) => url.includes(`//res.cloudinary.com/${cloudName}/`);
