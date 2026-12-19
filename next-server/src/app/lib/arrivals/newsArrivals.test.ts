import { expect, it, vi } from "vitest";

vi.mock("@/prisma/db", () => ({
  default: { fragrance: { findMany: vi.fn(async () => []) }, fragranceBlockedUrl: { findMany: vi.fn(async () => []) } },
}));

import { settleNews } from "./newsArrivals";
import type { ArrivalCandidate, ValidationRejectReason } from "./types";

const article = (url: string) =>
  ({ brand: "Brand", officialUrl: url, firstSeenAt: new Date(0), article: { sourceId: "s", siblings: [] as string[] } }) as unknown as ArrivalCandidate;
const reject = (officialUrl: string, reason: ValidationRejectReason) => ({ brand: "Brand", title: "", officialUrl, reason });

it("사진이 지워진 기사는 끝낸 것으로 기록하고, 잠깐 안 열린 기사는 다음에 다시 본다", async () => {
  const { outcomes } = await settleNews([article("https://n.com/gone"), article("https://n.com/slow")], {
    accepted: [],
    rejected: [reject("https://n.com/gone", "imageNotOpen"), reject("https://n.com/slow", "imageUnchecked")],
  });

  expect(outcomes.map(({ url, saved }) => [url, saved])).toEqual([["https://n.com/gone", false]]);
});
