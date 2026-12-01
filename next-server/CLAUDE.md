# iloveperfume — next-server

Next.js 15 (App Router) · React 19 · TS · Prisma · NextAuth · Cloudinary · Socket.io. Dev: `npm run dev` (포트 3001).

레포: `next-server/`(이 패키지) + `socket-server/`(Fly.io). 경로 alias `@/*` → 패키지 루트.

---

## 어디에 뭐가 있나

- `prisma/db.ts` — PrismaClient 싱글톤. **항상 `import prisma from "@/prisma/db"`** (`new PrismaClient()` 금지).
- `src/middleware.ts` — 로그인 필수 페이지 `matcher`. 보호할 페이지 추가 시 여기만.
- `src/app/lib/session.ts` — `getCurrentUser()`. 보호 API에서 사용.
- `src/app/(main)/` · `(chat)/` — 라우트 그룹.
- `src/app/api/<feature>/route.ts` — route handler. Prisma·OpenAI 쓰면 `export const runtime = "nodejs"`.
- `src/app/lib/<feature>/` — 서버 비즈니스 로직.

---

## UI 작업 필수 절차 (반드시 순서대로)

**UI·색상·컴포넌트·스타일 관련 작업이면 아래 순서를 무조건 따른다.**

1. **`docs/design-system.md` 전체를 Read한다** — 공통 토큰·버튼·접근성·금지 패턴. 페이지별 규칙은 그 페이지 폴더의 `README.md`에 있고, 페이지 폴더와 코드 폴더(`components/blend` 등)의 한 줄짜리 `CLAUDE.md`가 그 폴더 파일을 만질 때 README를 자동으로 불러온다(design-system.md 6-2 표)
2. 사용할 색상이 design-system.md에 정의된 CSS 변수인지 확인한다
3. 새 색상은 `globals.css` 토큰으로만 만들고, 새 배경 토큰은 `src/app/globals.contrast.test.ts` 목록에 분류한다 — 대비(4.5:1)는 테스트가 잰다 (design-system.md 4절)
4. 작업 후 `npm run lint`로 위반 여부를 확인한다

> design-system.md를 읽지 않고 UI를 수정하면 안 된다. 읽었는지 확인이 안 되면 먼저 읽어라.

---

## 규칙 (어기면 깨짐)

- **DB 스키마 변경**: `prisma/schema.prisma` 수정 → `prisma migrate dev` → `prisma generate`. 마이그레이션 없이 새 컬럼 의존 코드 추가 금지.
- **API 에러 응답**: `{ message: string }` + status. 클라는 `toast.error(message)`로 표시.
- **환경변수 누락**: 서버에서만 읽고, 누락 시 500 + 서버 로그. 클라이언트 노출 금지.
- **OpenAI 키**: `process.env.OPENAI_API_KEY`를 직접 읽지 말고 `openaiKey("collect" | "app")`(`src/app/lib/ai/openaiKey.ts`)를 쓴다. 크론 수집·뉴스는 `collect`, 사용자가 부르는 기능은 `app`. 로컬은 `OPENAI_API_KEY_DEV`가 먼저 쓰인다.
- **외부 출처 추가**: 브라우저가 새 외부 주소에서 스크립트·스타일·글꼴을 받거나 fetch/WebSocket으로 연결하면 `next.config.js`의 `buildCsp()`에도 더한다. 빠뜨리면 CSP 위반 보고(`[csp-report]` 로그)가 나오고, 강제 적용 뒤에는 막힌다.
- **UI 토큰**: 색·버튼·로딩·아이콘·폼 전부 [docs/design-system.md](docs/design-system.md)의 토큰만 사용. 하드코딩 hex / HeroUI 기본 색(`color="primary"`, `bg-default-100`) / UI 텍스트 안 이모지 / 즉석 spinner 금지.

---

## 작업 방식

- 코드를 바꾸는 작업은 `perfume-mode` 스킬(저장소 최상위 `.claude/skills/perfume-mode/`)의 플레이북을 따르고, 끝나기 전에는 그 안의 `verify.md`로 확인한다.
- 로직을 바꾸면 `npm test`를 돌린다. 테스트는 대상 파일 옆 `*.test.ts`에 둔다.

---

## 피처별 문서

- 향수 스캔(`/scan`): [src/app/api/scan/README.md](src/app/api/scan/README.md) — 만지기 전 필독.
- 향수 뉴스(`/news`): [docs/news-pipeline.md](docs/news-pipeline.md) — 글은 크론 파이프라인만 생성. 검색어·기준 값은 `src/app/lib/news/config.ts`.
- 향수 신제품 수집: [docs/arrivals-pipeline.md](docs/arrivals-pipeline.md) — 브랜드 공식 사이트의 신제품을 크론이 `Fragrance`에 등록(`source = AI_AGENT`). 수집 대상 브랜드는 코드에 적지 않는다 — 파이프라인이 찾아 DB(`ArrivalSource`)에 등록하고 판정한다. 신제품 기간이 지난 기존 향수는 같은 단계를 쓰는 채우기(`backfill.ts`, `/api/cron/perfume-backfill`)가 등록한다. 기준 값은 `src/app/lib/arrivals/config.ts`.
- 의사결정 기록: [docs/decisions/](docs/decisions/) — ADR-0001(가격 소스), ADR-0002(Vision 2-pass).
