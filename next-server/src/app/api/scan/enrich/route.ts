import { NextRequest, NextResponse } from "next/server";
import prisma from "@/prisma/db";
import { enrichFragranceInfo } from "@/src/app/lib/scan/enrichInfo";
import { checkRateLimit, getClientKey } from "@/src/app/lib/scan/rateLimit";

export const runtime = "nodejs";

/**
 * 스캔 결과의 빈 설명·노트를 한 번만 채운다.
 * - DB 값 null = 아직 안 찾아봄, "" = 찾아봤지만 모름(다시 묻지 않음)
 * - 이미 있는 값(갤러리 설명 등)은 덮어쓰지 않고, null인 칸만 저장한다
 * - OpenAI 호출이 실패하면 저장하지 않아 다음에 열 때 다시 시도한다
 */
export async function POST(req: NextRequest) {
  const clientKey = `enrich:${getClientKey(req)}`;
  const rate = checkRateLimit(clientKey);
  if (!rate.allowed) {
    return NextResponse.json(
      { message: `요청이 너무 잦아요. ${Math.ceil(rate.resetInMs / 1000)}초 후에 다시 시도해 주세요.` },
      { status: 429 },
    );
  }

  try {
    const body = await req.json().catch(() => null);
    const scanId = typeof body?.scanId === "string" ? body.scanId.trim() : "";
    if (!scanId) {
      return NextResponse.json({ message: "scanId가 필요합니다." }, { status: 400 });
    }

    const scan = await prisma.scanResult.findUnique({
      where: { id: scanId },
      select: { id: true, brand: true, name: true, description: true, notes: true },
    });
    if (!scan) {
      return NextResponse.json({ message: "스캔 결과를 찾을 수 없어요." }, { status: 404 });
    }

    if (scan.description !== null && scan.notes !== null) {
      return NextResponse.json({ description: scan.description, notes: scan.notes });
    }

    const enriched = await enrichFragranceInfo(scan.brand, scan.name, { forScan: true });
    if (!enriched.answered) {
      return NextResponse.json({ description: scan.description ?? "", notes: scan.notes ?? "" });
    }

    const filled = {
      ...(scan.description === null && { description: enriched.description }),
      ...(scan.notes === null && { notes: enriched.notes }),
    };
    await prisma.scanResult.update({ where: { id: scan.id }, data: filled });

    return NextResponse.json({
      description: scan.description ?? enriched.description,
      notes: scan.notes ?? enriched.notes,
    });
  } catch (err) {
    console.error("[Scan enrich] error:", err);
    return NextResponse.json({ message: "분석 중 오류가 발생했어요." }, { status: 500 });
  }
}
