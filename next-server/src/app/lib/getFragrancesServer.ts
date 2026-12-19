import { cache } from "react";
import prisma from "@/prisma/db";
import { omitAuthorEmail, PUBLIC_AUTHOR_SELECT } from "@/src/app/lib/author";
import { PUBLISHED_FRAGRANCE, type FragranceWithAuthor } from "@/src/app/types/fragrance";

// ─────────────────────────────────────────────
// Server-only functions (Prisma 직접 조회)
// Server Components, generateStaticParams에서만 사용
// ─────────────────────────────────────────────

export const getFragranceSlugsServer = async (): Promise<string[]> => {
    const fragrances = await prisma.fragrance.findMany({
        where: PUBLISHED_FRAGRANCE,
        select: { slug: true },
        orderBy: { createdAt: "asc" },
    });
    
    return fragrances.map((f) => f.slug);
};

/**
 * 없거나 숨긴 향수면 null — 페이지에서 notFound()로 404를 낸다 (예외를 던지면 500이 된다)
 * cache: 같은 요청 안에서 layout(generateMetadata)과 page가 함께 불러도 DB는 한 번만 읽는다
 */
export const getFragranceBySlugServer = cache(async (slug: string): Promise<FragranceWithAuthor | null> => {
    const fragrance = await prisma.fragrance.findUnique({
        where: { slug, ...PUBLISHED_FRAGRANCE },
        include: { author: { select: PUBLIC_AUTHOR_SELECT } },
    });
    // 클라이언트 컴포넌트로 넘기면 화면 HTML에 그대로 실린다
    return fragrance && omitAuthorEmail(fragrance);
});
