# multi-session-kit — Claude Code 세션을 역할별로 나눠 쓰는 구조

Claude Code 창(세션)을 여러 개 열어 일을 나누고, 진행과 답할 일은 한곳에서 보는 구조입니다.
메인 창 하나에 할 일을 설명하면, 메인 창이 그 일을 맡을 작업 창을 엽니다. 작업 창들의 진행은 메인 창과 작업 보드에 모이고, 답과 결정은 기록 파일에 남습니다.

이 문서에서는 메인 창을 「관제 창」이라고 부릅니다.

이 저장소는 그 구조를 그대로 옮겨 쓸 수 있게 스킬 · 스크립트 · 설정 조각을 모은 Claude Code 플러그인입니다.
Claude 에게 「이 저장소의 `INSTALL.md` 대로 설치해 줘」라고 하면 같은 구조가 만들어집니다. 아직 시험 중인 판이니, 쓰기 전에 아래 「상태」 절을 먼저 봐 주세요.

## 어떤 문제가 있었나요?

FE 레포와 BE 레포를 함께 고치는 서비스였습니다. 처음에는 FE 폴더에서 연 창 하나가 두 레포를 오가며 모든 일을 했습니다.

창 하나가 길어지면 비용이 빠르게 늘었습니다. 실측에서 비용 대부분은 커진 대화를 매 턴 다시 보내는 데 들었고, 서브에이전트 비용은 작았습니다.

창을 여러 개 열자 다른 문제가 생겼습니다. 두 창이 같은 메모리 파일을 고쳤고, 한 폴더에 서로 다른 일의 변경이 섞였습니다.

## 무엇을 바꿨나요?

창마다 역할을 하나씩 줬습니다. 일 하나는 「트랙」이라는 칸에 담고, 트랙마다 폴더와 기록 파일을 따로 줬습니다.

창이 늘어도 사용자가 볼 곳은 늘지 않게 했습니다. 모든 트랙의 진행과 사용자가 답할 일은 관제 창과 작업 보드에 모입니다. 질문과 결정은 트랙마다 한 파일에 남아서, 어느 창에서나 같은 내용을 봅니다.

| 역할 | 여는 자리 | 하는 일 | 하지 않는 일 |
| - | - | - | - |
| 사용자 | - | 트랙 개설 · 결정 · 병합을 결재한다. 작업 창과 직접 대화한다 | - |
| 관제 창(통합 세션) | FE 원본 폴더. 필요할 때 열고 언제든 닫는다 | 현황 보기 · 트랙 열기와 정리 · 여러 트랙 판단 | 코드 본문 읽기 · 코드 고치기 · 작업 창에 지시 중계 |
| 작업 세션(N개) | 트랙의 워크트리 짝 | 트랙 하나의 코드 고치기 · 진행 파일 쓰기 · 작업 브랜치 커밋과 푸시 | 다른 트랙 열기와 정리 · 다른 창의 메모리 줄 고치기 |
| 기획 세션 | `plan-` 워크트리 | 요구사항(R)을 기획 문서에 쓰기 · 질문(Q)과 결정(D)을 결정 기록에 적기 | 코드 고치기 |
| 시험 세션 | `test-` 워크트리(detached) | 브라우저 · 공유 환경 시험 하나를 돌리고 결과 쓰기 | 코드 고치기 · 커밋 |

관제 창은 관제탑과 비슷합니다. 비행기(작업 세션)를 직접 몰지 않고, 어느 활주로가 비었는지 보고 이착륙을 허가합니다.
관제 창은 상설이 아닙니다. 결정을 바로 파일에 적기 때문에, 창을 닫아도 다음 창이 파일만 읽고 이어받습니다.

지금은 이미 열린 작업 창에 새 일을 시키려면, 사용자가 그 창에 직접 말하거나 작업 보드에서 글을 보냅니다. 다음 단계에서는 관제 창이 그 일을 대신 넘기도록 바꿀 계획입니다. 설계는 [docs/design-v3.md](docs/design-v3.md) 에 있습니다.

공유 메모리는 창마다 씁니다. 각 창은 자기 토픽 파일과 `MEMORY.md` 의 자기 줄만 고칩니다. 처음에는 통합 세션만 썼지만, 작업 창의 기록을 옮기는 일이 병목이 되어 바꿨습니다.

## 트랙은 무엇인가요?

트랙은 일 하나를 담는 칸입니다. 트랙마다 진행 파일 하나가 붙습니다. 트랙을 열 때 종류를 고르고, 종류가 끝 조건을 정합니다.

| 종류 | 고르는 때 | 워크트리 | 끝 조건 |
| - | - | - | - |
| 코드 | 코드를 고친다 | 레포마다 하나 | 기본 브랜치에 병합했다. 모든 요구에 확인 결과가 있다 |
| 기획 | 무엇을 만들지 정한다 | 하나 | 열린 질문이 0개다. 문서를 병합했다. 다음 트랙 목록이 있다 |
| 협의 | 다른 사람이나 팀의 답을 기다린다 | 없음 | 답을 결정으로 적었다. 남은 질문이 0개다 |
| 시험 | 커밋 없이 시험만 돌린다 | 브랜치 없이 하나 | 결과를 진행 파일에 적었다 |
| 단발 | 산출물 하나를 만든다. 코드는 고치지 않는다 | 없음 | 산출물의 위치를 적었다 |

가닥은 오래 이어지는 업무 줄기입니다. 설정에 가닥을 적으면 현황이 그 순서로 트랙을 묶어 보여 줍니다.

워크트리는 같은 git 레포를 다른 폴더에 하나 더 꺼내 둔 것입니다(`git worktree`). 폴더마다 다른 브랜치를 쓸 수 있어서, 두 일이 서로의 파일을 건드리지 않습니다.

「짝」은 FE 와 BE 에 같은 끝 이름으로 만든 워크트리 두 개입니다. 예를 들어 `myapp-web-login` 과 `myapp-api-login` 은 `login` 트랙의 짝입니다.

이 문서는 레포가 web · api 둘인 경우를 예로 씁니다. 레포가 하나거나 셋 이상이어도 같은 구조를 씁니다. 함께 다루는 레포 묶음을 「작업공간」이라고 부르고, 설정 파일에 적습니다.

진행 파일은 트랙의 목표 · 완료 기준 · 태스크 표를 담은 마크다운 파일입니다. 표의 `상태` 칸을 보면 누구든 그 일이 어디까지 왔는지 압니다.

완료 기준에는 사용자의 말을 그대로 남기고, 요구로 나눠 적습니다. 트랙을 닫기 전에 요구마다 확인 결과를 적습니다. 빈 결과가 있으면 닫지 않습니다.

## 하루 흐름은 어떻게 되나요?

```
사용자 ──결재──▶ 관제 창 (FE 원본 폴더, 필요할 때만)
   │              │  「세션 현황」 → pair-status.mjs 1회
   │              ├── 트랙 개설 ──────▶ 작업 세션 (myapp-web-login + myapp-api-login)
   │              ├── 기획 트랙 개설 ──▶ 기획 세션 (myapp-api-plan-search)
   │              └── 시험 세션 개설 ──▶ 시험 세션 (myapp-web-test-login, detached)
   │                     (관제 창은 첫 지시만 보낸다)
   └──── 직접 대화 ─────▶ 각 작업 창 ── 진행 파일 · /session-kit:pair-status · 현황 칸
```

1. 사용자가 FE 원본 폴더에서 관제 창을 열고 「세션 현황」이라고 말합니다.
2. 관제 창이 현황판 스크립트를 한 번 돌립니다. 「내 차례」를 먼저 알리고, 손볼 행만 표로 보여 줍니다. 작업 보드도 띄우고 여는 자리를 알려 줍니다.
3. 커밋이 남는 일이 들어오면, 관제 창이 종류와 가닥을 붙여 트랙을 제안합니다. 사용자는 예 · 아니오만 답합니다.
4. 트랙을 열면 관제 창이 작업 창을 띄우고 첫 지시 하나만 보냅니다. 그 뒤에는 사용자가 작업 창과 직접 대화합니다.
   - 협의 · 단발 트랙은 묻지 않습니다. 진행 파일만 만들고 한 줄로 알린 뒤, 지금 창에서 이어 갑니다.
5. 작업 세션은 워크트리 짝에서 일합니다. 상태는 진행 파일에, 질문과 결정은 결정 기록에 바로 적습니다.
6. 요구사항이 덜 정해졌으면 기획 트랙을 먼저 엽니다. 결정이 다 나면 코드 트랙을 엽니다.
7. 브라우저나 공유 환경 시험은 시험 세션에서 돌립니다. 커밋할 일이 없어서 브랜치 없이 엽니다.
8. 트랙이 끝나면 관제 창이 요구마다 확인 결과를 대조하고 트랙을 정리합니다.

## 현황은 어떻게 보나요?

세 가지가 있습니다. 모두 git 을 읽기만 합니다. 작업 보드의 버튼만 창에 글을 보냅니다.

| 도구 | 보이는 자리 | 쓰는 때 |
| - | - | - |
| `/session-kit:pair-status` 커맨드 | 그 창의 대화 | 어느 창에서나 짝 상태와 손볼 행을 볼 때 |
| `/session-kit:track-board` 커맨드 (현황 칸) | herdr 칸 하나 | 트랙 표를 띄워 두고 주기마다 다시 볼 때 |
| `/session-kit:board` 커맨드 (작업 보드) | 브라우저의 HTML 한 장 | 모든 트랙의 할 일 · 이슈 · 순서를 한 화면에서 보고, 버튼으로 창에 답할 때 |

세 도구 모두 맨 앞에 「내 차례」를 보여 줍니다. 사용자가 할 일을 모든 트랙에서 모은 줄입니다.

현황 칸은 행마다 탭 이름 · 트랙 · 브랜치 · 시작 시각 · 푸시 상태 · MR · 상태를 보여 줍니다. 상태는 `시작 전` · `진행` · `푸시됨` · `MR 열림` · `병합됨` 처럼 짧은 낱말입니다. 세션의 자기 보고가 아니라 git 과 GitLab 또는 GitHub 에서 읽은 값입니다. 둘 다 설정하지 않으면 MR 칸은 `?` 로 남고, 나머지는 그대로 보입니다.

작업 보드는 관제 창이 시작할 때 띄웁니다. 1분마다 파일을 새로 만들고, 열어 둔 화면도 스스로 다시 읽습니다. herdr 를 쓰면 별도 탭에서 돌기 때문에, 관제 창을 닫아도 이어집니다. herdr 가 없으면 띄운 창을 닫을 때 멈춥니다. PC 를 껐다 켜면 다시 띄워야 합니다. 칸의 뜻은 [TRACK_BOARD.md](skills/control-session/TRACK_BOARD.md) 「작업 보드」 절에 있습니다.

herdr 를 쓰면 보드에서 바로 답할 수 있습니다. 보드 맨 위의 주소를 열면 버튼이 나옵니다.

- 「내 차례」의 질문에 선택지를 고르거나 글을 써서, 그 작업을 하는 창에 보냅니다.
- 일하는 창을 멈추고, 멈춘 창을 다시 시작합니다.
- 도구 사용 허락은 보드에서 하지 못합니다. 버튼을 누르면 그 창으로 옮겨 갑니다.

주소는 이 PC 에서만 열립니다. 다른 웹 페이지가 버튼을 대신 누를 수 없습니다. 쓰다 만 글이 있는 창에는 보내지 않습니다.

## 현황판은 무엇을 보여 주나요?

`pair-status.mjs` 는 작업공간 레포들의 워크트리를 끝 이름으로 짝 지어 한 줄씩 보여 줍니다. git 을 읽기만 하고 fetch 는 하지 않습니다.

아래는 실제 출력 함수에 가짜 상태를 넣어 찍은 예입니다.

```
내 차례 3건
  cart · 질문 Q1 · 3일 전: 쿠폰 칸을 어디에 두나?
  refund · 병합 승인 · 1일 전
  plan-search · 커밋 · 푸시: api
상대 답 대기 1건
  order-fields · Q1 → 디자인 팀 · 5일 전: 주문 표에 칸을 몇 개 두나?
pair status | ahead/behind = vs LOCAL upstream ref (no fetch) | side = branch mod/untracked +ahead/-behind last-commit
rows 5: ok 1, flagged 4 | worktrees web 4, api 5
fetched: web 2026-11-30 10:00, api 2026-11-30 10:00
(root) same=Y DIRTY:web
  web: develop 0/1 +0/-0 2026-11-30
  api: develop 0/0 +0/-0 2026-11-30
== 주문
cart same=N MISMATCH,UNPUSHED,BLOCKED:web
  track: 코드 · 주문
  web: feat/cart 0/0 +2/-0 2026-11-30
    state: 진행 | stage 미포함
    progress: cart.progress.md done 1/3, doing 0, blocked 1, waiting 1, decide 0
  api: feat/cart-api 0/0 no-up 2026-11-30
    state: 시작 전
plan-search same=- DIRTY:api,UNPUSHED:api
  track: 기획 · 주문
  web: -
  api: docs/plan-search 0/2 no-up 2026-11-30
    state: 진행 | stage 미포함
    progress: search.progress.md done 2/2, doing 0, blocked 0, waiting 0, decide 0
order-fields (워크트리 없음)
  track: 협의 · 주문 | 상대 디자인 팀 | 기한 2026-12-05
    progress: order-fields.progress.md done 1/2, doing 1, blocked 0, waiting 0, decide 0
== 가닥 없음
login same=Y DIRTY:web,UNPUSHED:web
  track: 코드 · 가닥 없음
  web: feat/login 3/0 +1/-0 2026-11-30
    state: 진행 | stage 미포함
    progress: login.progress.md done 2/4, doing 1, blocked 0, waiting 1, decide 0
  api: feat/login 0/0 +0/-0 2026-11-30
    state: 병합됨 · 정리 필요 | stage 포함
refund same=Y OK
  track: 코드 · 가닥 없음
  web: feat/refund 0/0 +0/-0 2026-11-30
    state: 푸시됨 | stage 미포함
    progress: refund.progress.md done 2/2, doing 0, blocked 0, waiting 0, decide 0
  api: feat/refund 0/0 +0/-0 2026-11-30
    state: 푸시됨 | stage 미포함
남은 브랜치 web: feat/coupon
```

맨 위의 「내 차례」는 사용자가 할 일을 모든 트랙에서 모은 것입니다. 답할 질문 · 눈으로 확인할 요구 · 결과가 빈 요구가 나옵니다. 커밋하고 푸시할 변경 · 승인할 병합 · 기한이 지난 협의도 나옵니다. 「상대 답 대기」는 다른 사람이나 팀의 답을 기다리는 질문입니다. 읽지 못한 것이 있으면 「못 읽음」 줄에 따로 적습니다.

`==` 줄은 가닥입니다. `state:` 줄은 git 에서 읽은 상태입니다. `login` 의 api 쪽은 병합이 끝나서 「정리 필요」가 붙었습니다. `order-fields` 는 워크트리가 없는 협의 트랙입니다.

`cart` 줄은 짝의 브랜치 이름이 달라서 `MISMATCH` 가 붙었습니다. `refund` 줄은 플래그가 없습니다. 그래도 일을 모두 마치고 푸시했기 때문에 「내 차례」에 병합 승인으로 나왔습니다. `plan-search` 는 일을 모두 마쳤지만 api 쪽에 보내지 않은 변경이 있어서 커밋 · 푸시로 나왔습니다.

플래그의 전체 뜻은 [control-session 스킬](skills/control-session/SKILL.md) 「플래그 코드」 표에 있습니다. 상태의 뜻은 그 문서의 「상태 줄」 표에 있습니다. 「내 차례」에 나오는 조건은 [TRACK_BOARD.md](skills/control-session/TRACK_BOARD.md) 「내 차례」 절에 있습니다.

## 질문 · 결정 · 이슈는 어디에 남나요?

트랙마다 결정 기록 파일이 하나 있습니다. 세션은 `decide.mjs` 로 질문(Q) · 결정(D) · 이슈(I)를 한 줄씩 덧붙입니다. 이슈는 이번에 고치지 않는 결함 · 위험 · 정하지 않은 일입니다. 번호는 스크립트가 매깁니다.

이 파일은 git 밖에 있습니다. 그래서 작업 창이 적은 질문을 관제 창이 바로 보고, 관제 창이 적은 결정을 작업 창이 바로 봅니다. 플러그인의 알림 훅은 다른 창이 적은 질문과 결정을 작업 창의 다음 입력 때 대화에 넣습니다. 이슈는 알리지 않고 작업 보드에만 보입니다. 병합하기 전에 `decide.mjs export` 가 사본을 진행 파일에 옮깁니다. 결정은 그때 레포에 남습니다.

쓰는 법은 [DECISIONS.md](skills/control-session/DECISIONS.md) 에 있습니다.

## 바꾸기 전과 후

| 항목 | 전 | 후 |
| - | - | - |
| 두 레포 상태 확인 | 세션마다 git 명령 약 22회 | 스크립트 1회 |
| 공유 메모리 | 여러 창이 아무 줄이나 고친다 | 각 창이 자기 토픽 파일과 자기 줄만 고친다 |
| 관제 창 | 상설 창 하나가 모든 지시를 받는다 | 필요할 때 연다. 작업 창에 지시를 중계하지 않는다 |
| 시험 | 메인 창에서 브라우저 시험을 돌린다 | 시험 세션이 detached 워크트리에서 돌린다 |
| 일의 경계 | 한 폴더에 여러 일이 섞인다 | 코드를 고치는 트랙마다 워크트리 짝 |
| 진행 상태 | 대화 기록 안에 있다 | 태스크는 진행 파일 표에 있다. 푸시와 병합은 git 에서 읽는다 |
| 사용자가 할 일 | 대화 속에 묻힌다 | 현황 맨 위의 「내 차례」에 모인다 |
| 질문과 결정 | 창마다 따로 적는다 | 트랙마다 결정 기록 하나에 적는다. 모든 창이 바로 본다 |
| 코드 본문 읽기 | 메인 창이 직접 읽는다 | 통합 세션은 서브에이전트에 맡긴다 |

## 설치 개요

플러그인은 아래 두 명령으로 설치합니다. 스킬 두 개 · 커맨드 세 개 · 알림 훅 하나가 함께 들어옵니다.

```
claude plugin marketplace add surahha-ha/multi-session-kit
claude plugin install session-kit@multi-session-kit
```

전체 순서는 아래와 같습니다.

1. 전제를 확인한다: Claude Code · git · Node.js. 선택: herdr · glab · graft.
2. 작업공간 이름 · 폴더와 레포 이름을 정한다.
3. 기존 설정 파일을 백업한다.
4. 위 두 명령으로 플러그인을 설치한다.
5. `~/.claude/session-kit/config.json` 의 `workspaces` 에 폴더 · 레포 · 가닥을 적는다. MR 칸을 쓰면 `gitlab` 이나 `github` 중 하나를 적는다. 새 창에서 `/session-kit:pair-status` 로 확인한다.
6. 트랙의 워크트리에서 한 번 입력해, 알림 훅이 도는지 확인한다.
7. 원본 폴더마다 `CLAUDE.local.md` 에 트랙 제안 절을 넣는다.
8. (선택) 이어받기 명령 분기 · graft 대책 · 교정 기록 파일을 넣는다.
9. FE 원본 폴더에서 「세션 현황」이라고 말해 확인한다.

자세한 단계는 [INSTALL.md](INSTALL.md) 에 있습니다. 새 판을 받는 방법은 그 문서의 「갱신한다」 절, 지우는 방법은 「되돌린다」 절입니다. 파일을 복사해 설치했거나 v1 을 쓰던 환경은 「옛 설치에서 옮긴다」 절을 함께 봅니다.

## 무엇이 필요한가요?

| 도구 | 필수 | 쓰는 곳 |
| - | - | - |
| Claude Code | 예 | 모든 세션 |
| git | 예 | 워크트리 · 현황판 |
| Node.js | 예 | `pair-status.mjs` · `track-board.mjs` · `board.mjs` · `decide.mjs` · `new-decisions.mjs` · 유출 검사. 검증은 v24 에서 했다 |
| herdr | 아니오 | 작업 세션 창을 자동으로 연다. 현황 칸을 띄운다. 작업 보드의 버튼을 쓴다. 없으면 `cd <워크트리>; claude` 한 줄을 받고, 작업 보드는 보기만 된다 |
| glab | 아니오 | 현황 칸과 작업 보드의 MR 을 GitLab 에서 읽는다. 없으면 현황 칸의 MR 칸이 `?` 다. GitHub PR 은 glab 없이 읽는다 |
| graft | 아니오 | 코드 색인 도구. 쓰면 워크트리마다 stamp 를 복사한다 |

herdr 는 터미널 안에서 여러 Claude 세션을 작업공간 · 탭으로 나눠 띄우는 도구입니다. 없어도 트랙을 열고 닫는 절차는 그대로 돌아갑니다. 그때는 창을 사람이 직접 엽니다.

## 파일 지도

| 경로 | 내용 |
| - | - |
| `README.md` | 이 소개 |
| `INSTALL.md` | 설치 · 확인 · 갱신 · 되돌리기 절차 |
| `docs/design-v2.md` | v2 설계: 결정 · 순서 · 하지 않는 것 |
| `docs/design-v3.md` | v3 설계: 작업 보드 · 일 넘기기 · 작업 이력. 정한 것과 정할 것 |
| `.claude-plugin/plugin.json` | 플러그인의 이름과 설명 |
| `.claude-plugin/marketplace.json` | 이 저장소를 marketplace 로 쓰게 하는 목록 |
| `hooks/hooks.json` | 알림 훅을 거는 설정 |
| `skills/control-session/SKILL.md` | 관제 창(통합 세션) 절차 · 닫기 전 기록 · 공유 메모리 쓰기 규칙 |
| `skills/control-session/TRACK_OPEN.md` | 종류마다 트랙을 여는 절차 |
| `skills/control-session/TRACK_CLOSE.md` | 종류마다 닫는 조건 · 인수 검증 · 트랙 정리 절차 |
| `skills/control-session/TRACK_BOARD.md` | 현황 칸과 작업 보드를 띄우고 읽는 방법 · 「내 차례」의 조건 · 현황 출력의 세부 |
| `skills/control-session/DECISIONS.md` | 질문 · 결정 · 이슈를 적는 방법 |
| `skills/control-session/settings.mjs` | 설정 파일을 읽고 검사한다 |
| `skills/control-session/settings.test.mjs` | 설정 테스트 |
| `skills/control-session/paths.mjs` | 스크립트들이 함께 쓰는 경로 함수 |
| `skills/control-session/track-state.mjs` | 트랙의 종류 · 가닥 · 상태를 정한다. 현황판 · 현황 칸 · 작업 보드가 함께 쓴다 |
| `skills/control-session/track-state.test.mjs` | 종류 · 가닥 · 상태 테스트 |
| `skills/control-session/my-turn.mjs` | 「내 차례」를 모은다. 결정 기록을 읽는 규칙도 여기에 있다 |
| `skills/control-session/my-turn.test.mjs` | 「내 차례」 테스트 |
| `skills/control-session/decide.mjs` | 결정 기록에 질문 · 결정 · 이슈를 적고, 질문과 결정의 사본을 진행 파일에 옮긴다 |
| `skills/control-session/decide.test.mjs` | 결정 기록 테스트 |
| `skills/control-session/new-decisions.mjs` | 알림 훅. 다른 창이 적은 질문과 결정을 그 트랙의 창에 한 번 알린다 |
| `skills/control-session/new-decisions.test.mjs` | 알림 훅 테스트 |
| `skills/control-session/pair-status.mjs` | 현황판 스크립트 |
| `skills/control-session/pair-status.test.mjs` | 현황판 테스트 |
| `skills/control-session/track-board.mjs` | 현황 칸 스크립트 |
| `skills/control-session/track-board.test.mjs` | 현황 칸 테스트 |
| `skills/control-session/board.mjs` | 작업 보드 스크립트. 주기마다 다시 만들고, 띄운 셸이 끝나면 멈춘다 |
| `skills/control-session/board.test.mjs` | 작업 보드 실행 테스트 |
| `skills/control-session/board-data.mjs` | 작업 보드의 자료를 모은다 |
| `skills/control-session/board-data.test.mjs` | 작업 보드 자료 테스트 |
| `skills/control-session/board-view.mjs` | 작업 보드의 자료를 HTML 로 바꾼다 |
| `skills/control-session/board-view.test.mjs` | 작업 보드 화면 테스트 |
| `skills/control-session/board-server.mjs` | 버튼이 되는 주소를 띄운다. 요청을 검사하고, 한 일을 기록한다 |
| `skills/control-session/board-server.test.mjs` | 주소와 요청 검사 테스트 |
| `skills/control-session/window-link.mjs` | 버튼이 누른 일을 herdr 로 창에 보낸다. 보내도 되는 창인지 먼저 본다 |
| `skills/control-session/window-link.test.mjs` | 창에 보내기 테스트 |
| `skills/control-session/find-cwd.ps1` | Windows 전용. 지워지지 않는 워크트리 폴더를 잡은 프로세스를 찾는다 |
| `skills/control-session/session-kit.config.example.json` | 설정 예시. `~/.claude/session-kit/config.json` 으로 복사해 고친다 |
| `skills/work-session/SKILL.md` | 작업 세션의 시작 · 진행 · 종료 절차 |
| `skills/work-session/PLAN_TRACK.md` | 기획 트랙 절차 |
| `skills/work-session/TEST_SESSION.md` | 시험 세션 절차 |
| `skills/work-session/MERGE.md` | 기본 브랜치 병합 절차 · 등급 명령의 출력 꼴 |
| `skills/work-session/PROGRESS_TEMPLATE.md` | 진행 파일 틀 |
| `skills/work-session/PLAN_TEMPLATE.md` | 기획 문서 틀 |
| `commands/pair-status.md` | `/session-kit:pair-status` 커맨드. 어느 창에서나 현황을 본다 |
| `commands/track-board.md` | `/session-kit:track-board` 커맨드. 현황 칸을 띄운다 |
| `commands/board.md` | `/session-kit:board` 커맨드. 작업 보드를 띄운다 |
| `snippets/CLAUDE.local.track-proposal.md` | 원본 폴더 `CLAUDE.local.md` 에 넣는 트랙 제안 절 |
| `snippets/handoff-worktree-branch.md` | 이어받기 명령에 넣는 워크트리 분기 절 |
| `scripts/plugin.test.mjs` | 매니페스트 · 훅 · 문서의 경로 표기 테스트 |
| `scripts/leak-check.mjs` | 회사 정보가 든 커밋과 푸시를 막는 유출 검사 |
| `scripts/leak-check*.test.mjs` · `scripts/leak-check.testkit.mjs` | 유출 검사 테스트와 그 도우미 |
| `.githooks/` | 유출 검사를 부르는 git 훅. 이 저장소에 커밋할 때만 켠다 |

## 스킬 파일을 고칠 때

스크립트를 고치면, 같은 이름의 `*.test.mjs` 를 `node --test <경로>` 로 돌립니다. 아래 자리도 함께 고칩니다.

스킬 · 커맨드 · 조각 문서의 경로나 매니페스트 · 훅 설정을 고치면, `node --test scripts/plugin.test.mjs` 를 돌립니다. 전체 시험은 저장소 루트에서 `node --test` 로 돌립니다. 출력을 파이프로 넘기지 않고 종료코드로 판정합니다.

| 스크립트 | 하는 일 | 함께 고칠 자리 |
| - | - | - |
| `pair-status.mjs` | 현황 출력 | `SKILL.md` 「출력 읽는 법」 · 「플래그 코드」, `TRACK_BOARD.md` 「pair-status 출력의 세부」, 이 문서 「현황판은 무엇을 보여 주나요?」 |
| `my-turn.mjs` | 「내 차례」와 결정 기록 읽기. 현황 · 현황 칸 · 작업 보드 · `decide.mjs` · `new-decisions.mjs` 가 쓴다 | `TRACK_BOARD.md` 「내 차례」, `TRACK_CLOSE.md` 「요구 대조」 |
| `decide.mjs` | 결정 기록 쓰기와 표시 구역. 적은 번호를 본 기록 파일에도 남긴다 | `DECISIONS.md`. 표시 구역의 줄을 바꾸면, `PROGRESS_TEMPLATE.md` · `PLAN_TEMPLATE.md` |
| `new-decisions.mjs` | 알림 훅과 본 기록 파일. `decide.mjs` 도 쓴다 | `INSTALL.md` 「5. 알림 훅을 확인한다」, `DECISIONS.md` 「명령」. 알림의 첫 줄을 바꾸면, `work-session/SKILL.md` 「결정 기록」 |
| `track-state.mjs` | 상태 판정. 현황 칸 · 작업 보드 · `decide.mjs` 도 쓴다 | `SKILL.md` 「상태 줄」, `TRACK_BOARD.md` 「상태」, `TRACK_CLOSE.md` 「병합 확인」 |
| `track-board.mjs` | 현황 칸. MR 과 탭 이름 읽기는 작업 보드도 쓴다 | `TRACK_BOARD.md` |
| `board.mjs` · `board-data.mjs` · `board-view.mjs` · `board-server.mjs` · `window-link.mjs` | 작업 보드 | `TRACK_BOARD.md` 「작업 보드」. 출력의 첫 줄을 바꾸면, `commands/board.md` 와 `SKILL.md` 「시작 절차」 |
| `settings.mjs` | 설정 읽기와 작업공간 고르기 | `INSTALL.md` 「4. 설정 파일을 만든다」. 세션이 읽는 키이면, `SKILL.md` 「이름과 설정」 |
| `paths.mjs` | 실경로 비교. 정션 경로로 실행해도 돌게 한다 | 없음 |

- 표의 `SKILL.md` 는 `skills/control-session/SKILL.md` 입니다.
- `find-cwd.ps1` 은 ASCII 로만 씁니다.
- `SKILL.md` 의 「열 때 꼭 지킬 줄」이나 「닫을 때 꼭 지킬 줄」을 고치면, 딸린 파일의 같은 단계도 고칩니다.

## 포함하지 않은 것

이 구조를 쓰던 환경에는 다른 개인 설정도 있었습니다. 세션 관리에 꼭 필요한 줄만 스킬 안에 옮겨 적었고, 나머지는 넣지 않았습니다.

| 빠진 것 | 하는 일 | 이 키트에서 |
| - | - | - |
| 이어받기 명령(`/handoff`) 본문 | 긴 세션의 맥락을 메모리에 남긴다 | 워크트리 분기 절만 `snippets/` 에 있다 |
| 전역 `CLAUDE.md` 위임 규칙 | 메인은 판단만, 파일 작업은 서브에이전트 | 필요한 규칙만 스킬 「세션 규칙」에 적었다 |
| 장시간 자율 실행 스킬 | 진행 파일 틀의 원래 출처 | 틀만 `work-session/` 에 있다 |
| UI 가이드 · 공유 문서 · 문체 스킬 | 기획 트랙에서 화면 · 공유 문서를 만든다 | 있으면 쓰라고만 적었다 |
| 요구사항 인터뷰 명령 | 사용자에게 질문을 이어서 한다 | 있으면 안내하라고만 적었다 |
| 상태 줄 컨텍스트 표시 | 세션 크기를 보여 준다 | 없다 |
| 프로젝트 플러그인 에이전트 · 스킬 | 커밋 · 리뷰 · 테스트 | 없다 |
| 커밋 등급 · 리뷰 기록 도구 | 기본 브랜치 자동 병합의 조건 A · B 를 판정한다 | 판정 규칙과 출력 꼴만 `MERGE.md` 에 적었다. 도구가 있으면 설정 `riskCommand` 에 명령을 적는다. 없으면 늘 사용자에게 묻는다 |
| 서브에이전트 git 쓰기 차단 훅 | 서브에이전트의 git 쓰기를 막는다 | 그 훅이 있는 환경의 절차만 적었다 |

## 상태

**시험 중인 판입니다.** 만든 사람이 실제 작업에서 써 보는 중입니다. 쓰면서 규칙과 파일 꼴이 바뀔 수 있습니다.

지금 되는 것은 아래와 같습니다.

| 되는 것 | 확인한 범위 |
| - | - |
| 플러그인 설치 · 설정 파일 하나로 레포 묶음 다루기 | Windows 에서 설치해 쓴다 |
| 트랙 열기와 닫기 · 진행 파일 · 요구마다 확인 결과 대조 | 실제 작업에서 시험하는 중이다 |
| 결정 기록 · 「내 차례」 · 새 결정 알림 훅 | 실제 작업에서 시험하는 중이다 |
| 현황판과 현황 칸 | 현황 칸을 여는 명령은 Windows 에서만 확인했다. GitHub 는 공개 레포를 인증 없이 읽는 것만 확인했다 |
| 작업 보드. 1분마다 갱신한다 | Windows 에서만 확인했다 |
| 작업 보드의 버튼. 답을 보내고, 창을 멈추고, 다시 시작한다 | herdr 가 있어야 된다. Windows 의 시험용 창에서만 확인했다 |

아직 없는 것은 아래와 같습니다.

- 관제 창이 이미 열린 작업 창에 새 일을 넘기지 못합니다.
- 완료 · 막힘 · 질문을 관제 창이 먼저 알리지 못합니다. 작업 보드나 현황을 열어 봐야 합니다.
- 끝난 일의 이력을 모아 두고 새 일을 시작할 때 찾아 주지 못합니다.

앞으로 만들 순서는 [docs/design-v3.md](docs/design-v3.md) 에, 지금 구조를 정한 까닭은 [docs/design-v2.md](docs/design-v2.md) 에 있습니다.

「바꾸기 전과 후」의 git 명령 약 22회는 원래 환경에서 잰 값입니다. 환경마다 다릅니다.
