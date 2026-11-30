import prisma from "@/prisma/db";
import type { FragranceWithAuthor } from "@/src/app/types/fragrance";

// ─────────────────────────────────────────────
// Server-only functions (Prisma 직접 조회)
// Server Components, generateStaticParams에서만 사용
// ─────────────────────────────────────────────

export const getFragranceSlugsServer = async (): Promise<string[]> => {
    const fragrances = await prisma.fragrance.findMany({
        select: { slug: true },
        orderBy: { createdAt: "asc" },
    });
    
    return fragrances.map((f) => f.slug);
};

/** 없으면 null — 페이지에서 notFound()로 404를 낸다 (예외를 던지면 500이 된다) */
export const getFragranceBySlugServer = async (slug: string): Promise<FragranceWithAuthor | null> =>
    prisma.fragrance.findUnique({
        where: { slug },
        include: {
            author: { select: { id: true, name: true, email: true, image: true, profileImage: true, role: true } }
        },
    });
