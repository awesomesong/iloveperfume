import { notFound } from 'next/navigation';
import { after } from 'next/server';
import { getFragranceBySlugServer } from '@/src/app/lib/getFragrancesServer';
import FragranceDetail from '@/src/app/components/fragrance/FragranceDetail';
import { ensureKoreanName, getCachedKoreanName } from '@/src/app/lib/scan/koreanName';
import { isLaunchArticleUrl } from '@/src/app/lib/arrivals/sourceStore';

// 향수 상세는 데이터 변경 빈도가 낮으므로 ISR로 캐싱 (1시간)
export const revalidate = 3600;

// 빌드 때는 상세 페이지를 미리 만들지 않는다 — 수백 개를 한꺼번에 만들면 DB 연결(connection_limit=1)을
// 기다리다 P2024로 시간이 초과된다. 각 향수는 첫 요청 때 서버에서 렌더링해 ISR 캐시에 저장한다.
// 빈 배열을 돌려줘야 이 경로가 동적이 아닌 ISR 경로로 남는다.
export async function generateStaticParams() {
  return [];
}

type Props = {
  params: Promise<{ id: string }>;
};

export default async function FragrancePage({ params }: Props) {
  const { id: slug } = await params;

  // Suspense 밖에서 확인해야 응답 코드가 404가 된다 — 스트리밍이 시작된 뒤 notFound()를 부르면 200으로 나간다
  const fragrance = await getFragranceBySlugServer(slug);
  if (!fragrance) notFound();

  // 네이버 쇼핑 검색 링크용 한글 이름 — 캐시만 읽어 렌더를 막지 않는다.
  // 없으면 영문 이름으로 링크를 만들고, 응답 후에 음역해 두어 다음 재생성부터 한글로 검색된다.
  // 수집된 향수의 출처가 출시 기사면 화면에서 "공식 사이트"라고 적지 않는다. 확인하지 못하면 공식 사이트로 본다
  const [koreanName, fromLaunchArticle] = await Promise.all([
    getCachedKoreanName(fragrance.brand, fragrance.name),
    fragrance.source === 'AI_AGENT' && fragrance.officialUrl
      ? isLaunchArticleUrl(fragrance.officialUrl).catch(() => false)
      : Promise.resolve(false),
  ]);
  if (!koreanName) {
    after(() => ensureKoreanName(fragrance.brand, fragrance.name));
  }

  return (
    <FragranceDetail
      slug={slug}
      fragrance={fragrance}
      koreanName={koreanName}
      fromLaunchArticle={fromLaunchArticle}
    />
  );
}
