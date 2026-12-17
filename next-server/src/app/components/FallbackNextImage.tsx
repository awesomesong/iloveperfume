"use client";

import Image, { ImageProps } from "next/image";
import { useEffect, useState } from "react";
import { resolveImageSrc } from "@/src/app/lib/imageSrc";

const FALLBACK_SRC = "/image/error_404.png";

const FallbackNextImage = ({
  src,
  alt,
  ...props
}: { src: string; alt: string } & ImageProps) => {
  const opt = resolveImageSrc(src);
  const [imgSrc, setImgSrc] = useState(opt.src);

  useEffect(() => {
    setImgSrc(resolveImageSrc(src).src);
  }, [src]);

  const failed = imgSrc === FALLBACK_SRC;

  return (
    <Image
      {...props}
      src={imgSrc}
      alt={alt}
      // 대체 그림은 변환 없이 그린다. 원본이 변환 한도 초과(402)로 실패했을 때 대체 그림도 같은 이유로 깨지지 않게
      unoptimized={failed || opt.unoptimized}
      onError={() => setImgSrc(FALLBACK_SRC)}
    />
  );
};

export default FallbackNextImage;
