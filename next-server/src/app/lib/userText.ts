/**
 * 회원이 쓰는 글(리뷰·댓글)의 길이 제한. 입력창(maxLength)과 API가 같은 값을 쓴다.
 * 입력창 제한은 화면을 거치지 않는 호출을 못 막으므로, API도 userTextError로 검사해야 실제로 막힌다.
 */
export const USER_TEXT = {
  review: { max: 2000, emptyMessage: "리뷰를 입력해 주세요.", tooLongMessage: "리뷰는 2,000자까지 쓸 수 있어요." },
  comment: { max: 500, emptyMessage: "댓글을 입력해 주세요.", tooLongMessage: "댓글은 500자까지 쓸 수 있어요." },
} as const;

export type UserTextKind = keyof typeof USER_TEXT;

/** 글을 검사해 문제가 있으면 안내 문장을, 없으면 null을 돌려준다 */
export function userTextError(text: unknown, kind: UserTextKind): string | null {
  const { max, emptyMessage, tooLongMessage } = USER_TEXT[kind];
  if (typeof text !== "string" || text.trim() === "") return emptyMessage;
  if (text.length > max) return tooLongMessage;
  return null;
}
