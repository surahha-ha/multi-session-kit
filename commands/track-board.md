---
name: track-board
description: 현황 칸 띄우기 — 트랙 진행 표가 주기적으로 갱신되는 herdr 칸을 띄운다. 이미 떠 있으면 그 탭으로 옮긴다. herdr 안의 어느 창에서나 부른다(Windows). 트리거 — "현황 칸 띄워 줘", "현황 칸 열어 줘", "현황판 띄워 줘". 현황을 이 대화에 글로 보고하는 일은 session-kit:pair-status 가 맡는다.
---

# /session-kit:track-board — 현황 칸 띄우기

스크립트를 1회 실행하고, 스크립트가 쓴 한 줄만 보고한다. 표를 대화에 옮기지 않는다.

```
node "${CLAUDE_PLUGIN_ROOT}/skills/control-session/track-board.mjs" --open
```

- 명령의 경로가 `$` 로 시작하면, 실행하지 않는다. 플러그인 경로가 풀리지 않았다고 사용자에게 알린다.
- 사용자가 작업공간 이름을 말하면, `--workspace <이름>` 을 붙인다.
- 출력을 파이프로 넘기지 않는다. 종료코드를 찍는 명령을 덧붙이지 않는다. 왜: 승인 창이 뜰 수 있다.
- `ERROR:` 줄이면, 그대로 보이고 멈춘다. 다시 실행하지 않는다.
- 표의 뜻과 Windows 밖에서 띄우는 법은 `${CLAUDE_PLUGIN_ROOT}/skills/control-session/TRACK_BOARD.md` 에 있다.
