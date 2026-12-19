import { requireUser } from '@/src/app/lib/apiAuth';
import { PUBLIC_COMMENT_SELECT } from '@/src/app/lib/author';
import prisma from '../../../../../../prisma/db';
import { NextRequest, NextResponse } from "next/server";
import { queueSocketEvents } from '@/src/app/lib/socketServer/emitSocketEvents';
import { userTextError } from '@/src/app/lib/userText';

interface ParamsProp {
    params: Promise<{
        noticeId?: string;
    }>
}

export async function GET(
    req: NextRequest,
    { params }: ParamsProp
){
    try {
        const { noticeId } = await params;
        const limit = 15;
        const cursor  = req.nextUrl.searchParams.get('cursor') || null;

        const commentsCount = await prisma.comment.count({
            where: {
                noticeId: noticeId    
            },
        });

        const comments = await prisma.comment.findMany({
            where: {
                noticeId
            },
            orderBy: {
                createdAt: 'desc'
            },
            ...(cursor && {
                cursor: {
                    id: cursor,
                }
            }),
            take: limit,
            skip: cursor ? 1 : 0,
            select: PUBLIC_COMMENT_SELECT,
        });
        return NextResponse.json({comments, commentsCount}, { status: 200 });
    } catch (e) {
        console.error('[notice comments GET] error:', e);
        return NextResponse.json({message: '댓글을 불러오지 못했습니다.'}, { status: 500 });
    }
}

export async function POST(
    req: Request,
    { params }: ParamsProp
){
    const { noticeId } = await params;

    try {
        const auth = await requireUser('로그인 후에 댓글을 작성할 수 있습니다.');
        if (!auth.ok) return auth.response;
        const { user } = auth;

        const { text } = await req.json();
        const textError = userTextError(text, 'comment');
        if (textError) return NextResponse.json({ message: textError }, { status: 400 });

        const newComment = await prisma.comment.create({
            data: {
                noticeId: noticeId,
                text,
                authorEmail: user.email,
            },
            select: PUBLIC_COMMENT_SELECT,
        });

        // 다른 접속자 화면에 새 댓글 반영 (작성자 화면은 이미 반영함)
        if (newComment.noticeId) {
            queueSocketEvents([
                {
                    kind: 'broadcast',
                    event: 'notice:comment:new',
                    payload: { noticeId: newComment.noticeId, comment: newComment },
                    exceptUserIds: [user.id],
                },
            ]);
        }
        return NextResponse.json({newComment}, {status: 200});

    } catch {
        return NextResponse.json({message: 'Something went wrong!'}, { status: 500 });
    }
}
