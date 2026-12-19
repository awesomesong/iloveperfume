/** http로 저장된 주소가 있지만 https로도 주는 호스트 (카카오 프로필, Cloudinary) */
const HTTPS_READY = /^http:\/\/(?=[^/]*\.kakaocdn\.net\/|res\.cloudinary\.com\/)/i;

/**
 * 사진 서버에서 바로 받을 주소를 만든다. Vercel 사진 변환은 전체로 꺼져 있어(next.config.js images.unoptimized)
 * 줄이는 일은 사진 서버가 한다.
 * - Cloudinary: 가벼운 형식(f_auto,q_auto)으로 받는다
 * - Shopify: 브라우저에 맞는 형식은 알아서 주고, 폭만 정하면 된다
 * - 그 밖의 호스트: 줄이는 방법을 몰라 원본 주소 그대로 쓴다
 *
 * width는 화면에 보이는 폭의 2~3배로 준다(고해상도 화면에서 흐려지지 않게). 안 주면 원본 크기다.
 */
export function resolveImageSrc(src: string, width?: number): string {
  const url = src.replace(HTTPS_READY, "https://");
  if (url.startsWith("https://res.cloudinary.com/")) {
    if (/\/upload\/[a-z]+_/.test(url)) return url;
    const transform = width ? `f_auto,q_auto,c_limit,w_${width}` : "f_auto,q_auto";
    return url.replace("/upload/", `/upload/${transform}/`);
  }
  if (width && url.startsWith("https://cdn.shopify.com/")) {
    const shopify = new URL(url);
    shopify.searchParams.set("width", String(width));
    return shopify.toString();
  }
  return url;
}
