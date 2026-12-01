/**
 * 향수 이름 영문 → 한글 음역 변환 (OpenAI LLM).
 *
 * 목적: 네이버 쇼핑 검색 링크를 한글 검색어로 만들기 위함. 네이버 쇼핑은 향수명을
 * 한글 붙여쓰기로 등록한 판매처가 많아 한글 검색어가 결과가 더 잘 나온다.
 *
 * 비용:
 *  - OPENAI_TEXT_MODEL(lib/ai/models.ts), 추론 끔, 출력 100토큰 — 호출당 $0.0001 안팎
 *  - 결과는 FragranceKoreanName 테이블에 저장 → 향수당 1회만 호출 (koreanName.ts)
 *
 * 안전망:
 *  - LLM 응답 실패/timeout 시 빈 문자열 반환 → 호출자는 영문 이름으로 링크 생성
 *  - 변환 결과가 입력과 동일하면 빈 문자열 반환
 */
import { openaiKey } from "@/src/app/lib/ai/openaiKey";
import { OPENAI_TEXT_MODEL } from "@/src/app/lib/ai/models";

const OPENAI_API = 'https://api.openai.com/v1/chat/completions';
const TIMEOUT_MS = 8000;

const SYSTEM_PROMPT = `You are a transliterator for Korean fragrance e-commerce. Convert English perfume names to Korean phonetic spelling (한글 음역) as commonly used by Korean fragrance sellers on Naver Shopping.

Rules:
- Convert each English word to its standard Korean phonetic spelling.
- **CRITICAL: Combine all Korean syllables into one word WITHOUT spaces.** Naver Shopping registers fragrance names as single words (e.g., "피치앤티" not "피치 앤 티"). Spaces between Korean characters break search matching.
- Keep numbers as-is (e.g., "67" stays "67").
- For ambiguous words, use the most common Korean rendering found in actual Naver perfume listings.
- Return JSON only.`;

const USER_PROMPT = (name: string) => `Convert this fragrance name to Korean phonetic spelling (no spaces between Korean characters):
"${name}"

Examples:
  "Peach & Tea" → "피치앤티"      (NOT "피치 앤 티")
  "Apple Cotton" → "애플코튼"     (NOT "애플 코튼")
  "Oud Wood Intense" → "우드인텐스" (NOT "우드 인텐스")
  "Lime Basil Mandarin" → "라임바질만다린"
  "Sauvage" → "사베지"
  "N°5" → "N°5"

Return JSON:
{
  "korean": "한글붙여쓰기결과"
}`;

/**
 * 한글 글자 사이의 공백만 제거 (영문·숫자는 그대로 유지).
 * 네이버 검색이 띄어쓰기에 민감해서 "피치 앤 티"는 못 잡고 "피치앤티"만 잡는 케이스 대응.
 *
 *  "피치 앤 티"      → "피치앤티"
 *  "LOE 피치 앤 티"  → "LOE 피치앤티"   (LOE 뒤 공백은 영문 다음이라 유지)
 *  "apple 코튼 향수"  → "apple 코튼향수" (apple 뒤 공백 유지, 한글-한글 사이만)
 */
function removeKoreanSpaces(s: string): string {
  // lookahead로 "한글 + 공백 + 한글" 패턴의 공백만 제거
  return s.replace(/([가-힣])\s+(?=[가-힣])/g, '$1');
}

/**
 * 향수 영문 이름을 한글 음역으로 변환.
 *
 * @returns 변환된 한글 문자열 (한글 사이 공백 제거됨). 변환 실패 또는 입력과 동일하면 빈 문자열.
 */
export async function transliterateNameToKorean(name: string): Promise<string> {
  const apiKey = openaiKey("app");
  if (!apiKey) {
    console.warn('[transliterate] OPENAI_API_KEY missing — skipping');
    return '';
  }

  const trimmed = name.trim();
  if (!trimmed) return '';

  try {
    const res = await fetch(OPENAI_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        model: OPENAI_TEXT_MODEL,
        // 추론 모델 — 켜 두면 추론 토큰이 100토큰 한도를 먼저 써서 답이 비고, 첫 토큰도 늦어진다
        reasoning_effort: 'none',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: USER_PROMPT(trimmed) },
        ],
        response_format: { type: 'json_object' },
        // 이 모델은 max_tokens를 거부한다
        max_completion_tokens: 100,
        temperature: 0.1,
      }),
    });

    if (!res.ok) {
      console.warn(`[transliterate] API ${res.status} — skipping`);
      return '';
    }

    const data = (await res.json()) as {
      choices: { message: { content: string | null } }[];
    };
    const content = data.choices[0]?.message?.content;
    if (!content) return '';

    const parsed = JSON.parse(content) as { korean?: string };
    const rawKorean = (parsed.korean ?? '').trim();

    // 후처리 안전망: LLM이 띄어쓰기로 줘도 한글 사이 공백 제거
    const korean = removeKoreanSpaces(rawKorean);

    // 변환 실패 또는 입력과 동일 → 저장할 필요 없음
    if (!korean || korean === trimmed || korean.toLowerCase() === trimmed.toLowerCase()) {
      return '';
    }

    return korean;
  } catch (err) {
    console.warn('[transliterate] 실패 — skipping:', err instanceof Error ? err.message : err);
    return '';
  }
}
