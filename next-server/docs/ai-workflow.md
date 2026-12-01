# AI 개발 워크플로 설계안

vitest에 Superpowers와 pstack의 원칙을 더한 워크플로 설계안이다. 이 프로젝트에 맞게 골랐다.

- 상태: 세 단계 모두 완료 — 1단계(vitest) PR #62, 2단계(`perfume-mode`) PR #65, 3단계 전역 스킬을 `~/.claude/skills-archive`로 보관 (2026-11-30)
- 남은 것: 프롬프트·모델을 바꿀 때 돌릴 실제 호출 점검 스크립트(지금은 `verify.md`의 수동 확인으로 대신함)
- 보안 수정 두 건의 재발 방지 (2026-12-01): 멤버 API 이메일 제외는 `api/chatMember/route.test.ts`, 채팅 글자 그대로 표시는 `react/no-danger` lint(같은 날 향수 상세·리뷰·댓글의 HTML 표시도 없애고 저장소 전체로 넓힘). 둘 다 옛 코드를 되돌려 넣으면 실패하는 것을 확인함
- 계획 밖 추가: CI에 lint 경고 0개 강제·`tsc --noEmit`·stylelint, `new PrismaClient()`·`process.env.OPENAI_API_KEY*` 직접 읽기를 막는 lint 규칙 (2026-11-30)
- 구현 메모: `.claude/`는 원래 통째로 git에서 빠져 있었다. `.gitignore`를 바꿔 `.claude/skills/`만 버전 관리한다(개인 설정·worktree는 계속 뺀다).
- 근거: Superpowers 스킬 14개 원문, pstack 공식 저장소(`cursor/plugins/pstack`)의 poteto-mode·플레이북·원칙 원문, 이 저장소의 최근 커밋 기록

---

## 0. 목표

- 검사는 기계가 하게 한다. AI에게는 판단이 필요한 일만 맡긴다.
- 스킬은 필요할 때만 꺼내 읽게 한다. 매 세션 읽는 건 목차 한 줄로 줄인다.
- 지금 있는 기능을 고칠 때도, 새 기능을 만들 때도 같은 구조를 쓴다.

## 1. 구조: 3개의 층

| 층 | 내용 | 매 세션 비용 |
|---|---|---|
| 1층 도구가 강제 | vitest, 커밋 전 검사, CI | 없음 |
| 2층 AI가 꺼내 씀 | 프로젝트 모드 스킬 1개 (`perfume-mode`, 안에 플레이북) | 목차 1줄 |
| 3층 매 세션 읽는 규칙 | `next-server/CLAUDE.md`에 2줄 | 2줄 |

## 2. 원칙 6개

| 원칙 | 출처 | 이 프로젝트 근거 |
|---|---|---|
| 1. 증거 없이 "다 됐다"고 하지 않는다 | Superpowers verification-before-completion, pstack Prove It Works | 테스트가 없고 CI는 lint만 돈다. 레이아웃 흔들림 같은 수정은 코드만으로 확인할 수 없다 |
| 2. 고치기 전에 재현하고 원인부터 찾는다 | Superpowers systematic-debugging, pstack Bug fix 플레이북, Fix Root Causes | 최근 수정 13건 중 상당수가 파이프라인 판정 오류다(뉴스 중복 게시, 요약 품질, 신제품 판정) |
| 3. TDD는 값싸게 테스트할 수 있는 곳에만 쓴다 | pstack `/tdd`, Test Behavior Not Implementation | 입력과 출력만 있는 함수는 많고, 화면과 LLM 호출은 테스트 비용이 크다 |
| 4. 더하기 전에 빼고, 가장 작은 변경을 한다 | pstack Laziness Protocol·Subtract Before You Add, Superpowers YAGNI | 기존 코드 재사용과 토큰 절약 원칙 |
| 5. 코드를 쓰기 전에 모양부터 정한다 | pstack `/architect`·Foundational Thinking, Superpowers brainstorming | 여러 파일에 걸친 파이프라인 작업, 코드 근거로 계획을 세우는 원칙 |
| 6. 같은 실수는 구조로 막는다 | pstack Encode Lessons in Structure·`/correct` | `lint:purple`, 디자인 시스템 lint, Figma 토큰 가드 훅을 이미 쓰고 있다. 보안 수정(채팅 HTML 표시, 멤버 API 이메일 노출)에는 재발 방지 장치가 없다 |

`/correct`는 막는 순서를 아키텍처, 타입, 린트·CI, 테스트, 문서·규칙으로 둔다. 문서와 규칙은 AI가 건너뛰어도 아무것도 실패하지 않아서 맨 뒤다.

## 3. 두 가지 흐름

### A. 지금 있는 기능을 고칠 때

```
fix-bug 플레이북   재현 → 원인 찾기 → 실패하는 테스트 먼저 커밋 → 수정 커밋
   ↓               → "다음엔 기계가 잡게 할 수 있나?" 확인 (원칙 6)
verify             테스트 통과 + 실제 화면이나 응답으로 확인
   ↓
open-pr
```

### B. 새 기능을 추가할 때

```
feature 플레이북   관련 문서와 코드 확인 → 모양 두 가지 중 선택
   ↓               → "이 기능이 됐다는 걸 어떻게 확인할지" 먼저 적기
구현 + tests       입력·출력만 있는 로직은 테스트와 함께 만들기
   ↓
verify             위에서 정한 방법으로 확인 → 기능 지도에 이 기능 문서 한 장 추가
   ↓
open-pr
```

### 새 기능의 완료 기준

- 입력과 출력만 있는 로직에는 테스트가 있다.
- 기능 지도(`perfume-mode/features/`)에 이 기능 문서가 한 장 추가됐다.
- 큰 기능이면 `next-server/CLAUDE.md`의 "피처별 문서" 목록에 한 줄을 넣는다.

기존 기능은 고친 곳부터 테스트가 쌓이고, 새 기능은 처음부터 테스트와 확인 방법을 갖고 들어온다.

## 4. 층별 구성

### 1층: vitest와 자동 검사

- vitest를 설치하고 경로 별칭 `@/*`를 설정한다. `npm test` 명령을 만든다.
- 커밋할 때: 기존 lint-staged에 바뀐 파일과 관련된 테스트만 실행하는 단계를 더한다.
- PR을 올릴 때: GitHub CI(`.github/workflows/ci.yml`)에 `npm test`를 더한다.
- 기존 코드의 첫 테스트 대상은 문제가 있었던 곳, 깨지면 곤란한 곳이다.
  - `src/app/lib/blend/blendParams.ts`: `/blend` 주소(`top=&middle=&base=`) 해석
  - `src/app/lib/news/dedupe.ts`: 뉴스 중복 거르기
  - `src/app/lib/arrivals/text.ts`, `perfumeSignals.ts`: 신제품 판정
  - `src/app/lib/scan/transliterate.ts`: OpenAI를 부르는 함수라 fetch를 가짜로 바꿔 테스트한다. 띄어쓰기 붙이기, 오류·시간 초과·키 없음일 때 빈 값을 주는지 본다. 외부 API를 쓰는 코드의 본보기다.
- 외부 API(OpenAI 등)는 상황별로 나눈다.
  - 매 커밋: 가짜 응답으로 우리 코드가 답을 잘 다루는지 테스트한다. 호출하지 않는다.
  - 프롬프트·모델을 바꿀 때만: 정해 둔 입력 10개쯤을 실제로 보내 결과를 보는 스크립트를 사람이 직접 실행한다. CI에서는 돌리지 않는다.
  - 운영: 결과 저장(한 번만 호출), 시간 제한, 실패 시 대신 쓸 값, 로그.
  - 보안 수정 두 건(채팅 글자 그대로 표시, 멤버 API에서 이메일 제외)은 테스트로 고정할 수 있는지 확인한 뒤 넣는다.

### 2층: 모드 스킬 하나 (탭이 달린 바인더)

스킬 4개(fix-bug, plan-feature, write-tests, verify-done)를 따로 두지 않는다. pstack poteto-mode처럼 모드 하나에 플레이북으로 넣는다.

```
.claude/skills/perfume-mode/     (저장소 최상위, 기존 .claude/commands/ 옆)
  SKILL.md        목차 설명 한 줄 + 공통 규칙 + 원칙 6개 목차 + 라우팅 표
  playbooks/
    investigate.md   질문·조사: 읽기만 하고 근거와 함께 답하기
    fix-bug.md       재현 → 원인 → 실패 테스트 먼저 → 수정 → 재발 방지
    feature.md       모양 정하기 → 확인 방법 먼저 → 구현 + 테스트
    refactor.md      동작을 테스트로 고정 → 빼기 먼저 → 작게 옮기기
    ui.md            docs/design-system.md → 레퍼런스 확인 → 시안 확인받기
    open-pr.md       type(scope): subject 제목, 본문 Why / What changed / Verification
  verify.md          모든 플레이북의 마지막 단계: 실제로 확인하기
  tests.md           vitest 작성 규칙
  features/          기능 지도: blend.md, scan.md, news.md, chat.md (새 기능마다 한 장씩)
```

| 바인더 | 파일 | 읽히는 때 |
|---|---|---|
| 책상 위 목차 한 줄 | `SKILL.md`의 description | 매 세션 |
| 첫 장 | `SKILL.md` 본문 | 모드를 펼칠 때 |
| 탭 | `playbooks/*.md` | 해당 작업일 때 |
| 부록 | `verify.md`, `tests.md`, `features/` | 그 단계에 이르렀을 때 |

`SKILL.md`에 넣을 규칙은 다음과 같다.

- 첫 줄: 목표와 가장 작은 변경을 한 줄로 말한다. (pstack 그대로)
- 라우팅: 작업 종류를 보고 플레이북 하나를 골라 그 단계를 할 일 목록에 옮긴다. (pstack 그대로)
- 자율성: 되돌릴 수 있는 수정은 진행한다. 푸시, PR, 배포, DB 마이그레이션, 데이터 삭제, 외부 메시지, UI 시안은 멈추고 확인받는다. (pstack보다 멈추는 곳이 많다)
- 서브에이전트: 기본은 직접 한다. 넓은 탐색과 서로 독립된 병렬 작업만 맡긴다. (pstack과 반대이고, 비용 원칙 때문이다)
- 솔직함: "아니요"도 답이다. 과하면 과하다고 말한다. (pstack 그대로)
- 습관 반영: 저장된 피드백(근거 기반 계획, 작게 재사용, UI는 레퍼런스 먼저, 자연스러운 한국어 문구 "…해 주세요", 글자 자르지 않기)을 규칙으로 옮긴다.
- 부르는 방식: AI가 스스로 불러 쓸 수 있게 둔다(`disable-model-invocation` 쓰지 않음). description은 "코드를 바꾸는 작업(버그, 기능, 리팩터링, UI)을 시작할 때"로 쓴다. 사용자가 `/perfume-mode …`로 직접 불러도 된다.

기능 지도 한 장에는 사용자가 들어가는 길, 누르는 것, 확인할 결과, 주의할 점만 적는다. 구현 세부는 적지 않는다. pstack verification skill의 Feature Map 형식을 줄인 것이다.

### 3층: CLAUDE.md

`next-server/CLAUDE.md`에 두 줄만 더한다.

- 로직을 바꾸면 `npm test`를 돌린다.
- 작업 끝에는 `perfume-mode`의 확인 단계(`verify.md`)를 따른다.

## 5. 스킬 관리 규칙

`.claude/skills/README.md`에 짧게 적는다. 사람이 보는 파일이고 AI가 자동으로 읽지 않는다.

1. 기계로 막을 수 있으면 스킬로 만들지 않는다. 순서는 lint·테스트·훅, 스킬, CLAUDE.md다.
2. 스킬은 저장소에 두고 PR로 바꾼다.
3. 같은 실수나 절차가 두세 번 반복될 때만 새로 만든다. 가능하면 스킬 없이 AI가 실패하는 걸 먼저 확인한다.
4. 설명에는 "언제"만 적는다. 본문은 200줄 미만으로 쓰고 세부는 하위 파일로 뺀다.
5. 파일 이름·줄 번호 대신 문서 경로, 명령어, 화면 경로처럼 잘 안 바뀌는 것을 가리킨다.
6. 안 쓰이거나 겹치는 스킬은 지운다. 규칙은 원본 문서(예: `docs/design-system.md`)를 가리키고 복사하지 않는다.
7. 이 프로젝트 전용은 프로젝트 폴더에, 공통은 전역(`~/.claude/skills`)에 둔다. 같은 일을 하는 스킬을 두 곳에 두지 않는다.

## 6. 가져오지 않는 것

| 대상 | 이유 |
|---|---|
| Superpowers `using-superpowers` | "1% 가능성만 있어도 스킬 호출" 규칙이 매 응답 비용을 키운다 |
| Superpowers `subagent-driven-development` | 작업 하나에 서브에이전트를 3개 이상 쓴다 |
| Superpowers `writing-skills` | 참조 문서만 약 4,000줄이다 |
| worktree·브랜치 마무리 스킬 | Claude Code 앱이 이미 제공한다 |
| pstack `/arena`, `/swarm`, `/interrogate` | 여러 모델과 클라우드 작업자를 동시에 쓴다 |
| pstack poteto-mode 원본 | 구조만 가져온다. 원본은 묻지 않고 진행하는 자율성, 서브에이전트 위임 기본값, 최고 추론 단계 모델 설정, Cursor 전용 단계(`/deslop`, `control-ui`, Bugbot), 영어 글쓰기 규칙이 이 프로젝트와 맞지 않는다. 저자도 "한 사람의 스타일"이라며 자기 모드를 만들라고 권한다 |

## 7. 진행 순서

작업은 main에서 새 브랜치를 따서 한다. 다른 작업의 커밋하지 않은 변경과 섞이지 않게 별도 worktree를 쓴다.

| 단계 | 내용 | 확인 방법 |
|---|---|---|
| 1단계 (PR) | vitest 설치, 첫 테스트 4~5개, 커밋 전 검사, CI | `npm test` 통과, CI 통과, 커밋할 때 관련 테스트가 도는지 |
| 2단계 (PR) | `perfume-mode` 스킬(플레이북, 기능 지도 네 장), CLAUDE.md 두 줄, 관리 규칙 README | 새 세션에서 "버그 고쳐 줘"라고 했을 때 모드가 불리고 `fix-bug` 플레이북이 골라지는지 |
| 3단계 (내 컴퓨터만) | 전역 스킬 1,433개 정리 | 남길 목록을 먼저 확인받고, 지우지 않고 보관 폴더로 옮긴다 |

## 부록: 일 시키는 법

명령에는 다섯 가지가 들어가면 좋다(pstack 가이드). 목표와 완료 기준만 있어도 충분하다.

1. 목표: 무엇이 문제인지, 무엇을 원하는지
2. 완료 기준: 됐는지 안 됐는지 판정할 수 있는 것
3. 보고 싶은 증거: 스크린샷, 실제 응답, 전후 숫자
4. 이미 아는 것: 증상, 재현 방법, 에러 문구
5. 제약: "재현 먼저", "코드는 아직 바꾸지 마"

방법을 지정하는 말과 처음부터 원인 추측을 말하는 것은 빼는 게 낫다. AI가 문제를 다시 정리해서 말한 뒤에 추측을 덧붙인다.

예시:

- 버그: `로그인 메뉴가 로딩 전후로 흔들려. 재현 먼저 하고 고쳐 줘. 새로고침해도 높이가 안 바뀌면 완료야. 전후 스크린샷 보여 줘`
- 새 기능: `/blend 결과 화면에 공유 버튼을 넣고 싶어. 시안부터 보여 줘`
- 조사: `뉴스 중복 거르기가 어떻게 동작하는지 설명해 줘. 코드는 바꾸지 마`

## 참고 자료

- pstack 공식 저장소: https://github.com/cursor/plugins/tree/main/pstack (`skills/poteto-mode/`, `docs/guide/02-poteto-mode.md`, `docs/guide/09-make-it-yours.md`, `docs/harness/claude-code.md`)
- Superpowers: https://github.com/obra/superpowers (이 컴퓨터의 `~/.claude/skills`에 스킬 14개가 설치돼 있다)
