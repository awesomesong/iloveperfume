import { expect, it, vi } from "vitest";

vi.mock("@/prisma/db", () => ({ default: {} }));

import { pickSpread } from "./discoverBrands";

it.each([[9, 8], [10, 8], [911, 8], [20, 3]])("날마다 한 칸씩 밀면 %i개를 모두 본다(한 번에 %i개)", (total, count) => {
  const urls = Array.from({ length: total }, (_, i) => String(i));
  const seen = new Set(Array.from({ length: total }, (_, day) => pickSpread(urls, count, day)).flat());

  expect(seen.size).toBe(total);
});
