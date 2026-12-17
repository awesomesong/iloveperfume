import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { USER_TEXT } from "@/src/app/lib/userText";

/**
 * 댓글 글 길이 제한(500자)을 서버가 지키는지 본다.
 * 입력창의 maxLength는 화면을 거치지 않고 API를 직접 부르면 소용없으므로, 실제 방어는 여기다.
 */
const { max, tooLongMessage } = USER_TEXT.comment;

const db = vi.hoisted(() => ({ comment: { create: vi.fn(), update: vi.fn() } }));
vi.mock("@/prisma/db", () => ({ default: db }));

const user = { id: "me", email: "me@example.com" };
vi.mock("@/src/app/lib/apiAuth", () => ({
  requireUser: vi.fn(async () => ({ ok: true, user })),
  requireOwner: vi.fn(async () => ({ ok: true, user, record: { authorEmail: user.email } })),
}));
vi.mock("@/src/app/lib/socketServer/emitSocketEvents", () => ({ queueSocketEvents: vi.fn() }));

import { POST } from "./route";
import { PUT } from "./[commentId]/route";

const body = (text: unknown) => JSON.stringify({ text });
const create = (text: unknown) =>
  POST(new NextRequest("http://localhost/api/notice/comments/n1", { method: "POST", body: body(text) }), {
    params: Promise.resolve({ noticeId: "n1" }),
  });
const update = (text: unknown) =>
  PUT(new Request("http://localhost/api/notice/comments/n1/c1", { method: "PUT", body: body(text) }), {
    params: Promise.resolve({ commentId: "c1" }),
  });

beforeEach(() => {
  db.comment.create.mockReset().mockImplementation(async ({ data }) => ({ id: "c1", ...data }));
  db.comment.update.mockReset().mockImplementation(async ({ data }) => ({ id: "c1", noticeId: "n1", ...data }));
});

describe("댓글 글 길이 제한", () => {
  it("500자까지는 등록한다", async () => {
    const res = await create("가".repeat(max));

    expect(res.status).toBe(200);
    expect(db.comment.create).toHaveBeenCalledOnce();
  });

  it("501자는 400으로 거절하고 DB에 쓰지 않는다", async () => {
    const res = await create("가".repeat(max + 1));

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ message: tooLongMessage });
    expect(db.comment.create).not.toHaveBeenCalled();
  });

  it("빈 글·글자가 아닌 값은 거절한다", async () => {
    for (const text of ["", "   ", undefined, 123]) {
      const res = await create(text);
      expect(res.status).toBe(400);
    }
    expect(db.comment.create).not.toHaveBeenCalled();
  });

  it("수정도 501자는 거절하고 DB를 바꾸지 않는다", async () => {
    const res = await update("가".repeat(max + 1));

    expect(res.status).toBe(400);
    expect(db.comment.update).not.toHaveBeenCalled();
  });

  it("수정은 500자까지 저장한다", async () => {
    const res = await update("가".repeat(max));

    expect(res.status).toBe(200);
    expect(db.comment.update).toHaveBeenCalledOnce();
  });
});
