import prisma from '../../../../../prisma/db';
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from 'next/cache';
import { requireOwner } from '../../../lib/apiAuth';
import { omitAuthorEmail, PUBLIC_AUTHOR_SELECT } from '../../../lib/author';
import { generateBrandIndexSlug } from '../../../lib/fragranceSlug';

interface IParams {
    id: string;
}

export async function GET(req: NextRequest, { params }: { params: Promise<IParams> }) {
    const { id } = await params;

    try {
        const fragrance = await prisma.fragrance.findFirst({
            where: {
                OR: [
                    { id: id },
                    { slug: id }
                ]
            },
            include: {
                author: { select: PUBLIC_AUTHOR_SELECT }
            }
        });

        if (!fragrance) {
            return NextResponse.json({ message: '향수를 찾을 수 없습니다.' }, { status: 404 });
        }

        return NextResponse.json({ fragrance: omitAuthorEmail(fragrance) }, { status: 200 });
    } catch (e) {
        console.error('[GET /api/fragrance/[id]] error:', e);
        return NextResponse.json({ message: '예상치 못한 오류가 발생했습니다.'}, { status: 500 });
    }
}

export async function PATCH(req: Request, { params }: { params: Promise<IParams> }) {
    const { id: idOrSlug } = await params;

    try {
        // GET과 동일하게 id 또는 slug로 레코드 찾기 (edit URL이 slug일 수 있음)
        const auth = await requireOwner({
            lookup: () => prisma.fragrance.findFirst({
                where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
            }),
            unauthorizedMessage: '로그인이 필요합니다.',
            notFoundMessage: '향수를 찾을 수 없습니다.',
            forbiddenMessage: '수정 권한이 없습니다.',
            allowAdmin: true,
        });
        if (!auth.ok) return auth.response;
        const { record: existing } = auth;

        const body = await req.json();
        const { brand, name, images, description, notes } = body;

        if (description !== undefined && !description) {
            return NextResponse.json({ message: '향수 상세 설명은 필수 입력값입니다.' }, { status: 400 });
        }
        if (Array.isArray(images) && images.length === 0) {
            return NextResponse.json({ message: '향수 이미지는 필수 입력값입니다.' }, { status: 400 });
        }

        // optional 필드(notes): 빈 문자열/undefined면 DB에 null로 저장 (POST와 동일)
        const notesValue =
            notes === undefined || notes === null || (typeof notes === "string" && notes.trim() === "")
                ? null
                : notes;

        const nextBrand = brand ?? existing.brand;
        const nextName = name ?? existing.name;

        let nextSlug = existing.slug;
        if (nextBrand !== existing.brand) {
            nextSlug = await generateBrandIndexSlug(nextBrand);
        }

        const updatedFragrance = await prisma.fragrance.update({
            where: { id: existing.id },
            data: {
                brand: nextBrand,
                name: nextName,
                slug: nextSlug,
                images: Array.isArray(images) ? images : existing.images,
                // 사진을 직접 고쳤으면 크론이 예전에 뺀 사진을 되돌리지 않게 한다
                ...(Array.isArray(images) && images.join() !== existing.images.join() && { brokenImages: [] }),
                description: description ?? existing.description,
                notes: notesValue,
            },
            include: {
                author: { select: PUBLIC_AUTHOR_SELECT },
            },
        });

        // ISR 캐시 무효화: 수정된 향수 상세 페이지를 다음 요청 시 재생성되도록 표시.
        // slug가 변경된 경우 이전 slug 경로도 함께 무효화한다.
        revalidatePath(`/perfume/${updatedFragrance.slug}`);
        if (existing.slug && existing.slug !== updatedFragrance.slug) {
            revalidatePath(`/perfume/${existing.slug}`);
        }

        return NextResponse.json({ updatedFragrance: omitAuthorEmail(updatedFragrance) }, { status: 200 });
    } catch (error: unknown) {
        console.error("[PATCH /api/fragrance/[id]]", error);
        const message = error instanceof Error ? error.message : "Something went wrong!";
        return NextResponse.json({ message }, { status: 500 });
    }
}

export async function DELETE(req: Request, { params }: { params: Promise<IParams> }) {
    const { id: idOrSlug } = await params;

    try {
        const auth = await requireOwner({
            lookup: () => prisma.fragrance.findFirst({
                where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
            }),
            unauthorizedMessage: '로그인이 필요합니다.',
            notFoundMessage: '향수를 찾을 수 없습니다.',
            forbiddenMessage: '삭제 권한이 없습니다.',
            allowAdmin: true,
        });
        if (!auth.ok) return auth.response;
        const { record: existing } = auth;

        // 수집된 향수는 지워도 공식 사이트에 제품이 남아 있으면 다음 수집 때 다시 올라온다.
        // 같은 트랜잭션에서 공식 URL만 차단 목록에 남겨 재수집을 막는다 (내용은 남기지 않는다).
        const blockOfficialUrl =
            existing.source === 'AI_AGENT' && existing.officialUrl
                ? [
                    prisma.fragranceBlockedUrl.upsert({
                        where: { officialUrl: existing.officialUrl },
                        update: {},
                        create: { officialUrl: existing.officialUrl },
                    }),
                ]
                : [];

        const [, deletedFragrance] = await prisma.$transaction([
            prisma.fragranceReview.deleteMany({ where: { fragranceSlug: existing.slug } }),
            prisma.fragrance.delete({ where: { id: existing.id } }),
            ...blockOfficialUrl,
        ]);

        // SSG로 미리 빌드된 정적 페이지가 삭제 후에도 남아있지 않도록 캐시 무효화
        revalidatePath(`/perfume/${existing.slug}`);

        return NextResponse.json({ deletedFragrance: omitAuthorEmail(deletedFragrance) }, { status: 200 });
    } catch (error: unknown) {
        console.error("[DELETE /api/fragrance/[id]]", error);
        return NextResponse.json({ message: 'Something went wrong!' }, { status: 500 });
    }
}
