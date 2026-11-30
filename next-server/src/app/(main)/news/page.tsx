import Notices from '@/src/app/components/Notices';
import PageIntro from '@/src/app/components/PageIntro';

// 목록형 뉴스 페이지 — 스타일 기준은 같은 폴더의 README.md
const NewsPage = () => {
    return (
        <div className="news-page">
            <PageIntro
                title="향수 소식"
                description="국내 향수 신제품과 브랜드 소식을 모아 요약해 전합니다."
            />
            <Notices />
        </div>
    );
}

export default NewsPage;
