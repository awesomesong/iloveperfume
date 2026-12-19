"use client";

import Image, { ImageProps } from "next/image";
import { useState } from "react";
import clsx from "clsx";
import { resolveImageSrc } from "@/src/app/lib/imageSrc";

const FALLBACK_SRC = "/image/error_404.png";

type Props = Omit<ImageProps, "src" | "unoptimized"> & {
  src: string;
  /** 사진 서버에 요청할 폭(px). 화면에 보이는 폭의 2~3배. 안 주면 원본 크기 */
  cdnWidth?: number;
};

/** 바깥에서 온 사진은 모두 이걸로 그린다. 줄인 사진 → 원본 → 대체 그림 순서로 시도한다 */
const FallbackNextImage = ({ src, alt, cdnWidth, className, ...props }: Props) => {
  // 실패 기록은 주소와 함께 둔다 — 사진이 바뀌면 처음부터 다시 시도한다
  const [failure, setFailure] = useState({ src, count: 0 });
  const failCount = failure.src === src ? failure.count : 0;

  const resized = resolveImageSrc(src, cdnWidth);
  const original = resolveImageSrc(src);
  const candidates = resized === original ? [resized, FALLBACK_SRC] : [resized, original, FALLBACK_SRC];
  const current = candidates[Math.min(failCount, candidates.length - 1)];

  return (
    <Image
      {...props}
      src={current}
      alt={alt}
      // 대체 그림은 64px짜리라 늘리면 흐려진다
      className={clsx(className, current === FALLBACK_SRC && "!object-scale-down")}
      onError={() => setFailure({ src, count: failCount + 1 })}
    />
  );
};

export default FallbackNextImage;
