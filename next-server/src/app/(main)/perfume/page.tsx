import type { Metadata } from 'next';
import FragranceList from '@/src/app/components/fragrance/FragranceList';
import PageIntro from '@/src/app/components/PageIntro';

const title = '향수 컬렉션';
const description = '브랜드 공식 사이트에서 모은 신제품과 회원이 직접 등록한 향수를 한곳에서 살펴보세요.';

export const metadata: Metadata = {
    title,
    description,
    alternates: { canonical: 'https://iloveperfume.co.kr/perfume' },
    openGraph: {
        // 공통 형식("%s | I Love Perfume")은 탭 제목에만 붙는다
        title: `${title} | I Love Perfume`,
        description,
        url: 'https://iloveperfume.co.kr/perfume',
        type: 'website',
        images: [{ url: '/image/metadata/main_web.png', width: 1200, height: 630 }],
    },
    keywords: ['I Love Perfume', '향수', '향수 신제품', '니치 향수', '향수 컬렉션'],
};

// 목록형 향수 페이지 — 스타일 기준은 같은 폴더의 README.md
const FragranceListPage = () => {
    return (
        <div className="fragrance-list-page">
            <PageIntro title="향수 컬렉션" description={description} />
            <FragranceList />
        </div>
    );
};

export default FragranceListPage;
