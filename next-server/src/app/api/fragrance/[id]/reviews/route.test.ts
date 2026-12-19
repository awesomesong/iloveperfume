import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { USER_TEXT } from "@/src/app/lib/userText";

const { max: REVIEW_MAX_LENGTH, tooLongMessage: REVIEW_TOO_LONG_MESSAGE } = USER_TEXT.review;

/**
 * 리뷰 글 길이 제한(2,000자)을 서버가 지키는지 본다.
 * 입력창의 maxLength는 화면을 거치지 않고 API를 직접 부르면 소용없으므로, 실제 방어는 여기다.
 */
const db = vi.hoisted(() => ({ fragranceReview: { create: vi.fn(), update: vi.fn() } }));
vi.mock("@/prisma/db", () => ({ default: db }));

const user = { id: "me", email: "me@example.com" };
vi.mock("@/src/app/lib/apiAuth", () => ({
  requireUser: vi.fn(async () => ({ ok: true, user })),
  requireOwner: vi.fn(async () => ({ ok: true, user, record: { authorEmail: user.email } })),
}));
vi.mock("@/src/app/lib/socketServer/emitSocketEvents", () => ({ queueSocketEvents: vi.fn() }));

import { POST } from "./route";
import { PUT } from "../../reviews/[reviewId]/route";

const body = (text: unknown) => JSON.stringify({ text });
const create = (text: unknown) =>
  POST(new NextRequest("http://localhost/api/fragrance/prada/reviews", { method: "POST", body: body(text) }), {
    params: Promise.resolve({ id: "prada" }),
  });
const update = (text: unknown) =>
  PUT(new NextRequest("http://localhost/api/fragrance/reviews/r1", { method: "PUT", body: body(text) }), {
    params: Promise.resolve({ reviewId: "r1" }),
  });

beforeEach(() => {
  db.fragranceReview.create.mockReset().mockImplementation(async ({ data }) => ({ id: "r1", ...data }));
  db.fragranceReview.update.mockReset().mockImplementation(async ({ data }) => ({ id: "r1", fragranceSlug: "prada", ...data }));
});

describe("리뷰 글 길이 제한", () => {
  it("2,000자까지는 등록한다", async () => {
    const res = await create("가".repeat(REVIEW_MAX_LENGTH));

    expect(res.status).toBe(200);
    expect(db.fragranceReview.create).toHaveBeenCalledOnce();
  });

  it("2,001자는 400으로 거절하고 DB에 쓰지 않는다", async () => {
    const res = await create("가".repeat(REVIEW_MAX_LENGTH + 1));

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ message: REVIEW_TOO_LONG_MESSAGE });
    expect(db.fragranceReview.create).not.toHaveBeenCalled();
  });

  it("빈 글·글자가 아닌 값은 거절한다", async () => {
    for (const text of ["", "   ", undefined, 123]) {
      const res = await create(text);
      expect(res.status).toBe(400);
    }
    expect(db.fragranceReview.create).not.toHaveBeenCalled();
  });

  it("수정도 2,001자는 거절하고 DB를 바꾸지 않는다", async () => {
    const res = await update("가".repeat(REVIEW_MAX_LENGTH + 1));

    expect(res.status).toBe(400);
    expect(db.fragranceReview.update).not.toHaveBeenCalled();
  });

  it("수정은 2,000자까지 저장한다", async () => {
    const res = await update("가".repeat(REVIEW_MAX_LENGTH));

    expect(res.status).toBe(200);
    expect(db.fragranceReview.update).toHaveBeenCalledOnce();
  });
});
