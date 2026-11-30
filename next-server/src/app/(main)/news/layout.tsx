import type { Metadata } from "next";

export const metadata: Metadata = {
  // 뒤의 " | I Love Perfume"은 루트 layout의 title.template이 붙인다. 문자열 title이라 이 아래 상세 글에는 템플릿이 이어지지 않는다([id]/layout이 직접 붙인다)
  title: "향수 소식",
  description: "신제품 출시부터 브랜드 이야기, 트렌드까지 최신 향수 소식을 AI 요약으로 확인해 보세요.",
  openGraph: {
    title: "향수 소식 | I Love Perfume",
    description: "신제품 출시부터 브랜드 이야기, 트렌드까지 최신 향수 소식을 AI 요약으로 확인해 보세요.",
    url: "https://iloveperfume.co.kr/news",
    type: "website",
    images: [
      {
        url: '/image/metadata/notice.png',
        width: 1200,
        height: 656,
        alt: 'I Love Perfume 향수 소식',
      },
    ],
  },
  keywords: [
    "I Love Perfume",
    "향수 소식",
    "향수 뉴스",
    "향수 신제품",
    "니치 향수",
    "향수 트렌드",
  ],
};

export default async function NoticeLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {

  return (
    <>
      {children}
    </>
  )
}
