/** @type {import('next').NextConfig} */
// https://nextjs.org/docs/app/api-reference/config/next-config-js

// NextAuth requires NEXTAUTH_URL at build time. Provide a fallback so static
// prerendering doesn't fail when the env var isn't injected by the CI runner.
process.env.NEXTAUTH_URL = process.env.NEXTAUTH_URL || 'https://www.iloveperfume.co.kr';

// Content-Security-Policy — 지금은 Report-Only(막지 않고 위반만 /api/csp-report로 보고)
// 정적 헤더라 nonce를 못 쓴다. Next.js의 인라인 RSC 스크립트와 next-themes 스크립트 때문에 script-src에 'unsafe-inline'이 필요하다
function buildCsp() {
    const socket = new URL(process.env.NEXT_PUBLIC_SOCKET_URL || 'https://socket-server-muddy-shadow-6983.fly.dev');
    const socketWs = `${socket.protocol === 'https:' ? 'wss:' : 'ws:'}//${socket.host}`;
    const dev = process.env.NODE_ENV !== 'production';
    return [
        "default-src 'self'",
        // 개발 서버는 eval로 모듈을 불러온다. Cloudinary 업로드 위젯(프로필 사진)은 스크립트를 직접 받는다
        `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''} https://upload-widget.cloudinary.com`,
        // 인라인 style 속성(HeroUI, framer-motion), Pretendard 글꼴 CSS
        "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
        "font-src 'self' data: https://cdn.jsdelivr.net",
        // 수집된 향수·뉴스 이미지는 원본 사이트 주소를 그대로 쓴다(호스트를 미리 알 수 없고, 뉴스 사이트는 http도 있음).
        // blob:은 스캔 사진 미리보기
        "img-src 'self' data: blob: https: http:",
        "media-src 'self' blob:",
        // 채팅 소켓 서버(polling + WebSocket), 채팅·소식 이미지 업로드(Cloudinary)
        `connect-src 'self' ${socket.origin} ${socketWs} https://api.cloudinary.com`,
        'frame-src https://upload-widget.cloudinary.com',
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'self'",
        'report-uri /api/csp-report',
    ].join('; ');
}

const nextConfig = {
    onDemandEntries: {
        // Keep pages in memory longer during dev to reduce route-change recompiles.
        maxInactiveAge: 1000 * 60 * 25,
        pagesBufferLength: 8,
    },
    async redirects() {
        return [
            {
                source: '/:path*',
                has: [{ type: 'host', value: 'iloveperfume.co.kr' }],
                destination: 'https://www.iloveperfume.co.kr/:path*',
                permanent: true,
            },
            // 향수 뉴스 경로 변경(/notice → /news) — 기존 링크·검색 결과 유지용
            { source: '/notice', destination: '/news', permanent: true },
            { source: '/notice/:id', destination: '/news/:id', permanent: true },
            // 향수 컬렉션 경로 변경(/fragrance → /perfume) — 기존 링크·검색 결과 유지용
            { source: '/fragrance', destination: '/perfume', permanent: true },
            { source: '/fragrance/:path*', destination: '/perfume/:path*', permanent: true },
        ];
    },
    async headers() {
        return [
            {
                source: '/:path*',
                headers: [{ key: 'Content-Security-Policy-Report-Only', value: buildCsp() }],
            },
            {
                source: '/api/ai/:path*',
                headers: [
                    {
                        key: 'Access-Control-Allow-Origin',
                        value: '*',
                    },
                    {
                        key: 'Access-Control-Allow-Methods',
                        value: 'GET, POST, OPTIONS',
                    },
                    {
                        key: 'Access-Control-Allow-Headers',
                        value: 'Content-Type, Authorization',
                    },
                    {
                        key: 'Cross-Origin-Embedder-Policy',
                        value: 'unsafe-none',
                    },
                    {
                        key: 'Cross-Origin-Opener-Policy',
                        value: 'same-origin',
                    },
                    {
                        key: 'Cross-Origin-Resource-Policy',
                        value: 'cross-origin',
                    },
                ],
            },
        ];
    },
    images: {
        formats: ['image/avif', 'image/webp'],
        minimumCacheTTL: 60 * 60 * 24 * 30,
        // next/image가 최적화해 주는 이미지 호스트 — 목록은 image-hosts.json (src/app/lib/imageSrc.ts와 함께 쓴다).
        // 목록에 없는 호스트(수집된 향수의 브랜드 공식 사이트 이미지 등)는 최적화 없이 원본 주소로 그린다.
        remotePatterns: require('./image-hosts.json'),
    },
    logging: {
      fetches: {
        fullUrl: process.env.NODE_ENV === 'production',
      },
    },
    reactStrictMode: true,
    generateEtags: false,
    experimental: {
        optimizePackageImports: [
            '@heroui/react',
            'framer-motion',
            'react-icons',
            'react-select',
            '@tanstack/react-query',
        ],
        // 정적 생성 워커를 1개로 제한 — 워커마다 별도 PrismaClient(=별도 커넥션 풀)가
        // 생성되어 DB 동시 연결 허용치를 넘기는 문제(P2024)를 막기 위함
        cpus: 1,
    },
};

module.exports = nextConfig;
