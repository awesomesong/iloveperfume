'use client';

import Link from 'next/link';
import Image from 'next/image';
import { resolveImageSrc } from '@/src/app/lib/imageSrc';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { HiOutlineArrowRight, HiOutlineCamera, HiOutlinePlus } from 'react-icons/hi2';
import Button from '@/src/app/components/Button';
import ShopLinkCard from './ShopLinkCard';
import SimilarGallery from './SimilarGallery';
import ScanSaveNotice, { type ScanOwnership } from './ScanSaveNotice';
import { useScanPrefillStore } from '@/src/app/store/scanPrefillStore';

interface MatchedFragrance {
  slug: string;
  brand: string;
  name: string;
  images: string[];
}

export interface ScanResultData {
  scanId: string;
  brand: string;
  name: string;
  notes?: string;
  description?: string;
  imageUrl: string;
  imageWidth?: number | null;
  imageHeight?: number | null;
  matchedFragrance?: MatchedFragrance | null;
  /** 네이버 쇼핑 검색어용 한글 이름 (없으면 영문 이름 사용) */
  koreanName?: string | null;
}

interface Props {
  data: ScanResultData;
  /** 이 스캔이 누구 기록인지 — 저장 안내 줄에 쓴다 */
  ownership: ScanOwnership;
  isLoggedIn: boolean;
}

export default function ScanResult({ data, ownership, isLoggedIn }: Props) {
  const { brand, name, imageUrl, imageWidth, imageHeight, matchedFragrance } = data;
  const [imgLoaded, setImgLoaded] = useState(false);
  const router = useRouter();
  const setPrefill = useScanPrefillStore((s) => s.set);

  const [description, setDescription] = useState(data.description ?? '');
  const [notes, setNotes] = useState(data.notes ?? '');
  // undefined = 아직 안 찾아봄(DB null). '' = 찾아봤지만 모름이라 다시 부르지 않는다
  const needsEnrich = data.description === undefined || data.notes === undefined;
  // 처음부터 로딩 상태로 시작해 마운트 직후 빈 화면 깜빡임 방지
  const [isEnriching, setIsEnriching] = useState(needsEnrich);

  useEffect(() => {
    if (!needsEnrich) return;
    fetch('/api/scan/enrich', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scanId: data.scanId }),
    })
      .then((r) => r.json())
      .then((d: { description?: string; notes?: string }) => {
        // 이미 보이는 값(갤러리 설명 등)은 바꾸지 않고 빈 칸만 채운다
        setDescription((prev) => prev || d.description || '');
        setNotes((prev) => prev || d.notes || '');
      })
      .catch(() => {})
      .finally(() => setIsEnriching(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  return (
    /*
      FragranceDetail 톤으로 통일 — 카드(border + bg + padding) wrapping 제거.
      그라데이션 헤딩 + border-t 섹션 구분 + 톤 다운된 본문으로 정보 위계 표현.
    */
    <div className="w-full flex flex-col gap-10 lg:flex-row lg:items-start lg:gap-12">
      {/* 좌: 이미지 + 액션 버튼 — sticky로 스크롤 중에도 항상 보임 */}
      <div className="w-full max-w-md mx-auto lg:max-w-none lg:w-[400px] lg:mx-0 lg:shrink-0 lg:sticky lg:top-[calc(var(--header-height)+1.5rem)]">
        <div
          className="relative rounded-2xl overflow-hidden bg-[var(--color-accent-pale)]"
          style={imageWidth && imageHeight ? { aspectRatio: `${imageWidth}/${imageHeight}` } : { aspectRatio: '3/4' }}
        >
          {/* 로딩 중 스켈레톤 */}
          {!imgLoaded && (
            <div className="absolute inset-0 animate-pulse bg-[var(--color-accent-pale)]" />
          )}
          <Image
            {...resolveImageSrc(imageUrl, { width: 900 })}
            alt={`${brand} ${name}`}
            fill
            sizes="(max-width: 1024px) 448px, 400px"
            className={`object-contain transition-opacity duration-500 ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
            onLoad={() => setImgLoaded(true)}
          />
        </div>
        {/* 이미지 아래 액션 버튼 */}
        <div className="mt-4 flex flex-row gap-3 w-full">
          {matchedFragrance ? (
            <Link href={`/perfume/${matchedFragrance.slug}`} className="flex-[3]">
              <Button variant="ilp" fullWidth className="!px-4">
                <HiOutlineArrowRight className="size-4 shrink-0" aria-hidden />
                향수 페이지 보기
              </Button>
            </Link>
          ) : (
            <Button
              variant="ilp"
              fullWidth
              className="flex-[3] !px-4"
              disabled={isEnriching}
              onClick={() => {
                setPrefill({ brand, name, description, notes, imageUrl });
                router.push('/perfume/create');
              }}
            >
              <HiOutlinePlus className="size-4 shrink-0" aria-hidden />
              {isEnriching ? '불러오는 중...' : 'I Love Perfume에 등록'}
            </Button>
          )}
          <Link href="/scan?camera=true" className="flex-[2]">
            <Button variant="ghostLavender" fullWidth className="whitespace-nowrap !px-4">
              <HiOutlineCamera className="size-4 shrink-0" aria-hidden />
              다른 향수 스캔
            </Button>
          </Link>
        </div>
        <ScanSaveNotice scanId={data.scanId} ownership={ownership} isLoggedIn={isLoggedIn} />
      </div>

      {/* 우: 정보 영역 */}
      <div className="flex-1 flex flex-col gap-10 min-w-0 w-full">
        {/* 설명 섹션 — 로딩 / 내용 / 실패 세 상태 */}
        {isEnriching && !description ? (
          <div className="space-y-2 animate-pulse">
            <div className="h-3 bg-[var(--color-accent-pale)] rounded w-full" />
            <div className="h-3 bg-[var(--color-accent-pale)] rounded w-4/5" />
            <div className="h-3 bg-[var(--color-accent-pale)] rounded w-3/5" />
          </div>
        ) : description ? (
          <p className="text-[13px] md:text-[14px] leading-[1.8] text-[var(--color-text-secondary)] font-light tracking-wide">
            {description}
          </p>
        ) : (
          <p className="text-[13px] md:text-[14px] text-[var(--color-text-secondary)] font-light">
            향수 설명 정보를 찾지 못했어요.
          </p>
        )}

        {/* 노트 섹션 — 로딩 / 내용 / 실패 세 상태 */}
        <div className="pt-8 border-t border-[var(--color-card-border)]">
          <h3 className="text-sm font-bold tracking-[0.2em] uppercase text-[var(--color-text-secondary)] mb-4">
            향 노트
          </h3>
          {isEnriching && !notes ? (
            <div className="space-y-2 animate-pulse">
              <div className="h-3 bg-[var(--color-accent-pale)] rounded w-2/5" />
              <div className="h-3 bg-[var(--color-accent-pale)] rounded w-3/5" />
              <div className="h-3 bg-[var(--color-accent-pale)] rounded w-2/5" />
            </div>
          ) : notes ? (
            <p className="text-[13px] md:text-[14px] leading-[1.7] text-[var(--color-text-secondary)] font-light whitespace-pre-wrap">
              {notes}
            </p>
          ) : (
            <p className="text-[13px] md:text-[14px] text-[var(--color-text-secondary)] font-light">
              노트 정보를 찾지 못했어요.
            </p>
          )}
        </div>

        {matchedFragrance && (
          <div className="pt-8 border-t border-[var(--color-card-border)]">
            <h3 className="text-sm font-bold tracking-[0.2em] uppercase text-[var(--color-text-secondary)] mb-4">
              갤러리에 등록된 향수예요
            </h3>
            <Link
              href={`/perfume/${matchedFragrance.slug}`}
              className="flex items-center gap-4 group"
            >
              {matchedFragrance.images[0] && (
                <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-ivory shrink-0 border border-[var(--color-card-border)]">
                  <Image
                    src={matchedFragrance.images[0]}
                    alt={matchedFragrance.name}
                    fill
                    unoptimized={resolveImageSrc(matchedFragrance.images[0]).unoptimized}
                    sizes="80px"
                    className="object-contain p-1"
                  />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-fg-primary truncate group-hover:text-accent transition-colors">
                  {matchedFragrance.brand} · {matchedFragrance.name}
                </p>
                <p className="text-xs text-[var(--color-text-secondary)] mt-1 flex items-center gap-1">
                  상세 페이지로 이동
                  <HiOutlineArrowRight
                    className="size-3 transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </p>
              </div>
            </Link>
          </div>
        )}

        <div className="pt-8 border-t border-[var(--color-card-border)]">
          <ShopLinkCard name={name} koreanName={data.koreanName} />
        </div>

        <div className="pt-8 border-t border-[var(--color-card-border)]">
          <SimilarGallery scanId={data.scanId} />
        </div>

      </div>
    </div>
  );
}
