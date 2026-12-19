import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * 로그인하지 않은 사람도 받는 응답에 회원 이메일이 나가지 않는지 본다.
 * 가짜 DB는 Prisma처럼 select에 고른 칸만, include면 모든 칸에 관계를 더해 돌려준다 — 조회 조건이 틀리면 이메일이 그대로 샌다.
 */
const EMAIL = "member@example.com";
const author = {
  id: "u1", name: "회원", email: EMAIL, image: "a.png", profileImage: "b.png", role: "user", hashedPassword: "hash",
};
const times = { createdAt: new Date(0), updatedAt: new Date(0) };
const rows = {
  fragrance: {
    id: "f1", slug: "prada-1", brand: "Prada", name: "Candy", images: ["a.jpg"], brokenImages: [], description: "설명", notes: null,
    source: "USER", officialUrl: null, authorEmail: EMAIL, ...times,
  },
  fragranceReview: { id: "r1", fragranceSlug: "prada-1", text: "좋아요", authorEmail: EMAIL, ...times },
  comment: { id: "c1", noticeId: "n1", text: "좋아요", authorEmail: EMAIL, ...times },
};

const { db, queueSocketEvents } = vi.hoisted(() => ({
  db: {} as Record<string, unknown>,
  queueSocketEvents: vi.fn(),
}));
vi.mock("@/prisma/db", () => ({ default: db }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/src/app/lib/session", () => ({ getCurrentUser: vi.fn(async () => author) }));
vi.mock("@/src/app/lib/fragranceSlug", () => ({ generateBrandIndexSlug: vi.fn(async () => "prada-1") }));
vi.mock("@/src/app/lib/socketServer/emitSocketEvents", () => ({ queueSocketEvents }));

type Row = Record<string, unknown>;
type Pick = Record<string, true | { select: Record<string, true> }>;
type Query = { select?: Pick; include?: Pick };

const project = (row: Row, { select, include }: Query = {}): Row => {
  const full: Row = { ...row, author };
  const related = Object.entries(select ?? include ?? {}).map(([key, value]) => [
    key,
    value === true ? full[key] : project(full[key] as Row, value),
  ]);
  return { ...(select ? {} : row), ...Object.fromEntries(related) };
};

beforeEach(() => {
  queueSocketEvents.mockReset();
  for (const [model, row] of Object.entries(rows)) {
    const one = async (query?: Query) => project(row, query);
    db[model] = {
      findMany: async (query?: Query) => [project(row, query)],
      count: async () => 1,
      deleteMany: async () => ({ count: 1 }),
      findFirst: one, findUnique: one, create: one, update: one, delete: one,
    };
  }
  db.$transaction = (queries: Promise<unknown>[]) => Promise.all(queries);
});

import * as fragrances from "@/src/app/api/fragrance/route";
import * as fragrance from "@/src/app/api/fragrance/[id]/route";
import * as reviews from "@/src/app/api/fragrance/[id]/reviews/route";
import * as review from "@/src/app/api/fragrance/reviews/[reviewId]/route";
import * as comments from "@/src/app/api/notice/comments/[noticeId]/route";
import * as comment from "@/src/app/api/notice/comments/[noticeId]/[commentId]/route";
import { canEditAuthored } from "@/src/app/lib/author";
import { getFragranceBySlugServer } from "@/src/app/lib/getFragrancesServer";

const request = (body?: object) =>
  new NextRequest("http://localhost/api", body && { method: "POST", body: JSON.stringify(body) });
const params = <T,>(value: T) => ({ params: Promise.resolve(value) });
const text = { text: "좋아요" };
const perfume = { brand: "Prada", name: "Candy", images: ["a.jpg"], description: "설명", notes: "" };

const expectNoEmail = (value: unknown) => {
  const json = JSON.stringify(value);
  expect(json).not.toMatch(/[^\s"@]+@[^\s"@]+/);
  expect(json).not.toContain("authorEmail");
  expect(json).not.toContain("hashedPassword");
};

describe("공개 응답에는 회원 이메일이 없다", () => {
  it.each<[string, string, () => Promise<Response>]>([
    ["향수 목록", "fragrances", () => fragrances.GET(request())],
    ["향수 등록", "newFragrance", () => fragrances.POST(request(perfume))],
    ["향수 상세", "fragrance", () => fragrance.GET(request(), params({ id: "prada-1" }))],
    ["향수 수정", "updatedFragrance", () => fragrance.PATCH(request(perfume), params({ id: "prada-1" }))],
    ["향수 삭제", "deletedFragrance", () => fragrance.DELETE(request(), params({ id: "prada-1" }))],
    ["리뷰 목록", "reviews", () => reviews.GET(request(), params({ id: "prada-1" }))],
    ["리뷰 등록", "newReview", () => reviews.POST(request(text), params({ id: "prada-1" }))],
    ["리뷰 수정", "updateReview", () => review.PUT(request(text), params({ reviewId: "r1" }))],
    ["댓글 목록", "comments", () => comments.GET(request(), params({ noticeId: "n1" }))],
    ["댓글 등록", "newComment", () => comments.POST(request(text), params({ noticeId: "n1" }))],
    ["댓글 수정", "updatedComment", () => comment.PUT(request(text), params({ commentId: "c1" }))],
  ])("%s", async (_name, key, call) => {
    const res = await call();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect([json[key]].flat()[0]).toMatchObject({ id: expect.any(String) });
    expectNoEmail(json);
    // 다른 접속자에게 보내는 소켓 알림도 공개 응답이다
    expectNoEmail(queueSocketEvents.mock.calls);
  });

  it("향수 상세 화면에 넘기는 값", async () => {
    const result = await getFragranceBySlugServer("prada-1");

    expect(result?.author?.id).toBe("u1");
    expectNoEmail(result);
  });
});

describe("수정·삭제 버튼이 보이는 사람", () => {
  const written = { id: "u1" };

  it("작성자 본인과 관리자에게 보인다", () => {
    expect(canEditAuthored({ id: "u1", role: "user" }, written)).toBe(true);
    expect(canEditAuthored({ id: "u2", role: "admin" }, written)).toBe(true);
    // 수집 향수는 작성자가 없다
    expect(canEditAuthored({ id: "u2", role: "admin" }, null)).toBe(true);
  });

  it("다른 회원과 로그아웃한 사람에게는 보이지 않는다", () => {
    expect(canEditAuthored({ id: "u2", role: "user" }, written)).toBe(false);
    expect(canEditAuthored(undefined, written)).toBe(false);
  });

  it("양쪽 id가 모두 비어 있어도 같은 사람으로 보지 않는다", () => {
    expect(canEditAuthored(undefined, null)).toBe(false);
    expect(canEditAuthored({ id: "", role: "user" }, { id: "" })).toBe(false);
    expect(canEditAuthored({ id: "", role: "user" }, null)).toBe(false);
  });
});
