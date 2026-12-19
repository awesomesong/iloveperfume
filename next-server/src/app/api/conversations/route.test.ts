import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * 채팅 응답과 실시간 알림에 회원 이메일이 나가지 않는지 본다. 첫 메시지만 보내면 누구와도 방이 생기므로 참여자끼리도 보내지 않는다.
 * 가짜 DB는 Prisma처럼 select에 고른 칸만, include면 모든 칸에 관계를 더해 돌려준다 — 조회 조건이 틀리면 이메일이 그대로 샌다.
 */
const person = (id: string) => ({
  id, name: id, nickname: null, email: `${id}@example.com`, image: null, role: "user", hashedPassword: "hash",
});
const me = person("me");
const other = person("other");
const at = new Date(0);
const message = {
  id: "m1", conversationId: "c1", body: "안녕하세요", image: null, type: "text", createdAt: at,
  senderId: "other", isAIResponse: false, isError: false,
};
const conversation = {
  id: "c1", name: null, isGroup: true, isAIChat: false, aiAgentType: null, userIds: ["me", "other"],
  lastMessageId: "m1", lastMessageAt: at, createdAt: at, memberKey: "dm:me,other", _count: { messages: 1 },
};

const { db, queueSocketEvents } = vi.hoisted(() => ({
  db: {} as Record<string, unknown>,
  queueSocketEvents: vi.fn(),
}));
vi.mock("@/prisma/db", () => ({ default: db }));
vi.mock("@/src/app/lib/session", () => ({ getCurrentUser: vi.fn(async () => me) }));
vi.mock("@/src/app/lib/socketServer/emitSocketEvents", async (original) => ({
  ...(await original<typeof import("@/src/app/lib/socketServer/emitSocketEvents")>()),
  queueSocketEvents,
}));

type Row = Record<string, unknown>;
type Pick = Record<string, true | { select: Record<string, true> }>;
type Query = { select?: Pick; include?: Pick };

const project = (row: Row, relations: Row, { select, include }: Query = {}): Row => {
  const full: Row = { ...row, ...relations };
  const read = (value: unknown, query: Query): unknown =>
    Array.isArray(value) ? value.map((v) => read(v, query)) : project(value as Row, {}, query);
  const picked = Object.entries(select ?? include ?? {}).map(([key, value]) => [
    key,
    value === true ? full[key] : read(full[key], value),
  ]);
  return { ...(select ? {} : row), ...Object.fromEntries(picked) };
};

beforeEach(() => {
  queueSocketEvents.mockReset();
  const models: Record<string, [Row, Row]> = {
    user: [other, {}],
    conversation: [conversation, { users: [me, other] }],
    message: [message, { sender: other, conversation }],
    conversationRead: [{ conversationId: "c1", userId: "other", lastSeenMsgId: "m1", lastSeenAt: at }, { user: other }],
  };
  for (const [model, [row, relations]] of Object.entries(models)) {
    const one = async (query?: Query) => project(row, relations, query);
    db[model] = {
      findMany: async (query?: Query) => [await one(query)],
      findFirst: one, findUnique: one, findUniqueOrThrow: one, create: one, update: one, upsert: one,
      updateMany: async () => ({ count: 1 }), deleteMany: async () => ({ count: 1 }),
    };
  }
  db.$queryRaw = async () => [{ ...message, cnt: BigInt(1) }];
  db.$transaction = (work: Promise<unknown>[] | ((tx: unknown) => unknown)) =>
    typeof work === "function" ? work(db) : Promise.all(work);
});

import * as list from "./route";
import * as room from "./[conversationId]/route";
import * as readState from "./[conversationId]/read-state/route";
import * as firstMessage from "./first-message/route";
import * as messages from "@/src/app/api/messages/route";
import * as roomMessages from "@/src/app/api/messages/[conversationId]/route";

const request = (body?: object, query = "") =>
  new NextRequest(`http://localhost/api${query}`, body && { method: "POST", body: JSON.stringify(body) });
const params = { params: Promise.resolve({ conversationId: "c1" }) };

describe("채팅 응답과 실시간 알림에는 회원 이메일이 없다", () => {
  it.each<[string, () => Promise<Response>]>([
    ["대화방 목록", () => list.GET()],
    ["대화방", () => room.GET(request(), params)],
    ["대화방 나가기", () => room.DELETE(request(), params)],
    ["읽음 표시", () => readState.PATCH(request(undefined, "?includeSeenUsers=true"), params)],
    ["1:1 첫 메시지", () => firstMessage.POST(request({ userId: "other", message: "안녕하세요" }))],
    ["단체 첫 메시지", () => firstMessage.POST(request({ isGroup: true, members: ["other"], message: "안녕하세요" }))],
    ["메시지 보내기", () => messages.POST(request({ conversationId: "c1", message: "안녕하세요" }))],
    ["메시지 목록", () => roomMessages.GET(request(), params)],
  ])("%s", async (_name, call) => {
    const res = await call();
    const json = JSON.stringify([await res.json(), queueSocketEvents.mock.calls]);

    expect(res.status).toBe(200);
    // 상대를 알아볼 id는 그대로 있다
    expect(json).toContain('"other"');
    expect(json).not.toContain("@example.com");
    expect(json).not.toContain("hashedPassword");
  });
});
