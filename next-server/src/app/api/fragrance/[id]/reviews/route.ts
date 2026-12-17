import { NextRequest, NextResponse } from "next/server";
import prisma from "@/prisma/db";
import { requireUser } from "@/src/app/lib/apiAuth";
import { queueSocketEvents } from "@/src/app/lib/socketServer/emitSocketEvents";
import { userTextError } from "@/src/app/lib/userText";

interface ParamsProp {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, { params }: ParamsProp) {
  const { id: slug } = await params;
  try {
    const limit = 20;
    const cursor = req.nextUrl.searchParams.get("cursor") || null;

    const reviewsCount = await prisma.fragranceReview.count({
      where: { fragranceSlug: slug },
    });

    const reviews = await prisma.fragranceReview.findMany({
      where: { fragranceSlug: slug },
      orderBy: { createdAt: "desc" },
      ...(cursor && { cursor: { id: cursor } }),
      take: limit,
      skip: cursor ? 1 : 0,
      select: {
        id: true,
        text: true,
        authorEmail: true,
        createdAt: true,
        updatedAt: true,
        fragranceSlug: true,
        author: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
            profileImage: true,
            role: true,
          },
        },
      },
    });

    return NextResponse.json({ reviews, reviewsCount }, { status: 200 });
  } catch (e) {
    console.error('[GET /api/fragrance/[id]/reviews] error:', e);
    return NextResponse.json(
      { message: "리뷰를 불러오지 못했습니다." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest, { params }: ParamsProp) {
  const { id: slug } = await params;

  try {
    const auth = await requireUser("로그인 후에 리뷰를 작성할 수 있습니다.");
    if (!auth.ok) return auth.response;
    const { user } = auth;

    const { text } = await req.json();
    const textError = userTextError(text, "review");
    if (textError) return NextResponse.json({ message: textError }, { status: 400 });

    const newReview = await prisma.fragranceReview.create({
      data: {
        fragranceSlug: slug,
        text,
        authorEmail: user.email,
      },
      include: {
        author: { select: { id: true, name: true, email: true, image: true, profileImage: true, role: true } },
      },
    });

    // 다른 접속자 화면에 새 리뷰 반영 (작성자 화면은 이미 반영함)
    queueSocketEvents([
      {
        kind: "broadcast",
        event: "fragrance:review:new",
        payload: { fragranceSlug: newReview.fragranceSlug, review: newReview },
        exceptUserIds: [user.id],
      },
    ]);
    return NextResponse.json({ newReview }, { status: 200 });
  } catch {
    return NextResponse.json(
      { message: "리뷰 등록에 실패했습니다." },
      { status: 500 }
    );
  }
}
