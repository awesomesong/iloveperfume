# I Love Perfume — Design System

> **UI 작업 규칙**: 이 문서의 토큰·컴포넌트만 사용. 즉흥 hex 색상·즉석 스피너·이모지 버튼 텍스트 금지.  
> 브랜드 팔레트: **딥 플럼 + 퍼플 + 더스티로즈 그라데이션 / 아이보리 베이스**

---

## 1. 색 토큰 (CSS 변수 — 라이트/다크 자동 전환)

> `globals.css` `:root` / `.dark` 블록에 정의됨. 직접 hex 쓰지 말고 변수만 참조.

### 1-1. 텍스트

| 역할 | CSS 변수 | Tailwind |
|------|----------|---------|
| 본문 제목·강조 | `var(--color-text-primary)` | `text-fg-primary` |
| 보조·설명 | `var(--color-text-secondary)` | `text-fg-secondary` / `text-secondary` (글로벌 클래스) |

> 값은 `globals.css`가 원본이다. 대비는 `globals.contrast.test.ts`가 잰다(4절).
>
> **다크 글자색 원칙**: 순백에 가까운 글자는 어두운 배경에서 번져 보여 눈이 피로하다. 다크 본문 글자는 순백보다 낮춘 색을 쓰고, 밝은 아이보리 글자는 내 메시지 말풍선 글자(`--chat-bubble-own-text`)처럼 지정된 곳에만 쓴다.

---

### 1-2. 배경

| 역할 | CSS 변수 | Tailwind/클래스 |
|------|----------|----------------|
| 페이지 배경 | `var(--bg-page)` | `bg-default` |
| 페이지 배경 반전 | `var(--bg-page-reverse)` | `bg-default-reverse` |
| 카드 배경 | `var(--color-card-bg)` | — |
| 아이보리 | `var(--color-ivory)` | `bg-ivory` |

---

### 1-3. 브랜드 포인트 (액센트 계열)

| 역할 | CSS 변수 | Tailwind |
|------|----------|---------|
| 메인 포인트 (인디고) | `var(--color-accent)` | `text-accent` |
| 밝은 포인트 | `var(--color-accent-light)` | `text-accent-light` |
| 흐린 포인트 | `var(--color-accent-muted)` | `text-accent-muted` |
| 연한 배경 | `var(--color-accent-pale)` | — |
| 보더 | `var(--color-accent-border)` | — |

---

### 1-4. 기타

| 역할 | CSS 변수 | 쓰는 곳 |
|------|----------|---------|
| 카드 보더 | `var(--color-card-border)` |
| 소프트 그림자 | `var(--color-shadow-soft)` |
| 호버 그림자 | `var(--color-shadow-hover)` |
| 헤더 배경 | `var(--header-bg)` |
| 안 읽은 배지 | `--unread-badge-bg` / `--unread-badge-text` |
| 솔리드 액센트 (흰 글자용) | `--color-accent-solid` | 제출 버튼 배경 |
| 액센트 위 글자 | `--color-on-accent` | `var(--color-accent)` 배경 위 글자·아이콘 |
| 온라인 상태 점 | `--color-status-online` | 장식, `aria-hidden` |
| 슬라이더 좌우 버튼 | `--slider-nav-bg` / `--slider-nav-bg-hover` / `--slider-nav-icon` | `.slider-nav-btn` 클래스로 사용 |
| 사이드바 hover/active | `--color-sidebar-state-bg` | 라이트는 `--color-accent-pale`, 다크는 인디고 틴트 |

> **사이드바 active 구분 원칙**: 인디고 틴트 배경 + `box-shadow: inset 3px 0 0 var(--color-accent)` 좌측 바로 명확히 표시.

### 1-5. 채팅 도메인 전용

| 역할 | CSS 변수 | 쓰는 법 |
|------|----------|---------|
| 내 메시지 말풍선 | `--chat-bubble-own` / 글자 `--chat-bubble-own-text` | 인디고 면 |
| AI 메시지 말풍선 | `--chat-bubble-ai` | `var(--color-card-bg)` + 카드 보더 + shadow-sm |
| 상대방 말풍선 | `--chat-bubble-other` | `var(--color-card-bg)` + 카드 보더 + shadow-sm |
| 그룹 멤버 배지 | `--chat-badge-group-text` / `--chat-badge-group-bg` / `--chat-badge-group-border` | — |

> **구분 원칙**: 내 메시지(own)는 인디고 면으로 페이지와 구분(비텍스트 3:1, 테스트가 잰다). AI·상대방은 카드 배경 + border + shadow-sm으로 시각적 구분.

**아이콘 색상 규칙 (사이드바·채팅 헤더·입력 폼)**

```tsx
// SVG fill 대신 반드시 className으로 색상 지정
// text-[var(--color-text-primary)] — 라이트/다크 자동 전환
<HiChevronLeft size={32} className="text-[var(--color-text-primary)]" />
<HiPhoto size={30} className="text-[var(--color-text-primary)]" />

// ❌ fill="url(#ilp-nav-gradient)" 사용 금지 — 그라데이션 제거됨
```

> 아이콘 색상은 메인 페이지 버튼·텍스트와 동일한 `var(--color-text-primary)` 사용 — 라이트/다크 자동 전환.

---

## 2. 텍스트·배경 색상 클래스 (솔리드 — 그라데이션 없음)

> 그라데이션은 제거됨. 모든 텍스트·배경은 솔리드 색상만 사용.

### 2-1. 텍스트 색상 클래스

| 클래스 | 용도 | 색 |
|--------|------|----|
| `text-gradient-scent` | **페이지 대표 제목** (H2 강조 헤딩) | 고정값 (`globals.css`의 `.text-gradient-scent`) |
| `text-gradient-ilp` | 카드 제목·서브 타이틀·강조 인라인 | `var(--color-text-primary)` |
| `text-gradient-logo` | 로고 전용 (`AnimatedLogo`) — 현재 미사용 | `var(--color-text-primary)` |
| `text-gradient-memories` | 채팅·메모리 사이드바 제목 — 현재 미사용 | `var(--color-accent-muted)` |

> 클래스 이름은 유지 (기존 컴포넌트 호환). **`-webkit-text-fill-color: currentColor`** 로 동작.  
> 페이지 대표 제목은 **`PageIntro` 컴포넌트**로 통일한다 (6-1 공통 요소). `text-gradient-scent`는 메인 쇼케이스처럼 큰 강조 헤딩에만 쓴다.

```tsx
// 페이지 제목 표준 패턴
<PageIntro title="향수 컬렉션" description="한 줄 설명" />
```

### 2-2. 배경 색상 클래스

| 클래스 | 용도 | 색상 |
|--------|------|------|
| `bg-gradient-ilp` | 아이콘·배지 배경 | `var(--color-accent)` |
| `bg-gradient-ilp-avatar` | 아바타 배경 (AI 아바타 포함) | 라이트: `var(--color-accent)` / 다크: `var(--color-avatar-dark-bg)` |
| `line-gradient-deco` | 섹션 구분 가로선 | `var(--color-accent-border)` |
| `footer-deco-line` | 푸터 상단 구분선 | `var(--color-card-border)` |
| `product-fragrance-divider` | 향수 섹션 내 구분선 | `var(--color-accent-border)` |
| `slider-nav-btn` | 이미지 슬라이더 좌우 버튼 | 라이트: 어두운 원 + 흰 아이콘 / 다크: 밝은 원 + 어두운 아이콘 |

### 2-3. 버튼 색상 (Button.tsx `variant="ilp"`)

```
배경: bg-[var(--color-accent-solid)]
텍스트: text-white
```

흰 글자 대비는 테스트("ilp 버튼 흰 글자")가 잰다.

### 2-4. CTA 카드 버튼 배경 (ScanClient 등)

```tsx
// ✅ 솔리드 카드 배경 패턴
style={{
  background: 'var(--color-accent-pale)',
  border: '1px solid var(--color-accent-border)',
  boxShadow: '0 2px 12px var(--color-shadow-soft)',
}}
// 텍스트: className="text-text-primary" / "text-secondary"
```

---

## 3. 버튼

**항상 `Button` 컴포넌트를 import해서 사용. 직접 `<button>` 스타일링 금지 (`.action-btn` 제외).**

```tsx
import Button, { FormSubmitActions } from "@/src/app/components/Button";
```

### 3-1. variant 일람

| variant | 용도 | 스타일 |
|---------|------|--------|
| `"ilp"` | **주요 CTA** (제출·분석·등록) | 인디고 솔리드 배경, 흰 텍스트 |
| `"ghostLavender"` | **보조 CTA** (취소·다시선택·뒤로) | 투명 배경, 뉴트럴 보더·텍스트 |

**실제 색상 (Button.tsx)**

```
ilp 배경:     bg-[var(--color-accent-solid)]
ilp 텍스트:   text-white

ghost 텍스트: var(--color-text-primary)
ghost 보더:   라이트 rgba(60,58,52,0.65)  /  다크 rgba(176,168,160,0.60)
ghost hover 보더: 라이트 rgba(60,58,52,0.90)  /  다크 rgba(200,195,188,0.45)
```

**WCAG 대비** — `globals.contrast.test.ts`가 잰다(ilp 흰 글자, ghost는 본문 글자 on 페이지).

### 3-2. size prop

| size | 높이 | 용도 |
|------|------|------|
| 기본 (없음) | h-9~h-10 | 폼·페이지 주요 버튼 |
| `"md"` | h-8 | 인라인 폼 버튼 |
| `"sm"` | h-[26px] | 리스트 행 내 컴팩트 버튼 |

### 3-3. 폼 하단 패턴 (FormSubmitActions)

```tsx
<FormSubmitActions
  submitLabel={<>저장</>}
  cancelLabel="취소"
  onCancel={() => router.back()}
/>
// → flex row: [ilp 버튼 flex-1] [ghostLavender 버튼]
```

### 3-4. 페이지 내 액션 버튼 (.action-btn)

라우트 액션(목록·수정·삭제 등) 전용 CSS 클래스. `Button` 컴포넌트가 아님.

```tsx
<Link href="/perfume/create" className="action-btn">
  향수 등록하기
  <HiArrowRight className="size-3.5 shrink-0" aria-hidden />
</Link>
// 작은 버튼: className="action-btn action-btn--sm"
```

> 배경: `var(--color-text-primary)`, 텍스트: `var(--bg-page)` — 라이트/다크 자동 반전

---

## 4. 접근성 (WCAG AA 기준 — 4.5:1 이상)

> **대비는 테스트가 잰다.** [`src/app/globals.contrast.test.ts`](../src/app/globals.contrast.test.ts)가 `globals.css`의 라이트(`:root`)·다크(`.dark`) 토큰 값을 읽어 WCAG 대비를 계산한다(`npm test`, 커밋 전 검사·CI). 색을 바꾸면 테스트가 다시 잰다. 이 문서에는 색 값이나 대비 숫자를 적지 않는다.

### 4-0. 기준과 검사 범위

- 일반 글자 4.5:1 이상. 아이콘·굵은 큰 글자·상태 표시(비텍스트)는 3:1 이상 (WCAG 1.4.3 / 1.4.11)
- 반투명 배경은 페이지 배경 위에 합성해서 잰다. 사진 위에 뜨는 것(슬라이더 버튼)은 흰 바탕·검은 바탕 둘 다 잰다
- 테스트가 재는 것
  - **본문 글자를 올리는 배경**(`TEXT_SURFACES`): `--color-text-primary`·`--color-text-secondary` 둘 다
  - **정해진 짝**(`PAIRS`): 버튼 글자, 링크·포인트 글자, 배지, 드롭다운, 채팅 말풍선, 상태 표시 등
- 테스트가 못 재는 것: 반투명 글자(`text-white/55` 등), 사진 위 글자, 그라데이션 → 아래 "다크 오버레이"·"opacity" 규칙

### 4-1. 새 색을 추가할 때

1. 색은 `globals.css`의 `:root`·`.dark` 토큰으로만 만든다 (하드코딩 hex는 lint가 막는다)
2. 새 배경 토큰(`--bg-*`, `*-bg`)은 테스트의 세 목록 중 하나에 넣는다 — 본문 글자를 올리면 `TEXT_SURFACES`, 전용 글자색이 있으면 `PAIRS`, 글자를 올리지 않으면 `NOT_TEXT_SURFACES`(이유와 함께). 안 넣으면 테스트가 실패한다
3. 새 글자색·배경 짝은 `PAIRS`에 한 줄 더한다
4. `npm test`가 통과해야 한다

### 4-2. 정해진 짝 (판단 규칙)

- 다크 `var(--color-accent)` 배경 위에 흰 글자를 쓰지 않는다 → `--color-on-accent`
- 다크 `--color-accent-pale` 위 포인트 글자는 `--color-accent`가 아니라 `--color-accent-light` (`--blend-accent-text`가 모드별로 고른다)
- 다크 내 메시지 말풍선 글자는 본문색이 아니라 `--chat-bubble-own-text`
- 연한 남색 판(`--color-accent-pale`)은 페이지 배경과 거의 같은 장식이다. 누르는 곳임은 ＋ 아이콘·글자가 알려 준다 — 이 판을 ＋ 없이 단독 표시로 쓰지 않는다 (구매처 행, 향 고르기의 안 고른 향)
- 다크 사이드바 active 배경(인디고 틴트)은 페이지와 구분이 약하다. 좌측 바(`--color-accent`, 비텍스트 3:1)가 주 인디케이터다

---

### 다크 오버레이(카메라·미리보기 등) 위 텍스트 규칙

```
어두운 오버레이(rgba(0,0,0,0.7+)) 위에서:
  흰 텍스트:     text-white/55 이상  (≥5.7:1)
  아이콘 장식:   text-white/30 허용  (aria-hidden)

밝은 그라데이션(--gradient-add-btn) 위에서:
  텍스트:  rgba(45,32,64,0.90)   ≥11.6:1 ✅
  부제목:  rgba(45,32,64,0.68)   ≥5.4:1  ✅
  흰 텍스트 금지 ❌
```

### opacity 텍스트 최소값

| 배경 | white/N | black/N | 기준 |
|------|---------|---------|------|
| 검은 배경(`#111110`) | `/45` 이상 | — | AA ≥4.5:1 |
| 아이보리(`#fffcfa`) | — | `/60` 이상 | AA ≥4.5:1 |

### 버튼·링크 텍스트

- opacity 기반 색 대신 `text-text-primary` / `text-secondary` 사용
- `text-black/40`, `text-white/40` 이하 → 4.5:1 미달, 사용 금지 (장식 아이콘 `aria-hidden` 제외)

---

## 5. 컴포넌트 레퍼런스

| 용도 | 컴포넌트 |
|------|---------|
| 아바타 (로고 그라데이션) | `ILPUserAvatar` from `@/src/app/components/ILPUserAvatar` |
| 이미지 (fallback 포함) | `FallbackNextImage` — blob URL은 `<img>` 직접 |
| 이미지 슬라이더 | `ImageSlider` |
| 풀스크린 로딩 | `<PointsLoading loadingMessage="..." />` |
| 버튼 안 로딩 | `<InlineSpinner />` from `@/src/app/components/InlineSpinner` (글자색을 따름) |
| 페이지 머리 | `PageIntro` from `@/src/app/components/PageIntro` |
| 모달 제목 | `.modal-title` (text-gradient-ilp 포함) |
| 모달 설명 | `.modal-description` |
| 입력 필드 | `TextField` from `@/src/app/components/TextField` |
| 토스트 | `toast.error('...해주세요')` / `toast.success('...했어요')` |
| 테마 토글 | `ThemeSwitch` |
| 안 읽은 배지 | `.unread-badge` |

---

## 6. 레이아웃 패턴

| 패턴 | 코드 |
|------|------|
| 페이지 컨테이너 | `max-w-[1440px] mx-auto w-full px-4 md:px-8` |
| 페이지 헤더 | `.product-fragrance-header-layout` + `flex justify-between items-center` |
| 카드 그리드 | `.layout-card` (1→2→3→4열) |
| 뉴스 목록 | `.news-list` (1열, `/news` README) |
| 향수 목록 | `.fragrance-list` (카드 그리드, `/perfume` README) |
| 히어로 높이 | `calc(100dvh - var(--header-height))` — `--header-height: 56px` |
| 섹션 패딩 | `py-16 md:py-24` |
| 섹션 간격 | `gap-8` ~ `gap-16` |

---

## 6-1. 목록형 공통 요소

> 토스피드식 **글자 위계 + 여백** 목록에서 시작했고, 뉴스·향수 목록 등 목록형 페이지가 그대로 쓴다.

| 공통 요소 | 위치 | 규칙 |
|-----------|------|------|
| 페이지 머리 | `PageIntro` (`.page-intro`) | 제목 + 한 줄 설명. 모바일: 왼쪽 정렬·제목만(20px). 768px~: 가운데 정렬·24px·설명 표시 |
| 글자형 탭 | `TextTabs` (`.text-tabs` / `.text-tab`) | 밑줄·박스 없이 굵은 글자 나열(16px → 18px). 선택만 진하게, 나머지는 50% 농도. `role="tablist"`·`aria-selected`·좌우 화살표/Home/End |
| 메타 줄 | `.meta-line` | 13px → 14px 보조색. 자식 사이 가운뎃점은 CSS가 넣는다(마크업에 `·` 직접 쓰지 않기) |

---

## 6-2. 페이지별 패턴

> 페이지에만 있는 배치·크기·문구 규칙은 그 페이지 폴더의 README에 있다. **그 페이지를 만질 때만 읽는다.** 페이지 폴더와 그 페이지 코드가 모인 폴더(`components/blend`·`lib/blend`·`components/fragrance`)의 한 줄짜리 `CLAUDE.md`(`@README 경로`)가 그 폴더 파일을 만질 때 README를 자동으로 불러온다. 여러 폴더에 흩어진 컴포넌트(`NoticeCard`·`ShopLinkCard`·`MyScanList`)는 파일 첫 주석이 README를 가리킨다.

| 페이지 | 문서 |
|--------|------|
| `/news` 뉴스 목록·상세 | [`src/app/(main)/news/README.md`](<../src/app/(main)/news/README.md>) |
| `/perfume` 향수 목록·상세 | [`src/app/(main)/perfume/README.md`](<../src/app/(main)/perfume/README.md>) |
| `/blend` 나만의 향수 만들기 (병 그림·향 고르기·결과·주소 상태) | [`src/app/(main)/blend/README.md`](<../src/app/(main)/blend/README.md>) |
| `/profile` 내 스캔 기록 | [`src/app/(main)/profile/README.md`](<../src/app/(main)/profile/README.md>) |

새 페이지 패턴을 적을 때도 이 문서가 아니라 그 페이지 폴더에 README와 `CLAUDE.md`(`@README.md` 한 줄)를 만들고 — 코드 폴더가 따로 있으면 거기에도 README 경로 한 줄짜리 `CLAUDE.md`를 둔다 — 위 표에 한 줄 더한다.

---

## 7. 카드 토큰

```css
border-radius:  18px  (rounded-[18px] 또는 rounded-2xl)
background:     var(--color-card-bg)
border:         1px solid var(--color-card-border)        /* 라이트 */
border:         1px solid var(--color-accent-border)      /* 다크 — .dark 오버라이드 */
shadow rest:    0 2px 12px var(--color-shadow-soft)
shadow hover:   0 16px 40px var(--color-shadow-hover), 0 0 0 1px var(--color-accent-border)
```

기존 클래스 그대로 재사용: `.product-fragrance-card`

---

## 8. 페이지 템플릿

### Server Page

```tsx
export const metadata: Metadata = { title: 'Foo' };
export default function FooPage() {
  return (
    <div className="max-w-[1440px] mx-auto w-full px-4 md:px-8">
      <PageIntro title="Foo" description="한 줄 설명" />
      {/* 본문 */}
    </div>
  );
}
```

### Client Form Page

```tsx
'use client';
import Button, { FormSubmitActions } from "@/src/app/components/Button";
import TextField from "@/src/app/components/TextField";
import PointsLoading from "@/src/app/components/PointsLoading";

{isLoading && <PointsLoading loadingMessage="저장 중..." />}
<form className="flex flex-col gap-6">
  <TextField name="name" label="이름" />
  <FormSubmitActions submitLabel="저장" onCancel={() => router.back()} />
</form>
```

### 미리보기 + 분석 패턴 (스캔 영역 등)

```tsx
{/* 이미지 박스 — 항상 어두운 고정 배경 */}
<div className="relative w-full overflow-hidden rounded-2xl" style={{ aspectRatio: '4/3' }}>
  <img src={url} alt="..." className="absolute inset-0 w-full h-full"
    style={{ objectFit: 'contain', background: '#0a0a0a' }} />
</div>

{/* 컨트롤 — 반드시 박스 밖, 카드 배경 위에 렌더 */}
<div className="mt-3 flex flex-col gap-2.5">
  <p className="text-[11px] text-center text-secondary">안내 문구</p>
  <div className="flex gap-2">
    <Button variant="ilp" onClick={onAnalyze} className="flex-1">분석하기</Button>
    <Button variant="ghostLavender" onClick={onReset}>다시 선택</Button>
  </div>
</div>
```

> **핵심**: 버튼을 어두운 오버레이 안에 절대 배치하지 않음 — ghostLavender의 어두운 텍스트가 검은 배경에서 보이지 않음.

---

## 9. 금지 패턴 (PR 전 체크리스트)

**자동으로 막힌다** — 어기면 커밋(lint-staged)과 CI(`--max-warnings=0`)가 멈춘다. 규칙은 `.eslintrc.json`의 `no-restricted-syntax`, 코드 안의 모든 문자열(변수·템플릿 문자열 포함)을 검사한다.

| 금지 | 검사 |
|------|------|
| `bg-[#...]` / `text-[#...]` / `border-[#...]` 하드코딩 hex | lint |
| `color="primary"` 등 HeroUI 기본 색 | lint |
| `bg-default-100` 등 HeroUI 기본 색 클래스 | lint |
| `bg-gradient-to-*`, `bg-clip-text` 그라데이션 클래스 | lint |
| `text-black/40`·`text-white/40` 이하 글자 | lint |
| `text-stone-*` `text-neutral-*` 등 임의 Tailwind 색 | lint |
| 글자 대비 4.5:1 미달, 새 배경 토큰을 분류하지 않음 (4-1) | `npm test` (`globals.contrast.test.ts`) |
| `dangerouslySetInnerHTML` — 채팅 메시지·향수 설명·리뷰·댓글은 회원이나 외부 사이트가 쓴 글이라 글자 그대로(`{text}`) 그린다. HTML로 그리면 `<script>`·`<img src=외부주소>`가 다른 사람 화면에서 동작한다 | lint (`react/no-danger`) |

**사람이 확인한다** — 하나라도 해당하면 수정.

- [ ] CSS·`style`의 `linear-gradient`, `background-clip: text` (사물 그림은 아래 허용 예외)
- [ ] `text-foreground/XX`, `border-default-200`
- [ ] 버튼·링크 텍스트에 이모지 삽입
- [ ] 즉석 `animate-spin` spinner (풀스크린은 `PointsLoading`, 버튼 안은 `InlineSpinner`)
- [ ] ghostLavender 버튼을 어두운 오버레이 안에 절대 배치
- [ ] 새 페이지 대표 제목을 `PageIntro` 없이 직접 스타일링
- [ ] 채팅·사이드바 아이콘에 `fill="url(#ilp-nav-gradient)"` 사용 (`className="text-[var(--color-text-primary)]"` 사용)
- [ ] 채팅 말풍선에 하드코딩 hex 사용 (`var(--chat-bubble-own/ai/other)` 사용)

> 같은 실수가 두 번 나오면 위 표로 옮긴다 — 예전 커밋의 파일을 새 규칙으로 검사해 실제로 잡히는지 확인한 뒤 넣는다.

**허용 예외** — 아래는 브랜드 색이 아니라 사물을 그리는 값이라 hex·그라데이션을 그대로 둔다.
- 이미지 미리보기 고정 검정 배경 (`#0a0a0a`, 8절 미리보기 패턴)
- 메인 `FeatureShowcase`의 휴대폰 기기 목업 (본체·유리 반사 그라데이션)
- 향수 만들기 병 그림 `BottleSvg`·`BottleDefs` (유리·액체·금속 그라데이션, `.blend-bottle`·`.blend-bottle-defs`의 `--blend-*` 값)
- 향수 만들기 향수 색 48가지의 기준 색 (`perfumeColors.ts`의 hex — 향수 액체 색)

**기존 페이지 제목 전환 현황** — `PageIntro` 적용: `/news`, `/perfume`, `/blend`, 홈 시안. 미적용(순차 전환 대상): 향수 등록·수정, 스캔, 스캔 결과, 가이드, 메인 컬렉션(`ProductFragrance`).
