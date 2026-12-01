import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * 멤버 목록 API가 다른 회원의 이메일을 내보내지 않는지 본다(PR #50에서 고친 개인정보 노출).
 * DB는 가짜로 바꾸되, 실제 Prisma처럼 select에 적은 칸만 돌려준다.
 * 그래서 누가 select를 지우거나 email을 넣으면 응답에 이메일이 실려 테스트가 실패한다.
 */
const rows = [
  { id: "me", name: "나", email: "me@example.com", image: null, role: "user", hashedPassword: "x" },
  { id: "u2", name: "가람", email: "garam@example.com", image: "/a.png", role: "user", hashedPassword: "x" },
  { id: "u3", name: "나래", email: "narae@example.com", image: null, role: "admin", hashedPassword: "x" },
];

type Row = (typeof rows)[number];
type Select = Partial<Record<keyof Row, boolean>>;

/** select가 있으면 그 칸만, 없으면 행 전체 — Prisma와 같은 동작 */
const pick = (row: Row, select?: Select) =>
  select ? Object.fromEntries(Object.entries(row).filter(([key]) => select[key as keyof Row])) : { ...row };

const db = vi.hoisted(() => ({ user: { findUnique: vi.fn(), findMany: vi.fn() } }));
vi.mock("@/prisma/db", () => ({ default: db }));

const session = vi.hoisted(() => ({ getCurrentUser: vi.fn() }));
vi.mock("@/src/app/lib/session", () => session);

import { GET } from "./route";

const get = (query = "") => GET(new NextRequest(`http://localhost/api/chatMember${query}`));

beforeEach(() => {
  session.getCurrentUser.mockResolvedValue({ id: "me", email: "me@example.com", name: "나" });
  db.user.findMany.mockImplementation(async ({ where, select }: { where?: { NOT?: { id?: string } }; select?: Select }) =>
    rows.filter((row) => row.id !== where?.NOT?.id).map((row) => pick(row, select)),
  );
  db.user.findUnique.mockImplementation(async ({ where, select }: { where: { id: string }; select?: Select }) => {
    const row = rows.find((r) => r.id === where.id);
    return row ? pick(row, select) : null;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  db.user.findMany.mockReset();
  db.user.findUnique.mockReset();
});

describe("GET /api/chatMember", () => {
  it("전체 회원 목록에 이메일을 싣지 않는다", async () => {
    const res = await get();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.users.map((u: { name: string }) => u.name)).toEqual(["가람", "나래"]);
    expect(JSON.stringify(body)).not.toContain("@example.com");
  });

  it("한 사람만 조회해도 이메일을 싣지 않는다", async () => {
    const res = await get("?userId=u2");
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.user).toMatchObject({ id: "u2", name: "가람" });
    expect(JSON.stringify(body)).not.toContain("@example.com");
  });

  it("로그인하지 않으면 401을 주고 DB를 읽지 않는다", async () => {
    session.getCurrentUser.mockResolvedValue(null);

    const res = await get();

    expect(res.status).toBe(401);
    expect(db.user.findMany).not.toHaveBeenCalled();
  });
});
