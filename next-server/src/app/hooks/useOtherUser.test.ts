import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { id: "me", name: "나" } }, status: "authenticated" }) }));
vi.mock("../context/socketContext", () => ({ useSocket: () => null }));

import useOtherUser from "./useOtherUser";

type Users = { id: string; name: string }[];
const me = { id: "me", name: "나" };
const other = { id: "other", name: "상대" };

/** 채팅 응답처럼 이메일이 없는 참여자를 넣고, 화면에 나올 상대 이름을 본다 */
const shownName = (users: Users, currentUser?: Users[number]) => {
  const Name = () => useOtherUser({ users }, currentUser).otherUser.name;
  return renderToString(createElement(QueryClientProvider, { client: new QueryClient() }, createElement(Name)));
};

describe("대화 상대 찾기", () => {
  it("참여자 순서와 상관없이 내가 아닌 사람이 나온다", () => {
    expect(shownName([me, other], me)).toBe("상대");
    expect(shownName([other, me], me)).toBe("상대");
  });

  it("currentUser를 넘기지 않으면 로그인한 사람을 나로 본다", () => {
    expect(shownName([me, other])).toBe("상대");
  });

  it("이름이 같아도 id로 구분한다", () => {
    expect(shownName([{ id: "me", name: "민지" }, { id: "other", name: "민지 " }], { id: "me", name: "민지" })).toBe("민지 ");
  });

  it("나만 남은 방에는 상대가 없다고 나온다", () => {
    expect(shownName([me], me)).toBe("(대화상대 없음)");
  });
});
