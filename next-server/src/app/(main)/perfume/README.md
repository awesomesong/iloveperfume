# `/perfume` 화면 패턴

> 공통 규칙(색 토큰·버튼·접근성·카드·금지 패턴)은 [docs/design-system.md](<../../../../docs/design-system.md>)에 있다. 이 문서는 이 페이지에만 있는 배치·크기·문구 규칙이다.

> 머리와 탭은 design-system.md 6-1 "목록형 공통 요소"(`PageIntro`, `TextTabs`, `.meta-line`)를 그대로 쓰고, 본문만 카드 그리드다.
> 새 색·새 카드 스타일은 없다 — 카드는 design-system.md 7절 카드 토큰(`.product-fragrance-card`)을 재사용한다.

| 요소 | 클래스 / 컴포넌트 | 규칙 |
|------|-------------------|------|
| 페이지 | `.fragrance-list-page` | `.news-page`와 같은 폭·여백(최대 1440px, 좌우 16px → 32px) |
| 탭 | `TextTabs` | 전체 / 신제품 / 직접 등록. 탭 값이 `GET /api/fragrance?source=`로 이어진다(신제품 = `AI_AGENT`, 직접 등록 = `USER`). 신제품 탭은 수집된 향수 가운데 공식 사이트에 처음 등장한 지 60일 이내인 것만 보여준다 — 기존 향수 채우기로 들어온 예전 향수는 전체 탭에만 나온다 |
| 그리드 | `ul.fragrance-list` | `auto-fill` 그리드. 카드 최소 폭 150px·간격 12px → 768px부터 180px·20px |
| 카드 | `FragranceCard` (`.fragrance-list-card` + `.product-fragrance-card` + `.product-fragrance-card-layout`) — 향수 만들기 결과도 같은 카드를 쓴다 | 첫 이미지(3:4, `object-contain`) → 브랜드(`.product-fragrance-brand`) → 이름(`.product-fragrance-name`) → 신제품(`isNewArrival` — 처음 등장한 지 60일 이내인 수집 향수)만 `.meta-line` "신제품". hover는 그림자만(이동 없음), 포커스는 액센트 외곽선 |
| 이미지 | `FallbackNextImage` | 수집된 향수는 공식 사이트 이미지를 재호스팅 없이 링크한다 — Vercel 사진 변환은 전체로 꺼져 있고, Cloudinary·Shopify 사진만 `cdnWidth`(보이는 폭의 2~3배)로 줄여 받는다. 줄인 사진 → 원본 → 대체 그림 순서로 시도하므로 향수 이미지는 `next/image`로 직접 그리지 않는다 |
| 스켈레톤 | `FragranceCardSkeleton` × 12 | 같은 `.fragrance-list` 그리드 안에 그린다 |

열리는 사진이 하나도 없는 향수(`images`가 빈 것)는 목록·상세(404)·추천·스캔 매칭·사이트맵에서 숨긴다. 공개 화면에서 향수를 읽을 때는 `PUBLISHED_FRAGRANCE` 조건을 쓴다. 안 열리는 사진은 수집 크론이 뺀다([docs/arrivals-pipeline.md](<../../../../docs/arrivals-pipeline.md>)).

상세(`FragranceDetail`)에서 수집된 향수(`source = AI_AGENT`)는:

- 작성자 자리에 `.meta-line`으로 "브랜드 공식 사이트 정보를 바탕으로 자동 수집"을 적는다. 출처가 언론의 출시 기사면 "언론 보도를 바탕으로 자동 수집"으로 적는다.
- 설명·노트를 HTML로 해석하지 않고 글자 그대로 그린다(`dangerouslySetInnerHTML` 금지 — 외부에서 온 글).
- 구매처(`ShopLinkCard`) 맨 위에 "공식 사이트에서 보기" 행을 둔다. 출처가 출시 기사면 행 이름은 "출시 기사 보기"다(기사를 공식 사이트라고 적지 않는다). 행 스타일은 다른 구매처 행과 같다(연한 남색 판 — design-system.md 4-2, 대비는 테스트가 잰다).
