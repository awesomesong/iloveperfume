import type { Prisma } from "@prisma/client";

/**
 * 공개 응답에 싣는 작성자 칸 — 로그인하지 않은 사람도 받으므로 이메일을 넣지 않는다.
 * 작성자를 함께 조회하는 API는 모두 이 값을 쓴다.
 */
export const PUBLIC_AUTHOR_SELECT = {
  id: true,
  name: true,
  image: true,
  profileImage: true,
  role: true,
} satisfies Prisma.UserSelect;

/** 리뷰의 공개 칸 (authorEmail 제외) */
export const PUBLIC_REVIEW_SELECT = {
  id: true,
  text: true,
  createdAt: true,
  updatedAt: true,
  fragranceSlug: true,
  author: { select: PUBLIC_AUTHOR_SELECT },
} satisfies Prisma.FragranceReviewSelect;

/** 댓글의 공개 칸 (authorEmail 제외) */
export const PUBLIC_COMMENT_SELECT = {
  id: true,
  text: true,
  createdAt: true,
  updatedAt: true,
  noticeId: true,
  author: { select: PUBLIC_AUTHOR_SELECT },
} satisfies Prisma.CommentSelect;

/** 화면이 받는 작성자 */
export type PublicAuthor = {
  id: string;
  name?: string | null;
  image?: string | null;
  profileImage?: string | null;
  role?: string | null;
};

/** include로 읽으면 모든 칸이 딸려 오므로, 내보내기 전에 authorEmail을 뺀다 */
export function omitAuthorEmail<T extends { authorEmail: string | null }>(record: T): Omit<T, "authorEmail"> {
  const rest: Omit<T, "authorEmail"> & { authorEmail?: unknown } = { ...record };
  delete rest.authorEmail;
  return rest;
}

/** 수정·삭제 버튼을 보일지 — 관리자이거나 작성자 본인. 실제 권한은 서버의 requireOwner가 검사한다 */
export const canEditAuthored = (
  viewer: { id?: string; role?: string } | null | undefined,
  author: { id: string } | null | undefined,
): boolean => {
  if (!viewer?.id) return false;
  return viewer.role === "admin" || viewer.id === author?.id;
};
