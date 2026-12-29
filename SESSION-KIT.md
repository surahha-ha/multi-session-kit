# SESSION-KIT — 관제 창 · 작업 세션 · 기획 세션 · 시험 세션 구조 (단일 파일판)

> 이 파일은 `scripts/build-bundle.mjs` 가 만든다. 직접 고치지 않는다. 원본은 저장소의 각 파일이다.
> Claude 에게: 사용자가 「이 문서대로 환경 구성해 줘」라고 하면, 아래 「설치 절차」를 1단계부터 따른다. 파일 원본은 「파일 본문」 절의 코드 블록이다.

## 소개

Claude Code 창(세션) 하나로 모든 일을 하던 방식을 역할별 여러 창으로 바꾼 기록입니다.
역할은 관제 창(통합 세션) · 작업 세션 N개 · 기획 세션 · 시험 세션입니다.

이 저장소는 그 구조를 그대로 옮겨 쓸 수 있게 스킬 · 스크립트 · 설정 조각을 모았습니다.
Claude 에게 「`SESSION-KIT.md` 대로 환경 구성해 줘」라고 하면 같은 구조가 만들어집니다. 쓸지 말지는 읽는 분이 정합니다.

### 어떤 문제가 있었나요?

FE 레포와 BE 레포를 함께 고치는 서비스였습니다. 처음에는 FE 폴더에서 연 창 하나가 두 레포를 오가며 모든 일을 했습니다.

창 하나가 길어지면 비용이 빠르게 늘었습니다. 실측에서 비용 대부분은 커진 대화를 매 턴 다시 보내는 데 들었고, 서브에이전트 비용은 작았습니다.

창을 여러 개 열자 다른 문제가 생겼습니다. 두 창이 같은 메모리 파일을 고쳤고, 한 폴더에 서로 다른 일의 변경이 섞였습니다.

### 무엇을 바꿨나요?

창마다 역할을 하나씩 줬습니다. 일 하나는 「트랙」이라는 칸에 담고, 트랙마다 폴더와 기록 파일을 따로 줬습니다.

| 역할 | 여는 자리 | 하는 일 | 하지 않는 일 |
| - | - | - | - |
| 사용자 | - | 트랙 개설 · 결정 · 병합을 결재한다. 작업 창과 직접 대화한다 | - |
| 관제 창(통합 세션) | FE 원본 폴더. 필요할 때 열고 언제든 닫는다 | 현황 보기 · 트랙 열기와 정리 · 여러 트랙 판단 | 코드 본문 읽기 · 코드 고치기 · 작업 창에 지시 중계 |
| 작업 세션(N개) | 트랙의 워크트리 짝 | 트랙 하나의 코드 고치기 · 진행 파일 쓰기 · 작업 브랜치 커밋과 푸시 | 다른 트랙 열기와 정리 · 다른 창의 메모리 줄 고치기 |
| 기획 세션 | `plan-` 워크트리 | 요구사항(R)을 기획 문서에 쓰기 · 질문(Q)과 결정(D)을 결정 기록에 적기 | 코드 고치기 |
| 시험 세션 | `test-` 워크트리(detached) | 브라우저 · 공유 환경 시험 하나를 돌리고 결과 쓰기 | 코드 고치기 · 커밋 |

관제 창은 관제탑과 비슷합니다. 비행기(작업 세션)를 직접 몰지 않고, 어느 활주로가 비었는지 보고 이착륙을 허가합니다.
관제 창은 상설이 아닙니다. 결정을 바로 파일에 적기 때문에, 창을 닫아도 다음 창이 파일만 읽고 이어받습니다.

공유 메모리는 창마다 씁니다. 각 창은 자기 토픽 파일과 `MEMORY.md` 의 자기 줄만 고칩니다. 처음에는 통합 세션만 썼지만, 작업 창의 기록을 옮기는 일이 병목이 되어 바꿨습니다.

### 트랙은 무엇인가요?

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

### 하루 흐름은 어떻게 되나요?

```
사용자 ──결재──▶ 관제 창 (FE 원본 폴더, 필요할 때만)
   │              │  「세션 현황」 → pair-status.mjs 1회
   │              ├── 트랙 개설 ──────▶ 작업 세션 (myapp-web-login + myapp-api-login)
   │              ├── 기획 트랙 개설 ──▶ 기획 세션 (myapp-api-plan-search)
   │              └── 시험 세션 개설 ──▶ 시험 세션 (myapp-web-test-login, detached)
   │                     (관제 창은 첫 지시만 보낸다)
   └──── 직접 대화 ─────▶ 각 작업 창 ── 진행 파일 · /pair-status · 현황 칸
```

1. 사용자가 FE 원본 폴더에서 관제 창을 열고 「세션 현황」이라고 말합니다.
2. 관제 창이 현황판 스크립트를 한 번 돌립니다. 「내 차례」를 먼저 알리고, 손볼 행만 표로 보여 줍니다.
3. 커밋이 남는 일이 들어오면, 관제 창이 종류와 가닥을 붙여 트랙을 제안합니다. 사용자는 예 · 아니오만 답합니다.
4. 트랙을 열면 관제 창이 작업 창을 띄우고 첫 지시 하나만 보냅니다. 그 뒤에는 사용자가 작업 창과 직접 대화합니다.
   - 협의 · 단발 트랙은 묻지 않습니다. 진행 파일만 만들고 한 줄로 알린 뒤, 지금 창에서 이어 갑니다.
5. 작업 세션은 워크트리 짝에서 일합니다. 상태는 진행 파일에, 질문과 결정은 결정 기록에 바로 적습니다.
6. 요구사항이 덜 정해졌으면 기획 트랙을 먼저 엽니다. 결정이 다 나면 코드 트랙을 엽니다.
7. 브라우저나 공유 환경 시험은 시험 세션에서 돌립니다. 커밋할 일이 없어서 브랜치 없이 엽니다.
8. 트랙이 끝나면 관제 창이 요구마다 확인 결과를 대조하고 트랙을 정리합니다.

### 현황은 어떻게 보나요?

두 가지가 있습니다. 둘 다 git 을 읽기만 합니다.

| 도구 | 보이는 자리 | 쓰는 때 |
| - | - | - |
| `/pair-status` 커맨드 | 그 창의 대화 | 어느 창에서나 짝 상태와 손볼 행을 볼 때 |
| `/track-board` 커맨드 (현황 칸) | herdr 칸 하나 | 트랙 표를 띄워 두고 주기마다 다시 볼 때 |

두 도구 모두 맨 앞에 「내 차례」를 보여 줍니다. 사용자가 할 일을 모든 트랙에서 모은 줄입니다.

현황 칸은 행마다 탭 이름 · 트랙 · 브랜치 · 시작 시각 · 푸시 상태 · MR · 상태를 보여 줍니다. 상태는 `시작 전` · `진행` · `푸시됨` · `MR 열림` · `병합됨` 처럼 짧은 낱말입니다. 세션의 자기 보고가 아니라 git 과 GitLab 또는 GitHub 에서 읽은 값입니다. 둘 다 설정하지 않으면 MR 칸은 `?` 로 남고, 나머지는 그대로 보입니다.

### 현황판은 무엇을 보여 주나요?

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

### 질문과 결정은 어디에 남나요?

트랙마다 결정 기록 파일이 하나 있습니다. 세션은 `decide.mjs` 로 질문(Q)과 결정(D)을 한 줄씩 덧붙입니다. 번호는 스크립트가 매깁니다.

이 파일은 git 밖에 있습니다. 그래서 작업 창이 적은 질문을 관제 창이 바로 보고, 관제 창이 적은 결정을 작업 창이 바로 봅니다. 알림 훅을 걸면 다른 창이 적은 기록이 작업 창의 다음 입력 때 대화에 들어옵니다. 병합하기 전에 `decide.mjs export` 가 사본을 진행 파일에 옮깁니다. 결정은 그때 레포에 남습니다.

쓰는 법은 [DECISIONS.md](skills/control-session/DECISIONS.md) 에 있습니다.

### 바꾸기 전과 후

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

### 설치 개요

1. 전제를 확인한다: Claude Code · git · Node.js. 선택: herdr · glab · graft.
2. 작업공간 이름 · 폴더와 레포 이름을 정한다.
3. 스킬 두 개를 `~/.claude/skills/` 에, 커맨드 두 개를 `~/.claude/commands/` 에 복사한다.
4. `~/.claude/session-kit/config.json` 의 `workspaces` 에 폴더 · 레포 · 가닥을 적는다. MR 칸을 쓰면 `gitlab` 이나 `github` 중 하나를 적는다. 알림 훅은 `~/.claude/settings.json` 에 건다.
5. 원본 폴더마다 `CLAUDE.local.md` 에 트랙 제안 절을 넣는다.
6. (선택) 이어받기 명령 분기 · graft 대책을 넣는다.
7. FE 원본 폴더에서 「세션 현황」이라고 말해 확인한다.

자세한 단계와 되돌리는 방법은 [INSTALL.md](INSTALL.md) 에 있습니다. v1 설정에서 옮기는 방법은 그 문서의 「옛 설정에서 옮긴다」 절입니다. [SESSION-KIT.md](SESSION-KIT.md) 는 이 README · 설치 절차 · 모든 파일 본문을 한 파일에 모은 판입니다.

### 무엇이 필요한가요?

| 도구 | 필수 | 쓰는 곳 |
| - | - | - |
| Claude Code | 예 | 모든 세션 |
| git | 예 | 워크트리 · 현황판 |
| Node.js | 예 | `pair-status.mjs` · `track-board.mjs` · `decide.mjs` · `new-decisions.mjs` · 유출 검사. 검증은 v24 에서 했다 |
| herdr | 아니오 | 작업 세션 창을 자동으로 연다. 현황 칸을 띄운다. 없으면 `cd <워크트리>; claude` 한 줄을 받는다 |
| glab | 아니오 | 현황 칸의 MR 칸을 GitLab 에서 읽는다. 없으면 MR 칸이 `?` 다. GitHub PR 은 glab 없이 읽는다 |
| graft | 아니오 | 코드 색인 도구. 쓰면 워크트리마다 stamp 를 복사한다 |

herdr 는 터미널 안에서 여러 Claude 세션을 작업공간 · 탭으로 나눠 띄우는 도구입니다. 없어도 모든 절차가 돌아가고, 창을 사람이 직접 엽니다.

### 파일 지도

| 경로 | 내용 |
| - | - |
| `README.md` | 이 소개 |
| `INSTALL.md` | 설치 · 확인 · 되돌리기 절차 |
| `SESSION-KIT.md` | 단일 파일판. `scripts/build-bundle.mjs` 가 만든다 |
| `docs/design-v2.md` | v2 설계: 결정 · 순서 · 하지 않는 것 |
| `skills/control-session/SKILL.md` | 관제 창(통합 세션) 절차 · 닫기 전 기록 · 공유 메모리 쓰기 규칙 |
| `skills/control-session/TRACK_OPEN.md` | 종류마다 트랙을 여는 절차 |
| `skills/control-session/TRACK_CLOSE.md` | 종류마다 닫는 조건 · 인수 검증 · 트랙 정리 절차 |
| `skills/control-session/TRACK_BOARD.md` | 현황 칸을 띄우고 읽는 방법 · 「내 차례」의 조건 · 현황 출력의 세부 |
| `skills/control-session/DECISIONS.md` | 질문과 결정을 적는 방법 |
| `skills/control-session/settings.mjs` | 설정 파일을 읽고 검사한다 |
| `skills/control-session/settings.test.mjs` | 설정 테스트 |
| `skills/control-session/paths.mjs` | 스크립트들이 함께 쓰는 경로 함수 |
| `skills/control-session/track-state.mjs` | 트랙의 종류 · 가닥 · 상태를 정한다. 현황판과 현황 칸이 함께 쓴다 |
| `skills/control-session/track-state.test.mjs` | 종류 · 가닥 · 상태 테스트 |
| `skills/control-session/my-turn.mjs` | 「내 차례」를 모은다. 결정 기록을 읽는 규칙도 여기에 있다 |
| `skills/control-session/my-turn.test.mjs` | 「내 차례」 테스트 |
| `skills/control-session/decide.mjs` | 결정 기록에 질문과 결정을 적고, 사본을 진행 파일에 옮긴다 |
| `skills/control-session/decide.test.mjs` | 결정 기록 테스트 |
| `skills/control-session/new-decisions.mjs` | 알림 훅. 다른 창이 적은 질문과 결정을 그 트랙의 창에 한 번 알린다 |
| `skills/control-session/new-decisions.test.mjs` | 알림 훅 테스트 |
| `skills/control-session/pair-status.mjs` | 현황판 스크립트 |
| `skills/control-session/pair-status.test.mjs` | 현황판 테스트 |
| `skills/control-session/track-board.mjs` | 현황 칸 스크립트 |
| `skills/control-session/track-board.test.mjs` | 현황 칸 테스트 |
| `skills/control-session/find-cwd.ps1` | Windows 전용. 지워지지 않는 워크트리 폴더를 잡은 프로세스를 찾는다 |
| `skills/control-session/session-kit.config.example.json` | 설정 예시. `~/.claude/session-kit/config.json` 으로 복사해 고친다 |
| `skills/work-session/SKILL.md` | 작업 세션의 시작 · 진행 · 종료 절차 |
| `skills/work-session/PLAN_TRACK.md` | 기획 트랙 절차 |
| `skills/work-session/TEST_SESSION.md` | 시험 세션 절차 |
| `skills/work-session/MERGE.md` | 기본 브랜치 병합 절차 · 등급 명령의 출력 꼴 |
| `skills/work-session/PROGRESS_TEMPLATE.md` | 진행 파일 틀 |
| `skills/work-session/PLAN_TEMPLATE.md` | 기획 문서 틀 |
| `commands/pair-status.md` | `/pair-status` 커맨드. 어느 창에서나 현황을 본다 |
| `commands/track-board.md` | `/track-board` 커맨드. 현황 칸을 띄운다 |
| `snippets/CLAUDE.local.track-proposal.md` | 원본 폴더 `CLAUDE.local.md` 에 넣는 트랙 제안 절 |
| `snippets/handoff-worktree-branch.md` | 이어받기 명령에 넣는 워크트리 분기 절 |
| `scripts/build-bundle.mjs` | `SESSION-KIT.md` 를 다시 만든다 |
| `scripts/leak-check.mjs` | 회사 정보가 든 커밋과 푸시를 막는 유출 검사 |
| `scripts/leak-check*.test.mjs` · `scripts/leak-check.testkit.mjs` | 유출 검사 테스트와 그 도우미 |
| `.githooks/` | 유출 검사를 부르는 git 훅. 이 저장소에 커밋할 때만 켠다 |

### 스킬 파일을 고칠 때

스크립트를 고치면, 같은 이름의 `*.test.mjs` 를 `node --test <경로>` 로 돌립니다. 아래 자리도 함께 고칩니다.

| 스크립트 | 하는 일 | 함께 고칠 자리 |
| - | - | - |
| `pair-status.mjs` | 현황 출력 | `SKILL.md` 「출력 읽는 법」 · 「플래그 코드」, `TRACK_BOARD.md` 「pair-status 출력의 세부」, 이 문서 「현황판은 무엇을 보여 주나요?」 |
| `my-turn.mjs` | 「내 차례」와 결정 기록 읽기. 현황 · 현황 칸 · `decide.mjs` · `new-decisions.mjs` 가 쓴다 | `TRACK_BOARD.md` 「내 차례」, `TRACK_CLOSE.md` 「요구 대조」 |
| `decide.mjs` | 결정 기록 쓰기와 표시 구역. 적은 번호를 본 기록 파일에도 남긴다 | `DECISIONS.md`. 표시 구역의 줄을 바꾸면, `PROGRESS_TEMPLATE.md` · `PLAN_TEMPLATE.md` |
| `new-decisions.mjs` | 알림 훅과 본 기록 파일. `decide.mjs` 도 쓴다 | `INSTALL.md` 「알림 훅을 건다」, `DECISIONS.md` 「명령」. 알림의 첫 줄을 바꾸면, `work-session/SKILL.md` 「결정 기록」 |
| `track-state.mjs` | 상태 판정. 현황 칸과 `decide.mjs` 도 쓴다 | `SKILL.md` 「상태 줄」, `TRACK_BOARD.md` 「상태」, `TRACK_CLOSE.md` 「병합 확인」 |
| `track-board.mjs` | 현황 칸 | `TRACK_BOARD.md` |
| `settings.mjs` | 설정 읽기와 작업공간 고르기 | `INSTALL.md` 「4. 설정 파일을 만든다」. 세션이 읽는 키이면, `SKILL.md` 「세션이 읽는 키」 |
| `paths.mjs` | 실경로 비교. 정션 경로로 실행해도 돌게 한다 | 없음 |

- 표의 `SKILL.md` 는 `skills/control-session/SKILL.md` 입니다.
- `find-cwd.ps1` 은 ASCII 로만 씁니다.
- `SKILL.md` 의 「열 때 꼭 지킬 줄」이나 「닫을 때 꼭 지킬 줄」을 고치면, 딸린 파일의 같은 단계도 고칩니다.

### 포함하지 않은 것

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

### 상태

- 2026-12-03 재설계를 반영했다. 관제 창 비상설 · 지시 중계 없음 · 창마다 공유 메모리 쓰기 · 시험 세션 · 현황 칸이다.
- 스킬 두 개 · 현황판 · 현황 칸은 실제로 쓰는 중이다.
- 현황 칸 `--open` 은 Windows 에서만 검증했다.
- 현황 칸 MR 원천은 GitLab 또는 GitHub 다. GitHub 는 공개 레포 인증 없는 읽기만 실제로 돌려 봤다.
- v2 로 바꾸는 중이다. 설계와 순서는 [docs/design-v2.md](docs/design-v2.md) 에 있다.
  - 반영했다(1~3단계): 새 설정 꼴 · 레포 수 0개부터 여러 개까지 · 스킬 문서 나눔 · 유출 검사.
  - 반영했다(4~5단계): 트랙 종류 · 가닥 · git 에서 읽는 상태 · 요구 대조 · 결정 기록 · 「내 차례」.
  - 반영했다(6단계): 새 결정 알림 훅.
  - 아직 없다: 플러그인.
- 숫자(git 명령 약 22회 · 새 세션 약 88k 토큰)는 원래 환경의 실측값이다. 환경마다 다르다.

## 설치 절차

이 절차는 Claude 가 따라 한다. 사람이 따라 해도 된다.
파일 원본은 이 저장소의 파일이다. `SESSION-KIT.md` 만 받았으면, 그 안의 「파일 본문」 절 코드 블록을 쓴다.
이 절차는 레포가 web · api 둘인 작업공간을 예로 쓴다. 레포가 셋 이상이면, 짝 레포에 하는 단계를 레포마다 되풀이한다.

### 0. 전제

| 도구 | 필수 | 확인 명령 |
| - | - | - |
| Claude Code | 예 | `claude --version` |
| git | 예 | `git --version` |
| Node.js | 예 | `node --version` (검증은 v24 에서 했다) |
| herdr | 아니오 | `herdr --version`. 없으면 작업 세션 창을 사람이 연다 |
| glab | 아니오 | `glab --version`. GitLab 을 쓸 때만 필요하다. 없으면 현황 칸의 MR 칸이 `?` 다. GitHub 는 도구 없이 Node 로 읽는다 |
| graft | 아니오 | `graft --version`. 없으면 graft 단계를 건너뛴다 |

- 함께 다루는 레포들이 같은 폴더 아래에 형제로 있어야 한다. 이 묶음을 「작업공간」이라고 부른다.
- 워크트리도 같은 폴더에 `<레포 이름>-<접미사>` 꼴로 만든다.
- 왜: 현황판은 폴더 이름의 끝부분(접미사)으로 짝을 맺는다.

### 1. 이름을 정한다

1. 사용자에게 아래 값을 묻는다.
2. 답을 받으면, 이 절차의 자리표시를 그 값으로 읽는다.

| 자리표시 | 뜻 | 예 |
| - | - | - |
| `<작업공간>` | 작업공간 이름. 설정의 키다 | `myapp` |
| `<WORKSPACE>` | 레포들이 있는 폴더의 절대 경로 | `C:/work` · `/home/me/work` |
| `<app>-web` | FE 레포 폴더 이름. 관제 창을 여는 레포다 | `myapp-web` |
| `<app>-api` | BE 레포 폴더 이름 | `myapp-api` |

- 레포 이름이 `-web` · `-api` 로 끝나지 않아도 된다. 설정 값이 레포 폴더 이름과 같으면 된다.
- 경로는 슬래시(`/`)로 쓴다.

### 2. 기존 파일을 백업한다

1. 아래 「3. 파일을 복사한다」 표의 대상 경로를 하나씩 확인한다.
2. 같은 이름의 파일이 있으면, `~/.claude/backups/session-kit-<YYYYMMDD>/` 로 복사한다.
3. 아래 파일이 있으면, 같은 폴더로 복사한다.
   - 설정 파일 `~/.claude/session-kit/config.json`.
   - v1 의 설정 파일 `~/.claude/skills/control-session/session-kit.config.json`.
   - 원본 폴더마다 있는 `CLAUDE.local.md` 와 `.claude/settings.local.json`.
4. 백업한 파일 목록을 사용자에게 알린다.

### 3. 파일을 복사한다

| 키트 파일 | 대상 경로 | 필수 |
| - | - | - |
| `skills/control-session/SKILL.md` | `~/.claude/skills/control-session/SKILL.md` | 예 |
| `skills/control-session/TRACK_OPEN.md` | `~/.claude/skills/control-session/TRACK_OPEN.md` | 예 |
| `skills/control-session/TRACK_CLOSE.md` | `~/.claude/skills/control-session/TRACK_CLOSE.md` | 예 |
| `skills/control-session/TRACK_BOARD.md` | `~/.claude/skills/control-session/TRACK_BOARD.md` | 예 |
| `skills/control-session/DECISIONS.md` | `~/.claude/skills/control-session/DECISIONS.md` | 예 |
| `skills/control-session/settings.mjs` | `~/.claude/skills/control-session/settings.mjs` | 예 |
| `skills/control-session/settings.test.mjs` | `~/.claude/skills/control-session/settings.test.mjs` | 예 |
| `skills/control-session/paths.mjs` | `~/.claude/skills/control-session/paths.mjs` | 예 |
| `skills/control-session/track-state.mjs` | `~/.claude/skills/control-session/track-state.mjs` | 예 |
| `skills/control-session/track-state.test.mjs` | `~/.claude/skills/control-session/track-state.test.mjs` | 예 |
| `skills/control-session/my-turn.mjs` | `~/.claude/skills/control-session/my-turn.mjs` | 예 |
| `skills/control-session/my-turn.test.mjs` | `~/.claude/skills/control-session/my-turn.test.mjs` | 예 |
| `skills/control-session/decide.mjs` | `~/.claude/skills/control-session/decide.mjs` | 예 |
| `skills/control-session/decide.test.mjs` | `~/.claude/skills/control-session/decide.test.mjs` | 예 |
| `skills/control-session/new-decisions.mjs` | `~/.claude/skills/control-session/new-decisions.mjs` | 예 |
| `skills/control-session/new-decisions.test.mjs` | `~/.claude/skills/control-session/new-decisions.test.mjs` | 예 |
| `skills/control-session/pair-status.mjs` | `~/.claude/skills/control-session/pair-status.mjs` | 예 |
| `skills/control-session/pair-status.test.mjs` | `~/.claude/skills/control-session/pair-status.test.mjs` | 예 |
| `skills/control-session/session-kit.config.example.json` | `~/.claude/skills/control-session/session-kit.config.example.json` | 예 |
| `skills/control-session/track-board.mjs` | `~/.claude/skills/control-session/track-board.mjs` | 예 |
| `skills/control-session/track-board.test.mjs` | `~/.claude/skills/control-session/track-board.test.mjs` | 예 |
| `skills/control-session/find-cwd.ps1` | `~/.claude/skills/control-session/find-cwd.ps1` | 아니오(Windows 만) |
| `skills/work-session/SKILL.md` | `~/.claude/skills/work-session/SKILL.md` | 예 |
| `skills/work-session/PLAN_TRACK.md` | `~/.claude/skills/work-session/PLAN_TRACK.md` | 예 |
| `skills/work-session/TEST_SESSION.md` | `~/.claude/skills/work-session/TEST_SESSION.md` | 예 |
| `skills/work-session/MERGE.md` | `~/.claude/skills/work-session/MERGE.md` | 예 |
| `skills/work-session/PROGRESS_TEMPLATE.md` | `~/.claude/skills/work-session/PROGRESS_TEMPLATE.md` | 예 |
| `skills/work-session/PLAN_TEMPLATE.md` | `~/.claude/skills/work-session/PLAN_TEMPLATE.md` | 예 |
| `commands/pair-status.md` | `~/.claude/commands/pair-status.md` | 예 |
| `commands/track-board.md` | `~/.claude/commands/track-board.md` | 아니오(herdr 를 쓸 때) |

- 같은 이름의 커맨드가 `~/.claude/commands/` 에 이미 있으면, 덮어쓰기 전에 사용자에게 묻는다.
- 파일은 UTF-8(BOM 없음)로 쓴다.
- `find-cwd.ps1` 은 ASCII 그대로 둔다. 왜: Windows PowerShell 5.1 은 BOM 없는 `.ps1` 을 ANSI 로 읽는다.
- 한글이 든 파일은 셸 리다이렉션으로 쓰지 않는다. 파일 쓰기 도구로 쓴다.
- 왜: 셸에 따라 한글이 다른 인코딩으로 저장된다.

### 4. 설정 파일을 만든다

v1 을 쓰고 있었으면, 아래 「옛 설정에서 옮긴다」를 함께 본다.

1. `~/.claude/session-kit/config.json` 을 만든다. 폴더가 없으면, 먼저 만든다. 스킬 폴더에는 두지 않는다.
   - 파일이 이미 있으면, `workspaces` 에 항목 하나를 더한다. 다른 항목은 고치지 않는다.
2. 1단계 값으로 아래 꼴을 채운다.
   ```json
   {
     "workspaces": {
       "<작업공간>": {
         "root": "<WORKSPACE>",
         "repos": [
           { "name": "<app>-web", "side": "web" },
           { "name": "<app>-api", "side": "api" }
         ],
         "baseBranch": "develop",
         "streams": [{ "id": "orders", "title": "주문" }]
       }
     }
   }
   ```
   - `root` 는 레포들이 있는 폴더의 절대 경로다. 스크립트는 지금 폴더를 담은 `root` 의 작업공간을 고른다.
     - `root` 가 겹치면, 가장 안쪽을 고른다.
   - `repos` 에는 레포마다 항목 하나를 적는다. 첫 항목은 관제 창을 여는 레포다.
   - 레포가 없는 작업공간은 `repos` 에 `[]` 를 적는다.
   - `side` 는 출력에 쓰는 짧은 이름이다. 글자로 시작한다. 글자 · 숫자 · `-` · `_` 만 쓴다.
   - `name` 과 `side` 는 항목끼리 겹치지 않아야 한다.
   - `baseBranch` 는 작업 브랜치가 병합되는 브랜치다. 없으면 `develop` 이다.
   - `streams` 에는 가닥을 적는다. 사용자에게 오래 이어지는 업무 줄기가 무엇인지 묻는다.
     - 가닥은 트랙을 묶는 이름이다. 적은 순서가 우선순위다. 현황이 이 순서로 묶어 보인다.
     - `id` 는 진행 파일에 적는 짧은 이름이다. 빈칸 · 괄호 · 백틱 · `|` 를 쓰지 않는다. `title` 은 화면에 보이는 이름이다.
     - 가닥을 나누지 않으면, `streams` 를 뺀다.
3. 필요한 선택 키를 같은 작업공간 항목 안에 더한다.

   | 키 | 언제 적나 | 읽는 쪽 |
   | - | - | - |
   | `deployBranches` | 상태 줄에서 배포 브랜치에 들어갔는지 본다 | 현황 스크립트 |
   | `gitlab` | GitLab 의 MR 을 현황 칸에서 본다 | `track-board.mjs` |
   | `github` | GitHub 의 PR 을 현황 칸에서 본다 | `track-board.mjs` |
   | `homeRepo` | 진행 파일을 `repos` 의 첫 레포가 아닌 레포에 둔다 | 세션(Claude) |
   | `riskCommand` | 병합 전에 커밋 위험도를 판정하는 명령이 있다 | 세션(Claude) |

   - `deployBranches` 는 브랜치 이름 목록이다. 예: `["stage", "production"]`.
   - 세션이 읽는 키의 쓰임은 [control-session](skills/control-session/SKILL.md) 「세션이 읽는 키」 절이다.
   - GitLab 을 쓰면, 사용자에게 GitLab 호스트와 레포마다의 프로젝트 id 를 묻는다. `projects` 의 키는 `side` 값이다.
     ```json
     "gitlab": { "host": "<gitlab 호스트>", "projects": { "web": <web 프로젝트 id>, "api": <api 프로젝트 id> } }
     ```
   - 프로젝트 id 자리에 URL 인코딩한 경로(예: `"group%2Fmyapp-web"`)를 써도 된다.
   - `glab` 은 그 호스트에 로그인돼 있어야 한다(`glab auth status`).
   - GitHub 를 쓰면, 사용자에게 레포마다의 `<owner>/<repo>` 를 묻는다. `repos` 의 키는 `side` 값이다.
     ```json
     "github": { "repos": { "web": "<owner>/<web 레포>", "api": "<owner>/<api 레포>" } }
     ```
   - `gitlab` 과 `github` 는 한 작업공간에 함께 적지 않는다. 함께 적으면 현황 칸이 `ERROR: settings` 로 끝난다.
   - 비공개 레포이면, 환경 변수 `GITHUB_TOKEN` 에 읽기 권한 토큰을 둔다. 공개 레포는 토큰 없이 읽힌다.
   - 토큰 값은 설정 파일과 대화에 적지 않는다. 사용자가 환경 변수로 직접 넣는다.
4. `<WORKSPACE>` 아래 폴더에서 현황판을 1회 실행한다.
   ```
   node ~/.claude/skills/control-session/pair-status.mjs
   ```
   - 다른 폴더에서 실행하면, 명령 끝에 `--workspace <작업공간>` 을 붙인다.
5. 결과를 판정한다.
   - 종료코드 0 이고 첫 줄이 `내 차례` 로 시작하면, 통과다. 그 아래에 `pair status` 줄이 있다.
   - `repos` 가 `[]` 이면, `pair status` 줄 대신 `레포 없음` 줄이 있다.
   - 종료코드 1 이면, `ERROR:` 줄을 읽고 경로와 이름을 고친다.
     - 첫 줄이 `내 차례` 로 시작하면, `ERROR:` 줄의 쪽만 실패했다. 그 레포의 폴더 이름을 확인한다.
     - 첫 줄이 `ERROR:` 이면, 설정이 틀렸거나 지금 폴더가 작업공간 밖이다.
6. 테스트를 1회 실행한다.
   ```
   node --test ~/.claude/skills/control-session/pair-status.test.mjs ~/.claude/skills/control-session/track-board.test.mjs ~/.claude/skills/control-session/settings.test.mjs ~/.claude/skills/control-session/track-state.test.mjs ~/.claude/skills/control-session/my-turn.test.mjs ~/.claude/skills/control-session/decide.test.mjs ~/.claude/skills/control-session/new-decisions.test.mjs
   ```
   - 종료코드 0 이고 `fail 0` 이면, 통과다.
   - 출력을 파이프로 넘기지 않는다. 종료코드가 가려진다.
   - 여러 시험이 임시 폴더에 git 레포와 설정 파일을 만든다. 원격이나 네트워크는 쓰지 않는다.
7. 현황 칸을 1회 실행한다. 폴더와 `--workspace` 는 4 단계와 같다.
   ```
   node ~/.claude/skills/control-session/track-board.mjs
   ```
   - 종료코드 0 이고 첫 줄이 `track-board` 로 시작하면, 통과다. `repos` 가 `[]` 이고 트랙이 없으면, `레포 없음` 줄이 통과다.
   - `gitlab` 키를 넣었는데 MR 칸이 모두 `?` 이고 머리 줄에 `FAILED` 가 있으면, `glab` 로그인과 프로젝트 id 를 확인한다.
   - `github` 키를 넣었는데 머리 줄에 `FAILED` 가 있으면, `<owner>/<repo>` 철자를 확인한다. 비공개 레포이면 `GITHUB_TOKEN` 을 확인한다.

- 설정 파일을 다른 자리에 두려면, 환경 변수 `SESSION_KIT_CONFIG` 에 그 경로를 준다.
  - 모든 트랙의 결정 기록과 워크트리 없는 트랙의 진행 파일은 설정 파일 옆 `<작업공간>/tracks/` 에 있다. 그 폴더도 함께 옮긴다.

#### 알림 훅을 건다

이 훅은 다른 창이 적은 질문과 결정을 그 트랙의 창에 알린다. 창에 입력이 있을 때 한 번 알린다.

1. `~/.claude/settings.json` 을 2단계의 백업 폴더로 복사한다. 파일이 없으면, 새로 만든다.
2. `hooks.UserPromptSubmit` 에 아래 항목을 더한다.
   ```json
   {
     "hooks": {
       "UserPromptSubmit": [
         { "hooks": [{ "type": "command", "command": "node", "args": ["<HOME>/.claude/skills/control-session/new-decisions.mjs"], "timeout": 10 }] }
       ]
     }
   }
   ```
   - `<HOME>` 은 홈 폴더의 절대 경로다. `~` 를 쓰지 않는다. 왜: `args` 를 쓰면 셸을 거치지 않아 `~` 가 풀리지 않는다.
   - `hooks` 나 `UserPromptSubmit` 이 이미 있으면, 그 안에 더한다. 이미 있는 항목은 지우지 않는다.
   - 이 훅이 이미 걸려 있으면, 다시 더하지 않는다. 항목 하나가 모든 작업공간을 맡는다.
   - 자동 모드에서 Claude 가 이 파일을 고치지 못하면, 사용자에게 붙여 넣을 내용을 보인다.
3. 사용자가 워크트리 폴더에서 새 창을 열고 한 번 입력한다. 워크트리가 아직 없으면, 첫 트랙을 연 뒤에 한다.
4. 설정 파일 옆 `<작업공간>/seen/` 을 본다.
   - 새 파일에 `"how":"start"` 가 든 줄이 있으면, 통과다.
   - 파일이 없으면, `claude --debug` 로 창을 다시 열고 한 번 입력한다. `~/.claude/debug/<세션 id>.txt` 에서 훅의 오류를 읽는다.

- 새로 연 창에는 바로 적용된다. 이미 열린 창에 적용되지 않으면, 그 창을 다시 연다.

#### 옛 설정에서 옮긴다

v1 을 쓰던 환경에서만 한다. 스크립트는 옛 꼴을 읽지 않는다. 옛 꼴을 만나면, 새 꼴을 알리고 실패한다.

| v1 | 새 자리 |
| - | - |
| 파일 `~/.claude/skills/control-session/session-kit.config.json` | 파일 `~/.claude/session-kit/config.json` |
| `workspace` | 작업공간 항목의 `root` |
| `feRepo` | `repos` 항목 `{ "name": "<옛 값>", "side": "web" }` |
| `beRepo` | `repos` 항목 `{ "name": "<옛 값>", "side": "api" }` |
| `baseBranch` · `gitlab` · `github` | 작업공간 항목 안. 값은 그대로다 |
| 환경 변수 `SESSION_KIT_WORKSPACE` · `SESSION_KIT_FE_REPO` · `SESSION_KIT_BE_REPO` | 없다. 값을 위 세 키의 새 자리로 옮긴다 |

1. 위 표대로 새 설정 파일을 만든다.
2. 셸 설정에서 옛 환경 변수 3개를 지운다.
   - `SESSION_KIT_CONFIG` 를 쓰고 있었으면, 그 파일도 새 꼴로 고친다.
3. 위 4 · 5 단계로 현황판이 도는지 확인한다.
4. 옛 설정 파일을 지운다. 2단계의 백업이 있는지 먼저 확인한다.
5. v1 의 위임 상기 훅(`sibling-read-nudge`)을 걸었으면, 훅을 뺀다. 이 훅은 효과가 없어 키트에서 지웠다.
   1. 관제 창을 여는 레포의 `.claude/settings.local.json` 에서 그 훅 항목을 지운다.
   2. `~/.claude/hooks/sibling-read-nudge.cjs` 와 `sibling-read-nudge.test.cjs` 를 지운다.
   - 왜: 파일을 먼저 지우면, 남은 훅 항목이 없는 파일을 부른다.

### 5. CLAUDE.local.md 에 트랙 제안 절을 넣는다

1. `snippets/CLAUDE.local.track-proposal.md` 를 연다.
2. `<app>-web` · `<app>-api` 를 1단계 값으로 바꾼다. 레포 수가 다르면, 파일 머리 주석대로 이름을 빼거나 더한다.
3. 파일 머리 주석은 빼고, `## 트랙 제안` 절을 `<WORKSPACE>/<app>-web/CLAUDE.local.md` 끝에 붙인다.
   - 「api 원본에만」 블록은 이 파일에 넣지 않는다.
4. 같은 절을 `<WORKSPACE>/<app>-api/CLAUDE.local.md` 끝에 붙인다.
   - 「api 원본에만」 블록의 두 줄을 넣는다. 블록 표시 주석은 뺀다.
   - 레포가 셋 이상이면, 나머지 레포마다 이 단계를 되풀이한다.
5. 파일이 없으면, 새로 만든다.
6. 각 레포에서 `git check-ignore CLAUDE.local.md` 를 실행한다.
   - 종료코드가 0 이 아니면, `.git/info/exclude` 에 `/CLAUDE.local.md` 줄을 더한다.
   - 왜: 이 파일은 개인 설정이다. 팀 레포에 커밋하지 않는다.

### 6. (선택) 이어받기 명령에 워크트리 분기를 넣는다

이어받기 명령(예: `~/.claude/commands/handoff.md`)이 없으면, 이 단계를 건너뛴다.

1. `snippets/handoff-worktree-branch.md` 의 `<app>-web` · `<app>-api` 를 1단계 값으로 바꾼다.
2. 머리 주석은 빼고, 그 절을 이어받기 명령의 첫 단계 앞에 넣는다.

### 7. (선택) graft 를 쓰면 무시 목록을 더한다

graft 를 쓰지 않으면, 이 단계를 건너뛴다.

1. 원본 레포마다 `.git/info/exclude` 를 연다.
2. 아래 세 줄이 없으면 더한다.
   ```
   /.mcp.json
   /.claude/skills/graft/
   /.ignore
   ```
- 이 파일은 모든 워크트리가 함께 쓴다. 레포마다 한 번만 한다.
- 워크트리마다 하는 stamp 복사와 그래프 만들기는 [TRACK_OPEN.md](skills/control-session/TRACK_OPEN.md) 「트랙 개설」 6 단계가 한다.

#### (선택) 교정 기록 파일을 만든다

교정 기록은 사용자가 Claude 의 「확인 없이 넘김」을 바로잡은 일을 모은 파일이다.
쓰지 않으면, 이 절을 건너뛴다. 파일이 없으면, 세션은 이 기록을 하지 않는다.

1. `~/.claude/corrections-log.md` 를 아래 내용으로 만든다. 파일이 이미 있으면, 덮어쓰지 않는다.
   ```markdown
   # 교정 기록

   - 사건마다 표 끝에 한 줄을 덧붙인다. 칸 순서는 표를 따른다.
   - 날짜 · 레포/브랜치 · 근거 칸은 꼭 채운다.
   - 재료는 이번 창에서 사용자가 바로잡은 발화뿐이다. 추정으로 채우지 않는다.
   - 「근거」 칸에는 사용자 발화의 첫 구절이나 커밋 sha 를 쓴다.
   - 같은 「날짜 · 레포/브랜치 · 근거」 줄이 있으면, 덧붙이지 않는다.
   - Edit 도구로만 덧붙인다. Edit 이 실패하면, 파일을 다시 읽고 자기 줄만 다시 덧붙인다.
   - 덧붙인 뒤 그 줄을 1회 다시 읽는다. 깨진 음절과 오타가 없는지 본다.

   | 날짜 | 레포/브랜치 | 무엇을 바로잡았나 | 근거 |
   | - | - | - | - |
   ```
2. 사용자는 이 파일을 가끔 훑는다. 같은 꼴이 반복되면, 막을 수단을 만든다.

### 8. 동작을 확인한다

1. 사용자가 `<WORKSPACE>/<app>-web` 에서 새 Claude Code 세션을 연다.
2. 사용자가 「세션 현황」이라고 입력한다.
3. 결과를 판정한다.
   - control-session 스킬이 불리고, 「내 차례」와 플래그 행 표나 `OK` 개수가 나오면 통과다.
   - 스킬이 불리지 않으면, `~/.claude/skills/control-session/SKILL.md` 자리와 머리(`name`)를 확인한다.
4. 워크트리 폴더에서 연 세션에 「작업 세션 시작」을 입력하면, work-session 스킬이 불린다.
5. 작업공간 안의 아무 창에서 `/pair-status` 를 입력하면, 현황 보고가 나온다.
   - 커맨드가 없다고 나오면, `~/.claude/commands/pair-status.md` 자리를 확인한다.

### 9. 되돌린다

1. 알림 훅을 걸었으면, `~/.claude/settings.json` 에서 그 훅 항목만 지운다.
   - 왜: 파일을 먼저 지우면, 남은 훅 항목이 없는 파일을 부른다.
2. 3단계에서 복사한 파일(스킬 · 커맨드)과 4단계 설정 파일을 지운다.
   - 현황 칸이 떠 있으면, 먼저 그 칸에서 Ctrl+C 로 끈다.
   - 설정 파일에 다른 작업공간이 있으면, 이번에 더한 항목만 지운다.
   - `~/.claude/session-kit/denylist.txt` 는 지우지 않는다. 아래 유출 검사가 쓴다.
   - `~/.claude/session-kit/<작업공간>/tracks/` 는 지우지 않는다. 모든 트랙의 결정 기록과 협의 · 단발 트랙의 진행 파일이 있다.
   - `~/.claude/session-kit/<작업공간>/seen/` 은 지워도 된다. 알림 훅이 창마다 본 기록을 적은 파일이다.
3. 2단계 백업이 있으면, 원래 자리로 복사한다.
   - `~/.claude/settings.json` 은 복사하지 않는다. 왜: 백업한 뒤에 바꾼 다른 설정이 사라진다.
4. 원본 폴더마다 `CLAUDE.local.md` 에서 `## 트랙 제안` 절을 지운다.
5. 6단계를 했으면, 이어받기 명령에서 「워크트리 분기」 절을 지운다.
6. 5 · 7단계에서 `.git/info/exclude` 에 더한 줄을 지운다.
7. 새 세션을 열어 「세션 현황」에 스킬이 불리지 않는지 확인한다.

- 이 절차는 워크트리 · 브랜치 · 진행 파일을 지우지 않는다. 그것들은 사용자가 정한다.

### 이 레포에 커밋할 때 — 유출 검사를 켠다

이 키트의 저장소에 커밋하는 사람만 한다. 키트를 쓰기만 하면, 이 절을 건너뛴다.
이 저장소는 공개다. 유출 검사는 회사 정보가 든 커밋과 푸시를 막는다.

1. `~/.claude/session-kit/denylist.txt` 를 만든다. 회사 · 제품 · 서버 이름을 한 줄에 하나씩 적는다.
   - `#` 으로 시작하는 줄은 주석이다.
   - 이 목록도 회사 정보다. 어느 저장소에도 커밋하지 않는다.
2. 저장소 루트에서 훅을 켠다. 클론마다 한 번 한다.
   ```
   git config core.hooksPath .githooks
   ```
3. 추적 파일 전체를 1회 검사한다.
   ```
   node scripts/leak-check.mjs --all
   ```
   - 종료코드 0 이면, 통과다. 1 이면, 걸린 줄이 있다. 2 이면, 검사하지 못했다.
   - 걸린 값은 출력하지 않는다. 출력에 나온 파일과 줄을 열어 고친다.

훅은 두 번 검사한다. IP · 메일 주소 · 내부 호스트 · 금지 낱말을 찾는다.

| 때 | 검사하는 것 |
| - | - |
| 커밋 전 | 스테이징한 내용과 커밋 메시지 |
| 푸시 전 | 원격에 없는 커밋의 내용 · 메시지 · 작성자 메일, 브랜치 · 태그 이름 |

- 왜: 병합과 `--no-verify` 는 커밋 검사를 거치지 않는다. 그래서 푸시 전에 다시 검사한다.
- 목록이 없거나 비었으면, 커밋과 푸시가 모두 막힌다.

아래는 막지 못한다. 사람이 직접 확인한다.

- 이미지 속 글자.
- `git push --no-verify` 로 한 푸시.
- 훅 파일이 없는 옛 브랜치에서 한 커밋과 푸시.
- `nas.local` 처럼 한 단계인 사내 이름. 금지 낱말 목록에 적으면 막는다.

## 파일 본문

각 블록의 내용을 그대로 「설치 자리」에 쓴다. 블록의 첫 줄과 끝 줄(울타리)은 넣지 않는다.

### `skills/control-session/SKILL.md`

설치 자리: ~/.claude/skills/control-session/SKILL.md

````markdown
---
name: control-session
description: 통합 세션(관제 창) 절차 — web 원본 창에서 필요할 때 열고 언제든 닫는다. 트랙 열기 · 현황 · 정리 · 여러 트랙 판단을 맡고, 작업 세션에 지시를 중계하지 않는다. 레포들의 워크트리 짝 상태를 스크립트 1회로 읽고 플래그 행만 보고한다. 트랙 종류(코드 · 기획 · 협의 · 시험 · 단발) 고르기 · 승인 관문 · 인수 검증 · 닫기 전 기록도 맡는다. Use when 관제 창에서 트랙·작업 세션·기획 세션·시험 세션을 새로 열거나, 여러 트랙의 현황을 보고 정리·판단하거나, 관제 창을 닫기 전에 기록할 때. 트리거 — "통합 세션", "관제 세션", "관제 창", "닫기 전 기록", "세션 현황", "짝 상태", "워크트리 상태", "어느 브랜치에 뭐 있어", "기획 트랙 열기", "협의 트랙 열기", "단발 트랙 열기", "작업 세션 열어 줘", "<이름> 작업 세션 열어 줘", "기획 세션 열어 줘", "시험 세션 열어 줘", "브라우저 시험 해 줘". 쓰지 않는 때 — 워크트리 하나에서 트랙 하나를 맡아 시작·종료할 때(work-session), 현황 칸만 띄울 때(/track-board).
---

# 통합 세션 — 관제 창

통합 세션은 관제 창이다. web 원본 폴더(`<WORKSPACE>/<app>-web`)에서 연다.
관제 창은 트랙 열기 · 현황 · 정리 · 여러 트랙 판단을 한다.
작업 세션은 워크트리 하나에서 코드를 고친다. 작업 세션 절차는 [work-session](../work-session/SKILL.md) 이 정한다.
워크트리가 없는 트랙(협의 · 단발)은 관제 창이 직접 맡는다.

- 관제 창은 상설이 아니다. 필요할 때 열고, 일이 끝나면 닫는다.
  - 닫기 전에 아래 「닫기 전 기록」을 한다.
  - 상태를 대화에 들고 있지 않는다. 결정은 정한 즉시 아래 「결정 기록」대로 적는다.
  - 왜: 상태가 대화에만 있으면, 창을 닫을 수 없다.
- 관제 창은 작업 세션에 지시를 중계하지 않는다. 작업 세션을 열 때 첫 지시 하나만 보낸다.
  - 첫 지시는 [TRACK_OPEN.md](TRACK_OPEN.md) 「트랙 개설」 7 단계 10 이다.
  - 그 뒤에는 사용자가 작업 창과 직접 대화한다.
  - 왜: 통로가 둘이면, 관제 창의 보고가 낡는다.
- 작업 창은 관제를 하지 않는다. 현황은 `/pair-status` 커맨드로 보기만 한다.

역할: 사용자가 결재한다. 작업 세션은 코드 트랙이나 기획 트랙 하나를 맡는다. 시험 세션은 커밋 없는 시험 하나를 맡는다.

## 딸린 파일 — 할 일을 하기 전에 읽는다

| 할 일 | 먼저 끝까지 읽을 파일 |
| - | - |
| 어느 종류든 트랙을 연다. 있는 워크트리에서 세션을 연다 | [TRACK_OPEN.md](TRACK_OPEN.md) |
| 트랙을 닫는다. 시험 워크트리를 지운다. 남은 폴더를 지운다 | [TRACK_CLOSE.md](TRACK_CLOSE.md) |
| 질문이나 결정을 적는다. 결정 기록을 진행 파일에 옮긴다 | [DECISIONS.md](DECISIONS.md) |
| `track-board.mjs` 를 직접 실행한다. 현황 칸의 표나 상태, 현황 출력의 세부를 설명한다 | [TRACK_BOARD.md](TRACK_BOARD.md) |

- 이 파일들은 `~/.claude/skills/control-session/` 에 있다.
- 현황 칸을 띄우기만 하면, `/track-board` 를 부른다.
- 어기면 사고가 나는 규칙은 이 본문에 있다. 딸린 파일에는 그 일의 단계가 있다.
  - 왜: 링크로만 가리킨 규칙은 45개 세션 중 0개가 열었다. 본문에 둔 규칙은 24개 중 23개가 지켰다.

## 이름과 설정

| 자리표시 | 뜻 | 값의 자리 |
| - | - | - |
| `<WORKSPACE>` | 레포와 모든 워크트리가 있는 폴더 | 설정 `root` |
| `<app>-web` | FE 레포 폴더 이름. 이 레포를 web 쪽이라고 부른다 | 설정 `repos` 에서 `side` 가 `web` 인 항목의 `name` |
| `<app>-api` | BE 레포 폴더 이름. 이 레포를 api 쪽이라고 부른다 | 설정 `repos` 에서 `side` 가 `api` 인 항목의 `name` |
| `<접미사>` | 워크트리 폴더 이름의 끝부분. 짝을 맺는 열쇠다 | 폴더 이름 `<app>-web-<접미사>` · `<app>-api-<접미사>` |
| `<기본 브랜치>` | 작업 브랜치가 병합되는 브랜치 | 설정 `baseBranch`. 없으면 `develop` |
| `<홈 레포>` | 진행 파일을 두는 레포 | 설정 `homeRepo`. 없으면 `repos` 의 첫 항목 |
| `<작업공간>` | 함께 다루는 레포 묶음의 이름 | 설정 `workspaces` 의 키 |
| `<기록 폴더>` | 모든 트랙의 결정 기록과, 워크트리가 없는 트랙의 진행 파일을 두는 폴더 | 설정 파일 옆의 `<작업공간>/tracks`. 기본은 `~/.claude/session-kit/<작업공간>/tracks` |

- 가닥은 오래 이어지는 업무 줄기다. 트랙을 묶는 이름이다. 설정 `streams` 에 적은 순서가 우선순위다.
- 원본 폴더는 `<WORKSPACE>/<app>-web` 과 `<WORKSPACE>/<app>-api` 다. 워크트리가 아닌 첫 체크아웃이다.
- 「herdr 작업공간」은 herdr 사이드바의 항목이다. 「작업공간」과 다르다.
- 이 문서와 딸린 파일은 레포가 web · api 둘인 작업공간을 예로 쓴다. 레포 수가 다르면, 아래처럼 읽는다.
  - 레포가 없으면, web 원본 폴더를 `root` 폴더로 읽는다. 여는 트랙은 협의 · 단발뿐이다.
  - `web` 은 설정 `repos` 의 첫 레포로 읽는다. `api` 는 나머지 레포로 읽는다.
  - 레포가 하나이면, 짝 레포에 하는 단계를 건너뛴다.
  - 레포가 셋 이상이면, 짝 레포에 하는 단계를 레포마다 되풀이한다.

### 설정 파일

설정 파일은 `~/.claude/session-kit/config.json` 이다. 환경 변수 `SESSION_KIT_CONFIG` 가 있으면, 그 경로다.
꼴은 예시 파일 `session-kit.config.example.json` 에 있다. 키의 뜻은 키트 저장소 `INSTALL.md` 「4. 설정 파일을 만든다」 절이다.

- 배포 브랜치(설정 `deployBranches`)로 가는 병합은 사용자가 지시할 때만 한다.
  - `deployBranches` 가 없어도 같다. `<기본 브랜치>` 밖의 병합은 모두 지시를 기다린다.
- 스크립트는 지금 폴더를 담은 `root` 로 작업공간을 고른다.
  - 다른 작업공간을 보거나 `root` 밖에서 실행하면, `--workspace <이름>` 을 붙인다. 같은 `root` 가 둘이어도 붙인다.

### 세션이 읽는 키

아래 키는 스크립트가 읽지 않는다. 세션(Claude)이 설정 파일을 열어 읽는다. 모두 선택이다.

| 키 | 값의 예 | 쓰임 | 없을 때 |
| - | - | - | - |
| `homeRepo` | `"myapp-api"` | 진행 파일을 두는 레포를 정한다. 값은 `repos` 의 `name` 하나다 | `repos` 의 첫 항목 |
| `riskCommand` | `"<명령>"` | 병합 전에 커밋의 위험도를 판정한다. 규약은 [MERGE.md](../work-session/MERGE.md) 「등급 명령」 절이다 | 병합할 때마다 사용자에게 묻는다. `null` 도 같다 |

진행 파일 자리는 [TRACK_OPEN.md](TRACK_OPEN.md) 「트랙 개설」 1 단계가 정한다. 워크트리가 없는 트랙이면, `<기록 폴더>/<트랙>.progress.md` 다.

## 결정 기록

트랙의 질문과 결정은 `decide.mjs` 로 적는다. 처음 쓰기 전에 [DECISIONS.md](DECISIONS.md) 를 끝까지 읽는다.

```
node ~/.claude/skills/control-session/decide.mjs add <트랙> '<결정>'
```

- 정한 즉시 그 트랙의 이름으로 `add` 를 쓴다. 작업 세션은 이 기록으로 결정을 받는다.
- 답을 기다리며 일이 막히면, `ask` 로 적은 뒤 묻는다. 답이 오면, `answer` 로 적는다.
- `answer` 는 사용자나 상대가 실제로 답했을 때만 쓴다. 짐작한 답을 적지 않는다.
- 서브에이전트는 `decide.mjs` 를 쓰지 않는다. 결정 거리를 보고하면, 통합 세션이 바로 적는다.
- 비밀값과 개인정보는 가리고 적는다. 왜: `export` 가 레포에 커밋되는 파일로 옮긴다.
- 본문은 작은따옴표로 감싼다. 왜: 큰따옴표 안의 백틱과 `$` 는 셸이 실행한다.

## 시작 절차

1. 세션 작업 폴더가 web 원본 폴더(`<WORKSPACE>/<app>-web`, 워크트리 아님)인지 확인한다.
   - 다른 폴더이면, 사용자에게 web 원본 폴더에서 다시 열라고 알린다.
   - 왜(추론): Claude Code 자동 메모리 폴더 이름이 작업 폴더 경로에서 나온다. 워크트리 폴더의 세션은 이 메모리를 싣지 않을 수 있다.
2. 스크립트를 1회 실행한다.
   ```
   node ~/.claude/skills/control-session/pair-status.mjs
   ```
   - 종료코드가 1 이면, `ERROR:` 줄을 사용자에게 그대로 보인다.
     - 첫 줄이 `내 차례` 로 시작하면, 계속한다. 읽지 못한 쪽이나 트랙은 모른다고 보고한다.
     - 첫 줄이 다르면, 절차를 멈춘다. 설정이 틀렸거나 지금 폴더가 작업공간 밖이다.
   - 출력에 `레포 없음 (작업공간 <이름>)` 이 있으면, 그 줄을 보고한다. 4 · 6 단계를 건너뛴다.
3. 「내 차례」를 맨 먼저 보고한다. 사용자가 할 일이다.
   - 항목을 빼거나 순서를 바꾸지 않는다.
   - 그다음에 「상대 답 대기」 줄과 「못 읽음」 줄을 보고한다.
   - `내 차례 없음 (못 읽은 것 있음)` 이면, 할 일이 없다고 말하지 않는다.
   - 사용자가 질문에 답하면, 통합 세션이 그 트랙의 이름으로 `answer` 를 쓴다.
4. 플래그가 있는 행과 상태가 `병합됨` 인 행만 표로 보고한다.
   - 표 칸: 접미사 · web 브랜치 · api 브랜치 · 상태 · 플래그 · 뜻.
   - 나머지 행은 개수만 적는다.
   - 할 말은 「출력 읽는 법」의 「상태 줄」 표에서 고른다. `fetched` 시각을 함께 적는다.
   - 「남은 브랜치」 줄이 있으면, 브랜치 이름을 보고한다.
5. `progress:` 줄을 읽고 트랙 진행을 보고한다. 워크트리 없는 트랙도 넣는다.
   - 줄마다 접미사 · 파일 이름 · 완료/전체 · 막힘 건수를 적는다.
   - `==` 줄이 있으면, 가닥 순서대로 묶어 적는다. 적은 순서가 우선순위다.
   - 막힘이 1건 이상이면, 그 트랙을 먼저 적는다.
   - 협의가 아닌 트랙의 `track:` 줄 기한이 지났으면, 그 트랙과 기한을 적는다. 협의는 「내 차례」에 나온다.
   - 막힘 사유가 필요하면, 서브에이전트가 그 진행 파일의 「막힘」 절을 요약한다.
   - `unparsed` 줄은 표 형식이 다르다고 적는다.
6. `HERDR_ENV=1` 이면, `herdr agent list` 와 `herdr tab list` 를 1회씩 실행한다.
   - `HERDR_ENV` 가 없으면, 이 단계를 건너뛴다.
   - 출력은 JSON 이다. 세션 목록은 `.result.agents` 에 있다.
   - `cwd` 가 레포 폴더(`<app>-web*` · `<app>-api*`)인 행만 쓴다.
   - 이 창의 행은 표에서 뺀다. `pane_id` 가 `HERDR_PANE_ID` 와 같거나, `agent_session.value` 가 이 세션 ID 와 같다.
   - 표로 보고한다. 표 칸: 탭 이름 · 폴더 · 상태(`agent_status`).
   - 탭 이름은 `herdr tab list` 에서 `tab_id` 가 같은 행의 `label` 이다(2026-12-03 실측).
   - 세션 제목(`terminal_title_stripped`)을 탭 이름으로 보고하지 않는다.
   - 왜: 세션 제목은 Claude 가 스스로 붙인다. 사용자가 보는 사이드바에는 없다.
   - 원본 폴더(`<app>-web` · `<app>-api`)의 `working` 세션이 2개 이상이면, 「원본 창 여러 개」 경고를 낸다. 이 창도 센다.

완료 기준: 「내 차례」 · 「상대 답 대기」 · 「못 읽음」 줄이 보고 맨 앞에 있다.
플래그 행 · `병합됨` 행 · `progress:` 줄 · `ERROR:` 줄도 하나도 빠짐없이 있다.
`HERDR_ENV=1` 이면, 세션 표와 경고 여부도 보고에 있다.

## 트랙 개설

### 종류를 고른다

트랙을 열 때 종류를 하나 고른다. 종류가 끝 조건을 정한다.

| 종류 | 언제 고르나 | 워크트리 | 첫 지시 | 끝 조건 |
| - | - | - | - | - |
| 코드 | 레포에 커밋이 남는다. 무엇을 할지 정해졌다 | 레포마다 하나 | `작업 세션 시작` | 기본 브랜치에 병합했다. 모든 요구에 확인 결과가 있다 |
| 기획 | 요구사항이나 결정이 정해지지 않았다 | 주 레포에 하나. 접미사 `plan-<주제>` | `기획 트랙 시작` | 열린 질문이 0개다. 문서를 병합했다. 다음 트랙 목록이 있다 |
| 협의 | 다른 사람이나 팀의 답을 받아야 한다 | 없음 | 없음 | 상대의 답을 결정으로 적었다. 남은 질문이 0개다 |
| 시험 | 커밋 없이 시험만 한다 | 한 레포에 하나. detached(브랜치를 만들지 않는다). 접미사 `test-<주제>` | `시험 세션 시작` | 결과를 진행 파일에 적었다 |
| 단발 | 레포에 커밋하지 않는 산출물 하나를 만든다 | 없음 | 없음 | 산출물의 위치를 적었다 |

- 협의 · 단발 트랙은 지금 창에서 일한다. 열지 묻지 않는다. 기록을 만든 뒤 한 줄로 알린다.
- 이 창에서 바로 끝나는 질문 · 조사는 트랙을 열지 않는다.
- 트랙마다 가닥 하나를 적는다. 설정 `streams` 의 `id` 에서 고른다.
  - 맞는 가닥이 없으면, 비운다.

### 연다

실행: 백그라운드 서브에이전트

아래 절은 모두 [TRACK_OPEN.md](TRACK_OPEN.md) 에 있다.

| 할 일 | 그 파일의 절 | 통합 세션이 위임 전에 읽을 곳 |
| - | - | - |
| 코드 트랙을 연다 | 「트랙 개설」 | 1 단계와 3~5 단계(자리 · 메타 행 · 요구 표). 기획 문서가 있으면, 「승인 관문」을 먼저 한다 |
| 기획 트랙을 연다 | 「기획 트랙 개설」 | 1 · 3 단계(문서 레포 · 폴더 · 요청 원문)와 「트랙 개설」 3 · 4 단계 |
| 협의 · 단발 트랙을 연다 | 「협의 · 단발 트랙 개설」 | 위임하지 않는다. 통합 세션이 그 절을 읽고 직접 한다 |
| 시험 세션을 연다 | 「시험 세션 개설」 | 1~4 단계(여는 기준 · 레포 · 시험할 커밋 · 메타 행 · 케이스)와 「트랙 개설」 3 · 4 단계 |
| 있는 워크트리에서 작업 세션을 연다 | 「기존 워크트리에서 작업 세션 열기」 | 없음 |

1. 표에서 할 일을 고른다. 「읽을 곳」이 있으면, 위임 전에 읽는다.
2. 위임 프롬프트에 그 파일의 절대 경로와 절 이름을 적는다.
3. 「읽을 곳」의 단계가 정하라는 값을 위임 프롬프트에 적는다. 모르는 값은 위임 전에 사용자에게 묻는다.
   - 요청 원문은 어느 종류든 위임 프롬프트에 그대로 넣는다. 비밀값과 개인정보만 가린다.
   - 왜(추론): 백그라운드 서브에이전트는 사용자의 말을 모른다. 사용자에게 묻지도 못한다.
4. 위임 프롬프트에 「시작 전에 그 파일을 끝까지 읽는다」를 적는다.
5. 통합 세션이 직접 하면, 시작 전에 그 파일을 끝까지 읽는다.
6. 결과 보고가 오면, 그 절 끝의 「완료 기준」을 읽는다.
   - 항목이 보고에 모두 있는지 본다. 없으면, 열었다고 알리지 않는다.
7. 여는 대화에서 이미 정한 것이 있으면, 통합 세션이 그 트랙의 이름으로 `add` 를 쓴다.
   - 왜: 트랙이 생기기 전에는 스크립트가 그 이름을 거절한다.

### 열 때 꼭 지킬 줄

위임하면, 이 목록을 위임 프롬프트에 옮긴다.

- 기획 문서에 열린 질문이 있으면, 코드 트랙을 열지 않는다. 사용자가 예외를 승인하면 연다.
- 서브에이전트는 `decide.mjs` 를 쓰지 않는다. 결정 거리는 보고한다.
- 워크트리는 사용자 승인을 받고 만든다.
- 사용자의 말을 요구(R)로 나눠 진행 파일 「완료 기준」 절에만 적는다. 원문도 그 절에 남긴다.
  - 원문의 비밀값과 개인정보는 가린다. 왜: 진행 파일은 레포에 커밋된다.
  - 요구마다 확인 방법을 적는다. 검증 명령이나 `사용자` 다.
  - 기획이면, 요청 원문만 적는다. 시험이면, 원문과 요구 한 행만 적는다.
- 요구 표는 워크트리 승인을 물을 때 함께 보인다. 빠진 요구가 있는지 그때 한 번만 묻는다.
  - 따로 승인을 받지 않는다. 이미 승인받았거나 워크트리가 없는 트랙이면, 표만 보이고 계속한다.
- 그 워크트리에 `working` 세션이 있으면, 새 세션을 열지 않는다.
  - 왜(추론): 두 세션이 같은 워크트리를 동시에 고치게 된다.
- Claude 화면이 뜬 것을 확인하기 전에는 프롬프트를 보내지 않는다. `idle` 상태만으로 판정하지 않는다.
  - 왜: 2026-12-01 실측에서 먼저 보낸 프롬프트가 제출되지 않았다.
- 코드 트랙 접미사는 `plan-` · `test-` 로 시작하지 않는다.
  - 왜: 현황판이 그 행을 단일 레포 트랙으로 읽는다. 짝이 빠져도 알리지 않는다.
- 첫 지시는 폴더 접미사로 고른다. 있는 워크트리를 다시 열 때도 같다.
  - `plan-` 이면 `기획 트랙 시작`, `test-` 이면 `시험 세션 시작`, 그 밖이면 `작업 세션 시작` 이다.
- 첫 지시 뒤에는 그 세션에 프롬프트를 보내지 않는다.
- 시험 워크트리에는 브랜치를 만들지 않는다.
- 브라우저 시험 세션은 동시에 하나만 연다.
  - 왜(추론): 브라우저 연결은 하나다. 두 세션이 같은 브라우저를 조작하게 된다.

## 트랙 종료

아래 하나라도 맞으면, 먼저 [TRACK_CLOSE.md](TRACK_CLOSE.md) 의 그 절을 끝까지 읽는다.

| 언제 | 그 파일의 절 | 읽기 전에 하지 않는 일 |
| - | - | - |
| 어느 종류든 트랙을 닫는다 | 「트랙 종료 — 인수 검증」 | 트랙을 닫지 않는다 |
| 시험 세션이 끝났다 | 「시험 세션이 끝나면」 | 시험 워크트리를 지우지 않는다 |
| `git worktree remove` 뒤 폴더가 남았다 | 「워크트리 폴더가 지워지지 않을 때」 | 프로세스를 끄지 않는다 |

### 닫을 때 꼭 지킬 줄

위임하면, 이 목록을 위임 프롬프트에 옮긴다.

- 그 종류의 끝 조건(위 「종류를 고른다」 표)을 하나라도 채우지 못하면, 트랙을 닫지 않는다.
- 「완료 기준」에 결과가 빈 R 이 있으면, 트랙을 닫지 않는다. 사용자에게 그 R 번호와 이유를 보고한다.
- 열린 질문이 있으면, 트랙을 닫지 않는다. 통합 세션이 직접 `decide.mjs export` 를 돌려 마지막 줄로 확인한다.
- 닫은 트랙의 `<트랙>.decisions.md` 는 `<기록 폴더>/done/` 으로 옮긴다. 모든 종류가 같다.
  - 협의 · 단발 트랙은 진행 파일도 함께 옮긴다. 지우지 않는다. 왜: git 밖이라 되살릴 수 없다.
- 기획 문서에서 배정된 R 이 「완료 기준」에 없으면, 트랙을 닫지 않는다.
- 병합 여부는 스크립트의 `state:` 줄로 본다. 진행 파일이나 메모리의 글로 판정하지 않는다.
  - `병합됨 · 미커밋 있음` 이면, 남은 파일을 센다. 그 트랙의 진행 파일뿐일 때만 닫을 수 있다.
    - 다른 파일이 하나라도 있으면, 닫지 않는다. 파일 목록을 사용자에게 보인다.
    - 워크트리를 지우기 전에 그 진행 파일을 `<기록 폴더>/done/` 에 복사한다.
  - 상태가 `?` 이면, 사용자에게 병합했는지 한 번 묻는다.
- 기획 트랙의 확정 R 이 정본에 없고 그 R 을 옮길 트랙도 정해지지 않았으면, 트랙을 닫지 않는다.
- 시험 결과를 워크트리 밖으로 옮기기 전에는 시험 워크트리를 지우지 않는다.
  - 왜: 시험 진행 파일은 커밋되지 않는다. 워크트리와 함께 사라진다.
- 워크트리를 지우기 전에 남은 파일 목록을 사용자에게 보인다. 승인을 받은 뒤 지운다.
- 시험 결과를 옮길 때 개인정보를 가린다.
- 프로세스는 사용자가 끈다. 통합 세션은 종료 명령을 `!` 로 넘긴다.
  - 명령은 PID 와 명령줄로 함께 거른다.
  - 왜: PID 는 재사용된다. PID 만으로 끄면 다른 프로세스가 꺼질 수 있다.

## 세션 규칙

- 레포 상태는 스크립트 출력으로 판단한다.
  - 상태가 바뀌었을 수 있으면, 스크립트를 다시 실행한다.
- 통합 세션은 코드 · diff · 로그 본문을 읽지 않는다. 본문이 필요하면, 서브에이전트에 맡긴다.
  - 왜: 실측에서 비용 대부분이 세션 성장이었다. 서브에이전트 비용은 작았다.
- 통합 세션은 코드를 고치지 않는다. 고칠 일은 해당 워크트리의 작업 세션이나 서브에이전트에 넘긴다.
  - 왜(추론): 통합 세션이 고치면 작업 세션과 같은 워크트리를 동시에 쓰게 된다.
- 통합 세션은 판단 · 사용자 질문만 한다. 여러 단계 명령은 `run_in_background` 서브에이전트가 실행한다.
  - 예외: 협의 · 단발 트랙의 일은 통합 세션이 지금 창에서 직접 한다.
    - 파일을 많이 읽거나 고치는 부분은 서브에이전트에 맡긴다.
  - 여러 단계 명령: 워크트리가 있는 트랙 개설 · 기존 워크트리 세션 열기 · 워크트리/브랜치 정리 · 조사.
  - 서브에이전트를 띄운 뒤, 통합 세션은 바로 사용자에게 돌아온다.
  - 단일 읽기 명령은 직접 실행한다(예: `pair-status.mjs` 1회).
  - 절 머리의 `실행: 백그라운드 서브에이전트` 줄이 이 규칙의 대상 절을 표시한다.
  - 왜: 2026-12-03 통합 세션이 트랙 개설 · 정리를 직접 돌렸다. 그동안 사용자가 다음 일을 시키지 못했다.
- 승인이 필요한 단계이면, 통합 세션이 먼저 사용자 승인을 받는다.
  - 승인이 필요한 단계: 워크트리 생성 · 워크트리 삭제 · 원격 삭제 · herdr 작업공간 닫기.
  - 서브에이전트 프롬프트에 승인 범위를 적는다.
- 서브에이전트의 git 쓰기를 훅으로 막는 환경이면, 통합 세션이 git 쓰기를 실행한다.
  - 서브에이전트는 명령과 이유만 보고한다.
  - git 쓰기 단계: 워크트리 생성 · 삭제, 브랜치 생성 · 삭제, 커밋, 푸시, `<기본 브랜치>` MR · 병합.
- 커밋 · 푸시는 사용자 승인 뒤에 실행한다. 예외는 병합 직전의 진행 파일 하나다.
- `<기본 브랜치>` MR · 병합의 조건과 절차는 [work-session](../work-session/SKILL.md) 「기본 브랜치 병합」 절이다.
- 통합 세션은 브라우저 시험을 직접 돌리지 않는다. [TRACK_OPEN.md](TRACK_OPEN.md) 「시험 세션 개설」로 시험 세션을 연다.
  - 왜: 2026-12-01 통합 세션이 브라우저로 시험을 돌렸다. 화면 캡처가 대화에 쌓였다.
- 통합 세션은 브라우저 선택(deviceId)과 공유 환경 쓰기 승인을 대신 받지 않는다. 시험 세션이 사용자에게 직접 받는다.
- 짧은 읽기 확인과 여러 레포를 오가는 짧은 일은 서브에이전트에 맡긴다. 새 세션을 열지 않는다.
  - 왜: 새 작업 세션은 시작만으로 약 88k 토큰을 쓴다(2026-11-26 실측).
- 컨텍스트가 커지면, 「닫기 전 기록」을 하고 창을 닫는다. 필요할 때 새 관제 창을 연다.
  - 기준 값은 각자 정한다(예: 컨텍스트 150k 토큰을 넘으면).
- herdr 작업공간은 사용자가 트랙 개설이나 세션 열기를 승인했을 때만 만든다.
- 통합 세션이 만든 herdr 작업공간만 닫는다. 사용자가 닫으라고 할 때만 닫는다.
  - 닫기 명령: `herdr workspace close <workspace_id>`.
- 통합 세션이 만들지 않은 탭은 사용자 요청 없이 건드리지 않는다.
- herdr ID 는 JSON 응답에서 읽는다. 짐작하지 않는다.
- `blocked` 인 에이전트에는 답을 보내지 않는다. 사용자에게 먼저 묻는다.

## 닫기 전 기록

창을 닫기 전에 한다. 모든 창이 이 절을 따른다.
목표는 하나다. 다음 창이 대화 없이 파일만으로 이어받는다.
작업 세션은 [work-session](../work-session/SKILL.md) 「종료 절차」에서 이 절을 부른다.

1. 아래 네 가지를 기록 자리에 적는다.
   - 결정: 이번 창에서 정했는데 아직 적지 않은 것이다.
   - 대기 질문: 답을 기다리는데 아직 적지 않은 질문이다. 선택지를 함께 적는다.
   - 미완료 백그라운드 위임: 결과가 아직 오지 않은 서브에이전트 · 백그라운드 셸이다.
   - 교정 사건(선택): 사용자가 「확인 없이 넘김」을 바로잡은 일이다. 아래 4 단계로 적는다.
2. 미완료 백그라운드 위임마다 한 줄을 적는다. 칸: 맡긴 일 · 결과 자리(파일 경로) · 상태.
   - 결과 자리가 없으면, `결과 자리 없음` 을 쓴다. 다음 창이 그 일을 다시 맡긴다.
   - 파일을 고치는 위임이 도는 중이면, 창을 닫지 않는다. 끝난 뒤 1 단계부터 다시 한다.
3. 네 가지가 모두 없으면, 사용자에게 「기록할 것 없음」이라고 알리고 닫는다.
4. 교정 사건마다 `~/.claude/corrections-log.md` 끝에 한 줄을 덧붙인다.
   - 파일이 없으면, 이 단계를 건너뛴다. 알리지 않는다.
   - 파일이 있으면, [work-session](../work-session/SKILL.md) 「닫기 전 기록」의 규칙대로 적는다.

| 적을 것 | 관제 창 | 작업 세션 · 기획 트랙 · 시험 세션 |
| - | - | - |
| 결정 | 그 트랙의 이름으로 `add`. 트랙이 없는 일이면, 공유 메모리의 자기 토픽 파일 | `add` |
| 대기 질문 | 그 트랙의 이름으로 `ask`. 트랙이 없는 일이면, 공유 메모리의 자기 토픽 파일 | `ask` |
| 위임 | 공유 메모리의 자기 토픽 파일. 직접 맡은 협의 · 단발 트랙이면, 그 진행 파일 | 자기 진행 파일 「종료 요약」 `다음 확인 사항` |

- 관제 창은 작업 세션이 열린 트랙의 진행 파일을 고치지 않는다.
  - 왜(추론): 작업 세션과 같은 파일을 동시에 쓰게 된다. 결정 기록은 스크립트가 잠그므로 함께 써도 된다.

완료 기준: 네 가지마다 기록 자리에 줄이 있다. 또는 「기록할 것 없음」을 알렸다.
교정 사건은 줄을 덧붙였거나, 없다고 알렸거나, 기록 파일이 없어 건너뛰었으면 된다.

### 공유 메모리 쓰기

- 각 창이 공유 메모리에 쓴다. 통합 세션이 대신 옮기지 않는다. 왜: 그 일이 병목이었다.
- 고칠 수 있는 곳은 둘이다. 자기 토픽 파일과 `MEMORY.md` 의 자기 줄이다.
  - 자기 토픽 파일은 이 창의 트랙이나 판단을 다루는 파일이다. 없으면, 새로 만든다.
  - 새 토픽 파일을 만들면, `MEMORY.md` 에 그 파일의 줄 하나를 더한다.
- 다른 창의 토픽 파일과 `MEMORY.md` 줄은 고치지 않는다.
- 트랙에 대해서는 한 줄 요약과 다시 묻지 않을 결정만 남긴다.
  - 「푸시됨」 · 「병합됨」 같은 상태를 메모리와 진행 파일에 옮겨 적지 않는다. 상태는 스크립트가 git 에서 읽는다.
  - 예외: 시험 세션은 남길 사실을 적는다. 시험 진행 파일은 워크트리와 함께 사라진다.
- `MEMORY.md` 는 Edit 로만 고친다. Write 로 파일 전체를 다시 쓰지 않는다.
- Edit 이 실패하면, 파일을 다시 읽는다. 자기 줄만 다시 고친다.
- Edit 결과에 `modified on disk` 안내가 붙으면, 고친 내용이 앞뒤 줄에 기대는지 본다.
  - 기대면, 파일을 다시 읽어 고친 줄을 확인한다. 기대지 않으면, 그대로 둔다.
- 위치: `~/.claude/projects/` 아래 `memory/` 폴더다. 상위 폴더 이름은 web 원본 폴더 경로로 만든다.
  - 작업 세션도 이 폴더에 쓴다. 자기 워크트리 경로로 만든 메모리 폴더에 쓰지 않는다.

## 출력 읽는 법

`pair-status.mjs` 는 「내 차례」를 맨 위에 쓴다. 그다음 짝마다 아래 꼴을 쓴다.

```
내 차례 <n>건
  <트랙> · <할 일> · <기다린 날>: <내용>
상대 답 대기 <n>건
  <트랙> · Q<번호> → <상대> · <기다린 날>: <질문>
못 읽음: <트랙> (<까닭>)
pair status | ...
fetched: web <시각>, api <시각>
== <가닥>
<접미사> same=<Y|N|-> <플래그,...>
  track: <종류> · <가닥>
  web: <브랜치> <수정>/<추적 안 됨> <+ahead/-behind> <마지막 커밋 날짜>
    state: <상태> | <배포 브랜치> 포함 | <배포 브랜치> 미포함
    progress: <파일 이름> done <완료>/<전체>, doing <진행>, blocked <막힘>, waiting <대기>, decide <결정 대기>
  api: (같은 꼴)
<트랙> (워크트리 없음)
  track: 협의 · <가닥> | 상대 <상대> | 기한 <YYYY-MM-DD>
    progress: (같은 꼴)
== 가닥 없음
남은 브랜치 web: <브랜치>, <브랜치>
```

| 줄 | 읽는 법 |
| - | - |
| `내 차례` · `못 읽음` | 뜻과 할 일은 [TRACK_BOARD.md](TRACK_BOARD.md) 「내 차례」 절이다 |
| `fetched` | 레포마다 `origin` 의 기본 브랜치를 마지막으로 받은 시각이다. 스크립트는 fetch 하지 않는다. `-` 는 원격이 없다는 뜻이다. `?` 는 시각을 모른다는 뜻이다 |
| `==` | 가닥 이름이다. 설정 `streams` 가 있을 때만 그 순서로 나온다 |
| `track:` | 진행 파일 「메타」의 값이다. 원본 폴더에는 없다. 값이 `?` 이면, 「메타」를 고친다 |
| `state:` | git 에서 읽은 상태다. 아래 「상태 줄」 표로 읽는다. 원본 폴더에는 없다 |
| `progress:` | 진행 파일 「태스크」 표를 센 값이다. `unparsed` 는 표를 읽지 못했다는 뜻이다. `decide` 는 옛 방식의 결정 대기만 센다 |
| `(워크트리 없음)` | 협의 · 단발 트랙이다. 진행 파일만 있다 |
| 「남은 브랜치」 | 병합됐고 워크트리가 없는 로컬 브랜치다. 기본 브랜치와 배포 브랜치는 뺀다 |
| `ERROR: <쪽>: <이유>` | 그 쪽만 읽지 못했다. 쪽이 `tracks` 이면, 워크트리 없는 트랙을 읽지 못했다 |
| `레포 없음 (작업공간 <이름>)` | 작업공간에 레포가 없다. 워크트리 없는 트랙은 그 아래에 나온다 |

- 시험 워크트리는 detached 이고 진행 파일이 커밋 전이다. 그래서 `DETACHED` · `DIRTY` 는 정상이다.
- `same` · ahead/behind · `track:` · `progress:` 의 세부는 [TRACK_BOARD.md](TRACK_BOARD.md) 「pair-status 출력의 세부」 절이다.

### 상태 줄

세션은 상태를 추정하거나 다른 파일에 옮겨 적지 않는다.

| 상태 | 뜻 | 사용자에게 할 말 |
| - | - | - |
| `시작 전` | 브랜치 끝이 기본 브랜치에 들어 있다. 만든 커밋도 미커밋 변경도 없다 | 「아직 시작하지 않았다. 정리해도 잃을 커밋이 없다」 |
| `진행` | 기본 브랜치에 없는 커밋이나 미커밋 변경이 있다. 다른 작업 브랜치 위에 새로 만든 브랜치도 여기에 든다 | 「작업 중이다」 |
| `푸시됨` | 기본 브랜치에 없는 커밋을 모두 푸시했다. 미커밋 변경이 없다 | 「병합이 남았다」 |
| `병합됨 · 정리 필요` | 만든 커밋이 있고, 브랜치 끝이 기본 브랜치에 들어 있다. 미커밋 변경이 없다 | 「병합했다. 트랙을 닫고 정리할 수 있다」 |
| `병합됨 · 미커밋 있음` | 병합했지만 커밋하지 않은 변경이 남았다 | 「병합했지만 남은 변경이 있다」. 파일 목록을 보인다 |
| `-` | 브랜치가 없다(detached) | 시험 트랙이면 정상이다. 그 밖이면 detached 라고 알린다 |
| `?` | git 이 실패했거나 기본 브랜치가 없다. 또는 브랜치 기록(reflog)으로 병합했는지 가리지 못했다 | 「상태를 판정하지 못했다」. 추정한 값을 말하지 않는다. 「잃을 커밋이 있다」고 말하지 않는다 |

- 배포 브랜치의 `포함` 은 브랜치 끝이 그 브랜치에 들어 있다는 뜻이다. 배포가 끝났다는 뜻은 아니다.
  - 배포 브랜치 뒤가 `?` 이면(예: `stage ?`), 그 브랜치를 찾지 못했다. 설정 `deployBranches` 의 이름을 확인한다.
- 병합이 보이지 않으면, `fetched` 시각을 먼저 본다. 오래됐으면, `git fetch origin` 뒤에 다시 실행한다.
- 커밋을 합쳐서(squash) 병합하면, `병합됨` 이 나오지 않는다. 현황 칸의 상태로 확인한다. MR 원천이 없으면, 사용자에게 묻는다.

### 플래그 코드

플래그 뒤의 `:web` · `:api` 는 그 쪽에만 있다는 뜻이다. 태그가 없으면 모든 쪽이거나 행 단위 코드다.

| 코드 | 뜻과 판정 규칙 |
| - | - |
| `MISMATCH` | 짝의 브랜치 이름이 다르다. 브랜치가 있는 쪽이 둘 이상일 때만 본다 |
| `UNPAIRED` | 한쪽 레포에만 워크트리가 있다. `plan-` · `test-` 접미사에는 붙이지 않는다. `ERROR:` 줄에 레포가 있으면 나오지 않는다. 그 레포를 고친 뒤 다시 본다 |
| `MISSING` | 워크트리 폴더가 없거나 git 이 prunable 로 표시했다. 그 쪽의 다른 플래그는 계산하지 않는다 |
| `DETACHED` | HEAD 가 브랜치에 붙어 있지 않다. 그 쪽은 `UNPUSHED` · `BEHIND` 를 계산하지 않는다 |
| `DIRTY` | 미커밋 변경이 있다. 추적 안 됨 파일도 센다 |
| `UNPUSHED` | 푸시 안 된 커밋이 있을 수 있다. ahead 가 0 보다 크거나, upstream 이 없거나 사라졌다 |
| `BEHIND` | 로컬 upstream 보다 뒤처졌다 |
| `BLOCKED` | 진행 파일에 막힌 태스크가 있다. `unparsed` 파일은 세지 않는다 |
| `DECIDE` | `decide` 가 1 이상이다. `BLOCKED` 와 함께 붙는다 |
| `OK` | 위 코드가 하나도 없다 |

## 이 폴더의 파일을 고칠 때

고치기 전에 키트 저장소 `README.md` 의 「스킬 파일을 고칠 때」 절을 읽는다. 돌릴 시험과 함께 고칠 자리가 있다.
````

### `skills/control-session/TRACK_OPEN.md`

설치 자리: ~/.claude/skills/control-session/TRACK_OPEN.md

````markdown
# 트랙 · 세션 열기 — control-session 딸린 파일

[SKILL.md](SKILL.md) 의 「트랙 개설」이 이 파일을 부른다. 「시작 절차」 · 「결정 기록」 · 「세션 규칙」은 SKILL.md 에 있다.
시작 전에 SKILL.md 「열 때 꼭 지킬 줄」을 확인한다. 자리표시(`<app>-web` 등)의 뜻은 SKILL.md 「이름과 설정」 절이다.
종류를 아직 고르지 않았으면, SKILL.md 「종류를 고른다」 표에서 먼저 고른다.

| 종류 | 따를 절 |
| - | - |
| 코드 | 「트랙 개설」. 기획 문서가 있으면, 「승인 관문」을 먼저 한다 |
| 기획 | 「기획 트랙 개설」 |
| 협의 · 단발 | 「협의 · 단발 트랙 개설」 |
| 시험 | 「시험 세션 개설」 |

새 트랙의 이름(워크트리 접미사나 진행 파일 이름)은 결정 기록의 파일 이름이 된다. 어느 종류든 이름을 정할 때 아래를 지킨다.

- 다른 트랙의 이름과 겹치지 않게 정한다. 왜: 겹치면, 두 트랙의 결정이 섞인다.
- `<기록 폴더>` 에 끝난 트랙의 같은 이름 결정 기록이 남아 있으면, `done/` 으로 먼저 옮긴다.
  - 방법은 [TRACK_CLOSE.md](TRACK_CLOSE.md) 「결정 기록 옮기기」다. 왜: 새 트랙이 옛 결정을 잇는다.
  - 이미 있는 워크트리에서 작업 창만 다시 열 때는 옮기지 않는다. 그 기록은 그 트랙의 것이다.

## 승인 관문

실행: 통합 세션. 기획 문서가 있는 코드 트랙을 열기 전에 한다.

1. 기획 트랙에 열린 질문이 있는지 확인한다. 위에서부터 보고, 맞는 행을 모두 한다. 나온 수를 더한다.

   | 기획 트랙의 결정 | 확인하는 법 |
   | - | - |
   | 기획 문서에 표시 구역이 있다 | 서브에이전트가 `- Q` 로 시작하는 줄을 세어 보고한다. `- 없음` 이면 0개다 |
   | 기획 문서에 `상태` 칸이 있는 옛 결정 표가 있다 | 서브에이전트가 표에서 `대기` 인 D 를 세어 보고한다 |
   | `<기록 폴더>/<기획 트랙>.decisions.md` 가 있다 | `pair-status.mjs` 를 1회 실행한다. 「내 차례」와 「상대 답 대기」에서 그 트랙의 질문을 센다 |
   | `<기록 폴더>/done/` 에 그 파일이 있다 | 열린 질문이 0개다. 닫을 때 확인했다 |
   | 위에 맞는 행이 하나도 없다 | 사용자에게 남은 결정이 있는지 묻는다 |

   - 표시 구역은 사본이다. 결정 기록이 있으면, 구역의 수를 버리고 결정 기록의 수를 쓴다.
   - 「못 읽음」에 그 트랙의 결정 기록이 있으면, 판정하지 않는다. 먼저 그 원인을 고친다.
   - 현황의 `decide` 는 옛 진행 파일의 막힌 D 행만 센다. 그래서 `decide 0` 만으로 판정하지 않는다.
2. 0개이면, 트랙을 연다.
3. 1개 이상이면, 트랙을 열지 않는다. 사용자에게 남은 번호와 질문을 보인다.
4. 사용자가 예외를 승인하면, 트랙을 연다.
   - 연 뒤에 그 코드 트랙의 이름으로 `add` 를 쓴다. 본문에 「사용자 예외 승인」과 남은 번호를 적는다.
   - 번호 앞에 기획 트랙의 이름을 붙인다. 예: `plan-search Q2`.

완료 기준: 열린 질문이 0개이거나, 예외 승인이 코드 트랙의 결정 기록에 있다.

## 트랙 개설

실행: 백그라운드 서브에이전트

코드 트랙을 여는 절차다. 통합 세션이 트랙을 열고, 그다음에 작업 세션이 그 트랙을 맡는다.

1. 진행 파일 자리를 정한다. 그 트랙의 `<홈 레포>` 워크트리 `docs/plans/<slug>.progress.md` 를 쓴다.
   - `<홈 레포>` 는 설정 `homeRepo` 의 레포다. `homeRepo` 가 없으면, `repos` 의 첫 항목이다.
   - 이 값은 스크립트가 아니라 세션(Claude)이 설정 파일을 열어 읽는다.
   - 그 트랙에 `<홈 레포>` 워크트리가 없으면, `repos` 순서로 그 트랙의 첫 워크트리를 쓴다. 경로는 같다.
   - 워크트리가 아직 없으면, 사용자 승인을 받고 `git worktree add` 로 만든다.
   - 승인을 물을 때 종류 · 가닥 · 5 단계의 요구 표를 함께 보인다.
   - 트랙의 모든 레포에 같은 접미사와 같은 브랜치 이름을 쓴다.
2. 템플릿 `~/.claude/skills/work-session/PROGRESS_TEMPLATE.md` 로 진행 파일을 만든다.
3. 「메타」 표의 `종류` · `가닥` · `목표` · `브랜치` 칸을 채운다.
   - `가닥` 에는 설정 `streams` 의 `id` 하나를 쓴다. 맞는 가닥이나 `streams` 가 없으면, 비운다.
   - `브랜치` 에는 그 워크트리의 브랜치 이름만 쓴다.
   - 왜: 현황판은 `브랜치` 가 워크트리의 브랜치와 같은 진행 파일을 그 트랙의 것으로 읽는다.
4. 「메타」 표에 `대상 레포` 행과 `선행 트랙` 행을 더한다.
   - 선행 트랙이 없으면, 칸에 `없음` 을 쓴다.
   - 기한이 있으면, `기한` 행을 더하고 `YYYY-MM-DD` 로 쓴다.
5. 「완료 기준」 절에 요청 원문과 요구 표를 쓴다.
   1. `> 요청 원문:` 줄에 사용자의 말을 그대로 옮긴다. 비밀값과 개인정보만 가린다.
      - 왜: 진행 파일은 레포에 커밋된다.
   2. 사용자의 말을 요구로 나눈다. 요구 하나를 한 행에 쓴다.
   3. `확인 방법` 칸에 검증 명령을 쓴다. 명령으로 확인할 수 없으면, `사용자` 를 쓴다.
   4. `결과` 칸은 비운다. 끝나기 전에는 채우지 않는다.
   5. 사용자에게 요구 표를 한 번 보인다. 빠진 요구가 있는지 묻는다.
      - 1 단계의 워크트리 승인과 한 번에 묻는다. 따로 승인을 받지 않는다.
      - 이미 승인받았으면, 표만 보이고 계속한다. 답을 기다리지 않는다.

   요구 표에는 아래 규칙이 붙는다.
   - 완료 조건은 이 절에만 쓴다. 다른 절이나 다른 파일에 옮겨 적지 않는다.
   - 왜(추론): 완료 조건이 두 곳에 있으면 한쪽만 고쳐져 서로 갈린다.
   - 기획 문서가 있으면, 「메타」 표에 `기획 문서` 행을 더하고 경로를 적는다.
   - 기획 문서가 있으면, 「실행계획」 표에서 이 트랙에 배정된 R 을 모두 한 행씩 쓴다. 번호를 바꾸지 않는다.
   - 기획 문서에 없는 요구에는 기획 문서의 마지막 R 다음 번호를 쓴다.
6. graft 를 쓰면, stamp 를 복사하고 그래프를 만든다. 세션을 열기 전에 한다.
   - graft 를 쓰지 않으면, 이 단계를 건너뛴다.
   - 레포마다 한다(web · api).
   1. stamp 를 복사한다.
      - 원본 파일: 원본 레포의 `graft/.cache/wiring-stamp.json`.
      - 대상: 새 워크트리의 같은 자리. 폴더가 없으면 만든다.
      - 대상에 stamp 가 있고 원본과 같으면, 복사하지 않는다.
      - 원본에 stamp 가 없으면, 건너뛰고 사용자에게 알린다.
      - 왜: stamp 가 없으면, 새 세션 시작 때 graft SessionStart 훅이 파일을 다시 쓴다.
      - 다시 쓰는 대상: `.claude/settings.json` · helpers 2개 · `.mcp.json` · `.claude/skills/graft/`.
      - graft 를 업그레이드하면 stamp 판이 바뀐다. 그때 원본 stamp 를 다시 복사한다.
   2. 레포마다 한 번, `.git/info/exclude` 에 아래 세 줄이 있는지 확인한다. 없으면 더한다.
      ```
      /.mcp.json
      /.claude/skills/graft/
      /.ignore
      ```
      - 왜: `info/exclude` 는 모든 워크트리가 함께 쓴다(`git rev-parse --git-path info/exclude`).
      - 그래서 생긴 파일이 미추적 변경으로 보이지 않는다. 추적 파일의 변경은 막지 못한다.
   3. 새 워크트리 루트에서 그래프를 1회 만든다.
      ```
      graft build .
      ```
      - 대상 `graft/` 폴더에 `INDEX.md` 가 있으면, 만들지 않는다.
      - 종료코드가 0 이 아니면, 세션 열기를 멈추지 않는다. 실패를 보고에 적고 사용자에게 알린다.
      - 워크트리 루트에 `.ignore` 가 생길 수 있다. 커밋하지 않는다. 위 `/.ignore` 줄이 미추적 표시를 막는다.
      - 왜: 미추적 `.ignore` 가 남으면, 병합한 트랙도 `미커밋 있음` 이 되어 닫지 못한다.
      - 왜: git 이 `graft/` 를 무시하면, 새 워크트리에는 그래프가 없다.
      - 왜: `graft/` 폴더에 `INDEX.md` 가 없으면, SessionStart 훅이 그래프 안내를 싣지 않는다.
      - 왜: graft 훅은 세션을 연 폴더의 그래프만 만든다. 짝 레포의 그래프는 만들지 않는다.
      - 근거: 2026-12-18 원래 환경의 새 워크트리에서 `graft check .` 결과가 `NO GRAPH` 였다.
7. 작업 세션을 연다. `HERDR_ENV=1` 일 때만 herdr 로 연다.
   1. 트랙 이름을 정한다. herdr 에 보이는 이름이다.
      - 진행 파일 첫 줄 `# <작업 이름> — 진행 파일` 의 `<작업 이름>` 을 트랙 이름으로 쓴다.
      - 제목이 템플릿 자리표시 그대로이면, 사용자 요청을 12자 안팎 명사구로 줄인다.
      - 그 이름을 진행 파일 제목에 쓴다.
      - 확인: 한글 탭 이름이 화면에 표시된다(2026-11-26 `herdr tab list` 실측).
   2. `herdr workspace list` 를 실행한다.
   3. `label` 이 `<app>-web` 인 항목의 `workspace_id` 를 읽는다.
      - 레포 하나뿐인 워크트리이면, 그 레포 label 의 herdr 작업공간을 쓴다. `--path` 는 그 워크트리다.
      - 예: `<app>-api-plan-*` · `<app>-web-test-*`.
      - 미확인: `herdr worktree open --help` 에 `--workspace` 의 설명이 없다.
   4. 워크트리의 herdr 작업공간을 연다.
      ```
      herdr worktree open --workspace <ID> --path <web 워크트리> --label "<트랙 이름>" --no-focus
      ```
      - 트랙 이름에 공백 · 한글이 있으므로, 따옴표로 감싼다.
      - `--label` 은 herdr 작업공간 이름을 정한다. 새 탭 이름은 기본값 `1` 로 남는다.
      - 근거: 2026-11-26 `herdr workspace list` · `herdr tab list` 실측. `<app>-web-<접미사>` 의 label 은 접미사, 탭 label 은 `1` 이었다.
   5. 응답 JSON 의 `.result.root_pane.pane_id` 에서 pane ID 를 읽는다.
   6. 새 탭 이름을 트랙 이름으로 바꾼다. 통합 세션이 만든 탭이라 요청 없이 한다.
      ```
      herdr tab rename <탭 ID> "<트랙 이름>"
      ```
      - `<탭 ID>` 는 `worktree open` 결과의 `.result.tab.tab_id` 다.
      - 근거: 2026-12-01 `herdr worktree open` 실측.
      - 결과에 탭 ID 가 없으면, `herdr agent list` 에서 pane ID 행의 `tab_id` 를 읽는다.
      - 왜: 사용자가 말하는 「세션명」은 탭 이름이다.
   7. 그 칸에서 Claude 를 시작한다.
      ```
      herdr agent start <접미사> --kind claude --pane <pane ID>
      ```
      - 결과가 `agent_not_ready` 이면, 프롬프트를 보내지 않는다. 사용자에게 알린다.
   8. 그 칸이 `idle` 이 될 때까지 기다린다.
      ```
      herdr agent wait <접미사> --until idle --timeout 60000
      ```
      - 종료코드가 0 이 아니면, 프롬프트를 보내지 않는다. 사용자에게 알린다.
      - `idle` 만으로 Claude 화면이 떴다고 판정하지 않는다. 9 단계로 확인한다.
   9. 화면을 읽어 Claude 화면이 떴는지 확인한다.
      ```
      herdr agent read <접미사> --lines 20
      ```
      - 출력에 `shift+tab` 이 있으면, Claude 화면이 떴다. 10 단계로 간다.
      - `shift+tab` 은 Claude 입력칸 아래 모드 안내 줄에 있다.
      - `shift+tab` 이 없으면, 같은 명령으로 다시 읽는다. 읽기는 첫 회를 넣어 5회까지 한다.
      - 5회 모두 없으면, 프롬프트를 보내지 않는다. 마지막 출력을 사용자에게 알린다.
      - 왜: 2026-12-01 실측 두 건이다.
      - 첫째, `agent start` 직후 보낸 프롬프트가 입력칸에 남았다. 제출되지 않았다.
      - 둘째, `wait --until idle` 이 Claude 화면 전에 돌아왔다. 칸은 셸 프롬프트 상태였다.
   10. 첫 지시를 보낸다.
       ```
       herdr agent prompt <접미사> "작업 세션 시작"
       ```
       - 보고 언어를 정해 두면, 첫 지시 뒤에 붙인다(예: `"작업 세션 시작. 보고는 한국어로."`).
       - 이 첫 지시 뒤에는 그 작업 세션에 프롬프트를 보내지 않는다. 사용자가 그 창과 직접 대화한다.
       - 에이전트 이름은 접미사(ASCII)로 둔다. 명령 대상을 안정적으로 식별하기 위해서다.
       - 에이전트 이름을 트랙 이름으로 바꾸지 않는다.
       - 한글 트랙 이름은 herdr 작업공간 이름(4)과 탭 이름(6)에만 쓴다.
       - 왜: herdr 에이전트 이름은 소문자로 시작한다. 소문자 · 숫자 · `-` · `_` 만 받는다(1~32자).
       - 한글 이름은 `invalid_agent_name` 으로 거부된다(2026-11-30 `herdr agent rename` 실측).
       - Git Bash 에서 `/` 로 시작하는 명령(예: `/clear`)을 보내면, `MSYS_NO_PATHCONV=1` 을 붙인다.
       - 또는 그 명령을 PowerShell 로 보낸다.
       - 왜: 2026-12-03 Git Bash 가 `/clear` 를 Git 설치 폴더 아래 경로로 바꿔 보냈다.
   11. 사용자에게 「사이드바의 <트랙 이름> 작업공간으로 넘어가세요」라고만 알린다.
   - `HERDR_ENV` 가 없으면, 사용자에게 아래 한 줄을 준다. 사용자가 새 터미널에 붙여 넣는다.
     ```
     cd <워크트리 경로>; claude
     ```
     - 사용자는 첫 지시로 「작업 세션 시작」을 쓴다.
     - 경로는 `/` 로 쓴다. 명령은 `;` 로 잇는다.
     - 왜: Windows PowerShell 5.1 은 `&&` 를 구문 오류로 거부한다. Git Bash 는 경로의 `\` 를 지운다(2026-12-22 실측).

완료 기준: 진행 파일의 종류 · 목표 · 브랜치 · 대상 레포 · 선행 트랙 · 요청 원문 · 요구 표가 모두 채워져 있다.
`가닥` 은 채웠거나, 비운 이유가 보고에 있다.
세션을 연 방법이 보고에 있다. graft 를 쓰면, stamp 복사 결과와 그래프 만들기 결과도 보고에 있다.

### 기획 트랙 개설

실행: 백그라운드 서브에이전트

1. 문서 레포와 워크트리 폴더를 정한다. 기준은 [PLAN_TRACK.md](../work-session/PLAN_TRACK.md) 「문서 자리」 표다.
   - 짝 레포 워크트리는 만들지 않는다.
2. 진행 파일은 그 워크트리의 `docs/plans/<주제>.progress.md` 다. 위 「트랙 개설」 2~4 단계로 만든다.
   - `종류` 칸은 `기획` 이다.
3. 「완료 기준」 절에는 요청 원문만 쓴다. 방법은 「트랙 개설」 5 단계의 1 이다.
   - 요구 표와 기획 문서는 기획 트랙 세션이 채운다.
4. 위 「트랙 개설」 6 · 7 단계로 graft 를 준비하고 작업 세션을 연다.
   - graft 준비는 워크트리가 있는 레포에만 한다.
   - 시작 명령과 첫 지시만 다르다.
   - 시작 명령: 「트랙 개설」 7 단계의 7 명령 대신 아래 명령을 쓴다.
     ```
     herdr agent start <접미사> --kind claude --pane <pane ID> -- --effort xhigh
     ```
     - Claude 인자는 herdr 옵션을 다 적은 뒤 `--` 다음에 둔다.
     - 시작 응답의 `.result.argv` 에 `--effort` 와 `xhigh` 가 있는지 확인한다.
     - 왜: 기획은 `xhigh` 로 한다. 구현은 저장된 기본값으로 한다.
     - 근거: 2026-12-22 실측(herdr 0.9.5 · Claude Code 2.1.354). 대화 기록에 `"effort":"xhigh"` 만 나왔다(응답 1건).
     - 미확인: PowerShell 에서의 `--` 전달. `herdr worktree open` 으로 만든 칸에서의 시작.
   - `HERDR_ENV` 가 없으면, 사용자에게 아래 한 줄을 준다. 사용자가 새 터미널에 붙여 넣는다.
     ```
     cd <워크트리 경로>; claude --effort xhigh
     ```
   - 첫 지시: `"작업 세션 시작"` 대신 `"기획 트랙 시작"` 을 보낸다.

완료 기준: 워크트리 폴더 이름이 `<app>-<web|api>-plan-<주제>` 꼴이다. 진행 파일의 메타와 요청 원문이 채워져 있다.

### 협의 · 단발 트랙 개설

실행: 통합 세션. 지금 창에서 한다.

워크트리 · 브랜치 · 새 창을 만들지 않는다. 진행 파일만 만든다. 열지 묻지 않는다.
이 창에서 바로 끝나는 질문 · 조사에는 트랙을 열지 않는다.

1. 레포의 코드나 문서를 고쳐야 하면, 이 절을 멈추고 코드 트랙을 연다.
2. `<트랙>` 이름을 정한다. 소문자 · 숫자 · `-` 만 쓴다.
   - 왜: 현황판은 파일 이름의 ASCII 밖 글자를 `?` 로 쓴다.
3. 템플릿 `~/.claude/skills/work-session/PROGRESS_TEMPLATE.md` 로 아래 파일을 만든다. 폴더가 없으면 만든다.
   ```
   <기록 폴더>/<트랙>.progress.md
   ```
   - 같은 이름의 파일이 있으면, 덮어쓰지 않는다. 같은 일이면 이어 쓰고, 다른 일이면 이름을 바꾼다.
   - 이 파일은 git 밖이다. 커밋하지 않는다.
4. 「메타」 표를 채운다.

   | 행 | 협의 | 단발 |
   | - | - | - |
   | `종류` | `협의` | `단발` |
   | `가닥` | 설정 `streams` 의 `id` | 같다 |
   | `브랜치` | `없음` | `없음` |
   | `커밋 정책` | `커밋 안 함` | `커밋 안 함` |
   | `상대` | 답을 줄 사람이나 팀 | 행을 두지 않는다 |
   | `기한` | `YYYY-MM-DD`. 모르면 비운다. 묻지 않는다 | 있을 때만 쓴다 |
   | `산출물` | 행을 두지 않는다 | 파일 경로나 주소. 만들기 전에는 비운다 |

5. 「트랙 개설」 5 단계의 1 ~ 4 로 요청 원문과 요구 표를 쓴다. 표는 7 단계에서 보인다.
6. 「태스크」 표를 채운다.
   - 협의이면, 상대에게 물을 주제 하나를 한 행에 쓴다.
     - 물을 때 `ask` 에 `--to '<상대>'` 를 붙여 적는다. 그 행을 `진행` 으로 고친다. `결과` 칸에 `Q1 답 대기` 를 쓴다.
     - 상대가 답하면, `answer` 로 적는다. 그다음 그 행을 `완료` 로 고친다.
   - 단발이면, 산출물을 만드는 단계를 한 행씩 쓴다.
   - 사용자의 답이 필요하면, `ask` 로 적고 묻는다. 방법은 [DECISIONS.md](DECISIONS.md) 에 있다.
7. 사용자에게 한 줄로 알리고, 요구 표를 보인다. 답을 기다리지 않는다.
   - 예: 「'주문' 가닥의 협의 트랙으로 기록했습니다.」
   - 협의의 `기한` 을 비웠으면, 이때 기한을 모른다고 함께 알린다.
8. 지금 창에서 일을 시작한다. 태스크 상태는 바뀐 즉시 이 파일에 적는다. 결정은 정한 즉시 `add` 로 적는다.
   - 파일을 많이 읽거나 고치는 부분은 서브에이전트에 맡긴다.
   - 요구를 채우면, 요구 표의 `결과` 칸에 근거를 적는다.
   - 태스크가 모두 `완료` 이면, [TRACK_CLOSE.md](TRACK_CLOSE.md) 「트랙 종료 — 인수 검증」으로 닫는다.

완료 기준: 진행 파일이 위 자리에 있다. 메타 · 요청 원문 · 요구 표 · 「태스크」 표가 채워져 있다. 기록한 것과 요구 표를 사용자에게 보였다.

### 시험 세션 개설

실행: 백그라운드 서브에이전트

시험 세션은 커밋 없는 시험 하나를 맡는다. 코드를 고치지 않는다.
시험 세션 절차는 [TEST_SESSION.md](../work-session/TEST_SESSION.md) 가 정한다.

1. 여는 기준을 확인한다. 아래 하나라도 맞으면, 시험 세션을 연다.
   - 브라우저로 시험한다.
   - 공유 환경(dev · stage)에 쓴다.
   - 시험 중에 사용자가 조작하거나 답해야 한다.

   여는 기준에는 아래 규칙이 붙는다.
   - 호출 수는 기준이 아니다.
   - 하나도 맞지 않으면, 세션을 열지 않는다. 서브에이전트에 맡긴다.
   - 왜: 서브에이전트는 사용자와 대화하지 못한다. 짧은 읽기 확인은 서브에이전트로 충분했다(2026-12-01 목록 16건 확인).
   - 브라우저 시험 세션은 동시에 하나만 연다.
   - `HERDR_ENV=1` 이면, 열기 전에 `herdr agent list` 로 다른 시험 세션을 확인한다.
   - `cwd` 가 `-test-` 폴더인 세션이 있으면, 열지 않는다. 사용자에게 알린다.
   - 왜(추론): 브라우저 연결은 하나다. 두 세션이 같은 브라우저를 조작하게 된다.
2. 레포를 하나 정한다. 화면 시험은 web, API 시험은 api 다.
   - 짝 레포 워크트리는 만들지 않는다.
3. 시험 워크트리를 시험할 커밋에 detached 로 만든다. 브랜치를 만들지 않는다.
   ```
   git -C <원본 레포> worktree add --detach ../<app>-<web|api>-test-<주제> <시험할 커밋>
   ```
   - 공유 환경 시험이면, 시험할 커밋은 그 환경에 배포된 브랜치의 로컬 origin ref 다.
   - 로컬 origin ref 는 실제 배포 커밋과 다를 수 있다.
   - 공유 환경 시험이면, 시험 전에 배포 커밋을 확인한다. 사용자나 배포 도구로 확인한다.
   - 확인한 배포 커밋을 4 단계 `시험 대상` 행에 적는다.
   - 확인하지 못하면, `시험 대상` 행에 「배포 커밋 미확인」을 적는다.
   - 로컬 시험이면, 시험할 커밋은 대상 트랙 브랜치의 HEAD 다.
   - 왜(추론): 커밋이 없는 일에 브랜치를 만들면, 현황판에 `UNPUSHED` 행만 늘어난다.
4. 진행 파일은 그 워크트리의 아래 파일이다. 위 「트랙 개설」 2~4 단계로 만든다.
   ```
   docs/plans/<주제>.test.progress.md
   ```
   - 「메타」 `종류` 칸에 `시험` 을 쓴다.
   - 「메타」 `브랜치` 칸에 `없음(detached @<sha>)` 을 쓴다. `<sha>` 는 워크트리 HEAD 와 같아야 한다.
     - 다른 커밋으로 옮기면, 이 칸도 고친다. 다르면, 현황판이 이 트랙의 진행 파일로 읽지 않는다.
   - 「메타」 `커밋 정책` 칸에 `커밋 안 함(브랜치 없음)` 을 쓴다.
   - 「메타」에 `시험 대상` 행을 더한다. 트랙 · 커밋 · 환경을 적는다.
   - 화면 시험이면, 「메타」에 `화면 진입 조건` 행을 더한다.
   - `화면 진입 조건` 에는 케이스가 화면에 보이는 조건(보기 방식 · 필터 · 날짜 등)을 적는다.
   - 왜: 2026-12-01 시범에서 기본 설정으로 열었다. 케이스 7건 중 6건이 화면에 안 보였다.
   - 「메타」에 `짝짓기 키` 행을 더한다. 케이스와 화면 항목을 잇는 값이다.
   - `짝짓기 키` 는 화면에 보이는 값으로 정한다.
   - 왜: 2026-12-01 시범에서 상세 팝업에 내부 ID 가 보이지 않았다.
   - 「완료 기준」 절에는 요청 원문과 요구 한 행만 쓴다. 요구는 `케이스마다 결과가 있다` 다.
   - 그 행의 `확인 방법` 칸에는 `「태스크」 표의 결과 칸` 을 쓴다.
   - 「태스크」 표에 케이스를 한 행씩 쓴다. 사용자가 확인하려는 것마다 케이스가 있어야 한다.
   - 워크트리 승인을 물을 때 케이스 목록을 함께 보인다. 빠진 케이스가 있는지 그때 한 번만 묻는다.
   - `실행 환경` 행과 `승인` 행은 비워 둔다. 시험 세션이 사용자에게 받아 채운다.
5. 위 「트랙 개설」 6 · 7 단계로 graft 를 준비하고 세션을 연다.
   - graft 준비는 워크트리가 있는 레포에만 한다.
   - 에이전트 이름은 접미사 `test-<주제>` 다.
   - 첫 지시만 다르다. `"작업 세션 시작"` 대신 `"시험 세션 시작"` 을 보낸다.
6. 브라우저 선택과 공유 환경 쓰기 승인은 대신 받지 않는다. 시험 세션이 사용자에게 직접 받는다.

완료 기준: 폴더가 `<app>-<web|api>-test-<주제>` 꼴이고 detached 다. 진행 파일 메타에 목표와 `시험 대상` 행이 있다. 「태스크」 표에 케이스 행이 있다.

## 기존 워크트리에서 작업 세션 열기

실행: 백그라운드 서브에이전트

사용자가 「orders 작업 세션 열어 줘」처럼 말하면 쓴다. 워크트리가 이미 있을 때다.

1. `HERDR_ENV=1` 이면, `herdr agent list` 를 실행한다.
2. 그 워크트리를 `cwd` 로 둔 `working` 세션이 있으면, 세션을 열지 않는다.
   - 사용자에게 그 세션의 탭 이름을 알린다. 세션 제목을 알리지 않는다.
   - 탭 이름을 얻는 방법과 근거는 [SKILL.md](SKILL.md) 「시작 절차」 6 단계다.
3. graft 를 쓰면, 「트랙 개설」 6 단계로 stamp 와 그래프를 확인하고 준비한다.
4. 「트랙 개설」 7 단계로 작업 세션을 연다.
   - pane ID 는 `herdr worktree open` 응답의 `.result.root_pane.pane_id` 에서 읽는다.
   - 트랙 이름은 그 트랙 진행 파일의 제목(`<작업 이름>`)이다. 진행 파일 자리는 「트랙 개설」 1 단계다.
   - 진행 파일이 여럿이면, 사용자에게 어느 트랙인지 묻는다.
   - 진행 파일이 없으면, 트랙 이름 자리에 접미사를 쓴다.
   - 시작 명령과 첫 지시는 폴더 접미사로 고른다.
     - `plan-` 으로 시작하면, 「기획 트랙 개설」 4 단계의 시작 명령과 첫 지시를 쓴다.
       - `HERDR_ENV` 가 없으면, 같은 단계의 `cd` 한 줄을 사용자에게 준다.
     - `test-` 로 시작하면, 「시험 세션 개설」 5 단계의 첫 지시를 쓴다. 시작 명령은 바꾸지 않는다.
     - 둘 다 아니면, 「트랙 개설」 7 단계를 그대로 쓴다.
5. 탭이 이미 열려 있으면, 새로 열지 않고 탭 이름만 바꿀 수 있다. 사용자가 요청할 때만 한다.
   ```
   herdr tab rename <TAB_ID> "<트랙 이름>"
   ```
   - `<TAB_ID>` 는 `herdr agent list` 응답의 `tab_id` 칸에서 읽는다.
   - 왜: 통합 세션은 직접 만들지 않은 탭을 사용자 요청 없이 건드리지 않는다.
   - herdr 작업공간 이름도 사용자가 요청할 때만 바꾼다. 아래 명령을 쓴다.
     ```
     herdr workspace rename <WORKSPACE_ID> "<트랙 이름>"
     ```

완료 기준: 세션을 열었거나, 열지 않은 이유를 사용자에게 알렸다.
````

### `skills/control-session/TRACK_CLOSE.md`

설치 자리: ~/.claude/skills/control-session/TRACK_CLOSE.md

````markdown
# 트랙 닫기 — control-session 딸린 파일

[SKILL.md](SKILL.md) 의 「트랙 종료」가 이 파일을 부른다. 「결정 기록」 · 「세션 규칙」 · 「닫기 전 기록」은 SKILL.md 에 있다.
시작 전에 SKILL.md 「닫을 때 꼭 지킬 줄」을 확인한다. 자리표시(`<app>-web` 등)의 뜻은 SKILL.md 「이름과 설정」 절이다.

## 트랙 종료 — 인수 검증

어느 종류든 트랙을 닫기 전에 한다. 하나라도 채우지 못하면, 닫지 않는다.

| 종류 | 닫는 조건 | 확인하는 자리 |
| - | - | - |
| 모두 | 요구마다 결과가 있다 | 진행 파일 「완료 기준」. 아래 「요구 대조」로 확인한다 |
| 모두 | 열린 질문이 0개다 | `export` 의 마지막 줄. 아래 「열린 질문 확인」으로 확인한다 |
| 코드 | 레포마다 기본 브랜치에 병합했다 | `state:` 줄. 아래 「병합 확인」으로 확인한다 |
| 기획 | 문서를 병합했다 | `state:` 줄. 아래 「병합 확인」으로 확인한다 |
| 기획 | 다음 트랙 목록이 있다. 확정 R 의 자리가 정해졌다 | 기획 문서 「실행계획」 표. 아래 「기획 트랙의 R」로 확인한다 |
| 협의 | 상대의 답을 결정으로 적었다 | 진행 파일 「결정 기록」 절의 표시 구역. `export` 가 만든다 |
| 협의 | 물을 주제가 남지 않았다 | 「태스크」 표가 모두 `완료` 다 |
| 시험 | 결과를 진행 파일에 적었다 | 「태스크」 표의 `결과` 칸. 그다음 「시험 세션이 끝나면」을 한다 |
| 단발 | 산출물의 위치를 적었다 | 「메타」 표의 `산출물` 행. 그 경로나 주소가 실제로 열린다 |

- `종류` 행이 없으면, 폴더 접미사로 정한다. `plan-` 은 기획, `test-` 는 시험, 그 밖은 코드다.
- 닫은 뒤 「병합됨」 같은 상태를 진행 파일이나 메모리에 적지 않는다.
- 메모리에는 트랙의 한 줄 요약과 다시 묻지 않을 결정만 남긴다.
- 조건을 모두 채웠으면, 어느 종류든 아래 「결정 기록 옮기기」를 한다.

### 열린 질문 확인

실행: 통합 세션. 서브에이전트에 맡기지 않는다.

1. 그 워크트리에 `working` 세션이 있으면, 멈춘 뒤에 한다. 왜: `export` 가 그 세션의 진행 파일을 고친다.
2. `export` 를 돌린다. 트랙 이름은 [DECISIONS.md](DECISIONS.md) 「트랙 이름」 표를 따른다.
   ```
   node ~/.claude/skills/control-session/decide.mjs export <트랙>
   ```
3. 마지막 줄이 `열린 질문 0` 으로 끝나면, 조건을 채웠다.
4. 1개 이상이면, 닫지 않는다. 진행 파일 표시 구역의 `- Q` 줄을 사용자에게 보인다. 질문마다 하나를 한다.
   - 답을 받았다: `answer` 로 적는다.
   - 더 묻지 않는다: 사용자가 그렇게 말하면, `answer` 에 `더 묻지 않는다 — <이유>` 를 적는다.
   - 다른 트랙이 이어받는다: 그 트랙의 이름으로 `ask` 를 쓴다. 이 트랙에는 옮긴 곳을 `answer` 로 적는다.
   - 그다음 2 단계부터 다시 한다.
5. 기획 트랙이면, 출력의 첫 낱말도 본다. 기획 문서가 `바꿈:` 이면, 병합한 문서에 없는 결정이 있다.
   - 닫지 않는다. 기획 문서를 다시 커밋하고 병합한다. 절차는 [PLAN_TRACK.md](../work-session/PLAN_TRACK.md) 「종료」 절이다.
   - 옛 결정 표가 있는 기획 문서이면, 표의 `대기` 도 0건이어야 한다.

- 코드 트랙의 진행 파일이 `바꿈:` 이면, 커밋하지 않는다. 아래 「정리」가 밖에 복사한다.

### 결정 기록 옮기기

닫는 조건을 모두 채운 뒤에 한다. 이 뒤에는 그 트랙의 이름으로 `decide.mjs` 를 쓰지 않는다.

1. `<기록 폴더>/<트랙>.decisions.md` 를 `<기록 폴더>/done/` 으로 옮긴다. 폴더가 없으면 만든다.
   - 결정 기록이 없는 트랙이면, 건너뛴다.
   - 옮기지 않으면, 같은 이름의 새 트랙이 옛 결정을 잇는다.
   - 현황은 이것을 알리지 않는다. 열린 질문이 없는 기록은 나오지 않는다.
2. 협의 · 단발 트랙이면, `<기록 폴더>/<트랙>.progress.md` 도 함께 옮긴다.
   - 옮기지 않으면, 끝난 트랙이 현황판에 계속 남는다.

- 지우지 않는다. git 밖이라 되살릴 수 없다.
- `done/` 에 같은 이름이 있으면, 덮어쓰지 않는다. 파일 이름 앞에 닫은 날짜를 붙인다.

### 요구 대조

1. 서브에이전트가 진행 파일 「완료 기준」의 R 마다 결과를 읽어 보고한다.

   | 진행 파일의 꼴 | 결과가 있다 | 결과가 비었다 |
   | - | - | - |
   | 요구 표 | `결과` 칸에 근거와 결과, 또는 `뺌 — 사용자 <날짜>, <이유>` 가 있다 | `결과` 칸이 비었다. 또는 `-` · `—` · 자리표시(`<...>`)이거나 `미확인` 으로 시작한다 |
   | 옛 체크 목록 | `- [x]` | `- [ ]` |

   - 확인하지 못한 요구는 결과가 빈 것이다. 사용자가 그대로 닫자고 하면, 표의 `뺌 — …` 꼴로 적는다.
   - 현황의 「마무리 필요」와 「눈 확인」도 이 표로 판정한다. 태스크가 모두 `완료` 인 트랙만 나온다.

2. 기획 문서가 있는 코드 트랙이면, 두 목록을 대조한다.
   - 목록 1: 기획 문서 「실행계획」 표에서 이 트랙에 배정된 R 번호.
   - 목록 2: 진행 파일 「완료 기준」의 R 번호.
3. 요청 원문을 요구와 대조한다. 요구로 옮기지 않은 말이 있으면, 사용자에게 보고한다.

   | 종류 | 대조할 자리 |
   | - | - |
   | 코드 · 협의 · 단발 | 진행 파일 「완료 기준」 요구 표 |
   | 기획 | 기획 문서 「요구사항」 표 |
   | 시험 | 진행 파일 「태스크」 표의 케이스 |

   - 옛 진행 파일에 요청 원문이 없으면, 이 단계를 건너뛴다.
4. 빈 결과나 목록 2 에 빠진 R 이 있으면, 트랙을 닫지 않는다. 사용자에게 그 R 번호와 이유를 보고한다.
   - 확인 방법이 `사용자` 인 R 이 비었으면, 그런 R 을 모두 모아 한 번에 묻는다. 아래 「병합 확인」의 물음도 함께 묻는다.
   - 답은 그 트랙의 작업 세션이 `결과` 칸에 날짜와 함께 적는다. 그 세션이 닫혔으면, 통합 세션이 적는다.
   - 병합한 뒤에 적은 답은 커밋하지 않는다. 아래 「정리」가 진행 파일을 밖에 복사한다.
     - 왜: 커밋하면 상태가 `진행` 으로 돌아간다. MR 을 다시 내야 한다.

### 병합 확인

1. 트랙의 레포마다 `git fetch origin` 을 한다.
2. `pair-status.mjs` 를 1회 실행한다. 그 트랙의 `state:` 줄을 레포마다 읽는다.

   | 상태 | 할 일 |
   | - | - |
   | `병합됨 · 정리 필요` | 병합 조건을 채웠다 |
   | `병합됨 · 미커밋 있음` | 아래 「남은 파일」로 판정한다 |
   | `시작 전` | 잃을 커밋이 없다. 「메타」 `대상 레포` 에 그 레포가 없으면, 병합 조건을 채웠다. 있으면, 고칠 것이 없었는지 사용자에게 묻는다 |
   | `진행` · `푸시됨` | 닫지 않는다. 합쳐서(squash) 병합했으면, 아래 「squash 병합」으로 확인한다 |
   | `?` | 사용자에게 병합했는지 한 번 묻는다. 병합했다고 하면, 병합 조건을 채웠다. 아래 「남은 파일」도 본다 |
   | `-` | 닫지 않는다. 브랜치가 없다고 알린다. 시험 트랙은 이 표를 쓰지 않는다 |

   - `?` 는 「잃을 커밋이 있다」는 뜻이 아니다. 판정하지 못했다는 뜻이다.
   - 고칠 것이 없던 레포에 진행 파일만 있어도 `진행` 이다. 그 레포는 아래 명령으로 가른다.
     ```
     git -C <워크트리 경로> rev-list --count origin/<기본 브랜치>..HEAD
     ```
     - 결과가 `0` 이고 아래 「남은 파일」이 진행 파일뿐이면, `시작 전` 행대로 판정한다.
   - 그 레포의 `ERROR:` 줄이 있으면, 먼저 그 원인을 고치고 다시 실행한다.

3. 남은 파일: 커밋하지 않은 변경이 있으면, 파일 목록을 읽는다.
   ```
   git -C <워크트리 경로> status --short --untracked-files=all
   ```
   - 그 트랙의 진행 파일 하나뿐이면, 닫을 수 있다.
   - graft 가 만든 `.ignore` 가 보이면, [TRACK_OPEN.md](TRACK_OPEN.md) 「트랙 개설」 6 단계의 exclude 줄을 더하고 다시 읽는다.
   - 다른 파일이 하나라도 있으면, 닫지 않는다. 파일 목록을 사용자에게 보인다.
4. squash 병합: `track-board.mjs` 를 1회 실행해, 그 트랙의 상태 칸을 본다.
   - `병합됨` 이면, 병합 조건을 채웠다. `미커밋 있음` 이 붙으면, 3 단계도 한다.
   - 설정에 MR 원천(`gitlab` · `github`)이 없거나 MR 칸이 `?` 이면, 사용자에게 병합했는지 한 번 묻는다. 3 단계도 한다.
     - `UNPUSHED` 플래그가 있으면, 물을 때 푸시하지 않은 커밋이 있을 수 있다고 알린다.
5. 사용자가 병합했다고 답하면, 그 답과 날짜를 진행 파일에 적는다. 자리는 「결정 기록」 절의 표시 구역 아래다. 그다음 닫는다.
   - 왜: 이 답은 결정이 아니라 확인한 사실이다. `decide.mjs` 로 적지 않는다.
   - 이 줄만 상태를 적지 않는 규칙의 예외다. 스크립트가 판정하지 못했기 때문이다.
   - 이 줄도 커밋하지 않는다. 적는 창은 위 「요구 대조」 4 단계와 같다.
   - 사용자가 모른다고 하거나 병합하지 않았다고 하면, 닫지 않는다.

### 정리

실행: 백그라운드 서브에이전트

코드 · 기획 트랙을 닫은 뒤에 한다. 시험 트랙은 아래 「시험 세션이 끝나면」을 따른다.

1. 통합 세션이 사용자에게 한 번에 묻는다. 지울 워크트리 · 브랜치 · herdr 작업공간과 남은 파일 목록을 함께 보인다.
   - 원격 브랜치가 남았으면, 같은 물음에 넣는다.
2. 진행 파일이 커밋되지 않았으면, `<기록 폴더>/done/` 에 복사한다. 폴더가 없으면 만든다.
   - 같은 이름이 있으면, 덮어쓰지 않는다. 파일 이름 앞에 닫은 날짜를 붙인다.
   - 복사한 파일이 있는지 확인한 뒤에 다음 단계로 간다.
3. 통합 세션이 연 herdr 작업공간이면, 닫는다. 닫기 규칙은 [SKILL.md](SKILL.md) 「세션 규칙」의 herdr 작업공간 항목이다.
   ```
   herdr workspace close <workspace_id>
   ```
4. 레포마다 워크트리를 지운다.
   ```
   git -C <원본 레포> worktree remove <워크트리 경로>
   ```
   - 2 단계에서 복사한 진행 파일이 남은 레포에만 `--force` 를 붙인다. 붙이기 직전에 남은 파일을 다시 확인한다.
   - 폴더가 남으면, 아래 「워크트리 폴더가 지워지지 않을 때」를 따른다.
5. 레포마다 로컬 브랜치를 지운다. 지우기 전에 브랜치 끝 커밋의 sha 를 보고에 적는다.
   - 왜: 잘못 지웠을 때 `git branch <브랜치> <sha>` 로 되살린다.
   ```
   git -C <원본 레포> branch -d <브랜치>
   ```
   - `-d` 가 거부하면, 위 「병합 확인」을 통과한 브랜치일 때만 `-D` 를 쓴다.
     - 왜: 원본 폴더가 낡았거나 squash 로 병합했으면, git 은 병합을 알지 못한다.
   - 원격 브랜치가 남았으면, 1 단계에서 승인받은 것만 지운다.
     ```
     git -C <원본 레포> push origin --delete <브랜치>
     ```

완료 기준: `git worktree list` 에 그 트랙의 워크트리가 없다. 복사한 진행 파일 경로, 지운 브랜치와 그 sha 가 보고에 있다.

### 기획 트랙의 R

`<정본 레포>` 의 뜻은 [PLAN_TRACK.md](../work-session/PLAN_TRACK.md) 「문서 자리」 절이다.

1. 서브에이전트가 문서 레포에 맞는 항목을 모두 확인해 보고한다.

   | 문서 레포 | 확인할 항목 |
   | - | - |
   | `<정본 레포>` 다 | 확정 R 이 모두 정본 문서에 있다. 정본 자리는 아래 표로 고른다 |
   | `<정본 레포>` 다 | 기획 문서 머리에 그 정본 문서의 링크가 있다 |
   | `<정본 레포>` 다 | 기획 문서가 `docs/archive/` 에 있다 |
   | `<정본 레포>` 가 아니다 | 진행 파일 종료 요약 「문서 갱신 필요」에 옮길 R 번호와 `D<번호>` 가 모두 있다 |
   | `<정본 레포>` 가 아니다 | 그 D 의 본문에 R 을 정본으로 옮길 트랙이 있다 |

2. 「실행계획」 표에 확정 R 마다 다음 트랙이 있는지 확인한다.
3. 하나라도 아니면, 트랙을 닫지 않는다. 사용자에게 빠진 항목을 보고한다.
   - 옮길 트랙이 정해지지 않았으면, 사용자에게 어느 트랙이 옮길지 묻는다.
   - 절차 근거: [PLAN_TRACK.md](../work-session/PLAN_TRACK.md) 「종료」 절.

| R 의 종류 | 정본 자리 |
| - | - |
| 제품 요구사항 | `<정본 레포>`(예: `<app>-api`) `docs/prd.md` |
| 개발 도구 · 작업 절차의 요구사항 | `<정본 레포>` `docs/rules/` 아래 규범 문서 |

- 정본 자리가 다르면, 그 자리로 바꿔 읽는다.

완료 기준: 그 종류의 닫는 조건마다 확인 결과와 근거가 보고에 있다. R 마다 결과가 보고에 있다.
`export` 의 마지막 줄과, 옮긴 결정 기록의 경로도 보고에 있다. `<기록 폴더>` 바로 아래에 그 이름의 결정 기록이 없다.
기획 트랙이면, 「기획 트랙의 R」 1 단계 표의 항목마다 확인 결과도 보고에 있다.

## 시험 세션이 끝나면

시험 세션이 끝나면, 통합 세션이 아래를 한다.
위 「트랙 종료 — 인수 검증」의 `모두` 행과 `시험` 행을 먼저 확인한다. 왜: 워크트리를 지우면 `export` 를 돌리지 못한다.

1. 서브에이전트가 시험 진행 파일의 케이스 결과와 「종료 요약」을 요약한다.
2. 시험 세션이 남긴 공유 메모리 기록을 확인한다.
   - 시험 세션은 남길 사실을 자기 토픽 파일에 직접 적는다. 그 경로는 「종료 요약」에 있다.
   - 1 단계의 요약과 대조한다. 빠진 사실이 없으면, 옮기지 않는다.
   - 기록이 없거나 빠진 사실이 있으면, 통합 세션이 그것만 옮긴다. 자리는 공유 메모리나 대상 트랙 진행 파일이다.
   - 대상 트랙의 작업 세션이 열려 있으면, 진행 파일로 옮기지 않는다. 공유 메모리로 옮긴다([SKILL.md](SKILL.md) 「닫기 전 기록」).
   - 결과가 워크트리 밖에 있기 전에는 워크트리를 지우지 않는다.
   - 왜: 시험 진행 파일은 커밋되지 않는다. 옮기지 않으면 워크트리와 함께 사라진다.
   - 캡처 파일이 워크트리 안에 있으면, 워크트리 밖으로 옮긴다.
   - 옮길 때 개인정보는 가린다. 규칙은 [TEST_SESSION.md](../work-session/TEST_SESSION.md) 「진행」 절이다.
3. 워크트리를 아래 순서로 지운다.
   1. 워크트리에 남은 파일을 확인한다.
      ```
      git -C <워크트리 경로> status --short
      ```
   2. 시험 진행 파일을 워크트리 밖에 백업한다(예: `~/.claude/backups/<주제>/`).
   3. 사용자 승인을 받는다. 1 단계의 파일 목록을 함께 보인다.
   4. 통합 세션이 연 herdr 작업공간이면, 사용자에게 묻고 닫는다.
      ```
      herdr workspace close <workspace_id>
      ```
      - 닫기 규칙은 [SKILL.md](SKILL.md) 「세션 규칙」의 herdr 작업공간 항목이다.
      - 왜(추론): herdr 작업공간의 셸이 그 폴더를 cwd 로 잡으면, 폴더가 남는다.
   5. 위 「결정 기록 옮기기」를 한다.
   6. `--force` 로 워크트리를 지운다.
      ```
      git -C <원본 레포> worktree remove --force ../<app>-<web|api>-test-<주제>
      ```
   - 왜: 추적 안 됨 파일(진행 파일 등)이 있으면, `git worktree remove` 가 거부한다.
   - 근거: 2026-12-01 통합 세션이 시범 워크트리를 위 순서로 지웠다. `--force` 종료코드는 0 이었다.
   - 폴더가 남으면, 아래 「워크트리 폴더가 지워지지 않을 때」를 따른다.

완료 기준: 결과가 기록된 자리와 적은 창(시험 세션 · 통합 세션)이 보고에 있다. `git worktree list` 에 그 워크트리가 없다.
옮긴 결정 기록의 경로가 보고에 있거나, 결정 기록이 없는 트랙이었다고 적었다.

## 워크트리 폴더가 지워지지 않을 때

Windows 전용이다. `git worktree remove` 뒤 빈 폴더가 `Device or resource busy` 로 남으면 한다.

1. 원인을 짐작하지 않는다. 그 폴더를 cwd 로 둔 프로세스를 읽는다.
   ```
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File "<HOME>/.claude/skills/control-session/find-cwd.ps1" -Needle <워크트리 폴더 이름>
   ```
   - `<HOME>` 은 사용자 홈 폴더의 절대 경로다. `/` 로 쓴다.
   - 출력 줄: `<PID> <프로세스 이름> cwd=<경로>`. 마지막 줄 `unreadable` 은 읽지 못한 프로세스 수다.
   - 읽기 전용이다. 종료코드 0 이어야 한다.
2. 찾은 프로세스를 사용자에게 표로 보인다. 표 칸: PID · 이름 · 시작 시각 · 부모 PID 생존 여부.
   - 흔한 범인: 상태 줄 스크립트를 돌리는 powershell · Git Bash `cygwin-console-helper`. 둘 다 닫은 세션이 남긴 고아다.
3. 종료 명령은 사용자에게 `!` 로 넘긴다. 자동 모드가 `Stop-Process` 를 막을 수 있다.
   - PID 만으로 끄지 않는다. 명령줄도 함께 걸러 PID 재사용 사고를 막는다.
   ```
   ! powershell -NoProfile -Command 'Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -in <PID,...> -and $_.CommandLine -like "*<명령줄 조각>*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force; "stopped " + $_.ProcessId }'
   ```
   - `<명령줄 조각>` 은 찾은 프로세스마다 바꾼다(예: `cygwin-console-helper`).
4. 같은 조건으로 다시 조회해 0건인지 확인한다. 그다음 폴더를 지운다.

- 왜: cwd 는 명령줄에 없다. 그래서 짐작이나 명령줄 검색으로는 폴더를 잡은 프로세스를 찾지 못한다(2026-12-01 실측).
````

### `skills/control-session/TRACK_BOARD.md`

설치 자리: ~/.claude/skills/control-session/TRACK_BOARD.md

````markdown
# 작업 현황 칸 — control-session 딸린 파일

[SKILL.md](SKILL.md) 의 「딸린 파일」 표가 이 파일을 부른다. 「출력 읽는 법」과 「이름과 설정」은 SKILL.md 에 있다.

`track-board.mjs` 는 트랙 진행을 표 하나로 보인다. 사용자가 herdr 칸 하나에 띄워 두고 본다.

- 표의 값은 git · herdr · MR 원천(선택: GitLab 또는 GitHub)에서 읽는다. 세션의 자기 보고는 읽지 않는다.
- 표 앞에 사용자가 할 일을 보인다. 아래 「내 차례」 절이다. 이 줄은 결정 기록과 진행 파일에서 읽는다.
- 읽기 전용이다. git 쓰기와 GitLab · GitHub 쓰기를 하지 않는다.
- 근거: 2026-12-03 작업 현황 칸 결정. 원래 환경에서 한 결정이다.

## 말이나 커맨드로 띄운다

herdr 안의 창에서 「현황 칸 띄워 줘」라고 말한다. 또는 `/track-board` 를 부른다.
커맨드는 `track-board.mjs --open` 을 1회 실행한다(`openBoard`).

| 지금 상태 | `--open` 이 하는 일(`planOpen`) |
| - | - |
| 어느 칸에서 이 작업공간의 watch 가 돈다 | 그 탭으로 옮긴다. 탭 이름은 보지 않는다 |
| `BOARD_TAB` 이름의 탭이 있다. 그 칸의 셸이 비어 있다 | 그 칸에서 watch 를 다시 실행한다 |
| 위 둘에 맞지 않는다 | `BOARD_TAB` 이름의 탭을 새로 만들고 watch 를 실행한다 |

- `--open` 은 Windows 에서만 돈다. 다른 OS 에서는 아래 「직접 실행 · 끄기」를 따른다.
  - 왜: 칸에서 도는 프로그램을 PowerShell 로 OS 프로세스 표에서 읽는다(`readProcesses` · `descendants`).
  - 왜: herdr `pane process-info` 는 칸에서 node 가 돌아도 셸만 보인다(2026-12-07 herdr 0.9.5 Windows 실측).
- 작업공간 이름은 watch 명령줄의 `--workspace` 로 가린다(`isWatch`).
  - 이름 없이 손으로 띄운 watch 는 이 작업공간의 것으로 본다.
- `BOARD_TAB` 탭에서 다른 프로그램이 돌면, 그 칸을 건드리지 않는다. 새 탭을 만든다.
- Claude 세션이 있는 칸은 현황 칸으로 세지 않는다.
- 새 탭은 원본 폴더의 herdr 작업공간에 만든다. 설정 `repos` 순서로 찾는다(`pickWorkspace`).
  - watch 는 첫 레포의 원본 폴더에서 돈다. 레포가 없으면 `root` 폴더에서 돈다.
  - 왜: 트랙의 herdr 작업공간은 트랙을 정리할 때 닫힌다. 그 안의 현황 칸도 같이 닫힌다.
- 실패하면, `ERROR:` 한 줄을 쓰고 종료코드 1 로 끝난다.
  - 예: herdr 밖이다(`HERDR_ENV` 가 `1` 이 아니다). herdr 가 없다. Windows 가 아니다.
- 이미 도는 watch 는 스크립트를 갱신해도 옛 코드로 돈다. 새 코드를 쓰려면, Ctrl+C 로 끄고 다시 띄운다.

## 직접 실행 · 끄기

1. herdr 칸이나 터미널 하나를 연다.
2. 설정 `root` 아래 폴더로 이동한다.
   - 다른 폴더이면, 3 단계 명령 뒤에 `--workspace <이름>` 을 붙인다.
3. 아래 명령을 실행한다.
   ```
   node ~/.claude/skills/control-session/track-board.mjs --watch
   ```
   - 칸을 지우고 주기마다 표를 다시 그린다. 기본 주기는 `DEFAULT_WATCH_SEC` 다.
   - 주기를 바꾸려면, 초를 `--watch` 뒤에 붙인다(`--watch 30`). 1 이상의 정수만 받는다(`parseArgs`).
   - 다음 화면은 이번 화면의 시작 시각에서 주기만큼 뒤에 그린다.
4. 끄려면, Ctrl+C 를 누른다.

- 1회만 보려면, 인자 없이 실행한다. 표를 한 번 쓰고 끝난다.
- 작업공간은 `pair-status.mjs` 와 같은 방법으로 고른다(`loadWorkspace`).
- 작업공간에 레포도 트랙도 결정 기록도 없으면, `레포 없음 (작업공간 <이름>)` 한 줄을 쓰고 끝난다. 종료코드는 0 이다.
  - 레포가 없어도 트랙이나 결정 기록이 있으면, 「내 차례」와 표를 쓴다.
- 인자가 틀리면, `ERROR: usage:` 줄을 쓰고 종료코드 1 로 끝난다.
- 설정 파일이 없거나 틀리면, `ERROR: settings file` 줄을 쓰고 종료코드 1 로 끝난다.
- 설정 `gitlab` · `github` 가 틀리면, `ERROR: settings` 줄을 쓰고 종료코드 1 로 끝난다(`boardSettings`).
  - 예: `github` 의 `repos.web` 이 `<owner>/<repo>` 꼴이 아니다. `gitlab` 과 `github` 를 함께 적었다.
- 표를 만들다 실패하면, 머리 줄 아래에 `ERROR:` 줄을 쓴다(`screen`). watch 는 다음 주기에 다시 읽는다.
- 레포 하나만 실패하면, 나머지 행은 보인다. 표 아래에 `ERROR: <쪽>: <이유>` 줄이 붙는다.
- 1회 실행은 `ERROR:` 줄이 있으면 종료코드 1 로 끝난다.

### MR 원천 설정

작업공간 항목에 둘 중 하나만 적는다. 레포의 `side` 마다 값이 하나씩 있어야 한다.

```json
"gitlab": { "host": "<gitlab host>", "projects": { "web": "<id>", "api": "<id>" } }
```

```json
"github": { "repos": { "web": "<owner>/myapp-web", "api": "<owner>/myapp-api" } }
```

## 내 차례

사용자가 할 일을 모든 트랙에서 모아 보인다. `pair-status.mjs` 는 출력 맨 위에, 현황 칸은 머리 줄 아래에 쓴다.
정의는 `my-turn.mjs` 의 `myTurn` · `turnLines` 다. 오래 기다린 것이 앞이다. 날을 모르는 것은 맨 뒤다.

| 항목 | 언제 나오나 | 그다음 할 일 |
| - | - | - |
| `질문 Q<번호>` | 결정 기록에 상대가 없는 열린 질문이 있다 | `answer` 로 적는다 |
| `눈 확인 R<번호>` | 태스크가 모두 `완료` 다. `확인 방법` 이 `사용자` 인 요구의 `결과` 가 비었다 | 진행 파일의 `결과` 칸에 적는다. 적는 창은 [TRACK_CLOSE.md](TRACK_CLOSE.md) 「요구 대조」 4 단계다 |
| `마무리 필요` | 태스크가 모두 `완료` 다. `확인 방법` 이 `사용자` 가 아닌 요구의 `결과` 가 비었다. 옛 체크 목록이면 `- [ ]` 가 있다 | [TRACK_CLOSE.md](TRACK_CLOSE.md) 「요구 대조」를 한다 |
| `커밋 · 푸시` | 태스크 · 요구 · 질문 조건은 `병합 승인` 과 같다. `진행` 인 쪽이 있고 `?` 인 쪽이 없다. 콜론 뒤는 `진행` 인 쪽이다 | 커밋하고 푸시한다. 기획 트랙은 사용자가 직접 한다 |
| `병합 승인` | 태스크가 모두 `완료` 이고 빈 요구 결과가 없다. 사용자의 답을 기다리는 질문이 없다. 푸시한 쪽이 있고 `진행` · `?` 인 쪽이 없다 | [work-session](../work-session/SKILL.md) 「기본 브랜치 병합」을 한다 |
| `기한 지난 협의` | 협의 트랙의 `기한` 이 오늘보다 앞이다. 끝나지 않은 태스크가 있다 | 새 기한이면, 「메타」 `기한` 을 고친다 |
| `결정 대기 <n>건` | 옛 진행 파일에 `D<번호>` 막힘 행이 있다 | 답을 `add` 로 적고, 그 행을 `완료` 로 고친다. 옛 결정 표가 있는 기획이면, [PLAN_TRACK.md](../work-session/PLAN_TRACK.md) 「결정 대기」의 예외를 따른다 |

- 「마무리 필요」는 이미 병합한 트랙에도 나온다. 콜론 뒤는 `빈 결과 R1, R3` 이나 `빈 항목 2개` 꼴이다.
  - 자기 진행 파일이 둘 이상일 때만 파일 이름이 붙는다.
- 빈 결과의 뜻은 [TRACK_CLOSE.md](TRACK_CLOSE.md) 「요구 대조」의 표가 정한다.
- 「커밋 · 푸시」의 쪽 이름 뒤에 `(원격 브랜치 지워짐)` 이 붙으면, 바로 푸시하지 않는다.
  - 뜻: 푸시했던 원격 브랜치가 없다. 합쳐서(squash) 병합한 트랙일 수 있다.
  - 바로 묻지도 않는다. [TRACK_CLOSE.md](TRACK_CLOSE.md) 「병합 확인」의 「squash 병합」 단계를 먼저 한다. 물을 때도 그 단계가 정한다.
  - 거기서 병합하지 않은 것이 확인되면, 보통의 「커밋 · 푸시」로 다룬다.
- 「상대 답 대기」에는 `ask` 에 `--to` 를 붙인 질문이 나온다. 「내 차례」 건수에 들지 않는다.
- 「못 읽음」은 판정하지 못한 트랙이다. 뜻과 할 일은 아래 「못 읽음의 까닭」 표에 있다.
- `내 차례 없음 (못 읽은 것 있음)` 은 할 일이 없다는 뜻이 아니다. 읽지 못한 것이 있다는 뜻이다.
- 이름 뒤의 `(트랙 없음)` 은 결정 기록만 남았다는 뜻이다. 닫을 때 기록을 옮기지 않았거나, 워크트리를 먼저 지웠다.
  - 남은 질문을 닫고 기록을 `done/` 으로 옮긴다. 방법은 [TRACK_CLOSE.md](TRACK_CLOSE.md) 「결정 기록 옮기기」다.
- 태스크 표가 빈 트랙은 「눈 확인」 · 「마무리 필요」 · 「커밋 · 푸시」 · 「병합 승인」이 나오지 않는다.
- 레포나 결정 기록을 읽지 못한 트랙은 「커밋 · 푸시」와 「병합 승인」이 나오지 않는다. 일을 마친 트랙이면, 「못 읽음」에 나온다.
- 현황 칸의 watch 만 아래처럼 줄인다. `pair-status.mjs` 와 1회 실행은 모두 보인다(`boardTurnLines`).
  - 줄마다 터미널 폭에 맞춰 자르고 `…` 을 붙인다.
  - 할 일이 `TURN_MAX` 를 넘으면, 앞의 것만 보인다. 그 아래에 `… 외 <n>건` 을 쓴다.
- 현황 칸은 병합된 MR 도 본다(`boardTurn`). 그래서 squash 로 병합한 트랙은 「커밋 · 푸시」와 「병합 승인」에 나오지 않는다.
  - `pair-status.mjs` 는 MR 을 읽지 않는다. 같은 트랙이 거기에는 두 항목 가운데 하나로 남을 수 있다.
- 상태 칸이 `MR 열림` 인 쪽은 git 에서 읽은 상태로 본다. `푸시됨` 이면 「병합 승인」, `진행` 이면 「커밋 · 푸시」다.

### 못 읽음의 까닭

트랙 이름 뒤 괄호에 까닭이 나온다.

| 괄호 안 | 뜻 | 할 일 |
| - | - | - |
| `진행 파일 <이름> 의 태스크 표` · `… 의 요구 표` | 표의 머리글이나 칸 수나 값이 템플릿과 다르다 | 그 표를 고친다 |
| `진행 파일 <이름> 의 기한` | 협의의 `기한` 이 날짜가 아니다 | 「메타」 `기한` 을 `YYYY-MM-DD` 로 고친다 |
| `진행 파일 <이름>` | 그 파일을 읽지 못했다. 끝에 `ERROR: 진행 파일 …` 줄도 붙는다 | 그 원인을 고치고 다시 실행한다 |
| `메타의 종류` | 「메타」 `종류` 의 값이 정해진 낱말이 아니다. 워크트리가 없는 트랙에 값이 없거나, 진행 파일마다 값이 다르다 | `코드` · `기획` · `협의` · `시험` · `단발` 가운데 하나로 고친다. 진행 파일이 여럿이면 값을 같게 한다 |
| `<쪽> 의 브랜치 없음` | 태스크가 끝났거나 진행 파일을 찾지 못한 트랙이다. 그 쪽이 detached 거나 rebase 가 멈췄다 | `git status` 로 가른다. rebase 는 마치거나 취소한다. detached 이면 사용자에게 알린다 |
| `<쪽> 의 폴더 없음` | 워크트리 폴더가 지워졌다. git 의 등록만 남았다 | 사용자에게 알린다. 일부러 지웠으면, `git worktree prune` 을 승인받고 한다 |
| `결정 기록 <n>번째 줄` · `결정 기록` | 기록의 꼴이 아닌 줄이 있거나 파일을 읽지 못했다. 끝에 `ERROR: 결정 기록 …` 줄도 붙는다. 종료코드는 1 이다 | 그 줄을 사용자에게 보인다. 추측해서 고치지 않는다 |
| `진행 파일 없음` | `진행` 이나 `푸시됨` 인 쪽이 있는데, 이 트랙의 진행 파일이 없다 | 「메타」 `브랜치` 를 확인한다. 파일이 없으면, [work-session](../work-session/SKILL.md) 「시작 절차」로 만든다 |
| `<쪽> 의 상태` | 태스크가 끝났거나 진행 파일을 찾지 못한 트랙이다. 그 쪽의 상태가 `?` 다 | [TRACK_CLOSE.md](TRACK_CLOSE.md) 「병합 확인」의 `?` 행을 따른다 |
| `읽지 못한 레포 있음` | 그 트랙의 다른 쪽을 모른다. `ERROR:` 줄에 레포가 있다 | 그 원인을 고치고 다시 실행한다 |

## 칸

행은 워크트리 한 쪽(web 또는 api)이다. 쪽은 설정 `repos` 순서로 쓴다. 워크트리가 없는 쪽은 행이 없다(`boardLines`).

- 원본 폴더 행이 맨 위다. 그다음은 가닥 순서다(`arrangeTracks`). 설정 `streams` 에 적은 순서가 우선순위다.
  - 가닥이 없는 트랙은 맨 뒤다. 표에는 가닥 이름을 쓰지 않는다. 이름은 `/pair-status` 의 `==` 줄로 본다.
- 워크트리가 없는 트랙(협의 · 단발)도 한 줄로 보인다. 트랙 칸은 진행 파일 이름이다. 상태 밖의 나머지 칸은 `-` 다.

| 칸 | 값 | 다른 값 |
| - | - | - |
| 탭 이름 | 그 폴더에서 도는 herdr 세션의 탭 `label`. 탭이 여럿이면 `,` 로 잇는다 | `-`: herdr 를 읽지 못했다. 또는 그 폴더에 세션이 없다 |
| 트랙 | 폴더 접미사. 원본 폴더는 `(root)` | - |
| 레포 | 설정 `side` 값(`web` · `api`) | - |
| 브랜치 | 브랜치 이름 | `(detached <커밋 7자>)` |
| 시작 | 워크트리 생성 시각(`MM-DD HH:mm`, 로컬 시각) | `-`: 원본 폴더다. 또는 시각을 읽지 못했다 |
| 커밋/푸시 | 로컬 upstream ref 와 비교한 `+ahead/-behind` | `no-up` · `gone` · `-` 는 아래 「pair-status 출력의 세부」 절과 같다. `MISSING`: 폴더가 없다 |
| MR | `<기본 브랜치>` 대상 최신 MR. GitLab 은 `!<iid> <state>`, GitHub 는 `#<번호> <state>` 꼴 | `-`: MR 이 없다. `?`: MR 원천을 읽지 못했다. 또는 설정 `gitlab` · `github` 가 없다 |
| 상태 | 아래 「상태」의 낱말 | `-`: 폴더가 없다. 또는 브랜치가 없다(detached) |

- 탭 이름은 세션 cwd 가 워크트리 경로와 같을 때만 맞는다(`tabLabelsByPath` · `tabCell`).
  - 경로의 `\` · `/` · `\\?\` 꼴과 대소문자는 맞춘다(`normPath`).
  - 하위 폴더에서 도는 세션은 맞지 않는다.
- 시작은 워크트리 git 폴더(`git rev-parse --absolute-git-dir`)의 생성 시각이다.
  - 그 시각이 없으면, 브랜치 reflog 의 가장 오래된 항목 시각을 쓴다(`startCell` · `parseReflogOldest`).
  - 시작은 프로세스가 도는 동안 처음 한 번만 읽는다(`readStart`).
- 첫 push 전에는 upstream 이 `origin/<기본 브랜치>` 일 수 있다. 그때 커밋/푸시 칸은 기본 브랜치와 비교한 값이다.
  - 푸시 여부는 「상태」 칸으로 본다.
- MR 은 이 브랜치에서 `<기본 브랜치>` 로 가는 MR 중 가장 최근에 갱신된 것이다(`pickMr`).
- GitHub PR 은 MR 과 같은 꼴로 바꿔 읽는다(`fromGithubPulls`). 이 문서에서 MR 은 GitHub PR 도 뜻한다.

  | GitHub PR 필드 | 바꾼 값 |
  | - | - |
  | `merged_at` 이 있다 | `merged` |
  | `merged_at` 이 없고 `state` 가 `open` 이다 | `opened` |
  | 위 둘이 아니다 | `closed` |
  | `head.sha` | MR `sha` |
  | `head.ref`. `head.repo` 와 `base.repo` 의 `full_name` 이 같을 때만 | MR 의 출발 브랜치 |

## 상태

git 에서 읽은 상태에 MR 을 겹친다(`judgeStatus`). 레포 쪽마다 따로 정한다. 위에서부터 처음 맞는 것을 쓴다.

| 순서 | 상태 | 조건 |
| - | - | - |
| 1 | `병합됨` | 최신 MR 이 `merged` 다. MR 의 `sha` 가 로컬 브랜치 끝 커밋과 같다 |
| 2 | `MR 열림` | 최신 MR 이 `opened` 다. git 에서 읽은 상태가 `푸시됨` 이나 `진행` 이다 |
| 3 | git 에서 읽은 상태 | 위 둘에 맞지 않는다. 낱말의 뜻은 [SKILL.md](SKILL.md) 「상태 줄」 표에 있다 |

- `병합됨` 뒤에는 `정리 필요` 나 `미커밋 있음` 이 붙는다.
- 1 이 있는 이유: 커밋을 합쳐서(squash) 병합하면, git 만으로는 병합을 알 수 없다.
- 푸시 판정은 upstream 이 아니라 `origin/<브랜치>` ref 로 한다(`isPushed`).
  - 왜: 첫 push 전 upstream 이 `origin/<기본 브랜치>` 다. 그 상태를 `푸시됨` 으로 세지 않는다.
- 병합 뒤 로컬 브랜치에 커밋을 더하면, `병합됨` 이 아니다. 브랜치 끝이 달라진다.
- git 은 브랜치 끝이 기본 브랜치에 들어 있을 때만 `시작 전` 이나 `병합됨` 으로 본다. 기본 브랜치에 없는 커밋이 하나라도 있으면 `진행` 이나 `푸시됨` 이다.
- 끝이 기본 브랜치에 들어 있어도, 브랜치 기록(reflog)으로 가리지 못하면 `?` 다. 아래 셋이 그 때다.
  - 기록이 없거나 앞부분이 지워졌다.
  - 만든 커밋이 지금 브랜치에 없다.
  - 원격의 같은 브랜치에서 받아, 어디서 만든 커밋인지 모른다.
- 위 셋의 `?` 는 「잃을 커밋이 있다」는 뜻이 아니다. 닫을 때는 [TRACK_CLOSE.md](TRACK_CLOSE.md) 「병합 확인」 표를 따른다.
- 원본 폴더 행은 트랙이 아니다. git 으로 병합을 판정하지 않는다(`rootStatus`).
  - MR 이 `merged` 이거나 `opened` 이면, 위 표의 1 · 2 처럼 `병합됨` · `MR 열림` 이다.
  - 그 밖에는 푸시할 커밋이 없으면 `푸시됨`, 있으면 `진행` 이다. 읽지 못했으면 `?` 다.

워크트리가 없는 트랙의 상태 칸은 아래와 같다(`soloStateText`).

| 순서 | 상태 | 조건 |
| - | - | - |
| 1 | `끝` | 진행 파일의 태스크가 모두 `완료` 다 |
| 2 | `기한 MM-DD` | 「메타」에 `기한` 이 있다. 날짜가 아니면 `기한 ?` 다 |
| 3 | `진행` | 위 둘에 맞지 않는다 |

## 머리 줄

표 위에 머리 줄 하나를 ASCII 로 쓴다. 꼴은 `headLine` 의 주석 예시에 있다.

| 자리 | 뜻 |
| - | - |
| `refreshed` | 이 화면을 그린 시각 |
| `every` | watch 주기(초). 1회 실행은 `once` 다 |
| `gitlab` · `github` | MR 원천 이름과 그 원천을 마지막으로 읽은 시각. 설정 `gitlab` · `github` 가 없으면 원천 이름 없이 `-` 만 쓴다 |
| `FAILED(<레포>)` | 마지막 MR 읽기가 실패한 레포. 원천 시각 뒤에 붙는다 |

- 칸 값이 그대로여도 `refreshed` 시각은 화면마다 바뀐다. 그래서 다시 그려졌는지 눈으로 가린다.

## 값의 출처와 부담

| 값 | 출처 | 읽는 빈도 |
| - | - | - |
| 브랜치 · 커밋/푸시 · git 에서 읽은 상태 | 로컬 git. `git fetch` 를 하지 않는다 | 화면마다 |
| 가닥 · 워크트리가 없는 트랙 | 진행 파일 「메타」와 「태스크」 표 | 화면마다 |
| 내 차례 | 결정 기록 · 진행 파일의 표 · 이 표의 상태 | 화면마다 |
| 시작 | 로컬 git 폴더 생성 시각 · reflog | 처음 1회 |
| 탭 이름 | `herdr tab list` · `herdr agent list` | 화면마다 |
| MR · 상태의 `MR 열림` · squash 병합 (GitLab) | GitLab API GET(`glab api`, 설정의 `host` 를 `GITLAB_HOST` 로 준다). 설정 `gitlab` 이 있을 때만 | 레포마다 1회, `MR_INTERVAL_MS` 마다 |
| MR · 상태의 `MR 열림` · squash 병합 (GitHub) | GitHub REST API GET `/repos/<owner>/<repo>/pulls`(Node 내장 `fetch`). 설정 `github` 가 있을 때만 | 레포마다 1회. 주기는 `mrIntervalMs` 가 정한다 |

- 스크립트는 fetch 하지 않는다. 다른 곳의 push 는 사용자가 fetch 해야 표에 들어간다.
  - 이 PC 의 워크트리에서 한 push 는 로컬 `origin/<브랜치>` ref 를 바꾼다. 그래서 다음 화면에 들어간다.
- MR 원천 호출은 `<기본 브랜치>` 대상 목록의 첫 페이지만 읽는다(GitLab `mrQuery` · GitHub `prQuery`). 브랜치는 로컬에서 맞춘다.
- MR 읽기가 실패하면, 다음 주기까지 다시 부르지 않는다(`frame`).
- herdr · glab · GitHub 호출은 `RUN_TIMEOUT_MS` 가 지나면 실패로 센다(`run` · `readPulls`).

### GitHub 인증

- 환경 변수 `GITHUB_TOKEN` 이 있으면, 그 값을 `Authorization: Bearer` 헤더로 보낸다(`githubHeaders`).
- `GITHUB_TOKEN` 이 없으면, 인증 없이 부른다. 공개 레포만 읽힌다.
- 비공개 레포는 읽기 권한이 있는 토큰이 필요하다. 토큰이 없으면 머리 줄에 `FAILED` 가 붙는다.
- 토큰 값은 화면과 로그에 쓰지 않는다. GitHub 호출의 오류 본문도 쓰지 않는다(`readPulls`).
- 인증 없는 호출은 IP 마다 시간당 60회로 제한된다. 그래서 읽기 주기를 늘린다.
  - 토큰이 없으면, 주기는 `GITHUB_ANON_INTERVAL_MS` 이상이다. 레포가 셋 이상이면, 그 수에 맞춰 더 늘린다(`mrIntervalMs`).
  - 근거: GitHub 문서 「Rate limits for the REST API」(docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api).
  - 같은 IP 의 다른 인증 없는 호출과 한도를 나눈다. 한도를 넘기면 `FAILED` 가 붙는다.

## pair-status 출력의 세부

`pair-status.mjs` 출력에서 [SKILL.md](SKILL.md) 「출력 읽는 법」에 없는 세부다.

- 쪽 줄은 설정 `repos` 의 `side` 마다 하나다. 원본 폴더의 접미사 자리는 `(root)` 다.
- `track:` 은 「메타」의 `브랜치` 가 그 워크트리의 브랜치와 같은 진행 파일에서 읽는다.
  - 왜: 워크트리에는 이미 병합한 다른 트랙의 진행 파일도 있다.
  - detached 이면, `없음(detached @<sha>)` 의 sha 가 워크트리 HEAD 와 같은 파일이다.
  - `상대` · `기한` · `산출물` 은 「메타」에 값이 있을 때만 붙는다.
  - 값이 틀렸거나, 맞는 파일이 여럿이고 값이 서로 다르면, 그 값은 `?` 다.
  - `종류` 가 없으면, 접미사로 정한다. `plan-` 은 기획, `test-` 는 시험, 그 밖은 코드다.
- `same` 칸: `Y` = 브랜치 이름이 모두 같다. `N` = 다른 이름이 있다. `-` = 비교할 브랜치가 둘이 안 된다(한쪽 없음 · detached).
- 추적 안 됨 건수는 git 기본 모드로 센다. 새 폴더 하나는 1건이다. 커밋 전인 진행 파일도 센다.
- ahead/behind 는 로컬에 있는 upstream ref 와 비교한 값이다. `no-up` 이면 upstream 이 없다. `gone` 이면 그 ref 가 사라졌다. `-` 이면 detached 다.
- 한쪽이 없으면 그 줄은 `-` 다. 폴더가 사라졌으면 `<브랜치> MISSING` 이다.
- `progress:` 는 그 쪽 워크트리의 `docs/plans/*.progress.md` 파일마다 한 줄이다. `## 태스크` 절의 첫 표에서 `상태` 칸을 센다.
  - 상태 단어는 `완료` · `진행` · `막힘` · `대기` 넷이다. 끝 괄호는 무시한다(`막힘(승인 필요)` = 막힘).
  - `decide` 는 상태가 막힘이고 `태스크` 칸이 `D<숫자>` 로 시작하는 행의 수다. 옛 방식의 결정 대기다.
  - 이 행은 `blocked` 에도 들어간다. `ID` 칸만 `D` 로 시작하면 세지 않는다.
- `unparsed` 의 까닭은 셋이다. 스크립트는 실패하지 않는다.
  - 절 · 표 · `상태` 칸이 없다.
  - 칸 수가 머리줄과 다르다.
  - 상태가 네 단어 밖이다.
- 파일 이름의 ASCII 밖 글자는 `?` 로 쓴다.
- 플래그 순서는 SKILL.md 「플래그 코드」 표의 순서로 고정이다. 정의는 `FLAG_ORDER` · `sideFlags` · `rowFlags` 에 있다.
  - 레포가 셋 이상이면, 일부 쪽에만 있는 플래그를 `:web+api` 꼴로 잇는다.
  - 레포가 하나인 작업공간에는 `UNPAIRED` 를 붙이지 않는다.

## 알려진 한계

- MR 원천을 읽지 못하거나 설정 `gitlab` · `github` 가 없으면, MR 칸은 `?` 다. 상태는 git 만으로 정한다.
  - 그래서 squash 로 병합한 브랜치가 `푸시됨` 으로 보일 수 있다.
- 「내 차례」 줄이 많으면, 표가 화면 아래로 밀린다. 그래서 watch 는 할 일을 `TURN_MAX` 건까지만 보인다.
  - 「상대 답 대기」 줄은 줄이지 않는다.
- 태스크를 모두 마치고 닫지 않은 협의 · 단발 트랙은 `끝` 으로 보인다. 닫으면 진행 파일이 `done/` 으로 옮겨져 사라진다.
- MR 원천은 작업공간 하나에 하나다. 레포마다 원천(GitLab 과 GitHub)이 다르면 쓰지 못한다.
- MR 목록 첫 페이지 밖의 MR 은 찾지 못한다. 그 행의 MR 칸은 `-` 다.
  - 첫 페이지는 최근에 갱신된 MR 이다. 크기는 `mrQuery` · `prQuery` 의 `per_page` 다.
- 포크에서 온 GitHub PR 은 맞추지 않는다. 그 행의 MR 칸은 `-` 다.
- GitHub 는 `github.com` 만 부른다(`GITHUB_API`). GitHub Enterprise Server 는 읽지 않는다.
- 탭 이름 칸은 herdr 탭 `label` 이다. 탭 이름을 바꾸지 않으면, herdr 기본 숫자(`1` · `2`)가 나온다.
  - 세션 제목(`terminal_title`)이나 agent 이름으로 대신하지 않는다.
- git 호출에는 timeout 이 없다(`track-state.mjs` 의 `git`). git 이 멈추면, watch 도 멈춘다.

## 한글

- 탭 `label` 은 변환 없이 UTF-8 그대로 쓴다.
- 표 정렬은 한글을 2칸으로 센다(`displayWidth`).
- 근거: 2026-12-03 herdr 칸 실측. 한글 탭 이름이 깨지지 않았다. 정렬도 맞았다(사용자 눈검증).
````

### `skills/control-session/DECISIONS.md`

설치 자리: ~/.claude/skills/control-session/DECISIONS.md

````markdown
# 결정 기록 쓰기 — control-session 딸린 파일

[control-session](SKILL.md) 과 [work-session](../work-session/SKILL.md) 의 「결정 기록」 절이 이 파일을 부른다.
꼭 지킬 줄은 그 두 절에 있다. `<기록 폴더>` 의 뜻은 두 문서의 「이름과 설정」 절이다.

결정 기록은 트랙의 질문(Q)과 결정(D)을 적는 파일이다. 트랙마다 하나다.
자리는 `<기록 폴더>/<트랙>.decisions.md` 다. 질문과 결정의 원본은 이 파일 하나다.

- git 밖에 있다. 그래서 어느 창이 적어도 다른 창이 바로 읽는다.
- `decide.mjs` 만 이 파일에 덧붙인다. 적은 줄은 고치지 않는다. Edit · Write 로 고치지 않는다.
- 첫 기록을 적을 때 스크립트가 파일을 만든다. 파일이 없으면, 아직 질문도 결정도 없다.

## 트랙 이름

| 트랙 | `<트랙>` 에 쓰는 이름 | 예 |
| - | - | - |
| 코드 · 기획 · 시험 | 워크트리 폴더의 접미사. 진행 파일의 이름이 아니다 | `cart` · `plan-search` · `test-cart` |
| 협의 · 단발 | 진행 파일 이름에서 `.progress.md` 를 뺀 것 | `order-fields` |

- 스크립트는 없는 트랙의 이름을 거절하고, 아는 이름을 모두 보인다. 그 가운데서 고른다. 대소문자까지 같아야 한다.
- 다른 트랙의 번호를 가리키면, 트랙 이름을 앞에 붙인다. 예: `plan-search D5`.
- 옛 결정 표가 있는 트랙의 D 를 가리키면, 자리를 함께 적는다. 예: `기획 문서 D3` · `결정 기록 D3`.

## 명령

```
node ~/.claude/skills/control-session/decide.mjs ask    <트랙> '<질문>' [--to '<상대>']
node ~/.claude/skills/control-session/decide.mjs answer <트랙> Q3 '<답>' [--replaces D2]
node ~/.claude/skills/control-session/decide.mjs add    <트랙> '<결정>' [--replaces D2]
node ~/.claude/skills/control-session/decide.mjs export <트랙>
```

| 언제 | 할 일 |
| - | - |
| 무엇을 정했다 | 정한 즉시 `add` 로 적는다. 세션이 스스로 정했으면, 본문에 근거를 적는다 |
| 사용자의 답 · 승인 · 행동을 기다리며 일이 막힌다 | `ask` 로 적은 뒤 묻는다 |
| 다른 사람이나 팀의 답을 기다린다 | `ask` 에 `--to '<상대>'` 를 붙인다 |
| 답이 왔다 | `answer` 로 적는다. 결정이 하나 생긴다 |
| 더 묻지 않게 됐다 | `answer` 에 `더 묻지 않는다 — <이유>` 를 적어 닫는다 |
| 정한 것이 바뀌었다 | 새 줄에 `--replaces D<번호>` 를 붙인다 |
| 정한 것이 여러 트랙에 걸친다 | 트랙마다 `add` 를 한 번씩 쓴다. 나중에 바뀌면, 그 트랙마다 `--replaces` 를 쓴다 |

- 스크립트는 지금 폴더로 작업공간을 고른다. 작업공간 밖이면, `--workspace <이름>` 을 붙인다.
- 선택지는 질문 본문에 적는다. 예: `쿠폰 칸을 어디에 두나? A: 결제 화면 / B: 장바구니`.
- 본문 안에는 작은따옴표를 쓰지 않는다. 인용은 「」 로 한다. 왜: 셸이 본문을 거기서 끊는다.
- 본문과 상대 이름은 낱말로 시작하고 한 칸 띄운다. 예: `경로 /cart 를 그대로 둔다`.
  - 왜: Git Bash 가 첫 낱말의 `/` 를 Windows 경로로 바꾼다. 둘째 낱말부터는 바꾸지 않는다.
  - `/cart` · `a=/cart` · `(/cart)` 로 시작하면, 스크립트가 거절한다.
  - `-I/cart` · `//cart` 로 시작하면, 스크립트가 막지 못한다.
- 상대 이름에 `—` 나 `·` 를 쓰지 않는다. 스크립트가 거절한다.
- 답을 기다리는 태스크는 `상태` 를 `막힘` 으로 고친다. `결과` 칸에는 `Q3 답 대기` 만 적는다.
  - 협의 트랙에서 상대의 답을 기다리는 행은 `진행` 이다. 기다리는 것이 그 트랙의 일이다.
  - 질문 본문을 진행 파일에 옮겨 적지 않는다.
  - 답이 오면, 두 칸을 고친다.
- 다른 창이 맡은 트랙의 답을 적으면, 그 창은 다음 입력 때 알림 훅으로 받는다.
  - 그 창이 답을 기다리며 멈춰 있으면, 그 창에 아무 말이나 입력해 달라고 사용자에게 말한다. 예: 「이어서 진행」.
    - 왜: 훅은 입력이 있을 때만 돈다. 멈춘 창은 답이 온 것을 모른다.
  - 훅을 걸지 않은 환경이면, 그 창에 답을 알려 달라고 사용자에게 말한다.
  - 훅은 창마다 본 기록을 `<기록 폴더>` 옆의 `seen/` 에 적는다. 이 파일은 지워도 된다.
- 태스크 표에 `D<번호>` 로 시작하는 막힘 행을 새로 만들지 않는다. `ask` 를 쓴다.
  - 그런 행이 이미 있는 옛 진행 파일은 그대로 둔다. 현황이 「결정 대기」로 센다.
  - 옛 결정 표가 있는 기획 문서는 예외다. [PLAN_TRACK.md](../work-session/PLAN_TRACK.md) 「결정 대기」 절을 따른다.

### `ask` 로 적지 않는 것

| 기다리는 것 | 대신 보이는 자리 | 왜 |
| - | - | - |
| 요구를 눈으로 확인하는 일 | 요구 표에서 `확인 방법` 이 `사용자` 이고 `결과` 가 빈 줄 | 태스크가 모두 끝나면, 현황이 「눈 확인」으로 보인다 |
| 일을 마친 트랙의 커밋 · 푸시 | 현황의 「커밋 · 푸시」 | git 상태에서 저절로 나온다. 적으면, 답을 `export` 한 문서를 또 커밋해야 한다 |
| 기획 트랙의 병합 승인 | 현황의 「병합 승인」 | 위와 같다. 문서를 푸시하면 나온다 |
| 실행 직전의 환경 승인(공유 환경 쓰기 등) | 현황에는 없다. 그 창에서 바로 묻는다 | 답은 진행 파일 「메타」 `승인` 칸 한 곳에만 적는다 |

- 눈 확인은 태스크로 만들지 않는다. 요구 표의 행으로만 둔다.
  - 왜: 끝나지 않은 태스크가 있으면, 현황에 「눈 확인」이 나오지 않는다.
- 태스크 중간에 눈 확인이 없으면 다음 일을 못 할 때는 `ask` 로 적고 묻는다.

### 결과를 판정한다

| 결과 | 할 일 |
| - | - |
| 종료코드 0. `D3 (Q3 의 답, D2 대체): <본문> → <파일 경로>` 꼴의 한 줄 | 적혔다. 번호를 이 줄에서 읽는다. 짐작하지 않는다 |
| 종료코드 1. `ERROR: <이유>` | 적히지 않았다. 이유를 읽고 고쳐서 다시 실행한다 |

- 성공 줄의 본문이 쓴 것과 같은지 확인한다. 괄호는 답 · 대체 · 상대가 있을 때만 나온다.
  - 결정의 본문이 다르면, `add` 에 `--replaces` 를 붙여 바로잡는다.
  - 질문의 본문이 다르면, `answer` 에 `더 묻지 않는다 — 본문을 잘못 적음` 을 적어 닫는다. 그다음 `ask` 로 다시 적는다.
- 같은 본문이 이미 있다고 거절하면, 다시 적지 않는다. 오류가 알린 번호를 쓴다.
- 이미 답한 질문이라고 거절하면, 오류가 알린 D 를 읽는다. 답이 바뀌었으면, `add` 에 `--replaces` 를 붙인다.
- 잠겨 있어서 실패하면, 오류의 잠금 파일(`<트랙>.decisions.lock`) 경로 · PID · 시각을 사용자에게 보인다. `export` 도 같다.
  - 스크립트는 남은 잠금 파일을 지우지 않는다. 사람이 지운다.
  - 그 PID 의 프로세스가 끝난 것을 확인하기 전에는 지우지 않는다. 지운 뒤 명령을 다시 돌린다.
- 기록 파일의 줄이 틀렸다고 하면, 줄 번호를 사용자에게 보인다. 세션이 추측해서 고치지 않는다.

## `export` 와 표시 구역

`export` 는 결정 기록의 사본을 레포 문서에 쓴다. 사본 자리는 아래 두 줄 사이다. 이 자리를 「표시 구역」이라고 부른다.

```
<!-- decide:start — decide.mjs export 가 만든다. 직접 고치지 않는다 -->
- D1 · 2026-01-02 — 한 장만 쓴다 (Q1: 쿠폰을 한 번에 여러 장 쓸 수 있나?)
- Q2 · 2026-01-02 — 환불 응답에 주문 번호를 넣어 주나? (결제팀의 답을 기다림)
<!-- decide:end -->
```

| 쓰는 문서 | 조건 |
| - | - |
| 그 트랙의 진행 파일 | 늘 쓴다. 「결정 기록」 절에 구역이 없으면, 제목 바로 아래에 넣는다 |
| 기획 문서 | 종류가 `기획` 이고, 「메타」 `기획 문서` 행의 파일에 구역이 있을 때만 쓴다 |

- 구역 안은 손으로 고치지 않는다. `- Q` 로 시작하는 줄은 열린 질문이다.
- 발견 · 제약 · 결함 · 시험 데이터는 결정이 아니다. 진행 파일 「결정 기록」 절의 구역 아래에 손으로 쓴다.
- 사본은 `export` 를 돌릴 때만 바뀐다. 최신 내용은 결정 기록에서 읽는다.

| 돌리는 때 | 왜 |
| - | - |
| 세션을 끝낼 때 | 진행 파일만 읽는 사람도 결정을 본다 |
| 병합 직전, 진행 파일을 커밋하기 전 | 결정이 레포에 남는다 |
| 트랙을 닫을 때 | 열린 질문이 0개인지 확인한다 |

출력은 문서마다 `바꿈: <경로>` 나 `그대로: <경로>` 한 줄이다. 마지막 줄은 아래 꼴이다.

```
결정 3 (대체됨 1) · 열린 질문 1
```

- 「열린 질문 0개」는 이 마지막 줄로만 확인한다.
- `## 결정 기록` 제목이 없다고 거절하면, 진행 파일에 그 제목을 더하고 다시 돌린다.
- 결정 기록이 없는데 표시 구역에 기록이 있다고 거절하면, `<기록 폴더>/done/` 을 본다.
  - `add` · `ask` 도 첫 기록을 적기 전에 같은 까닭으로 거절한다.
  - 거기에 그 기록이 있으면, 이미 닫은 트랙이다. `export` 를 돌리지 않는다. 사본은 그대로 맞다.
  - 거기에도 없으면, 사용자에게 알린다. 구역을 지워서 통과시키지 않는다.
- 기획 문서가 레포 밖을 가리키거나 값이 둘이라고 거절하면, 「메타」 `기획 문서` 행을 고친다. 레포 루트 기준 경로 하나만 쓴다.
- 표시 구역이 하나가 아니라고 거절하면, 시작 줄과 끝 줄이 한 쌍만 남게 손으로 고친다. 그다음 다시 돌린다.
- 읽은 뒤 쓰기 전에 파일이 바뀌었다고 거절하면, 다시 돌린다. 다른 창이 그 파일을 고친 것이다.
- `<파일>.decide.tmp` 가 남아 있어도 지울 필요가 없다. 다음 `export` 가 덮어쓴다.
- 자기 진행 파일이 없거나 둘 이상이라고 거절하면, 「메타」 `브랜치` 칸을 확인한다.
- 읽지 못한 레포나 진행 파일이 있거나 문서가 UTF-8 이 아니라고 거절하면, 그 원인을 고치고 다시 돌린다.
````

### `skills/control-session/settings.mjs`

설치 자리: ~/.claude/skills/control-session/settings.mjs

```js
// 설정 읽기와 작업공간 고르기. 이 폴더의 명령 스크립트가 함께 쓴다.
//
// 자리: ~/.claude/session-kit/config.json. 환경 변수 SESSION_KIT_CONFIG 로 바꾼다(시험용).
// 스킬 폴더에 두지 않는다. 플러그인을 갱신하면 그 폴더가 바뀌어 설정이 사라진다.
//
// { "workspaces": { "<이름>": {
//     "root": "<레포들이 있는 절대 경로>",
//     "repos": [{ "name": "<폴더 이름>", "side": "<짧은 쪽 이름>" }],   레포가 없으면 []
//     "baseBranch": "develop",                                          선택. 없으면 develop
//     "deployBranches": ["stage"],                                      선택. 포함 여부를 볼 배포 브랜치
//     "streams": [{ "id": "orders", "title": "주문" }],                 선택. 가닥. 적은 순서가 우선순위다
//     "gitlab": {...}, "github": {...}                                  선택. track-board.mjs 가 읽는다
// } } }
import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isInside, realOf } from './paths.mjs';

const SHAPE = '{ "workspaces": { "myapp": { "root": "<absolute folder>", "repos": ['
  + '{ "name": "myapp-web", "side": "web" }, { "name": "myapp-api", "side": "api" }] } } }';
const OLD_KEYS = ['workspace', 'feRepo', 'beRepo'];

// 쪽 이름은 플래그 꼬리(DIRTY:web+api)와 객체 키로 쓴다. 글자로 시작해야 키 순서가 설정 순서로 남는다.
const SIDE = /^[A-Za-z][A-Za-z0-9_-]*$/;

// 작업공간 이름은 폴더 이름으로 쓴다(tracksDir). 경로 기호, 점으로 시작하거나 끝나는 이름, Windows 장치 이름(con, nul 등)을 막는다.
const WORKSPACE_NAME = /^[\p{L}\p{N}_](?:[\p{L}\p{N} ._-]*[\p{L}\p{N}_-])?$/u;
const RESERVED_NAME = /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i;

// 가닥 id 는 「메타」 표 칸에 적는다. 괄호와 백틱은 읽을 때 떼므로, id 에 있으면 찾지 못한다.
const STREAM_ID = /^[^\s`|()]+$/;

const DEFAULT_BASE_BRANCH = 'develop';

export function settingsPath(env = process.env) {
  return env.SESSION_KIT_CONFIG || path.join(os.homedir(), '.claude', 'session-kit', 'config.json');
}

/** 레포에 없는 트랙 파일(결정 기록, 워크트리가 없는 트랙의 진행 파일)의 폴더. 설정 파일 옆이라 시험이 진짜 홈을 건드리지 않는다. */
export function tracksDir(workspaceName, env = process.env) {
  return path.join(path.dirname(settingsPath(env)), workspaceName, 'tracks');
}

const isText = (v) => typeof v === 'string' && v.trim() !== '';
const absent = (v) => v === undefined || v === null;

/** 트랙을 병합하는 기본 브랜치. */
export const baseBranchOf = ({ baseBranch }) => (isText(baseBranch) ? baseBranch : DEFAULT_BASE_BRANCH);

function checkWorkspace(name, ws) {
  const bad = (why) => new Error(`workspace "${name}": ${why}`);
  if (!WORKSPACE_NAME.test(name) || RESERVED_NAME.test(name)) throw bad('the name is used as a folder name: use letters, digits, blanks, . _ and -');
  if (!ws || typeof ws.root !== 'string' || !path.isAbsolute(ws.root)) throw bad('"root" must be an absolute path');
  if (!Array.isArray(ws.repos)) throw bad('"repos" must be a list ([] when there is no repo)');
  for (const r of ws.repos) {
    if (!r || typeof r.name !== 'string' || !r.name) throw bad('each repo needs a "name"');
    if (typeof r.side !== 'string' || !SIDE.test(r.side)) throw bad(`repo "${r.name}" needs a "side" (letters, digits, - and _)`);
  }
  for (const key of ['name', 'side']) {
    if (new Set(ws.repos.map((r) => r[key])).size !== ws.repos.length) throw bad(`two repos have the same "${key}"`);
  }
  if (!absent(ws.deployBranches) && !(Array.isArray(ws.deployBranches) && ws.deployBranches.every(isText))) {
    throw bad('"deployBranches" must be a list of branch names');
  }
  if (absent(ws.streams)) return;
  if (!Array.isArray(ws.streams)) throw bad('"streams" must be a list');
  for (const s of ws.streams) {
    if (!s || typeof s.id !== 'string' || !STREAM_ID.test(s.id)) throw bad('each stream needs an "id" without blanks, backticks, | or parentheses');
    if (!isText(s.title)) throw bad(`stream "${s.id}" needs a "title"`);
  }
  if (new Set(ws.streams.map((s) => s.id)).size !== ws.streams.length) throw bad('two streams have the same "id"');
}

/** 설정 파일 -> { <이름>: 작업공간 }. 파일이 없거나 꼴이 다르면 새 꼴을 안내하는 오류를 낸다. */
export function readWorkspaces(env = process.env) {
  const file = settingsPath(env);
  const bad = (why) => new Error(`settings file ${file}: ${why}`);
  let config;
  try {
    config = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); // PowerShell 5.1 이 BOM 을 붙인다
  } catch (err) {
    throw bad(err.code === 'ENOENT' ? `not found. Shape: ${SHAPE}` : err.message);
  }
  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  if (isObject(config) && OLD_KEYS.some((k) => k in config)) {
    throw bad(`the old shape (${OLD_KEYS.join(' / ')}) is not supported. New shape: ${SHAPE}`);
  }
  if (!isObject(config) || !isObject(config.workspaces)) throw bad(`needs "workspaces". Shape: ${SHAPE}`);
  const folders = new Set();
  for (const [name, ws] of Object.entries(config.workspaces)) {
    // Windows 폴더 이름은 대소문자를 가리지 않는다. 두 작업공간의 트랙 파일이 한 폴더에 섞인다.
    if (folders.has(name.toLowerCase())) throw bad(`workspace "${name}": another name differs only in letter case`);
    folders.add(name.toLowerCase());
    try {
      checkWorkspace(name, ws);
    } catch (err) {
      throw bad(err.message);
    }
  }
  return config.workspaces;
}

/**
 * 이름으로, 이름이 없으면 cwd 를 담은 root 로 고른다 -> { name, ...작업공간 }.
 * root 가 겹치면 가장 안쪽을 고른다. 같은 root 가 둘이면 고르지 않는다.
 */
export function selectWorkspace(workspaces, { name = null, cwd }) {
  const names = Object.keys(workspaces);
  const list = names.join(', ') || '(none)';
  if (name !== null) {
    if (!names.includes(name)) throw new Error(`unknown workspace "${name}". Workspaces: ${list}`);
    return { name, ...workspaces[name] };
  }
  const depth = (n) => realOf(workspaces[n].root).length;
  const holding = names.filter((n) => isInside(cwd, workspaces[n].root));
  const deepest = Math.max(...holding.map(depth));
  const hits = holding.filter((n) => depth(n) === deepest);
  if (hits.length !== 1) {
    const why = hits.length ? `${hits.join(' and ')} have the same root` : `no workspace root holds ${cwd}`;
    throw new Error(`${why}. Use --workspace <name>. Workspaces: ${list}`);
  }
  return { name: hits[0], ...workspaces[hits[0]] };
}

/** CLI 인자에서 `<flag> <값>` 을 뗀다 -> { value: 값 | null, rest: 남은 인자 }. */
export function takeArg(argv, flag, what = 'value') {
  const at = argv.indexOf(flag);
  if (at < 0) return { value: null, rest: argv };
  const value = argv[at + 1];
  if (!value || value.startsWith('--')) throw new Error(`${flag} needs a ${what}`);
  return { value, rest: [...argv.slice(0, at), ...argv.slice(at + 2)] };
}

/** CLI 인자에서 `--workspace <이름>` 을 뗀다 -> { name: 이름 | null, rest: 남은 인자 }. */
export function takeWorkspaceArg(argv) {
  const { value, rest } = takeArg(argv, '--workspace', 'name');
  return { name: value, rest };
}

/** 이 실행의 작업공간. */
export function loadWorkspace(name) {
  return selectWorkspace(readWorkspaces(), { name, cwd: process.cwd() });
}

/** 쪽 이름 -> 원본 레포 폴더. 순서는 설정 순서다. */
export function repoPaths(workspace) {
  return Object.fromEntries(workspace.repos.map((r) => [r.side, path.join(workspace.root, r.name)]));
}

/** 레포가 없는 작업공간의 출력 한 줄. */
export const noRepoLine = (workspace) => `레포 없음 (작업공간 ${workspace.name})`;
```

### `skills/control-session/settings.test.mjs`

설치 자리: ~/.claude/skills/control-session/settings.test.mjs

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { baseBranchOf, readWorkspaces, repoPaths, selectWorkspace, settingsPath, takeArg, takeWorkspaceArg, tracksDir } from './settings.mjs';

const tmp = mkdtempSync(path.join(os.tmpdir(), 'session-kit-settings-'));
test.after(() => rmSync(tmp, { recursive: true, force: true }));

/** 설정 파일을 쓰고 읽는다. text 는 객체이거나 파일 내용 그대로다. */
function read(text) {
  const file = path.join(tmp, 'config.json');
  writeFileSync(file, typeof text === 'string' ? text : JSON.stringify(text));
  return readWorkspaces({ SESSION_KIT_CONFIG: file });
}

const REPOS = [{ name: 'myapp-web', side: 'web' }, { name: 'myapp-api', side: 'api' }];
const ws = (over = {}) => ({ root: tmp, repos: REPOS, ...over });

// ---- 파일 읽기 ----

test('settingsPath: 기본 자리는 ~/.claude/session-kit/config.json, 환경 변수가 앞선다', () => {
  assert.equal(settingsPath({}), path.join(os.homedir(), '.claude', 'session-kit', 'config.json'));
  assert.equal(settingsPath({ SESSION_KIT_CONFIG: '/x/c.json' }), '/x/c.json');
});

test('readWorkspaces: 새 꼴을 읽는다. 아직 쓰지 않는 키가 있어도 된다', () => {
  const myapp = ws({ homeRepo: 'myapp-api', baseBranch: 'develop', deployBranches: ['stage'], streams: [], riskCommand: null });
  const personal = ws({ repos: [] });
  assert.deepEqual(read({ workspaces: { myapp, personal } }), { myapp, personal });
});

test('readWorkspaces: 맨 앞의 BOM 을 떼고 읽는다(PowerShell 5.1 의 -Encoding utf8)', () => {
  const workspaces = { myapp: ws() };
  assert.deepEqual(read(`\uFEFF${JSON.stringify({ workspaces })}`), workspaces);
});

test('readWorkspaces: 옛 꼴(feRepo · beRepo · workspace)이면 새 꼴을 안내하는 오류', () => {
  const old = { workspace: '/ws', feRepo: 'myapp-web', beRepo: 'myapp-api' };
  assert.throws(() => read(old), /old shape .*not supported\. New shape: \{ "workspaces": /);
  for (const key of Object.keys(old)) assert.throws(() => read({ [key]: old[key] }), /old shape/, key);
  // 새 꼴에 옛 키가 남아 있으면, 그 값이 조용히 무시되지 않게 막는다.
  assert.throws(() => read({ ...old, workspaces: { myapp: ws() } }), /old shape/);
});

test('readWorkspaces: 파일이 없거나 JSON 이 아니거나 workspaces 가 없으면 파일 경로가 든 오류', () => {
  assert.throws(() => readWorkspaces({ SESSION_KIT_CONFIG: path.join(tmp, 'none.json') }), /settings file .*none\.json: not found\. Shape: /);
  assert.throws(() => read('{ broken'), /settings file .*config\.json: /);
  for (const bad of [{}, [], 'null', { workspaces: [] }]) assert.throws(() => read(bad), /needs "workspaces"/, JSON.stringify(bad));
});

test('readWorkspaces: 작업공간 값이 틀리면 작업공간 이름과 까닭을 말한다', () => {
  const cases = [
    [null, /"root" must be an absolute path/],
    [ws({ root: 'work' }), /"root" must be an absolute path/],
    [ws({ repos: undefined }), /"repos" must be a list/],
    [ws({ repos: [{ side: 'web' }] }), /needs a "name"/],
    [ws({ repos: [{ name: 'myapp-web' }] }), /repo "myapp-web" needs a "side"/],
    [ws({ repos: [{ name: 'myapp-web', side: '1' }] }), /repo "myapp-web" needs a "side"/],
    [ws({ repos: [REPOS[0], { name: 'myapp-api', side: 'web' }] }), /two repos have the same "side"/],
    [ws({ repos: [REPOS[0], { name: 'myapp-web', side: 'api' }] }), /two repos have the same "name"/],
  ];
  for (const [value, why] of cases) {
    assert.throws(() => read({ workspaces: { myapp: value } }), (e) => /workspace "myapp": /.test(e.message) && why.test(e.message), String(why));
  }
});

test('readWorkspaces: streams 는 id 와 title 이 있고 id 가 겹치지 않는 목록이다. 없어도 된다', () => {
  const orders = { id: 'orders', title: '주문' };
  for (const ok of [undefined, null, [], [orders], [orders, { id: 'ops', title: '주문' }]]) {
    assert.doesNotThrow(() => read({ workspaces: { myapp: ws({ streams: ok }) } }), JSON.stringify(ok));
  }
  const cases = [
    ['orders', /"streams" must be a list/],
    [orders, /"streams" must be a list/],
    [['orders'], /needs an "id"/],
    [[null], /needs an "id"/],
    [[{ title: '주문' }], /needs an "id"/],
    [[{ id: 'my orders', title: '주문' }], /needs an "id"/],
    [[{ id: 'orders(new)', title: '주문' }], /needs an "id"/],
    [[{ id: 'orders' }], /stream "orders" needs a "title"/],
    [[{ id: 'orders', title: ' ' }], /stream "orders" needs a "title"/],
    [[orders, { id: 'orders', title: '결제' }], /two streams have the same "id"/],
  ];
  for (const [streams, why] of cases) {
    assert.throws(() => read({ workspaces: { myapp: ws({ streams }) } }), (e) => /workspace "myapp": /.test(e.message) && why.test(e.message), JSON.stringify(streams));
  }
});

test('readWorkspaces: deployBranches 는 글자 목록이다. 없어도 된다', () => {
  for (const ok of [undefined, null, [], ['stage', 'production']]) {
    assert.doesNotThrow(() => read({ workspaces: { myapp: ws({ deployBranches: ok }) } }), JSON.stringify(ok));
  }
  for (const bad of ['stage', { stage: true }, [1], ['stage', ''], [null]]) {
    assert.throws(() => read({ workspaces: { myapp: ws({ deployBranches: bad }) } }), /workspace "myapp": "deployBranches" must be a list of branch names/, JSON.stringify(bad));
  }
});

test('readWorkspaces: 작업공간 이름은 폴더 이름으로 쓸 수 있어야 한다', () => {
  for (const ok of ['myapp', 'my app', '내 작업', 'a.b-c_1', 'console']) assert.doesNotThrow(() => read({ workspaces: { [ok]: ws() } }), ok);
  for (const bad of ['', '.', '..', '../x', 'a/b', 'a\\b', 'C:', 'a*', 'a"b', 'x.', 'x ', ' x', '-x', 'a\nb', 'con', 'NUL', 'com1.x']) {
    assert.throws(() => read({ workspaces: { [bad]: ws() } }), /used as a folder name/, JSON.stringify(bad));
  }
  assert.throws(() => read({ workspaces: { shop: ws(), Shop: ws() } }), /workspace "Shop": another name differs only in letter case/);
});

test('tracksDir: 설정 파일 옆 <작업공간>/tracks. SESSION_KIT_CONFIG 를 주면 진짜 홈을 가리키지 않는다', () => {
  assert.equal(tracksDir('myapp', {}), path.join(os.homedir(), '.claude', 'session-kit', 'myapp', 'tracks'));
  assert.equal(tracksDir('myapp', { SESSION_KIT_CONFIG: path.join(tmp, 'config.json') }), path.join(tmp, 'myapp', 'tracks'));
});

test('baseBranchOf: 설정한 기본 브랜치, 없으면 develop', () => {
  assert.equal(baseBranchOf(ws({ baseBranch: 'main' })), 'main');
  assert.equal(baseBranchOf(ws()), 'develop');
  assert.equal(baseBranchOf(ws({ baseBranch: '' })), 'develop');
});

// ---- 고르기 ----

const dir = (...parts) => {
  const p = path.join(tmp, ...parts);
  mkdirSync(p, { recursive: true });
  return p;
};

test('selectWorkspace: cwd 를 담은 root 로 고른다. 이름이 앞부분만 같은 폴더는 담은 것이 아니다', () => {
  const spaces = { myapp: ws({ root: dir('work') }), personal: ws({ root: dir('work2'), repos: [] }) };
  assert.deepEqual(selectWorkspace(spaces, { cwd: dir('work', 'myapp-web', 'src') }), { name: 'myapp', ...spaces.myapp });
  assert.equal(selectWorkspace(spaces, { cwd: spaces.myapp.root }).name, 'myapp');
  assert.equal(selectWorkspace(spaces, { cwd: dir('work2', 'x') }).name, 'personal');
});

test('selectWorkspace: root 가 겹치면 안쪽 작업공간이 이긴다. 설정 순서와 상관없다', () => {
  const outer = ws({ root: dir('nest') });
  const inner = ws({ root: dir('nest', 'inner') });
  const cwd = dir('nest', 'inner', 'a');
  assert.equal(selectWorkspace({ outer, inner }, { cwd }).name, 'inner');
  assert.equal(selectWorkspace({ inner, outer }, { cwd }).name, 'inner');
  assert.equal(selectWorkspace({ inner, outer }, { cwd: dir('nest', 'b') }).name, 'outer');
});

test('selectWorkspace: 이름을 주면 cwd 와 상관없이 그 작업공간', () => {
  const spaces = { myapp: ws({ root: dir('work') }), personal: ws({ root: dir('work2') }) };
  assert.equal(selectWorkspace(spaces, { name: 'personal', cwd: spaces.myapp.root }).name, 'personal');
});

test('selectWorkspace: 못 고르면 이름 목록이 든 오류 — 밖 · 모르는 이름 · 같은 root · 빈 설정', () => {
  const spaces = { myapp: ws({ root: dir('work') }), personal: ws({ root: dir('work2') }) };
  assert.throws(() => selectWorkspace(spaces, { cwd: tmp }), /no workspace root holds .*--workspace <name>.*Workspaces: myapp, personal$/);
  assert.throws(() => selectWorkspace(spaces, { name: 'shop', cwd: spaces.myapp.root }), /unknown workspace "shop"\. Workspaces: myapp, personal$/);
  const same = { a: ws({ root: dir('work') }), b: ws({ root: dir('work') }) };
  assert.throws(() => selectWorkspace(same, { cwd: dir('work') }), /a and b have the same root\. .*Workspaces: a, b$/);
  assert.throws(() => selectWorkspace({}, { cwd: tmp }), /Workspaces: \(none\)$/);
});

test('selectWorkspace: cwd 가 root 안을 가리키는 정션이어도 고른다', (t) => {
  const spaces = { myapp: ws({ root: dir('work') }) };
  const link = path.join(tmp, 'link');
  try {
    symlinkSync(dir('work', 'myapp-web'), link, 'junction');
  } catch (e) {
    t.skip(`junction not available: ${e.code}`);
    return;
  }
  try {
    assert.equal(selectWorkspace(spaces, { cwd: link }).name, 'myapp');
  } finally {
    unlinkSync(link);
  }
});

// ---- 인자와 레포 경로 ----

test('takeWorkspaceArg: 어느 자리에 있어도 떼고 나머지 순서를 지킨다. 이름이 없으면 오류', () => {
  assert.deepEqual(takeWorkspaceArg(['--watch', '30']), { name: null, rest: ['--watch', '30'] });
  assert.deepEqual(takeWorkspaceArg(['--workspace', 'myapp', '--watch', '30']), { name: 'myapp', rest: ['--watch', '30'] });
  assert.deepEqual(takeWorkspaceArg(['--watch', '30', '--workspace', 'myapp']), { name: 'myapp', rest: ['--watch', '30'] });
  assert.throws(() => takeWorkspaceArg(['--workspace']), /needs a name/);
  assert.throws(() => takeWorkspaceArg(['--workspace', '--watch']), /needs a name/);
});

test('takeArg: 값이 빈 글이거나 다른 옵션이면 오류', () => {
  assert.deepEqual(takeArg(['a', '--to', '결제팀', 'b'], '--to'), { value: '결제팀', rest: ['a', 'b'] });
  assert.deepEqual(takeArg(['a'], '--to'), { value: null, rest: ['a'] });
  for (const argv of [['--to'], ['--to', ''], ['--to', '--replaces']]) assert.throws(() => takeArg(argv, '--to'), /^Error: --to needs a value$/);
});

test('repoPaths: root 와 폴더 이름을 이은 경로. 키는 쪽 이름이고 설정 순서다', () => {
  const p = repoPaths(ws({ root: '/ws' }));
  assert.deepEqual(Object.entries(p), [['web', path.join('/ws', 'myapp-web')], ['api', path.join('/ws', 'myapp-api')]]);
  assert.deepEqual(repoPaths(ws({ repos: [] })), {});
});
```

### `skills/control-session/paths.mjs`

설치 자리: ~/.claude/skills/control-session/paths.mjs

```js
// 경로 비교. 정션·심링크를 푼 실경로로 비교한다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** 실경로. 없는 경로는 절대 경로로만 바꾼다. */
export const realOf = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };

// Windows 는 드라이브 문자 대소문자가 갈릴 수 있다.
const sameFile = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);

/**
 * 부르는 모듈(import.meta.url)이 이 프로세스의 진입점이면 true.
 * node 는 import.meta.url 만 정션을 풀고 argv[1] 은 그대로 둔다. 그대로 비교하면 정션 경로로 실행할 때 조용히 안 돈다.
 */
export function isDirectRun(importMetaUrl) {
  return Boolean(process.argv[1]) && sameFile(realOf(process.argv[1]), realOf(fileURLToPath(importMetaUrl)));
}

/** dir 이 root 자신이거나 그 아래면 true. */
export function isInside(dir, root) {
  const rel = path.relative(realOf(root), realOf(dir));
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}
```

### `skills/control-session/track-state.mjs`

설치 자리: ~/.claude/skills/control-session/track-state.mjs

````js
// 트랙의 종류 · 가닥 · 상태를 정한다. 현황 · 현황 칸 · 결정 기록 스크립트가 함께 쓴다. 규칙은 여기 한 곳에만 둔다.
// 판정은 순수 함수이고, git 은 맨 아래 층에서 읽기만 한다. fetch 하지 않으므로 원격 정보는 마지막 fetch 기준이다.
// 판정하지 못하면 `?` 를 쓴다. 추정한 값을 쓰지 않는다.
import { execFile } from 'node:child_process';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

export const STATE = { unknown: '?', detached: '-', idle: '시작 전', merged: '병합됨', pushed: '푸시됨', doing: '진행' };

const KINDS = ['코드', '기획', '협의', '시험', '단발'];
const NO_STREAM = '가닥 없음';

/** 레포 하나에만 워크트리를 두는 트랙의 폴더 접미사 머리말 -> 종류. */
export const KIND_BY_PREFIX = { 'plan-': '기획', 'test-': '시험' };

// ---- 진행 파일의 표 ----

/** Markdown table row -> trimmed cells. `\|` inside a cell is text, not a column break. */
export function tableCells(line) {
  return line.trim().replace(/\\\|/g, '\u0000').replace(/^\|/, '').replace(/\|$/, '')
    .split('|').map((c) => c.replace(/\u0000/g, '|').trim());
}

/** 코드 블록(``` · ~~~)의 줄을 같은 길이의 빈칸으로 바꾼 글. 글자의 자리는 그대로다. 예시로 적은 제목과 표를 진짜로 읽지 않게 한다. */
export function hideCode(text) {
  let fence = null;
  return text.split('\n').map((line) => {
    const [, mark, rest] = /^\s*(`{3,}|~{3,})(.*)/.exec(line) ?? [];
    const blank = line.replace(/[^\r]/g, ' ');
    if (fence) {
      if (mark && mark.startsWith(fence) && rest.trim() === '') fence = null;
      return blank;
    }
    if (!mark || (mark[0] === '`' && rest.includes('`'))) return line; // 한 줄 안에서 닫은 백틱은 코드 블록이 아니다
    fence = mark;
    return blank;
  }).join('\n');
}

/** `heading` 줄 아래, 다음 큰 제목 앞까지의 줄(앞뒤 공백을 뗀다). 그 제목이 없으면 []. */
export function sectionLines(text, heading) {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const start = lines.indexOf(heading);
  if (start < 0) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => /^#{1,2}\s/.test(l));
  return end < 0 ? rest : rest.slice(0, end);
}

/** 절의 첫 표 -> 줄마다의 칸들. 첫 줄이 머리글이고 구분 줄은 뺀다. 절이나 표가 없으면 null, 구분 줄뿐이면 [] 다. */
export function sectionTable(text, heading) {
  const lines = sectionLines(text, heading);
  const start = lines.findIndex((l) => l.startsWith('|'));
  if (start < 0) return null;
  const rest = lines.slice(start);
  const end = rest.findIndex((l) => !l.startsWith('|'));
  return (end < 0 ? rest : rest.slice(0, end)).map(tableCells).filter((cells) => !cells.every((c) => /^:?-+:?$/.test(c)));
}

const META_ROWS = { 종류: 'kind', 가닥: 'stream', 상대: 'party', 기한: 'due', 산출물: 'output', 브랜치: 'branch', '기획 문서': 'plan' };

/** 괄호로 붙인 설명을 뗀다. 안쪽 괄호부터 뗀다. */
function withoutNotes(text) {
  const next = text.replace(/[(（][^()（）]*[)）]/g, ' ');
  return next === text ? text : withoutNotes(next);
}

const plain = (text) => withoutNotes(text).replace(/`/g, '').trim();

/** `## 메타` 아래 첫 표 -> { kind, stream, party, due, output, branch, plan }. 없는 행과 빈 칸(`-`)은 키가 없다. */
export function parseMeta(text) {
  const meta = {};
  for (const [name, value = ''] of sectionTable(text, '## 메타') ?? []) {
    const key = META_ROWS[plain(name)];
    if (key && !(key in meta) && value !== '' && value !== '-') meta[key] = value;
  }
  return meta;
}

/** 「메타」 `브랜치` · `기획 문서` 값 -> 적은 이름들. 괄호 안 설명은 버린다. 백틱이 있으면 백틱 안만 이름이다. */
export function writtenNames(value) {
  const bare = withoutNotes(value);
  const quoted = [...bare.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim());
  return quoted.length > 0 ? quoted : bare.split(/[\s,·]+/).filter(Boolean);
}

/** `없음(detached @<sha>)` 에 적은 sha 들. */
const writtenShas = (value) => [...value.matchAll(/@\s*([0-9a-f]{4,40})\b/gi)].map((m) => m[1].toLowerCase());

/**
 * 그 워크트리의 트랙이 쓰는 진행 파일 항목({ file, meta, ... })들. 워크트리에는 이미 병합한 다른 트랙의 진행 파일도 있다.
 * detached 워크트리(branch 가 null)는 적힌 sha 가 HEAD 와 맞는 파일을 쓴다. sha 를 적지 않은 파일은 하나뿐일 때만 쓴다.
 */
export function ownProgress({ branch, head, progress }) {
  const named = progress.filter(({ meta }) => meta.branch !== undefined && writtenNames(meta.branch).includes(branch ?? '없음'));
  if (branch) return named;
  const same = named.filter(({ meta }) => writtenShas(meta.branch).some((sha) => head.startsWith(sha)));
  const bare = named.filter(({ meta }) => writtenShas(meta.branch).length === 0);
  return same.length === 0 && bare.length === 1 ? bare : same;
}

/** pair-status 행의 트랙이 쓰는 진행 파일 항목들. 모든 쪽을 합친다. */
export const rowProgress = (row) => Object.values(row.sides).filter(Boolean).flatMap(ownProgress);

/** `기한` 값 -> 'YYYY-MM-DD'. 날짜가 아니면 '?'. */
function dueDate(value) {
  const found = /^\d{4}-\d{2}-\d{2}(?!\d)/.exec(plain(value));
  if (!found) return '?';
  const date = new Date(`${found[0]}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(found[0]) ? found[0] : '?';
}

/** 한 트랙의 「메타」들 -> { kind, stream, party, due, output }. 적은 값이 서로 다르면 고르지 않고 `?` 를 쓴다. */
function trackFrom(metas, defaultKind) {
  const only = (key, read = (value) => value) => {
    const values = new Set(metas.filter((m) => m[key] !== undefined).map((m) => read(m[key])));
    return values.size > 1 ? '?' : [...values][0] ?? null;
  };
  return {
    kind: only('kind', (value) => (KINDS.includes(plain(value)) ? plain(value) : '?')) ?? defaultKind,
    stream: only('stream', plain),
    party: only('party'),
    due: only('due', dueDate),
    output: only('output'),
  };
}

/** pair-status 행의 트랙. `종류` 가 없으면 폴더 접미사로 정한다. */
export function rowTrack(row) {
  const metas = rowProgress(row).map((p) => p.meta);
  const prefix = Object.keys(KIND_BY_PREFIX).find((p) => row.suffix.startsWith(p));
  return trackFrom(metas, KIND_BY_PREFIX[prefix] ?? '코드');
}

/** 워크트리가 없는 트랙. 폴더 접미사가 없어 `종류` 를 적지 않으면 정하지 못한다. */
export const soloTrack = (meta) => trackFrom([meta], '?');

/**
 * 항목({ track, ... })을 가닥으로 묶는다 -> [{ title, items }]. 순서는 설정 순서이고 「가닥 없음」이 맨 뒤다. 빈 묶음은 뺀다.
 * 설정에 가닥이 없으면 title 이 null 인 묶음 하나다. 묶음 안의 순서는 바꾸지 않는다.
 */
export function groupByStream(items, streams) {
  if (!streams?.length) return [{ title: null, items }];
  const ids = streams.map((s) => s.id);
  return [
    ...streams.map((s) => ({ title: s.title, items: items.filter((i) => i.track.stream === s.id) })),
    { title: NO_STREAM, items: items.filter((i) => !ids.includes(i.track.stream)) },
  ].filter((g) => g.items.length > 0);
}

/** 보이는 순서 -> { roots: 원본 폴더 행, groups: groupByStream 의 묶음 }. 워크트리가 없는 트랙은 묶음 안에서 뒤에 온다. */
export function arrangeTracks(rows, solos, streams) {
  const tracks = rows.filter((r) => r.suffix !== '');
  return { roots: rows.filter((r) => r.suffix === ''), groups: groupByStream([...tracks, ...solos], streams) };
}

/** `track:` 줄의 값. 예: `협의 · 주문 | 상대 <상대> | 기한 2026-01-05`. */
export function trackText(track, streams) {
  const name = track.stream === '?' ? '?' : streams?.find((s) => s.id === track.stream)?.title ?? NO_STREAM;
  const title = streams?.length ? ` · ${name}` : '';
  const extras = [['상대', track.party], ['기한', track.due], ['산출물', track.output]];
  return [track.kind + title, ...extras.filter(([, v]) => v !== null).map(([name, v]) => `${name} ${v}`)].join(' | ');
}

/** 태스크가 하나 이상이고 모두 완료면 true. counts 는 태스크 표의 건수이고, 읽지 못했으면 null 이다. */
export const isAllDone = (counts) => Boolean(counts) && counts.total > 0 && counts.done === counts.total;

/** 워크트리가 없는 트랙의 상태. git 이 없어 태스크와 기한으로 정한다. */
export function soloStateText({ counts, track }) {
  if (isAllDone(counts)) return '끝';
  return track.due ? `기한 ${track.due.replace(/^\d{4}-/, '')}` : STATE.doing;
}

// ---- 상태 ----

export const isMissing = (side) => side.prunable || side.exists === false;

export const isDirty = (side) => side.modified + side.untracked > 0;

/** 원격에서 지워진 브랜치를 아직 따라가면 true. side 는 `git status` 의 값이다. */
export const isUpstreamGone = (side) => Boolean(side.upstream) && side.ahead === null;

/** 원격 작업 브랜치(facts.sha)가 로컬 브랜치 끝과 같으면 true. */
export const isPushed = (facts, head) => Boolean(facts && facts.sha) && facts.sha === head;

/**
 * 워크트리 한 쪽의 상태. 위에서부터 처음 맞는 것이다.
 * facts = {
 *   unknown  git 이 실패했거나 기본 브랜치가 없다
 *   inBase   브랜치 끝이 기본 브랜치에 들어 있다. 아니면 병합되지 않은 커밋이 있다
 *   created  이 브랜치에서 만든 커밋이 있다. null 은 모른다는 뜻이다. inBase 일 때만 본다
 *   sha      원격 작업 브랜치의 끝, 없으면 null
 *   deploys  { <배포 브랜치>: 들어 있으면 true, 그 브랜치를 찾지 못하면 null }
 * }
 */
export function judgeState(side, facts) {
  if (facts.unknown) return STATE.unknown;
  if (!side.branch) return STATE.detached;
  if (!facts.inBase) return !isDirty(side) && isPushed(facts, side.head) ? STATE.pushed : STATE.doing;
  if (facts.created === null) return STATE.unknown;
  if (facts.created) return STATE.merged;
  return isDirty(side) ? STATE.doing : STATE.idle;
}

/** 상태와 덧붙이는 말. */
export function stateText(state, side) {
  if (state !== STATE.merged) return state;
  return `${state} · ${isDirty(side) ? '미커밋 있음' : '정리 필요'}`;
}

/** `state:` 줄의 값. 예: `병합됨 · 정리 필요 | stage 포함 | production 미포함`. */
export function stateLine(side, facts) {
  const state = judgeState(side, facts);
  const deploys = state === STATE.idle ? [] : Object.entries(facts.deploys ?? {});
  const word = (inside) => (inside === null ? '?' : inside ? '포함' : '미포함');
  return [stateText(state, side), ...deploys.map(([name, inside]) => `${name} ${word(inside)}`)].join(' | ');
}

// ---- 브랜치 reflog: 이 브랜치에서 커밋을 만들었나 ----

/** `git log -g --format=%gD%x09%H%x09%gs` -> Map(브랜치 -> [{ oid, message }]). 새 항목이 앞이다. */
export function parseReflogs(text) {
  const logs = new Map();
  for (const line of text.split(/\r?\n/)) {
    const [selector, oid, ...message] = line.split('\t');
    if (!oid) continue;
    const branch = selector.replace(/@\{.*\}$/, '').replace(/^refs\/heads\//, '');
    if (!logs.has(branch)) logs.set(branch, []);
    logs.get(branch).push({ oid, message: message.join('\t') });
  }
  return logs;
}

/** 항목이 한 일: 'made' 새 커밋을 만들었다, 'moved' 있던 커밋으로 옮겼다, null 모른다. */
export function entryKind({ oid, message }) {
  const onto = /^(?:rebase|pull)\b.*\(finish\): \S+ onto ([0-9a-f]+)/.exec(message);
  if (onto) return oid.startsWith(onto[1]) ? 'moved' : 'made'; // 옮길 커밋이 없던 rebase 는 onto 에서 끝난다
  if (/^branch: (?:Created from|Reset to) |^reset: moving to |^(?:merge|pull)\b.*: Fast-forward$|^cherry-pick: fast-forward$/.test(message)) return 'moved';
  return /^(?:commit|cherry-pick|revert|am)\b|^(?:merge|pull)\b.*: (?:Merge made by |In-index merge)/.test(message) ? 'made' : null;
}

/** 항목이 원격의 같은 브랜치를 가리키면 true. 다른 PC 에서 만든 커밋을 받았을 수 있다. */
function fromOwnRemote({ message }, branch) {
  const words = message.split(/[\s:]+/);
  return words.some((w, i) => w === `origin/${branch}` || w === `refs/remotes/origin/${branch}` || (w === branch && words[i - 1] === 'origin'));
}

// 받은 곳의 이름이 있는 빨리감기. 이름 없는 `git pull` 과 FETCH_HEAD 는 어디서 받았는지 모른다.
const NAMED_SOURCE = /^(?:merge|pull(?: -\S+)* [^\s-]\S*) (?!FETCH_HEAD)[^\s@]+: Fast-forward$/;

/**
 * 끝이 기본 브랜치에 들어 있는 브랜치에서, 여기서 만든 커밋이 있나 -> true | false | null(모른다).
 * madeLeft: 'made' 항목의 커밋이 브랜치에 남아 있다. shared: 원격에 같은 브랜치가 있거나 있었다.
 */
export function hasOwnCommits(entries, { branch, madeLeft, shared }) {
  if (madeLeft) return true;
  const birth = entries[entries.length - 1];
  if (!birth || !birth.message.startsWith('branch: Created from ')) return null; // 오래된 항목은 git 이 지운다
  const moves = entries.filter((e, i) => e !== birth && e.oid !== entries[i + 1].oid);
  const known = [birth, ...moves].every((e) => entryKind(e) === 'moved' && !fromOwnRemote(e, branch))
    && (!shared || moves.every((e) => NAMED_SOURCE.test(e.message)));
  return known ? false : null;
}

// ---- git 읽기 ----

export function git(cwd, args) {
  return new Promise((resolve, reject) => {
    execFile('git', ['-C', cwd, ...args], {
      windowsHide: true,
      maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
    }, (err, stdout, stderr) => {
      if (err) reject(new Error(`git -C ${cwd} ${args.join(' ')}: ${(stderr || err.message).trim().split(/\r?\n/)[0]}`));
      else resolve(stdout);
    });
  });
}

const linesOf = (text) => text.split(/\r?\n/).filter(Boolean);

/**
 * 레포의 브랜치 끝 -> { hasRemote, originUrl, heads: Map(브랜치 -> { oid, date, upstream }), origin: Map(브랜치 -> oid) }.
 * upstream 은 원격 브랜치를 지운 뒤에도 남는다.
 */
export async function readRefs(repo) {
  const [text, remotes] = await Promise.all([
    git(repo, ['for-each-ref', '--format=%(refname)%09%(objectname)%09%(committerdate:short)%09%(upstream)', 'refs/heads', 'refs/remotes/origin']),
    git(repo, ['remote', '-v']),
  ]);
  const originUrl = /^origin\t(.+?) \(fetch\)/m.exec(remotes)?.[1] ?? null;
  const refs = { hasRemote: remotes.trim() !== '', originUrl, heads: new Map(), origin: new Map() };
  for (const line of linesOf(text)) {
    const [name, oid, date, upstream] = line.split('\t');
    if (name.startsWith('refs/heads/')) refs.heads.set(name.slice('refs/heads/'.length), { oid, date, upstream });
    else refs.origin.set(name.slice('refs/remotes/origin/'.length), oid);
  }
  return refs;
}

/** 기본 · 배포 브랜치를 읽을 ref. 원격이 있으면 origin 의 것만 본다. 없으면 null. */
function trunkRef(refs, branch) {
  if (refs.hasRemote) return refs.origin.has(branch) ? `refs/remotes/origin/${branch}` : null;
  return refs.heads.has(branch) ? `refs/heads/${branch}` : null;
}

/** 끝이 ref 에 들어 있는 로컬 브랜치 이름. ref 가 null 이면 null. */
async function mergedInto(repo, ref) {
  if (!ref) return null;
  return new Set(linesOf(await git(repo, ['for-each-ref', `--merged=${ref}`, '--format=%(refname)', 'refs/heads']))
    .map((name) => name.slice('refs/heads/'.length)));
}

/** 원본 폴더와 워크트리마다 있는 git 폴더. */
async function readGitDirs(repo) {
  const common = path.resolve(repo, (await git(repo, ['rev-parse', '--git-common-dir'])).trim());
  const linked = await readdir(path.join(common, 'worktrees')).catch(() => []);
  return [common, ...linked.map((name) => path.join(common, 'worktrees', name))];
}

const readOr = (file) => readFile(file, 'utf8').catch(() => '');

/** git 이 FETCH_HEAD 에 적는 꼴의 주소: 로그인 정보, 끝의 `/` 와 `.git` 을 뗀다. */
const fetchedUrl = (url) => url.replace(/^([a-z][a-z0-9+.-]*:\/\/)[^/@]*@|^[^/\\:@]+@(?=[^/]+:)/i, '$1').replace(/\/+$/, '').replace(/\.git$/, '');

/** origin 의 기본 브랜치를 마지막으로 받은 시각, 모르면 null. FETCH_HEAD 는 워크트리마다 있고 마지막 fetch 하나만 담는다. */
async function readFetchedAt(gitDirs, originUrl, base) {
  if (!originUrl) return null;
  const want = `branch '${base}' of ${fetchedUrl(originUrl)}`;
  const times = await Promise.all(gitDirs.map(async (dir) => {
    const file = path.join(dir, 'FETCH_HEAD');
    const got = linesOf(await readOr(file)).some((line) => line.split('\t')[2] === want);
    return got ? (await stat(file)).mtimeMs : null;
  }));
  const known = times.filter((ms) => ms !== null);
  return known.length > 0 ? new Date(Math.max(...known)) : null;
}

/** rebase · bisect 하는 중인 브랜치 이름. 그 워크트리는 detached 로 보이지만 끝나면 브랜치로 돌아온다. */
async function readBusyBranches(gitDirs) {
  const names = ['rebase-merge/head-name', 'rebase-apply/head-name', 'BISECT_START'];
  const texts = await Promise.all(gitDirs.flatMap((dir) => names.map((name) => readOr(path.join(dir, name)))));
  return new Set(texts.map((text) => text.trim().replace(/^refs\/heads\//, '')).filter(Boolean));
}

const CONTAINS_LIMIT = 200; // Windows 명령줄 길이 안에 든다

/** oids 가운데 하나라도 브랜치에 들어 있으면 true. 대개 브랜치 끝이 그 커밋이라 git 을 부르지 않는다. */
async function holdsAny(repo, branch, tip, oids) {
  if (oids.length === 0 || oids.includes(tip)) return oids.length > 0;
  const args = oids.slice(0, CONTAINS_LIMIT).flatMap((oid) => ['--contains', oid]);
  return (await git(repo, ['for-each-ref', '--format=%(refname)', ...args, `refs/heads/${branch}`])).trim() !== '';
}

/**
 * 레포의 모든 로컬 브랜치 -> { hasRemote, baseFound, fetchedAt, busy, heads, branches: Map(브랜치 -> judgeState 의 facts) }.
 * 브랜치마다 git 을 부르지 않게 ref 와 reflog 를 한 번에 읽는다.
 */
export async function readRepoState(repo, refs, { base, deploys }) {
  const trunks = [base, ...deploys];
  const [gitDirs, inBase, reflogs, ...inDeploys] = await Promise.all([
    readGitDirs(repo),
    mergedInto(repo, trunkRef(refs, base)),
    // 출력 인코딩을 고정한다. 설정이 다르면 한글 브랜치 이름을 찾지 못한다
    git(repo, ['log', '-g', '--encoding=UTF-8', '--format=%gD%x09%H%x09%gs', ...trunks.map((name) => `--exclude=${name}`), '--branches']).then(parseReflogs),
    ...deploys.map((name) => mergedInto(repo, trunkRef(refs, name))),
  ]);
  const [fetchedAt, busy] = await Promise.all([readFetchedAt(gitDirs, refs.originUrl, base), readBusyBranches(gitDirs)]);
  const ownCommits = async (branch, { oid, upstream }) => {
    const entries = reflogs.get(branch) ?? []; // 기본 · 배포 브랜치는 트랙이 아니라 비어 있고, 상태가 `?` 가 된다
    const madeLeft = await holdsAny(repo, branch, oid, entries.filter((e) => entryKind(e) === 'made').map((e) => e.oid));
    return hasOwnCommits(entries, { branch, madeLeft, shared: refs.origin.has(branch) || upstream === `refs/remotes/origin/${branch}` });
  };
  const branches = await Promise.all([...refs.heads].map(async ([branch, head]) => {
    const merged = inBase !== null && inBase.has(branch);
    return [branch, {
      unknown: inBase === null,
      inBase: merged,
      created: merged ? await ownCommits(branch, head) : null,
      sha: refs.origin.get(branch) ?? null,
      deploys: Object.fromEntries(deploys.map((name, i) => [name, inDeploys[i] && inDeploys[i].has(branch)])),
    }];
  }));
  return { hasRemote: refs.hasRemote, baseFound: inBase !== null, fetchedAt, busy, heads: refs.heads, branches: new Map(branches) };
}

/** 워크트리의 facts. state 가 null 이면 읽지 못한 레포다. */
export function factsOf(state, branch) {
  if (!state) return { unknown: true };
  if (branch) return state.branches.get(branch) ?? { unknown: true };
  return { unknown: !state.baseFound };
}

/** 병합됐고 워크트리가 없는 로컬 브랜치 이름. */
export function leftoverBranches(state, worktrees) {
  const used = new Set([...state.busy, ...worktrees.map((wt) => wt.branch)]);
  return [...state.heads].filter(([branch, { oid }]) => !used.has(branch)
    && judgeState({ branch, head: oid, modified: 0, untracked: 0 }, state.branches.get(branch)) === STATE.merged)
    .map(([branch]) => branch);
}

export const pad2 = (n) => String(n).padStart(2, '0');

/** 현지 날짜 `YYYY-MM-DD`. */
export const localDay = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/** 현지 시각 `YYYY-MM-DD HH:mm`. */
export const localMinute = (d) => `${localDay(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

/** `fetched:` 줄의 한 레포 값. 원격이 없으면 `-`, 시각을 모르면 `?`. */
export function fetchedText(state) {
  if (state && !state.hasRemote) return '-';
  return state && state.fetchedAt ? localMinute(state.fetchedAt) : '?';
}
````

### `skills/control-session/track-state.test.mjs`

설치 자리: ~/.claude/skills/control-session/track-state.test.mjs

`````js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  hideCode,
  arrangeTracks, entryKind, factsOf, fetchedText, groupByStream, hasOwnCommits, isPushed, judgeState, leftoverBranches,
  ownProgress, parseMeta, parseReflogs, readRefs, readRepoState, rowTrack, sectionTable, soloStateText, soloTrack, stateLine, trackText, writtenNames,
} from './track-state.mjs';

// 기대값은 docs/design-v2.md 「1. 트랙 종류와 끝 조건」 「4. git 에서 읽는 상태」에서 쓴다.

const HEAD = 'a'.repeat(40);
const OTHER = 'b'.repeat(40);
const side = (over = {}) => ({ branch: 'feat/x', head: HEAD, modified: 0, untracked: 0, progress: [], ...over });
const DIRTY = { modified: 1 };

// ---- 상태 판정의 순서 ----

test('judgeState: 위에서부터 처음 맞는 상태', () => {
  const none = { created: false, inBase: true, sha: null };
  const merged = { created: true, inBase: true, sha: HEAD };
  const pushed = { created: true, inBase: false, sha: HEAD };
  const cases = [
    ['git 실패', side(), { unknown: true }, '?'],
    ['기본 브랜치를 찾지 못하면 detached 도 ?', side({ branch: null }), { unknown: true }, '?'],
    ['detached', side({ branch: null }), {}, '-'],
    ['reflog 가 없다', side(), { ...merged, created: null }, '?'],
    ['만든 커밋도 미커밋 변경도 없다', side(), none, '시작 전'],
    ['만든 커밋은 없고 미커밋 변경이 있다', side(DIRTY), none, '진행'],
    ['기본 브랜치에 없는 커밋이 있으면 누가 만들었든 진행', side(), { ...none, inBase: false }, '진행'],
    ['만든 커밋을 모르는데 미커밋 변경이 있다', side(DIRTY), { ...merged, created: null }, '?'],
    ['만든 커밋이 있고 끝이 기본 브랜치에 있다', side(), merged, '병합됨'],
    ['병합 뒤 미커밋 변경', side(DIRTY), merged, '병합됨'],
    ['원격 작업 브랜치가 로컬과 같다', side(), pushed, '푸시됨'],
    ['만든 커밋을 몰라도 푸시됨', side(), { ...pushed, created: null }, '푸시됨'],
    ['같지만 미커밋 변경이 있다', side({ untracked: 1 }), pushed, '진행'],
    ['원격 작업 브랜치가 로컬과 다르다', side(), { ...pushed, sha: OTHER }, '진행'],
    ['원격 작업 브랜치가 없다', side(), { ...pushed, sha: null }, '진행'],
  ];
  for (const [name, s, facts, want] of cases) assert.equal(judgeState(s, facts), want, name);
});

test('isPushed: 원격 작업 브랜치가 있고 로컬 끝과 같다', () => {
  assert.equal(isPushed({ sha: HEAD }, HEAD), true);
  assert.equal(isPushed({ sha: OTHER }, HEAD), false);
  assert.equal(isPushed({ sha: null }, undefined), false);
});

test('stateLine: 병합됨에 말을 덧붙이고, 배포 브랜치마다 포함 여부를 적는다. 시작 전에는 적지 않는다', () => {
  const deploys = { stage: true, production: false, hotfix: null };
  const merged = { created: true, inBase: true, sha: null, deploys };
  assert.equal(stateLine(side(), merged), '병합됨 · 정리 필요 | stage 포함 | production 미포함 | hotfix ?');
  assert.equal(stateLine(side({ untracked: 1 }), merged), '병합됨 · 미커밋 있음 | stage 포함 | production 미포함 | hotfix ?');
  assert.equal(stateLine(side(), { ...merged, created: false }), '시작 전');
  assert.equal(stateLine(side({ branch: null }), {}), '-');
  assert.equal(stateLine(side(), { created: true, inBase: false, sha: HEAD, deploys: {} }), '푸시됨');
});

// ---- 「메타」 표 ----

const metaDoc = (rows, eol = '\n') => ['# x', '', '## 메타', '', '| 항목 | 값 |', '| - | - |', ...rows, '', '## 태스크', '', '| 종류 | 시험 |', ''].join(eol);

test('parseMeta: 정한 행만 읽는다. 다른 행 · 빈 칸 · 다른 절의 표는 읽지 않는다', () => {
  const rows = ['| 목표 | 가닥 정리 |', '| 종류 | 협의 |', '| 가닥 | orders |', '| `상대` | 결제팀 \\| 운영팀 |', '| 기한 | 2026-01-05 |', '| 산출물 | - |', '| 브랜치 | |'];
  const want = { kind: '협의', stream: 'orders', party: '결제팀 | 운영팀', due: '2026-01-05' };
  assert.deepEqual(parseMeta(metaDoc(rows)), want);
  assert.deepEqual(parseMeta(metaDoc(rows, '\r\n')), want);
  assert.deepEqual(parseMeta(metaDoc(['| 산출물 | docs/a.html |', '| 브랜치 | `feat/x` |'])), { output: 'docs/a.html', branch: '`feat/x`' });
  assert.deepEqual(parseMeta(metaDoc(['| 기획 문서 | `docs/plans/cart.md` |'])), { plan: '`docs/plans/cart.md`' });
  assert.deepEqual(parseMeta('# x\n\n| 종류 | 코드 |\n'), {});
});

test('sectionTable: 절의 첫 표만 읽는다. 작은 제목(`###`)은 절 안이고, 다음 큰 제목에서 끝난다', () => {
  const text = ['## 태스크', '', '### 1차', '', '| T | 상태 |', '| - | :-: |', '| 1 | 완료 |', '', '| T | 상태 |', '| 2 | 진행 |', '', '## 막힘', ''].join('\r\n');
  assert.deepEqual(sectionTable(text, '## 태스크'), [['T', '상태'], ['1', '완료']]);
  assert.equal(sectionTable(`## 막힘\n\n${text}`, '## 막힘'), null); // 뒤 절의 표를 읽지 않는다
  assert.equal(sectionTable(text, '## 메타'), null);
});

test('writtenNames: 백틱이나 설명이 붙은 값에서 이름만 뗀다', () => {
  const cases = [
    ['feat/x', ['feat/x']],
    ['feat/x (web · api)', ['feat/x']],
    ['`feat/x` (기준 `origin/develop` @1234567)', ['feat/x']],
    ['web `feat/x`(develop `1234567` 기준) · api `feat/y`(develop 기준) · 둘 다 upstream 없음', ['feat/x', 'feat/y']],
    ['`feat/x`(web · api). develop 에서 갈라졌다(web `1234567`).', ['feat/x']],
    ['없음(detached @1234567)', ['없음']],
    ['`없음(detached @1234567)`', ['없음']],
    ['docs/plans/cart.md (정본은 `docs/prd.md`)', ['docs/plans/cart.md']],
  ];
  for (const [value, want] of cases) assert.deepEqual(writtenNames(value), want, value);
});

const withMeta = (branch, ...metas) => side({ branch, progress: metas.map((meta) => ({ file: 'x.progress.md', counts: null, meta })) });

test('ownProgress: 브랜치가 똑같은 진행 파일만 그 워크트리의 것이다', () => {
  const owns = (value, branch) => ownProgress(withMeta(branch, { branch: value })).length === 1;
  assert.equal(owns('`feat/x` (web · api)', 'feat/x'), true);
  assert.equal(owns('`feat/old`', 'feat/x'), false);
  assert.equal(owns('`feat/x-2`', 'feat/x'), false); // 앞부분만 같다
  assert.equal(owns('`feat/y` (기준 `feat/x`)', 'feat/x'), false); // 설명에 나온 이름이다
  assert.equal(owns(undefined, 'feat/x'), false); // 브랜치 행이 없다
  assert.equal(owns('`feat/x`', null), false);
  assert.equal(owns(undefined, null), false);
});

test('ownProgress: detached 는 적은 sha 가 HEAD 의 앞자리인 파일, sha 가 없는 파일은 하나뿐일 때만', () => {
  const [mine, old, bare] = ['없음(detached @aaaaaaa)', '`없음(detached @1234567)`', '없음'].map((branch) => ({ branch }));
  const picked = (...metas) => ownProgress(withMeta(null, ...metas)).map((p) => p.meta); // HEAD 는 aaaa… 다
  assert.deepEqual(picked(old, mine), [mine]);
  assert.deepEqual(picked(old), []);
  assert.deepEqual(picked(old, bare), [bare]);
  assert.deepEqual(picked(bare, { ...bare }), []);
  assert.deepEqual(picked(bare, mine), [mine]);
});

// ---- 종류와 가닥 ----

const rowOf = (suffix, sides) => ({ suffix, sides });

test('rowTrack: 종류가 없으면 폴더 접미사로 정한다 — plan- 기획, test- 시험, 그 밖은 코드', () => {
  const kind = (suffix, meta = {}) => rowTrack(rowOf(suffix, { web: withMeta('feat/x', { branch: 'feat/x', ...meta }), api: null })).kind;
  assert.equal(kind('plan-cart'), '기획');
  assert.equal(kind('test-cart'), '시험');
  assert.equal(kind('cart'), '코드');
  assert.equal(kind('planner'), '코드');
  assert.equal(kind('plan-cart', { kind: '`코드`' }), '코드'); // 적은 값이 접미사보다 앞선다
  assert.equal(kind('cart', { kind: '코두' }), '?'); // 모르는 낱말은 짐작하지 않는다
});

test('rowTrack: 브랜치가 다른 옛 진행 파일의 값을 쓰지 않고, 한쪽 레포에만 있는 진행 파일도 쓴다', () => {
  const old = { branch: '`feat/old`', kind: '기획', stream: 'old', due: '2025-01-01' };
  const mine = { branch: '`feat/x`', kind: '코드', stream: '`orders`(주문)', due: '2026-01-05 (월)' };
  const row = rowOf('x', { web: withMeta('feat/x', old), api: withMeta('feat/x', old, mine), app: null });
  assert.deepEqual(rowTrack(row), { kind: '코드', stream: 'orders', party: null, due: '2026-01-05', output: null });
  assert.equal(rowTrack(rowOf('x', { web: withMeta('feat/x', old) })).stream, null);
});

test('rowTrack: 맞는 파일이 여럿이고 값이 다르면 그 값만 ?, 가닥이 ? 면 「가닥 없음」에 묶는다', () => {
  const a = { branch: 'feat/x', kind: '코드', stream: 'pay', due: '2026-01-05', party: '결제팀' };
  const b = { branch: 'feat/x', kind: '`코드`', stream: 'orders', due: '2026-01-06', output: 'a.html' };
  const want = { kind: '코드', stream: '?', party: '결제팀', due: '?', output: 'a.html' };
  const together = rowTrack(rowOf('x', { web: withMeta('feat/x', a, b) }));
  assert.deepEqual(together, want);
  assert.deepEqual(rowTrack(rowOf('x', { web: withMeta('feat/x', a), api: withMeta('feat/x', b) })), want); // 쪽이 달라도 같다
  assert.equal(rowTrack(rowOf('x', { web: withMeta('feat/x', a, { ...b, kind: '기획' }) })).kind, '?');
  assert.deepEqual(groupByStream([{ track: together }], STREAMS).map((g) => g.title), ['가닥 없음']);
  assert.equal(trackText(together, STREAMS), '코드 · ? | 상대 결제팀 | 기한 ? | 산출물 a.html');
});

test('soloTrack: 폴더 접미사가 없으므로 종류를 적지 않으면 ?, 날짜가 아닌 기한도 ?', () => {
  assert.equal(soloTrack({}).kind, '?');
  assert.equal(soloTrack({ kind: '단발' }).kind, '단발');
  for (const due of ['다음 주', '2026-1-5', '2026-13-40', '2026-02-30']) assert.equal(soloTrack({ due }).due, '?', due);
});

const STREAMS = [{ id: 'pay', title: '결제' }, { id: 'orders', title: '주문' }];
const inStream = (name, stream) => ({ name, track: { stream } });

test('groupByStream: 설정 순서로 묶고, 없는 값과 모르는 값은 「가닥 없음」으로 맨 뒤에 둔다', () => {
  const items = [inStream('a', 'orders'), inStream('b', null), inStream('c', 'nowhere'), inStream('d', 'pay'), inStream('e', 'orders')];
  const names = (streams) => groupByStream(items, streams).map((g) => [g.title, g.items.map((i) => i.name).join('')]);
  assert.deepEqual(names(STREAMS), [['결제', 'd'], ['주문', 'ae'], ['가닥 없음', 'bc']]);
  assert.deepEqual(names([STREAMS[1], STREAMS[0]]), [['주문', 'ae'], ['결제', 'd'], ['가닥 없음', 'bc']]);
  assert.deepEqual(names([{ id: 'ship', title: '배송' }, ...STREAMS]).map(([title]) => title), ['결제', '주문', '가닥 없음']); // 빈 가닥은 뺀다
  for (const unset of [undefined, null, []]) assert.deepEqual(names(unset), [[null, 'abcde']]);
});

test('arrangeTracks: 원본 폴더는 묶지 않고, 워크트리 없는 트랙은 묶음 안에서 뒤에 온다', () => {
  const root = { suffix: '', track: { stream: null } };
  const row = { suffix: 'z', track: { stream: 'pay' } };
  const solo = inStream('a', 'pay');
  assert.deepEqual(arrangeTracks([root, row], [solo], STREAMS), { roots: [root], groups: [{ title: '결제', items: [row, solo] }] });
});

test('trackText: 종류 · 가닥 이름, 그리고 적은 행만', () => {
  const track = { kind: '협의', stream: 'orders', party: '결제팀', due: '2026-01-05', output: null };
  assert.equal(trackText(track, STREAMS), '협의 · 주문 | 상대 결제팀 | 기한 2026-01-05');
  assert.equal(trackText(track, undefined), '협의 | 상대 결제팀 | 기한 2026-01-05');
  assert.equal(trackText({ kind: '단발', stream: 'x', party: null, due: null, output: 'a.html' }, STREAMS), '단발 · 가닥 없음 | 산출물 a.html');
});

test('soloStateText: 모두 완료면 끝, 기한이 있으면 기한, 그 밖은 진행', () => {
  const text = (done, total, due) => soloStateText({ counts: { done, total }, track: { due } });
  assert.equal(text(2, 2, '2026-01-05'), '끝');
  assert.equal(text(1, 2, '2026-01-05'), '기한 01-05');
  assert.equal(text(1, 2, '?'), '기한 ?');
  assert.equal(text(1, 2, null), '진행');
  assert.equal(text(0, 0, null), '진행'); // 태스크가 없으면 끝난 것이 아니다
  assert.equal(soloStateText({ counts: null, track: { due: null } }), '진행');
});

// ---- reflog 읽기 ----

test('parseReflogs: 브랜치마다 나눈다. 이름에 @ 가 있어도 된다', () => {
  const logs = parseReflogs(`refs/heads/feat/x@{0}\t${HEAD}\tcommit: a\tb\nrefs/heads/feat/x@{1}\t${OTHER}\tbranch: Created from HEAD\r\nrefs/heads/v@2@{0}\t${OTHER}\t\n`);
  assert.deepEqual([...logs], [
    ['feat/x', [{ oid: HEAD, message: 'commit: a\tb' }, { oid: OTHER, message: 'branch: Created from HEAD' }]],
    ['v@2', [{ oid: OTHER, message: '' }]],
  ]);
});

test('entryKind: 커밋을 만든 항목, 있던 커밋으로 옮긴 항목, 모르는 항목', () => {
  const kind = (message) => entryKind({ oid: HEAD, message });
  for (const m of [
    'commit: a', 'commit: a: Fast-forward', 'commit (amend): a', 'commit (merge): a', 'commit (initial): a', 'cherry-pick: a', 'revert: a', 'am: a',
    "merge feat/y: Merge made by the 'recursive' strategy.", "pull origin develop: Merge made by the 'ort' strategy.",
    `rebase (finish): refs/heads/feat/x onto ${OTHER}`, `pull --rebase origin develop (finish): refs/heads/feat/x onto ${OTHER}`,
  ]) assert.equal(kind(m), 'made', m);
  for (const m of [
    'branch: Created from origin/develop', 'branch: Reset to HEAD', 'reset: moving to HEAD~1', 'merge origin/develop: Fast-forward',
    'pull: Fast-forward', 'cherry-pick: fast-forward',
    `rebase (finish): refs/heads/feat/x onto ${HEAD}`, // 옮길 커밋이 없던 rebase
  ]) assert.equal(kind(m), 'moved', m);
  for (const m of ['', 'rewritten during rebase', 'rebase finished: returning to refs/heads/feat/x', 'clone: from x', 'fetch origin a:b: storing head']) {
    assert.equal(kind(m), null, m);
  }
});

test('hasOwnCommits: 만든 커밋이 남아 있으면 true, 없다고 확인되면 false, 그 밖은 null', () => {
  const log = (...messages) => messages.map((message, i) => ({ oid: String(i), message }));
  const born = 'branch: Created from origin/develop';
  const ask = (entries, over) => hasOwnCommits(entries, { branch: 'feat/x', madeLeft: false, shared: false, ...over });
  assert.equal(ask(log('commit: a', born), { madeLeft: true }), true);
  assert.equal(ask(log(born)), false);
  assert.equal(ask(log('pull: Fast-forward', born)), false);
  assert.equal(ask([]), null); // reflog 가 없다
  assert.equal(ask(log('merge origin/develop: Fast-forward')), null); // 오래된 항목이 지워져 앞을 모른다
  assert.equal(ask(log('reset: moving to origin/develop', 'commit: a', born)), null); // 만든 커밋이 지금 브랜치에 없다
  assert.equal(ask(log('moved by a tool', born)), null);
  // 원격의 같은 브랜치에서 받았다. 다른 PC 에서 만든 커밋일 수 있다
  for (const m of ['merge origin/feat/x: Fast-forward', 'pull -q origin feat/x: Fast-forward', 'reset: moving to origin/feat/x']) {
    assert.equal(ask(log(m, born)), null, m);
  }
  assert.equal(ask(log('branch: Created from refs/remotes/origin/feat/x')), null);
  // 원격에 같은 브랜치가 있고, 어디서 받았는지 적혀 있지 않다
  for (const m of ['pull: Fast-forward', 'pull -q --ff-only: Fast-forward', 'pull origin: Fast-forward', 'merge FETCH_HEAD: Fast-forward', 'reset: moving to @{u}']) {
    assert.equal(ask(log(m, born), { shared: true }), null, m);
  }
  for (const m of ['merge origin/develop: Fast-forward', 'pull -q origin develop: Fast-forward']) assert.equal(ask(log(m, born), { shared: true }), false, m);
  assert.equal(ask(log(born), { shared: true }), false); // 커밋 없이 푸시만 했다
  assert.equal(ask([{ oid: '1', message: 'reset: moving to HEAD' }, { oid: '1', message: born }], { shared: true }), false); // 움직이지 않았다
});

// ---- 진짜 git: 임시 폴더에 원격(bare)과 복제본을 만든다. 네트워크는 쓰지 않는다 ----

const tmp = mkdtempSync(path.join(os.tmpdir(), 'track-state-'));
test('hideCode: 코드 블록의 줄만 같은 길이의 빈칸이 된다', () => {
  const hidden = (...lines) => {
    const text = lines.join('\r\n');
    const out = hideCode(text);
    assert.equal(out.length, text.length);
    assert.equal(out.split('\r\n').length, lines.length);
    return out.split('\r\n').map((l) => l.trim());
  };
  assert.deepEqual(hidden('a', '```js', '## b', '```', 'c'), ['a', '', '', '', 'c']);
  assert.deepEqual(hidden('  ~~~', 'b', '```', '~~~ x', '  ~~~~', 'c'), ['', '', '', '', '', 'c']); // 같은 기호가 같거나 더 길고 뒤에 글이 없어야 닫는다
  assert.deepEqual(hidden('````', '```', 'b', '````', 'c'), ['', '', '', '', 'c']);
  assert.deepEqual(hidden('```한 줄```', 'c'), ['```한 줄```', 'c']);
  assert.deepEqual(hidden('```', 'b'), ['', '']); // 닫지 않으면 끝까지다
});

test.after(() => rmSync(tmp, { recursive: true, force: true }));

const gitIn = (cwd, ...args) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.hooksPath=', ...args],
  { windowsHide: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

const TRUNKS = { base: 'develop', deploys: ['stage', 'production', 'hotfix'] };
const readState = async (repo, trunks = TRUNKS) => readRepoState(repo, await readRefs(repo), trunks);

/** 원격 하나와 복제본 하나. 브랜치마다 다른 이력을 만든다 -> 복제본 폴더. */
function makeClone() {
  const remote = path.join(tmp, 'remote.git');
  const repo = path.join(tmp, 'myapp-api');
  gitIn(tmp, 'init', '-q', '--bare', '-b', 'develop', remote);
  gitIn(tmp, 'init', '-q', '-b', 'develop', repo);
  const g = (...args) => gitIn(repo, ...args);
  const commit = (message) => g('commit', '-q', '--allow-empty', '-m', message);
  const start = (branch, from = 'origin/develop') => g('checkout', '-q', '-b', branch, from);
  /** 브랜치를 원격 develop 에 merge 커밋으로 병합한다. */
  const land = (branch) => {
    g('checkout', '-q', 'develop');
    g('merge', '-q', '--no-ff', '-m', `Merge ${branch}`, branch);
    g('push', '-q', 'origin', 'develop');
  };
  commit('init');
  g('remote', 'add', 'origin', remote);
  g('push', '-q', '-u', 'origin', 'develop');
  g('push', '-q', 'origin', 'develop:production');

  start('feat/followed'); // upstream 이 origin/develop 이다. 아래에서 git pull 로 따라간다
  start('feat/merged'); commit('m1'); land('feat/merged');
  g('push', '-q', 'origin', 'develop:stage');
  start('feat/reopened'); commit('r1'); land('feat/reopened');
  g('checkout', '-q', 'feat/reopened'); commit('r2');
  start('feat/pulled'); commit('p1'); land('feat/pulled'); // 병합 뒤 기본 브랜치를 따라갔다. 끝은 이 브랜치의 커밋이 아니다
  g('checkout', '-q', 'feat/pulled'); g('merge', '-q', '--ff-only', 'origin/develop');
  start('feat/nolog'); commit('n1'); land('feat/nolog');
  start('feat/cut'); commit('c1'); land('feat/cut');
  start('feat/dropped'); commit('d1'); g('reset', '-q', '--hard', 'origin/develop');
  start('feat/pushed'); commit('u1'); g('push', '-q', 'origin', 'feat/pushed');
  start('feat/ahead'); commit('a1'); g('push', '-q', 'origin', 'feat/ahead'); commit('a2');
  start('feat/stacked', 'feat/pushed');
  start('feat/received', 'origin/feat/ahead'); // 다른 브랜치의 커밋을 받아 그 이름으로 푸시한다
  g('push', '-q', 'origin', 'feat/received');
  g('checkout', '-q', 'develop'); g('branch', '-q', '-D', 'feat/received'); g('branch', '-q', 'feat/received', 'origin/feat/received');
  g('checkout', '-q', 'feat/followed'); g('pull', '-q');
  start('feat/new');
  g('checkout', '-q', '--detach');
  const log = (branch) => path.join(repo, '.git', 'logs', 'refs', 'heads', branch);
  rmSync(log('feat/nolog'));
  g('update-ref', '-m', 'pull: Fast-forward', 'refs/heads/feat/cut', 'origin/develop');
  writeFileSync(log('feat/cut'), `${readFileSync(log('feat/cut'), 'utf8').trimEnd().split('\n').at(-1)}\n`); // 오래된 항목이 지워진 꼴
  return repo;
}

test('readRepoState: 진짜 브랜치 이력마다 상태와 배포 브랜치 포함', async (t) => {
  const repo = makeClone();
  const state = await readState(repo);
  const line = (branch, over = {}) => stateLine(side({ branch, head: state.heads.get(branch)?.oid, ...over }), factsOf(state, branch));
  const cases = [
    ['막 만든 브랜치', 'feat/new', '시작 전'],
    ['git pull 로 기본 브랜치만 따라간 브랜치', 'feat/followed', '시작 전'],
    ['커밋을 만들었다가 버린 브랜치', 'feat/dropped', '? | stage 미포함 | production 미포함 | hotfix ?'],
    ['다른 작업 브랜치 위에 새로 만들었다', 'feat/stacked', '진행 | stage 미포함 | production 미포함 | hotfix ?'],
    ['merge 커밋으로 병합했다', 'feat/merged', '병합됨 · 정리 필요 | stage 포함 | production 미포함 | hotfix ?'],
    ['병합한 뒤 기본 브랜치를 따라갔다', 'feat/pulled', '병합됨 · 정리 필요 | stage 미포함 | production 미포함 | hotfix ?'],
    ['병합한 뒤 새 커밋을 더했다', 'feat/reopened', '진행 | stage 미포함 | production 미포함 | hotfix ?'],
    ['푸시했다', 'feat/pushed', '푸시됨 | stage 미포함 | production 미포함 | hotfix ?'],
    ['푸시한 뒤 커밋을 더했다', 'feat/ahead', '진행 | stage 미포함 | production 미포함 | hotfix ?'],
    ['원격에서 받았고 여기서 만든 커밋이 없다', 'feat/received', '푸시됨 | stage 미포함 | production 미포함 | hotfix ?'],
    ['reflog 가 없다', 'feat/nolog', '? | stage 미포함 | production 미포함 | hotfix ?'],
    ['reflog 의 앞이 지워졌다', 'feat/cut', '? | stage 미포함 | production 미포함 | hotfix ?'],
  ];
  for (const [name, branch, want] of cases) await t.test(`${name} -> ${want.split(' |')[0]}`, () => assert.equal(line(branch), want));
  await t.test('병합 뒤 미커밋 변경', () => {
    assert.equal(line('feat/merged', { modified: 1 }), '병합됨 · 미커밋 있음 | stage 포함 | production 미포함 | hotfix ?');
  });
  await t.test('detached', () => assert.equal(stateLine(side({ branch: null }), factsOf(state, null)), '-'));
  await t.test('남은 브랜치: 병합됐고 워크트리가 없는 것만', () => {
    assert.deepEqual(leftoverBranches(state, []), ['feat/merged', 'feat/pulled']);
    assert.deepEqual(leftoverBranches(state, [{ branch: 'feat/merged' }, { branch: null }]), ['feat/pulled']);
  });
  await t.test('기본 브랜치가 없으면 detached 도 모두 ?', async () => {
    const lost = await readState(repo, { base: 'main', deploys: [] });
    assert.deepEqual([...lost.heads.keys(), null].map((b) => judgeState(side({ branch: b }), factsOf(lost, b))).filter((s) => s !== '?'), []);
    assert.deepEqual(leftoverBranches(lost, []), []);
  });
  await t.test('fetch 시각: 어느 워크트리에서 했든 마지막 것, 실패해 빈 파일은 세지 않는다', async () => {
    assert.equal(fetchedText({ ...state, fetchedAt: null }), '?');
    gitIn(repo, 'fetch', '-q');
    const wt = path.join(tmp, 'myapp-api-b');
    gitIn(repo, 'worktree', 'add', '-q', '--detach', wt);
    gitIn(wt, 'fetch', '-q');
    const main = path.join(repo, '.git', 'FETCH_HEAD');
    const linked = path.join(repo, '.git', 'worktrees', 'myapp-api-b', 'FETCH_HEAD');
    assert.ok(statSync(linked).size > 0);
    utimesSync(main, new Date(2026, 0, 2, 10, 0), new Date(2026, 0, 2, 10, 0));
    utimesSync(linked, new Date(2026, 0, 3, 9, 5), new Date(2026, 0, 3, 9, 5));
    assert.equal(fetchedText(await readState(repo)), '2026-01-03 09:05');
    writeFileSync(linked, '');
    assert.equal(fetchedText(await readState(repo)), '2026-01-02 10:00');
  });
});

/** 원격 · 원본 복제본 · 다른 PC 의 복제본. reflog 만으로는 누가 만든 커밋인지 알기 어려운 이력을 만든다. */
function makeHardClones() {
  const remote = path.join(tmp, 'hard.git');
  const repo = path.join(tmp, 'hard');
  const other = path.join(tmp, 'hard-other');
  gitIn(tmp, 'init', '-q', '--bare', '-b', 'develop', remote);
  gitIn(tmp, 'init', '-q', '-b', 'develop', repo);
  const g = (...args) => gitIn(repo, ...args);
  let n = 0;
  // 파일을 바꾼다. rebase 는 빈 커밋을 버린다.
  const commitIn = (dir) => {
    writeFileSync(path.join(dir, `f${++n}`), String(n));
    gitIn(dir, 'add', '-A');
    gitIn(dir, 'commit', '-q', '-m', `c${n}`);
  };
  const commit = () => g('commit', '-q', '--allow-empty', '-m', `e${++n}`);
  const start = (branch, from = 'origin/develop') => g('checkout', '-q', '-b', branch, from);
  /** detached 로 커밋 하나를 만들고 그 sha 를 돌려준다. */
  const loose = () => { g('checkout', '-q', '--detach', 'origin/develop'); commit(); return g('rev-parse', 'HEAD').trim(); };
  /** origin/develop 만 움직인다. 병합하고 fetch 한 꼴이다. */
  const onDevelop = (...args) => {
    g('checkout', '-q', '--detach', 'origin/develop');
    g(...args);
    g('update-ref', 'refs/remotes/origin/develop', 'HEAD');
  };
  const land = (branch) => onDevelop('merge', '-q', '--no-ff', '-m', `Merge ${branch}`, branch);
  commitIn(repo);
  g('remote', 'add', 'origin', remote);
  g('push', '-q', '-u', 'origin', 'develop');

  // 병합되지 않은 커밋이 있다
  commit(); start('feat/oops', 'HEAD'); g('branch', '-q', '-f', 'develop', 'origin/develop');
  g('checkout', '-q', loose()); g('checkout', '-q', '-b', 'feat/loose');
  g('branch', '-q', 'feat/revived', loose());
  g('branch', '-q', 'feat/revived-same', loose()); g('push', '-q', 'origin', 'feat/revived-same');
  g('branch', '-q', 'feat/forced', 'origin/develop'); g('branch', '-q', '-f', 'feat/forced', loose());
  start('feat/rewritten'); commit(); const rewritten = loose(); g('update-ref', '-m', 'rewritten during rebase', 'refs/heads/feat/rewritten', rewritten);
  start('feat/applied'); commitIn(repo);
  start('feat/applied-in'); commitIn(repo);
  start('feat/picked'); commitIn(repo);
  start('feat/part'); commit(); commit(); g('reset', '-q', '--hard', 'HEAD~1');
  start('기능/가격'); commit();
  start('feat/shared'); g('push', '-q', '-u', 'origin', 'feat/shared');
  start('feat/pruned'); g('push', '-q', '-u', 'origin', 'feat/pruned');
  start('feat/told'); g('push', '-q', 'origin', 'feat/told');

  // 다른 PC 가 커밋하고 여기서 받는다
  gitIn(tmp, 'clone', '-q', remote, other);
  for (const branch of ['feat/shared', 'feat/pruned']) {
    gitIn(other, 'checkout', '-q', branch); gitIn(other, 'commit', '-q', '--allow-empty', '-m', 'other'); gitIn(other, 'push', '-q');
    g('checkout', '-q', branch); g('pull', '-q');
  }

  // 원격 develop 이 앞서간 뒤
  onDevelop('cherry-pick', 'feat/picked');
  for (const branch of ['feat/applied', 'feat/applied-in']) g('-c', 'rebase.backend=apply', 'rebase', '-q', 'origin/develop', branch);
  g('rebase', '-q', 'origin/develop', 'feat/picked'); // 이미 들어간 커밋이라 옮길 것이 없다
  for (const branch of ['feat/applied-in', 'feat/part', '기능/가격', 'feat/shared', 'feat/pruned']) land(branch);
  g('push', '-q', 'origin', '--delete', 'feat/pruned');
  g('checkout', '-q', 'feat/told'); g('merge', '-q', '--ff-only', 'origin/develop');
  g('checkout', '-q', 'feat/part'); g('merge', '-q', '--ff-only', 'origin/develop');
  g('branch', '-q', 'feat/unknown', 'origin/develop~1'); g('update-ref', '-m', 'moved by a tool', 'refs/heads/feat/unknown', 'origin/develop');
  g('checkout', '-q', '--detach');
  return { remote, repo };
}

test('readRepoState: 기본 브랜치에 없는 커밋이 있으면 누가 만들었든 푸시됨이나 진행이고, 들어 있으면 확인된 것만 병합됨 · 시작 전', async (t) => {
  const { remote, repo } = makeHardClones();
  const stateIn = async (dir) => {
    const state = await readState(dir, { base: 'develop', deploys: [] });
    return { state, line: (branch) => stateLine(side({ branch, head: state.heads.get(branch)?.oid }), factsOf(state, branch)) };
  };
  const { state, line } = await stateIn(repo);
  const cases = [
    ['로컬 기본 브랜치에 잘못 커밋한 뒤 갈라졌다', 'feat/oops', '진행'],
    ['detached 에서 커밋한 뒤 checkout -b', 'feat/loose', '진행'],
    ['지운 브랜치를 sha 로 되살렸다', 'feat/revived', '진행'],
    ['되살렸고 원격과 같다', 'feat/revived-same', '푸시됨'],
    ['branch -f 로 옮겼다', 'feat/forced', '진행'],
    ['모르는 메시지로 옮겨졌다', 'feat/rewritten', '진행'],
    ['rebase --apply', 'feat/applied', '진행'],
    ['rebase --apply 뒤 병합', 'feat/applied-in', '?'],
    ['서버가 옮겨 병합했고, 로컬 rebase 로 내 커밋이 사라졌다', 'feat/picked', '?'],
    ['만든 커밋 둘 중 하나를 버리고 병합한 뒤 기본 브랜치를 따라갔다', 'feat/part', '병합됨 · 정리 필요'],
    ['한글 이름', '기능/가격', '병합됨 · 정리 필요'],
    ['다른 PC 의 커밋을 git pull 로 받았고 병합했다', 'feat/shared', '?'],
    ['위와 같고 원격 브랜치를 지웠다', 'feat/pruned', '?'],
    ['빈 브랜치를 푸시한 뒤 이름을 적어 기본 브랜치를 따라갔다', 'feat/told', '시작 전'],
    ['모르는 메시지로 옮겨졌고 기본 브랜치에 있다', 'feat/unknown', '?'],
  ];
  for (const [name, branch, want] of cases) await t.test(`${name} -> ${want}`, () => assert.equal(line(branch), want));
  await t.test('git 의 출력 인코딩 설정이 달라도 한글 이름의 reflog 를 읽는다', async () => {
    gitIn(repo, 'config', 'i18n.logOutputEncoding', 'euc-kr');
    assert.equal((await stateIn(repo)).line('기능/가격'), '병합됨 · 정리 필요');
    gitIn(repo, 'config', '--unset', 'i18n.logOutputEncoding');
  });
  await t.test('clone -b 로 받은 브랜치 -> 푸시됨, 병합되면 ?', async () => {
    const cloned = path.join(tmp, 'hard-cloned');
    gitIn(tmp, 'clone', '-q', '-b', 'feat/revived-same', remote, cloned);
    assert.equal((await stateIn(cloned)).line('feat/revived-same'), '푸시됨');
    gitIn(cloned, 'push', '-q', '-f', 'origin', 'feat/revived-same:develop');
    assert.equal((await stateIn(cloned)).line('feat/revived-same'), '?');
  });
  await t.test('남은 브랜치: rebase · bisect 하는 중인 워크트리의 브랜치는 뺀다', async () => {
    const wt = path.join(tmp, 'hard-busy');
    const gitDir = path.join(repo, '.git', 'worktrees', 'hard-busy');
    const names = async () => leftoverBranches((await stateIn(repo)).state, []);
    assert.deepEqual(leftoverBranches(state, []), ['feat/part', '기능/가격']);
    gitIn(repo, 'worktree', 'add', '-q', wt, 'feat/part');
    gitIn(wt, 'bisect', 'start');
    gitIn(wt, 'checkout', '-q', '--detach');
    assert.deepEqual(await names(), ['기능/가격'], 'bisect');
    gitIn(wt, 'bisect', 'reset');
    assert.deepEqual(await names(), ['feat/part', '기능/가격']);
    assert.throws(() => gitIn(wt, 'rebase', '-q', '--force-rebase', '--exec', 'false', 'HEAD~1'));
    assert.deepEqual(await names(), ['기능/가격'], 'rebase');
    gitIn(wt, 'rebase', '--abort');
    mkdirSync(path.join(gitDir, 'rebase-apply')); // rebase --apply 가 멈춘 꼴
    writeFileSync(path.join(gitDir, 'rebase-apply', 'head-name'), 'refs/heads/feat/part\n');
    assert.deepEqual(await names(), ['기능/가격'], 'rebase --apply');
  });
});

test('fetch 시각: origin 의 기본 브랜치를 받은 기록만 센다. 가리지 못하면 ?', async () => {
  const remote = path.join(tmp, 'fetch.git');
  const repo = path.join(tmp, 'fetch');
  gitIn(tmp, 'init', '-q', '--bare', '-b', 'develop', remote);
  gitIn(tmp, 'init', '-q', '-b', 'develop', repo);
  gitIn(repo, 'commit', '-q', '--allow-empty', '-m', 'init');
  gitIn(repo, 'remote', 'add', 'origin', remote);
  gitIn(repo, 'push', '-q', 'origin', 'develop', 'develop:feat/a');
  const fetched = async (...args) => {
    gitIn(repo, 'fetch', '-q', ...args);
    utimesSync(path.join(repo, '.git', 'FETCH_HEAD'), new Date(2026, 0, 2, 10, 0), new Date(2026, 0, 2, 10, 0));
    return fetchedText(await readState(repo, { base: 'develop', deploys: [] }));
  };
  assert.equal(await fetched('origin'), '2026-01-02 10:00');
  assert.equal(await fetched('origin', 'feat/a'), '?'); // 다른 브랜치만 받았다
  gitIn(tmp, 'clone', '-q', '--bare', remote, path.join(tmp, 'fetch-fork.git'));
  gitIn(repo, 'remote', 'add', 'fork', path.join(tmp, 'fetch-fork.git'));
  assert.equal(await fetched('fork'), '?'); // 다른 원격의 develop 이다
  assert.equal(await fetched('--all'), '2026-01-02 10:00');
  // git 은 주소의 로그인 정보를 빼고 적는다. 가짜 ssh 가 로컬 원격에 붙여 준다
  gitIn(repo, 'config', 'core.sshCommand', `f() { git upload-pack '${remote.replace(/\\/g, '/')}'; }; f`);
  for (const url of ['git@host.example:team/myapp.git', 'ssh://git@host.example/team/myapp.git/']) {
    gitIn(repo, 'remote', 'set-url', 'origin', url);
    assert.equal(await fetched('origin'), '2026-01-02 10:00', url);
  }
});

test('readRepoState: 원격이 없으면 로컬 기본 · 배포 브랜치로 판정한다', async () => {
  const repo = path.join(tmp, 'local');
  gitIn(tmp, 'init', '-q', '-b', 'develop', repo);
  const g = (...args) => gitIn(repo, ...args);
  g('commit', '-q', '--allow-empty', '-m', 'init');
  g('branch', 'production');
  g('checkout', '-q', '-b', 'feat/a');
  g('commit', '-q', '--allow-empty', '-m', 'a');
  g('checkout', '-q', 'develop');
  g('merge', '-q', '--ff-only', 'feat/a');
  const state = await readState(repo);
  assert.equal(stateLine(side({ branch: 'feat/a' }), factsOf(state, 'feat/a')), '병합됨 · 정리 필요 | stage ? | production 미포함 | hotfix ?');
  assert.deepEqual(leftoverBranches(state, []), ['feat/a']); // 기본 · 배포 브랜치는 들지 않는다
  assert.equal(fetchedText(state), '-');
});

test('readRepoState: 원격은 있는데 origin/<기본 브랜치> 가 없으면 로컬로 대신하지 않고 ?', async () => {
  const repo = path.join(tmp, 'unfetched');
  gitIn(tmp, 'init', '-q', '-b', 'develop', repo);
  gitIn(repo, 'commit', '-q', '--allow-empty', '-m', 'init');
  gitIn(repo, 'branch', 'feat/a');
  gitIn(repo, 'remote', 'add', 'origin', path.join(tmp, 'none.git'));
  const state = await readState(repo);
  assert.equal(stateLine(side({ branch: 'feat/a' }), factsOf(state, 'feat/a')), '? | stage ? | production ? | hotfix ?');
  assert.equal(fetchedText(state), '?');
});

test('factsOf: 읽지 못한 레포와 모르는 브랜치는 ?', () => {
  assert.equal(judgeState(side(), factsOf(null, 'feat/x')), '?');
  assert.equal(judgeState(side(), factsOf({ baseFound: true, branches: new Map() }, 'feat/x')), '?');
  assert.equal(fetchedText(null), '?');
});
`````

### `skills/control-session/my-turn.mjs`

설치 자리: ~/.claude/skills/control-session/my-turn.mjs

```js
// 「내 차례」: 사용자가 할 일을 모든 트랙에서 모은다. 결정 기록과 요구 표를 읽는 규칙도 여기에 둔다.
// 순수 함수만 둔다. 파일은 pair-status.mjs 와 decide.mjs 가 읽는다.
// 읽지 못한 것은 「못 읽음」으로 따로 돌려준다. 확인하지 못한 것을 「없음」으로 보이지 않는다.
import { hideCode, isAllDone, isMissing, isUpstreamGone, rowProgress, sectionLines, sectionTable, STATE } from './track-state.mjs';

// ---- 결정 기록 ----

const AT = String.raw`(?<at>\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]) (?:[01]\d|2[0-3]):[0-5]\d)`;
const QUESTION = new RegExp(String.raw`^- (?<id>Q[1-9]\d*) · ${AT}(?: · 상대 (?<to>[^—·]+))? — (?<text>\S.*)$`);
const DECISION = new RegExp(String.raw`^- (?<id>D[1-9]\d*) · ${AT}(?: · (?<answers>Q\d+) 의 답)?(?: · (?<replaces>D\d+) 대체)? — (?<text>\S.*)$`);

/** 기록에 붙는 말. 예: ['Q3 의 답', 'D2 대체']. */
export const recordNotes = ({ to, answers, replaces }) => (
  [to && `상대 ${to}`, answers && `${answers} 의 답`, replaces && `${replaces} 대체`].filter(Boolean));

/** 기록 -> 파일의 한 줄. 기록 = { id, at, text, to(질문의 상대), answers, replaces }. */
export const recordLine = (record) => `- ${[record.id, record.at, ...recordNotes(record)].join(' · ')} — ${record.text}`;

/**
 * log(Map: 번호 -> 기록)에 기록 하나를 더한다. 답한 질문에는 answeredBy, 대체된 결정에는 replacedBy 를 적는다.
 * 기록끼리 맞지 않으면 까닭을 든 오류를 낸다. 읽을 때와 적을 때가 같은 규칙을 쓴다.
 */
export function addRecord(log, record) {
  const { id, answers, replaces } = record;
  if (log.has(id)) throw new Error(`번호가 겹친다: ${id}`);
  const pointed = (target, kind) => {
    if (!target.startsWith(kind) || !log.has(target)) throw new Error(`없는 번호다: ${target}`);
    return log.get(target);
  };
  const question = answers && pointed(answers, 'Q');
  if (question && question.answeredBy) throw new Error(`이미 답한 질문이다: ${answers} (답 ${question.answeredBy})`);
  const old = replaces && pointed(replaces, 'D');
  if (old && old.replacedBy) {
    let valid = old;
    while (valid.replacedBy) valid = log.get(valid.replacedBy);
    throw new Error(`이미 대체된 결정이다: ${replaces}. 지금 유효한 번호는 ${valid.id} 다`);
  }
  if (question) question.answeredBy = id;
  if (old) old.replacedBy = id;
  log.set(id, { ...record });
}

/**
 * 결정 기록 파일의 내용 -> Map(번호 -> 기록). 적은 순서다.
 * 빈 줄 · 제목(`#`) · 인용(`>`)이 아닌 줄은 모두 기록이어야 한다. 아니면 줄 번호(err.line)가 든 오류를 낸다.
 */
export function parseDecisions(text) {
  const log = new Map();
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const bad = (line, why) => Object.assign(new Error(`${line}번째 줄: ${why}`), { line });
  if (!text.endsWith('\n')) throw bad(lines.length, '줄바꿈으로 끝나지 않는다. 쓰다가 멈춘 줄일 수 있다');
  lines.forEach((line, i) => {
    if (/^(?:#|>|\s*$)/.test(line)) return;
    const found = QUESTION.exec(line) ?? DECISION.exec(line);
    if (!found) throw bad(i + 1, '결정 기록의 꼴이 아니다');
    try {
      addRecord(log, { ...found.groups });
    } catch (err) {
      throw bad(i + 1, err.message);
    }
  });
  return log;
}

/** 아직 답하지 않은 질문. */
export const openQuestions = (log) => [...log.values()].filter((r) => r.id.startsWith('Q') && !r.answeredBy);

/** 결정. 대체된 것도 든다. */
export const decisionsOf = (log) => [...log.values()].filter((r) => r.id.startsWith('D'));

// ---- 요구 표 ----

const GOALS = '## 완료 기준';

/**
 * 「완료 기준」 절의 요구 표 -> [{ id, text, byUser: 사용자가 확인한다, blank: 결과가 비었다 }].
 * 표가 없으면 null(옛 체크 목록), 표를 읽지 못하면 '?' 다.
 * 결과의 `-` · `—` · `<...>` 자리표시와 「미확인」으로 시작하는 글도 빈 것이다.
 */
export function parseRequirements(text) {
  const table = sectionTable(hideCode(text), GOALS);
  if (!table) return null;
  if (table.length === 0) return '?';
  const [header, ...rows] = table;
  const at = ['R', '요구', '확인 방법', '결과'].map((name) => header.indexOf(name));
  if (at.includes(-1) || rows.some((cells) => cells.length !== header.length)) return '?';
  return rows.map((cells) => {
    const [id, want, how, result] = at.map((i) => cells[i]);
    return { id, text: want, byUser: how.replace(/`/g, '').trim().startsWith('사용자'), blank: /^(?:[-—]|<[^<>]*>|미확인.*)?$/.test(result) };
  });
}

/** 「완료 기준」 절의 비어 있는 체크 칸 수. 요구 표가 없는 옛 진행 파일에 쓴다. */
export const countOpenChecks = (text) => sectionLines(hideCode(text), GOALS).filter((line) => /^[-*] \[ \]/.test(line)).length;

// ---- 내 차례 ----

/** 날짜 사이의 날 수. */
const daysFrom = (since, today) => Math.round((Date.parse(today) - Date.parse(since)) / 86400000);

const agoText = (since, today) => (daysFrom(since, today) > 0 ? `${daysFrom(since, today)}일 전` : '오늘');

const nameOf = (item) => (item.sides ? item.suffix : item.name);

const lastDay = (dates) => dates.filter(Boolean).sort().at(-1) ?? null;

/** 트랙이 쓰는 진행 파일 항목들. 읽지 못한 파일은 뺀다. */
const ownOf = (item) => (item.sides ? rowProgress(item) : [item].filter((p) => !p.error));

/** 읽지 못한 진행 파일 항목들. 이 트랙의 것일 수 있다. */
const brokenOf = (item) => (item.sides ? Object.values(item.sides).filter(Boolean).flatMap((side) => side.progress) : [item]).filter((p) => p.error);

const isDone = (own) => own.length > 0 && own.every((p) => isAllDone(p.counts));

/** 상태로는 할 일을 정하지 못하는 쪽들과 그 까닭. 예: `web 의 폴더 없음`. detached 는 시험 트랙에서만 정상이다. */
function sideProblems(sides, kind) {
  const why = ({ side, state }) => {
    if (state === STATE.unknown) return isMissing(side) ? '폴더 없음' : '상태';
    return state === STATE.detached && kind !== '시험' ? '브랜치 없음' : null;
  };
  return sides.filter(why).map((s) => `${s.repo} 의 ${why(s)}`);
}

/** 자기 진행 파일에 결과가 빈 요구가 없으면 true. */
const isMet = ({ requirements, openChecks }) => (requirements === null ? openChecks === 0 : requirements !== '?' && !requirements.some((r) => r.blank));

/** 결과가 빈 것 가운데 사용자가 확인할 것이 아닌 것. 없으면 null. */
function leftText({ requirements, openChecks }) {
  if (requirements === null) return openChecks > 0 ? `빈 항목 ${openChecks}개` : null;
  const ids = requirements === '?' ? [] : requirements.filter((r) => r.blank && !r.byUser).map((r) => r.id);
  return ids.length > 0 ? `빈 결과 ${ids.join(', ')}` : null;
}

/**
 * 트랙 하나의 할 일. 자기 진행 파일만 본다. -> { turns, unread }.
 * sides: [{ repo, side, state }]. asks: 그 트랙에 사용자의 답을 기다리는 질문이 있거나, 있는지 모른다.
 */
function trackTurns(item, { today, sides, asks }) {
  const name = nameOf(item);
  const { kind, due, party } = item.track;
  const own = ownOf(item);
  const broken = brokenOf(item);
  const turns = [];
  const unread = broken.map((p) => `${name} (진행 파일 ${p.file})`);
  const lastCommit = (list) => lastDay(list.map((s) => s.side.date));
  const add = (what, since, text, when = since && agoText(since, today)) => turns.push({ name, what, since, when, text });
  const missed = (p, part) => unread.push(`${name} (진행 파일 ${p.file} 의 ${part})`);
  if (kind === '?' && own.length > 0) unread.push(`${name} (메타의 종류)`);
  for (const p of own) {
    if (!p.counts) missed(p, '태스크 표');
    else if (p.counts.decide > 0) add(`결정 대기 ${p.counts.decide}건`, null, `진행 파일 ${p.file}`);
    if (p.requirements === '?') missed(p, '요구 표');
  }
  const done = isDone(own);
  if (kind === '협의' && !done) {
    if (due === '?') own.forEach((p) => missed(p, '기한'));
    else if (due && due < today) add('기한 지난 협의', due, party && `상대 ${party}`, `${daysFrom(due, today)}일 지남`);
  }
  if (!done) return { turns, unread };

  for (const p of own) {
    if (Array.isArray(p.requirements)) {
      for (const r of p.requirements) if (r.byUser && r.blank) add(`눈 확인 ${r.id}`, lastCommit(sides), r.text);
    }
    const left = leftText(p);
    if (left) add('마무리 필요', null, own.length > 1 ? `${left} (${p.file})` : left);
  }
  if (asks || item.unread || broken.length > 0 || sideProblems(sides, kind).length > 0 || !own.every(isMet)) return { turns, unread };

  // 일은 끝났고 사용자의 지시만 남았다. 커밋이나 푸시를 할 쪽이 있으면 그것이 먼저다
  const doing = sides.filter((s) => s.state === STATE.doing);
  const pushed = sides.filter((s) => s.state === STATE.pushed);
  if (doing.length > 0) add('커밋 · 푸시', null, doing.map(({ repo, side }) => repo + (isUpstreamGone(side) ? '(원격 브랜치 지워짐)' : '')).join(', '));
  else if (pushed.length > 0) add('병합 승인', lastCommit(pushed), null);
  return { turns, unread };
}

/**
 * 어느 줄에도 없는 트랙을 빼도 되는지 마지막에 한 번 본다 -> 판정하지 못한 까닭들. 빼도 되면 [] 다.
 * 태스크가 남은 트랙과, 모든 쪽이 병합됨 · 시작 전인 트랙은 빼도 된다.
 */
function whyAbsent(item, sides) {
  const own = ownOf(item);
  if (own.length > 0 && !isDone(own)) return [];
  const why = sideProblems(sides, item.track.kind);
  const open = why.length > 0 || sides.some(({ state }) => state === STATE.doing || state === STATE.pushed);
  if (!open && own.length === 0) return [];
  if (item.unread) why.push('읽지 못한 레포 있음');
  if (why.length > 0 || !open) return why;
  return ['진행 파일 없음']; // 진행 파일이 있고 끝난 트랙이면 커밋 · 푸시나 병합 승인이 이미 적혔다
}

/** 기다린 날이 오래된 것부터. 날이 없는 것은 뒤. */
const byWait = (a, b) => (a.since ?? '9').localeCompare(b.since ?? '9');

/**
 * collectRows 의 결과에서 사용자가 할 일을 모은다.
 * today: `YYYY-MM-DD`. stateOf(side, <쪽>): 그 쪽의 상태.
 * -> { turns: 내 차례, waits: 상대의 답을 기다리는 질문, unread: 못 읽은 것 }. 줄 하나 = { name, what, since, when, text }.
 */
export function myTurn({ rows, solos, decisions, lost }, { today, stateOf }) {
  const items = [...rows.filter((r) => r.suffix !== ''), ...solos];
  const names = new Set(items.map(nameOf));
  const turns = [];
  const waits = [];
  const unread = [];
  const asking = new Set();
  const told = new Set(); // 결정 기록의 줄이 있는 트랙
  for (const { name, log, error } of decisions) {
    const title = names.has(name) || lost ? name : `${name} (트랙 없음)`; // 읽지 못한 트랙이 있으면 없다고 하지 않는다
    if (error) {
      asking.add(name);
      told.add(name);
      unread.push(`${title} (결정 기록${error.line ? ` ${error.line}번째 줄` : ''})`);
      continue;
    }
    for (const q of openQuestions(log)) {
      told.add(name);
      const since = q.at.slice(0, 10);
      const line = { name: title, since, when: agoText(since, today), text: q.text };
      if (q.to) waits.push({ ...line, what: `${q.id} → ${q.to}` });
      else {
        asking.add(name);
        turns.push({ ...line, what: `질문 ${q.id}` });
      }
    }
  }
  for (const item of items) {
    const name = nameOf(item);
    const sides = Object.entries(item.sides ?? {}).filter(([, side]) => side).map(([repo, side]) => ({ repo, side, state: stateOf(side, repo) }));
    const found = trackTurns(item, { today, sides, asks: asking.has(name) });
    turns.push(...found.turns);
    unread.push(...found.unread);
    if (!told.has(name) && found.turns.length + found.unread.length === 0) unread.push(...whyAbsent(item, sides).map((why) => `${name} (${why})`));
  }
  return { turns: turns.sort(byWait), waits: waits.sort(byWait), unread };
}

const turnLine = ({ name, what, when, text }) => `  ${[name, what, when].filter(Boolean).join(' · ')}${text ? `: ${text}` : ''}`;

/** myTurn 의 결과 -> 줄들. failed: 읽지 못한 레포나 파일이 있다. max: 보일 「내 차례」 줄 수. */
export function turnLines({ turns, waits, unread }, { failed, max = Infinity }) {
  const missed = failed || unread.length > 0;
  const lines = [turns.length > 0 ? `내 차례 ${turns.length}건` : `내 차례 없음${missed ? ' (못 읽은 것 있음)' : ''}`];
  lines.push(...turns.slice(0, max).map(turnLine));
  if (turns.length > max) lines.push(`  … 외 ${turns.length - max}건`);
  if (waits.length > 0) lines.push(`상대 답 대기 ${waits.length}건`, ...waits.map(turnLine));
  if (unread.length > 0) lines.push(`못 읽음: ${unread.join(', ')}`);
  return lines;
}
```

### `skills/control-session/my-turn.test.mjs`

설치 자리: ~/.claude/skills/control-session/my-turn.test.mjs

````js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addRecord, countOpenChecks, myTurn, openQuestions, parseDecisions, parseRequirements, recordLine, turnLines } from './my-turn.mjs';

// 기대값은 docs/design-v2.md 「2. 결정 기록」 「5. 내 차례」 「6. 요구 대조」에서 쓴다.

const TODAY = '2026-01-10';

// ---- 결정 기록 ----

const HEAD = ['# cart 결정 기록', '', '> `decide.mjs` 만 이 파일에 덧붙인다. 적은 줄은 고치지 않는다.', ''];
const LINES = [
  '- Q1 · 2026-01-02 14:03 — 쿠폰을 한 번에 여러 장 쓸 수 있나?',
  '- Q2 · 2026-01-02 14:04 · 상대 결제팀 — 환불 응답에 주문 번호를 넣어 주나?',
  '- D1 · 2026-01-02 14:05 · Q1 의 답 — 한 장만 쓴다',
  '- D2 · 2026-01-02 15:00 — 쿠폰 칸은 결제 화면에 둔다',
  '- Q3 · 2026-01-03 09:00 — 쿠폰 칸을 장바구니로 옮길까?',
  '- D3 · 2026-01-03 09:10 · Q3 의 답 · D2 대체 — 쿠폰 칸은 장바구니에 둔다',
];
const record = (lines, eol = '\n') => [...HEAD, ...lines, ''].join(eol);

test('parseDecisions: 질문과 결정, 상대 · 답 · 대체를 읽는다. CRLF 와 BOM 이 있어도 같다', () => {
  for (const text of [record(LINES), record(LINES, '\r\n'), `\uFEFF${record(LINES)}`]) {
    const log = parseDecisions(text);
    assert.deepEqual([...log.keys()], ['Q1', 'Q2', 'D1', 'D2', 'Q3', 'D3']);
    assert.deepEqual({ ...log.get('Q2') }, { id: 'Q2', at: '2026-01-02 14:04', to: '결제팀', text: '환불 응답에 주문 번호를 넣어 주나?' });
    assert.deepEqual({ ...log.get('D3') }, { id: 'D3', at: '2026-01-03 09:10', answers: 'Q3', replaces: 'D2', text: '쿠폰 칸은 장바구니에 둔다' });
    assert.deepEqual([log.get('Q1').answeredBy, log.get('D2').replacedBy], ['D1', 'D3']);
    assert.deepEqual(openQuestions(log).map((q) => q.id), ['Q2']);
  }
});

test('recordLine: 읽은 기록을 다시 쓰면 같은 줄이다. 본문에 — 와 · 가 있어도 된다', () => {
  const odd = ['- Q4 · 2026-01-04 09:00 — 가 · 상대 나 — 다', '- D4 · 2026-01-04 09:01 · Q4 의 답 — 더 묻지 않는다 — 요구가 빠졌다'];
  const all = [...LINES, ...odd];
  assert.deepEqual([...parseDecisions(record(all)).values()].map(recordLine), all);
  assert.equal(parseDecisions(record(all)).get('Q4').to, undefined);
});

test('parseDecisions: 읽지 못하는 줄이 있으면 줄 번호와 까닭을 든 오류', () => {
  const cases = [
    ['꼴이 다르다', '- Q9 2026-01-04 — 가운뎃점이 없다', /결정 기록의 꼴이 아니다/],
    ['본문이 없다', '- Q9 · 2026-01-04 09:00 — ', /꼴이 아니다/],
    ['없는 날짜다', '- Q9 · 2026-13-04 09:00 — x', /꼴이 아니다/],
    ['질문에 대체가 있다', '- Q9 · 2026-01-04 09:00 · D2 대체 — x', /꼴이 아니다/],
    ['결정에 상대가 있다', '- D9 · 2026-01-04 09:00 · 상대 결제팀 — x', /꼴이 아니다/],
    ['들여 써서 기록으로 보이지 않는다', '  - Q9 · 2026-01-04 09:00 — x', /꼴이 아니다/],
    ['번호가 겹친다', '- Q1 · 2026-01-04 09:00 — x', /번호가 겹친다: Q1/],
    ['없는 질문의 답이다', '- D9 · 2026-01-04 09:00 · Q8 의 답 — x', /없는 번호다: Q8/],
    ['없는 결정을 대체한다', '- D9 · 2026-01-04 09:00 · D8 대체 — x', /없는 번호다: D8/],
    ['이미 답한 질문이다', '- D9 · 2026-01-04 09:00 · Q1 의 답 — x', /이미 답한 질문이다: Q1 \(답 D1\)/],
    ['이미 대체된 결정이다', '- D9 · 2026-01-04 09:00 · D2 대체 — x', /이미 대체된 결정이다: D2.*D3/],
  ];
  for (const [name, line, why] of cases) {
    assert.throws(() => parseDecisions(record([...LINES, line, '- Q10 · 2026-01-05 09:00 — 뒤의 줄'])), (err) => {
      assert.equal(err.line, 11, name); // 머리 4줄 + 기록 6줄 다음
      assert.match(err.message, /^11번째 줄: /, name);
      assert.match(err.message, why, name);
      return true;
    });
  }
});

test('parseDecisions: 줄바꿈으로 끝나지 않으면(쓰다가 멈춘 흔적) 오류, 빈 파일도 오류', () => {
  assert.throws(() => parseDecisions(record(LINES).trimEnd()), (err) => err.line === 10 && /줄바꿈으로 끝나지 않는다/.test(err.message));
  assert.throws(() => parseDecisions(''), (err) => err.line === 1);
});

test('addRecord: 여러 번 대체됐으면 마지막의 유효한 번호를 알린다. 거절하면 log 를 바꾸지 않는다', () => {
  const log = parseDecisions(record([...LINES, '- D4 · 2026-01-04 09:00 · D3 대체 — 쿠폰 칸을 없앤다']));
  assert.throws(() => addRecord(log, { id: 'D5', answers: 'Q2', replaces: 'D2' }), /D2\. 지금 유효한 번호는 D4 다/);
  assert.equal(log.has('D5'), false);
  assert.deepEqual(openQuestions(log).map((q) => q.id), ['Q2']);
});

// ---- 요구 표 ----

const goals = (...rows) => ['## 완료 기준', '', '> 요청 원문: "x"', '', ...rows, '', '## 태스크', '', '| R | 요구 | 확인 방법 | 결과 |', '| - | - | - | - |', '| R9 | 다른 절 | 사용자 | |', ''].join('\n');
const HEADER = ['| R | 요구 | 확인 방법 | 결과 |', '| - | - | - | - |'];

test('parseRequirements: 사용자가 확인하는 요구와 빈 결과를 가린다', () => {
  const rows = parseRequirements(goals(...HEADER,
    '| R1 | 할인 금액이 보인다 | `사용자` | |',
    '| R2 | a \\| b 를 고른다 | 사용자가 화면에서 본다 | 확인함 2026-01-03 |',
    '| R3 | 린트 | `npm run lint` | <근거와 결과. 끝나기 전에는 비운다> |',
    '| R4 | 옛 화면 | 사용자 | 뺌 — 사용자 2026-01-03, 필요 없다 |',
    '| R5 | 문구 | 담당자와 사용자 | - |'));
  assert.deepEqual(rows, [
    { id: 'R1', text: '할인 금액이 보인다', byUser: true, blank: true },
    { id: 'R2', text: 'a | b 를 고른다', byUser: true, blank: false },
    { id: 'R3', text: '린트', byUser: false, blank: true },
    { id: 'R4', text: '옛 화면', byUser: true, blank: false },
    { id: 'R5', text: '문구', byUser: false, blank: true },
  ]);
});

test('parseRequirements: 칸의 자리는 머리글로 찾는다', () => {
  const [row] = parseRequirements(goals('| 결과 | R | 메모 | 확인 방법 | 요구 |', '| - | - | - | - | - |', '| | R1 | 메모 | 사용자 | 보인다 |'));
  assert.deepEqual(row, { id: 'R1', text: '보인다', byUser: true, blank: true });
});

test('parseRequirements: 표가 없으면 null, 칸 수가 다르거나 머리글이 다르면 ?', () => {
  assert.equal(parseRequirements(goals('- [ ] 린트 오류 0')), null);
  assert.equal(parseRequirements('# x\n'), null);
  assert.equal(parseRequirements(goals(...HEADER, '| R1 | 보인다 | 사용자 | |', '| R2 | a | b 를 고른다 | 사용자 | |')), '?');
  assert.equal(parseRequirements(goals('| R | 요구 | 확인방법 | 결과 |', '| - | - | - | - |', '| R1 | 보인다 | 사용자 | |')), '?');
});

test('parseRequirements: 확인하지 못한 결과도 빈 것이다. 구분 줄만 있는 표는 ?', () => {
  const blank = (result) => parseRequirements(goals(...HEADER, `| R1 | 보인다 | 사용자 | ${result} |`))[0].blank;
  for (const result of ['', '-', '—', '<결과>', '미확인', '미확인 — 결제 서버가 꺼져 있다']) assert.equal(blank(result), true, result);
  for (const result of ['확인함', '— 확인함', '0건', '시험 3건 통과(1건 미확인)']) assert.equal(blank(result), false, result);
  assert.equal(parseRequirements(goals('| - | - |')), '?');
});

test('코드 블록에 적은 예시는 요구도 체크 칸도 절의 끝도 아니다', () => {
  const example = ['```', ...goals(...HEADER, '| R9 | 예시 | 사용자 | |', '- [ ] 예시').split('\n'), '```', ''].join('\n');
  assert.deepEqual(parseRequirements(example + goals(...HEADER, '| R1 | 보인다 | 사용자 | 확인함 |')).map((r) => r.id), ['R1']);
  assert.equal(parseRequirements(goals('~~~', '## 다른 제목', '~~~', ...HEADER, '| R1 | 보인다 | 사용자 | |')).length, 1);
  assert.equal(countOpenChecks(example + goals('```', '- [ ] 예시', '```', '- [ ] 화면')), 1);
  assert.equal(countOpenChecks(goals('```', '- [ ] 예시', '```', '- [ ] 화면')), 1);
});

test('countOpenChecks: 「완료 기준」 절의 빈 체크 칸만 센다', () => {
  assert.equal(countOpenChecks(goals('- [x] 린트', '  - [ ] 화면 확인', '* [ ] 문구')), 2);
  assert.equal(countOpenChecks(goals('- [x] 린트')), 0);
  assert.equal(countOpenChecks('## 완료 기준\n\n- [x] 린트\n\n## 막힘\n\n- [ ] 다른 절\n'), 0);
});

// ---- 내 차례 ----

const HASH = 'a'.repeat(40);
const counts = (done, total, decide = 0) => ({ done, doing: total - done, blocked: 0, waiting: 0, decide, total });
/** 진행 파일 항목 하나. 기본은 feat/<이름> 의 것이고, 태스크가 모두 완료이고, 요구 표가 채워졌다. */
const plan = (name, over = {}) => ({
  name, file: `${name}.progress.md`, meta: { branch: `feat/${name}` }, counts: counts(2, 2), requirements: [], openChecks: 0, ...over,
});
const wt = (name, over = {}) => ({ branch: `feat/${name}`, head: HASH, date: '2026-01-08', progress: [plan(name)], state: '푸시됨', ...over });
const row = (suffix, sides, over = {}) => ({ suffix, sides, track: { kind: '코드', due: null, party: null }, unread: false, ...over });
const solo = (name, track, over = {}) => ({ ...plan(name, over), track: { kind: '협의', due: null, party: null, ...track } });
const log = (name, ...lines) => ({ name, log: parseDecisions(record(lines)) });
const lookAt = (data, today = TODAY) => myTurn({ rows: [], solos: [], decisions: [], lost: false, ...data }, { today, stateOf: (side) => side.state });
const show = (data, options = {}) => turnLines(lookAt(data), { failed: false, ...options });
const need = (id, over = {}) => ({ id, text: `요구 ${id}`, byUser: false, blank: false, ...over });

test('출력: 할 일 · 상대 답 대기 · 못 읽음의 꼴, 기다린 날이 오래된 것부터, 날이 없는 것은 뒤', () => {
  const lines = show({
    rows: [
      row('cart', { web: wt('cart', { progress: [plan('cart', { counts: counts(1, 2) })] }) }),
      row('checkout', { web: wt('checkout', { date: '2026-01-09', progress: [plan('checkout', { requirements: [need('R1'), need('R2', { byUser: true, blank: true, text: '결제 화면에 할인 금액이 보인다' })] })] }) }),
      row('old-way', { web: wt('old-way', { progress: [plan('old-way', { counts: counts(1, 4, 2) })] }) }),
      row('refund', { web: wt('refund', { date: '2026-01-10' }) }),
      row('search', { web: wt('search', { progress: [plan('search', { counts: null })] }) }),
      row('tax', { web: wt('tax', { progress: [plan('tax', { counts: counts(1, 2), requirements: '?' })] }) }),
    ],
    solos: [solo('partner-spec', { due: '2026-01-07', party: '결제팀' }, { counts: counts(1, 2) })],
    decisions: [
      log('cart', '- Q1 · 2026-01-04 14:04 · 상대 결제팀 — 환불 응답에 주문 번호를 넣어 주나?', '- Q2 · 2026-01-05 23:59 — 쿠폰 칸을 어디에 두나?'),
      { name: 'stock', error: Object.assign(new Error('x'), { line: 7 }) },
      { name: 'memo', error: new Error('EACCES') },
    ],
  });
  assert.deepEqual(lines, [
    '내 차례 5건',
    '  cart · 질문 Q2 · 5일 전: 쿠폰 칸을 어디에 두나?',
    '  partner-spec · 기한 지난 협의 · 3일 지남: 상대 결제팀',
    '  checkout · 눈 확인 R2 · 1일 전: 결제 화면에 할인 금액이 보인다',
    '  refund · 병합 승인 · 오늘',
    '  old-way · 결정 대기 2건: 진행 파일 old-way.progress.md',
    '상대 답 대기 1건',
    '  cart · Q1 → 결제팀 · 6일 전: 환불 응답에 주문 번호를 넣어 주나?',
    '못 읽음: stock (트랙 없음) (결정 기록 7번째 줄), memo (트랙 없음) (결정 기록), search (진행 파일 search.progress.md 의 태스크 표), tax (진행 파일 tax.progress.md 의 요구 표)',
  ]);
});

test('출력: 0건이면 「내 차례 없음」, 못 읽은 것이나 실패한 레포가 있으면 그렇게 적는다', () => {
  assert.deepEqual(show({}), ['내 차례 없음']);
  assert.deepEqual(show({}, { failed: true }), ['내 차례 없음 (못 읽은 것 있음)']);
  const bad = { solos: [solo('memo', { kind: '단발' }, { counts: null })] };
  assert.deepEqual(show(bad), ['내 차례 없음 (못 읽은 것 있음)', '못 읽음: memo (진행 파일 memo.progress.md 의 태스크 표)']);
});

test('출력: max 를 넘으면 앞의 것만 보이고 남은 건수를 적는다. 건수는 전체다', () => {
  const asks = (n) => ({ solos: [solo('memo', {}, { counts: counts(0, 1) })], decisions: [log('memo', ...Array.from({ length: n }, (_, i) => `- Q${i + 1} · 2026-01-10 09:00 — 질문 ${i + 1}`))] });
  assert.equal(show(asks(7), { max: 7 }).length, 8);
  const lines = show(asks(9), { max: 7 });
  assert.equal(lines[0], '내 차례 9건');
  assert.deepEqual(lines.slice(7), ['  memo · 질문 Q7 · 오늘: 질문 7', '  … 외 2건']);
  assert.equal(show(asks(8), { max: 7 }).at(-1), '  … 외 1건');
});

const whats = (data, today) => lookAt(data, today).turns.map((t) => `${t.name} ${t.what}`);

test('질문: 트랙이 없는 결정 기록도 보이고 표시를 붙인다. 읽지 못한 트랙이 있으면 없다고 하지 않는다', () => {
  const decisions = [log('gone', '- Q1 · 2026-01-02 09:00 — a', '- Q2 · 2026-01-02 09:00 · 상대 결제팀 — b')];
  const found = lookAt({ decisions });
  assert.deepEqual([found.turns[0].name, found.waits[0].name], ['gone (트랙 없음)', 'gone (트랙 없음)']);
  assert.equal(lookAt({ decisions, lost: true }).turns[0].name, 'gone');
  assert.equal(lookAt({ decisions, solos: [solo('gone')] }).turns[0].name, 'gone');
});

test('자기 진행 파일만 본다: 다른 브랜치의 진행 파일과 원본 폴더의 진행 파일은 뜨지 않는다', () => {
  const others = [
    plan('old', { counts: counts(1, 2, 1) }),
    plan('older', { requirements: [need('R1', { byUser: true, blank: true })] }),
    plan('oldest', { counts: null }),
  ];
  const doing = plan('cart', { counts: counts(1, 2) });
  const found = lookAt({ rows: [row('cart', { web: wt('cart', { progress: [doing, ...others] }) }), row('', { web: wt('', { branch: 'feat/old', progress: others }) })] });
  assert.deepEqual(found, { turns: [], waits: [], unread: [] });
});

test('결정 대기: 자기 진행 파일에 한 건이라도 있으면 뜬다', () => {
  const at = (decide) => whats({ rows: [row('cart', { web: wt('cart', { progress: [plan('cart', { counts: counts(1, 3, decide) })] }) })] });
  assert.deepEqual(at(1), ['cart 결정 대기 1건']);
  assert.deepEqual(at(0), []);
});

test('상대 답 대기도 물은 날이 오래된 것부터', () => {
  const decisions = [
    log('cart', '- Q1 · 2026-01-08 09:00 · 상대 결제팀 — a'),
    log('spec', '- Q1 · 2026-01-02 09:00 · 상대 결제팀 — b'),
  ];
  assert.deepEqual(lookAt({ decisions, lost: true }).waits.map((w) => w.name), ['spec', 'cart']);
});

test('자기 진행 파일이 여럿이면 모두 끝나야 한다', () => {
  const at = (...own) => whats({ rows: [row('cart', { web: wt('cart', { progress: own }), api: wt('cart', { progress: [] }) })] });
  const second = (over) => plan('second', { meta: { branch: 'feat/cart' }, ...over });
  assert.deepEqual(at(plan('cart'), second()), ['cart 병합 승인']);
  assert.deepEqual(at(plan('cart'), second({ counts: counts(1, 2) })), []);
  assert.deepEqual(at(plan('cart'), second({ requirements: [need('R1', { blank: true })] })), ['cart 마무리 필요']);
  // 어느 파일을 고칠지 안다
  const left = lookAt({ rows: [row('cart', { web: wt('cart', { progress: [plan('cart', { requirements: null, openChecks: 2 }), second({ requirements: [need('R1', { blank: true })] })] }) })] }).turns;
  assert.deepEqual(left.map((t) => t.text), ['빈 항목 2개 (cart.progress.md)', '빈 결과 R1 (second.progress.md)']);
});

test('눈 확인: 태스크가 모두 완료일 때, 사용자가 확인하고 결과가 빈 R 마다 한 줄', () => {
  const requirements = [need('R1', { byUser: true, blank: true }), need('R2', { byUser: true }), need('R3', { blank: true }), need('R4', { byUser: true, blank: true })];
  const at = (over) => whats({ rows: [row('cart', { web: wt('cart', { progress: [plan('cart', { requirements, ...over })] }) })] });
  assert.deepEqual(at({}), ['cart 눈 확인 R1', 'cart 눈 확인 R4', 'cart 마무리 필요']);
  assert.deepEqual(at({ counts: counts(1, 2) }), []);
  assert.deepEqual(at({ counts: counts(0, 0) }), []);
  assert.deepEqual(at({ counts: null }), []);
});

test('마무리 필요: 태스크가 모두 완료인데 사용자 확인이 아닌 빈 결과가 남았다. 병합된 트랙과 워크트리 없는 트랙에도 뜬다', () => {
  const at = (own, state = '푸시됨') => lookAt({ rows: [row('cart', { web: wt('cart', { state, progress: [plan('cart', own)] }) })] }).turns.map((t) => [t.what, t.since, t.text]);
  const requirements = [need('R1', { blank: true }), need('R2', { byUser: true, blank: true }), need('R3', { blank: true }), need('R4')];
  const left = ['마무리 필요', null, '빈 결과 R1, R3'];
  assert.deepEqual(at({ requirements }), [['눈 확인 R2', '2026-01-08', '요구 R2'], left]);
  assert.deepEqual(at({ requirements: requirements.slice(1, 2) }).map(([what]) => what), ['눈 확인 R2']);
  assert.deepEqual(at({ requirements: null, openChecks: 2 }), [['마무리 필요', null, '빈 항목 2개']]);
  for (const state of ['진행', '?', '병합됨', '시작 전', '-']) assert.deepEqual(at({ requirements: requirements.slice(2) }, state), [['마무리 필요', null, '빈 결과 R3']], state);
  assert.deepEqual(at({ requirements, counts: counts(1, 2) }), []);
  assert.deepEqual(at({ requirements: null, openChecks: 2, counts: counts(1, 2) }), []);
  for (const kind of ['협의', '단발']) assert.deepEqual(show({ solos: [solo('memo', { kind }, { requirements: requirements.slice(2) })] }), ['내 차례 1건', '  memo · 마무리 필요: 빈 결과 R3'], kind);
});

test('못 읽음: 병합할 것이 있는 쪽이 있는데 자기 진행 파일이 없다. 읽지 못한 레포가 있으면 없다고 하지 않는다', () => {
  const at = (states, over = {}) => lookAt({ rows: [row('cart', Object.fromEntries(states.map((state, i) => [`s${i}`, wt('cart', { state, progress: [plan('old')] })])), over)] });
  for (const states of [['진행'], ['푸시됨'], ['병합됨', '푸시됨']]) assert.deepEqual(at(states), { turns: [], waits: [], unread: ['cart (진행 파일 없음)'] }, states.join());
  assert.deepEqual(at(['시작 전', '병합됨']).unread, []);
  assert.deepEqual(at(['시작 전'], { unread: true }).unread, []); // 레포의 오류는 ERROR 줄에 있다
  assert.deepEqual(at(['푸시됨'], { unread: true }).unread, ['cart (읽지 못한 레포 있음)']);
});

test('못 읽음: 상태로 할 일을 정하지 못하는 쪽은 까닭을 사실대로 적는다. detached 는 시험 트랙에서만 정상이다', () => {
  const at = (side, own, over) => lookAt({ rows: [row('cart', { web: wt('cart', { ...side, progress: own }), api: wt('cart', { state: '병합됨', progress: [] }) }, over)] }).unread;
  const test = { track: { kind: '시험', due: null, party: null } };
  for (const own of [[], [plan('cart')]]) {
    assert.deepEqual(at({ state: '-' }, own), ['cart (web 의 브랜치 없음)']);
    assert.deepEqual(at({ state: '-' }, own, test), []);
    assert.deepEqual(at({ state: '?', exists: false }, own), ['cart (web 의 폴더 없음)']);
    assert.deepEqual(at({ state: '?', prunable: true }, own), ['cart (web 의 폴더 없음)']);
    assert.deepEqual(at({ state: '?', exists: true }, own), ['cart (web 의 상태)']);
  }
  for (const state of ['-', '?']) assert.deepEqual(at({ state }, [plan('cart', { counts: counts(1, 2) })]), [], state); // 태스크가 남았다
});

test('못 읽음: 진행 파일 하나를 읽지 못했다. 이 트랙의 것일 수 있어 끝났다고 하지 않는다', () => {
  const broken = { name: 'x', file: 'x.progress.md', counts: null, meta: {}, error: new Error('EACCES') };
  const found = (state, ...progress) => lookAt({ rows: [row('cart', { web: wt('cart', { state, progress }) })] });
  for (const own of [[], [plan('cart')], [plan('cart', { counts: counts(1, 2) })]]) {
    assert.deepEqual(found('푸시됨', broken, ...own), { turns: [], waits: [], unread: ['cart (진행 파일 x.progress.md)'] });
  }
  assert.deepEqual(lookAt({ solos: [{ ...broken, track: { kind: '?', due: null, party: null } }] }).unread, ['x (진행 파일 x.progress.md)']);
});

test('못 읽음: 종류를 정하지 못했다. 기한이 지났는지 볼 트랙인지 모른다', () => {
  assert.deepEqual(lookAt({ solos: [solo('spec', { kind: '?', due: '2026-01-02' }, { counts: counts(0, 1) })] }), { turns: [], waits: [], unread: ['spec (메타의 종류)'] });
  const conflict = { track: { kind: '?', due: null, party: null } };
  assert.deepEqual(lookAt({ rows: [row('cart', { web: wt('cart', { progress: [plan('cart', { counts: counts(1, 2) })] }) }, conflict)] }).unread, ['cart (메타의 종류)']);
});

test('못 읽음: 끝난 트랙의 상태를 모르거나 읽지 못한 레포가 있으면 그렇게 적는다. 끝나지 않았거나 다른 줄에 있는 트랙에는 적지 않는다', () => {
  const at = (own, over) => lookAt({ rows: [row('cart', { web: wt('cart', { progress: [plan('cart', own)] }), api: wt('cart', { state: '?', progress: [] }) }, over)] }).unread;
  assert.deepEqual(at({}), ['cart (api 의 상태)']);
  assert.deepEqual(at({}, { unread: true }), ['cart (api 의 상태)', 'cart (읽지 못한 레포 있음)']);
  assert.deepEqual(at({ counts: counts(1, 2) }, { unread: true }), []);
  assert.deepEqual(at({ requirements: [need('R1', { blank: true })] }), []);
  const merged = lookAt({ rows: [row('cart', { web: wt('cart', { state: '병합됨' }) }, { unread: true })] });
  assert.deepEqual(merged.unread, ['cart (읽지 못한 레포 있음)']);
  const waiting = lookAt({ rows: [row('cart', { web: wt('cart', { state: '?' }) })], decisions: [log('cart', '- Q1 · 2026-01-02 09:00 · 상대 결제팀 — a')] });
  assert.deepEqual([waiting.waits.length, waiting.unread], [1, []]);
});

test('태스크가 모두 끝났거나 진행 파일이 없는데 병합되지 않은 트랙은 어느 줄에든 나온다. 할 일이 없는 트랙은 나오지 않는다', () => {
  const states = ['진행', '푸시됨', '?', '-', '시작 전', '병합됨', null];
  const owns = [
    { requirements: [] }, { requirements: null }, { requirements: null, openChecks: 1 }, { requirements: '?' },
    { requirements: [need('R1', { blank: true })] }, { requirements: [need('R1', { byUser: true, blank: true })] },
    { counts: counts(1, 2) }, null, // 태스크가 남았다, 진행 파일이 없다
  ];
  const records = [
    [], [{ name: 'cart', error: new Error('x') }],
    [log('cart', '- Q1 · 2026-01-02 09:00 — a')], [log('cart', '- Q1 · 2026-01-02 09:00 · 상대 결제팀 — a')],
  ];
  let seen = 0;
  for (const web of states) for (const api of states) for (const own of owns) for (const decisions of records) for (const unread of [false, true]) for (const second of [false, true]) for (const kind of ['코드', '시험']) {
    if (!web && !api) continue;
    const made = [...(own ? [plan('cart', own)] : [plan('old')]), ...(second && own ? [plan('second', { meta: { branch: 'feat/cart' } })] : [])];
    const sides = { web: web && wt('cart', { state: web, progress: made }), api: api && wt('cart', { state: api, progress: web ? [] : made }) };
    const { turns, waits, unread: lost } = lookAt({ rows: [row('cart', sides, { unread, track: { kind, due: null, party: null } })], decisions });
    const shown = turns.length + waits.length + lost.length > 0;
    const working = own?.counts !== undefined;
    const open = [web, api].some((s) => ['진행', '푸시됨', '?', ...(kind === '시험' ? [] : ['-'])].includes(s));
    const idle = decisions.length === 0 && (working || (!open && !unread && [owns[0], owns[1], null].includes(own)));
    const label = JSON.stringify([web, api, own, decisions.length, unread, second, kind]);
    if (open && !working) assert.equal(shown, true, label);
    if (idle) assert.equal(shown, false, label);
    if (own) assert.ok(!lost.some((l) => l.includes('진행 파일 없음')), label);
    seen += 1;
  }
  assert.equal(seen, 48 * 8 * 4 * 2 * 2 * 2);
});

test('눈 확인: 날은 모든 쪽의 가장 늦은 커밋 날이고, 워크트리 없는 트랙은 날이 없다', () => {
  const requirements = [need('R1', { byUser: true, blank: true })];
  const own = { progress: [plan('cart', { requirements })] };
  const [turn] = lookAt({ rows: [row('cart', { web: wt('cart', { ...own, date: '2026-01-04' }), api: wt('cart', { progress: [], date: '2026-01-06' }), app: null })] }).turns;
  assert.deepEqual([turn.since, turn.when], ['2026-01-06', '4일 전']);
  assert.deepEqual(show({ solos: [solo('memo', { kind: '단발' }, { requirements })] })[1], '  memo · 눈 확인 R1: 요구 R1');
});

test('병합 승인: 태스크 · 요구 · 질문 · 상태가 모두 맞을 때만', () => {
  const at = (side = {}, own = {}, over = {}) => whats({ rows: [row('cart', { web: wt('cart', { progress: [plan('cart', own)], ...side }) }, over.row)], decisions: over.decisions ?? [] });
  const yes = ['cart 병합 승인'];
  assert.deepEqual(at(), yes);
  assert.deepEqual(at({}, { requirements: [need('R1')] }), yes);
  assert.deepEqual(at({}, { requirements: null }), yes); // 옛 체크 목록이고 모두 찼다
  assert.deepEqual(at({}, {}, { decisions: [log('cart', '- Q1 · 2026-01-02 09:00 · 상대 결제팀 — a')] }), yes);
  assert.deepEqual(at({}, { counts: counts(1, 2) }), []);
  assert.deepEqual(at({}, { requirements: [need('R1'), need('R2', { blank: true })] }), ['cart 마무리 필요']);
  assert.deepEqual(at({}, { requirements: null, openChecks: 1 }), ['cart 마무리 필요']);
  assert.deepEqual(at({}, { requirements: '?' }), []);
  assert.deepEqual(at({}, {}, { decisions: [log('cart', '- Q1 · 2026-01-02 09:00 — a')] }), ['cart 질문 Q1']);
  assert.deepEqual(at({}, {}, { decisions: [{ name: 'cart', error: new Error('x') }] }), []); // 질문이 있는지 모른다
  assert.deepEqual(at({}, {}, { row: { unread: true } }), []); // 읽지 못한 레포에 남은 일이 있을 수 있다
  for (const state of ['?', '병합됨', '시작 전', '-']) assert.deepEqual(at({ state }), [], state);
  // 브랜치로 돌아가지 못한 쪽이 있으면 병합할 때가 아니다. 시험 트랙의 detached 는 정상이다
  const pair = (kind) => whats({ rows: [row('cart', { web: wt('cart'), api: wt('cart', { state: '-', progress: [] }) }, { track: { kind, due: null, party: null } })] });
  assert.deepEqual([pair('코드'), pair('시험')], [[], yes]);
});

test('병합 승인: 푸시된 쪽이 하나 이상이고 ? 인 쪽이 없어야 한다. 날은 푸시된 쪽의 가장 늦은 커밋 날이다', () => {
  const at = (...states) => lookAt({ rows: [row('cart', Object.fromEntries(states.map(([state, date], i) => [`s${i}`, wt('cart', { state, date, progress: i ? [] : [plan('cart')] })])))] }).turns.map((t) => t.since);
  assert.deepEqual(at(['푸시됨', '2026-01-04'], ['푸시됨', '2026-01-06'], ['병합됨', '2026-01-09'], ['시작 전', '2026-01-09']), ['2026-01-06']);
  assert.deepEqual(at(['푸시됨', '2026-01-04'], ['?', '2026-01-06']), []);
});

test('커밋 · 푸시: 일이 끝났는데 진행인 쪽이 있으면 그 쪽들을 적는다. 병합 승인과 함께 뜨지 않는다', () => {
  const at = (states, own = {}, over = {}) => lookAt({
    rows: [row('plan-search', Object.fromEntries(Object.entries(states).map(([repo, state], i) => [repo, wt('plan-search', { state, progress: i ? [] : [plan('plan-search', own)] })])), over.row)],
    decisions: over.decisions ?? [],
  }).turns.map((t) => [t.what, t.since, t.text]);
  assert.deepEqual(at({ web: '진행', api: '진행', app: '푸시됨' }), [['커밋 · 푸시', null, 'web, api']]);
  assert.deepEqual(at({ web: '진행', api: '병합됨' }), [['커밋 · 푸시', null, 'web']]);
  assert.deepEqual(at({ web: '진행', api: '?' }), []);
  assert.deepEqual(at({ web: '진행' }, { counts: counts(1, 2) }), []);
  assert.deepEqual(at({ web: '진행' }, { counts: counts(0, 0) }), []);
  assert.deepEqual(at({ web: '진행' }, { requirements: [need('R1', { blank: true })] }).map(([what]) => what), ['마무리 필요']);
  assert.deepEqual(at({ web: '진행' }, { requirements: null, openChecks: 1 }).map(([what]) => what), ['마무리 필요']);
  assert.deepEqual(at({ web: '진행' }, {}, { row: { unread: true } }), []);
  assert.deepEqual(at({ web: '진행' }, {}, { decisions: [log('plan-search', '- Q1 · 2026-01-02 09:00 — a')] }).map(([what]) => what), ['질문 Q1']);
  assert.deepEqual(at({ web: '진행' }, {}, { decisions: [log('plan-search', '- Q1 · 2026-01-02 09:00 · 상대 결제팀 — a')] }).map(([what]) => what), ['커밋 · 푸시']);
  for (const kind of ['기획', '시험']) assert.equal(at({ web: '진행' }, {}, { row: { track: { kind, due: null, party: null } } }).length, 1, kind);
  const gone = wt('plan-search', { state: '진행', upstream: 'origin/docs/plan-search', ahead: null });
  const kept = wt('plan-search', { state: '진행', upstream: 'origin/docs/plan-search', ahead: 1, progress: [] });
  assert.equal(show({ rows: [row('plan-search', { web: gone, api: kept })] })[1], '  plan-search · 커밋 · 푸시: web(원격 브랜치 지워짐), api');
  assert.equal(show({ rows: [row('plan-search', { web: wt('plan-search', { state: '진행' }), api: wt('plan-search', { state: '진행' }) })] })[1], '  plan-search · 커밋 · 푸시: web, api');
});

test('기한 지난 협의: 협의만, 기한 다음 날부터, 태스크가 모두 완료면 뺀다', () => {
  const at = (track, over = { counts: counts(0, 1) }) => whats({ solos: [solo('spec', track, over)] });
  assert.deepEqual(at({ due: '2026-01-09' }), ['spec 기한 지난 협의']);
  assert.deepEqual(at({ due: '2026-01-10' }), []);
  assert.deepEqual(at({ due: null }), []);
  assert.deepEqual(at({ due: '2026-01-09', kind: '단발' }), []);
  assert.deepEqual(at({ due: '2026-01-09' }, { counts: counts(1, 1) }), []);
  assert.deepEqual(at({ due: '2026-01-09' }, { counts: null }), ['spec 기한 지난 협의']); // 끝났는지 모르면 보인다
});

test('기한 지난 협의: 기한이 날짜가 아니면 못 읽은 것이다', () => {
  assert.deepEqual(lookAt({ solos: [solo('spec', { due: '?' }, { counts: counts(0, 1) })] }), { turns: [], waits: [], unread: ['spec (진행 파일 spec.progress.md 의 기한)'] });
  assert.deepEqual(lookAt({ solos: [solo('spec', { due: '?' })] }).unread, []); // 끝난 협의의 기한은 볼 일이 없다
});
````

### `skills/control-session/pair-status.mjs`

설치 자리: ~/.claude/skills/control-session/pair-status.mjs

```js
#!/usr/bin/env node
// 작업공간의 트랙 현황. git 은 읽기만 하고 fetch 하지 않는다. 종류 · 가닥 · 상태의 규칙은 track-state.mjs 에 있다.
// 맨 위에 사용자가 할 일(「내 차례」)을 보인다. 그 규칙은 my-turn.mjs 에 있다.
// 레포 하나가 실패해도 나머지를 보인다. 실패한 레포는 끝에 `ERROR:` 줄로 적고 종료코드 1 로 끝난다.
// Pure functions (parse, pair, flags, format) are exported; git calls and file reads live in the outer layer only.
//
// 사용: pair-status.mjs [--workspace <이름>]. 이름이 없으면 지금 폴더로 고른다. 설정 꼴은 settings.mjs 머리 주석에 있다.
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { countOpenChecks, myTurn, parseDecisions, parseRequirements, turnLines } from './my-turn.mjs';
import { isDirectRun } from './paths.mjs';
import { baseBranchOf, loadWorkspace, noRepoLine, repoPaths, takeWorkspaceArg, tracksDir } from './settings.mjs';
import {
  arrangeTracks, factsOf, fetchedText, git, isDirty, isMissing, isUpstreamGone, judgeState, KIND_BY_PREFIX, leftoverBranches, localDay, parseMeta, readRefs,
  readRepoState, rowTrack, sectionTable, soloTrack, STATE, stateLine, trackText,
} from './track-state.mjs';

// Fixed flag order in output. Row-level codes first, then side-level codes.
export const FLAG_ORDER = ['MISMATCH', 'UNPAIRED', 'MISSING', 'DETACHED', 'DIRTY', 'UNPUSHED', 'BEHIND', 'BLOCKED', 'DECIDE'];

// Folder suffix prefixes of single-repo tracks (planning track, test session): one repo only, so no UNPAIRED.
export const SINGLE_REPO_PREFIXES = Object.keys(KIND_BY_PREFIX);

/** True when the suffix names a single-repo track (`plan-<topic>` or `test-<topic>`). */
export function isSingleRepoTrack(suffix) {
  return SINGLE_REPO_PREFIXES.some((prefix) => suffix.startsWith(prefix));
}

/** True when a task row is a pending user decision: status blocked and task cell starts with `D<number>`. */
export function isPendingDecision(taskCell, statusKey) {
  return statusKey === 'blocked' && /^D\d+/.test(taskCell);
}

// Task status words of the progress file (PROGRESS_TEMPLATE.md) -> count key.
export const PROGRESS_STATUS = { '완료': 'done', '진행': 'doing', '막힘': 'blocked', '대기': 'waiting' };

/**
 * First table under `## 태스크` -> { done, doing, blocked, waiting, decide, total }.
 * `decide` counts rows where isPendingDecision(`태스크` cell, status) holds; 0 when the `태스크` column is absent.
 * Returns null (unparsed) when the section, the table, its header, or its `상태` column is absent,
 * when a row has a different cell count, or when a status is not a known word.
 * A trailing parenthesis on the status is ignored: `막힘(승인 필요)` counts as blocked.
 */
export function parseProgressTable(text) {
  const table = sectionTable(text, '## 태스크');
  if (!table?.length) return null;
  const [header, ...rows] = table;
  const col = header.indexOf('상태');
  const taskCol = header.indexOf('태스크');
  if (col < 0) return null;
  const counts = { done: 0, doing: 0, blocked: 0, waiting: 0, decide: 0, total: 0 };
  for (const cells of rows) {
    if (cells.length !== header.length) return null;
    const key = PROGRESS_STATUS[cells[col].replace(/\s*\(.*\)$/, '')];
    if (!key) return null;
    counts[key] += 1;
    counts.total += 1;
    if (taskCol >= 0 && isPendingDecision(cells[taskCol], key)) counts.decide += 1;
  }
  return counts;
}

/** One progress entry { file, counts|null } as an ASCII line (non-ASCII file name chars -> '?'). */
export function formatProgress(entry) {
  const name = entry.file.replace(/[^\x20-\x7e]/g, '?');
  const c = entry.counts;
  if (!c) return `progress: ${name} unparsed`;
  return `progress: ${name} done ${c.done}/${c.total}, doing ${c.doing}, blocked ${c.blocked}, waiting ${c.waiting}, decide ${c.decide}`;
}

/** `git worktree list --porcelain` -> [{ path, head, branch, detached, prunable }] */
export function parseWorktreePorcelain(text) {
  const list = [];
  let cur = null;
  for (const raw of text.split(/\r?\n/)) {
    if (raw === '') { if (cur) list.push(cur); cur = null; continue; }
    const sp = raw.indexOf(' ');
    const key = sp < 0 ? raw : raw.slice(0, sp);
    const val = sp < 0 ? '' : raw.slice(sp + 1);
    if (key === 'worktree') {
      if (cur) list.push(cur);
      cur = { path: val, head: null, branch: null, detached: false, prunable: false };
    } else if (cur) {
      if (key === 'HEAD') cur.head = val;
      else if (key === 'branch') cur.branch = val.replace(/^refs\/heads\//, '');
      else if (key === 'detached') cur.detached = true;
      else if (key === 'prunable') cur.prunable = true;
    }
  }
  if (cur) list.push(cur);
  return list;
}

const baseName = (p) => p.replace(/[\\/]+$/, '').split(/[\\/]/).pop();

/** Folder `<repo>` -> '', `<repo>-<sfx>` -> '<sfx>', anything else -> its folder name. */
export function suffixOf(wtPath, repoName) {
  const base = baseName(wtPath);
  if (base === repoName) return '';
  if (base.startsWith(repoName + '-')) return base.slice(repoName.length + 1);
  return base;
}

/**
 * { <쪽>: 워크트리 목록 } 을 끝 이름으로 묶는다 -> [{ suffix, sides: { <쪽>: 워크트리 | null } }].
 * 각 목록의 첫 항목이 원본 워크트리다.
 */
export function pairWorktrees(lists) {
  const rows = new Map();
  const none = Object.fromEntries(Object.keys(lists).map((side) => [side, null]));
  for (const [side, list] of Object.entries(lists)) {
    if (list.length === 0) continue;
    const repoName = baseName(list[0].path);
    for (const wt of list) {
      const sfx = suffixOf(wt.path, repoName);
      if (!rows.has(sfx)) rows.set(sfx, { suffix: sfx, sides: { ...none } });
      rows.get(sfx).sides[side] = wt;
    }
  }
  return [...rows.values()].sort((a, b) => (a.suffix < b.suffix ? -1 : a.suffix > b.suffix ? 1 : 0));
}

/** `git status --porcelain=v2 --branch` -> { modified, untracked, upstream, ahead, behind } */
export function parseStatusV2(text) {
  const st = { modified: 0, untracked: 0, upstream: null, ahead: null, behind: null };
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('# branch.upstream ')) st.upstream = line.slice('# branch.upstream '.length);
    else if (line.startsWith('# branch.ab ')) {
      const m = /^# branch\.ab \+(\d+) -(\d+)/.exec(line);
      if (m) { st.ahead = Number(m[1]); st.behind = Number(m[2]); }
    } else if (/^[12u] /.test(line)) st.modified += 1;
    else if (line.startsWith('? ')) st.untracked += 1;
  }
  return st;
}

/** 「내 차례」가 보는 한 쪽의 상태. 폴더가 지워진 워크트리는 미커밋 변경을 몰라 `?` 다. */
export const turnState = (side) => (isMissing(side) ? STATE.unknown : judgeState(side, side.facts));

/**
 * Flags for one side. `side` = worktree entry merged with status fields
 * ({ modified, untracked, upstream, ahead, behind }), optional `exists`,
 * and optional `progress` ([{ file, counts|null }]).
 * ahead === null means no upstream, or upstream ref gone locally.
 */
export function sideFlags(side) {
  if (!side) return [];
  if (isMissing(side)) return ['MISSING'];
  const flags = [];
  if (side.detached) flags.push('DETACHED');
  if (isDirty(side)) flags.push('DIRTY');
  if (!side.detached) {
    if (side.ahead === null || side.ahead > 0) flags.push('UNPUSHED');
    if (side.behind > 0) flags.push('BEHIND');
  }
  if ((side.progress || []).some((p) => p.counts && p.counts.blocked > 0)) flags.push('BLOCKED');
  if ((side.progress || []).some((p) => p.counts && p.counts.decide > 0)) flags.push('DECIDE');
  return flags;
}

/** 브랜치가 있는 쪽끼리 비교한다. 'Y' 모두 같다, 'N' 다른 것이 있다, '-' 비교할 쪽이 둘이 안 된다(없음 · detached). */
export function sameBranch(row) {
  const branches = Object.values(row.sides).map((s) => s && s.branch).filter(Boolean);
  if (branches.length < 2) return '-';
  return new Set(branches).size === 1 ? 'Y' : 'N';
}

/**
 * 행 플래그. 모든 쪽에 있으면 CODE, 일부에만 있으면 CODE:<쪽>(여럿이면 CODE:<쪽>+<쪽>).
 * UNPAIRED 는 레포가 둘 이상인데 한 쪽에만 있을 때다. `plan-` · `test-` 행과, 읽지 못한 레포가 있을 때(row.unread)는 붙이지 않는다.
 */
export function rowFlags(row) {
  const names = Object.keys(row.sides);
  const present = names.filter((n) => row.sides[n]);
  const found = new Map();
  if (sameBranch(row) === 'N') found.set('MISMATCH', 'MISMATCH');
  if (names.length > 1 && present.length === 1 && !row.unread && !isSingleRepoTrack(row.suffix)) found.set('UNPAIRED', `UNPAIRED:${present[0]}`);
  const flags = new Map(names.map((n) => [n, sideFlags(row.sides[n])]));
  for (const code of FLAG_ORDER) {
    const on = names.filter((n) => flags.get(n).includes(code));
    if (on.length > 0) found.set(code, on.length === names.length ? code : `${code}:${on.join('+')}`);
  }
  const out = FLAG_ORDER.filter((c) => found.has(c)).map((c) => found.get(c));
  return out.length ? out : ['OK'];
}

export function upstreamText(side) {
  if (side.detached) return '-';
  if (side.ahead !== null) return `+${side.ahead}/-${side.behind}`;
  return isUpstreamGone(side) ? 'gone' : 'no-up';
}

/** One side as `branch m/u ab date`. */
export function formatSide(side) {
  if (!side) return '-';
  const name = side.branch || `(detached ${String(side.head || '').slice(0, 7)})`;
  if (isMissing(side)) return `${name} MISSING`;
  return `${name} ${side.modified}/${side.untracked} ${upstreamText(side)} ${side.date || '?'}`;
}

/** 행 하나의 줄. 원본 폴더는 트랙이 아니라 `track` 과 `state` 를 적지 않는다. */
function rowLines(row, streams) {
  const isTrack = row.suffix !== '';
  const lines = [`${isTrack ? row.suffix : '(root)'} same=${sameBranch(row)} ${rowFlags(row).join(',')}`];
  if (isTrack) lines.push(`  track: ${trackText(row.track, streams)}`);
  for (const [sideName, side] of Object.entries(row.sides)) {
    lines.push(`  ${sideName}: ${formatSide(side)}`);
    if (isTrack && side && !isMissing(side)) lines.push(`    state: ${stateLine(side, side.facts)}`);
    for (const p of (side && side.progress) || []) lines.push(`    ${formatProgress(p)}`);
  }
  return lines;
}

const soloLines = (solo, streams) => [`${solo.name} (워크트리 없음)`, `  track: ${trackText(solo.track, streams)}`, `    ${formatProgress(solo)}`];

/** collectRows 의 errors -> 줄. */
export const errorLines = (errors) => errors.map(({ name, message }) => `ERROR: ${name}: ${message}`);

/** collectRows 의 결과 -> 출력. 설정에 가닥이 있으면 원본 폴더 행 다음에 가닥 순서로 묶는다. */
export function formatReport({ rows, counts, states, leftovers, solos, errors }, workspace) {
  const lines = [];
  if (workspace.repos.length === 0) lines.push(noRepoLine(workspace));
  else {
    const flagged = rows.filter((r) => rowFlags(r)[0] !== 'OK').length;
    lines.push(
      'pair status | ahead/behind = vs LOCAL upstream ref (no fetch) | side = branch mod/untracked +ahead/-behind last-commit',
      `rows ${rows.length}: ok ${rows.length - flagged}, flagged ${flagged} | worktrees ${Object.entries(counts).map(([side, n]) => `${side} ${n}`).join(', ')}`,
      `fetched: ${Object.entries(states).map(([side, state]) => `${side} ${fetchedText(state)}`).join(', ')}`,
    );
  }
  const { streams } = workspace;
  const { roots, groups } = arrangeTracks(rows, solos, streams);
  for (const r of roots) lines.push(...rowLines(r, streams));
  for (const { title, items } of groups) {
    if (title !== null) lines.push(`== ${title}`);
    for (const item of items) lines.push(...(item.sides ? rowLines(item, streams) : soloLines(item, streams)));
  }
  for (const [side, names] of Object.entries(leftovers)) {
    if (names.length > 0) lines.push(`남은 브랜치 ${side}: ${names.join(', ')}`);
  }
  return [...lines, ...errorLines(errors)].join('\n');
}

// ---- thin git layer ----

export const PROGRESS_END = '.progress.md';
export const DECISIONS_END = '.decisions.md';

/** `<dir>/*<ending>` 의 이름에서 ending 을 뗀 것. from the file system (not git), sorted by name. 폴더가 없으면 []. */
export async function namesIn(dir, ending) {
  let names;
  try {
    names = await readdir(dir);
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  return names.filter((n) => n.endsWith(ending)).sort().map((n) => n.slice(0, -ending.length));
}

/** 폴더의 진행 파일들 -> [{ name, file, path, counts|null, meta, requirements, openChecks }]. 읽지 못한 것은 { name, file, path, counts: null, meta: {}, error } 다. */
export async function readProgress(dir) {
  return Promise.all((await namesIn(dir, PROGRESS_END)).map(async (name) => {
    const file = name + PROGRESS_END;
    const entry = { name, file, path: path.join(dir, file) };
    try {
      const text = await readFile(entry.path, 'utf8');
      return { ...entry, counts: parseProgressTable(text), meta: parseMeta(text), requirements: parseRequirements(text), openChecks: countOpenChecks(text) };
    } catch (error) {
      return { ...entry, counts: null, meta: {}, error };
    }
  }));
}

/** 폴더의 결정 기록들 -> [{ name, log }]. 읽지 못한 것은 { name, error } 다. */
async function readDecisions(dir) {
  return Promise.all((await namesIn(dir, DECISIONS_END)).map(async (name) => {
    try {
      return { name, log: parseDecisions(await readFile(path.join(dir, name + DECISIONS_END), 'utf8')) };
    } catch (error) {
      return { name, error };
    }
  }));
}

/** 워크트리의 진행 파일들. */
export const readPlans = (wtPath) => readProgress(path.join(wtPath, 'docs', 'plans'));

/** heads: 브랜치 끝의 커밋 날짜를 담은 Map. 브랜치마다 git log 를 부르지 않게 한다. */
async function enrich(wt, heads) {
  const exists = existsSync(wt.path);
  const side = { ...wt, exists, modified: 0, untracked: 0, upstream: null, ahead: null, behind: null, date: null, progress: [] };
  if (isMissing(side)) return side;
  const known = heads.get(wt.branch)?.date;
  const [status, date, progress] = await Promise.all([
    git(wt.path, ['status', '--porcelain=v2', '--branch', '--untracked-files=normal']), // 새 파일을 숨기는 설정이 있어도 센다
    known ?? git(wt.path, ['log', '-1', '--format=%cs']),
    readPlans(wt.path),
  ]);
  return { ...side, ...parseStatusV2(status), date: date.trim(), progress };
}

/** 레포 하나 -> { list: 워크트리(facts 포함), state: 읽지 못하면 null, error: 상태를 읽지 못한 까닭 }. */
async function collectRepo(repo, trunks) {
  let error = null;
  const keep = (err) => { error = err; return null; };
  const [porcelain, refs] = await Promise.all([git(repo, ['worktree', 'list', '--porcelain']), readRefs(repo).catch(keep)]);
  const [list, state] = await Promise.all([
    Promise.all(parseWorktreePorcelain(porcelain).map((wt) => enrich(wt, refs ? refs.heads : new Map()))),
    refs && readRepoState(repo, refs, trunks).catch(keep),
  ]);
  return { list: list.map((side) => ({ ...side, facts: factsOf(state, side.branch) })), state, error };
}

/**
 * 작업공간의 모든 트랙. 레포 하나가 실패해도 나머지를 읽는다.
 * -> {
 *   rows, counts: { <쪽>: 워크트리 수 }   읽지 못한 레포는 뺀다
 *   states: { <쪽>: 레포 상태 | null }, leftovers: { <쪽>: 남은 브랜치 이름 }
 *   solos: [{ name, file, counts, track, ... }]   워크트리가 없는 트랙. readProgress 의 항목에 track 을 더한 것이다
 *   decisions: [{ name, log | error }]   결정 기록
 *   lost: 읽지 못한 레포가 있어, 모르는 트랙이 있을 수 있으면 true
 *   errors: [{ name, message }]
 * }
 */
export async function collectRows(workspace) {
  const trunks = { base: baseBranchOf(workspace), deploys: workspace.deployBranches ?? [] };
  const errors = [];
  const dir = tracksDir(workspace.name);
  const trackErrors = new Set(); // 진행 파일과 결정 기록은 같은 폴더라 같은 오류가 두 번 난다
  const lostTracks = (err) => { trackErrors.add(err.message); return null; };
  const [entries, solos, decisions] = await Promise.all([
    Promise.all(Object.entries(repoPaths(workspace)).map(async ([side, repo]) => (
      [side, await collectRepo(repo, trunks).catch((error) => ({ list: null, state: null, error }))]))),
    readProgress(dir).catch(lostTracks),
    readDecisions(dir).catch(lostTracks),
  ]);
  const read = entries.filter(([, r]) => r.list);
  const unread = read.length < entries.length;
  errors.unshift(...entries.filter(([, r]) => r.error).map(([name, r]) => ({ name, message: r.error.message })));
  errors.push(...[...trackErrors].map((message) => ({ name: 'tracks', message })));
  const files = [...read.flatMap(([, r]) => r.list.flatMap((side) => side.progress)), ...(solos ?? [])];
  errors.push(...files.filter((p) => p.error).map((p) => ({ name: `진행 파일 ${p.path}`, message: p.error.message })));
  errors.push(...(decisions ?? []).filter((d) => d.error).map((d) => ({ name: `결정 기록 ${d.name}`, message: d.error.message })));
  return {
    rows: pairWorktrees(Object.fromEntries(read.map(([side, r]) => [side, r.list]))).map((row) => ({ ...row, unread, track: rowTrack(row) })),
    counts: Object.fromEntries(read.map(([side, r]) => [side, r.list.length])),
    states: Object.fromEntries(entries.map(([side, r]) => [side, r.state])),
    leftovers: Object.fromEntries(entries.map(([side, r]) => [side, r.state ? leftoverBranches(r.state, r.list) : []])),
    solos: (solos ?? []).map((entry) => ({ ...entry, track: soloTrack(entry.meta) })),
    decisions: decisions ?? [],
    lost: unread,
    errors,
  };
}

async function main() {
  const { name, rest } = takeWorkspaceArg(process.argv.slice(2));
  if (rest.length > 0) throw new Error(`usage: pair-status.mjs [--workspace <name>] (got: ${rest.join(' ')})`);
  const workspace = loadWorkspace(name);
  const data = await collectRows(workspace);
  const failed = data.errors.length > 0;
  const turn = myTurn(data, { today: localDay(new Date()), stateOf: turnState });
  console.log([...turnLines(turn, { failed }), formatReport(data, workspace)].join('\n'));
  return failed ? 1 : 0;
}

if (isDirectRun(import.meta.url)) {
  main().then((code) => process.exit(code), (err) => {
    console.log(`ERROR: ${err.message}`);
    process.exit(1);
  });
}
```

### `skills/control-session/pair-status.test.mjs`

설치 자리: ~/.claude/skills/control-session/pair-status.test.mjs

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync, unlinkSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseWorktreePorcelain, suffixOf, pairWorktrees, parseStatusV2,
  sideFlags, sameBranch, rowFlags, formatSide,
  parseProgressTable, formatProgress, isSingleRepoTrack, isPendingDecision, turnState,
} from './pair-status.mjs';

const WEB_PORCELAIN = [
  'worktree C:/w/myapp-web',
  'HEAD 1111111111111111111111111111111111111111',
  'branch refs/heads/develop',
  '',
  'worktree C:/w/myapp-web-alpha',
  'HEAD 2222222222222222222222222222222222222222',
  'branch refs/heads/feat/alpha',
  '',
  'worktree C:/w/myapp-web-beta',
  'HEAD 3333333333333333333333333333333333333333',
  'branch refs/heads/feat/beta-web',
  '',
  'worktree C:/w/myapp-web-solo',
  'HEAD 4444444444444444444444444444444444444444',
  'branch refs/heads/feat/solo',
  '',
  'worktree C:/w/myapp-web-det',
  'HEAD 5555555555555555555555555555555555555555',
  'detached',
  '',
  'worktree C:/w/myapp-web-gone',
  'HEAD 6666666666666666666666666666666666666666',
  'branch refs/heads/feat/gone',
  'prunable gitdir file points to non-existent location',
  '',
].join('\n');

const API_PORCELAIN = [
  'worktree C:/w/myapp-api',
  'HEAD aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  'branch refs/heads/develop',
  '',
  'worktree C:/w/myapp-api-alpha',
  'HEAD bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'branch refs/heads/feat/alpha',
  '',
  'worktree C:/w/myapp-api-beta',
  'HEAD cccccccccccccccccccccccccccccccccccccccc',
  'branch refs/heads/feat/beta-api',
  '',
  'worktree C:/w/myapp-api-apionly',
  'HEAD dddddddddddddddddddddddddddddddddddddddd',
  'branch refs/heads/feat/apionly',
  '',
].join('\r\n'); // CRLF on purpose: git on Windows may emit it

// Clean side with an upstream in sync. Tests override only what they exercise.
const clean = (over = {}) => ({
  path: 'C:/w/x', head: 'f'.repeat(40), branch: 'feat/x', detached: false, prunable: false, exists: true,
  modified: 0, untracked: 0, upstream: 'origin/feat/x', ahead: 0, behind: 0, date: '2026-11-20',
  ...over,
});

/** 레포 두 개(web · api)인 작업공간의 행. */
const pair = (suffix, web, api) => ({ suffix, sides: { web, api } });

// ---- worktree list, pairing, status ----

test('parseWorktreePorcelain: branch, detached, prunable, CRLF', () => {
  const web = parseWorktreePorcelain(WEB_PORCELAIN);
  assert.equal(web.length, 6);
  assert.deepEqual(web[0], { path: 'C:/w/myapp-web', head: '1'.repeat(40), branch: 'develop', detached: false, prunable: false });
  assert.deepEqual(web[4], { path: 'C:/w/myapp-web-det', head: '5'.repeat(40), branch: null, detached: true, prunable: false });
  assert.deepEqual(web[5], { path: 'C:/w/myapp-web-gone', head: '6'.repeat(40), branch: 'feat/gone', detached: false, prunable: true });
  const api = parseWorktreePorcelain(API_PORCELAIN);
  assert.deepEqual(api.map((w) => w.branch), ['develop', 'feat/alpha', 'feat/beta-api', 'feat/apionly']);
});

test('suffixOf: root is empty, prefixed folder gives suffix, hyphen inside suffix kept', () => {
  assert.equal(suffixOf('C:/w/myapp-web', 'myapp-web'), '');
  assert.equal(suffixOf('C:\\w\\myapp-web-self-service', 'myapp-web'), 'self-service');
  assert.equal(suffixOf('C:/w/other-folder', 'myapp-web'), 'other-folder');
});

test('pairWorktrees: pairs by suffix, root first, one-sided rows kept', () => {
  const rows = pairWorktrees({ web: parseWorktreePorcelain(WEB_PORCELAIN), api: parseWorktreePorcelain(API_PORCELAIN) });
  assert.deepEqual(
    rows.map((r) => [r.suffix, r.sides.web && r.sides.web.path, r.sides.api && r.sides.api.path]),
    [
      ['', 'C:/w/myapp-web', 'C:/w/myapp-api'],
      ['alpha', 'C:/w/myapp-web-alpha', 'C:/w/myapp-api-alpha'],
      ['apionly', null, 'C:/w/myapp-api-apionly'],
      ['beta', 'C:/w/myapp-web-beta', 'C:/w/myapp-api-beta'],
      ['det', 'C:/w/myapp-web-det', null],
      ['gone', 'C:/w/myapp-web-gone', null],
      ['solo', 'C:/w/myapp-web-solo', null],
    ],
  );
});

test('parseStatusV2: counts changed and untracked, reads upstream and ahead/behind', () => {
  const st = parseStatusV2([
    '# branch.oid 1234',
    '# branch.head feat/x',
    '# branch.upstream origin/feat/x',
    '# branch.ab +2 -3',
    '1 .M N... 100644 100644 100644 aa bb src/a.ts',
    '2 R. N... 100644 100644 100644 aa bb R100 src/b.ts\tsrc/old.ts',
    'u UU N... 100644 100644 100644 100644 aa bb cc src/c.ts',
    '? .vite/',
    '? notes.txt',
    '',
  ].join('\n'));
  assert.deepEqual(st, { modified: 3, untracked: 2, upstream: 'origin/feat/x', ahead: 2, behind: 3 });
});

test('parseStatusV2: no upstream and upstream gone both leave ahead null', () => {
  assert.deepEqual(parseStatusV2('# branch.oid 1\n# branch.head feat/x\n'),
    { modified: 0, untracked: 0, upstream: null, ahead: null, behind: null });
  assert.deepEqual(parseStatusV2('# branch.oid 1\n# branch.head feat/x\n# branch.upstream origin/feat/x\n'),
    { modified: 0, untracked: 0, upstream: 'origin/feat/x', ahead: null, behind: null });
});

test('sideFlags: each rule', () => {
  assert.deepEqual(sideFlags(null), []);
  assert.deepEqual(sideFlags(clean()), []);
  assert.deepEqual(sideFlags(clean({ modified: 1 })), ['DIRTY']);
  assert.deepEqual(sideFlags(clean({ untracked: 1 })), ['DIRTY']);
  assert.deepEqual(sideFlags(clean({ ahead: 1 })), ['UNPUSHED']);
  assert.deepEqual(sideFlags(clean({ upstream: null, ahead: null, behind: null })), ['UNPUSHED']);
  assert.deepEqual(sideFlags(clean({ ahead: null, behind: null })), ['UNPUSHED']); // upstream gone
  assert.deepEqual(sideFlags(clean({ behind: 4 })), ['BEHIND']);
  // Detached: no upstream by nature, so no UNPUSHED; dirtiness still reported.
  assert.deepEqual(sideFlags(clean({ branch: null, detached: true, upstream: null, ahead: null, behind: null })), ['DETACHED']);
  assert.deepEqual(sideFlags(clean({ branch: null, detached: true, upstream: null, ahead: null, behind: null, modified: 2 })), ['DETACHED', 'DIRTY']);
  // Missing: only MISSING, whatever else the entry says.
  assert.deepEqual(sideFlags(clean({ prunable: true, modified: 5, ahead: null })), ['MISSING']);
  assert.deepEqual(sideFlags(clean({ exists: false })), ['MISSING']);
});

test('rowFlags + sameBranch: normal pair is OK', () => {
  const row = pair('alpha', clean({ branch: 'feat/alpha' }), clean({ branch: 'feat/alpha' }));
  assert.equal(sameBranch(row), 'Y');
  assert.deepEqual(rowFlags(row), ['OK']);
});

test('rowFlags: root pair (empty suffix) with web dirty only', () => {
  const row = pair('', clean({ branch: 'develop', untracked: 5 }), clean({ branch: 'develop' }));
  assert.equal(sameBranch(row), 'Y');
  assert.deepEqual(rowFlags(row), ['DIRTY:web']);
});

test('rowFlags: branch names differ -> MISMATCH', () => {
  const row = pair('beta', clean({ branch: 'feat/beta-web' }), clean({ branch: 'feat/beta-api' }));
  assert.equal(sameBranch(row), 'N');
  assert.deepEqual(rowFlags(row), ['MISMATCH']);
});

test('rowFlags: one side only -> UNPAIRED with that side', () => {
  const webOnly = pair('solo', clean({ branch: 'feat/solo' }), null);
  const apiOnly = pair('apionly', null, clean({ branch: 'feat/apionly', ahead: 3 }));
  assert.equal(sameBranch(webOnly), '-');
  assert.deepEqual(rowFlags(webOnly), ['UNPAIRED:web']);
  assert.deepEqual(rowFlags(apiOnly), ['UNPAIRED:api', 'UNPUSHED:api']);
});

test('rowFlags: detached one side -> DETACHED, not MISMATCH', () => {
  const row = pair(
    'det',
    clean({ branch: null, detached: true, upstream: null, ahead: null, behind: null }),
    clean({ branch: 'feat/det' }),
  );
  assert.equal(sameBranch(row), '-');
  assert.deepEqual(rowFlags(row), ['DETACHED:web']);
});

test('rowFlags: prunable side -> MISSING', () => {
  const row = pair('gone', clean({ branch: 'feat/gone', prunable: true }), clean({ branch: 'feat/gone' }));
  assert.deepEqual(rowFlags(row), ['MISSING:web']);
});

test('rowFlags: same flag on both sides has no side tag; fixed order', () => {
  const row = pair(
    'x',
    clean({ branch: 'feat/a', modified: 1, upstream: null, ahead: null, behind: null }),
    clean({ branch: 'feat/b', untracked: 1, behind: 2 }),
  );
  assert.deepEqual(rowFlags(row), ['MISMATCH', 'DIRTY', 'UNPUSHED:web', 'BEHIND:api']);
});

// ---- 레포가 1개 · 3개인 행 ----

test('rowFlags: 레포 1개 -> 짝 플래그(MISMATCH · UNPAIRED)와 쪽 꼬리가 없다', () => {
  const only = (over) => ({ suffix: 'alpha', sides: { app: clean(over) } });
  assert.equal(sameBranch(only()), '-');
  assert.deepEqual(rowFlags(only()), ['OK']);
  assert.deepEqual(rowFlags(only({ modified: 1, behind: 2 })), ['DIRTY', 'BEHIND']);
});

test('rowFlags: 레포 3개 -> 브랜치가 있는 쪽 가운데 하나라도 이름이 다르면 MISMATCH', () => {
  const three = (web, api, app) => ({ suffix: 'x', sides: { web, api, app } });
  const on = (branch) => clean({ branch });
  assert.equal(sameBranch(three(on('feat/a'), on('feat/a'), on('feat/a'))), 'Y');
  assert.equal(sameBranch(three(on('feat/a'), null, on('feat/a'))), 'Y');
  assert.equal(sameBranch(three(null, null, on('feat/a'))), '-');
  const odd = three(on('feat/a'), on('feat/a'), on('feat/b'));
  assert.equal(sameBranch(odd), 'N');
  assert.deepEqual(rowFlags(odd), ['MISMATCH']);
});

test('rowFlags: 레포 3개 -> UNPAIRED 는 한 쪽에만 있을 때, 일부 쪽의 플래그는 쪽 이름을 + 로 잇는다', () => {
  const three = (web, api, app) => ({ suffix: 'x', sides: { web, api, app } });
  const dirty = clean({ modified: 1 });
  assert.deepEqual(rowFlags(three(null, null, clean())), ['UNPAIRED:app']);
  assert.deepEqual(rowFlags(three(clean(), null, clean())), ['OK']);
  assert.deepEqual(rowFlags(three(dirty, null, dirty)), ['DIRTY:web+app']);
  assert.deepEqual(rowFlags(three(dirty, dirty, dirty)), ['DIRTY']);
});

test('formatSide: upstream states', () => {
  assert.equal(formatSide(null), '-');
  assert.equal(formatSide(clean({ ahead: 1, behind: 2, modified: 3, untracked: 4 })), 'feat/x 3/4 +1/-2 2026-11-20');
  assert.equal(formatSide(clean({ upstream: null, ahead: null, behind: null })), 'feat/x 0/0 no-up 2026-11-20');
  assert.equal(formatSide(clean({ ahead: null, behind: null })), 'feat/x 0/0 gone 2026-11-20');
  assert.equal(formatSide(clean({ branch: null, detached: true, head: 'abcdef1234' })), '(detached abcdef1) 0/0 - 2026-11-20');
  assert.equal(formatSide(clean({ prunable: true })), 'feat/x MISSING');
});

// ---- progress file (PROGRESS_TEMPLATE.md shape) ----

// Progress doc with a meta table before and a blocked table after the task table:
// only the first table under `## 태스크` counts.
const progressDoc = (rows, { eol = '\n', header = '| ID | 태스크 | 의존 | 상태 | 결과 |' } = {}) => [
  '# 트랙 — 진행 파일',
  '',
  '## 메타',
  '',
  '| 항목 | 값 |',
  '| - | - |',
  '| 목표 | 상태 막힘 단어가 여기 있어도 세지 않는다 |',
  '',
  '## 태스크',
  '',
  '담당: 설명 문단.',
  '',
  header,
  '| - | - | - | - | - |',
  ...rows,
  '',
  '## 막힘',
  '',
  '| ID | 원인 | 상태 | 필요한 것 |',
  '| - | - | - | - |',
  '| T9 | 승인 대기 | 막힘 | 사용자 결정 |',
  '',
].join(eol);

const taskRow = (id, status) => `| ${id} | 일 | - | ${status} | 결과 |`;
const zero = { done: 0, doing: 0, blocked: 0, waiting: 0, decide: 0, total: 0 };

test('parseProgressTable: no task rows -> all zero', () => {
  assert.deepEqual(parseProgressTable(progressDoc([])), zero);
});

test('parseProgressTable: all done', () => {
  assert.deepEqual(parseProgressTable(progressDoc([taskRow('T1', '완료'), taskRow('T2', '완료'), taskRow('T3', '완료')])),
    { ...zero, done: 3, total: 3 });
});

test('parseProgressTable: blocked, with and without a trailing parenthesis', () => {
  assert.deepEqual(parseProgressTable(progressDoc([taskRow('T1', '완료'), taskRow('T2', '막힘'), taskRow('T3', '막힘(승인 필요)')])),
    { ...zero, done: 1, blocked: 2, total: 3 });
});

test('parseProgressTable: four statuses mixed, extra spaces in the status cell', () => {
  const rows = [taskRow('T1', '완료'), taskRow('T2', '  완료  '), taskRow('T3', '진행'), taskRow('T4', '막힘'), taskRow('T5', '대기'), taskRow('T6', '대기')];
  assert.deepEqual(parseProgressTable(progressDoc(rows)), { done: 2, doing: 1, blocked: 1, waiting: 2, decide: 0, total: 6 });
});

test('parseProgressTable: CRLF gives the same counts as LF', () => {
  const rows = [taskRow('T1', '완료'), taskRow('T2', '진행'), taskRow('T3', '막힘'), taskRow('T4', '대기')];
  assert.deepEqual(parseProgressTable(progressDoc(rows, { eol: '\r\n' })), { done: 1, doing: 1, blocked: 1, waiting: 1, decide: 0, total: 4 });
});

test('parseProgressTable: escaped pipe inside a cell is not a column break', () => {
  // Real file shape: a progress file had `'Y' \| 'N'` in a task cell.
  const rows = ["| T4 | 타입 `'Y' \\| 'N'` | - | 완료 | 결과 |", taskRow('T5', '진행')];
  assert.deepEqual(parseProgressTable(progressDoc(rows)), { ...zero, done: 1, doing: 1, total: 2 });
});

test('parseProgressTable: other formats -> null (unparsed)', () => {
  assert.equal(parseProgressTable('# 메모\n\n그냥 문단.\n'), null); // no `## 태스크`
  assert.equal(parseProgressTable('| ID | 상태 |\n| - | - |\n| T1 | 완료 |\n'), null); // status table, but no `## 태스크`
  assert.equal(parseProgressTable('## 태스크\n\n표 없음.\n\n## 결정 기록\n'), null); // section without table
  assert.equal(parseProgressTable(progressDoc([taskRow('T1', '완료')], { header: '| ID | 태스크 | 의존 | Status | 결과 |' })), null);
  assert.equal(parseProgressTable(progressDoc([taskRow('T1', '완료'), taskRow('T2', '보류')])), null); // unknown status
  assert.equal(parseProgressTable(progressDoc([taskRow('T1', '완료'), '| T2 | 일 | 완료 |'])), null); // cell count differs
});

test('formatProgress: counts, unparsed, non-ASCII file name', () => {
  assert.equal(formatProgress({ file: 'a.progress.md', counts: { done: 2, doing: 1, blocked: 1, waiting: 3, decide: 0, total: 7 } }),
    'progress: a.progress.md done 2/7, doing 1, blocked 1, waiting 3, decide 0');
  assert.equal(formatProgress({ file: 'p.progress.md', counts: { done: 1, doing: 0, blocked: 2, waiting: 0, decide: 2, total: 3 } }),
    'progress: p.progress.md done 1/3, doing 0, blocked 2, waiting 0, decide 2');
  assert.equal(formatProgress({ file: 'b.progress.md', counts: null }), 'progress: b.progress.md unparsed');
  assert.equal(formatProgress({ file: '트랙.progress.md', counts: null }), 'progress: ??.progress.md unparsed');
});

test('sideFlags + rowFlags: BLOCKED when any parsed file has blocked > 0', () => {
  const p = (blocked) => [{ file: 'x.progress.md', counts: { ...zero, blocked, total: blocked } }];
  assert.deepEqual(sideFlags(clean({ progress: p(1) })), ['BLOCKED']);
  assert.deepEqual(sideFlags(clean({ progress: p(0) })), []);
  assert.deepEqual(sideFlags(clean({ progress: [{ file: 'y.progress.md', counts: null }] })), []); // unparsed is not BLOCKED
  assert.deepEqual(sideFlags(clean({ progress: [{ file: 'y.progress.md', counts: null }, ...p(2)] })), ['BLOCKED']);
  const webOnly = pair('x', clean({ progress: p(1), modified: 1 }), clean());
  assert.deepEqual(rowFlags(webOnly), ['DIRTY:web', 'BLOCKED:web']);
  const both = pair('x', clean({ progress: p(1) }), clean({ progress: p(3) }));
  assert.deepEqual(rowFlags(both), ['BLOCKED']);
});

// ---- planning track: plan- suffix is single-repo, D<n> blocked rows are pending decisions ----

test('isSingleRepoTrack: only a suffix that starts with plan-', () => {
  assert.equal(isSingleRepoTrack('plan-mobile'), true);
  assert.equal(isSingleRepoTrack('plan-a-b'), true);
  assert.equal(isSingleRepoTrack(''), false); // root
  assert.equal(isSingleRepoTrack('plan'), false);
  assert.equal(isSingleRepoTrack('planner'), false);
  assert.equal(isSingleRepoTrack('self-service'), false);
  assert.equal(isSingleRepoTrack('x-plan-a'), false);
});

test('rowFlags: plan- row on one side has no UNPAIRED, other flags stay', () => {
  assert.deepEqual(rowFlags(pair('plan-mobile', clean({ branch: 'docs/plan-mobile' }), null)), ['OK']);
  assert.deepEqual(rowFlags(pair('plan-mobile', null, clean({ branch: 'docs/plan-mobile', ahead: 1 }))), ['UNPUSHED:api']);
  assert.deepEqual(rowFlags(pair('plan-x', clean({ untracked: 2 }), null)), ['DIRTY:web']);
});

test('rowFlags: root and other suffixes still get UNPAIRED', () => {
  assert.deepEqual(rowFlags(pair('', clean({ branch: 'develop' }), null)), ['UNPAIRED:web']);
  assert.deepEqual(rowFlags(pair('plan', null, clean())), ['UNPAIRED:api']);
  assert.deepEqual(rowFlags(pair('planner', clean(), null)), ['UNPAIRED:web']);
});

// ---- test session: test- suffix is single-repo too (detached worktree, uncommitted progress file) ----

test('isSingleRepoTrack: a suffix that starts with test- is single-repo', () => {
  assert.equal(isSingleRepoTrack('test-login'), true);
  assert.equal(isSingleRepoTrack('test-a-b'), true);
  assert.equal(isSingleRepoTrack('test'), false);
  assert.equal(isSingleRepoTrack('testsession'), false);
  assert.equal(isSingleRepoTrack('x-test-a'), false);
  assert.equal(isSingleRepoTrack('dev-x'), false);
});

test('rowFlags: test- row on one side has no UNPAIRED, DETACHED and DIRTY stay', () => {
  const detached = { branch: null, detached: true, upstream: null, ahead: 0, behind: 0 };
  assert.deepEqual(rowFlags(pair('test-login', clean({ ...detached, untracked: 1 }), null)), ['DETACHED:web', 'DIRTY:web']);
  assert.deepEqual(rowFlags(pair('test-login', null, clean({ ...detached }))), ['DETACHED:api']);
});

test('rowFlags: suffixes other than plan- and test- still get UNPAIRED', () => {
  assert.deepEqual(rowFlags(pair('testsession', null, clean({ branch: 'chore/x' }))), ['UNPAIRED:api']);
  assert.deepEqual(rowFlags(pair('x-test-a', clean(), null)), ['UNPAIRED:web']);
  assert.deepEqual(rowFlags(pair('dev-x', clean(), null)), ['UNPAIRED:web']);
});

// ---- 스크립트 직접 실행: 임시 폴더의 버리는 레포(`git init` + worktree)만 쓴다. 원격도 네트워크도 없다 ----

const SCRIPT = fileURLToPath(new URL('./pair-status.mjs', import.meta.url));
const gitIn = (cwd, ...args) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args],
  { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });

/** sides = { <쪽>: <레포 폴더 이름> }. root 아래에 레포를 만들고 작업공간 shop 의 설정 파일을 쓴다 -> 실행 env. keys 는 더할 설정 키다. */
function makeWorkspace(root, sides, keys = {}) {
  for (const name of Object.values(sides)) {
    const repo = path.join(root, name);
    mkdirSync(repo);
    gitIn(repo, 'init', '-q', '-b', 'develop');
    gitIn(repo, 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'init');
  }
  const file = path.join(root, 'config.json');
  const repos = Object.entries(sides).map(([side, name]) => ({ name, side }));
  writeFileSync(file, JSON.stringify({ workspaces: { shop: { root, repos, ...keys } } }));
  return { ...process.env, SESSION_KIT_CONFIG: file };
}

const runCli = (env, cwd, args = [], script = SCRIPT) => spawnSync(process.execPath, [script, ...args], { cwd, env, encoding: 'utf8', windowsHide: true });

/** 출력의 줄들. `pair status` 줄에서 나눈다: { top: 「내 차례」, rest: 그 아래 }. */
function split(out) {
  const lines = out.trimEnd().split(/\r?\n/);
  const at = lines.findIndex((l) => l.startsWith('pair status |'));
  return { top: lines.slice(0, at), rest: lines.slice(at + 1) };
}

/** `pair status` 줄 아래의 줄들에서 날짜를 지운다. 나머지는 그대로 비교한다. */
const body = (out) => split(out).rest.map((l) => l.replace(/ \d{4}-\d{2}-\d{2}$/, ' DATE'));

// 명령이 끝난 뒤에도 git 자식이 잠깐 폴더를 잡는다. rmSync 는 이때의 EPERM 을 다시 시도하지 않는다.
const CLEAN = { recursive: true, force: true, maxRetries: 20, retryDelay: 50 };

async function inTempDir(fn) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'pair-status-'));
  try {
    fn(root);
  } finally {
    await rm(root, CLEAN);
  }
}

test('실행: 레포 0개 -> 「레포 없음」 한 줄, 종료코드 0', () => inTempDir((root) => {
  const r = runCli(makeWorkspace(root, {}), root);
  assert.equal(r.stdout, '내 차례 없음\n레포 없음 (작업공간 shop)\n');
  assert.equal(r.status, 0);
}));

test('실행: 레포 1개 -> 쪽이 하나인 행, 짝 플래그 없음', () => inTempDir((root) => {
  const env = makeWorkspace(root, { app: 'shop-app' });
  gitIn(path.join(root, 'shop-app'), 'worktree', 'add', '-q', '-b', 'feat/cart', path.join(root, 'shop-app-cart'));
  const r = runCli(env, path.join(root, 'shop-app-cart'));
  assert.deepEqual(body(r.stdout), [
    'rows 2: ok 0, flagged 2 | worktrees app 2',
    'fetched: app -', // 원격이 없다
    '(root) same=- UNPUSHED', // 원격이 없는 레포라 upstream 이 없다
    '  app: develop 0/0 no-up DATE',
    'cart same=- UNPUSHED',
    '  track: 코드',
    '  app: feat/cart 0/0 no-up DATE',
    '    state: 시작 전',
  ]);
  assert.equal(r.status, 0);
}));

test('실행: 레포 3개 -> 끝 이름으로 묶고 없는 쪽은 -, 쪽 순서는 설정 순서', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web', api: 'shop-api', app: 'shop-app' });
  for (const name of ['shop-web', 'shop-app']) {
    gitIn(path.join(root, name), 'worktree', 'add', '-q', '-b', 'feat/cart', path.join(root, `${name}-cart`));
  }
  gitIn(path.join(root, 'shop-api'), 'worktree', 'add', '-q', '-b', 'fix/tax', path.join(root, 'shop-api-tax'));
  const r = runCli(env, root);
  assert.deepEqual(body(r.stdout), [
    'rows 3: ok 0, flagged 3 | worktrees web 2, api 2, app 2',
    'fetched: web -, api -, app -',
    '(root) same=Y UNPUSHED',
    '  web: develop 0/0 no-up DATE',
    '  api: develop 0/0 no-up DATE',
    '  app: develop 0/0 no-up DATE',
    'cart same=Y UNPUSHED:web+app',
    '  track: 코드',
    '  web: feat/cart 0/0 no-up DATE',
    '    state: 시작 전',
    '  api: -',
    '  app: feat/cart 0/0 no-up DATE',
    '    state: 시작 전',
    'tax same=- UNPAIRED:api,UNPUSHED:api',
    '  track: 코드',
    '  web: -',
    '  api: fix/tax 0/0 no-up DATE',
    '    state: 시작 전',
    '  app: -',
  ]);
  assert.equal(r.status, 0);
}));

/** 「메타」 표가 있는 진행 파일을 쓴다. rows 는 메타 행 { <이름>: <값> }, tasks 는 태스크 상태들, goals 는 요구 표의 줄들이다. */
function writeTrack(dir, file, rows, tasks = ['진행'], goals = []) {
  mkdirSync(dir, { recursive: true });
  const meta = Object.entries(rows).map(([name, value]) => `| ${name} | ${value} |`);
  writeFileSync(path.join(dir, file), [
    '# 트랙 — 진행 파일', '', '## 메타', '', '| 항목 | 값 |', '| - | - |', ...meta, '',
    '## 완료 기준', '', ...(goals.length > 0 ? ['| R | 요구 | 확인 방법 | 결과 |', '| - | - | - | - |', ...goals] : []), '',
    '## 태스크', '', '| ID | 태스크 | 상태 |', '| - | - | - |', ...tasks.map((s, i) => `| T${i + 1} | 일 | ${s} |`), '',
  ].join('\n'));
}

const STREAMS = [{ id: 'pay', title: '결제' }, { id: 'orders', title: '주문' }];

test('실행: 가닥 순서로 묶는다 — 원본 폴더가 먼저, 「가닥 없음」이 맨 뒤, 묶음 안에서 워크트리 없는 트랙이 뒤', () => inTempDir((root) => {
  const env = makeWorkspace(root, { app: 'shop-app' }, { streams: STREAMS, deployBranches: ['stage'] });
  const repo = path.join(root, 'shop-app');
  for (const name of ['cart', 'refund', 'zip']) gitIn(repo, 'worktree', 'add', '-q', '-b', `feat/${name}`, path.join(root, `shop-app-${name}`));
  const plans = (name) => path.join(root, `shop-app-${name}`, 'docs', 'plans');
  writeTrack(plans('cart'), 'cart.progress.md', { 브랜치: '`feat/cart` (기준 `origin/develop`)', 종류: '코드', 가닥: 'orders' });
  writeTrack(plans('cart'), 'old.progress.md', { 브랜치: '`feat/old`', 종류: '기획', 가닥: 'pay' }); // 이미 병합한 다른 트랙의 파일
  writeTrack(plans('refund'), 'refund.progress.md', { 브랜치: 'feat/refund', 가닥: '`pay`' });
  const tracks = path.join(root, 'shop', 'tracks');
  writeTrack(tracks, 'price.progress.md', { 종류: '협의', 가닥: 'orders', 상대: '결제팀', 기한: '2026-01-05' }, ['완료', '대기']);
  writeTrack(tracks, 'report.progress.md', { 종류: '단발', 가닥: 'nowhere', 산출물: 'docs/report.html' }, ['완료']);
  const r = runCli(env, root);
  assert.deepEqual(body(r.stdout).slice(1), [
    'fetched: app -',
    '(root) same=- UNPUSHED',
    '  app: develop 0/0 no-up DATE',
    '== 결제',
    'refund same=- DIRTY,UNPUSHED',
    '  track: 코드 · 결제',
    '  app: feat/refund 0/1 no-up DATE',
    '    state: 진행 | stage ?',
    '    progress: refund.progress.md done 0/1, doing 1, blocked 0, waiting 0, decide 0',
    '== 주문',
    'cart same=- DIRTY,UNPUSHED',
    '  track: 코드 · 주문',
    '  app: feat/cart 0/1 no-up DATE',
    '    state: 진행 | stage ?',
    '    progress: cart.progress.md done 0/1, doing 1, blocked 0, waiting 0, decide 0',
    '    progress: old.progress.md done 0/1, doing 1, blocked 0, waiting 0, decide 0',
    'price (워크트리 없음)',
    '  track: 협의 · 주문 | 상대 결제팀 | 기한 DATE',
    '    progress: price.progress.md done 1/2, doing 0, blocked 0, waiting 1, decide 0',
    '== 가닥 없음',
    'zip same=- UNPUSHED',
    '  track: 코드 · 가닥 없음',
    '  app: feat/zip 0/0 no-up DATE',
    '    state: 시작 전',
    'report (워크트리 없음)',
    '  track: 단발 · 가닥 없음 | 산출물 docs/report.html',
    '    progress: report.progress.md done 1/1, doing 0, blocked 0, waiting 0, decide 0',
  ]);
  assert.match(r.stdout, /\| 기한 2026-01-05\n/);
  assert.equal(r.status, 0);
}));

test('실행: 레포 0개 + 워크트리 없는 트랙 -> 「레포 없음」 다음에 트랙. 가닥 설정이 없으면 == 줄도 가닥도 없다', () => inTempDir((root) => {
  const env = makeWorkspace(root, {});
  writeTrack(path.join(root, 'shop', 'tracks'), 'price.progress.md', { 종류: '협의', 가닥: 'orders', 상대: '결제팀' });
  const r = runCli(env, root);
  assert.equal(r.stdout, [
    '내 차례 없음',
    '레포 없음 (작업공간 shop)',
    'price (워크트리 없음)',
    '  track: 협의 | 상대 결제팀',
    '    progress: price.progress.md done 0/1, doing 1, blocked 0, waiting 0, decide 0',
    '',
  ].join('\n'));
  assert.equal(r.status, 0);
}));

test('실행: 레포 하나가 실패해도 나머지를 보이고, ERROR 줄과 종료코드 1 로 끝난다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web', api: 'shop-api' });
  gitIn(path.join(root, 'shop-web'), 'worktree', 'add', '-q', '-b', 'feat/cart', path.join(root, 'shop-web-cart'));
  rmSync(path.join(root, 'shop-api'), { recursive: true, force: true });
  const r = runCli(env, root);
  const lines = body(r.stdout);
  assert.deepEqual(lines.slice(0, -1), [
    'rows 2: ok 0, flagged 2 | worktrees web 2',
    'fetched: web -, api ?',
    '(root) same=- UNPUSHED', // api 를 읽지 못했으니 짝이 없다고(UNPAIRED) 하지 않는다
    '  web: develop 0/0 no-up DATE',
    'cart same=- UNPUSHED',
    '  track: 코드',
    '  web: feat/cart 0/0 no-up DATE',
    '    state: 시작 전',
  ]);
  assert.match(lines.at(-1), /^ERROR: api: git -C .*shop-api /);
  assert.deepEqual(split(r.stdout).top, ['내 차례 없음 (못 읽은 것 있음)']);
  assert.equal(r.status, 1);
}));

const QUESTION_LINES = ['- Q1 · 2026-01-02 14:03 — 쿠폰을 여러 장 쓸 수 있나?', '- D1 · 2026-01-02 14:05 · Q1 의 답 — 한 장만 쓴다'];

/** 임시 작업공간의 결정 기록을 쓴다. */
function writeDecisions(root, name, lines) {
  mkdirSync(path.join(root, 'shop', 'tracks'), { recursive: true });
  writeFileSync(path.join(root, 'shop', 'tracks', `${name}.decisions.md`), ['# 결정 기록', '', ...lines, ''].join('\n'));
}

test('실행: 맨 위에 내 차례 — 질문 · 눈 확인 · 병합 승인 · 지난 기한 · 마무리 필요 · 커밋 · 푸시를 모으고, 다른 트랙의 진행 파일은 넣지 않는다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  const web = path.join(root, 'shop-web');
  const remote = path.join(root, 'remote.git');
  gitIn(root, 'init', '-q', '--bare', '-b', 'develop', remote);
  gitIn(web, 'remote', 'add', 'origin', remote);
  gitIn(web, 'push', '-q', '--no-verify', 'origin', 'develop');
  const day = '2026-01-04T12:00:00';
  for (const [name, tasks, goals] of [
    ['cart', ['진행']],
    ['checkout', ['완료'], ['| R1 | 할인 금액이 보인다 | 사용자 | |']],
    ['refund', ['완료'], ['| R1 | 환불이 된다 | 사용자 | 확인함 |']],
  ]) {
    const dir = path.join(root, `shop-web-${name}`);
    gitIn(web, 'worktree', 'add', '-q', '-b', `feat/${name}`, dir);
    const plans = path.join(dir, 'docs', 'plans');
    writeTrack(plans, `${name}.progress.md`, { 브랜치: `feat/${name}` }, tasks, goals);
    writeTrack(plans, 'old.progress.md', { 브랜치: 'feat/old' }, ['막힘']); // 이미 병합한 다른 트랙의 파일
    writeFileSync(path.join(plans, 'older.progress.md'), '## 메타\n\n| 브랜치 | feat/older |\n\n## 완료 기준\n\n| R | 요구 |\n');
    gitIn(dir, 'add', '-A');
    execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--no-verify', '-m', 'a'],
      { windowsHide: true, env: { ...process.env, GIT_COMMITTER_DATE: day, GIT_AUTHOR_DATE: day } });
    gitIn(dir, 'push', '-q', '--no-verify', 'origin', `feat/${name}`);
  }
  const search = path.join(root, 'shop-web-plan-search');
  gitIn(web, 'worktree', 'add', '-q', '-b', 'docs/plan-search', search);
  writeTrack(path.join(search, 'docs', 'plans'), 'search.progress.md', { 브랜치: 'docs/plan-search' }, ['완료']); // 커밋하지 않았다
  const tracks = path.join(root, 'shop', 'tracks');
  writeTrack(tracks, 'price.progress.md', { 종류: '협의', 상대: '결제팀', 기한: '2026-01-05' });
  writeFileSync(path.join(tracks, 'memo.progress.md'), '## 메타\n\n| 종류 | 단발 |\n\n## 태스크\n\n| 태스크 | 상태 |\n| - | - |\n| T1 | 완료 |\n\n## 완료 기준\n\n- [x] 린트\n- [ ] 화면\n- [ ] 문구\n');
  writeDecisions(root, 'cart', [...QUESTION_LINES, '- Q2 · 2026-01-03 09:00 · 상대 결제팀 — 주문 번호를 넣어 주나?', '- Q3 · 2026-01-03 09:01 — 쿠폰 칸을 어디에 두나?']);
  writeDecisions(root, 'gone', ['- Q1 · 2026-01-01 09:00 — 남은 질문인가?']);
  const r = runCli(env, root);
  assert.deepEqual(split(r.stdout).top.map((l) => l.replace(/\d+일 /, 'N일 ')), [
    '내 차례 7건',
    '  gone (트랙 없음) · 질문 Q1 · N일 전: 남은 질문인가?',
    '  cart · 질문 Q3 · N일 전: 쿠폰 칸을 어디에 두나?',
    '  checkout · 눈 확인 R1 · N일 전: 할인 금액이 보인다',
    '  refund · 병합 승인 · N일 전',
    '  price · 기한 지난 협의 · N일 지남: 상대 결제팀',
    '  plan-search · 커밋 · 푸시: web',
    '  memo · 마무리 필요: 빈 항목 2개',
    '상대 답 대기 1건',
    '  cart · Q2 → 결제팀 · N일 전: 주문 번호를 넣어 주나?',
  ]);
  assert.equal(r.status, 0);
}));

test('실행: 결정 기록 하나를 읽지 못해도 나머지를 보이고, 못 읽음과 ERROR 줄을 적고 종료코드 1', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  gitIn(path.join(root, 'shop-web'), 'worktree', 'add', '-q', '-b', 'feat/cart', path.join(root, 'shop-web-cart'));
  writeTrack(path.join(root, 'shop-web-cart', 'docs', 'plans'), 'cart.progress.md', { 브랜치: 'feat/cart' }, ['보류']);
  writeTrack(path.join(root, 'shop', 'tracks'), 'memo.progress.md', { 종류: '단발' });
  writeDecisions(root, 'memo', [...QUESTION_LINES, '- 손으로 적은 줄']);
  const r = runCli(env, root);
  assert.deepEqual(split(r.stdout).top, [
    '내 차례 없음 (못 읽은 것 있음)',
    '못 읽음: memo (결정 기록 5번째 줄), cart (진행 파일 cart.progress.md 의 태스크 표)',
  ]);
  const lines = body(r.stdout);
  assert.ok(lines.includes('cart same=- DIRTY,UNPUSHED'));
  assert.equal(lines.at(-1), 'ERROR: 결정 기록 memo: 5번째 줄: 결정 기록의 꼴이 아니다');
  assert.equal(r.status, 1);
}));

test('turnState: 폴더가 지워진 워크트리는 미커밋 변경을 몰라 ? 다', () => {
  const facts = { inBase: false, sha: 'a', deploys: {} };
  const side = { branch: 'feat/cart', head: 'a', modified: 0, untracked: 0, facts };
  assert.equal(turnState(side), '푸시됨');
  assert.equal(turnState({ ...side, prunable: true }), '?');
  assert.equal(turnState({ ...side, exists: false }), '?');
});

test('실행: 레포 3개 중 하나를 읽지 못하면, 남은 둘 중 한 쪽에만 있는 트랙에 UNPAIRED 를 붙이지 않는다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web', api: 'shop-api', app: 'shop-app' });
  for (const name of ['shop-web', 'shop-app']) gitIn(path.join(root, name), 'worktree', 'add', '-q', '-b', 'feat/cart', path.join(root, `${name}-cart`));
  const flags = () => body(runCli(env, root).stdout).find((l) => l.startsWith('cart '));
  assert.equal(flags(), 'cart same=Y UNPUSHED:web+app');
  rmSync(path.join(root, 'shop-app'), { recursive: true, force: true });
  assert.equal(flags(), 'cart same=- UNPUSHED:web');
}));

test('실행: 레포의 상태만 읽지 못하면 행은 보이고 상태는 ?, ERROR 줄과 종료코드 1', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  const web = path.join(root, 'shop-web');
  gitIn(web, 'remote', 'add', 'origin', path.join(root, 'none.git'));
  gitIn(web, 'worktree', 'add', '-q', '-b', 'feat/cart', path.join(root, 'shop-web-cart'));
  const origin = path.join(web, '.git', 'refs', 'remotes', 'origin');
  mkdirSync(origin, { recursive: true });
  writeFileSync(path.join(origin, 'develop'), `${'1'.repeat(40)}\n`); // 없는 커밋을 가리킨다
  const r = runCli(env, root);
  const lines = body(r.stdout);
  assert.deepEqual(lines.slice(4, -1), ['cart same=- UNPUSHED', '  track: 코드', '  web: feat/cart 0/0 no-up DATE', '    state: ?']);
  assert.match(lines.at(-1), /^ERROR: web: git -C .*shop-web /);
  assert.equal(r.status, 1);
}));

test('실행: 진행 파일 하나를 읽지 못해도 다른 트랙을 보이고, 그 트랙은 못 읽음 · ERROR 줄 · 종료코드 1', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  mkdirSync(path.join(root, 'shop', 'tracks', 'price.progress.md'), { recursive: true }); // 파일이 아니라 폴더다
  writeTrack(path.join(root, 'shop', 'tracks'), 'memo.progress.md', { 종류: '단발' });
  for (const name of ['cart', 'tax']) gitIn(path.join(root, 'shop-web'), 'worktree', 'add', '-q', '-b', `feat/${name}`, path.join(root, `shop-web-${name}`));
  mkdirSync(path.join(root, 'shop-web-cart', 'docs', 'plans', 'cart.progress.md'), { recursive: true });
  const r = runCli(env, root);
  const lines = body(r.stdout);
  assert.equal(lines[2], '(root) same=- UNPUSHED');
  for (const line of ['tax same=- UNPUSHED', '    progress: cart.progress.md unparsed', 'memo (워크트리 없음)', 'price (워크트리 없음)']) assert.ok(lines.includes(line), line);
  assert.match(lines.at(-2), /^ERROR: 진행 파일 .*shop-web-cart.docs.plans.cart\.progress\.md: EISDIR/);
  assert.match(lines.at(-1), /^ERROR: 진행 파일 .*tracks.price\.progress\.md: EISDIR/);
  assert.deepEqual(split(r.stdout).top, ['내 차례 없음 (못 읽은 것 있음)', '못 읽음: cart (진행 파일 cart.progress.md), price (진행 파일 price.progress.md)']);
  assert.equal(r.status, 1);
}));

test('실행: 구분 줄만 있는 표는 그 파일만 못 읽은 것이다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  const meta = '## 메타\n\n| 브랜치 | feat/cart |\n| - | - |\n\n';
  const both = '## 태스크\n\n| - | - |\n\n## 완료 기준\n\n| - | - |\n';
  for (const name of ['cart', 'tax']) gitIn(path.join(root, 'shop-web'), 'worktree', 'add', '-q', '-b', `feat/${name}`, path.join(root, `shop-web-${name}`));
  mkdirSync(path.join(root, 'shop-web-cart', 'docs', 'plans'), { recursive: true });
  writeFileSync(path.join(root, 'shop-web-cart', 'docs', 'plans', 'cart.progress.md'), meta + both);
  const r = runCli(env, root);
  assert.ok(body(r.stdout).includes('    progress: cart.progress.md unparsed'));
  assert.ok(body(r.stdout).includes('tax same=- UNPUSHED'));
  assert.deepEqual(split(r.stdout).top, ['내 차례 없음 (못 읽은 것 있음)', '못 읽음: cart (진행 파일 cart.progress.md 의 태스크 표), cart (진행 파일 cart.progress.md 의 요구 표)']);
  assert.equal(r.status, 0);
}));

test('실행: 끝난 트랙의 워크트리가 detached 이거나 폴더가 없으면 그렇게 적는다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  const web = path.join(root, 'shop-web');
  for (const name of ['cart', 'tax']) {
    const dir = path.join(root, `shop-web-${name}`);
    gitIn(web, 'worktree', 'add', '-q', '-b', `feat/${name}`, dir);
    writeTrack(path.join(dir, 'docs', 'plans'), `${name}.progress.md`, { 브랜치: `feat/${name}` }, ['완료']);
    gitIn(dir, 'add', '-A');
    gitIn(dir, 'commit', '-q', '--no-verify', '-m', 'a');
  }
  gitIn(path.join(root, 'shop-web-cart'), 'checkout', '-q', '--detach');
  rmSync(path.join(root, 'shop-web-tax'), { recursive: true, force: true });
  assert.deepEqual(split(runCli(env, root).stdout).top, ['내 차례 없음 (못 읽은 것 있음)', '못 읽음: cart (web 의 브랜치 없음), tax (web 의 폴더 없음)']);
}));

test('실행: 오늘은 이 PC 의 현지 날짜다', () => inTempDir((root) => {
  const env = makeWorkspace(root, {});
  writeDecisions(root, 'gone', ['- Q1 · 2026-01-02 09:00 — 남은 질문인가?']);
  // 어느 시각에 돌려도 둘 가운데 하나는 UTC 와 날짜가 다르다
  for (const [TZ, hours] of [['Etc/GMT-14', 14], ['Etc/GMT+12', -12]]) {
    const days = () => Math.floor((Date.now() + hours * 3600000) / 86400000) - Date.parse('2026-01-02') / 86400000;
    const from = days();
    const shown = Number(/질문 Q1 · (\d+)일 전/.exec(runCli({ ...env, TZ }, root).stdout)[1]);
    assert.ok([from, days()].includes(shown), `${TZ}: ${shown}, ${from}`);
  }
}));

test('실행: 읽지 못한 레포가 있으면, 결정 기록만 남은 이름에 (트랙 없음) 을 붙이지 않는다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  const tracks = path.join(root, 'shop', 'tracks');
  writeDecisions(root, 'gone', QUESTION_LINES.slice(0, 1));
  const asked = () => split(runCli(env, root).stdout).top[1];
  assert.match(asked(), /^ {2}gone \(트랙 없음\) · 질문 Q1 · /);
  mkdirSync(path.join(tracks, 'price.progress.md')); // 읽지 못하는 진행 파일. 이름은 알므로 gone 이 없는 것은 확실하다
  assert.match(asked(), /^ {2}gone \(트랙 없음\) · 질문 Q1 · /);
  rmSync(path.join(root, 'shop-web'), { recursive: true, force: true });
  assert.match(asked(), /^ {2}gone · 질문 Q1 · /);
}));

test('실행: 기록 폴더를 읽지 못하면 ERROR: tracks 를 한 줄만 적는다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  mkdirSync(path.join(root, 'shop'));
  writeFileSync(path.join(root, 'shop', 'tracks'), ''); // 폴더가 아니라 파일이다
  const r = runCli(env, root);
  assert.equal(r.stdout.split('\n').filter((l) => l.startsWith('ERROR: ')).length, 1);
  assert.match(body(r.stdout).at(-1), /^ERROR: tracks: /);
  assert.deepEqual(split(r.stdout).top, ['내 차례 없음 (못 읽은 것 있음)']);
  assert.equal(r.status, 1);
}));

test('실행: 새 파일을 숨기는 git 설정이 있어도 병합 뒤의 새 파일은 미커밋 변경이다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  const web = path.join(root, 'shop-web');
  const wt = path.join(root, 'shop-web-cart');
  gitIn(web, 'worktree', 'add', '-q', '-b', 'feat/cart', wt);
  gitIn(wt, 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'a');
  gitIn(web, 'merge', '-q', '--ff-only', 'feat/cart');
  gitIn(web, 'config', 'status.showUntrackedFiles', 'no');
  writeFileSync(path.join(wt, 'new.txt'), 'x');
  assert.deepEqual(body(runCli(env, root).stdout).slice(4), [
    'cart same=- DIRTY,UNPUSHED', '  track: 코드', '  web: feat/cart 0/1 no-up DATE', '    state: 병합됨 · 미커밋 있음',
  ]);
}));

test('실행: 병합하고 워크트리를 지운 브랜치는 「남은 브랜치」, 기본 브랜치를 찾지 못한 레포는 모두 ?', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web', api: 'shop-api' }, { deployBranches: ['stage'] });
  const web = path.join(root, 'shop-web');
  for (const name of ['feat/a', 'feat/b', 'stage']) {
    gitIn(web, 'checkout', '-q', '-b', name, 'develop');
    gitIn(web, 'commit', '-q', '--allow-empty', '--no-verify', '-m', name);
    gitIn(web, 'checkout', '-q', 'develop');
    gitIn(web, 'merge', '-q', '--no-ff', '--no-verify', '-m', 'merge', name);
  }
  gitIn(web, 'branch', 'feat/empty'); // 커밋이 없던 브랜치는 병합된 것이 아니다
  gitIn(web, 'worktree', 'add', '-q', path.join(root, 'shop-web-b'), 'feat/b');
  const api = path.join(root, 'shop-api');
  gitIn(api, 'branch', '-m', 'develop', 'main');
  gitIn(api, 'worktree', 'add', '-q', '-b', 'feat/b', path.join(root, 'shop-api-b'));
  const r = runCli(env, root);
  assert.deepEqual(body(r.stdout).slice(5), [
    'b same=Y UNPUSHED',
    '  track: 코드',
    '  web: feat/b 0/0 no-up DATE',
    '    state: 병합됨 · 정리 필요 | stage 포함',
    '  api: feat/b 0/0 no-up DATE',
    '    state: ? | stage ?',
    '남은 브랜치 web: feat/a',
  ]);
  assert.equal(r.status, 0);
}));

test('실행: 폴더가 지워진 워크트리는 MISSING 이고, 미커밋 변경을 모르므로 state 줄이 없다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  const wt = path.join(root, 'shop-web-cart');
  gitIn(path.join(root, 'shop-web'), 'worktree', 'add', '-q', '-b', 'feat/cart', wt);
  rmSync(wt, { recursive: true, force: true });
  const r = runCli(env, root);
  const lines = body(r.stdout);
  const at = lines.indexOf('cart same=- MISSING');
  assert.equal(lines[at + 1], '  track: 코드');
  assert.match(lines[at + 2], /^ {2}web: feat\/cart MISSING/);
  assert.equal(lines.length, at + 3);
  assert.equal(r.status, 0);
}));

test('실행: 작업공간 밖이면 이름 목록과 종료코드 1, --workspace 를 주면 돈다', () => inTempDir((root) => {
  const inside = path.join(root, 'ws');
  mkdirSync(inside);
  const env = makeWorkspace(inside, {});
  const outside = runCli(env, root);
  assert.match(outside.stdout, /^ERROR: no workspace root holds .*Workspaces: shop\n$/);
  assert.equal(outside.status, 1);
  const named = runCli(env, root, ['--workspace', 'shop']);
  assert.equal(named.stdout, '내 차례 없음\n레포 없음 (작업공간 shop)\n');
  assert.equal(named.status, 0);
}));

test('실행: 모르는 인자 -> 사용법 오류, 종료코드 1', () => inTempDir((root) => {
  const r = runCli(makeWorkspace(root, {}), root, ['--worksapce', 'shop']);
  assert.match(r.stdout, /^ERROR: usage: pair-status\.mjs /);
  assert.equal(r.status, 1);
}));

test('실행: 정션 경로로 불러도 돈다', (t) => inTempDir((root) => {
  const link = path.join(root, 'link');
  try {
    symlinkSync(path.dirname(SCRIPT), link, 'junction');
  } catch (e) {
    t.skip(`junction not available: ${e.code}`);
    return;
  }
  try {
    const r = runCli(makeWorkspace(root, {}), root, [], path.join(link, 'pair-status.mjs'));
    assert.equal(r.stdout, '내 차례 없음\n레포 없음 (작업공간 shop)\n');
    assert.equal(r.status, 0);
  } finally {
    unlinkSync(link); // 링크만 지운다. 원본 폴더는 그대로다
  }
}));

// readProgress is not exported, so this runs the script itself against a throwaway local repo pair.
test('report: test session progress file <topic>.test.progress.md is listed as a progress line', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'pair-status-'));
  try {
    const env = makeWorkspace(root, { web: 'shop-web', api: 'shop-api' });
    // Test session worktree: detached, progress file never committed.
    const testWt = path.join(root, 'shop-api-test-login');
    gitIn(path.join(root, 'shop-api'), 'worktree', 'add', '-q', '--detach', testWt);
    const plans = path.join(testWt, 'docs', 'plans');
    mkdirSync(plans, { recursive: true });
    writeFileSync(path.join(plans, 'login.test.progress.md'), progressDoc([taskRow('T1', '완료'), taskRow('T2', '진행')]));
    writeFileSync(path.join(plans, 'login.md'), '# 계획 문서는 진행 파일이 아니다\n');

    const out = execFileSync(process.execPath, [SCRIPT], { cwd: testWt, env, encoding: 'utf8', windowsHide: true });
    const lines = out.split(/\r?\n/);
    const progressLines = lines.filter((l) => /^\s+progress: /.test(l));
    // 기대값 출처: 의도(시험 세션 진행 파일도 `.progress.md` 로 끝나므로 진행 파일로 읽힌다) — T1 완료 + T2 진행 = done 1/2, doing 1.
    assert.deepEqual(progressLines, ['    progress: login.test.progress.md done 1/2, doing 1, blocked 0, waiting 0, decide 0']);
    // The line sits under the api side of the test-login row: detached, 0 modified, 1 untracked (docs/), no upstream.
    const at = lines.indexOf(progressLines[0]);
    assert.equal(lines[at - 1], '    state: -');
    assert.match(lines[at - 2], /^ {2}api: \(detached [0-9a-f]{7}\) 0\/1 - \d{4}-\d{2}-\d{2}$/);
    assert.equal(lines[at - 5], 'test-login same=- DETACHED:api,DIRTY:api');
    assert.equal(lines[at - 4], '  track: 시험');
    assert.equal(lines[at - 3], '  web: -');
  } finally {
    await rm(root, CLEAN);
  }
});

test('isPendingDecision: blocked status and task cell D<number>', () => {
  assert.equal(isPendingDecision('D1 시간 단위', 'blocked'), true);
  assert.equal(isPendingDecision('D12', 'blocked'), true);
  assert.equal(isPendingDecision('D1 시간 단위', 'done'), false);
  assert.equal(isPendingDecision('D1 시간 단위', 'waiting'), false);
  assert.equal(isPendingDecision('DDL 적용', 'blocked'), false);
  assert.equal(isPendingDecision('T1 D1 확인', 'blocked'), false);
  assert.equal(isPendingDecision('d1 소문자', 'blocked'), false);
});

const taskRowT = (id, task, status) => `| ${id} | ${task} | - | ${status} | 결과 |`;

test('parseProgressTable: decide 0 when no D row is blocked', () => {
  const rows = [taskRowT('T1', 'D1 시간 단위', '완료'), taskRowT('T2', 'D2 칸 수', '대기'), taskRowT('T3', '화면 설계', '진행')];
  assert.deepEqual(parseProgressTable(progressDoc(rows)), { ...zero, done: 1, waiting: 1, doing: 1, total: 3 });
});

test('parseProgressTable: decide 1', () => {
  const rows = [taskRowT('T1', '요구사항 정리', '완료'), taskRowT('T2', 'D1 시간 단위', '막힘')];
  assert.deepEqual(parseProgressTable(progressDoc(rows)), { ...zero, done: 1, blocked: 1, decide: 1, total: 2 });
});

test('parseProgressTable: decide counts several D rows, with trailing parenthesis', () => {
  const rows = [taskRowT('T1', 'D1 시간 단위', '막힘'), taskRowT('T2', 'D2 칸 수', '막힘(사용자 답 대기)'), taskRowT('T3', 'D10 문구', '막힘')];
  assert.deepEqual(parseProgressTable(progressDoc(rows)), { ...zero, blocked: 3, decide: 3, total: 3 });
});

test('parseProgressTable: blocked rows that are not D<number> are not decide', () => {
  const rows = [
    taskRowT('T1', '빌드 실패', '막힘'),
    taskRowT('T2', 'DDL 적용', '막힘'),
    taskRowT('D3', '시간 단위', '막힘'), // ID cell is D, task cell is not
    taskRowT('T4', 'D4 칸 수', '막힘'),
  ];
  assert.deepEqual(parseProgressTable(progressDoc(rows)), { ...zero, blocked: 4, decide: 1, total: 4 });
});

test('parseProgressTable: no 태스크 column -> decide 0, other counts kept', () => {
  const doc = progressDoc([taskRowT('T1', 'D1 시간 단위', '막힘')], { header: '| ID | 일 | 의존 | 상태 | 결과 |' });
  assert.deepEqual(parseProgressTable(doc), { ...zero, blocked: 1, total: 1 });
});

test('sideFlags + rowFlags: DECIDE when any parsed file has decide > 0, after BLOCKED', () => {
  const p = (blocked, decide) => [{ file: 'x.progress.md', counts: { ...zero, blocked, decide, total: blocked } }];
  assert.deepEqual(sideFlags(clean({ progress: p(1, 1) })), ['BLOCKED', 'DECIDE']);
  assert.deepEqual(sideFlags(clean({ progress: p(2, 0) })), ['BLOCKED']);
  assert.deepEqual(sideFlags(clean({ progress: [{ file: 'y.progress.md', counts: null }] })), []);
  const planWebOnly = pair('plan-x', clean({ progress: p(1, 1), modified: 1 }), null);
  assert.deepEqual(rowFlags(planWebOnly), ['DIRTY:web', 'BLOCKED:web', 'DECIDE:web']);
  const both = pair('x', clean({ progress: p(1, 1) }), clean({ progress: p(2, 2) }));
  assert.deepEqual(rowFlags(both), ['BLOCKED', 'DECIDE']);
});
```

### `skills/control-session/decide.mjs`

설치 자리: ~/.claude/skills/control-session/decide.mjs

```js
#!/usr/bin/env node
// 트랙의 결정 기록(tracks/<트랙>.decisions.md)에 질문과 결정을 덧붙이고, 진행 파일의 표시 구역에 옮긴다.
// 여러 창이 함께 적는다. 잠금 파일을 만든 프로세스만 번호를 정하고 적는다. 적은 줄은 고치지 않는다.
// 기록의 꼴과 규칙은 my-turn.mjs 에 있다. 쓰는 법은 아래 USAGE 다.
import { appendFile, mkdir, open, readFile, realpath, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { addRecord, decisionsOf, openQuestions, parseDecisions, recordLine, recordNotes } from './my-turn.mjs';
import { markSeen } from './new-decisions.mjs';
import { DECISIONS_END, namesIn, pairWorktrees, parseWorktreePorcelain, PROGRESS_END, readPlans, readProgress } from './pair-status.mjs';
import { isDirectRun, isInside } from './paths.mjs';
import { loadWorkspace, repoPaths, takeArg, takeWorkspaceArg, tracksDir } from './settings.mjs';
import { git, hideCode, localMinute, rowProgress, rowTrack, writtenNames } from './track-state.mjs';

const USAGE = `쓰는 법:
  decide.mjs ask    <트랙> "<질문>" [--to "<상대>"]
  decide.mjs answer <트랙> Q3 "<답>" [--replaces D2]
  decide.mjs add    <트랙> "<결정>" [--replaces D2]
  decide.mjs export <트랙>
  공통: [--workspace <이름>]`;

const LOCK_WAIT_MS = 10 * 1000;
const REPLACE_WAIT_MS = 2 * 1000; // 잠근 채로 기다린다. LOCK_WAIT_MS 보다 짧아야 다른 창이 실패하지 않는다

// ---- 인자 ----

// 명령 -> [위치 인자 이름들, 받는 옵션]
const COMMANDS = {
  ask: [['track', 'text'], '--to'],
  answer: [['track', 'answers', 'text'], '--replaces'],
  add: [['track', 'text'], '--replaces'],
  export: [['track'], null],
};

// Git Bash 가 바꾼 인자는 첫 낱말에 드라이브 경로가 남는다: `/cart` -> `C:/…/cart`, `경로=/cart` -> `경로=C:/…/cart`
const SHELL_PATH = /^(?:\S*[^\sA-Za-z])?[A-Za-z]:[\\/]/;

/** 본문의 줄바꿈과 이어진 공백을 공백 하나로 바꾼다. 빈 글, 깨진 글자가 든 글, 셸이 경로로 바꾼 글은 거절한다. */
function cleanText(value, what) {
  const text = value.replace(/\s+/g, ' ').trim();
  if (text === '') throw new Error(`${what}: 비었다`);
  if (text.includes('\uFFFD')) throw new Error(`${what}: 깨진 글자(U+FFFD)가 있다`);
  if (SHELL_PATH.test(text)) {
    throw new Error(`${what}: 첫 낱말에 Windows 경로가 있다(${text.split(' ')[0]}). Git Bash 는 \`/\` 로 시작하는 인자를 경로로 바꾼다. 본문을 낱말로 시작하고 한 칸 띄운다`);
  }
  return text;
}

/**
 * CLI 인자(`--workspace` 를 뗀 것) -> { command, track, text, to, answers, replaces }.
 * 셸 따옴표가 깨지면 인자 수가 달라진다. 수가 맞지 않으면 거절하고, 남는 인자를 본문에 잇지 않는다.
 */
export function parseArgs(argv) {
  const [command, ...tail] = argv;
  if (!Object.hasOwn(COMMANDS, command ?? '')) throw new Error(`모르는 명령이다: ${command ?? '(없음)'}\n${USAGE}`);
  const [names, flag] = COMMANDS[command];
  const { value, rest } = flag ? takeArg(tail, flag) : { value: null, rest: tail };
  if (rest.length !== names.length || rest.some((arg) => /^--\S*$/.test(arg))) {
    throw new Error(`인자가 맞지 않는다. 받은 것 ${rest.length}개: ${JSON.stringify(rest)}\n${USAGE}`);
  }
  const args = { command, ...Object.fromEntries(names.map((name, i) => [name, rest[i]])) };
  if ('text' in args) args.text = cleanText(args.text, '본문');
  if (value !== null) args[flag.slice(2)] = value;
  if (args.to) {
    args.to = cleanText(args.to, '--to');
    if (/[—·]/.test(args.to)) throw new Error('--to 에 — 나 · 를 쓰지 못한다');
  }
  return args;
}

// ---- 기록 만들기 ----

/** log 에 더할 기록. 같은 본문의 열린 질문이나 유효한 결정이 이미 있으면 거절한다. */
export function makeRecord(log, { command, text, to, answers, replaces }, at) {
  const kind = command === 'ask' ? 'Q' : 'D';
  const same = {
    ask: () => openQuestions(log),
    add: () => decisionsOf(log).filter((r) => !r.replacedBy),
    answer: () => [],
  }[command]().find((r) => r.text === text);
  if (same) throw new Error(`같은 본문이 이미 있다: ${same.id}`);
  const last = Math.max(0, ...[...log.keys()].filter((id) => id.startsWith(kind)).map((id) => Number(id.slice(1))));
  return { id: `${kind}${last + 1}`, at, text, to, answers, replaces };
}

/** 성공한 뒤의 한 줄. 예: `D3 (Q3 의 답, D2 대체): <본문> → <파일>`. 셸이 본문을 바꿨으면 여기서 알아본다. */
function doneLine(record, file) {
  const notes = recordNotes(record).join(', ');
  return `${record.id}${notes ? ` (${notes})` : ''}: ${record.text} → ${file}`;
}

// ---- 표시 구역 ----

const ZONE_START = '<!-- decide:start — decide.mjs export 가 만든다. 직접 고치지 않는다 -->';
const ZONE_END = '<!-- decide:end -->';

/** 표시 구역에 넣을 줄들. 결정 다음에 열린 질문을 놓는다. */
export function zoneLines(log) {
  const day = (r) => `- ${r.id} · ${r.at.slice(0, 10)} — ${r.text}`;
  const lines = [
    ...decisionsOf(log).map((d) => [
      day(d), d.answers && `(${d.answers}: ${log.get(d.answers).text})`, d.replacedBy && `(${d.replacedBy} 이 대체함)`,
    ].filter(Boolean).join(' ')),
    ...openQuestions(log).map((q) => `${day(q)} (${q.to ?? '사용자'}의 답을 기다림)`),
  ];
  return lines.length > 0 ? lines : ['- 없음'];
}

/** 표시 구역의 자리 -> { from, to }, 구역이 없으면 null. 코드 블록 안은 보지 않는다. 짝이 맞지 않거나 둘 이상이면 오류를 낸다. */
function findZone(text) {
  const shown = hideCode(text);
  const starts = [...shown.matchAll(/^[ \t]*<!-- decide:start\b.*$/gm)];
  const ends = [...shown.matchAll(/^[ \t]*<!-- decide:end\b.*$/gm)];
  if (starts.length + ends.length === 0) return null;
  if (starts.length !== 1 || ends.length !== 1 || starts[0].index > ends[0].index) {
    throw new Error(`표시 구역이 하나가 아니다(시작 줄 ${starts.length}개, 끝 줄 ${ends.length}개). 손으로 고친 뒤 다시 한다`);
  }
  return { from: starts[0].index, to: ends[0].index + ends[0][0].length };
}

/**
 * 표시 구역을 lines 로 바꾼 글. 구역 밖은 그대로다. 줄 끝은 그 파일의 것을 쓴다.
 * 구역이 없으면 「결정 기록」 제목 아래에 넣는다. 제목도 없으면 null 이다.
 */
export function withZone(text, lines) {
  const eol = /\r?\n/.exec(text)?.[0] ?? '\n';
  const zone = [ZONE_START, ...lines, ZONE_END].join(eol);
  const at = findZone(text);
  if (at) return text.slice(0, at.from) + zone + text.slice(at.to);
  const heading = /^## 결정 기록[ \t]*$/m.exec(hideCode(text));
  if (!heading) return null;
  const end = heading.index + heading[0].length;
  return text.slice(0, end) + eol + eol + zone + text.slice(end);
}

// ---- 파일과 git ----

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** act 가 codes 의 오류를 내면 쉬었다가 다시 한다. waitMs 가 지나면 그 오류를 낸다. */
async function retry(act, codes, waitMs) {
  const deadline = Date.now() + waitMs;
  for (;;) {
    try {
      return await act();
    } catch (err) {
      if (!codes.includes(err.code) || Date.now() >= deadline) throw err;
    }
    await sleep(10 + Math.random() * 30);
  }
}

// Windows 는 지우는 중인 파일을 열거나 남이 연 파일을 지울 때 이 오류를 낸다.
const BUSY = ['EPERM', 'EBUSY'];

/** 파일의 바이트, 파일이 없으면 null. */
const readIf = (file) => readFile(file).catch((err) => {
  if (err.code === 'ENOENT') return null;
  throw err;
});

/**
 * 파일을 text 로 바꾼다. 옆의 임시 파일에 다 쓴 뒤 이름을 바꿔 끼운다. 도중에 죽어도 file 은 예전 것이거나 새것이다.
 * seen: 처음 읽은 바이트, 파일이 없었으면 null. 지금 내용이 이것과 다르면 거절한다. 실패하면 file 은 그대로다.
 */
export async function replaceFile(file, text, seen, waitMs = REPLACE_WAIT_MS) {
  const target = seen ? await realpath(file) : file; // 심링크는 그대로 두고 가리키는 파일을 바꾼다
  const temp = `${target}.decide.tmp`; // 죽은 프로세스가 남긴 것은 다음 실행이 덮어쓴다
  try {
    await writeFile(temp, text, { flush: true });
    await retry(async () => {
      const now = await readIf(target);
      if (seen ? !now?.equals(seen) : now) throw new Error(`${file}: 그 사이에 바뀌었다. 다시 돌린다`);
      await rename(temp, target);
    }, BUSY, waitMs);
  } catch (err) {
    await unlink(temp).catch(() => {});
    throw err;
  }
}

/**
 * 결정 기록 file 의 잠금 파일을 만들고 act 를 부른다. 끝나면 지운다.
 * 남아 있는 잠금은 지우지 않는다. 두 프로세스가 함께 지우면 둘 다 잠근 것으로 안다.
 */
async function withLock(file, act, waitMs) {
  const lock = file.replace(/\.md$/, '.lock');
  await mkdir(path.dirname(lock), { recursive: true });
  let handle;
  try {
    handle = await retry(() => open(lock, 'wx'), ['EEXIST', ...BUSY], waitMs);
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
    const owner = await readFile(lock, 'utf8').catch((e) => `읽지 못함: ${e.code}`);
    throw new Error(`잠금 파일이 남아 있다: ${lock} (${owner.trim() || '빈 파일'}). 그 프로세스가 없으면, 이 파일을 지우고 다시 한다`);
  }
  try {
    await handle.writeFile(`PID ${process.pid} · ${localMinute(new Date())}\n`).finally(() => handle.close());
    return await act();
  } finally {
    await retry(() => unlink(lock), BUSY, waitMs);
  }
}

/** 결정 기록 -> Map, 파일이 없으면 null. */
async function readLog(file) {
  const bytes = await readIf(file);
  try {
    return bytes && parseDecisions(bytes.toString('utf8'));
  } catch (err) {
    throw new Error(`${file}: ${err.message}`);
  }
}

/** 결정 기록에 한 줄을 덧붙인다 -> 적은 기록. 잠근 뒤에 파일을 읽고 번호를 정한다. checkFirst: 파일이 없을 때 먼저 부른다. 거절하려면 오류를 낸다. */
export async function appendRecord(file, args, waitMs = LOCK_WAIT_MS, checkFirst = async () => {}) {
  return withLock(file, async () => {
    const found = await readLog(file);
    if (!found) await checkFirst();
    const log = found ?? new Map();
    const record = makeRecord(log, args, localMinute(new Date()));
    addRecord(log, record);
    const line = `${recordLine(record)}\n`;
    if (found) await appendFile(file, line);
    else {
      const title = path.basename(file, DECISIONS_END);
      await replaceFile(file, `# ${title} 결정 기록\n\n> \`decide.mjs\` 만 이 파일에 덧붙인다. 적은 줄은 고치지 않는다.\n\n${line}`, null);
    }
    return record;
  }, waitMs);
}

/** 작업공간에 있는 트랙 -> { rows: 워크트리 트랙의 행, names: 아는 이름들, failed: [읽지 못한 레포의 오류] }. */
async function findTracks(workspace, dir) {
  const failed = [];
  const lists = await Promise.all(Object.entries(repoPaths(workspace)).map(async ([side, repo]) => {
    const porcelain = await git(repo, ['worktree', 'list', '--porcelain']).catch((err) => { failed.push(`${side}: ${err.message}`); return ''; });
    return [side, parseWorktreePorcelain(porcelain)];
  }));
  const rows = pairWorktrees(Object.fromEntries(lists)).filter((row) => row.suffix !== '');
  const files = await Promise.all([PROGRESS_END, DECISIONS_END].map((ending) => namesIn(dir, ending)));
  return { rows, names: [...new Set([...rows.map((row) => row.suffix), ...files.flat()])].sort(), failed };
}

/** 그 트랙의 진행 파일 -> { own: [항목], root: 그 파일이 있는 워크트리, kind }. 워크트리가 있으면 tracks/ 의 파일은 보지 않는다. */
async function findProgress(row, track, dir) {
  const readable = (list) => {
    const bad = list.find((p) => p.error);
    if (bad) throw new Error(`읽지 못한 진행 파일이 있어 이 트랙의 것이 하나인지 모른다: ${bad.path}: ${bad.error.message}`);
    return list;
  };
  if (!row) return { own: readable((await readProgress(dir)).filter((p) => p.name === track)), root: null, kind: null };
  const sides = Object.fromEntries(await Promise.all(Object.entries(row.sides).map(async ([name, wt]) => (
    [name, wt && { ...wt, progress: readable(await readPlans(wt.path)).map((p) => ({ ...p, root: wt.path })) }]))));
  const own = rowProgress({ sides });
  return { own, root: own[0]?.root, kind: rowTrack({ suffix: row.suffix, sides }).kind };
}

/** 파일의 표시 구역을 새로 만든 글 -> { file, bytes, before, after }. bytes 는 읽은 그대로다. 구역도 제목도 없으면 after 가 null 이다. */
async function planZone(file, lines) {
  const bytes = await readFile(file);
  const before = bytes.toString('utf8');
  if (!Buffer.from(before).equals(bytes)) throw new Error(`${file}: UTF-8 파일이 아니다. 고치면 다른 줄이 깨진다`);
  try {
    return { file, bytes, before, after: withZone(before, lines) };
  } catch (err) {
    throw new Error(`${file}: ${err.message}`);
  }
}

/** 표시 구역에 기록이 들어 있으면 true. */
function hasRecords(text) {
  const zone = findZone(text);
  return zone !== null && text.slice(zone.from, zone.to).split(/\r?\n/).slice(1, -1).some((line) => !['', '- 없음'].includes(line.trim()));
}

/** 기획 트랙이 쓰는 기획 문서의 경로, 없으면 null. value: 「메타」의 `기획 문서`. root: 그 워크트리. */
function planDoc(value, root) {
  const names = writtenNames(value);
  const docs = names.filter((name) => /\.md$/i.test(name));
  if (docs.length > 1) throw new Error(`문서가 하나가 아니다: ${docs.join(', ')}. 정본 하나만 적는다`);
  if (names.length === 0 || names[0] === '없음') return null;
  const file = path.join(root, names[0]);
  if (!isInside(file, root)) throw new Error(`레포 밖의 파일이다: ${file}`);
  return file;
}

/**
 * 사본이 들어갈 문서(진행 파일, 기획 트랙이면 기획 문서도)의 새 글 -> { plans: [planZone 의 결과], error }.
 * error: export 하지 못하는 까닭, 없으면 null. plans 에는 그 앞까지 읽은 문서가 든다.
 */
async function planDocs({ track, dir, rows }, lines) {
  const plans = [];
  try {
    const { own, root, kind } = await findProgress(rows.find((row) => row.suffix === track), track, dir);
    if (own.length !== 1) {
      throw new Error(`이 트랙의 진행 파일이 하나가 아니다(${own.length}개)${own.map((p) => `\n  ${p.path}`).join('')}\n「메타」의 \`브랜치\` 가 워크트리의 브랜치와 같은 파일을 찾는다`);
    }
    const progress = await planZone(own[0].path, lines);
    plans.push(progress);
    if (progress.after === null) throw new Error(`${progress.file}: \`## 결정 기록\` 제목이 없다`);
    if (kind === '기획') {
      try {
        const doc = planDoc(own[0].meta.plan ?? '', root);
        const plan = doc && await planZone(doc, lines);
        if (plan && findZone(plan.before)) plans.push(plan); // 제목만 있고 구역이 없는 기획 문서는 옛 결정 표를 쓴다
      } catch (err) {
        throw new Error(`「메타」의 \`기획 문서\`: ${err.message}`);
      }
    }
    return { plans, error: null };
  } catch (error) {
    return { plans, error };
  }
}

/** 결정 기록 file 이 없을 때 부른다. 표시 구역에 기록이 있으면 거절한다. 트랙을 닫으면 기록을 옮기므로, 그 구역이 남은 사본이다. */
function refuseClosed(plans, file) {
  const last = plans.find(({ before }) => hasRecords(before));
  if (last) throw new Error(`${last.file}: 결정 기록이 없는데 표시 구역에 기록이 있다. 이미 닫은 트랙인지 확인한다(없는 파일: ${file})`);
}

/** 진행 파일과, 기획 트랙이면 기획 문서의 표시 구역을 다시 만든다 -> 출력할 줄들. 모두 확인한 뒤에 쓴다. */
async function exportRecords(place, file, failed) {
  if (failed.length > 0) throw new Error(`읽지 못한 레포가 있어 진행 파일이 하나인지 모른다: ${failed.join(' / ')}`);
  const found = await readLog(file);
  const log = found ?? new Map();
  const { plans, error } = await planDocs(place, zoneLines(log));
  if (error) throw error;
  if (!found) refuseClosed(plans, file);
  const out = [];
  for (const { file: target, bytes, before, after } of plans) {
    if (after !== before) await replaceFile(target, after, bytes);
    out.push(`${after === before ? '그대로' : '바꿈'}: ${target}`);
  }
  const decisions = decisionsOf(log);
  return [...out, `결정 ${decisions.length} (대체됨 ${decisions.filter((d) => d.replacedBy).length}) · 열린 질문 ${openQuestions(log).length}`];
}

/** 이 세션이 적은 기록을 본 것으로 적는다. 알림 훅이 되돌려 보이지 않게 한다. 실패해도 자기 기록이 한 번 보일 뿐이라 넘어간다. */
function markOwn(workspaceName, track, id) {
  const session = process.env.CLAUDE_CODE_SESSION_ID;
  if (!session) return;
  try {
    markSeen({ workspaceName, session, track, how: 'own', ids: [id] });
  } catch { /* 기록은 이미 적었다 */ }
}

async function main() {
  const { name, rest } = takeWorkspaceArg(process.argv.slice(2));
  const args = parseArgs(rest);
  const workspace = loadWorkspace(name);
  const dir = tracksDir(workspace.name);
  const { rows, names, failed } = await findTracks(workspace, dir);
  // 오타가 아무도 보지 않는 새 파일을 만들지 않게 한다
  if (!names.includes(args.track)) {
    const lost = failed.length > 0 ? `\n읽지 못한 레포: ${failed.join(' / ')}` : '';
    throw new Error(`모르는 트랙이다: ${args.track}. 아는 트랙: ${names.join(', ') || '(없음)'}${lost}`);
  }
  const file = path.join(dir, args.track + DECISIONS_END);
  const place = { track: args.track, dir, rows };
  if (args.command === 'export') return withLock(file, () => exportRecords(place, file, failed), LOCK_WAIT_MS);
  // 진행 파일을 하나로 정하지 못하거나 읽지 못하면(error) 막지 않는다. 결정을 못 적는 것이 더 나쁘고, 그때는 export 가 거절한다
  const checkFirst = async () => refuseClosed((await planDocs(place, [])).plans, file);
  const record = await appendRecord(file, args, LOCK_WAIT_MS, checkFirst);
  markOwn(workspace.name, args.track, record.id);
  return [doneLine(record, file)];
}

if (isDirectRun(import.meta.url)) {
  main().then((lines) => console.log(lines.join('\n')), (err) => {
    console.log(`ERROR: ${err.message}`);
    process.exitCode = 1;
  });
}
```

### `skills/control-session/decide.test.mjs`

설치 자리: ~/.claude/skills/control-session/decide.test.mjs

````js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import fsp from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { appendRecord, makeRecord, parseArgs, replaceFile, withZone, zoneLines } from './decide.mjs';
import { parseDecisions } from './my-turn.mjs';
import { localDay } from './track-state.mjs';

// 기대값은 docs/design-v2.md 「2. 결정 기록」에서 쓴다. 파일은 임시 폴더의 임시 설정 옆에만 쓴다.

const SCRIPT = fileURLToPath(new URL('./decide.mjs', import.meta.url));

const tmp = mkdtempSync(path.join(os.tmpdir(), 'decide-'));
test.after(() => rmSync(tmp, { recursive: true, force: true }));

const gitIn = (cwd, ...args) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args],
  { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });

let made = 0;
/** 버리는 작업공간 shop. sides = { <쪽>: <레포 폴더 이름> } -> { root, tracks, run, runWith, worktree, at }. runWith 는 환경 변수와 node 옵션을 더한다. */
function makeShop(sides = {}) {
  const root = path.join(tmp, `ws${made += 1}`);
  mkdirSync(root);
  for (const name of Object.values(sides)) {
    const repo = path.join(root, name);
    mkdirSync(repo);
    gitIn(repo, 'init', '-q', '-b', 'develop');
    gitIn(repo, 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'init');
  }
  const config = path.join(root, 'config.json');
  writeFileSync(config, JSON.stringify({ workspaces: { shop: { root, repos: Object.entries(sides).map(([side, name]) => ({ name, side })) } } }));
  const tracks = path.join(root, 'shop', 'tracks');
  const runWith = ({ env = {}, node = [] }, ...args) => {
    const r = spawnSync(process.execPath, [...node, SCRIPT, ...args], { cwd: root, env: { ...process.env, CLAUDE_CODE_SESSION_ID: undefined, SESSION_KIT_CONFIG: config, ...env }, encoding: 'utf8', windowsHide: true });
    return { out: r.stdout, rc: r.status, err: r.stderr };
  };
  return {
    root,
    tracks,
    runWith,
    at: (name) => path.join(tracks, name),
    run: (...args) => runWith({}, ...args),
    worktree: (name, suffix, branch) => {
      const dir = path.join(root, `${name}-${suffix}`);
      gitIn(path.join(root, name), 'worktree', 'add', '-q', '-b', branch, dir);
      return dir;
    },
  };
}

function write(file, text) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
  return file;
}

/** 파일의 줄에서 시각을 지운다. */
const linesOf = (file) => readFileSync(file, 'utf8').split('\n').map((l) => l.replace(/ · \d{4}-\d{2}-\d{2} \d{2}:\d{2}/, ' · AT'));

/** 워크트리 없는 트랙 cart 하나가 있는 작업공간. */
function cartShop() {
  const shop = makeShop();
  write(shop.at('cart.progress.md'), '## 결정 기록\n');
  return { ...shop, file: shop.at('cart.decisions.md') };
}

/** 거절: 종료코드 1, ERROR 줄, 그리고 결정 기록이 그대로다. */
function refuses(shop, args, why) {
  const before = existsSync(shop.file) ? readFileSync(shop.file) : null;
  const { out, rc } = shop.run(...args);
  assert.match(out, why, args.join(' '));
  assert.match(out, /^ERROR: /);
  assert.equal(rc, 1, args.join(' '));
  assert.deepEqual(existsSync(shop.file) ? readFileSync(shop.file) : null, before);
  assert.deepEqual(readdirSync(path.dirname(shop.file)).filter((n) => n.endsWith('.lock')), []);
}

// ---- 적기 ----

test('실행: 질문 · 답 · 결정 · 대체를 순서대로 적고, 번호는 종류마다 따로 센다', () => {
  const shop = cartShop();
  const said = [
    ['ask', 'cart', '쿠폰을 한 번에 여러 장 쓸 수 있나?'],
    ['ask', 'cart', '환불 응답에 주문 번호를 넣어 주나?', '--to', '결제팀'],
    ['answer', 'cart', 'Q1', '한 장만\n  쓴다  '],
    ['add', 'cart', '쿠폰 칸은 결제 화면에 둔다'],
    ['ask', '--workspace', 'shop', 'cart', '쿠폰 칸을 장바구니로 옮길까?'],
    ['answer', 'cart', 'Q3', '쿠폰 칸은 장바구니에 둔다', '--replaces', 'D2'],
  ].map((args) => shop.run(...args));
  assert.deepEqual(said.map((r) => r.rc), [0, 0, 0, 0, 0, 0]);
  assert.deepEqual(said.map((r) => r.out), [
    'Q1: 쿠폰을 한 번에 여러 장 쓸 수 있나?', 'Q2 (상대 결제팀): 환불 응답에 주문 번호를 넣어 주나?', 'D1 (Q1 의 답): 한 장만 쓴다',
    'D2: 쿠폰 칸은 결제 화면에 둔다', 'Q3: 쿠폰 칸을 장바구니로 옮길까?', 'D3 (Q3 의 답, D2 대체): 쿠폰 칸은 장바구니에 둔다',
  ].map((s) => `${s} → ${shop.file}\n`));
  assert.deepEqual(linesOf(shop.file), [
    '# cart 결정 기록',
    '',
    '> `decide.mjs` 만 이 파일에 덧붙인다. 적은 줄은 고치지 않는다.',
    '',
    '- Q1 · AT — 쿠폰을 한 번에 여러 장 쓸 수 있나?',
    '- Q2 · AT · 상대 결제팀 — 환불 응답에 주문 번호를 넣어 주나?',
    '- D1 · AT · Q1 의 답 — 한 장만 쓴다',
    '- D2 · AT — 쿠폰 칸은 결제 화면에 둔다',
    '- Q3 · AT — 쿠폰 칸을 장바구니로 옮길까?',
    '- D3 · AT · Q3 의 답 · D2 대체 — 쿠폰 칸은 장바구니에 둔다',
    '',
  ]);
  assert.ok(readFileSync(shop.file, 'utf8').includes(` · ${localDay(new Date())} `));
});

test('실행: 시각은 이 PC 의 현지 시각이다', () => {
  const shop = cartShop();
  for (const [TZ, hours] of [['Etc/GMT-14', 14], ['Etc/GMT+12', -12]]) { // UTC 와 언제나 다르다
    const minute = () => new Date(Date.now() + hours * 3600000).toISOString().slice(0, 16).replace('T', ' ');
    const from = minute();
    assert.equal(shop.runWith({ env: { TZ } }, 'add', 'cart', TZ).rc, 0);
    const { at } = [...parseDecisions(readFileSync(shop.file, 'utf8')).values()].at(-1);
    assert.ok(from <= at && at <= minute(), `${TZ}: ${at}, ${from}`);
  }
});

test('makeRecord: 다음 번호는 가장 큰 번호 + 1 이다. 빈 번호를 채우지 않고 숫자로 견준다', () => {
  const log = parseDecisions('- Q2 · 2026-01-02 09:00 — a\n- Q10 · 2026-01-02 09:00 — b\n- Q9 · 2026-01-02 09:00 — c\n');
  assert.equal(makeRecord(log, { command: 'ask', text: 'd' }, 'x').id, 'Q11');
  assert.equal(makeRecord(log, { command: 'add', text: 'd' }, 'x').id, 'D1');
});

test('실행: 규칙에 맞지 않으면 거절하고, 파일을 바꾸지 않고, 잠금을 남기지 않는다', () => {
  const shop = cartShop();
  for (const args of [['ask', 'cart', '여러 장?'], ['ask', 'cart', '환불?', '--to', '결제팀'], ['answer', 'cart', 'Q1', '한 장만'], ['add', 'cart', '결제 화면'], ['add', 'cart', '장바구니', '--replaces', 'D2']]) {
    assert.equal(shop.run(...args).rc, 0);
  }
  refuses(shop, ['ask', 'cart', '  환불? '], /같은 본문이 이미 있다: Q2/);
  refuses(shop, ['add', 'cart', '장바구니'], /같은 본문이 이미 있다: D3/);
  refuses(shop, ['answer', 'cart', 'Q9', 'x'], /없는 번호다: Q9/);
  refuses(shop, ['answer', 'cart', 'D1', 'x'], /없는 번호다: D1/);
  refuses(shop, ['answer', 'cart', 'Q1', 'x'], /이미 답한 질문이다: Q1 \(답 D1\)/);
  refuses(shop, ['add', 'cart', 'x', '--replaces', 'D9'], /없는 번호다: D9/);
  refuses(shop, ['add', 'cart', 'x', '--replaces', 'Q2'], /없는 번호다: Q2/);
  refuses(shop, ['add', 'cart', 'x', '--replaces', 'D2'], /이미 대체된 결정이다: D2\. 지금 유효한 번호는 D3 다/);
  // 답한 질문과 대체된 결정은 다시 적을 수 있다. 답은 다른 결정과 본문이 같아도 된다
  assert.match(shop.run('ask', 'cart', '여러 장?').out, /^Q3: /);
  assert.match(shop.run('add', 'cart', '결제 화면').out, /^D4: /);
  assert.match(shop.run('answer', 'cart', 'Q3', '한 장만').out, /^D5 /);
});

test('parseArgs: 인자가 맞지 않으면 거절하고 쓰는 법을 보인다. 남는 인자를 본문에 잇지 않는다', () => {
  for (const argv of [
    [], ['drop', 'cart', 'x'], ['toString', 'cart', 'x'],
    ['ask', 'cart'], ['ask', 'cart', '쿠폰을', '여러', '장?'], ['answer', 'cart', 'Q1'], ['add', 'cart', 'Q1', 'x'], ['export'], ['export', 'cart', 'x'],
    ['add', 'cart', 'x', '--to', '결제팀'], ['ask', 'cart', 'x', '--replaces', 'D1'], ['add', 'cart', 'x', '--replace', 'D1'], ['add', 'cart', '--help'],
  ]) assert.throws(() => parseArgs(argv), /쓰는 법:/, argv.join(' '));
  assert.throws(() => parseArgs(['ask', 'cart', 'x', '--to']), /--to needs a value/);
  assert.equal(parseArgs(['add', 'cart', '--open 옵션을 없앤다']).text, '--open 옵션을 없앤다');
});

test('parseArgs: 빈 글, 깨진 글자, 상대 이름의 구분 기호를 거절한다', () => {
  for (const text of ['', ' \n\t ']) assert.throws(() => parseArgs(['add', 'cart', text]), /본문: 비었다/);
  assert.throws(() => parseArgs(['add', 'cart', '쿠\uFFFD폰']), /본문: 깨진 글자/);
  assert.throws(() => parseArgs(['ask', 'cart', 'x', '--to', ' ']), /--to: 비었다/);
  assert.throws(() => parseArgs(['ask', 'cart', 'x', '--to', '결\uFFFD']), /--to: 깨진 글자/);
  for (const to of ['결제팀 — 1조', '결제팀·주문팀']) assert.throws(() => parseArgs(['ask', 'cart', 'x', '--to', to]), /--to 에 — 나 · 를 쓰지 못한다/);
  assert.equal(parseArgs(['ask', 'cart', 'a\r\n\u2028 b', '--to', '결제 \n 팀']).text, 'a b');
  assert.equal(parseArgs(['ask', 'cart', 'a', '--to', '결제 \n 팀']).to, '결제 팀');
});

test('parseArgs: 셸이 경로로 바꾼 본문과 상대를 거절하고 까닭과 할 일을 알린다', () => {
  // Git Bash(MSYS)가 실제로 만든 값의 꼴이다
  for (const text of ['C:/Git/cart 화면을 둔다', 'c:\\Git\\cart', '경로=C:/Git/cart 를 쓴다', '(C:/Git/cart) 를 둔다', '@C:/Git/cart', 'a:/b', 'x=a:/b', ' C:/Git/cart']) {
    assert.throws(() => parseArgs(['add', 'cart', text]), /본문: 첫 낱말에 Windows 경로가 있다\(.*Git Bash .* 본문을 낱말로 시작하고 한 칸 띄운다/, text);
  }
  assert.throws(() => parseArgs(['ask', 'cart', 'x', '--to', 'C:/Git/결제팀']), /--to: 첫 낱말에 Windows 경로가 있다/);
  for (const text of ['화면 /cart 를 둔다', '/cart 화면을 둔다', 'https://example.com/cart 를 연다', '설정은 C:/work 에 둔다', '설정 폴더 (C:/work) 를 쓴다', 'A: /cart / B: /pay', '비율은 1:/2']) {
    assert.equal(parseArgs(['add', 'cart', text]).text, text);
  }
});

test('실행: 결정 기록을 읽지 못하면 줄 번호를 알리고 이어 붙이지 않는다', () => {
  const shop = cartShop();
  write(shop.file, '# x\n\n- 손으로 적은 줄\n');
  refuses(shop, ['add', 'cart', 'x'], /cart\.decisions\.md: 3번째 줄: /);
  write(shop.file, '# x\n\n- Q1 · 2026-01-02 09:00 — 쓰다가 멈');
  refuses(shop, ['add', 'cart', 'x'], /3번째 줄: 줄바꿈으로 끝나지 않는다/);
});

test('실행: 본 기록 파일을 쓰지 못해도 적기는 성공하고 출력이 같다', () => {
  const said = [['ask', 'cart', '여러 장?'], ['answer', 'cart', 'Q1', '한 장만'], ['add', 'cart', '결제 화면']];
  const results = [{}, { CLAUDE_CODE_SESSION_ID: 'window-a' }, { CLAUDE_CODE_SESSION_ID: '../x' }].map((env, i) => {
    const shop = cartShop();
    const seen = path.join(shop.root, 'shop', 'seen');
    if (i > 0) write(seen, '폴더 자리의 파일');
    const outs = said.map((args) => shop.runWith({ env }, ...args));
    if (i > 0) assert.equal(readFileSync(seen, 'utf8'), '폴더 자리의 파일');
    else assert.equal(existsSync(seen), false); // 세션 밖에서 돌리면 본 기록을 만들지 않는다
    assert.deepEqual(linesOf(shop.file).slice(4), ['- Q1 · AT — 여러 장?', '- D1 · AT · Q1 의 답 — 한 장만', '- D2 · AT — 결제 화면', '']);
    return outs.map((r) => ({ ...r, out: r.out.replace(shop.file, '<파일>') }));
  });
  const expected = ['Q1: 여러 장?', 'D1 (Q1 의 답): 한 장만', 'D2: 결제 화면'].map((s) => ({ out: `${s} → <파일>\n`, rc: 0, err: '' }));
  assert.deepEqual(results, [expected, expected, expected]);
});

// ---- 트랙 이름 ----

test('실행: 실제로 있는 트랙만 받는다 — 워크트리, 진행 파일, 결정 기록 가운데 하나', () => {
  const shop = makeShop({ web: 'shop-web', api: 'shop-api' });
  shop.worktree('shop-api', 'cart', 'feat/cart');
  write(shop.at('price.progress.md'), '# x\n');
  write(shop.at('gone.decisions.md'), '# x\n');
  write(shop.at('done/closed.progress.md'), '# x\n');
  for (const track of ['cart', 'price', 'gone']) assert.equal(shop.run('add', track, 'x').rc, 0, track);
  for (const track of ['crat', 'Price', 'closed', 'shop-web', 'develop', '../price']) {
    refuses({ ...shop, file: shop.at('cart.decisions.md') }, ['add', track, 'y'], /모르는 트랙이다: .*\. 아는 트랙: cart, gone, price\n$/);
  }
  assert.deepEqual(readdirSync(shop.tracks).sort(), ['cart.decisions.md', 'done', 'gone.decisions.md', 'price.decisions.md', 'price.progress.md']);
});

test('실행: 레포를 읽지 못해도 아는 트랙에는 적고, 모르는 이름이면 읽지 못한 레포를 알린다', () => {
  const shop = { ...makeShop({ web: 'shop-web' }) };
  shop.file = shop.at('price.decisions.md');
  write(shop.at('price.progress.md'), '## 결정 기록\n');
  rmSync(path.join(shop.root, 'shop-web'), { recursive: true, force: true });
  assert.equal(shop.run('add', 'price', 'x').rc, 0);
  refuses(shop, ['add', 'cart', 'x'], /모르는 트랙이다: cart\. 아는 트랙: price\n읽지 못한 레포: web: /);
  refuses(shop, ['export', 'price'], /읽지 못한 레포가 있어/); // 그 레포에 price 워크트리가 있을 수 있다
});

// ---- 함께 적기 ----

const WRITER = `
const [file, who, rounds] = process.argv.slice(1);
const { appendRecord } = await import(${JSON.stringify(new URL('./decide.mjs', import.meta.url).href)});
const ids = [];
for (let i = 0; i < Number(rounds); i++) {
  for (const command of ['ask', 'add']) ids.push([(await appendRecord(file, { command, text: who + '-' + i })).id, who + '-' + i]);
}
console.log(JSON.stringify(ids));
`;

/** 자식 프로세스 count 개가 함께 ask 와 add 를 rounds 번씩 적는다 -> 저마다 알린 [번호, 본문] 들. */
const writeTogether = (file, count, rounds) => Promise.all(Array.from({ length: count }, (_, who) => new Promise((resolve, reject) => {
  const child = spawn(process.execPath, ['--input-type=module', '-e', WRITER, file, `w${who}`, String(rounds)], { windowsHide: true });
  let out = '';
  let err = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { err += d; });
  child.on('close', (rc) => (rc === 0 ? resolve(JSON.parse(out)) : reject(new Error(err))));
})));

test('프로세스 8개가 함께 적어도 번호가 겹치거나 빠지지 않고, 모든 줄이 남는다', async () => {
  const file = path.join(tmp, 'together', 'tracks', 'cart.decisions.md'); // 폴더도 파일도 없는 데서 시작한다
  const outs = await writeTogether(file, 8, 10);
  const log = parseDecisions(readFileSync(file, 'utf8'));
  const oneTo80 = Array.from({ length: 80 }, (_, i) => i + 1);
  for (const kind of ['Q', 'D']) assert.deepEqual([...log.keys()].filter((id) => id[0] === kind), oneTo80.map((n) => kind + n));
  assert.equal(readFileSync(file, 'utf8').split('\n').length, 4 + 160 + 1); // 머리 4줄, 기록, 끝의 줄바꿈
  const told = outs.flat();
  assert.equal(told.length, 160);
  for (const [id, text] of told) assert.equal(log.get(id).text, text, id); // 알린 번호가 파일의 번호다
  assert.deepEqual(readdirSync(path.dirname(file)), ['cart.decisions.md']);
});

test('한 줄을 다 적은 뒤에 잠금을 푼다: 읽는 데 오래 걸려도 다른 프로세스가 끼어들지 않는다', async () => {
  const file = write(path.join(tmp, 'slow', 'cart.decisions.md'), '> 긴 머리말\n'.repeat(500000)); // 읽고 적는 사이를 벌린다
  await writeTogether(file, 4, 3);
  assert.deepEqual([...parseDecisions(readFileSync(file, 'utf8')).keys()].filter((id) => id[0] === 'D'), Array.from({ length: 12 }, (_, i) => `D${i + 1}`));
});

test('남은 잠금 파일이 있으면 기다렸다가 실패하고, 경로와 PID 를 알리고, 지우지 않는다', async () => {
  const file = path.join(tmp, 'locked', 'cart.decisions.md');
  const lock = write(path.join(tmp, 'locked', 'cart.decisions.lock'), 'PID 4242 · 2026-01-02 14:03\n');
  await assert.rejects(appendRecord(file, { command: 'add', text: 'x' }, 100), (err) => err.message.includes(lock) && err.message.includes('PID 4242 · 2026-01-02 14:03'));
  assert.equal(readFileSync(lock, 'utf8'), 'PID 4242 · 2026-01-02 14:03\n');
  assert.equal(existsSync(file), false);
  setTimeout(() => unlinkSync(lock), 150);
  assert.equal((await appendRecord(file, { command: 'add', text: 'x' }, 5000)).id, 'D1'); // 기다리는 동안 풀리면 적는다
  assert.equal(existsSync(lock), false);
});

/** act 를 부르는 동안 fs/promises 의 name 이 처음 두 번 code 로 실패한다. */
async function failingTwice(name, code, act) {
  const real = fsp[name];
  let left = 2;
  const patch = (fn) => { fsp[name] = fn; syncBuiltinESMExports(); };
  patch(async (...args) => {
    if (left === 0) return real(...args);
    left -= 1;
    throw Object.assign(new Error(code), { code });
  });
  try {
    await act();
    assert.equal(left, 0);
  } finally {
    patch(real);
  }
}

test('Windows 가 잠깐 막는 EPERM · EBUSY 는 다시 해 본다: 잠그기, 잠금 풀기, 바꿔 끼우기', async () => {
  const file = path.join(tmp, 'busy', 'cart.decisions.md');
  for (const code of ['EPERM', 'EBUSY']) {
    for (const name of ['open', 'unlink']) await failingTwice(name, code, () => appendRecord(file, { command: 'add', text: `${name} ${code}` }, 5000));
    await failingTwice('rename', code, () => replaceFile(file, readFileSync(file, 'utf8'), readFileSync(file)));
  }
  assert.equal(parseDecisions(readFileSync(file, 'utf8')).size, 4);
  assert.deepEqual(readdirSync(path.dirname(file)), ['cart.decisions.md']);
});

// ---- 통째로 바꾸기 ----

test('replaceFile: 그 사이에 바뀐 파일은 바꾸지 않고, 실패하면 임시 파일을 남기지 않는다', async () => {
  const dir = path.join(tmp, 'replace');
  const file = write(path.join(dir, 'a.md'), '처음');
  const seen = readFileSync(file);
  appendFileSync(file, ' + 편집기가 저장한 글');
  await assert.rejects(replaceFile(file, '새 글', seen), /a\.md: 그 사이에 바뀌었다\. 다시 돌린다/);
  assert.equal(readFileSync(file, 'utf8'), '처음 + 편집기가 저장한 글');
  await assert.rejects(replaceFile(file, '새 글', null), /그 사이에 바뀌었다/); // 없던 파일이 생겼다
  await assert.rejects(failingTwice('rename', 'EACCES', () => replaceFile(file, '새 글', readFileSync(file))), /EACCES/);
  assert.equal(readFileSync(file, 'utf8'), '처음 + 편집기가 저장한 글');
  assert.deepEqual(readdirSync(dir), ['a.md']);
  await replaceFile(file, '새 글', readFileSync(file));
  assert.equal(readFileSync(file, 'utf8'), '새 글');
  const { writeFile } = fsp;
  try {
    fsp.writeFile = async (...args) => { await writeFile(...args); unlinkSync(file); };
    syncBuiltinESMExports();
    await assert.rejects(replaceFile(file, '셋째 글', readFileSync(file)), /그 사이에 바뀌었다/); // 임시 파일을 쓰는 동안 지워졌다
  } finally {
    fsp.writeFile = writeFile;
    syncBuiltinESMExports();
  }
  assert.deepEqual(readdirSync(dir), []);
});

test('replaceFile: 심링크는 그대로 두고 가리키는 파일을 바꾼다', async () => {
  const [link, file] = ['link.md', 'real/a.md'].map((name) => write(path.join(tmp, 'linked', name), '처음'));
  const { realpath } = fsp;
  try {
    fsp.realpath = async () => file; // Windows 는 권한이 있어야 파일 심링크를 만든다. 가리키는 곳만 흉내 낸다
    syncBuiltinESMExports();
    await replaceFile(link, '새 글', readFileSync(link));
  } finally {
    fsp.realpath = realpath;
    syncBuiltinESMExports();
  }
  assert.equal(readFileSync(file, 'utf8'), '새 글');
  assert.equal(readFileSync(link, 'utf8'), '처음');
});

test('실행: 쓰는 도중에 죽어도 진행 파일은 그대로이고, 첫 결정 기록은 생기지 않는다. 다음 실행이 이어서 한다', () => {
  const shop = cartShop();
  const progress = write(shop.at('cart.progress.md'), `## 결정 기록\n\n${'- 손으로 쓴 줄\n'.repeat(500)}`);
  const before = readFileSync(progress);
  const hook = write(path.join(shop.root, 'die.cjs'), `
    const fsp = require('node:fs/promises');
    fsp.writeFile = async (file, text) => {
      require('node:fs').writeFileSync(file, Buffer.from(text).subarray(0, 100));
      process.kill(process.pid, 'SIGKILL');
      await new Promise(() => {});
    };
    require('node:module').syncBuiltinESMExports();`);
  const lock = shop.at('cart.decisions.lock');
  for (const args of [['add', 'cart', 'x'], ['export', 'cart']]) {
    assert.notEqual(shop.runWith({ node: ['-r', hook] }, ...args).rc, 0);
    assert.deepEqual(readFileSync(progress), before);
    assert.equal(existsSync(shop.file), false);
    unlinkSync(lock); // 남은 잠금은 사람이 지운다
  }
  assert.equal(shop.run('add', 'cart', 'x').rc, 0);
  assert.equal(shop.run('export', 'cart').rc, 0);
  assert.deepEqual(readdirSync(shop.tracks).sort(), ['cart.decisions.md', 'cart.progress.md']); // 남은 임시 파일도 치운다
});

test('실행: export 도 트랙을 잠근다. 잠금을 풀 때까지 기다린다', async () => {
  const shop = cartShop();
  const lock = write(shop.at('cart.decisions.lock'), 'PID 4242\n');
  const child = spawn(process.execPath, [SCRIPT, 'export', 'cart'], { cwd: shop.root, env: { ...process.env, SESSION_KIT_CONFIG: path.join(shop.root, 'config.json') }, windowsHide: true });
  const closed = new Promise((resolve) => child.on('close', resolve));
  await new Promise((resolve) => setTimeout(resolve, 700));
  assert.equal(readFileSync(shop.at('cart.progress.md'), 'utf8'), '## 결정 기록\n');
  unlinkSync(lock);
  assert.equal(await closed, 0);
  assert.ok(readFileSync(shop.at('cart.progress.md'), 'utf8').includes('- 없음'));
});

// ---- 표시 구역 ----

const START = '<!-- decide:start — decide.mjs export 가 만든다. 직접 고치지 않는다 -->';
const END = '<!-- decide:end -->';
const RECORD = [
  '# cart 결정 기록', '',
  '- Q1 · 2026-01-02 14:03 — 쿠폰을 한 번에 여러 장 쓸 수 있나?',
  '- Q2 · 2026-01-02 14:04 · 상대 결제팀 — 환불 응답에 주문 번호를 넣어 주나?',
  '- D1 · 2026-01-02 14:05 · Q1 의 답 — 한 장만 쓴다',
  '- D2 · 2026-01-02 15:00 — 쿠폰 칸은 결제 화면에 둔다',
  '- Q3 · 2026-01-03 09:00 — 쿠폰 칸을 장바구니로 옮길까?',
  '- D3 · 2026-01-03 09:10 · Q3 의 답 · D2 대체 — 쿠폰 칸은 장바구니에 둔다',
  '- Q4 · 2026-01-03 09:20 — 배포해도 되나?', '',
].join('\n');
const ZONE = [
  START,
  '- D1 · 2026-01-02 — 한 장만 쓴다 (Q1: 쿠폰을 한 번에 여러 장 쓸 수 있나?)',
  '- D2 · 2026-01-02 — 쿠폰 칸은 결제 화면에 둔다 (D3 이 대체함)',
  '- D3 · 2026-01-03 — 쿠폰 칸은 장바구니에 둔다 (Q3: 쿠폰 칸을 장바구니로 옮길까?)',
  '- Q2 · 2026-01-02 — 환불 응답에 주문 번호를 넣어 주나? (결제팀의 답을 기다림)',
  '- Q4 · 2026-01-03 — 배포해도 되나? (사용자의 답을 기다림)',
  END,
];
const COUNT = '결정 3 (대체됨 1) · 열린 질문 2';
const oldTime = new Date(2020, 0, 1);

test('zoneLines: 결정 다음에 열린 질문. 기록이 없으면 「없음」, 답이면서 대체된 결정은 둘 다 적는다', () => {
  assert.deepEqual(zoneLines(parseDecisions(RECORD)), ZONE.slice(1, -1));
  assert.deepEqual(zoneLines(new Map()), ['- 없음']);
  const both = parseDecisions('- Q1 · 2026-01-02 09:00 — a\n- D1 · 2026-01-02 09:00 · Q1 의 답 — b\n- D2 · 2026-01-03 09:00 · D1 대체 — c\n');
  assert.equal(zoneLines(both)[0], '- D1 · 2026-01-02 — b (Q1: a) (D2 이 대체함)');
});

test('withZone: 짝이 맞지 않거나 둘 이상이면 거절한다. 줄 가운데의 표시는 구역이 아니다', () => {
  const doc = (...lines) => ['## 결정 기록', ...lines, ''].join('\n');
  for (const lines of [[START], [END], [START, END, START, END], [START, START, END], [END, START]]) {
    assert.throws(() => withZone(doc(...lines), ['- 없음']), /표시 구역이 하나가 아니다/, lines.join());
  }
  const quoted = [`- D1 · 2026-01-02 — \`${START}\` 줄을 쓴다`, `- D2 · 2026-01-02 — ${END} 도 쓴다`];
  const once = withZone(doc('', '옛 기록'), quoted);
  assert.equal(once, doc('', START, ...quoted, END, '', '옛 기록'));
  assert.equal(withZone(once, quoted), once);
  assert.equal(withZone('# x\n\n### 결정 기록\n', ['- 없음']), null);
  assert.equal(withZone('## 결정 기록', ['- 없음']), ['## 결정 기록', '', START, '- 없음', END].join('\n'));
});

test('withZone: 코드 블록에 예시로 적은 제목과 구역은 그대로 두고, 진짜 제목 아래에 넣는다', () => {
  for (const [open, close] of [['```md', '```'], ['~~~', '~~~~']]) {
    const example = ['# x', '', open, '## 결정 기록', '', START, '- D9 · 예시 줄', END, close, ''];
    const once = withZone([...example, '## 결정 기록', '', '옛 기록', ''].join('\r\n'), ['- 없음']);
    assert.equal(once, [...example, '## 결정 기록', '', START, '- 없음', END, '', '옛 기록', ''].join('\r\n'));
    assert.equal(withZone(once, ['- 없음']), once);
    assert.equal(withZone(example.join('\n'), ['- 없음']), null);
  }
});

test('실행: export 는 구역 밖의 바이트를 바꾸지 않고, 두 번째에는 파일을 쓰지 않는다 — BOM · CRLF · 옛 기록', () => {
  const shop = cartShop();
  write(shop.file, RECORD);
  const progress = shop.at('cart.progress.md');
  const before = '\uFEFF# cart — 진행 파일  \r\n\r\n## 결정 기록\r\n';
  const after = '\r\n- 2026-01-01 T1 — 손으로 쓴 옛 기록\r\n섞인 줄 끝\n\r\n## 막힘\r\n끝에 줄바꿈 없음';
  write(progress, before + after);
  const first = shop.run('export', 'cart');
  assert.equal(first.out, `바꿈: ${progress}\n${COUNT}\n`);
  assert.equal(first.rc, 0);
  assert.deepEqual(readFileSync(progress), Buffer.from(`${before}\r\n${ZONE.join('\r\n')}\r\n${after}`));

  utimesSync(progress, oldTime, oldTime);
  assert.equal(shop.run('export', 'cart').out, `그대로: ${progress}\n${COUNT}\n`);
  assert.equal(statSync(progress).mtimeMs, oldTime.getTime());

  shop.run('answer', 'cart', 'Q4', '한다'); // 구역만 다시 만든다
  assert.equal(shop.run('export', 'cart').out, `바꿈: ${progress}\n결정 4 (대체됨 1) · 열린 질문 1\n`);
  const text = readFileSync(progress, 'utf8');
  assert.ok(text.startsWith(`${before}\r\n${START}\r\n`));
  assert.ok(text.endsWith(`${END}\r\n${after}`));
});

test('실행: 결정 기록이 없는 트랙의 export 는 「없음」', () => {
  const shop = cartShop();
  assert.equal(shop.run('export', 'cart').out, `바꿈: ${shop.at('cart.progress.md')}\n결정 0 (대체됨 0) · 열린 질문 0\n`);
  assert.ok(readFileSync(shop.at('cart.progress.md'), 'utf8').includes(`${START}\n- 없음\n${END}`));
});

test('실행: 결정 기록이 없는데 표시 구역에 기록이 있으면 export 를 거절한다. 닫은 트랙의 사본을 비우지 않는다', () => {
  const shop = cartShop();
  const progress = write(shop.at('cart.progress.md'), `## 결정 기록\n\n${ZONE.join('\n')}\n`);
  exportRefuses(shop, 'cart', /^ERROR: .*cart\.progress\.md: 결정 기록이 없는데 표시 구역에 기록이 있다\. 이미 닫은 트랙인지 확인한다/, [progress]);
  write(progress, ['## 결정 기록', '', START, '', '- 없음', END, ''].join('\r\n'));
  assert.equal(shop.run('export', 'cart').rc, 0);
  write(progress, `## 결정 기록\n\n${ZONE.join('\n')}\n`);
  write(shop.file, '# cart 결정 기록\n'); // 파일이 있으면 그것이 원본이다
  assert.equal(shop.run('export', 'cart').rc, 0);
  assert.ok(readFileSync(progress, 'utf8').includes(`${START}\n- 없음\n${END}`));
  unlinkSync(shop.file);
  mkdirSync(shop.file); // 읽지 못한 기록을 없는 기록으로 보지 않는다
  exportRefuses(shop, 'cart', /EISDIR/, [progress]);
});

test('실행: 닫은 트랙에는 첫 기록도 적지 않는다. 새 기록이 생기면 다음 export 가 사본을 덮는다', () => {
  const shop = cartShop();
  const progress = write(shop.at('cart.progress.md'), `## 결정 기록\n\n${ZONE.join('\n')}\n`);
  const before = readFileSync(progress);
  for (const args of [['add', 'cart', 'x'], ['ask', 'cart', 'x']]) {
    refuses(shop, args, /^ERROR: .*cart\.progress\.md: 결정 기록이 없는데 표시 구역에 기록이 있다\. 이미 닫은 트랙인지 확인한다/);
    assert.deepEqual(readFileSync(progress), before);
    assert.deepEqual(readdirSync(shop.tracks), ['cart.progress.md']); // 기록도 잠금도 없다
  }
  write(shop.at('done/cart.decisions.md'), RECORD); // 같은 이름을 새 트랙이 다시 쓴다
  write(progress, ['## 결정 기록', '', START, '- 없음', END, ''].join('\n'));
  assert.equal(shop.run('add', 'cart', 'x').rc, 0);
  writeFileSync(progress, before);
  assert.equal(shop.run('ask', 'cart', 'y').rc, 0); // 기록이 이미 있으면 진행 파일을 보지 않는다
});

test('실행: 진행 파일을 하나로 정하지 못하거나 읽지 못하면 첫 기록을 막지 않는다. export 는 거절한다', () => {
  const shop = makeShop({ web: 'shop-web' });
  const closed = `${meta({ 브랜치: 'feat/x' })}\n## 결정 기록\n\n${ZONE.join('\n')}\n`;
  const setups = {
    none: () => {},
    two: (plans) => ['a', 'b'].forEach((name) => write(path.join(plans, `${name}.progress.md`), closed.replace('feat/x', 'feat/two'))),
    broken: (plans) => mkdirSync(path.join(plans, 'broken.progress.md'), { recursive: true }),
  };
  for (const [track, setup] of Object.entries(setups)) {
    setup(path.join(shop.worktree('shop-web', track, `feat/${track}`), 'docs', 'plans'));
    assert.equal(shop.run('add', track, 'x').rc, 0, track);
    exportRefuses(shop, track, /진행 파일이 하나가 아니다|읽지 못한 진행 파일이 있어/, []);
  }
});

/** 거절: export 가 어느 파일도 바꾸지 않는다. */
function exportRefuses(shop, track, why, files) {
  const before = files.map((f) => readFileSync(f));
  const { out, rc } = shop.run('export', track);
  assert.match(out, why);
  assert.equal(rc, 1);
  assert.deepEqual(files.map((f) => readFileSync(f)), before);
}

test('실행: export 거절 — 제목이 없다, 구역이 깨졌다, UTF-8 이 아니다, 진행 파일이 없다', () => {
  const shop = cartShop();
  const progress = shop.at('cart.progress.md');
  write(progress, '# cart\n');
  exportRefuses(shop, 'cart', /^ERROR: .*cart\.progress\.md: `## 결정 기록` 제목이 없다\n$/, [progress]);
  write(progress, `## 결정 기록\n\n${START}\n`);
  exportRefuses(shop, 'cart', /^ERROR: .*cart\.progress\.md: 표시 구역이 하나가 아니다/, [progress]);
  write(progress, Buffer.concat([Buffer.from('## 결정 기록\n\n'), Buffer.from([0xb0, 0xa1, 0x0a])])); // CP949 「가」
  exportRefuses(shop, 'cart', /UTF-8 파일이 아니다/, [progress]);
  write(shop.at('gone.decisions.md'), RECORD);
  exportRefuses(shop, 'gone', /진행 파일이 하나가 아니다\(0개\)/, []);
  mkdirSync(shop.at('gone.progress.md')); // 읽지 못한다
  exportRefuses(shop, 'gone', /읽지 못한 진행 파일이 있어 이 트랙의 것이 하나인지 모른다: .*gone\.progress\.md: EISDIR/, []);
});

const meta = (rows) => ['## 메타', '', '| 항목 | 값 |', '| - | - |', ...Object.entries(rows).map(([k, v]) => `| ${k} | ${v} |`), '', '## 결정 기록', ''].join('\n');

test('실행: 워크트리 트랙은 「브랜치」가 맞는 진행 파일만 고친다. 모든 쪽을 합쳐 하나여야 한다', () => {
  const shop = makeShop({ web: 'shop-web', api: 'shop-api' });
  const web = shop.worktree('shop-web', 'cart', 'feat/cart');
  const api = shop.worktree('shop-api', 'cart', 'feat/cart');
  const old = write(path.join(web, 'docs', 'plans', 'old.progress.md'), meta({ 브랜치: 'feat/old' }));
  const solo = write(shop.at('cart.progress.md'), meta({ 종류: '협의' })); // 워크트리가 있는 트랙은 이 파일을 쓰지 않는다
  write(shop.at('cart.decisions.md'), RECORD);
  exportRefuses(shop, 'cart', /진행 파일이 하나가 아니다\(0개\)/, [old, solo]);
  const mine = write(path.join(api, 'docs', 'plans', 'cart.progress.md'), meta({ 브랜치: '`feat/cart`' }));
  const broken = path.join(web, 'docs', 'plans', 'x.progress.md');
  mkdirSync(broken); // 이 트랙의 것일 수 있다
  exportRefuses(shop, 'cart', /읽지 못한 진행 파일이 있어/, [mine]);
  rmSync(broken, { recursive: true });
  const others = [old, solo].map((f) => readFileSync(f));
  assert.equal(shop.run('export', 'cart').out, `바꿈: ${mine}\n${COUNT}\n`);
  assert.ok(readFileSync(mine, 'utf8').includes(ZONE.join('\n')));
  assert.deepEqual([old, solo].map((f) => readFileSync(f)), others);
  const twin = write(path.join(web, 'docs', 'plans', 'cart.progress.md'), meta({ 브랜치: 'feat/cart' }));
  const { out, rc } = shop.run('export', 'cart');
  assert.match(out, /진행 파일이 하나가 아니다\(2개\)/);
  assert.ok(out.includes(mine) && out.includes(twin));
  assert.equal(rc, 1);
});

test('실행: 종류를 「메타」에 적은 기획 트랙도 기획 문서를 고친다. 문서는 진행 파일이 있는 워크트리에서 찾는다', () => {
  const shop = makeShop({ web: 'shop-web', api: 'shop-api' });
  const web = shop.worktree('shop-web', 'search', 'docs/search');
  const api = shop.worktree('shop-api', 'search', 'docs/search');
  write(shop.at('search.decisions.md'), RECORD);
  const [other, doc] = [web, api].map((dir) => write(path.join(dir, 'docs', 'plans', 'search.md'), `${START}\n${END}\n`));
  const progress = write(path.join(api, 'docs', 'plans', 'search.progress.md'), meta({ 브랜치: 'docs/search', 종류: '기획', '기획 문서': 'docs/plans/search.md' }));
  assert.equal(shop.run('export', 'search').out, `바꿈: ${progress}\n바꿈: ${doc}\n${COUNT}\n`);
  assert.equal(readFileSync(doc, 'utf8'), `${ZONE.join('\n')}\n`);
  assert.equal(readFileSync(other, 'utf8'), `${START}\n${END}\n`);
});

test('실행: 기획 문서가 레포 밖이거나 둘이거나, 닫은 트랙의 사본이면 거절한다', () => {
  const shop = makeShop({ web: 'shop-web' });
  const dir = shop.worktree('shop-web', 'plan-search', 'docs/plan-search');
  const zone = `${START}\n- 남의 줄\n${END}\n`;
  const outside = write(path.join(shop.root, 'other', 'note.md'), zone);
  const inside = write(path.join(dir, 'docs', 'plans', 'search.md'), zone);
  const second = write(path.join(dir, 'docs', 'plans', 'more.md'), zone);
  symlinkSync(path.join(shop.root, 'other'), path.join(dir, 'link'), 'junction');
  write(path.join(dir, 'docs', 'plans', 'search.progress.md'), `${meta({ 브랜치: 'docs/plan-search', '기획 문서': '없는.md' })}\n## 결정 기록\n\n${zone}`);
  refuses({ ...shop, file: shop.at('plan-search.decisions.md') }, ['add', 'plan-search', 'x'], /search\.progress\.md: 결정 기록이 없는데 표시 구역에 기록이 있다/); // 기획 문서를 못 읽어도 진행 파일의 사본은 지킨다
  const refusesDoc = (value, why) => {
    const progress = write(path.join(dir, 'docs', 'plans', 'search.progress.md'), meta({ 브랜치: 'docs/plan-search', '기획 문서': value }));
    exportRefuses(shop, 'plan-search', why, [progress, outside, inside, second]);
  };
  refusesDoc('`docs/plans/search.md`', /search\.md: 결정 기록이 없는데 표시 구역에 기록이 있다/);
  refuses({ ...shop, file: shop.at('plan-search.decisions.md') }, ['add', 'plan-search', 'x'], /search\.md: 결정 기록이 없는데 표시 구역에 기록이 있다/);
  write(shop.at('plan-search.decisions.md'), RECORD);
  for (const value of ['`../other/note.md`', '`link/note.md`']) refusesDoc(value, /^ERROR: 「메타」의 `기획 문서`: 레포 밖의 파일이다: .*note\.md\n$/);
  for (const value of ['`docs/plans/search.md` · `docs/plans/more.md`', 'docs/plans/search.md, docs/plans/more.md']) refusesDoc(value, /문서가 하나가 아니다: docs\/plans\/search\.md, docs\/plans\/more\.md\. 정본 하나만 적는다/);
  write(path.join(dir, 'docs', 'plans', 'search.progress.md'), meta({ 브랜치: 'docs/plan-search', '기획 문서': '`docs/plans/search.md` 의 `5. 결정` 절' }));
  assert.equal(shop.run('export', 'plan-search').rc, 0); // 파일이 아닌 백틱은 세지 않는다
  assert.ok(readFileSync(inside, 'utf8').startsWith(ZONE.join('\n')));
});

test('실행: 기획 트랙은 기획 문서의 구역도 고친다. 코드 트랙의 `기획 문서` 행이 가리키는 파일은 바꾸지 않는다', () => {
  const shop = makeShop({ web: 'shop-web' });
  const at = (suffix, branch, rows) => {
    const dir = shop.worktree('shop-web', suffix, branch);
    write(shop.at(`${suffix}.decisions.md`), RECORD);
    return {
      progress: write(path.join(dir, 'docs', 'plans', `${suffix}.progress.md`), meta({ 브랜치: branch, ...rows })),
      doc: write(path.join(dir, 'docs', 'plans', 'search.md'), `# 기획\n\n## 5. 결정\n\n${START}\n${END}\n`),
    };
  };
  const row = { '기획 문서': '`docs/plans/search.md` — 이 트랙의 정본' };
  const code = at('cart', 'feat/cart', row);
  const untouched = readFileSync(code.doc);
  assert.equal(shop.run('export', 'cart').out, `바꿈: ${code.progress}\n${COUNT}\n`);
  assert.deepEqual(readFileSync(code.doc), untouched);

  const plan = at('plan-search', 'docs/plan-search', row); // 종류는 폴더 접미사로 정해진다
  assert.equal(shop.run('export', 'plan-search').out, `바꿈: ${plan.progress}\n바꿈: ${plan.doc}\n${COUNT}\n`);
  assert.equal(readFileSync(plan.doc, 'utf8'), `# 기획\n\n## 5. 결정\n\n${ZONE.join('\n')}\n`);

  const table = write(plan.doc, '# 기획\n\n## 결정 기록\n\n| D번호 | 질문 |\n'); // 옛 결정 표를 쓰는 기획 문서
  assert.equal(shop.run('export', 'plan-search').out, `그대로: ${plan.progress}\n${COUNT}\n`);
  assert.equal(readFileSync(table, 'utf8'), '# 기획\n\n## 결정 기록\n\n| D번호 | 질문 |\n');

  // 기획 문서를 읽지 못하면 진행 파일도 쓰지 않는다
  unlinkSync(plan.doc);
  write(plan.progress, meta({ 브랜치: 'docs/plan-search', ...row }));
  exportRefuses(shop, 'plan-search', /^ERROR: 「메타」의 `기획 문서`: ENOENT.*search\.md/, [plan.progress]);
  write(plan.progress, meta({ 브랜치: 'docs/plan-search', '기획 문서': '없음' }));
  assert.equal(shop.run('export', 'plan-search').rc, 0);
});
````

### `skills/control-session/new-decisions.mjs`

설치 자리: ~/.claude/skills/control-session/new-decisions.mjs

```js
#!/usr/bin/env node
// UserPromptSubmit 훅: 지금 폴더의 트랙에 이 세션이 못 본 결정 기록이 있으면 그것만 출력한다. 출력은 대화에 들어간다.
// 어떤 오류가 나도 종료코드 0 이다. 2 는 사용자의 입력을 막는다. 까닭은 표준 오류에 쓴다.
// 입력할 때마다 돈다. 느려지지 않게 git 프로세스를 띄우지 않고 .git 파일을 읽는다.
import { appendFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseDecisions, recordLine } from './my-turn.mjs';
import { DECISIONS_END, suffixOf } from './pair-status.mjs';
import { isDirectRun, realOf } from './paths.mjs';
import { readWorkspaces, repoPaths, selectWorkspace, tracksDir } from './settings.mjs';
import { localMinute } from './track-state.mjs';

const MAX_SHOWN = 10;

// ---- 본 기록 ----

/** 세션이 본 번호를 적는 파일. 세션 id 가 파일 이름이므로 경로 기호가 든 값은 거절한다. */
function seenFile(workspaceName, session) {
  if (typeof session !== 'string' || !/^[A-Za-z0-9-]+$/.test(session)) throw new Error(`세션 id 의 꼴이 아니다: ${JSON.stringify(session)}`);
  return path.join(path.dirname(tracksDir(workspaceName)), 'seen', `${session}.jsonl`);
}

/** 이 세션이 그 트랙에서 본 것 -> { ids: 번호의 Set, started: 훅이 돈 적이 있다 }. 읽지 못하면 못 본 것으로 친다. 놓치는 것보다 한 번 더 보이는 것이 낫다. */
function readSeen(file, track) {
  const seen = { ids: new Set(), started: false };
  let text = '';
  try {
    text = readFileSync(file, 'utf8');
  } catch { /* 아직 없거나 읽지 못한다 */ }
  for (const line of text.split('\n')) {
    try {
      const entry = JSON.parse(line);
      if (entry.track !== track) continue;
      for (const id of entry.ids) seen.ids.add(id);
      if (entry.how === 'start') seen.started = true;
    } catch { /* 읽지 못하는 줄은 건너뛴다 */ }
  }
  return seen;
}

/** 본 번호를 한 줄 덧붙인다. how: start(이 트랙의 첫 실행) · new(그 뒤에 훅이 전함) · own(이 세션이 적음). */
export function markSeen({ workspaceName, session, track, how, ids }) {
  const file = seenFile(workspaceName, session);
  mkdirSync(path.dirname(file), { recursive: true });
  appendFileSync(file, `${JSON.stringify({ at: localMinute(new Date()), track, how, ids })}\n`);
}

// ---- 트랙 찾기 ----

/** folder 를 담은 워크트리 -> { dir, origin: 원본 레포 폴더 }. 원본 레포 안이거나 git 밖이면 null. */
function worktreeOf(folder) {
  for (let dir = realOf(folder); ; dir = path.dirname(dir)) {
    const dotGit = path.join(dir, '.git');
    const stat = statSync(dotGit, { throwIfNoEntry: false });
    if (stat) {
      const target = stat.isFile() && /^gitdir: (.+)/.exec(readFileSync(dotGit, 'utf8'))?.[1].trim();
      if (!target) return null;
      const gitDir = path.resolve(dir, target); // <원본>/.git/worktrees/<이름>
      const list = path.dirname(gitDir);
      if (path.basename(list) !== 'worktrees' || path.basename(path.dirname(list)) !== '.git') return null; // 서브모듈
      // git worktree list 는 여기에 적힌 경로를 보인다. 입력의 대소문자가 달라도 decide.mjs 와 같은 이름이 된다
      const listed = path.resolve(gitDir, readFileSync(path.join(gitDir, 'gitdir'), 'utf8').trim());
      return { dir: path.dirname(listed), origin: path.dirname(path.dirname(list)) };
    }
    if (path.dirname(dir) === dir) return null;
  }
}

/** folder 의 트랙 -> { track, workspaceName }, 트랙이 아니면 null. */
function trackAt(folder, workspaces) {
  const worktree = worktreeOf(folder);
  if (!worktree) return null;
  const workspace = selectWorkspace(workspaces, { cwd: worktree.dir });
  const origin = realOf(worktree.origin);
  if (!Object.values(repoPaths(workspace)).some((repo) => path.relative(realOf(repo), origin) === '')) return null;
  const track = suffixOf(worktree.dir, path.basename(origin));
  return track === '' ? null : { track, workspaceName: workspace.name };
}

/** folders 를 차례로 보고 처음 찾은 트랙, 없으면 null. 한 폴더의 오류가 다음 폴더를 막지 않는다. */
function findTrack(folders, workspaces) {
  let failed = null;
  for (const folder of folders.filter(Boolean)) {
    try {
      const found = trackAt(folder, workspaces);
      if (found) return found;
    } catch (err) {
      failed = err;
    }
  }
  if (failed) throw failed;
  return null;
}

// ---- 알리기 ----

/** 트랙의 결정 기록 -> Map, 파일이 없으면 빈 Map. 마지막 줄바꿈 뒤는 다른 프로세스가 쓰는 중인 줄이라 버린다. */
function readLog(file) {
  let text = '';
  try {
    text = readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  return parseDecisions(`${text.slice(0, Math.max(0, text.lastIndexOf('\n')))}\n`);
}

/** 못 본 기록 -> 출력할 줄들. 이미 답한 질문과 대체된 결정은 뺀다. 남는 것이 없으면 []. */
function noticeLines(log, unseen, track, file) {
  const live = unseen.filter((r) => !r.answeredBy && !r.replacedBy);
  if (live.length === 0) return [];
  const cut = Math.max(0, live.length - MAX_SHOWN);
  return [
    `결정 기록 · 트랙 ${track} · 이 창이 못 본 기록 ${live.length}개 — ${file.split(path.sep).join('/')}`,
    ...(cut > 0 ? [`앞의 ${cut}개는 줄였다. 위 파일에 있다`] : []),
    ...live.slice(cut).map((r) => recordLine(r) + (r.answers ? ` (${r.answers}: ${log.get(r.answers).text})` : '')),
  ];
}

function main() {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  if (input.agent_id) return; // 서브에이전트는 부모와 세션 id 가 같다. 여기서 본 것으로 적으면 부모 창이 놓친다
  const found = findTrack([process.env.CLAUDE_PROJECT_DIR, input.cwd], readWorkspaces());
  if (!found) return;
  const { track, workspaceName } = found;
  const session = input.session_id;
  const seen = readSeen(seenFile(workspaceName, session), track);
  const file = path.join(tracksDir(workspaceName), track + DECISIONS_END);
  const log = readLog(file);
  const unseen = [...log.values()].filter((r) => !seen.ids.has(r.id));
  if (unseen.length === 0 && seen.started) return;
  const lines = noticeLines(log, unseen, track, file);
  // 출력한 뒤에 적는다. 먼저 적고 출력이 실패하면 그 결정을 놓친다. writeFileSync 는 실패하면 바로 오류를 낸다
  if (lines.length > 0) writeFileSync(1, `${lines.join('\n')}\n`);
  markSeen({ workspaceName, session, track, how: seen.started ? 'new' : 'start', ids: unseen.map((r) => r.id) });
}

if (isDirectRun(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error(`new-decisions: ${err.message.replace(/\s+/g, ' ')}`);
  }
}
```

### `skills/control-session/new-decisions.test.mjs`

설치 자리: ~/.claude/skills/control-session/new-decisions.test.mjs

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 기대값은 docs/design-v2.md 「3. 새 결정 알림」에서 쓴다. 진짜 git 워크트리에서 훅과 decide.mjs 를 프로세스로 띄운다.

const HOOK = fileURLToPath(new URL('./new-decisions.mjs', import.meta.url));
const DECIDE = fileURLToPath(new URL('./decide.mjs', import.meta.url));

const tmp = mkdtempSync(path.join(os.tmpdir(), 'new-decisions-'));
test.after(() => rmSync(tmp, { recursive: true, force: true }));

const gitIn = (cwd, ...args) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args],
  { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });

function makeRepo(dir) {
  mkdirSync(dir, { recursive: true });
  gitIn(dir, 'init', '-q', '-b', 'develop');
  gitIn(dir, 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'init');
  return dir;
}

function makeWorktree(repo, dir) {
  gitIn(repo, 'worktree', 'add', '-q', '-b', `feat/${path.basename(dir)}`, dir);
  return dir;
}

// 레포와 워크트리는 모든 시험이 함께 쓴다. 기록 폴더는 시험마다 따로다.
const ROOT = path.join(tmp, 'ws');
const REPO = makeRepo(path.join(ROOT, 'shop-web'));
const CART = makeWorktree(REPO, path.join(ROOT, 'shop-web-cart'));
const ODD = makeWorktree(REPO, path.join(ROOT, 'pay-again')); // `shop-web-` 로 시작하지 않는다

let made = 0;
/** 기록 폴더가 빈 작업공간 shop. */
function makeShop() {
  const home = path.join(tmp, `home${made += 1}`);
  mkdirSync(path.join(home, 'shop', 'tracks'), { recursive: true });
  const config = path.join(home, 'config.json');
  writeFileSync(config, JSON.stringify({ workspaces: { shop: { root: ROOT, repos: [{ name: 'shop-web', side: 'web' }] } } }));
  const env = (session, project) => ({ ...process.env, SESSION_KIT_CONFIG: config, CLAUDE_CODE_SESSION_ID: session, CLAUDE_PROJECT_DIR: project });
  const file = path.join(home, 'shop', 'tracks', 'cart.decisions.md');
  const seenAt = (session) => path.join(home, 'shop', 'seen', `${session}.jsonl`);

  /** 창 session 에 사용자가 입력한다 -> { out, rc, err }. raw: 표준 입력 그대로. stdout: 표준 출력으로 줄 파일 번호. */
  const prompt = (session, { project = CART, cwd = project, input = {}, raw, stdout = 'pipe' } = {}) => {
    const stdin = raw ?? JSON.stringify({ session_id: session, transcript_path: 'x', cwd, permission_mode: 'default', hook_event_name: 'UserPromptSubmit', prompt: '이어서', ...input });
    const r = spawnSync(process.execPath, [HOOK], { cwd: tmp, env: env(undefined, project), input: stdin, stdio: ['pipe', stdout, 'pipe'], encoding: 'utf8', windowsHide: true });
    return { out: r.stdout, rc: r.status, err: r.stderr };
  };
  return {
    home,
    config,
    file,
    seenAt,
    prompt,
    /** 창 session 이 decide.mjs 를 돌린다. */
    decide: (session, ...args) => {
      const r = spawnSync(process.execPath, [DECIDE, ...args], { cwd: ROOT, env: env(session), encoding: 'utf8', windowsHide: true });
      assert.equal(r.status, 0, r.stdout + r.stderr);
    },
    /** 결정 기록에 줄을 그대로 덧붙인다. */
    record: (...lines) => appendFileSync(file, lines.map((l) => `${l}\n`).join('')),
    /** 입력 한 번에 보인 기록의 번호들. */
    shown: (session, options) => {
      const { out, rc, err } = prompt(session, options);
      assert.deepEqual([rc, err], [0, '']);
      return [...out.matchAll(/^- ([QD]\d+) /gm)].map((m) => m[1]);
    },
    /** 본 기록 파일의 줄들 -> [[트랙, 까닭, ...번호]]. */
    seen: (session) => readFileSync(seenAt(session), 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l)).map((e) => [e.track, e.how, ...e.ids]),
  };
}

// ---- 한 번만 보인다 ----

test('다른 창이 적은 결정은 다음 입력에 한 번만 보인다', () => {
  const shop = makeShop();
  assert.deepEqual(shop.shown('a'), []);
  shop.decide('b', 'add', 'cart', '쿠폰 칸은 장바구니에 둔다');
  const { out, rc } = shop.prompt('a');
  assert.equal(rc, 0);
  assert.match(out, /^- D1 · .* — 쿠폰 칸은 장바구니에 둔다$/m);
  assert.deepEqual(shop.prompt('a'), { out: '', rc: 0, err: '' });
  assert.deepEqual(shop.seen('a'), [['cart', 'start'], ['cart', 'new', 'D1']]); // 새 줄이 없는 입력은 적지 않는다
});

test('자기가 적은 질문 · 답 · 결정은 자기에게 안 보이고 다른 창에는 보인다', () => {
  const shop = makeShop();
  for (const session of ['a', 'b']) assert.deepEqual(shop.shown(session), []);
  shop.decide('a', 'ask', 'cart', '쿠폰을 여러 장 쓸 수 있나?');
  assert.deepEqual(shop.shown('a'), []);
  assert.deepEqual(shop.shown('b'), ['Q1']);
  shop.decide('a', 'answer', 'cart', 'Q1', '한 장만 쓴다');
  shop.decide('a', 'add', 'cart', '쿠폰 칸은 장바구니에 둔다');
  assert.deepEqual(shop.shown('a'), []);
  assert.deepEqual(shop.shown('b'), ['D1', 'D2']);
  assert.deepEqual(shop.seen('a'), [['cart', 'start'], ['cart', 'own', 'Q1'], ['cart', 'own', 'D1'], ['cart', 'own', 'D2']]);
});

test('번호로 센다: 남이 D4 를, 내가 D5 를 적으면 D4 만 보인다', () => {
  const shop = makeShop();
  shop.record(...[1, 2, 3].map((n) => `- D${n} · 2026-01-03 09:0${n} — 옛 결정 ${n}`));
  assert.deepEqual(shop.shown('a'), ['D1', 'D2', 'D3']);
  shop.decide('b', 'add', 'cart', '환불은 주문 화면에서 한다');
  shop.decide('a', 'add', 'cart', '쿠폰 칸은 장바구니에 둔다');
  assert.deepEqual(shop.shown('a'), ['D4']);
  assert.deepEqual(shop.shown('a'), []);
});

test('세션마다, 트랙마다 따로 센다. 새 세션의 첫 입력에는 유효한 기록이 모두 보인다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 결제 화면에 둔다', '- Q1 · 2026-01-03 09:02 — 환불은?');
  assert.deepEqual(shop.shown('a'), ['D1', 'Q1']);
  shop.record('- D2 · 2026-01-03 09:03 · D1 대체 — 장바구니에 둔다');
  assert.deepEqual(shop.shown('a'), ['D2']);
  assert.deepEqual(shop.shown('b'), ['Q1', 'D2']); // 대체된 D1 은 새 세션에도 안 보인다
  shop.decide('b', 'add', 'pay-again', '다시 결제한다');
  assert.deepEqual(shop.shown('a', { project: ODD }), ['D1']); // cart 의 D1 을 본 것과 섞지 않는다
});

test('결정 기록이 없을 때 시작한 세션에 뒤에 생긴 첫 기록은 new 다', () => {
  const shop = makeShop();
  assert.deepEqual(shop.prompt('a'), { out: '', rc: 0, err: '' });
  assert.deepEqual(shop.seen('a'), [['cart', 'start']]);
  shop.decide('b', 'ask', 'cart', '환불은?');
  assert.deepEqual(shop.shown('a'), ['Q1']);
  assert.deepEqual(shop.seen('a'), [['cart', 'start'], ['cart', 'new', 'Q1']]);
});

test('본 기록 파일의 읽지 못하는 줄은 건너뛰고 나머지를 센다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나', '- D2 · 2026-01-03 09:02 — 둘');
  mkdirSync(path.dirname(shop.seenAt('a')));
  writeFileSync(shop.seenAt('a'), ['{"at":"x","track":"cart","how":"start","ids":["D1"]}', 'null', '{"track":"cart"}', '{"at":"x","tr', ''].join('\n'));
  assert.deepEqual(shop.shown('a'), ['D2']);
});

// ---- 출력 ----

test('출력: 머리 줄과 기록 줄. 답에는 질문 본문을 붙이고, 답한 질문은 따로 보이지 않는다', () => {
  const shop = makeShop();
  shop.record('- Q1 · 2026-01-02 09:00 — 쿠폰을 여러 장 쓸 수 있나?', '- D1 · 2026-01-02 09:10 · Q1 의 답 — 한 장만 쓴다', '- D2 · 2026-01-02 09:20 — 쿠폰 칸은 결제 화면에 둔다');
  assert.deepEqual(shop.shown('a'), ['D1', 'D2']);
  shop.record(
    '- Q3 · 2026-01-03 09:00 — 쿠폰 칸을 어디에 두나?',
    '- D3 · 2026-01-03 09:10 · Q3 의 답 · D2 대체 — 쿠폰 칸은 장바구니에 둔다',
    '- Q4 · 2026-01-03 09:12 · 상대 결제팀 — 환불 응답에 주문 번호를 넣어 주나?',
  );
  assert.equal(shop.prompt('a').out, [
    `결정 기록 · 트랙 cart · 이 창이 못 본 기록 2개 — ${shop.file.replace(/\\/g, '/')}`,
    '- D3 · 2026-01-03 09:10 · Q3 의 답 · D2 대체 — 쿠폰 칸은 장바구니에 둔다 (Q3: 쿠폰 칸을 어디에 두나?)',
    '- Q4 · 2026-01-03 09:12 · 상대 결제팀 — 환불 응답에 주문 번호를 넣어 주나?',
    '',
  ].join('\n'));
  assert.deepEqual(shop.seen('a').at(-1), ['cart', 'new', 'Q3', 'D3', 'Q4']); // 뺀 질문도 본 것이다
});

test('출력: 10개가 넘으면 최근 10개와 줄인 수. 줄인 것도 본 것이다', () => {
  const shop = makeShop();
  const lines = Array.from({ length: 12 }, (_, i) => `- D${i + 1} · 2026-01-03 09:00 — 결정 ${i + 1}`);
  shop.record(...lines.slice(0, 10));
  assert.deepEqual(shop.prompt('a').out.split('\n').slice(1), [...lines.slice(0, 10), '']); // 딱 10개는 줄이지 않는다
  shop.record(...lines.slice(10));
  const [head, cut, ...rest] = shop.prompt('b').out.split('\n');
  assert.match(head, / 12개 /);
  assert.match(cut, /^앞의 2개는 /);
  assert.deepEqual(rest, [...lines.slice(2), '']);
  assert.deepEqual(shop.shown('b'), []);
});

test('쓰는 중인 마지막 줄은 다 적힌 뒤에 보인다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나');
  appendFileSync(shop.file, '- D2 · 2026-01-03 09:02 — 쿠폰 칸은');
  assert.deepEqual(shop.shown('a'), ['D1']);
  appendFileSync(shop.file, ' 장바구니에 둔다\n');
  assert.match(shop.prompt('a').out, /^- D2 · 2026-01-03 09:02 — 쿠폰 칸은 장바구니에 둔다$/m);
});

test('출력하지 못한 결정은 본 것으로 적지 않는다. 다음 입력에 보인다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나');
  const readOnly = openSync(shop.file, 'r');
  const { rc, err } = shop.prompt('a', { stdout: readOnly });
  closeSync(readOnly);
  assert.equal(rc, 0);
  assert.notEqual(err, '');
  assert.equal(existsSync(shop.seenAt('a')), false);
  assert.deepEqual(shop.shown('a'), ['D1']);
});

// ---- 트랙 찾기 ----

test('하위 폴더에서도 찾고, 세션을 연 폴더를 지금 폴더보다 먼저 본다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나');
  const deep = path.join(CART, 'src', 'pages');
  mkdirSync(deep, { recursive: true });
  const places = [
    { project: deep },
    { project: CART, cwd: REPO }, // 원본 폴더로 옮겨 갔다
    { project: CART, cwd: ODD }, // 다른 트랙으로 옮겨 갔다
    { project: REPO, cwd: deep }, // 원본에서 연 창이 워크트리로 들어갔다
    { project: tmp, cwd: CART }, // 작업공간 밖에서 연 창
    { project: undefined, cwd: CART },
  ];
  places.forEach((place, i) => assert.deepEqual(shop.shown(`s${i}`, place), ['D1'], JSON.stringify(place)));
});

test('트랙 이름이 decide.mjs 가 받는 이름과 같다', () => {
  const shop = makeShop();
  const inner = makeWorktree(REPO, path.join(ROOT, 'more', 'shop-web-order')); // 원본 옆이 아니다
  for (const [track, dir] of [['cart', CART], ['pay-again', ODD], ['order', inner]]) {
    shop.decide('b', 'add', track, `${track} 의 결정`);
    assert.match(shop.prompt('a', { project: dir }).out, new RegExp(`^결정 기록 · 트랙 ${track} · [^]*\\n- D1 · .* — ${track} 의 결정\\n$`));
  }
  if (process.platform === 'win32') assert.deepEqual(shop.shown('c', { project: CART.toUpperCase() }), ['D1']); // 대소문자를 다르게 친 경로
});

test('.git 파일의 경로가 상대 경로여도 찾는다', () => {
  const shop = makeShop();
  const dir = makeWorktree(REPO, path.join(ROOT, 'shop-web-near'));
  const gitDir = path.join(REPO, '.git', 'worktrees', 'shop-web-near');
  shop.decide('b', 'add', 'near', '하나');
  unlinkSync(path.join(dir, '.git')); // Windows 의 git 은 이 파일을 숨긴다. 숨긴 파일은 덮어쓰지 못한다
  writeFileSync(path.join(dir, '.git'), 'gitdir: ../shop-web/.git/worktrees/shop-web-near\n'); // git 의 worktree.useRelativePaths 가 쓰는 꼴
  writeFileSync(path.join(gitDir, 'gitdir'), '../../../../shop-web-near/.git\n');
  assert.deepEqual(shop.shown('a', { project: dir }), ['D1']);
});

// ---- 조용히 넘어간다 ----

/** 종료코드 0, 표준 출력 없음. 표준 오류는 많아야 한 줄이다. */
function silent(result, what) {
  assert.deepEqual([result.rc, result.out], [0, ''], what);
  assert.match(result.err, /^(?:.+\n)?$/, what);
  return result.err;
}

test('트랙이 아닌 폴더에서는 아무것도 하지 않는다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나');
  const outside = makeWorktree(makeRepo(path.join(tmp, 'far', 'shop-web')), path.join(tmp, 'far', 'shop-web-cart'));
  const stranger = makeWorktree(makeRepo(path.join(ROOT, 'other')), path.join(ROOT, 'other-cart'));
  const sub = path.join(ROOT, 'sub-cart');
  mkdirSync(sub);
  writeFileSync(path.join(sub, '.git'), 'gitdir: ../shop-web/.git/modules/sub-cart\n');
  for (const project of [REPO, ROOT, tmp, outside, stranger, sub, path.join(tmp, '없는 폴더')]) silent(shop.prompt('a', { project }), project);
  assert.equal(existsSync(path.dirname(shop.seenAt('a'))), false);
  assert.deepEqual(shop.shown('a'), ['D1']);
});

test('설정 파일이 없거나 깨졌으면 까닭만 표준 오류에 쓴다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나');
  writeFileSync(shop.config, '{ "workspaces": ');
  assert.match(silent(shop.prompt('a')), /config\.json/);
  unlinkSync(shop.config);
  assert.match(silent(shop.prompt('a')), /config\.json/);
});

test('입력이 JSON 이 아니거나 세션 id 를 파일 이름으로 쓸 수 없으면 아무것도 적지 않는다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나');
  for (const raw of ['', '이어서', 'null']) assert.notEqual(silent(shop.prompt('a', { raw }), raw), '');
  for (const session_id of ['../x', '', undefined, 7]) assert.notEqual(silent(shop.prompt('a', { input: { session_id } }), String(session_id)), '');
  assert.equal(existsSync(path.join(shop.home, 'shop', 'x.jsonl')), false);
  assert.equal(existsSync(path.dirname(shop.seenAt('a'))), false);
});

test('결정 기록의 꼴이 틀리면 넘어가고, 고친 뒤에 보인다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나', '손으로 적은 줄');
  assert.match(silent(shop.prompt('a')), /2번째 줄/);
  assert.equal(existsSync(shop.seenAt('a')), false);
  writeFileSync(shop.file, '- D1 · 2026-01-03 09:01 — 하나\n');
  assert.deepEqual(shop.shown('a'), ['D1']);
});

test('서브에이전트에서는 보이지도 본 것으로 적지도 않는다. 부모 창이 그 결정을 본다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나');
  assert.deepEqual(shop.prompt('a', { input: { agent_id: 'agent-1' } }), { out: '', rc: 0, err: '' });
  assert.equal(existsSync(shop.seenAt('a')), false);
  assert.deepEqual(shop.shown('a'), ['D1']);
});

test('본 기록 폴더를 만들 수 없으면: 결정이 없으면 조용하고, 있으면 보인다', () => {
  const shop = makeShop();
  writeFileSync(path.join(shop.home, 'shop', 'seen'), '폴더 자리의 파일');
  assert.notEqual(silent(shop.prompt('a')), '');
  shop.record('- D1 · 2026-01-03 09:01 — 하나');
  for (let i = 0; i < 2; i += 1) { // 본 것으로 적지 못하므로 되풀이해 보인다
    const { out, rc } = shop.prompt('a');
    assert.equal(rc, 0);
    assert.match(out, /^- D1 · 2026-01-03 09:01 — 하나$/m);
  }
});
```

### `skills/control-session/session-kit.config.example.json`

설치 자리: ~/.claude/skills/control-session/session-kit.config.example.json

```json
{
  "workspaces": {
    "myapp": {
      "root": "C:/work",
      "repos": [
        { "name": "myapp-web", "side": "web" },
        { "name": "myapp-api", "side": "api" }
      ],
      "homeRepo": "myapp-api",
      "baseBranch": "develop",
      "deployBranches": ["stage", "production"],
      "streams": [{ "id": "orders", "title": "주문" }],
      "riskCommand": null
    },
    "personal": { "root": "C:/personal", "repos": [] }
  }
}
```

### `skills/control-session/track-board.mjs`

설치 자리: ~/.claude/skills/control-session/track-board.mjs

```js
#!/usr/bin/env node
// 트랙 현황판: 워크트리마다 한 줄(레포가 여럿이면 쪽마다 한 줄)에 herdr 탭 이름 · 시작 · 푸시 · MR · 상태를 보인다.
// 표 앞에 사용자가 할 일(「내 차례」)을 보인다. 그 규칙은 my-turn.mjs 에 있다.
// Read-only: local git through pair-status (no fetch), `herdr tab list` / `herdr agent list`,
// and one optional MR source: GitLab GET through `glab api`, or GitHub GET through the built-in fetch.
// Exception: `--open` creates or focuses a herdr tab and starts the watch in it.
// Pure functions are exported; git, herdr, glab, network and file-system calls live in the outer layer only.
//
// 작업공간은 pair-status.mjs 와 같은 방법으로 고른다(settings.mjs). 여기서만 읽는 작업공간의 선택 키:
//   "gitlab": { "host": "<gitlab host>", "projects": { "<side>": <id>, ... } }
//   "github": { "repos": { "<side>": "<owner>/<repo>", ... } }
// 쪽마다 값이 하나씩 있어야 한다. Set at most one of gitlab / github; neither -> MR cells stay ?.
// GitHub token: env GITHUB_TOKEN (optional). Without it the calls are unauthenticated (public repos only).
import { execFile } from 'node:child_process';
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { myTurn, turnLines } from './my-turn.mjs';
import { collectRows, errorLines, turnState, upstreamText } from './pair-status.mjs';
import { isDirectRun } from './paths.mjs';
import { baseBranchOf, loadWorkspace, noRepoLine, repoPaths, takeWorkspaceArg } from './settings.mjs';
import { arrangeTracks, git, isMissing, judgeState, localDay, pad2, soloStateText, STATE, stateText } from './track-state.mjs';

const MR_INTERVAL_MS = 60 * 1000;
// GitHub allows 60 unauthenticated requests per hour per IP. Two repos every 5 minutes use 24 of them.
// 레포가 더 많으면 그만큼 간격을 늘려 시간당 24회를 지킨다(mrIntervalMs).
const GITHUB_ANON_INTERVAL_MS = 5 * 60 * 1000;
const GITHUB_API = 'https://api.github.com';
const DEFAULT_WATCH_SEC = 15;
const RUN_TIMEOUT_MS = 20 * 1000;
const OPEN_WAIT_MS = 15 * 1000;

const TURN_MAX = 7;

const MR_OPEN = 'MR 열림';
export const HEADER = ['탭 이름', '트랙', '레포', '브랜치', '시작', '커밋/푸시', 'MR', '상태'];

// ---- settings ----

const OWNER_REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

/**
 * 작업공간 -> { baseBranch, gitlab, github }. gitlab and github are null when the key is absent.
 * A malformed `gitlab` or `github` key is an error, so a typo does not hide every MR. Both keys set is an error.
 */
export function boardSettings(workspace) {
  const { gitlab: g, github: h } = workspace;
  const sides = workspace.repos.map((r) => r.side);
  const absent = (v) => v === undefined || v === null;
  if (!absent(g) && !absent(h)) throw new Error('settings: set "gitlab" or "github", not both');
  let gitlab = null;
  if (!absent(g)) {
    const has = (v) => (typeof v === 'string' && v !== '') || Number.isInteger(v);
    if (!has(g.host) || !g.projects || !sides.every((s) => has(g.projects[s]))) {
      throw new Error(`settings gitlab: needs "host" and "projects" with an id for each side: ${sides.join(', ')}`);
    }
    gitlab = { host: g.host, projects: Object.fromEntries(sides.map((s) => [s, String(g.projects[s])])) };
  }
  let github = null;
  if (!absent(h)) {
    if (!h.repos || !sides.every((s) => OWNER_REPO.test(h.repos[s]))) {
      throw new Error(`settings github: needs "repos" with "<owner>/<repo>" for each side: ${sides.join(', ')}`);
    }
    github = { repos: Object.fromEntries(sides.map((s) => [s, h.repos[s]])) };
  }
  return { baseBranch: baseBranchOf(workspace), gitlab, github };
}

/** GitLab API path tail: MRs to the base branch, latest updated first, first page only. */
export function mrQuery(baseBranch) {
  return `merge_requests?state=all&target_branch=${encodeURIComponent(baseBranch)}&order_by=updated_at&per_page=100`;
}

/** GitHub API path tail: PRs to the base branch, latest updated first, first page only. */
export function prQuery(baseBranch) {
  return `pulls?state=all&base=${encodeURIComponent(baseBranch)}&sort=updated&direction=desc&per_page=100`;
}

/** GitHub request headers. Authorization only when a token is given. */
export function githubHeaders(token) {
  return {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'session-kit-track-board',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/** Milliseconds between MR reads: longer for GitHub without a token, so the hourly limit is not used up. */
export function mrIntervalMs(settings, token) {
  if (!settings.github || token) return MR_INTERVAL_MS;
  return GITHUB_ANON_INTERVAL_MS * Math.max(1, Object.keys(settings.github.repos).length / 2);
}

/**
 * GitHub PR list -> the MR shape that pickMr, mrCell and judgeStatus read; null when it is not a list.
 * state: merged_at set -> merged, open -> opened, else closed. sha: the PR head commit.
 * A PR from a fork gets no source_branch, so a fork branch with the same name never matches a local branch.
 */
export function fromGithubPulls(list) {
  if (!Array.isArray(list)) return null;
  return list.map((p) => {
    const sameRepo = Boolean(p.head && p.head.repo && p.base && p.base.repo && p.head.repo.full_name === p.base.repo.full_name);
    return {
      iid: p.number,
      mark: '#',
      state: p.merged_at ? 'merged' : p.state === 'open' ? 'opened' : 'closed',
      sha: p.head ? p.head.sha : null,
      source_branch: sameRepo ? p.head.ref : null,
      target_branch: p.base ? p.base.ref : null,
      updated_at: p.updated_at,
    };
  });
}

// ---- herdr tab label ----

/** Path -> compare key: `\\?\` prefix dropped, backslashes to slashes, trailing slash dropped, lower case. */
export function normPath(p) {
  return String(p).replace(/^(\\\\|\/\/)\?(\\|\/)/, '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
}

/**
 * `herdr tab list` and `herdr agent list` stdout -> Map(normPath(agent cwd) -> [tab label, ...]).
 * The agent row gives cwd and tab_id; the tab row with that tab_id gives the label. One tab is listed once per path.
 * Returns null when either text is not herdr list JSON.
 */
export function tabLabelsByPath(tabText, agentText) {
  let tabs;
  let agents;
  try {
    tabs = JSON.parse(tabText).result.tabs;
    agents = JSON.parse(agentText).result.agents;
  } catch {
    return null;
  }
  if (!Array.isArray(tabs) || !Array.isArray(agents)) return null;
  const labelOf = new Map(tabs.map((t) => [t.tab_id, t.label]));
  const seen = new Map();
  for (const a of agents) {
    if (!a.cwd || !labelOf.has(a.tab_id)) continue;
    const key = normPath(a.cwd);
    if (!seen.has(key)) seen.set(key, new Map());
    seen.get(key).set(a.tab_id, labelOf.get(a.tab_id));
  }
  return new Map([...seen].map(([key, byTab]) => [key, [...byTab.values()]]));
}

/** Tab cell of one worktree path. '-' when herdr was not read (null) or no session runs in that path. */
export function tabCell(labels, wtPath) {
  const list = labels && labels.get(normPath(wtPath));
  return list ? list.join(',') : '-';
}

// ---- start time ----

const validDate = (d) => d instanceof Date && d.getTime() > 0;

/** Local time as `MM-DD HH:mm`. */
export function formatTime(d) {
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** `git reflog show --date=unix --format=%gd <ref>` -> Date of the last (oldest) entry, or null. */
export function parseReflogOldest(text) {
  const lines = String(text).split(/\r?\n/).filter((l) => l.trim() !== '');
  const m = lines.length ? /@\{(\d+)\}\s*$/.exec(lines[lines.length - 1]) : null;
  return m ? new Date(Number(m[1]) * 1000) : null;
}

/**
 * Start cell. Original folder (root) -> '-'. Else the worktree admin folder birthtime,
 * else the oldest reflog entry of the branch, else '-'.
 */
export function startCell({ root, adminBirth, reflogOldest }) {
  if (root) return '-';
  if (validDate(adminBirth)) return formatTime(adminBirth);
  if (validDate(reflogOldest)) return formatTime(reflogOldest);
  return '-';
}

// ---- MR, status ----

/**
 * MR list (GitLab, or GitHub through fromGithubPulls) -> the latest MR (updated_at, then iid) from `branch` to `base`.
 * null when there is none or no branch; undefined when the list is unknown (null: the MR source failed or is not set).
 */
export function pickMr(mrs, branch, base = baseBranchOf({})) {
  if (!branch) return null;
  if (!Array.isArray(mrs)) return undefined;
  const mine = mrs.filter((m) => m.source_branch === branch && m.target_branch === base);
  mine.sort((a, b) => (a.updated_at === b.updated_at ? b.iid - a.iid : a.updated_at < b.updated_at ? 1 : -1));
  return mine[0] || null;
}

/** MR cell: '?' unknown, '-' none, else `!<iid> <state>` (GitLab) or `#<number> <state>` (GitHub). */
export function mrCell(mr) {
  if (mr === undefined) return '?';
  if (mr === null) return '-';
  return `${mr.mark || '!'}${mr.iid} ${mr.state}`;
}

const isMergedMr = (mr, side) => Boolean(mr) && mr.state === 'merged' && mr.sha === side.head;

/**
 * 한 쪽의 상태 단어: judgeState 의 상태에 MR 을 겹친 것이다. origin 은 judgeState 의 facts 다.
 * 병합된 MR 의 sha 가 브랜치 끝이면 병합됨이다. 커밋을 합쳐서(squash) 병합하면 git 만으로는 알 수 없다.
 * 열린 MR 은 상태가 푸시됨이나 진행일 때만 보인다.
 */
export function judgeStatus(side, origin, mr) {
  if (isMergedMr(mr, side)) return STATE.merged;
  const state = judgeState(side, origin);
  return mr && mr.state === 'opened' && [STATE.pushed, STATE.doing].includes(state) ? MR_OPEN : state;
}

/** collectRows 의 결과 -> myTurn 의 결과. 병합된 MR 만 상태에 겹친다. MR 이 열려 있어도 보내지 않은 변경이 있으면 진행이다. */
export function boardTurn(data, { mrs, baseBranch, today }) {
  const stateOf = (side, repo) => (isMergedMr(pickMr(mrs[repo], side.branch, baseBranch), side) ? STATE.merged : turnState(side));
  return myTurn(data, { today, stateOf });
}

// ---- table ----

const WIDE = /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]|\p{Emoji_Presentation}/u;

/** Terminal columns of a string: East Asian wide characters and emoji take 2. */
export function displayWidth(s) {
  let w = 0;
  for (const ch of String(s)) w += WIDE.test(ch) ? 2 : 1;
  return w;
}

/** 터미널 폭에 맞춰 자르고 `…` 을 붙인다. */
export function clip(line, columns) {
  if (displayWidth(line) <= columns) return line;
  let out = '';
  for (const ch of line) {
    if (displayWidth(out + ch) >= columns) break;
    out += ch;
  }
  return `${out}…`;
}

/** 표 앞에 놓을 「내 차례」 줄들. 한 번만 실행할 때는 줄이지도 자르지도 않는다. columns: 터미널 폭, 모르면 undefined. */
export function boardTurnLines(turn, { failed, watch, columns }) {
  if (!watch) return turnLines(turn, { failed });
  const lines = turnLines(turn, { failed, max: TURN_MAX });
  return columns ? lines.map((line) => clip(line, columns)) : lines;
}

/**
 * 원본 폴더의 상태 단어. 트랙이 아니라 git 으로 병합을 판정하지 않는다.
 * origin = { sha, ahead }: origin/<브랜치> 의 끝과, 그것보다 앞선 로컬 커밋 수. 읽지 못했으면 null.
 */
function rootStatus(side, origin, mr) {
  if (isMergedMr(mr, side)) return STATE.merged;
  if (mr && mr.state === 'opened') return MR_OPEN;
  if (!origin) return STATE.unknown;
  return origin.sha && origin.ahead === 0 ? STATE.pushed : STATE.doing;
}

function stateCell(row, side, origin, mr) {
  if (isMissing(side)) return '-';
  if (row.suffix === '') return rootStatus(side, origin, mr);
  return stateText(judgeStatus(side, origin || { unknown: true }, mr), side);
}

/**
 * pair-status 행 + facts -> 표의 줄(칸은 HEADER 순서). 쪽은 설정 순서이고 없는 쪽은 건너뛴다.
 * 트랙은 가닥 순서로 놓는다. 워크트리가 없는 트랙은 한 줄이다.
 * facts = { tabs: Map|null, mrs: { <쪽>: MR 목록 | null }, sides: Map(path -> { origin, start }), baseBranch, solos, streams }.
 * origin 은 트랙이면 judgeState 의 facts, 원본 폴더면 rootStatus 의 origin 이다.
 */
export function boardLines(rows, facts) {
  const sideLines = (row) => Object.entries(row.sides).filter(([, side]) => side).map(([repo, side]) => {
    const f = facts.sides.get(side.path) || {};
    const missing = isMissing(side);
    const mr = missing ? null : pickMr(facts.mrs[repo], side.branch, facts.baseBranch);
    return [
      tabCell(facts.tabs, side.path),
      row.suffix === '' ? '(root)' : row.suffix,
      repo,
      side.branch || `(detached ${String(side.head || '').slice(0, 7)})`,
      f.start || '-',
      missing ? 'MISSING' : upstreamText(side),
      mrCell(mr),
      stateCell(row, side, f.origin, mr),
    ];
  });
  const { roots, groups } = arrangeTracks(rows, facts.solos || [], facts.streams);
  return [...roots, ...groups.flatMap((g) => g.items)]
    .flatMap((item) => (item.sides ? sideLines(item) : [['-', item.name, '-', '-', '-', '-', '-', soloStateText(item)]]));
}

/** Header + separator + lines, columns padded by display width and joined by two spaces. */
export function renderTable(header, lines) {
  const all = [header, ...lines];
  const widths = header.map((_, i) => Math.max(...all.map((l) => displayWidth(l[i]))));
  const fmt = (cells) => cells.map((c, i) => (i === cells.length - 1 ? c : c + ' '.repeat(widths[i] - displayWidth(c))))
    .join('  ').trimEnd();
  return [fmt(header), widths.map((w) => '-'.repeat(w)).join('  '), ...lines.map(fmt)].join('\n');
}

/** Local time as `HH:MM:SS`. */
export function formatClock(d) {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

/**
 * Head line above the table (ASCII only), so a redraw shows even when no cell changed.
 * refreshed: Date of this frame. watchSec: null for one run. source: 'gitlab', 'github', or null when none is set (then only `-`).
 * mrAt: Date of the last MR read, null before any or when not set. mrFailed: 마지막 읽기가 실패한 쪽 이름들.
 * Example: `track-board | refreshed 17:42:15 | every 15s | gitlab 17:41:30 FAILED(api)`.
 */
export function headLine({ refreshed, watchSec, source, mrAt, mrFailed }) {
  const every = watchSec === null ? 'once' : `every ${watchSec}s`;
  let read = '-';
  if (mrAt) read = formatClock(mrAt) + (mrFailed.length ? ` FAILED(${mrFailed.join(',')})` : '');
  const mr = source ? `${source} ${read}` : '-';
  return `track-board | refreshed ${formatClock(refreshed)} | ${every} | ${mr}`;
}

/**
 * CLI args(`--workspace` 를 뗀 것) -> { watchSec }: null for one run, seconds for `--watch [sec]` (default 15); or { open: true } for `--open`.
 * Throws on anything else.
 */
export function parseArgs(argv) {
  if (argv.length === 0) return { watchSec: null };
  if (argv[0] === '--open' && argv.length === 1) return { open: true };
  if (argv[0] === '--watch' && argv.length <= 2) {
    if (argv.length === 1) return { watchSec: DEFAULT_WATCH_SEC };
    if (/^[1-9]\d*$/.test(argv[1])) return { watchSec: Number(argv[1]) };
  }
  throw new Error(`usage: track-board.mjs [--watch [seconds] | --open] [--workspace <name>] (got: ${argv.join(' ')})`);
}

// ---- --open: the board pane ----

export const BOARD_TAB = '현황 칸';

/** Process table rows { pid, ppid, name, cmdline } below `rootPid`, nearest first. The root is not included. */
export function descendants(procs, rootPid) {
  const found = [];
  const seen = new Set([rootPid]);
  for (let level = [rootPid]; level.length;) {
    const next = procs.filter((p) => level.includes(p.ppid) && !seen.has(p.pid));
    next.forEach((p) => seen.add(p.pid));
    found.push(...next);
    level = next.map((p) => p.pid);
  }
  return found;
}

const NAME_ARG = String.raw`--workspace\s+(?:"([^"]*)"|(\S+))`;
const WATCH = new RegExp(String.raw`(?:^|[\s"'\\/])track-board\.mjs["']?(?:\s+${NAME_ARG})?\s+--watch(?:\s|$)`);

/** 이 작업공간의 watch 면 true. 손으로 띄워 이름이 없는 watch 는 어느 작업공간인지 알 수 없어 맞는 것으로 본다. */
function isWatch(p, workspaceName) {
  const cmdline = p.cmdline || '';
  if (!/^node(\.exe)?$/i.test(p.name) || !WATCH.test(cmdline)) return false;
  const named = new RegExp(String.raw`\s${NAME_ARG}`).exec(cmdline);
  return !named || (named[1] ?? named[2]) === workspaceName;
}

/**
 * herdr panes -> what `--open` does. pane = { paneId, tabId, label (of its tab), agent (a coding agent holds it), procs (below its shell) }.
 * A pane whose shell runs the watch -> focus, whatever its tab is called. Else an idle shell in a BOARD_TAB tab -> rerun. Else create.
 * An agent's pane is never the board: a watch below it runs in the background, not on screen.
 */
export function planOpen(panes, workspaceName) {
  const shells = panes.filter((p) => !p.agent);
  const live = shells.find((p) => p.procs.some((proc) => isWatch(proc, workspaceName)));
  if (live) return { action: 'focus', tabId: live.tabId };
  const idle = shells.find((p) => p.label === BOARD_TAB && p.procs.length === 0);
  if (idle) return { action: 'rerun', tabId: idle.tabId, paneId: idle.paneId };
  return { action: 'create' };
}

/**
 * 새 현황 칸 탭을 둘 herdr workspace id: 원본 레포 폴더의 것을 설정 순서로 찾고, 없으면 null. repos = { <쪽>: 원본 폴더 }.
 * A track's own workspace is not used: it is closed together with its worktree, and the board would close with it.
 */
export function pickWorkspace(workspaces, repos) {
  for (const root of Object.values(repos)) {
    const hit = workspaces.find((w) => w.worktree && normPath(w.worktree.checkout_path) === normPath(root));
    if (hit) return hit.workspace_id;
  }
  return null;
}

/** Command line for the pane shell. This form reads the same in PowerShell and bash. 이름을 넘겨 부른 쪽과 같은 작업공간을 띄운다. */
export function boardCommand(cwd, script, workspaceName) {
  return `cd "${cwd}"; node "${script}" --watch --workspace "${workspaceName}"`;
}

// ---- thin I/O layer ----

function run(cmd, args, env) {
  return new Promise((resolve, reject) => {
    // timeout: a hung herdr or glab must not stop the watch loop; the call then counts as failed.
    execFile(cmd, args, { windowsHide: true, timeout: RUN_TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024, env: env || process.env }, (err, stdout) => {
      if (err) reject(err);
      else resolve(stdout);
    });
  });
}

async function readTabs() {
  try {
    const [tabText, agentText] = await Promise.all([run('herdr', ['tab', 'list']), run('herdr', ['agent', 'list'])]);
    return tabLabelsByPath(tabText, agentText);
  } catch {
    return null;
  }
}

async function readMrs(host, project, query) {
  try {
    const list = JSON.parse(await run('glab', ['api', `projects/${project}/${query}`], { ...process.env, GITLAB_HOST: host }));
    return Array.isArray(list) ? list : null;
  } catch {
    return null;
  }
}

// The token goes only into the request header. Errors are not printed, so it cannot reach the screen.
async function readPulls(repo, query, token) {
  try {
    const res = await fetch(`${GITHUB_API}/repos/${repo}/${query}`, {
      headers: githubHeaders(token), signal: AbortSignal.timeout(RUN_TIMEOUT_MS),
    });
    return res.ok ? fromGithubPulls(await res.json()) : null;
  } catch {
    return null;
  }
}

/** 설정한 MR 원천에서 읽은 { <쪽>: MR 목록 }. a list is null when its read failed. */
async function readMrLists(settings, token) {
  const [ids, read] = settings.github
    ? [settings.github.repos, (repo) => readPulls(repo, prQuery(settings.baseBranch), token)]
    : [settings.gitlab.projects, (project) => readMrs(settings.gitlab.host, project, mrQuery(settings.baseBranch))];
  return Object.fromEntries(await Promise.all(Object.entries(ids).map(async ([side, id]) => [side, await read(id)])));
}

/** 원본 폴더의 { sha, ahead }: refs/remotes/origin/<브랜치> 의 끝과 앞선 로컬 커밋 수. 그 ref 가 없으면 sha 가 null 이다. 레포를 읽지 못했으면 null. */
async function readOrigin(side) {
  if (side.branch && side.facts.sha === undefined) return null;
  const sha = side.facts.sha ?? null;
  if (sha === null || sha === side.head) return { sha, ahead: sha && 0 };
  const n = await git(side.path, ['rev-list', '--count', `${sha}..${side.head}`]);
  return { sha, ahead: Number(n.trim()) };
}

const startCache = new Map();

async function readStart(side, root) {
  if (root || isMissing(side)) return '-';
  const key = `${side.path}\n${side.branch}`;
  if (!startCache.has(key)) {
    let adminBirth = null;
    let reflogOldest = null;
    try {
      adminBirth = (await stat((await git(side.path, ['rev-parse', '--absolute-git-dir'])).trim())).birthtime;
    } catch { /* fall back to reflog */ }
    if (!validDate(adminBirth) && side.branch) {
      try {
        reflogOldest = parseReflogOldest(await git(side.path, ['reflog', 'show', '--date=unix', '--format=%gd', `refs/heads/${side.branch}`]));
      } catch { /* start stays '-' */ }
    }
    startCache.set(key, startCell({ root: false, adminBirth, reflogOldest }));
  }
  return startCache.get(key);
}

async function frame(state, watch, now, workspace, settings) {
  const token = process.env.GITHUB_TOKEN;
  if ((settings.gitlab || settings.github) && now - state.mrAt >= mrIntervalMs(settings, token)) {
    state.mrAt = now;
    state.mrs = await readMrLists(settings, token);
    state.mrFailed = Object.keys(state.mrs).filter((r) => state.mrs[r] === null);
  }
  const [data, tabs] = await Promise.all([collectRows(workspace), readTabs()]);
  const { rows, solos, errors } = data;
  const failed = errors.length > 0;
  const sides = new Map();
  await Promise.all(rows.flatMap((row) => Object.values(row.sides).filter(Boolean).map(async (side) => {
    const root = row.suffix === '';
    const [origin, start] = await Promise.all([root ? readOrigin(side) : side.facts, readStart(side, root)]);
    sides.set(side.path, { origin, start });
  })));
  const turn = boardTurn(data, { mrs: state.mrs, baseBranch: settings.baseBranch, today: localDay(new Date(now)) });
  const facts = { tabs, mrs: state.mrs, sides, baseBranch: settings.baseBranch, solos, streams: workspace.streams };
  return {
    body: [
      ...boardTurnLines(turn, { failed, watch, columns: process.stdout.columns }),
      renderTable(HEADER, boardLines(rows, facts)),
      ...errorLines(errors),
    ].join('\n'),
    failed,
  };
}

/** 한 화면 -> { text: 머리 줄 + 「내 차례」 + 표, failed }. A failed frame still gets the head line, with the error under it. */
async function screen(state, watchSec, now, workspace, settings) {
  const { body, failed } = await frame(state, watchSec !== null, now, workspace, settings)
    .catch((err) => ({ body: `ERROR: ${err.message}`, failed: true }));
  const mrAt = Number.isFinite(state.mrAt) ? new Date(state.mrAt) : null;
  const source = settings.github ? 'github' : settings.gitlab ? 'gitlab' : null;
  return { text: `${headLine({ refreshed: new Date(now), watchSec, source, mrAt, mrFailed: state.mrFailed })}\n${body}`, failed };
}

/** `herdr <args>` -> `result` of its JSON, or null when it prints nothing. */
async function herdr(...args) {
  const out = await run('herdr', args);
  return out.trim() === '' ? null : JSON.parse(out).result;
}

// herdr `pane process-info` names only the shell while node runs in it (0.9.5 on Windows), so the OS table tells what runs.
const PROCESS_TABLE = '[Console]::OutputEncoding = [Text.Encoding]::UTF8; '
  + 'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Compress';

async function readProcesses() {
  const rows = JSON.parse(await run('powershell', ['-NoProfile', '-NonInteractive', '-Command', PROCESS_TABLE]));
  return rows.map((r) => ({ pid: r.ProcessId, ppid: r.ParentProcessId, name: r.Name, cmdline: r.CommandLine }));
}

async function readPanes() {
  const [{ tabs }, { panes }, procs] = await Promise.all([herdr('tab', 'list'), herdr('pane', 'list'), readProcesses()]);
  const labelOf = new Map(tabs.map((t) => [t.tab_id, t.label]));
  return Promise.all(panes.map(async (p) => {
    const { process_info: info } = await herdr('pane', 'process-info', '--pane', p.pane_id);
    return {
      paneId: p.pane_id, tabId: p.tab_id, label: labelOf.get(p.tab_id), agent: Boolean(p.agent), procs: descendants(procs, info.shell_pid),
    };
  }));
}

/** Start the watch in an idle pane and wait until its process shows, so that the next `--open` finds it. */
async function startBoard(paneId, cwd, workspaceName) {
  const self = fileURLToPath(import.meta.url).replace(/\\/g, '/');
  await herdr('pane', 'run', paneId, boardCommand(cwd, self, workspaceName));
  // Not `pane wait-output`: on a rerun the last frame of the dead watch is still on screen and would match.
  const deadline = Date.now() + OPEN_WAIT_MS;
  while (planOpen(await readPanes(), workspaceName).action !== 'focus') {
    if (Date.now() > deadline) throw new Error(`the watch did not start in pane ${paneId}`);
  }
}

/** `--open`: one board pane for the user. Returns the line to print. */
async function openBoard(workspace) {
  if (process.env.HERDR_ENV !== '1') throw new Error('not inside herdr (HERDR_ENV is not 1)');
  // readProcesses reads the process table with PowerShell. Elsewhere, run --watch in a pane by hand.
  if (process.platform !== 'win32') throw new Error('--open runs on Windows only; run --watch in a herdr pane by hand');
  const repos = repoPaths(workspace);
  const [firstRepo = workspace.root] = Object.values(repos);
  const plan = planOpen(await readPanes(), workspace.name);
  if (plan.action === 'focus') {
    await herdr('tab', 'focus', plan.tabId);
    return `현황 칸이 이미 떠 있다. 그 탭으로 옮겼다(${plan.tabId}).`;
  }
  if (plan.action === 'rerun') {
    await herdr('tab', 'focus', plan.tabId);
    await startBoard(plan.paneId, firstRepo, workspace.name);
    return `현황 칸 탭에서 다시 실행했다(${plan.tabId}).`;
  }
  const herdrId = pickWorkspace((await herdr('workspace', 'list')).workspaces, repos);
  const made = await herdr('tab', 'create', ...(herdrId ? ['--workspace', herdrId] : []), '--cwd', firstRepo, '--label', BOARD_TAB, '--focus');
  await startBoard(made.root_pane.pane_id, firstRepo, workspace.name);
  return `현황 칸 탭을 새로 띄웠다(${made.tab.tab_id}).`;
}

async function main() {
  const { name, rest } = takeWorkspaceArg(process.argv.slice(2));
  const { open, watchSec } = parseArgs(rest);
  const workspace = loadWorkspace(name);
  if (workspace.repos.length === 0) {
    const { solos, decisions, errors } = await collectRows(workspace);
    if (solos.length + decisions.length + errors.length === 0) {
      console.log(noRepoLine(workspace));
      return 0;
    }
  }
  if (open) {
    try {
      console.log(await openBoard(workspace));
    } catch (err) {
      // execFile messages carry the command's stderr on further lines; --open reports one line.
      throw new Error(err.message.trim().replace(/\s*[\r\n]+\s*/g, ' '));
    }
    return 0;
  }
  const settings = boardSettings(workspace);
  const state = { mrAt: -Infinity, mrFailed: [], mrs: {} };
  if (watchSec === null) {
    const { text, failed } = await screen(state, null, Date.now(), workspace, settings);
    console.log(text);
    return failed ? 1 : 0;
  }
  for (;;) {
    const started = Date.now();
    const { text } = await screen(state, watchSec, started, workspace, settings);
    process.stdout.write(`\x1b[2J\x1b[3J\x1b[H${text}\n`);
    // Fixed rate: the next frame starts watchSec after this one started, not after it ended.
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, watchSec * 1000 - (Date.now() - started))));
  }
}

if (isDirectRun(import.meta.url)) {
  main().then((code) => process.exit(code), (err) => {
    console.log(`ERROR: ${err.message}`);
    process.exit(1);
  });
}
```

### `skills/control-session/track-board.test.mjs`

설치 자리: ~/.claude/skills/control-session/track-board.test.mjs

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  normPath, tabLabelsByPath, tabCell, formatTime, parseReflogOldest, startCell,
  pickMr, mrCell, judgeStatus, displayWidth, boardLines, renderTable, parseArgs,
  formatClock, headLine, BOARD_TAB, descendants, planOpen, pickWorkspace, boardCommand, boardSettings, mrQuery,
  prQuery, githubHeaders, mrIntervalMs, fromGithubPulls, boardTurn, boardTurnLines, clip,
} from './track-board.mjs';
import { collectRows } from './pair-status.mjs';
import { isPushed } from './track-state.mjs';

// ---- settings: 작업공간의 선택 키 baseBranch · gitlab · github ----

/** 레포 두 개(web · api)인 작업공간. */
const shop = (keys = {}) => ({
  name: 'shop', root: 'C:/w', repos: [{ name: 'shop-web', side: 'web' }, { name: 'shop-api', side: 'api' }], ...keys,
});

test('boardSettings: no keys -> base develop, no MR source', () => {
  assert.deepEqual(boardSettings(shop()), { baseBranch: 'develop', gitlab: null, github: null });
  assert.deepEqual(boardSettings(shop({ gitlab: null })), { baseBranch: 'develop', gitlab: null, github: null });
});

test('boardSettings: MR 원천의 값은 설정의 쪽마다 하나다 — 1개 · 3개', () => {
  const one = { ...shop(), repos: [{ name: 'shop-app', side: 'app' }] };
  assert.deepEqual(boardSettings({ ...one, github: { repos: { app: 'acme/shop-app' } } }).github, { repos: { app: 'acme/shop-app' } });
  const three = { ...shop(), repos: [...shop().repos, { name: 'shop-app', side: 'app' }] };
  assert.deepEqual(boardSettings({ ...three, gitlab: { host: 'h', projects: { web: 1, api: 2, app: 3 } } }).gitlab,
    { host: 'h', projects: { web: '1', api: '2', app: '3' } });
  assert.throws(() => boardSettings({ ...three, gitlab: { host: 'h', projects: { web: 1, api: 2 } } }), /settings gitlab: .*web, api, app$/);
  assert.throws(() => boardSettings({ ...three, github: { repos: { web: 'a/b', api: 'a/c' } } }), /settings github: .*web, api, app$/);
});

test('boardSettings: baseBranch and gitlab read; project ids become strings', () => {
  const s = boardSettings(shop({ baseBranch: 'main', gitlab: { host: 'gitlab.example.com', projects: { web: 12, api: 'group%2Fshop-api' } } }));
  assert.deepEqual(s, { baseBranch: 'main', gitlab: { host: 'gitlab.example.com', projects: { web: '12', api: 'group%2Fshop-api' } }, github: null });
});

test('boardSettings: a gitlab key without host or both projects throws', () => {
  assert.throws(() => boardSettings(shop({ gitlab: {} })), /settings gitlab/);
  assert.throws(() => boardSettings(shop({ gitlab: { host: 'h', projects: { web: 1 } } })), /settings gitlab/);
  assert.throws(() => boardSettings(shop({ gitlab: { projects: { web: 1, api: 2 } } })), /settings gitlab/);
  assert.throws(() => boardSettings(shop({ gitlab: 'h' })), /settings gitlab/);
});

test('mrQuery: target branch is the base branch, URL-encoded', () => {
  assert.equal(mrQuery('develop'), 'merge_requests?state=all&target_branch=develop&order_by=updated_at&per_page=100');
  assert.equal(mrQuery('release/1'), 'merge_requests?state=all&target_branch=release%2F1&order_by=updated_at&per_page=100');
});

test('boardSettings: github repos read as owner/repo', () => {
  const s = boardSettings(shop({ github: { repos: { web: 'acme/shop-web', api: 'acme/shop.api' } } }));
  assert.deepEqual(s, { baseBranch: 'develop', gitlab: null, github: { repos: { web: 'acme/shop-web', api: 'acme/shop.api' } } });
});

test('boardSettings: a github key without two owner/repo values throws', () => {
  assert.throws(() => boardSettings(shop({ github: {} })), /settings github/);
  assert.throws(() => boardSettings(shop({ github: { repos: { web: 'acme/shop-web' } } })), /settings github/);
  assert.throws(() => boardSettings(shop({ github: { repos: { web: 'shop-web', api: 'acme/shop-api' } } })), /settings github/);
  assert.throws(() => boardSettings(shop({ github: { repos: { web: 'acme/shop-web', api: 'acme/x/../y' } } })), /settings github/);
  assert.throws(() => boardSettings(shop({ github: 'acme/shop-web' })), /settings github/);
});

test('boardSettings: gitlab and github together throws', () => {
  const both = { gitlab: { host: 'h', projects: { web: 1, api: 2 } }, github: { repos: { web: 'a/b', api: 'a/c' } } };
  assert.throws(() => boardSettings(shop(both)), /not both/);
});

test('prQuery: PRs to the base branch, all states, latest updated first, URL-encoded', () => {
  assert.equal(prQuery('develop'), 'pulls?state=all&base=develop&sort=updated&direction=desc&per_page=100');
  assert.equal(prQuery('release/1'), 'pulls?state=all&base=release%2F1&sort=updated&direction=desc&per_page=100');
});

test('githubHeaders: no token -> no Authorization; token -> Bearer; User-Agent always set', () => {
  const anon = githubHeaders(undefined);
  assert.equal('Authorization' in anon, false);
  assert.equal(anon['User-Agent'], 'session-kit-track-board');
  assert.equal(anon.Accept, 'application/vnd.github+json');
  assert.equal(githubHeaders('').Authorization, undefined);
  assert.equal(githubHeaders('t0k3n').Authorization, 'Bearer t0k3n');
});

test('mrIntervalMs: GitHub without a token reads every 5 min; with a token or GitLab every 60 s', () => {
  const gh = { github: { repos: { web: 'a/b', api: 'a/c' } }, gitlab: null };
  const gl = { github: null, gitlab: { host: 'h', projects: { web: '1', api: '2' } } };
  assert.equal(mrIntervalMs(gh, undefined), 300000);
  assert.equal(mrIntervalMs(gh, 't0k3n'), 60000);
  assert.equal(mrIntervalMs(gl, undefined), 60000);
});

test('mrIntervalMs: 토큰 없는 GitHub 는 레포 수와 상관없이 시간당 24회를 넘지 않고 5분보다 잦지 않다', () => {
  const gh = (n) => ({ gitlab: null, github: { repos: Object.fromEntries(Array.from({ length: n }, (_, i) => [`s${i}`, 'a/b'])) } });
  assert.equal(mrIntervalMs(gh(1), undefined), 300000);
  assert.equal(mrIntervalMs(gh(3), undefined), 450000); // 3개 × 시간당 8번 = 24회
  assert.equal(mrIntervalMs(gh(6), undefined), 900000);
  assert.equal(mrIntervalMs(gh(6), 't0k3n'), 60000);
});

// ---- GitHub PR list -> MR shape. Fields follow the REST "List pull requests" response; values are fake. ----

const pr = (number, extra = {}) => ({
  number, state: 'open', merged_at: null, updated_at: '2026-12-01T10:00:00Z',
  head: { ref: 'feat/x', sha: 'a'.repeat(40), repo: { full_name: 'acme/shop-web' } },
  base: { ref: 'develop', repo: { full_name: 'acme/shop-web' } },
  ...extra,
});

test('fromGithubPulls: open -> opened, merged_at set -> merged, closed without merged_at -> closed', () => {
  const out = fromGithubPulls([
    pr(1),
    pr(2, { state: 'closed', merged_at: '2026-12-02T00:00:00Z' }),
    pr(3, { state: 'closed' }),
  ]);
  assert.deepEqual(out.map((m) => m.state), ['opened', 'merged', 'closed']);
  assert.deepEqual(out[0], {
    iid: 1, mark: '#', state: 'opened', sha: 'a'.repeat(40), source_branch: 'feat/x', target_branch: 'develop', updated_at: '2026-12-01T10:00:00Z',
  });
});

test('fromGithubPulls: a fork PR (other head repo, or head repo deleted) gets no source branch', () => {
  const fork = pr(4, { head: { ref: 'feat/x', sha: 'c'.repeat(40), repo: { full_name: 'someone/shop-web' } } });
  const gone = pr(5, { head: { ref: 'feat/x', sha: 'c'.repeat(40), repo: null } });
  assert.deepEqual(fromGithubPulls([fork, gone]).map((m) => m.source_branch), [null, null]);
  assert.equal(pickMr(fromGithubPulls([fork, gone]), 'feat/x'), null);
});

test('fromGithubPulls: not a list (error body) -> null, so the MR cell shows ?', () => {
  assert.equal(fromGithubPulls({ message: 'API rate limit exceeded' }), null);
  assert.equal(mrCell(pickMr(fromGithubPulls({ message: 'Not Found' }), 'feat/x')), '?');
});

test('GitHub PR through pickMr, mrCell and judgeStatus: #number, 병합됨 only when the head sha is the local tip', () => {
  const head = 'a'.repeat(40);
  const mrs = fromGithubPulls([pr(7, { state: 'closed', merged_at: '2026-12-02T00:00:00Z' })]);
  const mr = pickMr(mrs, 'feat/x');
  assert.equal(mrCell(mr), '#7 merged');
  const s = { branch: 'feat/x', head };
  assert.equal(judgeStatus(s, { sha: head, ahead: 0 }, mr), '병합됨');
  assert.equal(judgeStatus({ ...s, head: 'b'.repeat(40) }, { sha: 'b'.repeat(40), ahead: 0 }, mr), '푸시됨');
  assert.equal(judgeStatus(s, { sha: head, ahead: 0 }, pickMr(fromGithubPulls([pr(8)]), 'feat/x')), 'MR 열림');
});

// ---- fixtures: herdr 0.9.5 list JSON shape (one line, result.tabs / result.agents). Paths and ids are fake. ----

const tabJson = (tabs) => JSON.stringify({ id: 'cli:tab:list', result: { tabs, type: 'tab_list' } });
const agentJson = (agents) => JSON.stringify({ id: 'cli:agent:list', result: { agents, type: 'agent_list' } });
const tab = (tab_id, label) => ({ agent_status: 'idle', focused: false, label, number: 1, pane_count: 1, tab_id, workspace_id: tab_id.split(':')[0] });
const agent = (tab_id, cwd, extra = {}) => ({
  agent: 'claude', agent_status: 'idle', cwd, focused: false, pane_id: `${tab_id}:p1`, tab_id,
  terminal_title: '✳ 세션 제목은 쓰지 않는다', terminal_title_stripped: '세션 제목은 쓰지 않는다', workspace_id: tab_id.split(':')[0], ...extra,
});

// ---- tab label matching ----

test('tab match: backslash, forward slash and \\\\?\\ cwd forms, any letter case, find the worktree path', () => {
  const labels = tabLabelsByPath(
    tabJson([tab('wA:t1', 'alpha'), tab('wB:t1', 'beta'), tab('wC:t1', 'gamma')]),
    agentJson([
      agent('wA:t1', 'C:\\Work\\myapp-api-alpha'),
      agent('wB:t1', 'C:/Work/myapp-web-beta'),
      agent('wC:t1', '\\\\?\\C:\\Work\\myapp-web-gamma'),
    ]),
  );
  // git worktree list gives forward slashes; herdr gives any of the three forms.
  assert.equal(tabCell(labels, 'C:/Work/myapp-api-alpha'), 'alpha');
  assert.equal(tabCell(labels, 'c:/work/MYAPP-WEB-BETA'), 'beta');
  assert.equal(tabCell(labels, 'C:/Work/myapp-web-gamma'), 'gamma');
  assert.equal(tabCell(labels, 'C:\\Work\\myapp-web-gamma\\'), 'gamma');
});

test('normPath: the three forms give one key', () => {
  const key = 'c:/x/y';
  assert.equal(normPath('C:\\x\\y'), key);
  assert.equal(normPath('C:/x/y'), key);
  assert.equal(normPath('\\\\?\\C:\\x\\y'), key);
});

test('tab match: the label is the tab label, not the session title', () => {
  const labels = tabLabelsByPath(tabJson([tab('wA:t1', '작업 현황 칸')]), agentJson([agent('wA:t1', 'C:\\w\\myapp-api')]));
  assert.equal(tabCell(labels, 'C:/w/myapp-api'), '작업 현황 칸');
});

test('tab match: a worktree with no herdr session -> -', () => {
  const labels = tabLabelsByPath(tabJson([tab('wA:t1', '1')]), agentJson([agent('wA:t1', 'C:\\w\\myapp-api')]));
  assert.equal(tabCell(labels, 'C:/w/myapp-api-other'), '-');
});

test('tab match: herdr not read (null) or not herdr JSON -> every cell -', () => {
  assert.equal(tabCell(null, 'C:/w/myapp-api'), '-');
  assert.equal(tabLabelsByPath('herdr: command not found', agentJson([])), null);
  assert.equal(tabLabelsByPath(tabJson([]), '{"id":"cli:agent:list","result":{}}'), null);
});

test('tab match: two agents in one tab give one label; two tabs on one path give both', () => {
  const labels = tabLabelsByPath(
    tabJson([tab('wA:t1', '1'), tab('wB:t1', '1'), tab('wB:t2', '2')]),
    agentJson([
      agent('wA:t1', 'C:\\w\\infra'), agent('wA:t1', 'C:\\w\\infra'),
      agent('wB:t1', 'C:\\w\\myapp-web'), agent('wB:t2', 'C:\\w\\myapp-web'),
    ]),
  );
  assert.equal(tabCell(labels, 'C:/w/infra'), '1');
  assert.equal(tabCell(labels, 'C:/w/myapp-web'), '1,2');
});

test('tab match: an agent whose tab_id is not in the tab list is skipped', () => {
  const labels = tabLabelsByPath(tabJson([tab('wA:t1', '1')]), agentJson([agent('wZ:t9', 'C:\\w\\gone')]));
  assert.equal(tabCell(labels, 'C:/w/gone'), '-');
});

// ---- start time ----

test('formatTime: local MM-DD HH:mm', () => {
  assert.equal(formatTime(new Date(2026, 11, 3, 17, 11, 56)), '12-03 17:11');
  assert.equal(formatTime(new Date(2026, 0, 5, 9, 4, 0)), '01-05 09:04');
});

test('startCell: original folder (root) row -> - even when times exist', () => {
  assert.equal(startCell({ root: true, adminBirth: new Date(2026, 9, 1, 11, 22), reflogOldest: new Date(2026, 9, 1, 11, 22) }), '-');
});

test('startCell: admin folder birthtime first, then reflog, then -', () => {
  const birth = new Date(2026, 10, 13, 17, 9, 55);
  const reflog = new Date(2026, 10, 12, 8, 0, 0);
  assert.equal(startCell({ root: false, adminBirth: birth, reflogOldest: reflog }), '11-13 17:09');
  assert.equal(startCell({ root: false, adminBirth: null, reflogOldest: reflog }), '11-12 08:00');
  // birthtime 0 (file system without birthtime) counts as absent
  assert.equal(startCell({ root: false, adminBirth: new Date(0), reflogOldest: reflog }), '11-12 08:00');
  assert.equal(startCell({ root: false, adminBirth: null, reflogOldest: null }), '-');
});

test('parseReflogOldest: last line is the oldest entry (branch creation); empty -> null', () => {
  const text = 'chore/x@{1796290000}\nchore/x@{1796286000}\nchore/x@{1796285516}\n';
  assert.deepEqual(parseReflogOldest(text), new Date(1796285516 * 1000));
  assert.equal(parseReflogOldest(''), null);
});

// ---- push and status ----

const HEAD = 'a'.repeat(40);
const OTHER = 'b'.repeat(40);
const side = (extra = {}) => ({
  path: 'C:/w/myapp-api-x', branch: 'feat/x', head: HEAD, detached: false, prunable: false, exists: true,
  modified: 0, untracked: 0, upstream: 'origin/feat/x', ahead: 0, behind: 0, ...extra,
});
const mrOf = (iid, state, sha, extra = {}) => ({
  iid, state, sha, source_branch: 'feat/x', target_branch: 'develop', updated_at: '2026-12-01T10:00:00.000Z', ...extra,
});

test('status: local commits not on origin/<branch> -> 진행', () => {
  assert.equal(judgeStatus(side({ ahead: 2 }), { sha: OTHER, ahead: 2 }, null), '진행');
});

test('status: origin/<branch> exists and local is not ahead -> 푸시됨', () => {
  assert.equal(judgeStatus(side(), { sha: HEAD, ahead: 0 }, null), '푸시됨');
});

test('status: opened MR -> MR 열림', () => {
  assert.equal(judgeStatus(side(), { sha: HEAD, ahead: 0 }, mrOf(14, 'opened', HEAD)), 'MR 열림');
});

test('status: merged MR whose sha is the local tip -> 병합됨', () => {
  assert.equal(judgeStatus(side(), { sha: HEAD, ahead: 0 }, mrOf(52, 'merged', HEAD)), '병합됨');
});

test('status: merged MR but local tip moved on -> not 병합됨', () => {
  // new local commits after the merge, not pushed
  assert.equal(judgeStatus(side({ ahead: 1 }), { sha: OTHER, ahead: 1 }, mrOf(52, 'merged', OTHER)), '진행');
  // new commits pushed, no new MR yet
  assert.equal(judgeStatus(side(), { sha: HEAD, ahead: 0 }, mrOf(52, 'merged', OTHER)), '푸시됨');
});

test('status: upstream is only origin/develop (before first push) -> not pushed', () => {
  const beforePush = side({ upstream: 'origin/develop', ahead: 0, behind: 0 });
  assert.equal(isPushed({ sha: null, ahead: null }), false);
  assert.equal(judgeStatus(beforePush, { sha: null, ahead: null }, null), '진행');
});

test('status: GitLab unknown (undefined MR) falls back to git only', () => {
  assert.equal(judgeStatus(side(), { sha: HEAD, ahead: 0 }, undefined), '푸시됨');
});

test('status: MR 열림 은 git 상태가 푸시됨이나 진행일 때만, 병합된 MR 의 sha 가 끝과 같으면 git 이 몰라도 병합됨', () => {
  const opened = mrOf(14, 'opened', HEAD);
  const merged = mrOf(14, 'merged', HEAD); // squash 병합이면 끝이 기본 브랜치에 없다
  const facts = {
    pushed: { created: true, inBase: false, sha: HEAD },
    doing: { created: true, inBase: false, sha: null },
    merged: { created: true, inBase: true, sha: HEAD },
    idle: { created: false, inBase: true, sha: null },
    unknown: { unknown: true },
  };
  const want = { pushed: ['푸시됨', 'MR 열림'], doing: ['진행', 'MR 열림'], merged: ['병합됨', '병합됨'], idle: ['시작 전', '시작 전'], unknown: ['?', '?'] };
  for (const [name, [alone, withMr]] of Object.entries(want)) {
    assert.equal(judgeStatus(side(), facts[name], null), alone, name);
    assert.equal(judgeStatus(side(), facts[name], opened), withMr, name);
    assert.equal(judgeStatus(side(), facts[name], merged), '병합됨', name);
  }
});

// ---- MR pick ----

test('pickMr: latest develop MR of the branch; other branch and other target ignored', () => {
  const mrs = [
    mrOf(60, 'opened', HEAD, { source_branch: 'feat/y' }),
    mrOf(59, 'merged', HEAD, { target_branch: 'master', updated_at: '2026-12-03T00:00:00.000Z' }),
    mrOf(40, 'merged', OTHER, { updated_at: '2026-11-01T00:00:00.000Z' }),
    mrOf(45, 'opened', HEAD, { updated_at: '2026-12-02T00:00:00.000Z' }),
  ];
  assert.deepEqual(pickMr(mrs, 'feat/x'), mrs[3]);
});

test('pickMr: another base branch picks MRs to that branch only', () => {
  const mrs = [mrOf(3, 'merged', HEAD, { target_branch: 'main' }), mrOf(4, 'opened', HEAD)];
  assert.deepEqual(pickMr(mrs, 'feat/x', 'main'), mrs[0]);
  assert.deepEqual(pickMr(mrs, 'feat/x'), mrs[1]);
});

test('pickMr: same updated_at -> higher iid', () => {
  const mrs = [mrOf(7, 'closed', HEAD), mrOf(9, 'opened', HEAD)];
  assert.deepEqual(pickMr(mrs, 'feat/x'), mrs[1]);
});

test('pickMr + mrCell: none -> -, GitLab failed -> ?, found -> !iid state', () => {
  assert.equal(pickMr([], 'feat/x'), null);
  assert.equal(mrCell(pickMr([], 'feat/x')), '-');
  assert.equal(pickMr(null, 'feat/x'), undefined);
  assert.equal(mrCell(pickMr(null, 'feat/x')), '?');
  assert.equal(mrCell(mrOf(52, 'merged', HEAD)), '!52 merged');
  assert.equal(pickMr(null, null), null); // detached: no branch, no MR
});

// ---- table ----

test('displayWidth: Hangul takes two columns', () => {
  assert.equal(displayWidth('abc'), 3);
  assert.equal(displayWidth('끝'), 2);
  assert.equal(displayWidth('MR 열림'), 7);
  assert.equal(displayWidth('🎉 ✅'), 5); // 이모지도 두 칸이다
  assert.equal(displayWidth('… · → ✓'), 7);
});

test('renderTable: columns line up by display width; last column not padded', () => {
  const out = renderTable(['탭', 'b'], [['작업 칸', 'x'], ['1', 'yy']]);
  assert.equal(out, ['탭       b', '-------  --', '작업 칸  x', '1        yy'].join('\n'));
});

test('boardLines: one line per present side, web before api, cells in header order', () => {
  const rows = [
    { suffix: '', sides: { web: side({ path: 'C:/w/myapp-web', branch: 'develop', upstream: 'origin/develop' }), api: null } },
    {
      suffix: 'x',
      sides: {
        web: side({ path: 'C:/w/myapp-web-x' }),
        api: side({ path: 'C:/w/myapp-api-x', ahead: null, upstream: null }),
      },
    },
    { suffix: 'gone', sides: { web: side({ path: 'C:/w/myapp-web-gone', prunable: true }), api: null } },
  ];
  const facts = {
    tabs: tabLabelsByPath(tabJson([tab('wA:t1', '2')]), agentJson([agent('wA:t1', 'C:\\w\\myapp-api-x')])),
    mrs: { web: [mrOf(14, 'opened', HEAD)], api: null },
    sides: new Map([
      ['C:/w/myapp-web', { origin: { sha: HEAD, ahead: 0 }, start: '-' }],
      ['C:/w/myapp-web-x', { origin: { sha: HEAD, ahead: 0 }, start: '12-01 09:00' }],
      ['C:/w/myapp-api-x', { origin: { sha: null, ahead: null }, start: '12-01 09:01' }],
    ]),
  };
  assert.deepEqual(boardLines(rows, facts), [
    ['-', '(root)', 'web', 'develop', '-', '+0/-0', '-', '푸시됨'],
    ['-', 'x', 'web', 'feat/x', '12-01 09:00', '+0/-0', '!14 opened', 'MR 열림'],
    ['2', 'x', 'api', 'feat/x', '12-01 09:01', 'no-up', '?', '진행'],
    ['-', 'gone', 'web', 'feat/x', '-', 'MISSING', '-', '-'],
  ]);
});

test('boardLines: 레포 3개 -> 쪽 이름과 순서는 행을 따르고, MR 은 그 쪽 목록에서 고른다', () => {
  const at = (name) => side({ path: `C:/w/${name}-x` });
  const rows = [{ suffix: 'x', sides: { web: at('myapp-web'), api: null, app: at('myapp-app') } }];
  const origin = { sha: HEAD, ahead: 0 };
  const facts = {
    tabs: null,
    mrs: { web: [], api: [], app: [mrOf(3, 'opened', HEAD)] },
    sides: new Map(['myapp-web', 'myapp-app'].map((n) => [`C:/w/${n}-x`, { origin, start: '-' }])),
  };
  assert.deepEqual(boardLines(rows, facts), [
    ['-', 'x', 'web', 'feat/x', '-', '+0/-0', '-', '푸시됨'],
    ['-', 'x', 'app', 'feat/x', '-', '+0/-0', '!3 opened', 'MR 열림'],
  ]);
});

test('boardLines: 원본 폴더가 먼저, 트랙은 가닥 순서, 워크트리 없는 트랙은 레포와 브랜치가 - 인 한 줄', () => {
  const row = (suffix, stream) => ({ suffix, track: { stream }, sides: { web: side({ path: suffix, branch: `feat/${suffix || 'root'}` }) } });
  const solo = (name, stream, due, done) => ({ name, track: { stream, due }, counts: { done, total: 2 } });
  const facts = {
    tabs: null, mrs: { web: [] }, sides: new Map(),
    streams: [{ id: 'pay', title: '결제' }, { id: 'orders', title: '주문' }],
    solos: [solo('price', 'pay', '2026-01-05', 1), solo('memo', 'pay', null, 0), solo('report', null, '2026-01-05', 2)],
  };
  const lines = boardLines([row('', null), row('a', null), row('b', 'orders'), row('c', 'pay')], facts);
  assert.deepEqual(lines.map((l) => l[1]), ['(root)', 'c', 'price', 'memo', 'b', 'a', 'report']);
  assert.deepEqual(lines[2], ['-', 'price', '-', '-', '-', '-', '-', '기한 01-05']);
  assert.deepEqual([lines[3][7], lines[6][7]], ['진행', '끝']);
});

test('boardLines: 상태 칸 — 병합됨에는 말을 덧붙이고, detached 는 -, facts 가 없으면 ?', () => {
  const merged = { created: true, inBase: true, sha: HEAD, deploys: { stage: true } };
  const cell = (over, origin, suffix = 'x') => boardLines([{ suffix, track: { stream: null }, sides: { web: side({ path: 'p', ...over }) } }],
    { tabs: null, mrs: { web: [] }, sides: new Map([['p', { origin, start: '-' }]]) })[0][7];
  assert.equal(cell({}, merged), '병합됨 · 정리 필요');
  assert.equal(cell({ untracked: 1 }, merged), '병합됨 · 미커밋 있음');
  assert.equal(cell({ branch: null, detached: true }, {}), '-');
  assert.equal(cell({}, undefined), '?');
});

test('boardLines: 원본 폴더는 upstream 이 아니라 origin/<브랜치> 로 보고, MR 도 본다', () => {
  const cell = (over, origin, mrs = []) => boardLines([{ suffix: '', track: { stream: null }, sides: { web: side({ path: 'p', ...over }) } }],
    { tabs: null, mrs: { web: mrs }, sides: new Map([['p', { origin, start: '-' }]]) })[0][7];
  const none = { sha: null, ahead: null };
  const same = { sha: HEAD, ahead: 0 };
  assert.equal(cell({ upstream: 'origin/develop' }, none), '진행'); // 아직 푸시하지 않았다
  assert.equal(cell({ upstream: 'origin/develop', ahead: 1 }, same), '푸시됨'); // push -u 없이 푸시했다
  assert.equal(cell({ upstream: 'develop' }, none), '진행'); // 로컬 브랜치를 따라간다
  assert.equal(cell({}, { sha: OTHER, ahead: 0 }), '푸시됨'); // 원격이 앞서 있다
  assert.equal(cell({}, { sha: OTHER, ahead: 2 }), '진행');
  assert.equal(cell({}, same, [mrOf(1, 'opened', HEAD)]), 'MR 열림');
  assert.equal(cell({}, same, [mrOf(1, 'merged', HEAD)]), '병합됨');
  assert.equal(cell({}, null), '?'); // 레포를 읽지 못했다
});

// ---- 표 앞의 「내 차례」 ----

test('boardTurn: 합쳐서 병합한 트랙은 할 일이 없다. MR 이 열려 있고 로컬과 원격이 같으면 병합 승인, 보내지 않은 것이 있으면 커밋 · 푸시다', () => {
  const own = { file: 'x.progress.md', meta: { branch: 'feat/x' }, counts: { done: 1, total: 1, decide: 0 }, requirements: [], openChecks: 0 };
  const web = (over) => side({ facts: { inBase: false, sha: HEAD, deploys: {} }, date: '2026-01-04', progress: [own], ...over });
  const asked = (over, mrs, baseBranch = 'develop') => {
    const rows = [{ suffix: 'x', sides: { web: web(over) }, track: { kind: '코드', due: null } }];
    return boardTurn({ rows, solos: [], decisions: [], lost: false }, { mrs, baseBranch, today: '2026-01-10' }).turns.map((t) => t.what);
  };
  const yes = ['병합 승인'];
  assert.deepEqual(asked({}, {}), yes); // MR 원천이 없다
  assert.deepEqual(asked({}, { web: [mrOf(1, 'opened', HEAD)] }), yes);
  assert.deepEqual(asked({ untracked: 1 }, { web: [mrOf(1, 'opened', HEAD)] }), ['커밋 · 푸시']);
  assert.deepEqual(asked({ facts: { inBase: false, sha: OTHER, deploys: {} } }, { web: [mrOf(1, 'opened', OTHER)] }), ['커밋 · 푸시']); // 푸시하지 않은 커밋이 있다
  assert.deepEqual(asked({}, { web: [mrOf(1, 'merged', HEAD)] }), []);
  assert.deepEqual(asked({}, { web: [mrOf(1, 'merged', OTHER)] }), yes); // 병합한 뒤 커밋을 더했다
  assert.deepEqual(asked({}, { web: [mrOf(1, 'merged', HEAD)] }, 'main'), yes); // 다른 브랜치로 병합했다
});

test('clip: 화면 너비로 자르고 … 을 붙인다. 한글은 두 칸이다', () => {
  assert.equal(clip('abcdef', 6), 'abcdef');
  assert.equal(clip('abcdefg', 6), 'abcde…');
  assert.equal(clip('쿠폰칸', 6), '쿠폰칸');
  assert.equal(clip('쿠폰칸a', 6), '쿠폰…');
  assert.equal(clip('a쿠폰칸', 6), 'a쿠폰…');
});

test('boardTurnLines: 계속 띄울 때만 7건으로 줄이고 폭에 맞춰 자른다', () => {
  const turn = { turns: Array.from({ length: 9 }, (_, i) => ({ name: 'cart', what: `질문 Q${i + 1}`, when: '오늘', text: '쿠폰 칸을 어디에 두나?' })), waits: [], unread: [] };
  const once = boardTurnLines(turn, { failed: false, watch: false, columns: 20 });
  assert.equal(once.length, 10);
  assert.equal(once[9], '  cart · 질문 Q9 · 오늘: 쿠폰 칸을 어디에 두나?');
  const watch = boardTurnLines(turn, { failed: false, watch: true, columns: 20 });
  assert.deepEqual([watch.length, watch[0], watch[7], watch[8]], [9, '내 차례 9건', '  cart · 질문 Q7 · …', '  … 외 2건']);
  assert.equal(boardTurnLines(turn, { failed: false, watch: true, columns: undefined })[7], '  cart · 질문 Q7 · 오늘: 쿠폰 칸을 어디에 두나?');
  assert.deepEqual(boardTurnLines({ turns: [], waits: [], unread: [] }, { failed: true, watch: true }), ['내 차례 없음 (못 읽은 것 있음)']);
});

// ---- head line ----

test('formatClock: local HH:MM:SS, two digits each', () => {
  assert.equal(formatClock(new Date(2026, 11, 3, 17, 42, 15)), '17:42:15');
  assert.equal(formatClock(new Date(2026, 0, 5, 9, 4, 7)), '09:04:07');
});

test('headLine: watch run shows refresh time, interval and last GitLab read time', () => {
  const out = headLine({
    refreshed: new Date(2026, 11, 3, 17, 42, 15), watchSec: 15, source: 'gitlab', mrAt: new Date(2026, 11, 3, 17, 41, 30), mrFailed: [],
  });
  assert.equal(out, 'track-board | refreshed 17:42:15 | every 15s | gitlab 17:41:30');
});

test('headLine: failed GitLab read is marked with the failed repos', () => {
  const at = new Date(2026, 11, 3, 17, 41, 30);
  const base = { refreshed: new Date(2026, 11, 3, 17, 42, 15), watchSec: 15, source: 'gitlab', mrAt: at };
  assert.equal(headLine({ ...base, mrFailed: ['api'] }), 'track-board | refreshed 17:42:15 | every 15s | gitlab 17:41:30 FAILED(api)');
  assert.equal(headLine({ ...base, mrFailed: ['web', 'api'] }), 'track-board | refreshed 17:42:15 | every 15s | gitlab 17:41:30 FAILED(web,api)');
});

test('headLine: GitHub source is named github', () => {
  const out = headLine({
    refreshed: new Date(2026, 11, 3, 17, 42, 15), watchSec: 15, source: 'github', mrAt: new Date(2026, 11, 3, 17, 40, 0), mrFailed: ['web'],
  });
  assert.equal(out, 'track-board | refreshed 17:42:15 | every 15s | github 17:40:00 FAILED(web)');
});

test('headLine: one run says once; no GitLab read yet -> gitlab -', () => {
  const out = headLine({ refreshed: new Date(2026, 11, 3, 8, 0, 5), watchSec: null, source: 'gitlab', mrAt: null, mrFailed: [] });
  assert.equal(out, 'track-board | refreshed 08:00:05 | once | gitlab -');
});

test('headLine: no MR source set -> only -, with no source name', () => {
  const out = headLine({ refreshed: new Date(2026, 11, 3, 8, 0, 5), watchSec: 15, source: null, mrAt: null, mrFailed: [] });
  assert.equal(out, 'track-board | refreshed 08:00:05 | every 15s | -');
});

test('headLine: ASCII only, so herdr panes show it without width problems', () => {
  const out = headLine({ refreshed: new Date(), watchSec: 3, source: 'github', mrAt: new Date(), mrFailed: ['web'] });
  assert.equal(/^[\x20-\x7e]*$/.test(out), true);
});

// ---- CLI args ----

test('parseArgs: none -> one run; --watch -> 15 s; --watch N -> N s; anything else throws', () => {
  assert.deepEqual(parseArgs([]), { watchSec: null });
  assert.deepEqual(parseArgs(['--watch']), { watchSec: 15 });
  assert.deepEqual(parseArgs(['--watch', '30']), { watchSec: 30 });
  assert.throws(() => parseArgs(['--watch', '0']));
  assert.throws(() => parseArgs(['--watch', 'x']));
  assert.throws(() => parseArgs(['--fetch']));
});

test('parseArgs: --open alone asks for the board pane; --open with anything else throws', () => {
  assert.deepEqual(parseArgs(['--open']), { open: true });
  assert.throws(() => parseArgs(['--open', '30']));
  assert.throws(() => parseArgs(['--watch', '--open']));
});

// ---- --open: which pane becomes the board ----

const proc = (pid, ppid, name, cmdline) => ({ pid, ppid, name, cmdline });
const watchProc = proc(900, 100, 'node.exe', '"C:\\n\\node.exe" C:/w/myapp-api/skills/control-session/track-board.mjs --watch');
const otherProc = proc(901, 100, 'vim.exe', 'vim notes.txt');
/** One herdr pane as planOpen takes it; by default an idle shell in a tab with the herdr default label. */
const pane = (paneId, extra = {}) => ({ paneId, tabId: `t-${paneId}`, label: '1', agent: false, procs: [], ...extra });

test('board tab name is 현황 칸', () => {
  assert.equal(BOARD_TAB, '현황 칸');
});

test('planOpen: no pane at all, or only unrelated panes -> create', () => {
  assert.deepEqual(planOpen([]), { action: 'create' });
  assert.deepEqual(planOpen([pane('a'), pane('b', { procs: [otherProc] }), pane('c', { agent: true })]), { action: 'create' });
});

test('planOpen: the tab name must match exactly -> an idle shell or an agent in a tab that only contains it is never used', () => {
  for (const label of ['작업 현황 칸', '현황 칸 2', '현황칸', '1']) {
    assert.deepEqual(planOpen([pane('a', { label })]), { action: 'create' }, label);
  }
  assert.deepEqual(planOpen([pane('a', { label: '작업 현황 칸', agent: true })]), { action: 'create' });
});

test('planOpen: a running watch is focused whatever its tab is called (started by hand)', () => {
  assert.deepEqual(planOpen([pane('a'), pane('b', { label: 'x', procs: [watchProc] })]), { action: 'focus', tabId: 't-b' });
});

test('planOpen: a hand-started watch counts in each command form', () => {
  for (const cmdline of [
    'node skills/control-session/track-board.mjs --watch',
    '"C:\\Program Files\\nodejs\\node.exe" "C:\\a b\\track-board.mjs" --watch 30',
    'node track-board.mjs --watch 3',
  ]) {
    assert.deepEqual(planOpen([pane('a', { procs: [proc(1, 100, 'node.exe', cmdline)] })]), { action: 'focus', tabId: 't-a' }, cmdline);
  }
});

test('planOpen: not a watch -> another node script, a one-run or --open board, a test file, a shell that only names the watch', () => {
  for (const p of [
    proc(1, 100, 'node.exe', 'node server.mjs --watch'),
    proc(1, 100, 'node.exe', 'node track-board.mjs'),
    proc(1, 100, 'node.exe', 'node track-board.mjs --open'),
    proc(1, 100, 'node.exe', 'node my-track-board.mjs --watch'),
    proc(1, 100, 'node.exe', 'node --test --watch track-board.test.mjs'),
    proc(1, 100, 'bash.exe', 'bash -c "node track-board.mjs --watch"'),
    proc(1, 100, 'node.exe', null),
  ]) {
    assert.deepEqual(planOpen([pane('a', { procs: [p] })]), { action: 'create' }, String(p.cmdline));
  }
});

test('planOpen: 작업공간 이름이 있는 watch 는 그 작업공간일 때만 옮겨 간다', () => {
  const plan = (args, name) => planOpen([pane('a', { procs: [proc(1, 100, 'node.exe', `node "C:/k/track-board.mjs" ${args}`)] })], name).action;
  assert.equal(plan('--watch --workspace myapp', 'myapp'), 'focus');
  assert.equal(plan('--watch 30 --workspace "my app"', 'my app'), 'focus');
  assert.equal(plan('--workspace myapp --watch', 'myapp'), 'focus');
  assert.equal(plan('--watch --workspace myapp', 'personal'), 'create');
  assert.equal(plan('--workspace "my app" --watch', 'my'), 'create');
  assert.equal(plan('--watch', 'personal'), 'focus'); // 손으로 띄운 watch: 어느 작업공간인지 모른다
});

test('planOpen: 현황 칸 tab whose watch died (idle shell) -> rerun in that pane', () => {
  assert.deepEqual(planOpen([pane('a'), pane('b', { label: BOARD_TAB })]), { action: 'rerun', tabId: 't-b', paneId: 'b' });
});

test('planOpen: 현황 칸 tab where another program or an agent runs -> left alone, create', () => {
  assert.deepEqual(planOpen([pane('a', { label: BOARD_TAB, procs: [otherProc] })]), { action: 'create' });
  assert.deepEqual(planOpen([pane('a', { label: BOARD_TAB, agent: true })]), { action: 'create' });
});

test('planOpen: a watch that an agent runs in the background is not on screen -> not focused', () => {
  assert.deepEqual(planOpen([pane('a', { agent: true, procs: [proc(1, 100, 'claude.exe', 'claude'), watchProc] })]), { action: 'create' });
});

test('planOpen: several tabs -> a running watch wins over a dead 현황 칸 tab, in either order', () => {
  const dead = pane('dead', { label: BOARD_TAB });
  const live = pane('live', { label: 'x', procs: [watchProc] });
  assert.deepEqual(planOpen([dead, live]), { action: 'focus', tabId: 't-live' });
  assert.deepEqual(planOpen([live, dead]), { action: 'focus', tabId: 't-live' });
});

test('planOpen: several 현황 칸 tabs -> the busy one is skipped, the idle one is rerun', () => {
  const busy = pane('busy', { label: BOARD_TAB, procs: [otherProc] });
  const idle = pane('idle', { label: BOARD_TAB });
  assert.deepEqual(planOpen([busy, idle]), { action: 'rerun', tabId: 't-idle', paneId: 'idle' });
});

test('descendants: children and grandchildren of the pane shell, not the shell itself or its siblings', () => {
  const table = [
    proc(100, 1, 'powershell.exe', 'powershell'), proc(200, 1, 'powershell.exe', 'powershell'),
    proc(110, 100, 'bash.exe', 'bash'), proc(111, 110, 'node.exe', 'node x'), proc(210, 200, 'vim.exe', 'vim'),
  ];
  assert.deepEqual(descendants(table, 100).map((p) => p.pid), [110, 111]);
  assert.deepEqual(descendants(table, 111), []);
});

test('descendants: pid 0 is its own parent in the Windows table -> still ends', () => {
  assert.deepEqual(descendants([proc(0, 0, 'System Idle Process', null), proc(4, 0, 'System', null)], 0).map((p) => p.pid), [4]);
});

// ---- --open: where the board runs ----

test('pickWorkspace: the workspace of an original folder, web before api, never the one of a worktree', () => {
  const ws = (workspace_id, checkout_path) => ({ workspace_id, label: 'x', ...(checkout_path ? { worktree: { checkout_path } } : {}) });
  const repos = { web: 'C:/w/myapp-web', api: 'C:/w/myapp-api' };
  const track = ws('wT', 'C:/w/myapp-api-x');
  const api = ws('wB', '\\\\?\\C:\\w\\myapp-api');
  const web = ws('wA', '\\\\?\\C:\\w\\myapp-web');
  assert.equal(pickWorkspace([track, ws('wN'), api, web], repos), 'wA');
  assert.equal(pickWorkspace([track, api], repos), 'wB');
  assert.equal(pickWorkspace([track, ws('wN')], repos), null);
});

test('boardCommand: goes to the original folder, then runs the absolute script path with --watch and the workspace, quoted for blanks', () => {
  const command = boardCommand('C:/w x/myapp-web', 'C:/a b/track-board.mjs', 'my app');
  assert.equal(command, 'cd "C:/w x/myapp-web"; node "C:/a b/track-board.mjs" --watch --workspace "my app"');
  // 띄운 watch 를 다음 --open 이 찾아야 한다.
  assert.equal(planOpen([pane('a', { procs: [proc(1, 100, 'node.exe', command.split('; ')[1])] })], 'my app').action, 'focus');
});

// ---- 스크립트 직접 실행: herdr 도 네트워크도 부르기 전에 끝나는 길만 돌린다 ----

const SCRIPT = fileURLToPath(new URL('./track-board.mjs', import.meta.url));

// 명령이 끝난 뒤에도 git 자식이 잠깐 폴더를 잡는다. rmSync 는 이때의 EPERM 을 다시 시도하지 않는다.
const CLEAN = { recursive: true, force: true, maxRetries: 20, retryDelay: 50 };

/** 레포가 없는 작업공간 personal 에서 스크립트를 돌린다. use 는 임시 폴더를 받아 돌릴 스크립트 경로로 run 을 부른다. */
function runInEmptyWorkspace(args, use = (root, run) => run(SCRIPT)) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'track-board-'));
  try {
    const file = path.join(root, 'config.json');
    writeFileSync(file, JSON.stringify({ workspaces: { personal: { root, repos: [] } } }));
    const env = { ...process.env, SESSION_KIT_CONFIG: file };
    return use(root, (script) => spawnSync(process.execPath, [script, ...args], { cwd: root, env, encoding: 'utf8', windowsHide: true, timeout: 20000 }));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('실행: 레포 0개 -> 한 번 · --watch · --open 모두 「레포 없음」 한 줄, 종료코드 0', () => {
  for (const args of [[], ['--watch', '1'], ['--open']]) {
    const r = runInEmptyWorkspace(args);
    assert.equal(r.stdout, '레포 없음 (작업공간 personal)\n', args.join(' '));
    assert.equal(r.status, 0);
  }
});

/** PATH 를 바꾼 환경. herdr 와 glab 을 찾지 못하게 하여, 시험이 떠 있는 herdr 를 부르지 않게 한다. */
function envWithPath(dir, extra) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toUpperCase() !== 'PATH' && k !== 'GITHUB_TOKEN'));
  return { ...env, PATH: dir, ...extra };
}

/** 표의 줄 -> 트랙 · 레포 · 상태 칸. */
const trackCells = (out) => out.split('\n').filter((l) => l.startsWith('-  ')).map((l) => l.split(/ {2,}/)).map((c) => [c[1], c[2], c.at(-1)]);

test('실행: 레포 0개라도 워크트리 없는 트랙이 있으면 표를 보인다', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'track-board-'));
  try {
    const file = path.join(root, 'config.json');
    writeFileSync(file, JSON.stringify({ workspaces: { personal: { root, repos: [] } } }));
    mkdirSync(path.join(root, 'personal', 'tracks'), { recursive: true });
    writeFileSync(path.join(root, 'personal', 'tracks', 'price.progress.md'), '## 메타\n\n| 항목 | 값 |\n| - | - |\n| 종류 | 협의 |\n| 기한 | 2026-01-05 |\n');
    const r = spawnSync(process.execPath, [SCRIPT], { cwd: root, env: envWithPath(root, { SESSION_KIT_CONFIG: file }), encoding: 'utf8', windowsHide: true, timeout: 20000 });
    assert.deepEqual(trackCells(r.stdout), [['price', '-', '기한 01-05']]);
    // 머리 줄 다음, 표 앞이다
    assert.match(r.stdout, /^track-board \| .*\n내 차례 1건\n {2}price · 기한 지난 협의 · \d+일 지남\n못 읽음: price \(진행 파일 price\.progress\.md 의 태스크 표\)\n탭 이름 /);
    assert.equal(r.status, 0);
    // 결정 기록만 남아도 「레포 없음」 한 줄로 끝내지 않는다
    unlinkSync(path.join(root, 'personal', 'tracks', 'price.progress.md'));
    writeFileSync(path.join(root, 'personal', 'tracks', 'price.decisions.md'), '- Q1 · 2026-01-02 09:00 — 남은 질문인가?\n');
    const left = spawnSync(process.execPath, [SCRIPT], { cwd: root, env: envWithPath(root, { SESSION_KIT_CONFIG: file }), encoding: 'utf8', windowsHide: true, timeout: 20000 });
    assert.match(left.stdout, /\n내 차례 1건\n {2}price \(트랙 없음\) · 질문 Q1 · \d+일 전: 남은 질문인가\?\n탭 이름 /);
    // 한 번만 실행할 때는 7건으로 줄이지 않는다
    writeFileSync(path.join(root, 'personal', 'tracks', 'price.decisions.md'), Array.from({ length: 9 }, (_, i) => `- Q${i + 1} · 2026-01-02 09:00 — 질문 ${i + 1}\n`).join(''));
    const all = spawnSync(process.execPath, [SCRIPT], { cwd: root, env: envWithPath(root, { SESSION_KIT_CONFIG: file }), encoding: 'utf8', windowsHide: true, timeout: 20000 });
    assert.match(all.stdout, /\n내 차례 9건\n(?: {2}price .*\n){9}탭 이름 /);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('실행: --watch 는 내 차례를 7건까지 보이고 줄을 터미널 폭에 맞춘다', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'track-board-'));
  try {
    const file = path.join(root, 'config.json');
    writeFileSync(file, JSON.stringify({ workspaces: { personal: { root, repos: [] } } }));
    mkdirSync(path.join(root, 'personal', 'tracks'), { recursive: true });
    writeFileSync(path.join(root, 'personal', 'tracks', 'price.decisions.md'), Array.from({ length: 9 }, (_, i) => `- Q${i + 1} · 2026-01-02 09:00 — 쿠폰 칸을 결제 화면과 장바구니 가운데 어디에 두나?\n`).join(''));
    const columns = path.join(root, 'columns.cjs');
    writeFileSync(columns, 'process.stdout.columns = 50;'); // 파이프에는 폭이 없다
    const child = spawn(process.execPath, ['-r', columns, SCRIPT, '--watch', '60'], { cwd: root, env: envWithPath(root, { SESSION_KIT_CONFIG: file }), windowsHide: true });
    const closed = new Promise((resolve) => child.on('close', resolve));
    let out = '';
    await new Promise((resolve) => {
      child.stdout.setEncoding('utf8').on('data', (d) => { out += d; if (/\n탭 이름 .*\n/.test(out)) resolve(); });
      closed.then(resolve);
    });
    child.kill();
    await closed;
    const lines = out.split('\n').slice(1, 10);
    assert.equal(lines[0], '내 차례 9건');
    for (const line of lines.slice(1, 8)) assert.match(line, /^ {2}price \(트랙 없음\) · 질문 Q\d · .*…$/);
    assert.deepEqual(lines.filter((l) => displayWidth(l) > 50), []);
    assert.equal(lines[8], '  … 외 2건');
  } finally {
    await rm(root, CLEAN);
  }
});

test('실행: 병합된 트랙을 병합됨으로 보이고, 레포 하나가 실패하면 표 아래 ERROR 줄과 종료코드 1', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'track-board-'));
  try {
    const g = (...args) => execFileSync('git', ['-C', path.join(root, 'shop-web'), '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { windowsHide: true });
    mkdirSync(path.join(root, 'shop-web'));
    g('init', '-q', '-b', 'develop');
    g('commit', '-q', '--allow-empty', '--no-verify', '-m', 'init');
    g('checkout', '-q', '-b', 'feat/cart');
    g('commit', '-q', '--allow-empty', '--no-verify', '-m', 'a');
    g('checkout', '-q', 'develop');
    g('merge', '-q', '--ff-only', 'feat/cart');
    g('worktree', 'add', '-q', path.join(root, 'shop-web-cart'), 'feat/cart');
    const file = path.join(root, 'config.json');
    writeFileSync(file, JSON.stringify({ workspaces: { shop: { root, repos: shop().repos } } })); // shop-api 폴더는 없다
    const gitDir = execFileSync('git', ['--exec-path'], { encoding: 'utf8', windowsHide: true }).trim();
    const r = spawnSync(process.execPath, [SCRIPT], { cwd: root, env: envWithPath(gitDir, { SESSION_KIT_CONFIG: file }), encoding: 'utf8', windowsHide: true, timeout: 20000 });
    assert.deepEqual(trackCells(r.stdout), [['(root)', 'web', '진행'], ['cart', 'web', '병합됨 · 정리 필요']]);
    assert.match(r.stdout.trimEnd().split('\n').at(-1), /^ERROR: api: git -C .*shop-api /);
    assert.equal(r.stdout.split('\n')[1], '내 차례 없음 (못 읽은 것 있음)');
    assert.equal(r.status, 1);
  } finally {
    await rm(root, CLEAN);
  }
});

test('합쳐서 병합하고 원격 브랜치를 지운 트랙: MR 을 모르면 지워졌다고 알리고, MR 의 sha 가 맞으면 할 일이 없다', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'track-board-'));
  try {
    const at = (dir, ...args) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { windowsHide: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const web = path.join(root, 'shop-web');
    const cart = path.join(root, 'shop-web-cart');
    const remote = path.join(root, 'remote.git');
    mkdirSync(web);
    at(root, 'init', '-q', '--bare', '-b', 'develop', remote);
    at(web, 'init', '-q', '-b', 'develop');
    at(web, 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'init');
    at(web, 'remote', 'add', 'origin', remote);
    at(web, 'push', '-q', '--no-verify', '-u', 'origin', 'develop');
    at(web, 'worktree', 'add', '-q', '-b', 'feat/cart', cart);
    mkdirSync(path.join(cart, 'docs', 'plans'), { recursive: true });
    writeFileSync(path.join(cart, 'docs', 'plans', 'cart.progress.md'), '## 메타\n\n| 항목 | 값 |\n| - | - |\n| 브랜치 | feat/cart |\n\n## 태스크\n\n| 태스크 | 상태 |\n| - | - |\n| T1 | 완료 |\n');
    at(cart, 'add', '-A');
    at(cart, 'commit', '-q', '--no-verify', '-m', 'a');
    at(cart, 'push', '-q', '--no-verify', '-u', 'origin', 'feat/cart');
    const look = async (mrs) => {
      const data = await collectRows({ name: 'shop', root, repos: [{ name: 'shop-web', side: 'web' }], baseBranch: 'develop' });
      const side = data.rows.find((r) => r.suffix === 'cart').sides.web;
      return { status: judgeStatus(side, side.facts, mrs.web?.[0]), lines: boardTurnLines(boardTurn(data, { mrs, baseBranch: 'develop', today: '2026-01-10' }), { failed: false }) };
    };
    const head = at(cart, 'rev-parse', 'HEAD').trim();
    const merged = { web: [{ ...mrOf(1, 'merged', head), source_branch: 'feat/cart' }] };
    assert.match((await look({})).lines[1], /^ {2}cart · 병합 승인 · /);
    at(web, 'merge', '-q', '--squash', 'feat/cart');
    at(web, 'commit', '-q', '--no-verify', '-m', 'squash');
    at(web, 'push', '-q', '--no-verify', 'origin', 'develop', ':feat/cart');
    at(web, 'fetch', '-q', '--prune');
    assert.deepEqual(await look({}), { status: '진행', lines: ['내 차례 1건', '  cart · 커밋 · 푸시: web(원격 브랜치 지워짐)'] });
    assert.deepEqual(await look(merged), { status: '병합됨', lines: ['내 차례 없음'] });
  } finally {
    await rm(root, CLEAN);
  }
});

test('실행: 원본 폴더의 상태는 origin/<브랜치> 와 견준다 — 앞선 커밋이 있으면 진행, 뒤처졌으면 푸시됨', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'track-board-'));
  try {
    const repo = path.join(root, 'shop-web');
    const g = (...args) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { windowsHide: true });
    mkdirSync(repo);
    g('init', '-q', '-b', 'develop');
    for (const m of ['a', 'b']) g('commit', '-q', '--allow-empty', '--no-verify', '-m', m);
    g('remote', 'add', 'origin', path.join(root, 'none.git'));
    const file = path.join(root, 'config.json');
    writeFileSync(file, JSON.stringify({ workspaces: { shop: { root, repos: [{ name: 'shop-web', side: 'web' }] } } }));
    const gitDir = execFileSync('git', ['--exec-path'], { encoding: 'utf8', windowsHide: true }).trim();
    const state = () => {
      const r = spawnSync(process.execPath, [SCRIPT], { cwd: root, env: envWithPath(gitDir, { SESSION_KIT_CONFIG: file }), encoding: 'utf8', windowsHide: true, timeout: 20000 });
      return trackCells(r.stdout)[0][2];
    };
    g('update-ref', 'refs/remotes/origin/develop', 'HEAD~1');
    assert.equal(state(), '진행');
    g('update-ref', 'refs/remotes/origin/develop', 'HEAD');
    g('reset', '-q', '--hard', 'HEAD~1');
    assert.equal(state(), '푸시됨');
    writeFileSync(path.join(repo, '.git', 'refs', 'remotes', 'origin', 'develop'), `${'1'.repeat(40)}\n`); // 없는 커밋이라 레포의 상태를 읽지 못한다
    assert.equal(state(), '?');
  } finally {
    await rm(root, CLEAN);
  }
});

test('실행: 모르는 작업공간 이름 -> 이름 목록과 종료코드 1', () => {
  const r = runInEmptyWorkspace(['--workspace', 'shop']);
  assert.equal(r.stdout, 'ERROR: unknown workspace "shop". Workspaces: personal\n');
  assert.equal(r.status, 1);
});

test('실행: 정션 경로로 불러도 돈다', (t) => {
  const r = runInEmptyWorkspace([], (root, run) => {
    const link = path.join(root, 'link');
    try {
      symlinkSync(path.dirname(SCRIPT), link, 'junction');
    } catch (e) {
      t.skip(`junction not available: ${e.code}`);
      return null;
    }
    try {
      return run(path.join(link, 'track-board.mjs'));
    } finally {
      unlinkSync(link); // 임시 폴더를 지우기 전에 끊는다. 링크를 따라가 원본을 지우지 않게 한다
    }
  });
  if (!r) return;
  assert.equal(r.stdout, '레포 없음 (작업공간 personal)\n');
  assert.equal(r.status, 0);
});
```

### `skills/control-session/find-cwd.ps1`

설치 자리: ~/.claude/skills/control-session/find-cwd.ps1 (선택, Windows 만)

```powershell
# Lists processes whose current directory contains $Needle (read-only).
# Use when a worktree folder will not delete (Device or resource busy).
# ASCII only: PowerShell 5.1 reads BOM-less .ps1 as ANSI.
param([Parameter(Mandatory=$true)][string]$Needle)
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class CwdReader {
  [StructLayout(LayoutKind.Sequential)]
  struct PBI { public IntPtr r1; public IntPtr Peb; public IntPtr r2a; public IntPtr r2b; public IntPtr Pid; public IntPtr r3; }
  [DllImport("ntdll.dll")] static extern int NtQueryInformationProcess(IntPtr h, int c, ref PBI p, int l, out int rl);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(int a, bool i, int pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll")] static extern bool ReadProcessMemory(IntPtr h, IntPtr a, byte[] b, int s, out IntPtr r);
  [DllImport("kernel32.dll")] static extern bool IsWow64Process(IntPtr h, out bool w);
  public static string Get(int pid) {
    IntPtr h = OpenProcess(0x0410, false, pid);
    if (h == IntPtr.Zero) return null;
    try {
      bool wow; IsWow64Process(h, out wow); if (wow) return "(32bit)";
      PBI p = new PBI(); int rl;
      if (NtQueryInformationProcess(h, 0, ref p, Marshal.SizeOf(p), out rl) != 0) return null;
      byte[] b = new byte[8]; IntPtr r;
      if (!ReadProcessMemory(h, p.Peb + 0x20, b, 8, out r)) return null;
      IntPtr pp = (IntPtr)BitConverter.ToInt64(b, 0);
      byte[] us = new byte[16];
      if (!ReadProcessMemory(h, pp + 0x38, us, 16, out r)) return null;
      int len = BitConverter.ToUInt16(us, 0);
      IntPtr buf = (IntPtr)BitConverter.ToInt64(us, 8);
      byte[] s = new byte[len];
      if (!ReadProcessMemory(h, buf, s, len, out r)) return null;
      return System.Text.Encoding.Unicode.GetString(s);
    } finally { CloseHandle(h); }
  }
}
'@
$denied = 0
foreach ($p in Get-Process) {
  $cwd = $null
  try { $cwd = [CwdReader]::Get($p.Id) } catch {}
  if ($null -eq $cwd) { $denied++ ; continue }
  if ($cwd -like "*$Needle*") { "{0} {1} cwd={2}" -f $p.Id, $p.ProcessName, $cwd }
}
"unreadable=$denied total=$((Get-Process).Count)"
```

### `skills/work-session/SKILL.md`

설치 자리: ~/.claude/skills/work-session/SKILL.md

````markdown
---
name: work-session
description: 작업 세션 시작·종료 절차 — 짝 워크트리 하나에서 트랙 하나를 맡고, 기록은 자기 진행 파일에 쓴다. 종료 때 닫기 전 기록을 한다. 기획 트랙(plan- 워크트리에서 기획 문서 작성)과 시험 세션(test- 워크트리에서 커밋 없는 시험)도 맡는다. Use when 짝 워크트리 창에서 트랙 작업·기획 문서 작성·커밋 없는 시험을 시작하거나 마칠 때. 트리거 — "작업 세션 시작", "작업 세션 종료", "트랙 시작", "트랙 마무리", "이 워크트리에서 작업", "기획 트랙", "기획 문서 작성", "시험 세션 시작", "시험 세션 종료". 쓰지 않는 때 — 관제 창에서 트랙·세션을 새로 열거나 여러 트랙을 정리할 때(control-session).
---

# 작업 세션

작업 세션은 짝 워크트리 하나에서 트랙 하나만 맡는다.
통합 세션(관제 창, [control-session](../control-session/SKILL.md))이 트랙을 열고 정리한다.
작업 세션은 관제를 하지 않는다. 다른 트랙 현황은 `/pair-status` 커맨드로 보기만 한다.
작업 세션의 기록 자리는 자기 진행 파일이다. 공유 메모리는 자기 토픽 파일과 `MEMORY.md` 의 자기 줄만 고친다.
워크트리가 없는 트랙(협의 · 단발)은 이 스킬이 맡지 않는다. [TRACK_OPEN.md](../control-session/TRACK_OPEN.md) 「협의 · 단발 트랙 개설」 절을 따른다.

## 먼저 읽을 파일

아래 일을 하기 전에 그 파일을 끝까지 읽는다.

| 할 일 | 먼저 읽을 파일 |
| - | - |
| 폴더 접미사가 `plan-` 으로 시작하는 창의 모든 일 | `~/.claude/skills/work-session/PLAN_TRACK.md`([PLAN_TRACK.md](PLAN_TRACK.md)) |
| 폴더 접미사가 `test-` 로 시작하는 창의 모든 일 | `~/.claude/skills/work-session/TEST_SESSION.md`([TEST_SESSION.md](TEST_SESSION.md)) |
| `<기본 브랜치>` 로 가는 MR · PR · 병합 | `~/.claude/skills/work-session/MERGE.md`([MERGE.md](MERGE.md)) |
| `decide.mjs` 를 처음 쓴다 | `~/.claude/skills/control-session/DECISIONS.md`([DECISIONS.md](../control-session/DECISIONS.md)) |

- 파일을 읽지 못하면, 멈추고 사용자에게 알린다.
- 대화가 압축된 뒤 그 파일의 본문이 보이지 않으면, 다음 행동 전에 다시 읽는다.

## 이름과 설정

설정 파일은 `~/.claude/session-kit/config.json` 이다. 환경 변수 `SESSION_KIT_CONFIG` 가 있으면, 그 경로를 쓴다.
`workspaces` 가운데 `root` 가 이 폴더를 담은 작업공간의 값을 쓴다.

| 자리표시 | 뜻 | 값의 자리 |
| - | - | - |
| `<레포>` | 레포 폴더 이름(예: `myapp-web` · `myapp-api`) | `repos` 의 `name` |
| `<접미사>` | 워크트리 폴더 이름의 끝부분. 짝을 맺는 열쇠다 | 폴더 이름 `<레포>-<접미사>`(예: `myapp-web-login`) |
| `<홈 레포>` | 진행 파일을 두는 레포(예: `myapp-api`) | `homeRepo`. 없으면 `repos` 의 첫 항목 |
| `<기본 브랜치>` | 작업 브랜치가 병합되는 브랜치 | `baseBranch`. 없으면 `develop` |
| `<배포 브랜치>` | 배포에 쓰는 브랜치(예: `stage` · `production`) | `deployBranches` |
| `<등급 명령>` | 병합 전에 커밋의 위험도를 판정하는 명령 | `riskCommand`. 없거나 `null` 이면 등급 명령이 없다 |
| `<기록 폴더>` | 모든 트랙의 결정 기록을 두는 폴더. git 밖이다 | 설정 파일 옆의 `<작업공간>/tracks`. `<작업공간>` 은 `workspaces` 의 키다 |

- 세션(Claude)이 설정 파일을 열어 읽는다. 꼴은 [control-session](../control-session/SKILL.md) 「이름과 설정」 절이다.
- 이 문서와 딸린 파일은 레포가 web · api 둘인 작업공간을 예로 쓴다.
  - 레포가 하나이면, 짝 레포에 하는 단계를 건너뛴다.
  - 레포가 셋 이상이면, 짝 레포에 하는 단계를 레포마다 되풀이한다.

## 결정 기록

자기 트랙의 질문과 결정은 `decide.mjs` 로 적는다. 자리는 `<기록 폴더>/<접미사>.decisions.md` 다.
진행 파일 「결정 기록」 절의 표시 구역은 그 사본이다.

```
node ~/.claude/skills/control-session/decide.mjs add <접미사> '<결정>'
```

- 정한 즉시 `add` 로 적는다. 다른 트랙에 걸친 결정이면, 그 트랙의 이름으로도 적는다.
- 답 · 승인 · 행동을 기다리며 일이 막히면, `ask` 로 적은 뒤 묻는다. 답이 오면, `answer` 로 적는다.
- `answer` 는 사용자나 상대가 실제로 답했을 때만 쓴다. 짐작한 답을 적지 않는다.
- 서브에이전트는 `decide.mjs` 를 쓰지 않는다. 결정 거리를 보고하면, 이 세션이 바로 적는다.
- 비밀값과 개인정보는 가리고 적는다. 왜: `export` 가 레포에 커밋되는 파일로 옮긴다.
- 본문은 작은따옴표로 감싼다. 왜: 큰따옴표 안의 백틱과 `$` 는 셸이 실행한다.
- 태스크를 시작할 때마다 자기 결정 기록을 다시 읽는다. 파일이 없으면, 아직 결정이 없다.
  - 왜: 다른 창이 이 트랙의 결정을 적을 수 있다. 알림 훅은 이 창에 입력이 있을 때만 알린다.
    - 입력 없이 이어서 일하는 동안에는 알림이 오지 않는다. 훅을 걸지 않은 환경도 있다.
  - 새 결정이 요구를 더하면, 요구 표에 한 행을 더한다.
- 대화에 `결정 기록 · 트랙` 으로 시작하는 알림이 들어오면, 하던 일과 맞는지 먼저 본다.
  - 하던 일과 어긋나면, 사용자에게 알린다.
  - 기다리던 답이면, 그 태스크의 `상태` · `결과` 칸을 고친다.
  - 알림의 기록을 `decide.mjs` 로 다시 적지 않는다. 다른 창이 이미 적은 결정이다.

## 기획 트랙

폴더 접미사가 `plan-` 으로 시작하면, 기획 트랙이다.

- 「시작 절차」 1 단계 전에 [PLAN_TRACK.md](PLAN_TRACK.md) 를 끝까지 읽는다.
- 읽기 전에는 기획 문서와 진행 파일을 만들지 않는다.
- 코드를 고치지 않는다. 쓰기 범위는 기획 문서와 진행 파일이다.
  - 예외는 PLAN_TRACK.md 「종료」 2 단계뿐이다.
- 사용자 결정이 필요하면, `ask` 로 적고 묻는다. 기획 문서의 표시 구역을 손으로 고치지 않는다.
- 열린 질문이 1개라도 있으면, 요구사항을 정본으로 옮기지 않는다.
- 문서 레포가 정본 레포가 아니면, 정본을 고치지 않는다. 종료 요약에 옮길 R 번호와, 옮길 트랙을 정한 `D<번호>` 를 적는다.
- 커밋하지 않는다. 커밋 · 푸시는 사용자가 한다.

## 시험 세션

폴더 접미사가 `test-` 로 시작하면, 시험 세션이다.

- 「시작 절차」 1 단계 전에 [TEST_SESSION.md](TEST_SESSION.md) 를 끝까지 읽는다.
- 읽기 전에는 서버 · DB · 브라우저를 쓰지 않는다.
- 코드를 고치지 않는다. 결함을 찾으면, 진행 파일 「결정 기록」 절의 표시 구역 아래에 적는다.
- 커밋하지 않는다. 진행 파일도 커밋하지 않는다.
- 공유 환경(dev · stage)에 쓰면, 실행 직전에 사용자 승인을 직접 받는다.
  - 통합 세션의 승인으로 대신하지 않는다.
  - 승인 범위 밖 쓰기가 필요하면, 멈추고 다시 승인받는다.
- 브라우저를 쓰면, 대상 브라우저를 사용자가 고르게 한다. 연결이 1개여도 묻는다.
- 승인받지 않은 「저장」 · 「취소」 버튼을 누르지 않는다. 공유 환경 쓰기가 될 수 있다.
- 기록과 보고에서 개인정보를 가린다.
- 만든 시험 데이터는 종료 전에 지우거나 원복한다. 남기면, 목록과 이유를 적는다.
- 남길 사실은 종료 전에 공유 메모리의 자기 토픽 파일에 직접 적는다. 통합 세션에 맡기지 않는다.
  - 왜: 시험 진행 파일은 커밋되지 않는다. 워크트리와 함께 사라진다.

## 시작 절차

통합 세션이 herdr 로 연 세션이면, 첫 지시가 아래 가운데 하나로 온다.
「작업 세션 시작」 · 「기획 트랙 시작」 · 「시험 세션 시작」이다.
그 뒤의 지시는 사용자가 이 창에 직접 한다. 통합 세션은 지시를 중계하지 않는다.

1. 현황판 스크립트를 1회 실행한다.
   ```
   node ~/.claude/skills/control-session/pair-status.mjs
   ```
   - 스크립트는 control-session 폴더의 것을 그대로 쓴다. 복사하지 않는다.
   - 종료코드가 1 이면, `ERROR:` 줄을 사용자에게 보인다.
     - 첫 줄이 `ERROR:` 이면, 설정이나 폴더가 틀렸다. 멈춘다.
     - 첫 줄이 `내 차례` 로 시작하면, 일부만 실패했다. 실패한 것이 이 트랙의 레포나 결정 기록이면, 멈춘다. 아니면, 계속한다.
   - 왜: 한 레포의 메인 세션이 두 레포 상태용 git 명령을 세션당 약 22회 반복했다.
2. 출력에서 자기 폴더의 접미사 행을 찾는다.
   - 접미사는 폴더 이름 `<레포>-<접미사>` 의 끝부분이다.
   - 출력 읽는 법은 [control-session](../control-session/SKILL.md) 「출력 읽는 법」 절을 따른다.
   - 「내 차례」와 「상대 답 대기」에 이 트랙의 줄이 있으면, 사용자에게 알린다. 다른 트랙의 줄은 보고하지 않는다.
3. 그 행의 플래그를 확인한다.
   - `MISMATCH` 가 있으면, 멈추고 사용자에게 묻는다.
   - `MISSING` 이 있으면, 멈추고 사용자에게 묻는다.
   - 트랙이 레포 둘 이상을 고치고 `UNPAIRED` 가 있으면, 멈추고 사용자에게 묻는다.
   - 다른 플래그가 있으면, 사용자에게 알리고 계속한다.
   - 자기 행의 `state:` 가 `병합됨` 이면, 이미 병합한 트랙이라고 알린다.
   - 왜(추론): 짝이 어긋난 채로 고치면, 한쪽 레포의 다른 브랜치를 근거로 판단하게 된다.
4. 자기 진행 파일을 읽는다.
   - 자리: 그 트랙의 `<홈 레포>` 워크트리 `docs/plans/<slug>.progress.md` 다.
   - 그 트랙에 `<홈 레포>` 워크트리가 없으면, `repos` 순서로 그 트랙의 첫 워크트리를 쓴다. 경로는 같다.
   - 이 트랙의 진행 파일이 짝의 다른 워크트리에 이미 있으면, 그 파일을 쓴다. 새로 만들지 않는다.
   - 기획 트랙이면, 자기 워크트리의 같은 경로를 쓴다.
   - 진행 파일이 여럿이면, 「메타」 `브랜치` 가 이 워크트리의 브랜치와 같은 파일이 이 트랙의 것이다.
     - 같은 파일이 없거나 여럿이면, 사용자에게 어느 트랙인지 묻는다.
   - 진행 파일이 없으면, 템플릿 `~/.claude/skills/work-session/PROGRESS_TEMPLATE.md` 로 만든다.
     - 「메타」와 요구 표는 [TRACK_OPEN.md](../control-session/TRACK_OPEN.md) 「트랙 개설」 3~5 단계로 채운다.
   - 결정 기록도 읽는다. 자리는 위 「결정 기록」 절이다. 표시 구역의 사본보다 이 파일이 최신이다.
   - 「태스크」 표가 템플릿 자리표시뿐이면, 할 일로 채운다.
     - 왜: 태스크가 모두 `완료` 일 때만 현황에 「눈 확인」 · 「마무리 필요」 · 「커밋 · 푸시」 · 「병합 승인」이 나온다.
     - 사용자의 눈 확인을 둘 자리는 [DECISIONS.md](../control-session/DECISIONS.md) 「`ask` 로 적지 않는 것」 절을 따른다.
5. 진행 파일의 「완료 기준」 절을 확인한다.
   - 완료 조건이 비어 있으면, 멈추고 사용자에게 묻는다.
   - 비어 있음 = 요구 표에 요구가 없고 체크 목록에도 항목이 없다. 템플릿 자리표시(`<...>`)뿐인 것도 같다.
     - 요구의 `확인 방법` 칸이 비었으면, 이 세션이 채우고 사용자에게 보인다. 묻지 않는다.
     - `결과` 칸이 빈 것은 정상이다.
   - 옛 진행 파일의 체크 목록(`- [ ]` · `- [x]`)은 그대로 쓴다. 표로 바꾸지 않는다.
   - 완료 조건은 이 절에만 둔다. 다른 절이나 다른 파일에 옮겨 적지 않는다.
   - 왜(추론): 완료 조건이 두 곳에 있으면 한쪽만 고쳐져 서로 갈린다.
6. 트랙 범위 안의 파일만 고친다.
   - 범위는 진행 파일의 「메타」 목표 · 「태스크」 · 「제약·금지」 절이다.
   - 범위 밖 결함을 보면, 진행 파일 「결정 기록」 절의 표시 구역 아래에 적는다.
   - 왜(추론): 한 워크트리에 두 트랙의 변경이 섞이면, 통합 세션이 트랙별 상태를 가를 수 없다.

완료 기준: 자기 행의 플래그를 확인했다. 결정 기록을 읽었다. 진행 파일의 완료 기준과 태스크가 채워져 있다.

## 작업 중 규칙

- 태스크 상태가 바뀌면, 「태스크」 표의 `상태` 칸을 고친다.
  - 상태 단어는 `대기` · `진행` · `완료` · `막힘` 넷만 쓴다. 끝 괄호는 붙여도 된다(`막힘(승인 필요)`).
  - 왜: 현황판 스크립트가 이 칸을 센다. 네 단어 밖이면 그 파일은 `unparsed` 가 된다(`pair-status.mjs` 의 `parseProgressTable`).
- 질문과 결정은 위 「결정 기록」 절대로 적는다. 그 밖의 기록 거리는 자기 진행 파일에 쓴다.
  - 발견과 제약은 「결정 기록」 절의 표시 구역 아래에 쓴다.
  - 왜: 창을 언제 닫아도, 다음 창이 파일로 이어받는다.
- 일하는 중에 새 요구가 생기면, 요구 표에 다음 R 번호로 한 행을 더한다.
- 푸시 · 병합 · 배포 상태를 진행 파일이나 메모리에 적지 않는다. 상태는 스크립트가 git 에서 읽는다.
- 공유 메모리에는 트랙의 한 줄 요약과 다시 묻지 않을 결정만 남긴다. 예외는 위 「시험 세션」의 남길 사실이다.
  - `MEMORY.md` 는 Edit 로만 고친다. Write 로 파일 전체를 다시 쓰지 않는다.
  - 자기 워크트리 경로로 만든 메모리 폴더에 쓰지 않는다. 다른 창이 싣지 않는다.
  - 자리와 자세한 규칙은 [control-session](../control-session/SKILL.md) 「공유 메모리 쓰기」 절이다.
- 커밋 · 푸시는 사용자가 지시할 때만 한다. 예외는 「종료 절차」 6 단계의 진행 파일 하나다.
- 작업 세션은 다른 트랙을 열거나 정리하지 않는다. 그 일은 통합 세션(관제 창)이 한다.
  - 띄워 두는 현황 표는 [TRACK_BOARD.md](../control-session/TRACK_BOARD.md) 를 본다.
- 실행 자원은 아래 표를 따른다. 「동시 실행」은 작업 세션 전체에서 센다.

  | 대상 | 동시 실행 | 조건 |
  | - | - | - |
  | 단위 테스트(DB 를 안 쓰는 것) | 제한 없음 | - |
  | API 서버 · FE 개발 서버 | 여러 개 가능 | 포트가 달라야 한다. 쓰는 포트를 진행 파일에 적는다 |
  | DB 에 쓰는 테스트(e2e · 통합) | 여러 개 가능 | 테스트 데이터(조직 · 계정 · 날짜)가 겹치지 않을 때만. 겹치거나 모르면 1개 |
  | 별도 docker DB | 제한 없음 | - |
  | 공통 | - | 실행 전에 대상 환경(실 DB · docker)을 사용자에게 승인받는다. 답은 「메타」 `승인` 칸에만 적는다 |

  - 쓰는 포트 · DB · 테스트 데이터는 진행 파일 「메타」 표의 `실행 환경` 칸에 한 줄로 적는다.
  - 대상 환경은 설정(DataSource · 프록시 대상)으로 확인한다. 프로파일 이름으로 추정하지 않는다.
    - 왜: 이름이 `local` 인 프로파일이 공유 dev DB 를 향한 실례가 있었다.
  - 포트를 나누는 예: FE 개발 서버 설정의 사본이 원본을 import 하고, API 프록시 타깃 포트만 덮어쓴다.
  - e2e 가 고정 테스트 데이터를 쓰는지 확인하지 않았으면, 「모르면 1개」를 따른다.
  - Gradle 데몬을 쓰면, 데몬은 PID 를 지정해서 정리한다. `gradlew --stop` 은 쓰지 않는다.
    - 왜: `gradlew --stop` 은 계정의 데몬을 모두 끈다. 다른 워크트리의 서버까지 내려간다.
- 보고 언어를 정했으면, 보고 · 진행 파일 · 커밋 메시지를 그 언어로 쓴다. 기획 트랙과 시험 세션도 같다.
  - 서브에이전트가 다른 언어로 보고해도, 정한 언어로 옮겨 보고한다.
  - 서브에이전트에 맡기는 프롬프트에 보고 언어를 적는다.
  - 왜: 작업 세션이 정한 언어 밖으로 보고한 실례가 있다. 서브에이전트 보고 뒤와 컨텍스트 130k 를 넘은 후반이었다.

## 종료 절차

1. 「완료 기준」 절에 요구마다 결과를 적는다. 병합하기 전에 적는다.
   - 충족이면, `결과` 칸에 근거 명령과 결과 줄을 쓴다. 확인 방법이 `사용자` 이면, 답과 날짜를 쓴다.
   - 미충족이거나 확인하지 못했으면, `결과` 칸을 비워 둔다. 4 단계 「종료 요약」에 R 번호와 이유를 쓴다.
   - 옛 체크 목록이면, 충족은 `- [x]` 와 근거, 미충족은 `- [ ]` 와 이유로 쓴다.
   - 결과가 빈 R 이 있으면, 트랙이 끝났다고 보고하지 않는다. 통합 세션은 그 트랙을 닫지 않는다.
     - 태스크가 모두 끝났으면, 현황에 「마무리 필요」나 「눈 확인」으로 나온다.
   - 왜: 병합한 뒤에 진행 파일을 고치면, 상태가 `병합됨 · 미커밋 있음` 이 된다.
2. 「태스크」 표의 `상태` 칸과 `결과` 칸을 고친다.
3. 이번 세션에서 정했는데 적지 않은 결정과 질문을 `add` · `ask` 로 적는다.
   - 표시 구역에 기록이 있는데 결정 기록 파일이 없으면, 통합 세션이 이미 닫은 트랙이다. `decide.mjs` 를 쓰지 않는다.
     - 5 단계의 `export` 와 6 단계를 건너뛴다. 통합 세션이 닫았다는 것과 적지 못한 결정을 사용자에게 알린다.
4. 「종료 요약」 절에 결과를 적는다.
   - 템플릿 항목(완료 · 막힘 · 미착수 · 변경 파일 · 남은 레드 · 다음 확인 사항 · 문서 갱신 필요)을 채운다.
   - 옛 진행 파일에 `다음 확인 사항` 이나 `문서 갱신 필요` 항목이 없으면, 더한다. 필요 없으면 `없음` 을 쓴다.
   - 열린 질문은 여기에 옮겨 적지 않는다. 5 단계의 `export` 가 표시 구역에 넣는다.
5. 아래 「닫기 전 기록」을 한다. 그다음 `export` 를 돌린다.
   ```
   node ~/.claude/skills/control-session/decide.mjs export <접미사>
   ```
   - 종료코드가 1 이면, `ERROR:` 줄을 사용자에게 보인다. 옮겼다고 보고하지 않는다.
   - 결정 기록이 없는데 표시 구역에 기록이 있다는 오류이면, 3 단계의 이미 닫은 트랙이다. 거기서 정한 대로 한다.
6. 작업 브랜치를 푸시했으면, 아래 「기본 브랜치 병합」 절을 따른다. 시험 세션이면, 이 단계를 건너뛴다.
   - 일을 마쳤는데 커밋이나 푸시의 지시가 없으면, 사용자에게 먼저 묻는다. 아래를 한 메시지에 넣는다.
     - 커밋 · 푸시를 해도 되나. 이것은 `ask` 로 적지 않는다.
       - 이유는 [DECISIONS.md](../control-session/DECISIONS.md) 「`ask` 로 적지 않는 것」 표에 있다.
     - 푸시한 뒤 병합해도 되나. 묻기 전에 `ask` 로 적는다.
       - 등급 명령이 있으면, 아래를 함께 알린다.
         - 등급은 푸시한 뒤에 나온다. `fail` 이 나오면 다시 묻는다.
         - 리뷰 안 된 커밋이 있어도 다시 묻지 않는다. 병합한 뒤 그 커밋을 보고한다.
     - 사용자의 답을 기다리는 열린 질문.
   - 답은 `answer` 로 적는다. `export` 를 다시 돌린 뒤 커밋한다.
   - 병합하기 전에 진행 파일을 커밋하고 푸시한다. 따로 묻지 않는다.
   - 병합한 뒤에는 이 세션이 진행 파일을 커밋하지 않는다. 뒤늦은 답은 `결과` 칸에만 적는다.
   - 기획 트랙이면, 이 단계와 7 단계 대신 [PLAN_TRACK.md](PLAN_TRACK.md) 「종료」 6 · 7 단계를 한다.
7. 사용자에게 진행 파일 경로를 알린다. 이 창은 그 뒤 언제든 닫아도 된다.

완료 기준: R 마다 결과가 있거나, 「종료 요약」에 빈 이유가 있다. 「종료 요약」에 다음 확인 사항과 문서 갱신 필요 여부가 있다.
`export` 의 마지막 줄을 사용자에게 보고했다. 「닫기 전 기록」의 완료 기준도 채웠다.

이어받기 명령(예: `/handoff`)이 있으면, 작업 세션은 그 명령 대신 이 종료 절차를 쓴다.
왜: 이어받기 명령은 공유 메모리 전체를 정리한다. 작업 세션은 자기 줄만 고친다. 분기 조각은 키트 `snippets/handoff-worktree-branch.md` 다.

### 닫기 전 기록

창을 닫기 전에 아래를 기록 자리에 적는다. 다음 창은 대화 없이 파일만으로 이어받는다.

| 적을 것 | 기록 자리 |
| - | - |
| 결정 | 결정 기록. `add` 로 적는다 |
| 대기 질문 | 결정 기록. `ask` 로 적는다 |
| 미완료 백그라운드 위임 | 진행 파일 「종료 요약」의 `다음 확인 사항` |
| 교정 사건(선택) | `~/.claude/corrections-log.md` 끝 |

- 위임마다 맡긴 일 · 결과 자리(파일 경로) · 상태를 한 줄로 적는다.
- 파일을 고치는 위임이 도는 중이면, 창을 닫지 않는다. 끝난 뒤 다시 기록한다.
- 공유 메모리에 남길 것이 있으면, 이 창이 직접 적는다. 통합 세션에 맡기지 않는다.
- 교정 사건은 사용자가 이번 창에서 「확인 없이 넘김」을 바로잡은 일이다.
  - `~/.claude/corrections-log.md` 가 없으면, 건너뛴다. 알리지 않는다.
  - 파일이 있으면, 파일 머리의 규칙대로 사건마다 한 줄을 Edit 로만 덧붙인다. 추정으로 채우지 않는다.
  - 같은 사건의 줄이 이미 있으면, 덧붙이지 않는다.
- 적을 것이 하나도 없으면, 사용자에게 「기록할 것 없음」이라고 알린다.
- 자세한 절차는 [control-session](../control-session/SKILL.md) 「닫기 전 기록」 절이다.

완료 기준: 결정과 대기 질문이 결정 기록에 있다. 위임이 진행 파일에 있다. 또는 「기록할 것 없음」을 알렸다.

## 기본 브랜치 병합

푸시까지 끝난 작업 브랜치를 `<기본 브랜치>` 에 MR(GitHub 는 PR)로 병합하는 규칙이다.
병합을 시작하기 전에 [MERGE.md](MERGE.md) 를 끝까지 읽는다. 절차와 명령은 그 파일에 있다.

### 범위

- 대상은 작업 브랜치에서 `<기본 브랜치>` 로 가는 MR · 병합뿐이다.
- `<배포 브랜치>` 대상 MR · 병합은 사용자가 지시할 때만 한다.
  - `deployBranches` 설정이 없어도 같다. `<기본 브랜치>` 밖의 대상은 모두 지시를 기다린다.
- 커밋 · 푸시는 사용자가 지시할 때만 한다. 예외는 병합 직전의 진행 파일 하나다(「종료 절차」 6 단계).
- git 쓰기와 MR API 호출은 메인이 한다. 메인은 관제 창이나 작업 세션의 메인이다.
  - 왜: 서브에이전트의 git 쓰기를 훅으로 막는 환경이 있다. 그 환경에서 서브에이전트는 명령만 보고한다.
- 레포가 둘 이상인 트랙이면, 레포마다 따로 판정한다.

### 조건

`<등급 명령>` 이 없으면, 병합할 때마다 사용자에게 묻는다.
`<등급 명령>` 이 있으면, 그 출력으로 아래 조건을 판정한다.

| 조건 | 내용 |
| - | - |
| A | 모든 커밋의 등급이 low 이고 `fail` 판정이 없다 |
| B | low 가 아닌(medium · high) 커밋마다 리뷰 판정이 `pass` 나 `trailer-pass` 다. 모든 커밋에 `fail` 판정이 없다 |

- 판정 대상은 `origin/<기본 브랜치>..origin/<브랜치>` 의 커밋이다. 병합 커밋은 뺀다.
- 판정 값이 `fail` 인 커밋이 하나라도 있으면, 등급과 관계없이 사용자에게 묻는다.
- 조건 A 나 B 를 채우면, 묻지 않고 병합한다.
- 둘 다 채우지 못했고 병합 승인도 아직 없으면, 결과 줄을 보이고 사용자에게 묻는다.
- 명령이 실패하거나 출력이 0줄이면, 멈추고 사용자에게 보고한다.
- 확인한 sha 로만 병합한다. 확인한 뒤에 들어온 커밋은 병합하지 않는다.
- 병합 커밋이 `origin/<기본 브랜치>` 에 있는지 확인한다. 그 전에는 「병합했다」고 보고하지 않는다.

## 틀 파일

| 파일 | 내용 |
| - | - |
| `PROGRESS_TEMPLATE.md` | 진행 파일 틀. 현황판이 「메타」와 「태스크」 표를 읽는다 |
| `PLAN_TEMPLATE.md` | 기획 문서 틀. 요구사항 표 · 결정의 표시 구역 · 실행계획 표를 둔다 |
````

### `skills/work-session/PLAN_TRACK.md`

설치 자리: ~/.claude/skills/work-session/PLAN_TRACK.md

```markdown
# 기획 트랙 — work-session 딸린 파일

[SKILL.md](SKILL.md) 의 「기획 트랙」이 이 파일을 부른다. 「시작 절차」 · 「종료 절차」 · 「기본 브랜치 병합」은 SKILL.md 에 있다.
SKILL.md 「기획 트랙」 절의 금지 줄도 함께 지킨다.

기획 트랙은 코드를 고치지 않는다. 기획 문서 하나와 진행 파일 하나만 쓴다.
기획 트랙의 결과는 코드 트랙이 쓸 요구사항(R)과 결정(D)이다.
역할: 사용자가 결재한다. 통합 세션이 트랙을 연다. 기획 트랙 세션이 문서를 쓴다.

## 문서 자리

`<정본 레포>` 는 요구사항 정본이 있는 레포다. 정본의 기본 자리는 그 레포의 `docs/prd.md` 다.
정본 자리가 다르면, 이 파일의 `docs/prd.md` 를 그 자리로 바꿔 읽는다.

| 기획 범위 | 문서 레포 | 기획 문서 | 워크트리 폴더 |
| - | - | - | - |
| 레포 둘 이상 | `<정본 레포>`(예: `myapp-api`) | `docs/plans/<주제>.md` | `<정본 레포>-plan-<주제>` |
| 레포 하나(예: 화면만) | 그 레포(예: `myapp-web`) | `docs/plans/<주제>.md` | `<레포>-plan-<주제>` |

- 진행 파일은 같은 워크트리의 `docs/plans/<주제>.progress.md` 다.
- 짝 레포 워크트리는 만들지 않는다.
  - 현황판은 `plan-` 접미사 행에 `UNPAIRED` 를 붙이지 않는다(`pair-status.mjs` 의 `isSingleRepoTrack`).
- 레포에 `docs/plans/` 가 없으면, 첫 기획 트랙이 만든다.
  - 레포 문서 목차에 `docs/plans/` 행이 없으면, 종료 요약 「문서 갱신 필요」에 적는다.

## 시작

1. [SKILL.md](SKILL.md) 「시작 절차」 1~3 단계를 한다. 4~6 단계 대신 아래 2~8 단계를 한다.
   - 결정 기록이 이미 있으면, 끝까지 읽는다. 자리는 SKILL.md 「결정 기록」 절이다.
2. 폴더 이름이 위 표의 꼴인지 확인한다.
   - 꼴이 다르면, 멈추고 사용자에게 묻는다.
   - 기획 범위와 문서 레포가 위 표와 다르면, 멈추고 사용자에게 묻는다.
3. 진행 파일을 연다. 없으면, 템플릿 `~/.claude/skills/work-session/PROGRESS_TEMPLATE.md` 로 만든다.
4. 진행 파일 「메타」 표에 `기획 문서` 행이 없으면, 더한다.
   - 값은 레포 루트 기준 경로다(예: `docs/plans/<주제>.md`).
   - 행이 이미 있으면, 그대로 둔다. 5 단계에서 그 경로를 쓴다.
5. `기획 문서` 행의 경로를 확인한다.
   - 경로가 `docs/archive/` 아래면, 이미 종료한 트랙이다. 기획 문서를 새로 만들지 않는다.
   - 이미 종료한 트랙이면, 멈추고 사용자에게 무엇을 할지 묻는다.
   - 그 밖의 경로에 기획 문서가 없으면, 틀 `~/.claude/skills/work-session/PLAN_TEMPLATE.md` 로 만든다.
   - 만들 때 기준줄에 브랜치와 커밋을 적는다. 레포 하나만 다루면, 그 레포만 적는다.
6. 진행 파일 「완료 기준」 절의 요구 표에 아래 세 행 중 없는 것만 쓴다.

   | R | 요구 | 확인 방법 | 결과 |
   | - | - | - | - |
   | R1 | 열린 질문이 0개다 | `decide.mjs export` 의 마지막 줄 | |
   | R2 | 기획 문서의 모든 R 에 검증 방법이 있다 | 「요구사항」 표의 빈 `검증 방법` 칸 수 | |
   | R3 | 기획 문서의 모든 R 이 코드 트랙 하나 이상에 있다 | 「요구사항」 표와 「실행계획」 표 대조 | |

   - 이 표의 R 번호는 진행 파일 안에서만 쓴다. 기획 문서의 R 번호와 이어지지 않는다.
   - 이미 있는 행과 `결과` 칸은 고치지 않는다. 옛 체크 목록(`- [ ]` · `- [x]`)이면, 표로 바꾸지 않고 그대로 쓴다.
   - 왜(추론): 다시 연 트랙에서 덮어쓰면, 앞선 창의 확인 기록이 사라진다.
7. 「완료 기준」의 요청 원문을 요구로 나눠 기획 문서 「요구사항」 표에 쓴다.
   - 요청 원문이 없으면, 사용자의 말을 그대로 먼저 적는다. 비밀값과 개인정보만 가린다.
   - 첫 질문을 할 때 이 표를 함께 보인다. 빠진 요구가 있는지 한 번만 묻는다.
   - 표에 이미 R 이 있으면, 빠진 요구만 더한다.
8. 진행 파일 「태스크」 표가 템플릿 자리표시뿐이면, 기획할 일로 채운다. 예: 요구사항 정리 · 방안 비교 · 실행계획 · 정본 옮기기.
   - 왜: 태스크가 모두 `완료` 일 때만 현황에 「커밋 · 푸시」와 「병합 승인」이 나온다.

완료 기준: 진행 파일 메타에 `기획 문서` 행이 있고, 그 경로에 기획 문서가 있다. 요청 원문과 태스크가 진행 파일에 있다.

## 진행

- 요구사항을 끌어낼 때는 사용자에게 질문을 하나씩 한다. 인터뷰용 명령이 있으면, 사용자에게 안내한다.
  - 답이 요구이면, R 행의 `출처` 칸에 날짜를 적는다. 답이 선택이면, 결정으로 적고 `출처` 칸에 D 번호를 쓴다.
- 화면을 기획하면, 레포의 UI 규칙 문서와 UI 가이드 스킬이 있으면 따른다.
- 이해관계자 공유 문서가 필요하면, 공유 문서용 스킬이 있으면 그것으로 만든다.
  - 기획 문서에는 그 산출물의 경로만 적는다.
- 위 스킬과 규칙 문서의 내용은 기획 문서에 옮겨 적지 않는다. 링크만 적는다.
  - 왜(추론): 옮겨 적으면 원본만 고쳐지고 사본은 낡는다.
- 기획 문서는 간결한 규칙 문체(STE)로 쓴다. 한 문장에 행동 하나를 쓰고, 조건은 문장 앞에 둔다.
- 쓰기 범위는 기획 문서와 진행 파일이다. 코드와 다른 문서는 고치지 않는다.
  - 예외: 「종료」 2 단계에서 `<정본 레포>` 의 `docs/prd.md` 를 고친다.
  - 예외: 「종료」 2 단계에서 작업 규칙의 R 을 옮기면, 새 규범 문서와 링크를 다는 문서를 고친다.

## 결정 대기

방법은 [DECISIONS.md](../control-session/DECISIONS.md) 에 있다. 처음 쓰기 전에 끝까지 읽는다.

1. 사용자 결정이 필요하면, 질문과 선택지를 `ask` 로 적는다.
2. 사용자에게 질문과 선택지를 보이고, 답을 기다린다.
3. 답을 받으면, `answer` 로 적는다.
4. 기획 문서와 진행 파일의 결정은 손으로 고치지 않는다. `export` 가 두 파일을 함께 고친다.

- 결정이 요구사항이나 방안을 바꾸면, 기획 문서의 그 절도 고친다.
- 예외: 옛 결정 표(`상태` 칸이 있는 표)가 있는 기획 문서는 그 표를 끝까지 쓴다.
  - 질문은 표에 `대기` 로 더한다.
  - 진행 파일 「태스크」 표에도 `D<번호>` 로 시작하는 `막힘` 행을 더한다. 왜: 현황이 이 행을 「결정 대기」로 보인다.
  - 답을 받으면, 선택지 칸을 `확정: <선택>` 으로, 상태를 `확정` 으로 고치고 결정일을 적는다. 막힘 행은 `완료` 로 고친다.
  - 표의 `대기` 도 열린 질문으로 센다.

## 종료

기획 문서는 진행 중 초안이다. 확정 R 은 `<정본 레포>` 의 `docs/prd.md` 로 옮긴다(예외는 2 단계).
근거: 이 구성은 `docs/prd.md` 를 제품 요구사항의 정본(SSOT)으로 둔다.
`docs/prd.md` 의 머리 규칙은 고치지 않는다.

다시 연 트랙이면, 2~4 단계 가운데 이미 한 것은 건너뛴다.

1. `decide.mjs export` 를 돌린다. 마지막 줄에서 열린 질문을 센다.
   - 옛 결정 표가 있으면, 표의 `대기` 도 센다.
   - 1개 이상이면, 아래 단계를 모두 멈춘다. 커밋도 부탁하지 않는다. 사용자에게 남은 질문을 보인다.
   - 질문이 남은 채 창만 닫으려면, [SKILL.md](SKILL.md) 「종료 절차」 1~5 단계만 한다.
2. 확정 R 을 `docs/prd.md` 의 맞는 절로 옮긴다.
   - 예외: 개발 도구 · 작업 절차의 R 은 제품 요구사항이 아니다. 새 규범 문서로 옮긴다.
     - 규범 문서의 기본 자리는 `<정본 레포>` 의 `docs/rules/` 다.
     - `docs/prd.md` 와 관련 규칙 문서에는 그 문서의 링크 한 줄만 둔다.
   - 문서 레포가 `<정본 레포>` 가 아니면, `docs/prd.md` 와 규범 문서를 고치지 않는다.
     - 종료 요약 「문서 갱신 필요」에 옮길 R 번호를 모두 적는다. 3~4 단계는 하지 않는다.
     - 그 R 을 옮길 트랙은 결정으로 적는다. 정해졌으면 `add` 를 쓴다. 아니면 `ask` 로 적고 사용자에게 묻는다.
     - 같은 항목에는 그 결정의 번호만 적는다. 예: `R1 · R3 — D5`. 트랙 이름을 옮겨 적지 않는다.
     - 닫는 조건은 [TRACK_CLOSE.md](../control-session/TRACK_CLOSE.md) 「트랙 종료 — 인수 검증」 절이다.
     - 왜(추론): 이 기획 트랙은 `<정본 레포>` 워크트리를 만들지 않는다.
3. 기획 문서 머리에 R 을 옮긴 문서의 링크를 단다. 대상은 `docs/prd.md` 의 절이나 규범 문서다.
   - 링크 경로는 4 단계 뒤의 자리 기준으로 쓴다(`../prd.md` 또는 `../rules/<문서>.md`).
4. 기획 문서를 같은 레포 `docs/archive/` 로 옮긴다.
   - 머리에 시점 문서 배너를 단다. 꼴은 그 폴더의 기존 문서를 따른다.
   - 옮긴 바로 뒤에 진행 파일 「메타」 표의 `기획 문서` 행을 새 경로로 고친다.
   - 두 일 사이에는 `export` 를 돌리지 않는다. 왜: 옛 경로에 파일이 없어 실패한다.
5. [SKILL.md](SKILL.md) 「종료 절차」 1~5 단계를 한다. 그 절의 6 · 7 단계 대신 아래 두 단계를 한다.
   - `export` 의 마지막 줄에 열린 질문이 있으면, 멈춘다. 답을 적은 뒤 이 단계를 다시 한다.
6. 사용자에게 기획 문서 경로와 진행 파일 경로를 함께 알린다. 아래 둘을 한 메시지로 부탁한다.
   - 두 파일을 커밋하고 푸시한다. 왜: 진행 파일을 빼면, 병합한 뒤에도 `미커밋 있음` 이 남는다.
   - 푸시한 뒤 병합해도 되는지 답한다.
7. 커밋 · 푸시는 사용자가 한다. 기획 트랙 세션은 커밋하지 않는다.
   - 위 두 부탁을 `ask` 로 적지 않는다. 태스크와 요구 결과를 채웠으면, 현황에 「커밋 · 푸시」로 나온다.
   - 사용자가 푸시한 뒤, 기본 브랜치 MR · 병합은 [SKILL.md](SKILL.md) 「기본 브랜치 병합」 절을 따른다.
   - 문서만 바꾼 브랜치도 같은 조건으로 판정한다. 등급은 설정 `riskCommand` 의 명령이 정한다.

완료 기준: 열린 질문 수를 `export` 의 마지막 줄로 보고했다. 1개 이상이면, 남은 질문을 사용자에게 보였다.
열린 질문이 0개이면, 사용자에게 두 경로를 알렸다. 문서 레포에 맞는 줄도 채운다.

| 문서 레포 | 채울 것 |
| - | - |
| `<정본 레포>` 다 | 확정 R 이 `docs/prd.md` 나 규범 문서에 있다. 기획 문서가 `docs/archive/` 에 있다 |
| `<정본 레포>` 가 아니다 | 종료 요약 「문서 갱신 필요」에 옮길 R 번호가 모두 있다. 옮길 트랙을 정한 `D<번호>` 가 같은 항목에 있다 |
```

### `skills/work-session/TEST_SESSION.md`

설치 자리: ~/.claude/skills/work-session/TEST_SESSION.md

```markdown
# 시험 세션 — work-session 딸린 파일

[SKILL.md](SKILL.md) 의 「시험 세션」이 이 파일을 부른다. 「시작 절차」 · 「작업 중 규칙」 · 「종료 절차」는 SKILL.md 에 있다.
SKILL.md 「시험 세션」 절의 금지 줄도 함께 지킨다.

시험 세션은 커밋 없는 시험 하나를 맡는다. 코드를 고치지 않는다.
통합 세션이 시험 세션을 연다. 여는 기준은 [TRACK_OPEN.md](../control-session/TRACK_OPEN.md) 「시험 세션 개설」 절이다.
역할: 사용자가 쓰기와 브라우저를 승인한다. 시험 세션이 시험을 돌리고 결과를 적는다.

## 문서 자리

| 항목 | 값 |
| - | - |
| 워크트리 폴더 | `<레포>-test-<주제>`(예: `myapp-web-test-login`) |
| HEAD | 시험할 커밋. detached 다. 브랜치가 없다 |
| 진행 파일 | 같은 워크트리의 `docs/plans/<주제>.test.progress.md` |

- 짝 레포 워크트리는 만들지 않는다.
  - 현황판은 `test-` 접미사 행에 `UNPAIRED` 를 붙이지 않는다(`pair-status.mjs` 의 `isSingleRepoTrack`).
- 진행 파일은 커밋하지 않는다.
  - 남길 사실은 종료 전에 시험 세션이 공유 메모리에 직접 적는다(「정리」 5 단계).
  - 종료 뒤 통합 세션이 그 기록을 확인하고 워크트리를 지운다. 빠진 사실만 통합 세션이 옮긴다.

## 시작

1. [SKILL.md](SKILL.md) 「시작 절차」 1~3 단계를 한다. 4~6 단계 대신 아래 2~7 단계를 한다.
   - `DETACHED` · `DIRTY` 는 시험 워크트리에서 정상이다. 알리고 계속한다.
2. 폴더 이름과 HEAD 가 위 표의 꼴인지 확인한다.
   - 브랜치가 체크아웃돼 있으면, 멈추고 사용자에게 묻는다.
   - 왜(추론): 브랜치가 있으면, 실수한 커밋이 그 브랜치에 남는다.
   - 시험 중에 다른 커밋으로 옮기면, 「메타」 `브랜치` 칸의 sha 를 새 HEAD 로 고친다.
     - 왜: sha 가 HEAD 와 다르면, 현황판이 이 트랙의 진행 파일로 읽지 않는다.
3. 진행 파일을 연다. 없으면, 멈추고 사용자에게 묻는다.
4. 진행 파일의 「메타」와 「태스크」 표를 확인한다.
   - 「메타」에 `실행 환경` 행과 `승인` 행이 있어야 한다. 없으면 더한다.
   - `실행 환경` 행에는 대상 환경을 쓴다. `승인` 행에는 승인받은 쓰기 범위를 쓴다.
   - 쓰기가 없는 시험이면, `승인` 칸에 `없음` 을 쓴다.
   - 케이스 목록은 「태스크」 표에 케이스 하나당 한 행으로 둔다.
   - 케이스가 없으면, 멈추고 사용자에게 묻는다.
   - 왜: 현황판은 「태스크」 표의 `상태` 칸만 센다(`pair-status.mjs` 의 `parseProgressTable`).
5. 대상 환경(로컬 · dev · stage)을 밝힌다.
   - 로컬인지는 설정(DataSource · 프록시 대상)으로 확인한다. 프로파일 이름으로 추정하지 않는다.
   - 실행 전에, 대상 환경과 외부 요청 여부를 사용자에게 알린다.
   - 환경 · 외부 요청 여부 · 포트 · DB · 테스트 데이터 · 계정을 「메타」 `실행 환경` 칸에 쓴다.
6. 공유 환경(dev · stage)에 쓰면, 실행 직전에 사용자 승인을 받는다.
   - 시험 세션이 사용자에게 직접 받는다. 통합 세션의 승인으로 대신하지 않는다.
   - 승인 일시와 범위(조직 · 날짜 · 건수 · 정리 방법)를 「메타」 `승인` 칸에만 쓴다. `ask` · `add` 로 적지 않는다.
   - 쓰기 시험이면, 시험 데이터의 식별 표시를 정한다(예: 이름 「<기능>시험」 · 전화 `000-0000-00NN`).
   - 식별 표시도 `승인` 칸에 쓴다. 「정리」 1 단계가 이 표시로 다시 조회한다.
   - 범위 밖 쓰기가 필요하면, 멈추고 다시 승인받는다.
   - 왜(추론): 통합 세션의 승인은 실행 시점과 떨어져 있다. 그사이 대상이 바뀔 수 있다.
7. 브라우저를 쓰면, 대상 브라우저를 사용자가 고르게 한다.
   - Claude in Chrome 도구를 쓰기 전에 `list_connected_browsers` 로 조회한다.
   - 연결이 1개여도 묻는다. 선택지에 deviceId 를 함께 보인다.
   - 표시명(`Browser 1`)을 식별자로 쓰지 않는다. deviceId 로만 식별한다.
   - 왜: 표시명은 순번이다. 다른 브라우저가 같은 이름을 물려받는다.
   - 고른 deviceId 를 「메타」 `실행 환경` 칸에 쓴다.
   - 화면 조작 수단은 아래 「진행」 절을 따른다. 도구는 클릭 · `form_input` · `find` 를 쓴다.

완료 기준: 메타의 `실행 환경` · `승인` 칸이 채워져 있다. 브라우저를 쓰면 deviceId 가 있다.

## 진행

- 케이스 하나를 마치면, 「태스크」 표의 그 행을 고친다.
  - `상태` 칸의 단어는 [SKILL.md](SKILL.md) 「작업 중 규칙」 첫 항목을 따른다.
  - 시험을 끝까지 돌렸으면, FAIL 이어도 `상태` 는 `완료` 다.
  - `결과` 칸에 `PASS` 또는 `FAIL` 과 근거 입력 · 결과 줄을 쓴다.
  - 근거 입력은 요청 · 계정 · 조직 · 날짜다. 결과 줄은 상태코드 · 응답 요지 · 본 화면이다.
  - 돌리지 못한 케이스는 `PASS` 로 쓰지 않는다. `막힘` 으로 두고 이유를 쓴다.
- 개인정보는 가려서 적는다. 대상은 `결과` 칸 · 「결정 기록」 · 보고다.
  - 사람 이름은 첫 글자만 적는다. 전화번호는 끝 4자리만 적는다.
  - 왜: 이 기록은 공유 메모리나 다른 진행 파일로 옮겨진다. 다른 창도 읽는다.
- 화면 캡처를 통합 세션 보고에 넣지 않는다.
  - 화면은 텍스트로 먼저 판독한다. 텍스트로 판독하지 못하면, 캡처를 쓴다.
  - 남길 캡처는 파일로 저장한다. `결과` 칸에는 그 파일 경로만 쓴다.
  - 캡처 본문을 진행 파일이나 보고에 붙이지 않는다.
  - 왜: 2026-12-01 시험에서 화면 캡처가 통합 세션 대화에 쌓였다.
  - 캡처 파일은 워크트리 밖에 둔다(예: `~/.claude/backups/<주제>/`).
  - 왜: 워크트리 안 파일은 워크트리를 지울 때 함께 사라진다.
- 화면 조작은 클릭과 `form_input` 으로 한다.
  - 페이지 JS 실행(`javascript_tool`)으로 값을 바꾸지 않는다. 자동 모드가 거부할 수 있다.
  - 날짜는 `find` 로 날짜 버튼의 ref 를 받는다. 그 ref 를 누른다.
- 팝업은 닫기(X) 버튼으로 닫는다. 「취소」 버튼을 누르지 않는다.
  - 왜: 「취소」 버튼이 업무 동작(예: 주문 취소)일 수 있다. 누르면 공유 환경 쓰기가 된다.
- 읽기 시험에서는 서버에 저장하는 설정 버튼(「저장」)을 누르지 않는다.
  - 왜: 설정 저장은 공유 환경 쓰기다. 같은 조직의 다른 사용자 화면도 바뀐다.
  - 함정: 화면 표시만 바꾸는 듯한 설정도 서버에 저장될 수 있다. 저장 대상을 코드에서 확인한다.
  - 눌러야 하는 시험이면, 「시작」 6 단계로 사전 승인을 받는다.
- 서버나 DB 테스트를 띄우면, [SKILL.md](SKILL.md) 「작업 중 규칙」 실행 자원 표를 따른다.
- 시험 데이터와 결함은 결정이 아니다. 진행 파일 「결정 기록」 절의 표시 구역 아래에 손으로 쓴다.
  - 만든 시험 데이터를 한 줄씩 쌓는다. 「정리」 1 단계가 이 목록을 쓴다.
  - 결함은 고치지 않는다. 재현 입력과 결과 줄을 쓴다. 시험 범위 밖 결함도 같다.
  - 고칠지는 통합 세션이 정한다.
- 시험 세션은 커밋하지 않는다. 진행 파일도 커밋하지 않는다.
  - 왜: 워크트리가 detached 라 브랜치가 없다. 결과는 진행 파일에 남긴다.

## 정리

1. 만든 시험 데이터를 지우거나 원복한다.
   - 공유 환경이면, 정리 쓰기도 승인 범위 안에서만 한다.
   - 남기는 데이터가 있으면, 목록과 이유를 「종료 요약」에 쓴다.
   - 정리 뒤 「시작」 6 단계의 식별 표시로 다시 조회한다. 0건인지 확인한다.
2. 바꾼 화면 설정을 원복한다. 대상은 필터 · 보기 방식 · 날짜 이동 같은 브라우저 상태다.
   - 왜: 같은 브라우저를 쓰는 사람의 화면이 바뀐다.
3. 시험 세션이 연 브라우저 탭을 닫는다. 사용자가 연 탭은 닫지 않는다.
4. 띄운 API 서버 · 개발 서버를 PID 로 끈다.
5. [SKILL.md](SKILL.md) 「종료 절차」 1~7 단계를 한다.
   - 「종료 요약」에 `정리` 항목을 더한다. 지운 데이터 · 남긴 데이터 · 닫은 탭을 쓴다.
   - 「완료 기준」 요구 표의 `결과` 칸에 결과가 있는 케이스 수와 전체 수를 쓴다.
   - 「종료 요약」에 PASS · FAIL 건수와 캡처 파일 경로를 쓴다.
   - 공유 메모리에 남길 사실은 시험 세션이 자기 토픽 파일에 직접 적는다.
     - 남길 사실: PASS · FAIL 건수, 찾은 결함과 재현 입력, 남긴 시험 데이터, 캡처 파일 경로.
     - `MEMORY.md` 는 자기 줄만 고친다. 적은 토픽 파일 경로를 「종료 요약」에 쓴다.
     - 규칙은 [SKILL.md](SKILL.md) 「닫기 전 기록」이다. 통합 세션에 옮겨 달라고 맡기지 않는다.
6. 워크트리는 지우지 않는다. 통합 세션이 공유 메모리의 기록을 확인한 뒤 지운다.
   - 절차는 [TRACK_CLOSE.md](../control-session/TRACK_CLOSE.md) 「시험 세션이 끝나면」 절이다.

완료 기준: 케이스마다 결과가 있다. 「종료 요약」에 정리 결과와 공유 메모리 토픽 파일 경로가 있다.
```

### `skills/work-session/MERGE.md`

설치 자리: ~/.claude/skills/work-session/MERGE.md

````markdown
# 기본 브랜치 병합 절차 — work-session 딸린 파일

[SKILL.md](SKILL.md) 의 「기본 브랜치 병합」이 이 파일을 부른다. 병합의 범위와 조건 A · B 는 SKILL.md 에 있다.
`<기본 브랜치>` · `<등급 명령>` 의 뜻은 SKILL.md 「이름과 설정」 절이다.
아래 「절차」는 조건을 채웠을 때와 사용자가 승인했을 때가 같다.
근거: 2026-12-03 원래 환경의 결정. 승인 관문의 마찰을 줄인다.

## 등급 명령

설정 `riskCommand` 의 명령이다. 세션이 이 값을 읽어 실행한다.
값이 없거나 `null` 이면, 이 절을 건너뛰고 사용자에게 병합 여부를 묻는다.

1. 그 레포의 워크트리 루트에서 실행한다. 커밋 범위를 마지막 인자로 붙인다.
   ```bash
   <riskCommand 값> "origin/<기본 브랜치>..origin/<브랜치>"
   ```
2. 종료코드를 확인한다. 0 이 아니면, 멈추고 사용자에게 보고한다.
   - 출력을 파이프로 넘기지 않는다. 종료코드가 가려진다.
3. 출력 줄 수를 확인한다. 명령은 병합 커밋을 뺀 커밋마다 `sha 등급 판정` 한 줄을 낸다.
   ```bash
   git rev-list --no-merges --count "origin/<기본 브랜치>..origin/<브랜치>"
   ```
   - 출력이 0줄이면, 멈추고 사용자에게 보고한다. 브랜치에 기본 브랜치 밖 커밋이 없다.
   - 줄 수가 위 커밋 수와 다르면, 멈추고 사용자에게 보고한다. 판정하지 않은 커밋이 있다.

등급은 `low` · `medium` · `high` 다. 등급 규칙은 명령이 정한다. 판정 값은 아래 표다.

| 판정 값 | 뜻 |
| - | - |
| `pass` | 리뷰 기록의 판정이 pass 다 |
| `fail` | 리뷰 기록의 판정이 fail 이다 |
| `trailer-pass` | 리뷰 기록이 없고, 커밋 메시지에 `Reviewed: pass` 트레일러가 있다 |
| `none` | 리뷰 기록과 트레일러가 모두 없다 |

조건 A · B 를 보기 전에 `fail` 판정을 찾는다.

- 판정 값이 `fail` 인 커밋이 하나라도 있으면, 사용자에게 묻는다. 등급이 low 여도 묻는다.
- 리뷰 기록 판정이 `fail` 이면, 트레일러가 있어도 묻는다.

조건 A 는 모든 커밋의 등급이 low 이고 `fail` 판정이 없을 때 채운다.
조건 B 를 볼 때, low 가 아닌 커밋마다 리뷰 판정을 아래 순서로 정한다.

1. 리뷰 기록 판정이 `pass` 면, pass 다.
2. 리뷰 기록이 없고 `Reviewed: pass` 트레일러가 있으면, pass 다.
3. 리뷰 기록과 트레일러가 모두 없으면, 사용자에게 묻는다.

- 리뷰 기록 자리는 레포가 정한다(예: 로컬 git notes).
- 함정: 「리뷰 안 된 커밋 0건」은 「전부 pass」가 아니다.
  - 리뷰 기록이 있으면 판정과 관계없이 「리뷰됨」으로 세는 도구가 있다. fail 커밋도 빠진다.
  - 근거: 2026-12-03 원래 환경에서 high · fail 커밋 하나로 확인했다. 그 도구의 종료코드는 0 이었다.

## 절차

GitLab 기준이다. GitHub 를 쓰면, 5 ~ 8 단계를 아래 「GitHub 절차」로 바꾼다.

레포가 둘 이상인 트랙이면, 모든 레포의 1 ~ 3 단계를 먼저 한다. 3 단계의 물음은 모든 레포를 모아 한 번만 한다. 그다음 레포마다 4 단계부터 한다.

1. `git fetch origin` 을 한다.
2. 로컬 브랜치와 `origin/<브랜치>` 가 같은 커밋인지 확인한다.
   - 다르면, 멈추고 사용자에게 묻는다. 푸시가 끝나지 않았다. 일을 마친 트랙이면, 현황에 「커밋 · 푸시」로 나온다.
   - 같으면, 그 sha 를 적어 둔다. 7 단계에서 쓴다.
3. 열린 질문과 등급을 확인한다. 사용자에게 물을 것을 모아 한 번만 묻는다.
   1. `decide.mjs export` 를 돌린다. 레포마다 되풀이하지 않는다. 표시 구역의 `- Q` 줄이 열린 질문이다.
      - 줄 끝이 `(사용자의 답을 기다림)` 이면, 사용자에게 물을 질문이다. 그 밖은 상대 질문이다.
      - 기획 트랙이면, 상대 질문도 병합을 막는다. 하나라도 있으면, 멈춘다. [PLAN_TRACK.md](PLAN_TRACK.md) 「종료」 1 단계를 따른다.
      - 기획 트랙이면, `git status --short` 도 본다. 진행 파일이나 기획 문서가 나오면, 사용자에게 커밋 · 푸시를 부탁한다. 그다음 1 단계부터 다시 한다.
   2. 위 「등급 명령」으로 조건 A · B 를 판정한다. 아래 가운데 하나이면, 병합 승인이 필요하다.
      - 등급 명령이 없다.
      - `fail` 판정이 하나라도 있다.
      - 조건 A · B 를 둘 다 못 채운다.
      - 예외: 커밋 · 푸시를 물을 때 병합 승인도 받았으면, `fail` 판정이 있을 때만 다시 묻는다.
        - 다시 묻지 않은 리뷰 안 된 커밋은 10 단계 보고에 적는다. low 가 아니고 판정 값이 `none` 인 커밋이다.
   3. 물을 것이 있으면, 아래를 한 메시지로 묻는다. 없으면, 묻지 않는다.
      - 사용자에게 물을 열린 질문.
      - 병합 승인. 등급 명령의 결과 줄을 함께 보인다. 메시지를 보내기 전에 `ask` 로 적는다.
        - 기획 트랙이면, 적지 않는다. 이유는 [DECISIONS.md](../control-session/DECISIONS.md) 「`ask` 로 적지 않는 것」 표에 있다.
      - 4 단계의 진행 파일 커밋 · 푸시. 기획 트랙이면, 뺀다.
   4. 답은 질문마다 `answer` 로 적는다. 병합하지 말라는 답도 적고 멈춘다.
   5. 사용자에게 물은 열린 질문이 남았으면, 병합하지 않는다. 상대 질문만 남았으면, 계속하고 10 단계에서 보고한다.
4. 진행 파일을 커밋하고 푸시한다. 따로 묻지 않는다.
   - 기획 트랙이면, 이 단계를 건너뛴다. 커밋할 것이 없는지 3 단계에서 확인했다.
   1. 3 단계에서 답을 적었으면, `decide.mjs export` 를 다시 돌린다. 왜: 사용자의 승인을 포함한 결정이 레포에 남는다.
      - 이 레포에 바뀐 진행 파일이 없으면, 아래 2 ~ 6 을 건너뛴다.
   2. 커밋하기 전에 「완료 기준」의 `결과` 칸과 「종료 요약」을 채웠는지 확인한다.
   3. 진행 파일 경로만 지정해 커밋한다. 다른 파일을 함께 넣지 않는다.
      ```bash
      git add -- docs/plans/<slug>.progress.md
      git commit -m "<메시지>" -- docs/plans/<slug>.progress.md
      git push origin <브랜치>
      ```
   4. 2 단계의 sha 뒤에 진행 파일만 바뀌었는지 확인한다.
      ```bash
      git fetch origin
      git diff --name-only <2 단계의 sha> origin/<브랜치>
      ```
      - 다른 파일이 있으면, 멈추고 사용자에게 보고한다.
   5. `origin/<브랜치>` 의 새 sha 를 적어 둔다. 7 단계에서 이 sha 를 쓴다.
   6. 등급 명령이 있으면, 다시 실행한다. 새 커밋도 조건 A · B 로 판정한다.
      - 병합 승인을 받았으면, 새 커밋에 `fail` 이 없을 때 계속한다.
      - 다시 물어야 하면, 3 단계의 3 부터 한다.
   - 왜: 병합한 뒤에 진행 파일이 남으면, 상태가 `병합됨 · 미커밋 있음` 이 된다.
5. MR 을 만든다.
   ```bash
   GITLAB_HOST=<gitlab host> glab api -X POST "projects/<프로젝트 id>/merge_requests" \
     -f source_branch=<브랜치> -f target_branch=<기본 브랜치> -f title="<제목>" -f remove_source_branch=true
   ```
   - 설정에 `gitlab` 키가 있으면, 호스트와 프로젝트 id 는 그 값을 쓴다.
6. 응답의 `iid` 와 `merge_status` 를 확인한다.
   - `merge_status` 가 `can_be_merged` 가 아니면, 멈추고 사용자에게 보고한다.
7. 적어 둔 sha 로 병합한다. 4 단계를 했으면, 그 새 sha 다.
   ```bash
   GITLAB_HOST=<gitlab host> glab api -X PUT "projects/<프로젝트 id>/merge_requests/<iid>/merge?sha=<sha>"
   ```
   - 왜 `sha` 인가: 확인한 뒤 누가 푸시하면, 병합이 거절된다. 보지 않은 커밋이 들어가지 않는다.
   - 오래된 GitLab 판에서 `glab mr merge` 가 거짓 권한 오류를 낸 실례가 있다. 그래서 API 를 쓴다.
8. 응답의 `"state":"merged"` 와 `merge_commit_sha` 를 확인한다.
   - `merged` 가 아니면, 멈추고 응답 원문을 사용자에게 보고한다.
   - 충돌 · 파이프라인 실패 · sha 불일치가 이 응답에서 드러난다.
9. `git fetch origin` 뒤 기본 브랜치 포함을 확인한다.
   ```bash
   git merge-base --is-ancestor <merge_commit_sha> origin/<기본 브랜치>; echo $?
   ```
   - 종료코드가 0 이 아니면, 멈추고 사용자에게 보고한다.
10. 사용자에게 보고한다.
   - 보고 항목: MR 번호(`iid`) · 병합 커밋 · `is-ancestor` 종료코드 · 충족한 조건(A · B · 사용자 승인) · 다시 묻지 않은 리뷰 안 된 커밋 · 남은 상대 질문.
   - 상대 질문이 남았으면, 병합해도 트랙은 닫지 못한다고 알린다.

완료 기준: 병합했으면, 보고에 위 항목이 모두 있다. 멈췄으면, 보고에 멈춘 단계와 응답 원문이 있다.

## GitHub 절차

원칙은 GitLab 과 같다. 확인한 head sha 로만 병합한다. 위 「절차」의 5 ~ 8 단계를 아래로 바꾼다.

1. PR 을 만든다.
   ```bash
   gh api -X POST "repos/<owner>/<repo>/pulls" \
     -f head=<브랜치> -f base=<기본 브랜치> -f title="<제목>"
   ```
   - 설정에 `github` 키가 있으면, `<owner>/<repo>` 는 그 값을 쓴다.
2. 응답의 `number` 를 적는다. PR 을 다시 읽어 `mergeable` 을 본다.
   ```bash
   gh api "repos/<owner>/<repo>/pulls/<번호>"
   ```
   - `mergeable` 이 `null` 이면, GitHub 가 아직 계산 중이다. 잠시 뒤 다시 읽는다.
   - `mergeable` 이 `false` 이면, 멈추고 사용자에게 보고한다.
3. 「절차」에서 적어 둔 sha 로 병합한다. 4 단계를 했으면, 그 새 sha 다.
   ```bash
   gh api -X PUT "repos/<owner>/<repo>/pulls/<번호>/merge" -f sha=<sha>
   ```
   - `-X` 를 꼭 준다. `-f` 가 있으면 `gh api` 의 기본 메서드가 POST 가 된다.
   - `-f` 값은 요청 본문으로 간다. `sha` 는 PR head 가 이 값과 같을 때만 병합하게 한다.
4. 응답의 `"merged": true` 와 `sha` 를 확인한다. 이 `sha` 가 병합 커밋이다.
   - 「절차」 9 단계의 `<merge_commit_sha>` 자리에 이 `sha` 를 쓴다.
   - 405 는 병합할 수 없다는 뜻이다. 409 는 PR head 가 `sha` 와 다르다는 뜻이다.
   - 오류 응답이면, 멈추고 응답 원문을 사용자에게 보고한다.

- 병합 전 PR 의 `merge_commit_sha` 는 시험 병합 커밋이다. 병합 커밋으로 쓰지 않는다.
- 보고의 MR 번호 자리에는 PR 번호(`number`)를 쓴다.
- 근거: GitHub 문서 「REST API endpoints for pull requests」의 Create · Get · Merge a pull request.
- 근거: `gh api` 매뉴얼의 `-f` · `--method` 설명.
- 미확인: 이 키트는 GitHub 판 병합 절차를 실행하지 않았다.
````

### `skills/work-session/PROGRESS_TEMPLATE.md`

설치 자리: ~/.claude/skills/work-session/PROGRESS_TEMPLATE.md

```markdown
# <작업 이름> — 진행 파일

> 트랙의 진행 파일. **이 파일이 진실이다.** 매 회차 다시 읽고, 기억보다 이 파일을 믿는다.
> 통합 세션 현황판(`pair-status.mjs`)이 「태스크」 표의 `상태` 칸을 센다.
> 상태값: `대기` · `진행` · `완료` · `막힘` · `막힘(승인 필요)`

## 메타

| 항목 | 값 |
| - | - |
| 종류 | <코드 / 기획 / 협의 / 시험 / 단발 중 하나> |
| 가닥 | <설정 `streams` 의 id. 없으면 비운다> |
| 목표 | <한 문장> |
| 브랜치 | <작업 브랜치 이름. 워크트리가 없으면 없음> |
| 시작일 | <YYYY-MM-DD> |
| 커밋 정책 | 커밋 안 함 / 태스크마다 커밋 (커밋은 메인이 함 · 서브에이전트는 git 쓰기 안 함 · 푸시는 사용자 지시가 있을 때만 · 기본 브랜치 MR·병합은 work-session 「기본 브랜치 병합」 절을 따름) |
| 실행 환경 | <실 DB / docker / mock 등 — 대상 · 포트 · 테스트 데이터> |
| 승인 | <YYYY-MM-DD 착수 승인 — 요구 표·태스크 목록·커밋 정책·실행 환경> |

<!-- 종류에 따라 위 표에 행을 더한다. 다 쓰면 이 주석을 지운다.
- 협의: `상대`(답을 줄 사람이나 팀) · `기한`(YYYY-MM-DD)
- 단발: `산출물`(파일 경로나 주소. 만들기 전에는 비운다)
- 그 밖의 종류: 기한이 있을 때만 `기한`
- `종류` · `가닥` · `브랜치` · `기한` 칸에는 값만 쓴다. 현황 스크립트가 읽는다.
- 푸시 · 병합 · 배포 상태는 적지 않는다. 현황 스크립트가 git 에서 읽는다.
-->

## 완료 기준

전체 작업이 끝났다고 말할 수 있는 조건이다. 결과가 빈 요구가 있으면, 트랙을 닫지 않는다.

> 요청 원문: "<사용자의 말 그대로. 비밀값과 개인정보만 가린다>"

| R | 요구 | 확인 방법 | 결과 |
| - | - | - | - |
| R1 | <무엇이 되어야 하나> | <명령. 예: `npm run lint` 오류 0> | |
| R2 | <무엇이 되어야 하나> | 사용자 | |

- `확인 방법` 에는 검증 명령을 쓴다. 명령으로 확인할 수 없으면, `사용자` 를 쓴다.
- `결과` 에는 근거와 결과를 쓴다. 충족하기 전에는 비운다. 이유는 「종료 요약」에 쓴다.
  - `-` · `—` · `<...>` · `미확인` 으로 시작하는 값도 빈 결과로 센다.
- 사용자가 요구를 빼면, 행을 지우지 않는다. `결과` 에 `뺌 — 사용자 <YYYY-MM-DD>, <이유>` 를 쓴다.
- 칸 안의 `|` 는 `\|` 로 쓴다.
- 기획 문서가 있으면, 이 트랙에 배정된 R 을 같은 번호로 모두 쓴다. `내용` 은 `요구` 로, `검증 방법` 은 `확인 방법` 으로 잇는다.

## 제약·금지

- <건드리지 말 파일·디렉토리>
- <쓰지 말 라이브러리·방식>
- <승인 없이 하지 말 조작 — 공유 DB 쓰기 등>

## 태스크

| ID | 태스크 | 의존 | 완료 기준(검증 명령) | 상태 | 결과 |
| - | - | - | - | - | - |
| T1 | <무엇을> | - | <명령과 기대 결과> | 대기 | |
| T2 | <무엇을> | T1 | <명령과 기대 결과> | 대기 | |

- 사용자의 눈 확인을 둘 자리는 `~/.claude/skills/control-session/DECISIONS.md` 「`ask` 로 적지 않는 것」 절을 따른다.

## 결정 기록

<!-- decide:start — decide.mjs export 가 만든다. 직접 고치지 않는다 -->
- 없음
<!-- decide:end -->

위 구역은 `<기록 폴더>/<트랙>.decisions.md` 의 사본이다. 결정과 질문은 `decide.mjs` 로 적는다.
아래에는 결정이 아닌 것을 손으로 쓴다. 발견 · 제약 · 결함 · 시험 데이터다.
다음 태스크 위임 프롬프트에 두 자리의 관련 항목을 옮긴다.

- <YYYY-MM-DD> <T번호> — <알게 된 것 한 줄>

## 막힘

| ID | 원인 | 시도 횟수 | 필요한 것(`Q<번호>` 답, 또는 할 조치) |
| - | - | - | - |

## 종료 요약

- 완료: <ID 목록>
- 막힘: <ID 목록과 사유>
- 미착수: <ID 목록>
- 변경 파일: <목록>
- 남은 레드: <목록>
- 다음 확인 사항: <목록>
- 문서 갱신 필요: <목록. 없으면 없음>
```

### `skills/work-session/PLAN_TEMPLATE.md`

설치 자리: ~/.claude/skills/work-session/PLAN_TEMPLATE.md

```markdown
# <주제> 기획

> 기준: <레포> <브랜치> @<커밋> · <레포> <브랜치> @<커밋> · 작성 <YYYY-MM-DD> · 상태: <기획 중 | 결정 대기 | 확정> — 목적: <이 기획이 정하는 것 한 문장>
>
> **규범 문서다.** 코드가 이 문서와 다르면, 코드의 미이행을 먼저 의심한다.
> 구현에 맞춰 이 문서를 고치지 않는다. 바꿀 때는 근거를 적고 사용자 확인을 받는다.

> **진행 중 초안이다.** 확정 R 은 `<정본 레포>` 의 `docs/prd.md` 가 정본(제품 요구사항의 SSOT)이다.
> 개발 도구 · 작업 절차의 R 이면, `docs/rules/` 의 규범 문서가 정본이다.

<!-- 작성 규칙(문서를 다 쓰면 이 주석을 지운다)
- 문체는 STE 다. 절차문은 14어절 이하, 설명문은 18어절 이하로 쓴다.
- 레포 하나만 다루는 기획이면, 기준줄에 그 레포만 적는다.
- `<정본 레포>` 는 요구사항 정본이 있는 레포다(예: `myapp-api`). 정본 자리가 `docs/prd.md` 가 아니면, 그 자리로 바꾼다.
- 코드가 SSOT 인 값(상수 · 시그니처)은 적지 않는다. 위치(파일 · 심볼)를 적는다.
-->

## 1. 목적

- <이 기획이 끝나면 무엇이 되는가 — 한 문장>
- <누가 쓰는가 — 사용자 유형>

## 2. 범위

| 항목 | 값 |
| - | - |
| 대상 레포 | <예: `myapp-api` · `myapp-web` / `myapp-web` 만> |
| 대상 화면 · 기능 | <라우트 · 화면 이름 · 엔드포인트> |
| 범위 밖 | <이번에 다루지 않는 것> |
| 관련 문서 | <`docs/prd.md` 절 · 설계 결정 기록 번호 · UI 규칙 문서> |

## 3. 요구사항

| R번호 | 내용 | 출처 | 검증 방법 |
| - | - | - | - |
| R1 | <시스템이 ~한다 — 한 문장> | <사용자 YYYY-MM-DD · prd.md 절 · 회의> | <명령 · 테스트 이름 · 화면 확인 절차> |

- R 번호는 고정이다. 지운 R 은 번호를 다시 쓰지 않는다. 내용 칸에 `폐기(<YYYY-MM-DD>)` 를 쓴다.
- 검증 방법을 정할 수 없으면, R 로 쓰지 않는다. `decide.mjs ask` 로 질문을 적고 사용자에게 묻는다.

## 4. 설계 방안 비교

| 방안 | 내용 | 장점 | 단점 | 충족 R |
| - | - | - | - | - |
| A | <한 줄> | <한 줄> | <한 줄> | <R1 · R2> |
| B | <한 줄> | <한 줄> | <한 줄> | <R1> |

- 권고: <방안>. 이유: <한 줄>.
- 방안은 사용자가 고른다. 고른 방안은 아래 「결정」의 D 로 남는다.

## 5. 결정

<!-- decide:start — decide.mjs export 가 만든다. 직접 고치지 않는다 -->
- 없음
<!-- decide:end -->

- 이 구역은 트랙 결정 기록의 사본이다. D 는 결정이다. Q 는 답을 기다리는 질문이다.
- 선택지는 질문 본문이나 위 「설계 방안 비교」에 적는다.
- 열린 질문이 하나라도 있으면, 통합 세션은 코드 트랙을 열지 않는다. 사용자가 예외를 승인하면 연다.

## 6. 실행계획

| 코드 트랙 | 대상 레포 | 워크트리 접미사 | 충족 R | 선행 트랙 |
| - | - | - | - | - |
| <slug> | <예: `myapp-api` · `myapp-web`> | <접미사> | <R1 · R3> | <없음> |

- 모든 R 은 코드 트랙 하나 이상에 넣는다. 빠진 R 이 있으면, 이유를 이 절에 적는다.
- 코드 트랙의 진행 파일은 배정된 R 을 「완료 기준」 요구 표에 같은 번호로 쓴다.
  - 「요구사항」 표의 `내용` 은 `요구` 칸으로, `검증 방법` 은 `확인 방법` 칸으로 잇는다.
- 트랙에서 돌릴 명령과 확인 결과는 그 요구 표에만 쓴다. 이 문서에 옮겨 적지 않는다.

## 7. 확정 뒤 처리

1. 열린 질문이 0개이면, 확정 R 을 `<정본 레포>` 의 `docs/prd.md` 로 옮긴다.
   - 개발 도구 · 작업 절차의 R 이면, `docs/rules/` 의 새 규범 문서로 옮긴다.
   - 이 문서가 `<정본 레포>` 에 없으면, 옮기지 않는다. 2~3 단계도 하지 않는다.
     - 진행 파일 「종료 요약」에 R 번호와, 옮길 트랙을 정한 `D<번호>` 를 적는다.
2. 이 문서 머리에 R 을 옮긴 문서의 링크를 단다.
3. 이 문서를 같은 레포 `docs/archive/` 로 옮긴다.

- 절차의 상세는 `work-session` 스킬 `PLAN_TRACK.md` 의 「종료」 절이다.

## 이력

- <YYYY-MM-DD> <무엇을 바꿨나> · <사용자 확인 근거>
```

### `commands/pair-status.md`

설치 자리: ~/.claude/commands/pair-status.md

````markdown
---
name: pair-status
description: 현황 — 작업공간 레포들의 워크트리 짝 상태 · 병합 상태 · 트랙 진행 파일 현황을 pair-status.mjs 1회로 읽고 손볼 행만 보고한다. 관제 창 · 작업 세션 어느 창에서나 부른다. 읽기 전용이다.
---

# /pair-status — 짝 상태 · 트랙 현황 (읽기 전용)

어느 창에서나 부른다. 관제 창이 아니어도 된다.
이 커맨드는 보기만 한다. 트랙을 열거나 정리하지 않는다.
「내 차례」의 항목도 알리기만 한다.
트랙 열기 · 정리는 `control-session` 스킬(관제 창)이 한다.

## Step 1: 스크립트 실행

1. 스크립트를 1회 실행한다. 스크립트를 복사하지 않는다.
   ```
   node ~/.claude/skills/control-session/pair-status.mjs
   ```
   - 스크립트는 지금 폴더를 담은 작업공간을 고른다. 사용자가 작업공간 이름을 말하면, `--workspace <이름>` 을 붙인다.
   - 출력을 파이프로 넘기지 않는다. 종료코드로 판정한다.
   - 종료코드가 1 이면, `ERROR:` 줄을 사용자에게 그대로 보인다.
     - 첫 줄이 `내 차례` 로 시작하면, `ERROR:` 줄의 쪽이나 트랙만 실패했다. 나머지 줄로 Step 2 를 계속한다.
     - 첫 줄이 다르면, 멈춘다. 설정이 틀렸거나 지금 폴더가 작업공간 밖이다.
     - 레포 하나라도 실패하면, `UNPAIRED` 가 나오지 않는다. 짝은 그 레포를 고친 뒤 다시 본다.
   - 출력에 `레포 없음 (작업공간 <이름>)` 이 있으면, 「내 차례」 · 그 줄 · 워크트리 없는 트랙만 보고한다.

## Step 2: 보고

보고 규칙은 `control-session` 스킬에 있다. 여기에 옮겨 적지 않는다.

- 보고 순서는 「내 차례」 · 행 표 · `progress:` 줄이다: 「시작 절차」 3 · 4 · 5 단계.
- 출력 줄 · 상태 낱말 · 플래그 코드의 뜻: 「출력 읽는 법」 절.
- 상태는 `state:` 줄의 낱말로 말한다. 진행 파일이나 메모리의 글로 짐작하지 않는다.
  - `?` 는 「판정하지 못했다」로 말한다. 「잃을 커밋이 있다」로 말하지 않는다.
- herdr 세션 표(「시작 절차」 6 단계)는 하지 않는다. 관제 창의 일이다.

완료 기준: 아래 줄이 하나도 빠짐없이 보고에 있다.

- 「내 차례」 · 「상대 답 대기」 · 「못 읽음」 줄.
- 플래그 행 · `병합됨` 행 · `progress:` 줄 · `ERROR:` 줄.
- 레포가 없으면, `레포 없음` 줄.
````

### `commands/track-board.md`

설치 자리: ~/.claude/commands/track-board.md (선택, herdr 를 쓸 때)

````markdown
---
name: track-board
description: 현황 칸 띄우기 — 트랙 진행 표가 주기적으로 갱신되는 herdr 칸을 띄운다. 이미 떠 있으면 그 탭으로 옮긴다. herdr 안의 어느 창에서나 부른다(Windows). 트리거 — "현황 칸 띄워 줘", "현황 칸 열어 줘", "현황판 띄워 줘". 현황을 이 대화에 글로 보고하는 일은 pair-status 가 맡는다.
---

# /track-board — 현황 칸 띄우기

herdr 안의 어느 창에서나 부른다. 관제 창이 아니어도 된다.
이 커맨드는 herdr 탭만 다룬다. 표를 대화에 옮기지 않는다.

## Step 1: 스크립트 실행

1. 스크립트를 1회 실행한다. 스크립트를 복사하지 않는다.
   ```
   node ~/.claude/skills/control-session/track-board.mjs --open
   ```
   - 스크립트는 지금 폴더를 담은 작업공간을 고른다. 사용자가 작업공간 이름을 말하면, `--workspace <이름>` 을 붙인다.
   - 출력을 파이프로 넘기지 않는다. 종료코드로 판정한다.
   - 종료코드가 1 이면, `ERROR:` 줄을 사용자에게 그대로 보인다. 멈춘다. 다시 실행하지 않는다.
   - `--open` 은 Windows 에서만 돈다. 다른 OS 이면, 사용자에게 `--watch` 직접 실행을 안내한다.

## Step 2: 보고

스크립트가 쓴 한 줄만 보고한다.
표의 칸과 상태의 뜻은 `~/.claude/skills/control-session/TRACK_BOARD.md` 의 「칸」 · 「상태」 절에 있다. 여기에 옮겨 적지 않는다.

완료 기준: 종료코드가 0 이고, 결과 한 줄이 보고에 있다.
````

### `snippets/CLAUDE.local.track-proposal.md`

설치 자리: 원본 폴더마다 CLAUDE.local.md 에 붙인다(설치 5단계)

```markdown
<!--
붙이는 자리: 작업공간의 원본 레포 폴더마다 있는 CLAUDE.local.md (<WORKSPACE>/<app>-web/CLAUDE.local.md · <WORKSPACE>/<app>-api/CLAUDE.local.md).
붙일 때 할 일:
- <app>-web 을 관제 창을 여는 레포의 폴더 이름으로 바꾼다. <app>-api 를 다른 레포의 폴더 이름으로 바꾼다.
- 레포가 하나면, <app>-api 가 든 부분을 뺀다. 레포가 셋 이상이면, 폴더 이름을 더한다.
- 「api 원본에만」 블록은 <app>-api 쪽 파일에만 넣는다. 이 주석과 블록 표시 줄은 넣지 않는다.
-->
## 트랙 제안 — 커밋이 남는 일을 받을 때

트랙을 열지는 Claude 가 판단해 제안한다. 사용자는 예·아니오만 답한다. 협의 · 단발 트랙은 묻지 않고 기록한 뒤 알린다.

- 적용 창: 원본 폴더 창에만 적용한다.
- 워크트리 창(`<app>-web-*` · `<app>-api-*`)은 이미 트랙 안이다. 적용하지 않는다.
- 관제는 `<app>-web` 원본 창이 맡는다. 상설 창이 아니다. 필요할 때 열고 언제든 닫는다.
- 개발 일은 워크트리 폴더에서 창을 연다.
- 적용 일: 레포에 커밋이 남는 일을 받았을 때 적용한다. 그 밖의 일은 아래 「커밋이 남지 않는 일」만 적용한다.
- 이 창에서 바로 끝나는 질문 · 조사에는 적용하지 않는다. 메모리 정리와 `~/.claude` 전역 자산 수정에도 적용하지 않는다.

절차:

1. `node ~/.claude/skills/control-session/pair-status.mjs` 를 한 번 돌린다.
2. 진행 중인 다른 트랙이 있으면 트랙 개설을 제안한다.
   - 판정 0: `HERDR_ENV=1` 이면 `herdr agent list` 를 쓴다.
     - 레포 폴더(`<app>-web*` · `<app>-api*`)를 cwd 로 둔 다른 세션을 본다.
     - 이 창은 뺀다. `pane_id` 가 `HERDR_PANE_ID` 와 같은 행이다.
     - 그중 `working` 이 있으면 제안한다.
     - 제안 문장에 그 세션 제목(`terminal_title_stripped`)을 넣는다.
     - 예: 「'<세션 제목>' 창이 작업 중이라 트랙으로 여는 편이 좋겠습니다. 열까요?」
   - herdr 가 없으면, 아래 판정 1 · 2 를 쓴다.
   - 판정 1: progress 줄의 doing 이 1 이상이다.
   - 판정 2: 원본 폴더에 추적 파일 수정이 있다. 다른 창이 원본을 고치는 중이다.
     - 확인: `git -C <원본> status --porcelain` 에서 `??` 가 아닌 줄을 센다.
     - 이 창이 직접 고친 파일은 세지 않는다.
     - 늘 수정 상태인 로컬 설정 파일이 있으면, 여기에 경로를 적고 세지 않는다.
   - DIRTY 만으로는 제안하지 않는다. 진행 파일이 없는 옛 워크트리는 늘 DIRTY 다.
3. 요구사항이나 결정이 정해지지 않아 인터뷰가 필요하면 기획 트랙을 제안한다.
4. 셋 다 아니면 제안하지 않는다. 지금처럼 원본 창에서 진행한다.

커밋이 남지 않는 일:

- 다른 사람이나 팀의 답을 받아야 하면, 협의 트랙으로 기록한다.
- 커밋하지 않는 산출물을 남기고 다음 창에서 이어 가야 하면, 단발 트랙으로 기록한다.
- 열지 묻지 않는다. 기록을 만든 뒤 한 줄로 알린다.
  - 예: 「'주문' 가닥의 협의 트랙으로 기록했습니다.」
  - 이유: 워크트리도 새 창도 만들지 않는다. 일은 지금 창에서 한다.
- 절차: `~/.claude/skills/control-session/TRACK_OPEN.md` 의 「협의 · 단발 트랙 개설」.

워크트리를 쓰는 일:

- 원본 창에서 경로만 바꿔 워크트리를 고치지 않는다.
- 관제 창이 herdr 로 그 워크트리 세션을 열어 주겠다고 먼저 제안한다.
  - 절차: `~/.claude/skills/control-session/TRACK_OPEN.md` 의 「기존 워크트리에서 작업 세션 열기」.
  - 첫 지시까지만 보낸다. 그 뒤는 사용자가 그 창과 직접 대화한다.
- 사용자가 이 창에서 하라고 하면, 그 트랙의 진행 파일 `docs/plans/<slug>.progress.md` 에 진행 행을 둔다.
  - 자리: 설정 `homeRepo` 레포의 그 트랙 워크트리다. `homeRepo` 가 없으면, `repos` 의 첫 항목이다.
  - 그 트랙에 그 레포의 워크트리가 없으면, `repos` 순서로 그 트랙의 첫 워크트리를 쓴다.
  - 이 값은 Claude 가 `~/.claude/session-kit/config.json` 을 열어 읽는다.
- 진행 파일이 없으면 `work-session` 의 시작 절차로 만든다.
- 이유: 진행 파일이 없으면 다른 창의 현황에 doing 으로 보이지 않는다.

코드 · 기획 · 시험 트랙을 제안하는 방법:

- 제안은 한 문장으로 한다. 이유 · 종류 · 가닥과 「열까요?」를 넣는다.
  - 종류는 `control-session` 의 「종류를 고른다」 표에서 고른다.
  - 가닥은 설정 `streams` 의 `title` 로 말한다. 맞는 가닥이 없으면 가닥을 빼고 말한다.
  - 예: 「B 트랙이 진행 중이라 '주문' 가닥의 코드 트랙으로 여는 편이 좋겠습니다. 열까요?」
- 사용자가 예라고 하면 `control-session` 의 「트랙 개설」 절차를 따른다.
  - 요구 표는 그 절차의 워크트리 승인 때 함께 보인다. 승인을 따로 더 받지 않는다.
- 사용자가 아니오라고 하면 원본 창에서 진행한다.
<!-- api 원본에만 — 시작 -->
- 트랙 개설은 `<app>-web` 원본 창(관제 창)에서 한다. `<app>-api` 창에서는 트랙을 열지 않는다. 협의 · 단발 트랙의 기록은 예외다.
- `<app>-api` 원본 창에서 조건에 맞으면 `<app>-web` 원본 창에서 열자고 제안한다.
<!-- api 원본에만 — 끝 -->
- 시험 기간을 정해 둔다(예: 2주). 그때까지 트랙이 한 번도 열리지 않으면 구조를 줄인다.
```

### `snippets/handoff-worktree-branch.md`

설치 자리: 이어받기 명령에 넣는다(설치 6단계, 선택)

```markdown
<!--
붙이는 자리: 이어받기 명령(예: ~/.claude/commands/handoff.md)이 있으면, 그 첫 단계보다 앞.
이어받기 명령이 없으면 이 파일은 쓰지 않는다.
붙일 때 할 일: <app>-web · <app>-api 를 실제 레포 폴더 이름으로 바꾼다. 레포 수가 다르면, 이름을 빼거나 더한다. 이 주석은 넣지 않는다.
-->
## 워크트리 분기 — 첫 단계보다 먼저

현재 작업 폴더 경로를 확인한다.

- 현재 작업 폴더 경로에 `\<app>-web-` 또는 `\<app>-api-` 가 들어 있으면, 이 명령의 나머지 단계를 하지 않는다.
  - 경로 구분자 `/` 는 `\` 와 같은 뜻으로 본다.
  - 대신 [work-session](../skills/work-session/SKILL.md) 의 「종료 절차」를 따른다.
  - 사용자에게 알린다: 「이 창의 기록은 진행 파일에 남긴다. 공유 메모리는 자기 토픽 파일과 `MEMORY.md` 의 자기 줄만 고친다.」
  - 그 뒤 멈춘다.
- 원본 폴더 `<app>-web` · `<app>-api` 와 그 하위 폴더는 이 분기에 해당하지 않는다.
- 그 밖의 폴더이면, 이 명령의 첫 단계부터 그대로 따른다.
- 왜: 이어받기 명령은 공유 메모리 전체를 정리한다. 작업 창이 부르면, 다른 창의 줄까지 고치게 된다.
  - 공유 메모리 쓰기 규칙은 [control-session](../skills/control-session/SKILL.md) 「닫기 전 기록」 「공유 메모리 쓰기」 절이다.
```
