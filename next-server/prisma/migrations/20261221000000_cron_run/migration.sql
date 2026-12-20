-- 크론 실행 결과 — 새 테이블만 만들고 기존 데이터는 바꾸지 않는다
CREATE TABLE "CronRun" (
    "id" TEXT NOT NULL,
    "job" TEXT NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "summary" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CronRun_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CronRun_createdAt_idx" ON "CronRun"("createdAt" DESC);

-- Supabase 공개 API(anon 키)로 읽고 쓰지 못하게 한다. Prisma는 postgres 역할이라 영향 없다
ALTER TABLE "CronRun" ENABLE ROW LEVEL SECURITY;
