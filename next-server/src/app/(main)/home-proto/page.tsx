import { PUBLISHED_FRAGRANCE } from "@/src/app/types/fragrance";
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { HiArrowRight, HiChevronRight, HiOutlineCamera, HiOutlineChatBubbleLeftRight } from 'react-icons/hi2';
import prisma from '@/prisma/db';
import BottleDefs from '@/src/app/components/blend/BottleDefs';
import FragranceCard from '@/src/app/components/fragrance/FragranceCard';
import HomeBlendEntry from '@/src/app/components/main/HomeBlendEntry';
import HomeNewsThumb from '@/src/app/components/main/HomeNewsThumb';
import { NEWS_CATEGORY_LABEL } from '@/src/app/lib/news/categories';
import { formatNewsTime } from '@/src/app/utils/formatNewsTime';
import { isNewArrival } from '@/src/app/types/fragrance';
import styles from '@/src/app/components/main/home.module.css';

// 홈 레이아웃 시안 — 확인 후 (home)/page.tsx로 옮기고 이 경로는 지운다
export const metadata: Metadata = { title: '홈 시안', robots: { index: false } };
export const revalidate = 300;

async function getHomeData() {
  const [arrivals, news] = await Promise.all([
    // 수집된 신제품이 먼저, 모자라면 최근 등록 향수로 채운다(신제품이 6개보다 적을 때가 많다)
    prisma.fragrance.findMany({
      where: PUBLISHED_FRAGRANCE,
      orderBy: [{ firstSeenAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
      take: 6,
      select: { id: true, slug: true, brand: true, name: true, images: true, firstSeenAt: true },
    }),
    prisma.notice.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { publishedAt: 'desc' },
      take: 3,
      select: { id: true, title: true, summary: true, category: true, sourceName: true, publishedAt: true, image: true },
    }),
  ]);
  return { arrivals, news };
}

const SectionHead = ({ id, title, href, more }: { id: string; title: string; href: string; more: string }) => (
  <div className={styles.sectionHead}>
    <h2 id={id} className={styles.sectionTitle}>{title}</h2>
    <Link href={href} className={styles.more}>
      {more}
      <HiChevronRight className="size-4" aria-hidden />
    </Link>
  </div>
);

export default async function HomeProtoPage() {
  // 시안은 운영 사이트에서 열지 않는다 — Vercel 미리보기 배포와 로컬에서만 보인다
  if (process.env.VERCEL_ENV === 'production') notFound();

  const { arrivals, news } = await getHomeData();

  return (
    <div className={styles.page}>
      <BottleDefs />

      {/* 1. 향수 만들기 입구 */}
      <HomeBlendEntry />

      {/* 2. 새로 나온 향수 */}
      <section className={styles.section} aria-labelledby="home-arrivals">
        <SectionHead id="home-arrivals" title="새로 등록된 향수" href="/perfume" more="전체 보기" />
        {arrivals.length > 0 ? (
          <ul className={`fragrance-list ${styles.arrivals}`}>
            {arrivals.map((f) => (
              <FragranceCard key={f.id} slug={f.slug} brand={f.brand} name={f.name} image={f.images[0]}>
                {isNewArrival(f) && (
                  <p className="meta-line justify-center mt-2">
                    <span>신제품</span>
                  </p>
                )}
              </FragranceCard>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>아직 등록된 향수가 없어요.</p>
        )}
      </section>

      {/* 3. 다른 방법으로 찾기 */}
      <section className={styles.section} aria-labelledby="home-ways">
        <h2 id="home-ways" className={styles.sectionTitle}>다른 방법으로 향수 찾기</h2>
        <div className={styles.ways}>
          <Link href="/scan" className={styles.way}>
            <HiOutlineCamera className={styles.wayIcon} aria-hidden />
            <span className={styles.wayBody}>
              <span className={styles.wayTitle}>사진으로 찾기</span>
              <span className={`${styles.wayDesc} block`}>향수 사진을 올리면 제품 정보와 구매처를 알려 드려요.</span>
            </span>
            <HiArrowRight className={styles.wayArrow} aria-hidden />
          </Link>
          <Link href="/conversations/new?aiAgentType=assistant" className={styles.way}>
            <HiOutlineChatBubbleLeftRight className={styles.wayIcon} aria-hidden />
            <span className={styles.wayBody}>
              <span className={styles.wayTitle}>AI에게 물어보기</span>
              <span className={`${styles.wayDesc} block`}>취향을 말하면 어울리는 향수를 추천해 드려요. 로그인이 필요해요.</span>
            </span>
            <HiArrowRight className={styles.wayArrow} aria-hidden />
          </Link>
        </div>
      </section>

      {/* 4. 향수 소식 */}
      <section className={`${styles.section} pb-16 md:pb-24`} aria-labelledby="home-news">
        <SectionHead id="home-news" title="최근 향수 소식" href="/news" more="전체 보기" />
        {news.length > 0 ? (
          <ul className={styles.news}>
            {news.map((n) => (
              <li key={n.id}>
                <Link href={`/news/${n.id}`} className={styles.newsLink}>
                  <HomeNewsThumb src={n.image[0]} />
                  <p className="meta-line">
                    <span>{NEWS_CATEGORY_LABEL[n.category]}</span>
                    <span>{n.sourceName}</span>
                  </p>
                  <h3 className={styles.newsTitle}>{n.title}</h3>
                  <p className={styles.newsSummary}>{n.summary}</p>
                  <p className={`meta-line ${styles.newsTime}`}>
                    <span>{formatNewsTime(n.publishedAt)}</span>
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>아직 올라온 소식이 없어요.</p>
        )}
      </section>
    </div>
  );
}
