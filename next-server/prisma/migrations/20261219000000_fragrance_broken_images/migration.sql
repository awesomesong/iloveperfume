-- 열리지 않아 화면에서 뺀 사진 주소 — 다시 열리면 크론이 images로 되돌린다
ALTER TABLE "Fragrance" ADD COLUMN "brokenImages" TEXT[] DEFAULT ARRAY[]::TEXT[];
