# `/news` 화면 패턴

> 공통 규칙(색 토큰·버튼·접근성·카드·금지 패턴)은 [docs/design-system.md](<../../../../docs/design-system.md>)에 있다. 이 문서는 이 페이지에만 있는 배치·크기·문구 규칙이다.
> 머리·탭·메타 줄은 design-system.md 6-1 "목록형 공통 요소"를 쓴다.

> 토스피드식 **글자 위계 + 여백** 목록. 카드·구분선·밑줄 탭·그라데이션을 쓰지 않는다.

| 요소 | 클래스 | 규칙 |
|------|--------|------|
| 페이지 | `.news-page` | 다른 페이지와 같은 폭(최대 1440px), 좌우 16px → 32px |
| 목록 | `ul.news-list` > `li.news-item` | 항상 1열. 항목 사이 선 없음, 여백 28px → 44px. 각 항목은 `.news-page` 폭을 그대로 쓴다(글줄 폭 제한 없음) |
| 항목 구성 | `NoticeCard` | `.news-item__thumb`(있으면, 768px부터 좌측 고정폭 18rem) + `.news-item__body`(`.meta-line`(분류 · 매체) → 제목 → 요약 → `.meta-line`(시간 · 조회 · 댓글)). 768px 미만은 썸네일 위 / 본문 아래로 쌓는다 |
| 썸네일 | `.news-item__thumb img` | 원문 og:image를 그대로 쓴다(재호스팅 없음). `<img>` 태그 — 매체 도메인이 매번 달라 next/image `remotePatterns`를 쓸 수 없다. 못 가져왔거나 로드 실패 시 영역 자체가 없다 |
| 제목 | `h3.news-item__title` | 18px → 24px / 700, 2줄 제한, hover 시 밑줄(이동·그림자 효과 없음) |
| 요약 | `.news-item__summary` | 15px → 17px, 보조색, 3줄 제한 |
| 시간 | `formatNewsTime` | "3시간 전" → "2일 전" → "2026.11.14." |
| 상세 | `.notice-detail__thumb`(있으면) → `.news-article__press` → `h1.notice-detail__title` → `.meta-line.notice-detail__meta` | 썸네일(16:9, `.news-page` 폭) → 매체명 → 단색 제목(22px → 28px, 그라데이션 금지) → 분류 · "입력 2026.11.14. 오후 3:20" · 조회 · 댓글. 본문도 `.news-page` 폭을 그대로 쓴다(글줄 폭 제한 없음) |

기준점은 768px 하나다. 한글 제목·요약은 `word-break: keep-all`로 어절 단위 줄바꿈.
