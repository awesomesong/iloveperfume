import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ fragrance: { create: vi.fn(), findMany: vi.fn() } }));
vi.mock("@/prisma/db", () => ({ default: db }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { saveAsFragrances } from "./saveAsFragrances";
import type { DescribedArrival } from "./types";

const item = { name: "Rose", description: "", notes: "", candidate: { brand: "Brand", images: [], officialUrl: "https://b.com/rose", firstSeenAt: new Date(0) } } as unknown as DescribedArrival;
const conflict = (target: string[] | string) => Object.assign(new Error("unique"), { code: "P2002", meta: { target } });

beforeEach(() => {
  db.fragrance.create.mockReset().mockResolvedValue({});
  db.fragrance.findMany.mockReset().mockResolvedValueOnce([]).mockResolvedValue([{ slug: "brand" }]);
});

it.each([[["slug"]], ["Fragrance_slug_key"]])("주소 이름(slug)이 그사이 겹치면(%s) 새 이름으로 다시 저장한다", async (target) => {
  db.fragrance.create.mockRejectedValueOnce(conflict(target));

  expect(await saveAsFragrances([item])).toEqual({ saved: 1, skippedDuplicate: 0 });
  expect(db.fragrance.create.mock.calls.map(([arg]) => arg.data.slug)).toEqual(["brand", "brand-2"]);
});

it("공식 주소가 같으면 이미 등록된 향수로 보고 건너뛴다", async () => {
  db.fragrance.create.mockRejectedValue(conflict(["officialUrl"]));

  expect(await saveAsFragrances([item])).toEqual({ saved: 0, skippedDuplicate: 1 });
  expect(db.fragrance.create).toHaveBeenCalledTimes(1);
});
