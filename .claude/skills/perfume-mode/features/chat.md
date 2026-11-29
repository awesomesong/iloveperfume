# 채팅

회원끼리 1:1·단체 채팅을 하고, 향수 AI 어시스턴트와도 대화한다. 실시간 수신, 안 읽음 수, 접속 상태는 별도 소켓 서버(`socket-server/`)가 맡는다.

## 들어가는 길

- 전부 로그인이 필요하다.
- `/conversations`(대화방), `/conversations/{id}`, `/chatMember`(멤버).
- 새 대화 주소:
  - 1:1: `/conversations/new?userId=…`
  - 단체: `/conversations/new?isGroup=true&members=a,b&name=…`
  - AI: `/conversations/new?aiAgentType=assistant`
- 화면 오른쪽 아래의 채팅 버튼(title "채팅")이나 사이드바의 "채팅 멤버", "채팅"으로 들어간다.

## 누르는 것

1. 1:1: `/chatMember`에서 상대를 누르면 기존 방이나 새 대화가 열린다.
2. 단체: 대화방 메뉴(aria-label "Conversation Actions")에서 "단체 채팅"을 누른다. 창 "대화 상대 선택"에서 이름("채팅 이름을 입력해 주세요.")과 멤버를 정한다.
3. AI: "향수 AI 어시스턴트와 채팅"이나 메뉴의 "AI 채팅"을 누른다.
4. 메시지 입력란:
   - 일반 채팅은 "메시지를 작성해주세요.", AI는 "향수 AI 어시스턴트에게 궁금한 점을 물어보세요."
   - Enter로 보낸다. 전송 버튼은 글자와 aria-label이 없는 종이비행기 아이콘이라 Enter가 안정적이다.

## 확인할 결과

- 첫 메시지를 보내면 주소가 `/conversations/{새 id}`로 바뀐다.
- 헤더에 상대 이름이나 "향수 AI 어시스턴트"가 보이고, 단체는 "N 명"이 보인다.
- 빈 화면에는 "대화방이나 멤버를 선택하면 채팅이 시작됩니다.", 멤버가 없으면 "현재 등록된 채팅 멤버가 없습니다."
- 방을 지우면 `/conversations`로 돌아오고 "대화방이 삭제되었습니다." 토스트가 뜬다.

## 주의할 점

- AI 채팅은 메시지마다 OpenAI 비용이 든다. 보내기 전에 횟수를 밝히고 확인받는다.
- 소켓 서버:
  - 실시간 확인에는 소켓 서버가 필요하다. `socket-server/`에서 `npm start`로 띄운다.
  - 기본 포트가 3001이라 개발 서버와 부딪친다. `PORT`를 다르게(예: 3002) 주고, next-server의 `NEXT_PUBLIC_SOCKET_URL`과 `SOCKET_SERVER_URL`을 그 주소로 맞춘다.
  - `WEBHOOK_SECRET`, `SOCKET_AUTH_SECRET`은 두 서버에서 같아야 한다.
  - `NEXT_PUBLIC_SOCKET_URL`이 비어 있으면 운영 소켓 서버에 붙는다.
- 상대가 받는 모습을 보려면 계정 두 개와 브라우저 창 두 개(서로 다른 로그인)가 필요하다.
- 대화방, 메시지, 읽음 상태가 DB에 쓰이고, 이미지는 Cloudinary에 올라간다.
- API: `/api/conversations`, `/api/messages`, `/api/chatMember`, `/api/ai/stream`(OpenAI 스트리밍), `/api/socket/token`.
