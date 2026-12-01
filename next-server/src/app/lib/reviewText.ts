/** 리뷰 한 개의 최대 글자 수. 입력창(maxLength)과 API가 같은 값을 쓴다 */
export const REVIEW_MAX_LENGTH = 2000;

export const REVIEW_TOO_LONG_MESSAGE = `리뷰는 ${REVIEW_MAX_LENGTH.toLocaleString("ko-KR")}자까지 쓸 수 있어요.`;

/** 리뷰 글을 검사해 문제가 있으면 안내 문장을, 없으면 null을 돌려준다 */
export function reviewTextError(text: unknown): string | null {
  if (typeof text !== "string" || text.trim() === "") return "리뷰를 입력해 주세요.";
  if (text.length > REVIEW_MAX_LENGTH) return REVIEW_TOO_LONG_MESSAGE;
  return null;
}
