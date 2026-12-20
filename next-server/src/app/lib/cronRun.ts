import prisma from "@/prisma/db";

/** 로그에 찍는 이름 — Vercel 로그에서 이 글자로 찾는다 */
const LOG_LABEL = {
  news: "[news] pipeline run",
  arrivals: "[arrivals] pipeline run",
  backfill: "[arrivals] backfill run",
  retailer: "[arrivals] retailer fill",
} as const;

export type CronJob = keyof typeof LOG_LABEL;

/** DB에 남기기를 기다리는 시간 — 크론은 60초에 강제 종료되므로 DB가 느려도 여기서 끝낸다 */
const SAVE_TIMEOUT_MS = 3_000;

/** 외부 오류 글에 섞여 올 수 있는 API 키와 접속 주소의 계정을 가린다 */
const redact = (text: string) => text.replace(/\bsk-[\w*.-]{16,}/g, "sk-***").replace(/:\/\/[^/\s"@]+@/g, "://***@");

/**
 * 크론 실행 결과를 로그와 DB(CronRun)에 남긴다 — Vercel Hobby는 로그를 1시간만 보관해 다음 날 볼 수 없다.
 * 시험 실행(dryRun)은 로그만 찍는다. DB에 남기지 못해도 크론 결과에는 영향을 주지 않는다.
 */
export async function recordCronRun(job: CronJob, summary: { dryRun?: boolean } & Record<string, unknown>, ok = true): Promise<void> {
  const text = redact(JSON.stringify(summary));
  console.log(LOG_LABEL[job], text);
  if (summary.dryRun) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      prisma.cronRun.create({ data: { job, ok, summary: JSON.parse(text) } }), // undefined를 뺀 값
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${SAVE_TIMEOUT_MS}ms 안에 응답 없음`)), SAVE_TIMEOUT_MS);
      }),
    ]);
  } catch (e) {
    console.error(`[cron] ${job} 결과를 DB에 남기지 못함:`, e);
  } finally {
    clearTimeout(timer);
  }
}

/** 오류로 끝난 실행을 남긴다 */
export const recordCronFailure = (job: CronJob, e: unknown, dryRun: boolean): Promise<void> =>
  recordCronRun(job, { error: redact(e instanceof Error ? e.message : String(e)).slice(0, 500), ...(dryRun && { dryRun }) }, false);
