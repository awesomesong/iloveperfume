/* eslint-disable no-restricted-syntax -- 모델 ID 문자열은 이 파일에만 둔다 */
// OpenAI 모델 ID를 한곳에서 관리한다 (모델 종료/교체 시 여기만 수정).

/** 텍스트 생성용 기본 모델 — AI 채팅, 소식·신제품 수집, 스캔(정보 보강·한글 음역, 사진 분석 대체)에서 사용 */
export const OPENAI_TEXT_MODEL = "gpt-6-luna";

/** 향수 사진 글자 읽기(스캔 1차) — 거부하면 OPENAI_TEXT_MODEL로 다시 부른다 */
export const OPENAI_VISION_MODEL = "gpt-4o";
