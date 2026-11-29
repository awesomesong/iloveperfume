# 테스트 규칙 (vitest)

- 위치: 대상 파일 옆 `<이름>.test.ts`. `next-server/src/**/*.test.ts`만 돈다(`next-server/vitest.config.mts`).
- `import { describe, expect, it, vi } from "vitest"`처럼 명시해서 가져온다.
- 테스트 이름은 사용자가 볼 수 있는 동작을 한국어로 쓴다. 예: "한 층에는 2개까지만 담는다".
- 동작을 검사하고 내부 구현은 검사하지 않는다. 비공개 함수를 테스트하려고 export하지 않는다. 공개 함수로 검사한다.
- 외부 경계(fetch, OpenAI, Prisma)는 가짜로 바꾼다. 본보기는 `next-server/src/app/lib/scan/transliterate.test.ts`다(`vi.stubGlobal("fetch", …)`, `vi.stubEnv`). 가짜가 잘 도는지 검사하는 테스트는 쓰지 않는다.
- 실제 OpenAI나 유료 API는 테스트에서 부르지 않는다. 프롬프트나 모델을 바꿀 때만 `verify.md`의 실제 확인을 한다.
- 새 테스트가 버그를 잡는지 본다. 대상 코드를 잠깐 망가뜨려 실패를 보고 되돌린다. 처음부터 통과한 테스트는 아무것도 증명하지 않는다.
- 값싸지 않은 테스트(화면 전체, 여러 서비스 연결)는 억지로 만들지 않는다. `verify.md`의 실제 확인으로 대신한다.
- 커밋할 때는 바뀐 파일과 관련된 테스트만 돈다(lint-staged의 `vitest related`). PR CI는 전체를 돌린다.
