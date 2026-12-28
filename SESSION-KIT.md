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
| 기획 세션 | `plan-` 워크트리 | 요구사항(R)과 결정(D)을 기획 문서에 쓰기 | 코드 고치기 |
| 시험 세션 | `test-` 워크트리(detached) | 브라우저 · 공유 환경 시험 하나를 돌리고 결과 쓰기 | 코드 고치기 · 커밋 |

관제 창은 관제탑과 비슷합니다. 비행기(작업 세션)를 직접 몰지 않고, 어느 활주로가 비었는지 보고 이착륙을 허가합니다.
관제 창은 상설이 아닙니다. 결정을 바로 파일에 적기 때문에, 창을 닫아도 다음 창이 파일만 읽고 이어받습니다.

공유 메모리는 창마다 씁니다. 각 창은 자기 토픽 파일과 `MEMORY.md` 의 자기 줄만 고칩니다. 처음에는 통합 세션만 썼지만, 작업 창의 기록을 옮기는 일이 병목이 되어 바꿨습니다.

### 트랙은 무엇인가요?

트랙은 일 하나를 담는 칸입니다. 트랙마다 워크트리 짝 하나와 진행 파일 하나가 붙습니다.

워크트리는 같은 git 레포를 다른 폴더에 하나 더 꺼내 둔 것입니다(`git worktree`). 폴더마다 다른 브랜치를 쓸 수 있어서, 두 일이 서로의 파일을 건드리지 않습니다.

「짝」은 FE 와 BE 에 같은 끝 이름으로 만든 워크트리 두 개입니다. 예를 들어 `myapp-web-login` 과 `myapp-api-login` 은 `login` 트랙의 짝입니다.

이 문서는 레포가 web · api 둘인 경우를 예로 씁니다. 레포가 하나거나 셋 이상이어도 같은 구조를 씁니다. 함께 다루는 레포 묶음을 「작업공간」이라고 부르고, 설정 파일에 적습니다.

진행 파일은 트랙의 목표 · 완료 기준 · 태스크 표를 담은 마크다운 파일입니다. 표의 `상태` 칸을 보면 누구든 그 일이 어디까지 왔는지 압니다.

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
2. 관제 창이 현황판 스크립트를 한 번 돌리고, 손볼 행만 표로 보여 줍니다.
3. 커밋이 남는 일이 들어오면, 관제 창이 트랙으로 열지 제안합니다. 사용자는 예 · 아니오만 답합니다.
4. 트랙을 열면 관제 창이 작업 창을 띄우고 첫 지시 하나만 보냅니다. 그 뒤에는 사용자가 작업 창과 직접 대화합니다.
5. 작업 세션은 워크트리 짝에서 일하고, 진행 파일에 상태와 결정을 바로 적습니다.
6. 요구사항이 덜 정해졌으면 기획 트랙을 먼저 엽니다. 결정이 다 나면 개발 트랙을 엽니다.
7. 브라우저나 공유 환경 시험은 시험 세션에서 돌립니다. 커밋할 일이 없어서 브랜치 없이 엽니다.
8. 트랙이 끝나면 관제 창이 완료 기준과 요구사항을 대조하고 트랙을 정리합니다.

### 현황은 어떻게 보나요?

두 가지가 있습니다. 둘 다 git 을 읽기만 합니다.

| 도구 | 보이는 자리 | 쓰는 때 |
| - | - | - |
| `/pair-status` 커맨드 | 그 창의 대화 | 어느 창에서나 짝 상태와 손볼 행을 볼 때 |
| `/track-board` 커맨드 (현황 칸) | herdr 칸 하나 | 트랙 표를 띄워 두고 주기마다 다시 볼 때 |

현황 칸은 행마다 탭 이름 · 트랙 · 브랜치 · 시작 시각 · 푸시 상태 · MR · 상태(`진행` · `푸시됨` · `MR 열림` · `끝`)를 보여 줍니다. 세션의 자기 보고가 아니라 git 과 GitLab 또는 GitHub 에서 읽은 값입니다. 둘 다 설정하지 않으면 MR 칸은 `?` 로 남고, 나머지는 그대로 보입니다.

### 현황판은 무엇을 보여 주나요?

`pair-status.mjs` 는 작업공간 레포들의 워크트리를 끝 이름으로 짝 지어 한 줄씩 보여 줍니다. git 을 읽기만 하고 fetch 는 하지 않습니다.

아래는 실제 출력 함수에 가짜 상태를 넣어 찍은 예입니다.

```
pair status | ahead/behind = vs LOCAL upstream ref (no fetch) | side = branch mod/untracked +ahead/-behind last-commit
rows 4: ok 0, flagged 4 | worktrees web 3, api 4
(root) same=Y DIRTY:web
  web: develop 0/1 +0/-0 2026-11-30
  api: develop 0/0 +0/-0 2026-11-30
cart same=N MISMATCH,UNPUSHED
  web: feat/cart 0/0 +2/-0 2026-11-30
  api: feat/cart-api 0/0 no-up 2026-11-30
login same=Y DIRTY:web,UNPUSHED:web
  web: feat/login 3/0 +1/-0 2026-11-30
    progress: login.progress.md done 2/4, doing 1, blocked 0, waiting 1, decide 0
  api: feat/login 0/0 +0/-0 2026-11-30
plan-search same=- DIRTY:api,UNPUSHED:api,BLOCKED:api,DECIDE:api
  web: -
  api: docs/plan-search 0/2 no-up 2026-11-30
    progress: search.progress.md done 1/2, doing 0, blocked 1, waiting 0, decide 1
```

`cart` 줄은 짝의 브랜치 이름이 달라서 `MISMATCH` 가 붙었습니다. `plan-search` 줄은 사용자 답을 기다리는 결정이 있어서 `DECIDE` 가 붙었고, 통합 세션은 이 트랙을 맨 먼저 보고합니다.

플래그의 전체 뜻은 [control-session 스킬](skills/control-session/SKILL.md) 「플래그 코드」 표에 있습니다.

### 바꾸기 전과 후

| 항목 | 전 | 후 |
| - | - | - |
| 두 레포 상태 확인 | 세션마다 git 명령 약 22회 | 스크립트 1회 |
| 공유 메모리 | 여러 창이 아무 줄이나 고친다 | 각 창이 자기 토픽 파일과 자기 줄만 고친다 |
| 관제 창 | 상설 창 하나가 모든 지시를 받는다 | 필요할 때 연다. 작업 창에 지시를 중계하지 않는다 |
| 시험 | 메인 창에서 브라우저 시험을 돌린다 | 시험 세션이 detached 워크트리에서 돌린다 |
| 일의 경계 | 한 폴더에 여러 일이 섞인다 | 트랙마다 워크트리 짝 |
| 진행 상태 | 대화 기록 안에 있다 | 진행 파일 표에 있다 |
| 결정 대기 | 대화 속에 묻힌다 | `DECIDE` 플래그로 맨 위에 보인다 |
| 코드 본문 읽기 | 메인 창이 직접 읽는다 | 통합 세션은 서브에이전트에 맡긴다 |

### 설치 개요

1. 전제를 확인한다: Claude Code · git · Node.js. 선택: herdr · glab · graft.
2. 작업공간 이름 · 폴더와 레포 이름을 정한다.
3. 스킬 두 개를 `~/.claude/skills/` 에, 커맨드 두 개를 `~/.claude/commands/` 에 복사한다.
4. `~/.claude/session-kit/config.json` 의 `workspaces` 에 폴더와 레포를 적는다. MR 칸을 쓰면 `gitlab` 이나 `github` 중 하나를 적는다.
5. 원본 폴더마다 `CLAUDE.local.md` 에 트랙 제안 절을 넣는다.
6. (선택) 이어받기 명령 분기 · graft 대책을 넣는다.
7. FE 원본 폴더에서 「세션 현황」이라고 말해 확인한다.

자세한 단계와 되돌리는 방법은 [INSTALL.md](INSTALL.md) 에 있습니다. v1 설정에서 옮기는 방법은 그 문서의 「옛 설정에서 옮긴다」 절입니다. [SESSION-KIT.md](SESSION-KIT.md) 는 이 README · 설치 절차 · 모든 파일 본문을 한 파일에 모은 판입니다.

### 무엇이 필요한가요?

| 도구 | 필수 | 쓰는 곳 |
| - | - | - |
| Claude Code | 예 | 모든 세션 |
| git | 예 | 워크트리 · 현황판 |
| Node.js | 예 | `pair-status.mjs` · `track-board.mjs` · 유출 검사. 검증은 v24 에서 했다 |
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
| `skills/control-session/TRACK_OPEN.md` | 트랙 · 기획 트랙 · 시험 세션을 여는 절차 |
| `skills/control-session/TRACK_CLOSE.md` | 인수 검증과 트랙 정리 절차 |
| `skills/control-session/TRACK_BOARD.md` | 현황 칸을 띄우고 읽는 방법 |
| `skills/control-session/settings.mjs` | 설정 파일을 읽고 검사한다 |
| `skills/control-session/settings.test.mjs` | 설정 테스트 |
| `skills/control-session/paths.mjs` | 스크립트들이 함께 쓰는 경로 함수 |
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
  - 반영했다: 새 설정 꼴 · 레포 수 0개부터 여러 개까지 · 스킬 문서 나눔 · 유출 검사.
  - 아직 없다: 가닥 · 결정 기록 스크립트 · 「내 차례」 · 알림 훅 · 플러그인.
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
| `skills/control-session/settings.mjs` | `~/.claude/skills/control-session/settings.mjs` | 예 |
| `skills/control-session/settings.test.mjs` | `~/.claude/skills/control-session/settings.test.mjs` | 예 |
| `skills/control-session/paths.mjs` | `~/.claude/skills/control-session/paths.mjs` | 예 |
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

1. `~/.claude/session-kit/config.json` 을 만든다. 폴더가 없으면, 먼저 만든다.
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
         "baseBranch": "develop"
       }
     }
   }
   ```
   - `repos` 에는 레포마다 항목 하나를 적는다. 첫 항목은 관제 창을 여는 레포다.
   - 레포가 없는 작업공간은 `repos` 에 `[]` 를 적는다.
   - `side` 는 출력에 쓰는 짧은 이름이다. 글자로 시작하고, 항목끼리 겹치지 않아야 한다.
   - `baseBranch` 는 작업 브랜치가 병합되는 브랜치다. 없으면 `develop` 이다.
3. 필요한 선택 키를 같은 작업공간 항목 안에 더한다.

   | 키 | 언제 적나 | 읽는 쪽 |
   | - | - | - |
   | `gitlab` | GitLab 의 MR 을 현황 칸에서 본다 | `track-board.mjs` |
   | `github` | GitHub 의 PR 을 현황 칸에서 본다 | `track-board.mjs` |
   | `homeRepo` | 진행 파일을 `repos` 의 첫 레포가 아닌 레포에 둔다 | 세션(Claude) |
   | `deployBranches` | 배포 브랜치 이름을 정해 둔다 | 세션(Claude) |
   | `riskCommand` | 병합 전에 커밋 위험도를 판정하는 명령이 있다 | 세션(Claude) |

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
   - 종료코드 0 이고 첫 줄이 `pair status` 로 시작하면, 통과다.
   - `repos` 가 `[]` 이면, `레포 없음` 줄과 종료코드 0 이 통과다.
   - 종료코드 1 이면, `ERROR:` 줄을 읽고 경로와 이름을 고친다.
6. 테스트를 1회 실행한다.
   ```
   node --test ~/.claude/skills/control-session/pair-status.test.mjs ~/.claude/skills/control-session/track-board.test.mjs ~/.claude/skills/control-session/settings.test.mjs
   ```
   - 종료코드 0 이고 `fail 0` 이면, 통과다.
   - 출력을 파이프로 넘기지 않는다. 종료코드가 가려진다.
   - 여러 시험이 임시 폴더에 git 레포와 설정 파일을 만든다. 원격이나 네트워크는 쓰지 않는다.
7. 현황 칸을 1회 실행한다. 폴더와 `--workspace` 는 4 단계와 같다.
   ```
   node ~/.claude/skills/control-session/track-board.mjs
   ```
   - 종료코드 0 이고 첫 줄이 `track-board` 로 시작하면, 통과다. `repos` 가 `[]` 이면, `레포 없음` 줄이 통과다.
   - `gitlab` 키를 넣었는데 MR 칸이 모두 `?` 이고 머리 줄에 `FAILED` 가 있으면, `glab` 로그인과 프로젝트 id 를 확인한다.
   - `github` 키를 넣었는데 머리 줄에 `FAILED` 가 있으면, `<owner>/<repo>` 철자를 확인한다. 비공개 레포이면 `GITHUB_TOKEN` 을 확인한다.

- 설정 파일을 다른 자리에 두려면, 환경 변수 `SESSION_KIT_CONFIG` 에 그 경로를 준다.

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
2. 아래 두 줄이 없으면 더한다.
   ```
   /.mcp.json
   /.claude/skills/graft/
   ```
- 이 파일은 모든 워크트리가 함께 쓴다. 레포마다 한 번만 한다.
- 워크트리마다 하는 stamp 복사와 그래프 만들기는 [TRACK_OPEN.md](skills/control-session/TRACK_OPEN.md) 「트랙 개설」 6 단계가 한다.

### 8. 동작을 확인한다

1. 사용자가 `<WORKSPACE>/<app>-web` 에서 새 Claude Code 세션을 연다.
2. 사용자가 「세션 현황」이라고 입력한다.
3. 결과를 판정한다.
   - control-session 스킬이 불리고, 플래그 행 표나 `OK` 개수가 나오면 통과다.
   - 스킬이 불리지 않으면, `~/.claude/skills/control-session/SKILL.md` 자리와 머리(`name`)를 확인한다.
4. 워크트리 폴더에서 연 세션에 「작업 세션 시작」을 입력하면, work-session 스킬이 불린다.
5. 작업공간 안의 아무 창에서 `/pair-status` 를 입력하면, 현황 보고가 나온다.
   - 커맨드가 없다고 나오면, `~/.claude/commands/pair-status.md` 자리를 확인한다.

### 9. 되돌린다

1. 3단계에서 복사한 파일(스킬 · 커맨드)과 4단계 설정 파일을 지운다.
   - 현황 칸이 떠 있으면, 먼저 그 칸에서 Ctrl+C 로 끈다.
   - 설정 파일에 다른 작업공간이 있으면, 이번에 더한 항목만 지운다.
   - `~/.claude/session-kit/denylist.txt` 는 지우지 않는다. 아래 유출 검사가 쓴다.
2. 2단계 백업이 있으면, 원래 자리로 복사한다.
3. 원본 폴더마다 `CLAUDE.local.md` 에서 `## 트랙 제안` 절을 지운다.
4. 6단계를 했으면, 이어받기 명령에서 「워크트리 분기」 절을 지운다.
5. 5 · 7단계에서 `.git/info/exclude` 에 더한 줄을 지운다.
6. 새 세션을 열어 「세션 현황」에 스킬이 불리지 않는지 확인한다.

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
description: 통합 세션(관제 창) 절차 — web 원본 창에서 필요할 때 열고 언제든 닫는다. 트랙 열기 · 현황 · 정리 · 여러 트랙 판단을 맡고, 작업 세션에 지시를 중계하지 않는다. 레포들의 워크트리 짝 상태를 스크립트 1회로 읽고 플래그 행만 보고한다. 기획 트랙 개설 · 시험 세션 개설 · 승인 관문 · 인수 검증 · 닫기 전 기록도 맡는다. Use when 관제 창에서 트랙·작업 세션·기획 세션·시험 세션을 새로 열거나, 여러 트랙의 현황을 보고 정리·판단하거나, 관제 창을 닫기 전에 기록할 때. 트리거 — "통합 세션", "관제 세션", "관제 창", "닫기 전 기록", "세션 현황", "짝 상태", "워크트리 상태", "어느 브랜치에 뭐 있어", "기획 트랙 열기", "작업 세션 열어 줘", "<이름> 작업 세션 열어 줘", "기획 세션 열어 줘", "시험 세션 열어 줘", "브라우저 시험 해 줘". 쓰지 않는 때 — 워크트리 하나에서 트랙 하나를 맡아 시작·종료할 때(work-session), 현황 칸만 띄울 때(/track-board).
---

# 통합 세션 — 관제 창

통합 세션은 관제 창이다. web 원본 폴더(`<WORKSPACE>/<app>-web`)에서 연다.
관제 창은 트랙 열기 · 현황 · 정리 · 여러 트랙 판단을 한다.
작업 세션은 워크트리 하나에서 코드를 고친다. 작업 세션 절차는 [work-session](../work-session/SKILL.md) 이 정한다.

- 관제 창은 상설이 아니다. 필요할 때 열고, 일이 끝나면 닫는다.
  - 닫기 전에 아래 「닫기 전 기록」을 한다.
  - 상태를 대화에 들고 있지 않는다. 결정은 정한 즉시 파일에 적는다.
  - 왜: 상태가 대화에만 있으면, 창을 닫을 수 없다.
- 관제 창은 작업 세션에 지시를 중계하지 않는다. 작업 세션을 열 때 첫 지시 하나만 보낸다.
  - 그 뒤에는 사용자가 작업 창과 직접 대화한다.
  - 왜: 통로가 둘이면, 관제 창의 보고가 낡는다.
- 작업 창은 관제를 하지 않는다. 현황은 `/pair-status` 커맨드로 보기만 한다.
- 근거: 2026-12-03 관제 재설계 결정. 원래 환경에서 한 결정이다.

역할: 사용자가 결재한다. 관제 창은 트랙을 열고 정리한다. 작업 세션은 개발 트랙이나 기획 트랙 하나를 맡는다.
시험 세션은 커밋 없는 시험 하나를 맡는다.

## 딸린 파일 — 할 일을 하기 전에 읽는다

| 할 일 | 먼저 끝까지 읽을 파일 |
| - | - |
| 트랙 · 기획 트랙 · 시험 세션을 연다. 있는 워크트리에서 세션을 연다 | [TRACK_OPEN.md](TRACK_OPEN.md) |
| 트랙을 닫는다. 시험 워크트리를 지운다. 남은 폴더를 지운다 | [TRACK_CLOSE.md](TRACK_CLOSE.md) |
| `track-board.mjs` 를 직접 실행한다. 현황 칸의 표를 설명한다 | [TRACK_BOARD.md](TRACK_BOARD.md) |

- 네 파일은 `~/.claude/skills/control-session/` 에 있다.
- 어기면 사고가 나는 규칙은 이 본문에 있다. 딸린 파일에는 그 일의 단계가 있다.
  - 왜: 앞선 조사에서 링크로만 가리킨 규칙은 45개 세션 중 0개가 열었다.
  - 왜: 본문에 둔 규칙은 24개 세션 중 23개가 지켰다.

## 이름과 설정

| 자리표시 | 뜻 | 값의 자리 |
| - | - | - |
| `<WORKSPACE>` | 레포와 모든 워크트리가 있는 폴더 | 설정 `root` |
| `<app>-web` | FE 레포 폴더 이름. 이 레포를 web 쪽이라고 부른다 | 설정 `repos` 에서 `side` 가 `web` 인 항목의 `name` |
| `<app>-api` | BE 레포 폴더 이름. 이 레포를 api 쪽이라고 부른다 | 설정 `repos` 에서 `side` 가 `api` 인 항목의 `name` |
| `<접미사>` | 워크트리 폴더 이름의 끝부분. 짝을 맺는 열쇠다 | 폴더 이름 `<app>-web-<접미사>` · `<app>-api-<접미사>` |
| `<기본 브랜치>` | 작업 브랜치가 병합되는 브랜치 | 설정 `baseBranch`. 없으면 `develop` |
| `<홈 레포>` | 진행 파일을 두는 레포 | 설정 `homeRepo`. 없으면 `repos` 의 첫 항목 |

- 원본 폴더는 `<WORKSPACE>/<app>-web` 과 `<WORKSPACE>/<app>-api` 다. 워크트리가 아닌 첫 체크아웃이다.
- 「작업공간」은 함께 다루는 레포 묶음이다. 설정 `workspaces` 의 항목 하나다.
- 「herdr 작업공간」은 herdr 사이드바의 항목이다. 「작업공간」과 다르다.
- 이 문서와 딸린 파일은 레포가 web · api 둘인 작업공간을 예로 쓴다. 레포 수가 다르면, 아래처럼 읽는다.
  - `web` 은 설정 `repos` 의 첫 레포로 읽는다. `api` 는 나머지 레포로 읽는다.
  - 레포가 하나이면, 짝 레포에 하는 단계를 건너뛴다.
  - 레포가 셋 이상이면, 짝 레포에 하는 단계를 레포마다 되풀이한다.

### 설정 파일

설정 파일은 `~/.claude/session-kit/config.json` 이다. 스킬 폴더에 두지 않는다.
예시는 `session-kit.config.example.json` 이다.

```json
{
  "workspaces": {
    "myapp": {
      "root": "<작업공간 절대 경로>",
      "repos": [
        { "name": "myapp-web", "side": "web" },
        { "name": "myapp-api", "side": "api" }
      ],
      "baseBranch": "develop"
    },
    "personal": { "root": "<절대 경로>", "repos": [] }
  }
}
```

스크립트가 읽는 키는 아래와 같다.

| 키 | 뜻 | 읽는 스크립트 |
| - | - | - |
| `root` | 레포들이 있는 폴더. 절대 경로다 | `settings.mjs` |
| `repos` | 레포 목록. 항목마다 `name` 과 `side` 가 있다. 레포가 없으면 `[]` 다 | `settings.mjs` |
| `baseBranch` | MR 대상 브랜치. 선택이다 | `track-board.mjs` |
| `gitlab` · `github` | MR 원천. 선택이다. 둘 중 하나만 적는다 | `track-board.mjs` |

- `side` 는 글자로 시작한다. 글자 · 숫자 · `-` · `_` 만 쓴다. `name` 과 `side` 는 겹치지 않아야 한다.
- 스크립트는 지금 폴더를 담은 `root` 로 작업공간을 고른다. `root` 가 겹치면, 가장 안쪽을 고른다.
- 다른 작업공간을 보려면, `--workspace <이름>` 을 붙인다.
- `root` 밖에서 이름 없이 실행하면, 스크립트가 실패한다. 같은 `root` 가 둘이어도 실패한다.
- 설정 파일을 다른 자리에 두려면, 환경 변수 `SESSION_KIT_CONFIG` 에 그 경로를 준다.
- 옛 키(`workspace` · `feRepo` · `beRepo`)는 받지 않는다. 스크립트가 새 꼴을 알리고 실패한다.

### 세션이 읽는 키

아래 키는 스크립트가 읽지 않는다. 세션(Claude)이 설정 파일을 열어 읽는다. 모두 선택이다.
자리는 작업공간 항목 안이다. `root` · `repos` 와 나란히 적는다.

| 키 | 값의 예 | 쓰임 | 없을 때 |
| - | - | - | - |
| `homeRepo` | `"myapp-api"` | 진행 파일을 두는 레포를 정한다. 값은 `repos` 의 `name` 하나다 | `repos` 의 첫 항목 |
| `deployBranches` | `["stage", "production"]` | 배포 브랜치를 정한다. 이 브랜치로 가는 병합은 사용자가 지시할 때만 한다 | `<기본 브랜치>` 밖의 병합은 모두 지시를 기다린다 |
| `riskCommand` | `"<명령>"` | 병합 전에 커밋의 위험도를 판정한다. 규약은 [MERGE.md](../work-session/MERGE.md) 「등급 명령」 절이다 | 병합할 때마다 사용자에게 묻는다. `null` 도 같다 |

진행 파일 자리는 아래 순서로 정한다.

1. 그 트랙의 `<홈 레포>` 워크트리에 둔다.
2. 그 트랙에 `<홈 레포>` 워크트리가 없으면, `repos` 순서로 그 트랙의 첫 워크트리에 둔다.

## 시작 절차

1. 세션 작업 폴더가 web 원본 폴더(`<WORKSPACE>/<app>-web`, 워크트리 아님)인지 확인한다.
   - 다른 폴더이면, 사용자에게 web 원본 폴더에서 다시 열라고 알린다.
   - 왜(추론): Claude Code 자동 메모리 폴더 이름이 작업 폴더 경로에서 나온다. 워크트리 폴더의 세션은 이 메모리를 싣지 않을 수 있다.
2. 스크립트를 1회 실행한다.
   ```
   node ~/.claude/skills/control-session/pair-status.mjs
   ```
   - 종료코드가 1 이면, `ERROR:` 줄을 사용자에게 그대로 보인다. 절차를 멈춘다.
   - 출력이 `레포 없음 (작업공간 <이름>)` 이면, 그 줄을 보고한다. 3~5 단계를 건너뛴다.
3. 플래그가 있는 행만 표로 보고한다.
   - 표 칸: 접미사 · web 브랜치 · api 브랜치 · 플래그 · 뜻.
   - `OK` 행은 개수만 적는다.
   - 왜(추론): 정상 행까지 적으면 판단할 행이 묻힌다.
4. `progress:` 줄을 읽고 트랙 진행을 보고한다.
   - 줄마다 접미사 · 파일 이름 · 완료/전체 · 막힘 건수 · 결정 대기 건수를 적는다.
   - 결정 대기(`decide`)가 1건 이상이면, 그 트랙을 맨 먼저 적는다. 사용자 답이 필요한 트랙이다.
   - 막힘이 1건 이상이면, 그다음에 그 트랙을 적는다.
   - 막힘 사유가 필요하면, 서브에이전트가 그 진행 파일의 「막힘」 절을 요약한다.
   - `unparsed` 줄은 표 형식이 다르다고 적는다.
5. `HERDR_ENV=1` 이면, `herdr agent list` 를 1회 실행한다.
   - `HERDR_ENV` 가 없으면, 이 단계를 건너뛴다.
   - 출력은 JSON 이다. 세션 목록은 `.result.agents` 에 있다.
   - `cwd` 가 레포 폴더(`<app>-web*` · `<app>-api*`)인 행만 쓴다.
   - 이 창의 행은 표에서 뺀다.
   - 이 창의 행: `pane_id` 가 `HERDR_PANE_ID` 와 같다. 또는 `agent_session.value` 가 이 세션 ID 와 같다.
   - 표로 보고한다. 표 칸: 탭 이름 · 폴더 · 상태.
   - 탭 이름은 사용자가 보는 탭 · 사이드바 이름이다. 상태는 `agent_status` 칸이다.
   - 탭 이름을 얻으려면, 그 행의 `tab_id` 칸을 읽는다.
   - `herdr tab list` 를 1회 실행한다. 같은 `tab_id` 행의 `label` 칸이 탭 이름이다.
   - 근거: 2026-12-03 `herdr agent list` · `herdr tab list` 실측. 두 응답에 같은 `tab_id` 칸이 있다.
   - `terminal_title_stripped` 칸은 세션 제목이다. Claude 세션이 스스로 붙이는 내부 제목이다.
   - 세션 제목을 탭 이름으로 보고하지 않는다.
   - 왜: 2026-12-03 통합 세션이 세션 제목 변화를 「창 제목이 바뀌었다」로 옮겼다. 사용자가 보는 탭 이름과 어긋났다.
   - 왜: 세션 제목으로는 사이드바에서 세션을 찾을 수 없다.
   - 원본 폴더의 `working` 세션이 2개 이상이면, 「원본 창 여러 개」 경고를 낸다.
   - 원본 폴더는 `<app>-web` · `<app>-api` 두 폴더다. 이 창도 넣어 센다.
   - 왜: 실측(2026-11-26)에서 web 원본 폴더에 세션 7개가 있었다. 그중 3개가 `working` 이었다.

완료 기준: 출력의 플래그 행과 `progress:` 줄이 하나도 빠짐없이 보고에 있다.
`HERDR_ENV=1` 이면, 세션 표와 경고 여부도 보고에 있다.

## 트랙 개설

실행: 백그라운드 서브에이전트

트랙이나 세션을 여는 절차는 `~/.claude/skills/control-session/TRACK_OPEN.md` 에 있다([TRACK_OPEN.md](TRACK_OPEN.md)).

| 할 일 | 그 파일의 절 | 통합 세션이 위임 전에 읽을 곳 |
| - | - | - |
| 개발 트랙을 연다 | 「트랙 개설」 | 1 단계와 3~5 단계(자리 · 목표 · 브랜치 · 대상 레포 · 선행 트랙 · 완료 조건). 기획 문서가 있으면, 아래 「승인 관문」을 먼저 한다 |
| 기획 트랙을 연다 | 「기획 트랙 개설」 | 1 단계(문서 레포 · 폴더)와 「트랙 개설」 3 · 4 단계 |
| 시험 세션을 연다 | 「시험 세션 개설」 | 1~4 단계(여는 기준 · 레포 · 시험할 커밋 · 메타 행 · 케이스)와 「트랙 개설」 3 · 4 단계 |
| 있는 워크트리에서 작업 세션을 연다 | 「기존 워크트리에서 작업 세션 열기」 | 없음 |

1. 표에서 할 일을 고른다. 「읽을 곳」이 있으면, 위임 전에 읽는다.
2. 위임 프롬프트에 그 파일의 절대 경로와 절 이름을 적는다.
3. 「읽을 곳」의 단계가 정하라는 값을 위임 프롬프트에 적는다. 모르는 값은 위임 전에 사용자에게 묻는다.
   - 왜(추론): 백그라운드 서브에이전트는 사용자에게 묻지 못한다.
4. 위임 프롬프트에 「시작 전에 그 파일을 끝까지 읽는다」를 적는다.
5. 통합 세션이 직접 하면, 시작 전에 그 파일을 끝까지 읽는다.
6. 결과 보고가 오면, 그 절 끝의 「완료 기준」을 읽는다.
   - 항목이 보고에 모두 있는지 본다. 없으면, 열었다고 알리지 않는다.

### 열 때 꼭 지킬 줄

위임하면, 이 목록을 위임 프롬프트에 옮긴다.

- 워크트리는 사용자 승인을 받고 만든다.
- 개발 트랙 접미사는 `plan-` · `test-` 로 시작하지 않는다.
  - 왜: 현황판이 그 행을 단일 레포 트랙으로 읽는다. 짝이 빠져도 알리지 않는다.
- 완료 조건은 진행 파일 「완료 기준」 절에만 쓴다. 검증 명령으로 쓴다.
- 그 워크트리에 `working` 세션이 있으면, 새 세션을 열지 않는다.
  - 왜(추론): 두 세션이 같은 워크트리를 동시에 고치게 된다.
- Claude 화면이 뜬 것을 확인하기 전에는 프롬프트를 보내지 않는다. `idle` 상태만으로 판정하지 않는다.
  - 왜: 2026-12-01 실측에서 먼저 보낸 프롬프트가 제출되지 않았다.
- 첫 지시는 폴더 접미사로 고른다. 있는 워크트리를 다시 열 때도 같다.

  | 접미사 | 첫 지시 |
  | - | - |
  | `plan-` 으로 시작한다 | `기획 트랙 시작` |
  | `test-` 로 시작한다 | `시험 세션 시작` |
  | 둘 다 아니다 | `작업 세션 시작` |

- 첫 지시 뒤에는 그 세션에 프롬프트를 보내지 않는다.
- 시험 워크트리는 detached 로 만든다. 브랜치를 만들지 않는다.
- 브라우저 시험 세션은 동시에 하나만 연다.
  - 왜(추론): 브라우저 연결은 하나다. 두 세션이 같은 브라우저를 조작하게 된다.

### 승인 관문 — 기획 문서가 있는 개발 트랙

개발 트랙을 열기 전에 기획 문서의 결정 표를 확인한다.

1. 서브에이전트가 기획 문서 결정 표에서 `대기` 인 D 를 세어 보고한다.
   - 현황판의 `decide` 는 진행 파일에서 막힌 D 행만 센다. 그래서 `decide 0` 만으로 판정하지 않는다.
2. 대기 D 가 0건이면, 트랙을 연다.
3. 대기 D 가 1건 이상이면, 트랙을 열지 않는다. 사용자에게 남은 D 번호를 보인다.
4. 사용자가 예외를 승인하면, 트랙을 연다.
   - 진행 파일 「결정 기록」에 날짜 · 남은 D 번호 · 「사용자 예외 승인」을 적는다.

완료 기준: 대기 D 가 0건이거나, 예외 승인이 진행 파일에 기록되어 있다.

## 트랙 종료

아래 하나라도 맞으면, 먼저 `~/.claude/skills/control-session/TRACK_CLOSE.md` 의 그 절을 끝까지 읽는다([TRACK_CLOSE.md](TRACK_CLOSE.md)).

| 언제 | 그 파일의 절 | 읽기 전에 하지 않는 일 |
| - | - | - |
| 기획 문서가 있는 개발 트랙이나 기획 트랙을 닫는다 | 「트랙 종료 — 인수 검증」 | 트랙을 닫지 않는다 |
| 시험 세션이 끝났다 | 「시험 세션이 끝나면」 | 시험 워크트리를 지우지 않는다 |
| `git worktree remove` 뒤 폴더가 남았다 | 「워크트리 폴더가 지워지지 않을 때」 | 프로세스를 끄지 않는다 |

### 닫을 때 꼭 지킬 줄

위임하면, 이 목록을 위임 프롬프트에 옮긴다.

- 배정된 R 이 진행 파일 「완료 기준」에 없으면, 트랙을 닫지 않는다.
- 배정된 R 이 `- [ ]` 이면, 트랙을 닫지 않는다. 사용자에게 그 R 번호와 이유를 보고한다.
- 기획 트랙의 확정 R 이 정본에 없고 그 R 을 옮길 트랙도 정해지지 않았으면, 트랙을 닫지 않는다.
- 시험 세션이 공유 메모리에 결과를 적었는지 확인한다. 빠졌을 때만 통합 세션이 옮긴다.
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
  - 왜: web 메인 세션이 두 레포 상태용 git 명령을 세션당 약 22회 반복했다.
- 통합 세션은 코드 · diff · 로그 본문을 읽지 않는다. 본문이 필요하면, 서브에이전트에 맡긴다.
  - 왜: 실측에서 비용 대부분이 세션 성장이었다. 서브에이전트 비용은 작았다. 본문을 읽을수록 통합 세션이 커진다.
- 통합 세션은 코드를 고치지 않는다. 고칠 일은 해당 워크트리의 작업 세션이나 서브에이전트에 넘긴다.
  - 왜(추론): 통합 세션이 고치면 작업 세션과 같은 워크트리를 동시에 쓰게 된다.
- 통합 세션은 판단 · 사용자 질문만 한다. 작업 세션에 지시를 중계하지 않는다.
  - 예외는 작업 세션을 열 때 보내는 첫 지시다([TRACK_OPEN.md](TRACK_OPEN.md) 「트랙 개설」 7 단계 10).
  - 왜: 통로가 둘이면 보고가 낡는다.
- 여러 단계 명령은 `run_in_background` 서브에이전트가 실행한다.
  - 여러 단계 명령: 트랙 개설 · 기획/시험 세션 개설 · 기존 워크트리 세션 열기 · 워크트리/브랜치 정리 · 조사.
  - 서브에이전트를 띄운 뒤, 통합 세션은 바로 사용자에게 돌아온다.
  - 예외는 단일 읽기 명령뿐이다(예: `pair-status.mjs` 1회).
  - 절 머리의 `실행: 백그라운드 서브에이전트` 줄이 이 규칙의 대상 절을 표시한다.
  - 왜: 2026-12-03 통합 세션이 트랙 개설 · 정리를 직접 돌렸다. 그동안 사용자가 다음 일을 시키지 못했다.
- 승인이 필요한 단계이면, 통합 세션이 먼저 사용자 승인을 받는다.
  - 승인이 필요한 단계: 워크트리 생성 · 워크트리 삭제 · 원격 삭제 · herdr 작업공간 닫기.
  - 서브에이전트 프롬프트에 승인 범위를 적는다.
- 서브에이전트의 git 쓰기를 훅으로 막는 환경이면, 통합 세션이 git 쓰기를 실행한다.
  - 서브에이전트는 명령과 이유만 보고한다.
  - git 쓰기 단계: 워크트리 생성 · 삭제, 브랜치 생성 · 삭제, 커밋, 푸시, `<기본 브랜치>` MR · 병합.
- 커밋 · 푸시는 사용자 승인 뒤에 실행한다.
- `<기본 브랜치>` MR · 병합의 조건과 절차는 [work-session](../work-session/SKILL.md) 「기본 브랜치 병합」 절이다.
- 서브에이전트 결과에 결정 거리가 있으면, 바로 파일에 적는다. 자리는 아래 「닫기 전 기록」 표다.
- 통합 세션은 브라우저 시험을 직접 돌리지 않는다. [TRACK_OPEN.md](TRACK_OPEN.md) 「시험 세션 개설」로 시험 세션을 연다.
  - 왜: 2026-12-01 통합 세션이 브라우저로 시험을 돌렸다. 화면 캡처가 대화에 쌓였다.
- 통합 세션은 브라우저 선택(deviceId)과 공유 환경 쓰기 승인을 대신 받지 않는다. 시험 세션이 사용자에게 직접 받는다.
- 짧은 읽기 확인은 서브에이전트에 맡긴다. 시험 세션을 열지 않는다.
- 공유 메모리는 각 창이 쓴다. 규칙은 아래 「닫기 전 기록」의 「공유 메모리 쓰기」다.
- 컨텍스트가 커지면, 「닫기 전 기록」을 하고 창을 닫는다. 필요할 때 새 관제 창을 연다.
  - 기준 값은 각자 정한다(예: 컨텍스트 150k 토큰을 넘으면).
  - 왜: 위 실측에서 비용 대부분이 세션 성장이었다.
- 여러 레포를 오가는 짧은 일에는 새 세션을 열지 않는다. 서브에이전트에 맡긴다.
  - 왜: 새 작업 세션은 시작만으로 약 88k 토큰을 쓴다.
  - 근거: 2026-11-26 herdr 시험 세션의 화면 표시 87762 tokens. 값은 전역 설정 · 플러그인 수에 따라 다르다.
- herdr 작업공간은 사용자가 트랙 개설이나 세션 열기를 승인했을 때만 만든다.
- 통합 세션이 만든 herdr 작업공간만 닫는다. 사용자가 닫으라고 할 때만 닫는다.
  - 닫기 명령: `herdr workspace close <workspace_id>`.
- 통합 세션이 만들지 않은 탭은 사용자 요청 없이 건드리지 않는다.
- herdr ID 는 JSON 응답에서 읽는다. 짐작하지 않는다.
- `blocked` 인 에이전트에는 답을 보내지 않는다. 사용자에게 먼저 묻는다.
  - 왜: `herdr --skill` 안내가 herdr 작업공간 · ID · `blocked` 규칙을 정한다.

## 닫기 전 기록

창을 닫기 전에 한다. 관제 창 · 작업 세션 · 기획 트랙 · 시험 세션이 모두 이 절을 따른다.
목표는 하나다. 다음 창이 대화 없이 파일만으로 이어받는다.
작업 세션은 [work-session](../work-session/SKILL.md) 「종료 절차」에서 이 절을 부른다.

1. 아래 네 가지를 기록 자리에 적는다.
   - 결정: 이번 창에서 정한 것이다. 날짜 · 내용 · 근거를 한 줄로 적는다.
   - 대기 질문: 사용자 답을 기다리는 질문이다. 질문과 선택지를 적는다.
   - 미완료 백그라운드 위임: 결과가 아직 오지 않은 서브에이전트 · 백그라운드 셸이다.
   - 교정 사건(선택): 사용자가 「확인 없이 넘김」을 바로잡은 일이다. 아래 4 단계로 적는다.
2. 미완료 백그라운드 위임마다 한 줄을 적는다. 칸: 맡긴 일 · 결과 자리(파일 경로) · 상태.
   - 결과 자리가 없으면, `결과 자리 없음` 을 쓴다. 다음 창이 그 일을 다시 맡긴다.
   - 파일을 고치는 위임이 도는 중이면, 창을 닫지 않는다. 끝난 뒤 1 단계부터 다시 한다.
   - 왜(추론): 창을 닫으면 위임 결과가 대화로 돌아오지 않는다. 반쯤 고친 파일이 남을 수 있다.
3. 네 가지가 모두 없으면, 사용자에게 「기록할 것 없음」이라고 알리고 닫는다.
4. 교정 사건마다 `~/.claude/corrections-log.md` 끝에 한 줄을 덧붙인다.
   - 파일이 없으면, 이 단계를 건너뛴다. 알리지 않는다.
     - 왜: 이 파일은 개인이 골라 쓰는 기록이다. 쓰려면 사용자가 먼저 만든다.
   - 칸 순서는 그 파일의 표를 따른다. 날짜 · 레포/브랜치 · 근거 칸은 꼭 채운다.
   - 재료는 이번 창에서 사용자가 바로잡은 발화뿐이다. 추정으로 채우지 않는다.
   - 「근거」 칸에는 사용자 발화의 첫 구절이나 커밋 sha 를 쓴다.
   - 같은 「날짜 · 레포/브랜치 · 근거」 줄이 이미 있으면, 덧붙이지 않는다.
     - 왜: 다른 절차도 같은 파일에 덧붙일 수 있다. 같은 사건을 두 번 세지 않는다.
   - Edit 도구로만 덧붙인다. Edit 이 실패하면, 파일을 다시 읽고 자기 줄만 다시 덧붙인다.
   - 덧붙인 뒤 그 줄을 1회 다시 읽는다. 깨진 음절과 오타가 없는지 본다.
   - 왜: 사람이 이 파일을 가끔 훑는다. 같은 꼴이 반복되면 막을 수단을 만든다.

| 창 | 기록 자리 |
| - | - |
| 관제 창 | 공유 메모리의 자기 토픽 파일. 트랙 하나의 일이면, 그 트랙 진행 파일 경로를 함께 적는다 |
| 작업 세션 · 기획 트랙 · 시험 세션 | 자기 진행 파일. 결정은 「결정 기록」, 대기 질문은 「종료 요약」 `사용자 결정 필요`, 위임은 「종료 요약」 `다음 확인 사항` |
| 모든 창 — 교정 사건 | `~/.claude/corrections-log.md` 끝. 위 4 단계를 따른다 |

- 관제 창은 작업 세션이 열린 트랙의 진행 파일을 고치지 않는다.
  - 왜(추론): 작업 세션과 같은 파일을 동시에 쓰게 된다.

완료 기준: 네 가지마다 기록 자리에 줄이 있다. 또는 「기록할 것 없음」을 알렸다.
교정 사건은 아래 하나가 맞으면 된다: 줄을 덧붙였다 · 「교정 사건 없음」을 알렸다 · 기록 파일이 없어 건너뛰었다.

### 공유 메모리 쓰기

- 각 창이 공유 메모리에 쓴다. 단일 작성자 규칙은 없다.
- 고칠 수 있는 곳은 둘이다. 자기 토픽 파일과 `MEMORY.md` 의 자기 줄이다.
  - 자기 토픽 파일은 이 창의 트랙이나 판단을 다루는 파일이다. 없으면, 새로 만든다.
  - 새 토픽 파일을 만들면, `MEMORY.md` 에 그 파일의 줄 하나를 더한다.
- 다른 창의 토픽 파일과 `MEMORY.md` 줄은 고치지 않는다.
- `MEMORY.md` 는 Edit 로만 고친다. Write 로 파일 전체를 다시 쓰지 않는다.
  - 왜: 읽은 뒤 다른 창이 이 창의 고칠 줄을 바꿨으면, Edit 이 실패한다. 오류는 `File has been modified since read` 다.
  - 다른 창이 다른 줄만 바꿨으면, Edit 은 성공한다. 다른 창의 변경은 파일에 남는다.
  - Write 는 읽은 뒤 내용이 바뀌었으면, 바뀐 줄과 관계없이 실패한다. 오류는 Edit 과 같다.
  - 근거: 2026-12-03 두 세션 시험(Claude Code v2.1.335). 같은 줄의 Edit 은 실패했다. 다른 줄의 Edit 은 성공했다.
  - 근거: 같은 날 한 세션 시험. 파일의 수정 시각만 바꾸면 Edit 은 성공했다.
  - 미확인: 판정 원리. 고칠 줄이 파일에 남아 있는지로 갈리는 것으로 보인다. 내부 코드는 보지 않았다.
- Edit 이 실패하면, 파일을 다시 읽는다. 자기 줄만 다시 고친다.
  - 근거: 2026-12-03 시험. 다시 읽은 뒤의 Edit 은 성공했다.
- Edit 결과에 `modified on disk` 안내가 붙으면, 고친 내용이 앞뒤 줄에 기대는지 본다.
  - 기대면, 파일을 다시 읽어 고친 줄을 확인한다. 기대지 않으면, 그대로 둔다.
  - 왜: 이때 Edit 은 성공한다. 그러나 이 창은 다른 창의 변경을 모른다. 앞뒤 줄을 전제로 쓴 내용은 틀릴 수 있다.
  - 근거: 위 두 세션 시험에서 다른 줄의 Edit 결과에 이 안내가 붙었다.
- 위치: `~/.claude/projects/` 아래 `memory/` 폴더다. 상위 폴더 이름은 web 원본 폴더 경로로 만든다.
  - 작업 세션도 이 폴더에 쓴다. 자기 워크트리 경로로 만든 메모리 폴더에 쓰지 않는다.
  - 왜(추론): 워크트리 폴더의 메모리는 다른 창이 싣지 않는다.
- 근거: 2026-12-03 관제 재설계 결정. 그 전에는 통합 세션만 공유 메모리를 썼다. 작업 창의 기록을 통합 세션이 옮기는 일이 병목이었다.

## 출력 읽는 법

레포가 있으면, `pair-status.mjs` 는 출력을 ASCII 로만 쓴다. 머리 2줄 뒤에 짝마다 아래 꼴을 쓴다.

```
<접미사> same=<Y|N|-> <플래그,...>
  web: <브랜치> <수정>/<추적 안 됨> <+ahead/-behind> <마지막 커밋 날짜>
    progress: <파일 이름> done <완료>/<전체>, doing <진행>, blocked <막힘>, waiting <대기>, decide <결정 대기>
  api: (같은 꼴)
```

- 쪽 줄은 설정 `repos` 의 `side` 마다 하나다. 순서는 설정 순서다.
- 작업공간에 레포가 없으면, `레포 없음 (작업공간 <이름>)` 한 줄만 쓴다. 종료코드는 0 이다.
- 접미사는 폴더 이름 `<app>-web-<접미사>` 의 끝부분이다. 원본 폴더는 `(root)` 로 쓴다.
- 접미사가 `plan-` 으로 시작하면 기획 트랙이다. 한 레포에만 워크트리가 있다.
- 접미사가 `test-` 로 시작하면 시험 세션이다. 한 레포에만 워크트리가 있다.
  - 시험 워크트리는 detached 이고 진행 파일이 커밋 전이다. 그래서 `DETACHED` · `DIRTY` 는 정상이다.
- `same` 칸: `Y` = 브랜치 이름이 모두 같다. `N` = 다른 이름이 있다. `-` = 비교할 브랜치가 둘이 안 된다(한쪽 없음 · detached).
- 추적 안 됨 건수는 git 기본 모드로 센다. 새 폴더 하나는 1건이다.
- ahead/behind 는 로컬에 있는 upstream ref 와 비교한 값이다. 스크립트는 fetch 하지 않는다.
- ahead/behind 자리에 `no-up` 이면 upstream 이 없다. `gone` 이면 upstream ref 가 사라졌다. `-` 이면 detached 다.
- 한쪽이 없으면 그 줄은 `-` 다. 폴더가 사라졌으면 `<브랜치> MISSING` 이다.

### progress 줄

- 그 쪽 워크트리의 `docs/plans/*.progress.md` 파일마다 한 줄이다. 파일이 없으면 줄도 없다.
  - 시험 세션의 `<주제>.test.progress.md` 도 이 꼴에 맞는다.
- 스크립트는 진행 파일을 git 이 아니라 파일 시스템에서 읽는다.
- 스크립트는 `## 태스크` 절의 첫 표에서 `상태` 칸을 센다.
- 상태 단어는 `완료` · `진행` · `막힘` · `대기` 넷이다. 끝 괄호는 무시한다(`막힘(승인 필요)` = 막힘).
- `decide` 는 결정 대기 건수다. 상태가 막힘이고 `태스크` 칸이 `D<숫자>` 로 시작하는 행을 센다.
  - 이 행은 `blocked` 에도 들어간다.
  - 표에 `태스크` 칸이 없으면, `decide` 는 0 이다.
  - `ID` 칸만 `D` 로 시작하면 세지 않는다.
- 표를 읽지 못하면 `progress: <파일 이름> unparsed` 다. 스크립트는 실패하지 않는다.
  - 조건: `## 태스크` 절 · 표 · `상태` 칸이 없다.
  - 조건: 칸 수가 머리줄과 다른 행이 있다.
  - 조건: 상태가 네 단어 밖이다.
- 파일 이름의 ASCII 밖 글자는 `?` 로 쓴다.
- 진행 파일이 커밋 전이면, 추적 안 됨 건수에 들어가 `DIRTY` 가 된다.

### 플래그 코드

플래그 뒤의 `:web` · `:api` 는 그 쪽에만 있다는 뜻이다. 태그가 없으면 모든 쪽이거나 행 단위 코드다.
레포가 셋 이상이면, 일부 쪽에만 있는 플래그를 `:web+api` 꼴로 잇는다.

| 코드 | 뜻 | 판정 규칙 |
| - | - | - |
| `MISMATCH` | 짝의 브랜치 이름이 다르다 | 브랜치가 있는 쪽이 둘 이상이고 이름이 다르면 |
| `UNPAIRED` | 한쪽 레포에만 워크트리가 있다 | `UNPAIRED:web` 은 web 에만 있다. 레포가 하나인 작업공간에는 붙이지 않는다. 접미사가 `plan-` · `test-` 로 시작하면 붙이지 않는다 |
| `MISSING` | 워크트리 폴더가 없다 | git 이 prunable 로 표시하거나 폴더가 없으면. 그 쪽의 다른 플래그는 계산하지 않는다 |
| `DETACHED` | HEAD 가 브랜치에 붙어 있지 않다 | detached 이면. 그 쪽은 `UNPUSHED` · `BEHIND` 를 계산하지 않는다 |
| `DIRTY` | 미커밋 변경이 있다 | 수정 건수와 추적 안 됨 건수의 합이 0 보다 크면 |
| `UNPUSHED` | 푸시 안 된 커밋이 있을 수 있다 | ahead 가 0 보다 크거나, upstream 이 없거나 사라졌으면 |
| `BEHIND` | 로컬 upstream 보다 뒤처졌다 | behind 가 0 보다 크면 |
| `BLOCKED` | 진행 파일에 막힌 태스크가 있다 | 그 쪽 진행 파일 하나라도 막힘이 1건 이상이면. `unparsed` 파일은 세지 않는다 |
| `DECIDE` | 진행 파일에 사용자 결정 대기 태스크가 있다 | 그 쪽 진행 파일 하나라도 `decide` 가 1건 이상이면. `BLOCKED` 와 함께 붙는다 |
| `OK` | 플래그가 없다 | 위 코드가 하나도 없으면 |

플래그 순서는 위 표의 순서로 고정이다. 코드 정의는 `pair-status.mjs` 의 아래 심볼에 있다.
`FLAG_ORDER` · `sideFlags` · `rowFlags` · `SINGLE_REPO_PREFIXES` · `isSingleRepoTrack` · `parseProgressTable` · `isPendingDecision`

## 어떻게 띄우나 — 작업 현황 칸

- 현황 칸을 띄우기만 하면, `/track-board` 를 부른다.
- `track-board.mjs` 를 직접 실행하면, 먼저 `~/.claude/skills/control-session/TRACK_BOARD.md` 를 끝까지 읽는다([TRACK_BOARD.md](TRACK_BOARD.md)).
- 표의 칸이나 상태의 뜻을 설명하면, 먼저 같은 파일을 읽는다.

## 파일

| 파일 | 내용 |
| - | - |
| `TRACK_OPEN.md` | 트랙 · 기획 트랙 · 시험 세션 개설, 기존 워크트리에서 작업 세션 열기 |
| `TRACK_CLOSE.md` | 인수 검증, 시험 세션 뒷정리, 지워지지 않는 워크트리 폴더 |
| `TRACK_BOARD.md` | 작업 현황 칸 띄우기와 표 읽는 법 |
| `pair-status.mjs` | 스크립트. 순수 함수(파싱 · 짝 짓기 · 플래그 · 진행 파일 표)와 얇은 git · 파일 읽기 층 |
| `pair-status.test.mjs` | `pair-status.mjs` 테스트. `node --test <경로>` 로 돌린다 |
| `track-board.mjs` | 작업 현황 칸 스크립트. `pair-status.mjs` 의 `collectRows` 를 쓴다 |
| `track-board.test.mjs` | `track-board.mjs` 순수 함수 테스트. `node --test <경로>` 로 돌린다 |
| `settings.mjs` | 설정 읽기와 작업공간 고르기. 두 스크립트가 함께 쓴다 |
| `settings.test.mjs` | `settings.mjs` 테스트. `node --test <경로>` 로 돌린다 |
| `paths.mjs` | 경로 비교. 정션 · 심링크를 푼 실경로로 비교한다. 정션 경로로 실행해도 스크립트가 돈다 |
| `find-cwd.ps1` | Windows 전용. cwd 에 주어진 문자열이 든 프로세스를 나열한다. 읽기 전용. ASCII 전용 |
| `session-kit.config.example.json` | 설정 예시. `~/.claude/session-kit/config.json` 으로 복사해 쓴다 |

- 스크립트를 고치면, 테스트를 돌린다. 위 플래그 표와 「progress 줄」 절을 함께 고친다.
- `track-board.mjs` 를 고치면, 테스트를 돌리고 [TRACK_BOARD.md](TRACK_BOARD.md) 를 함께 고친다.
- `settings.mjs` 를 고치면, 「설정 파일」 절을 함께 고친다. 세션이 읽는 키를 스크립트도 읽게 하면, 「세션이 읽는 키」 절도 고친다.
- 「열 때 꼭 지킬 줄」이나 「닫을 때 꼭 지킬 줄」을 고치면, 딸린 파일의 같은 단계를 함께 고친다.
````

### `skills/control-session/TRACK_OPEN.md`

설치 자리: ~/.claude/skills/control-session/TRACK_OPEN.md

````markdown
# 트랙 · 세션 열기 — control-session 딸린 파일

[SKILL.md](SKILL.md) 의 「트랙 개설」이 이 파일을 부른다. 「시작 절차」 · 「승인 관문」 · 「세션 규칙」은 SKILL.md 에 있다.
시작 전에 SKILL.md 「열 때 꼭 지킬 줄」을 확인한다. 자리표시(`<app>-web` 등)의 뜻은 SKILL.md 「이름과 설정」 절이다.

## 트랙 개설

실행: 백그라운드 서브에이전트

통합 세션이 트랙을 열고, 그다음에 작업 세션이 그 트랙을 맡는다.

1. 진행 파일 자리를 정한다. 그 트랙의 `<홈 레포>` 워크트리 `docs/plans/<slug>.progress.md` 를 쓴다.
   - `<홈 레포>` 는 설정 `homeRepo` 의 레포다. `homeRepo` 가 없으면, `repos` 의 첫 항목이다.
   - 이 값은 스크립트가 아니라 세션(Claude)이 설정 파일을 열어 읽는다.
   - 그 트랙에 `<홈 레포>` 워크트리가 없으면, `repos` 순서로 그 트랙의 첫 워크트리를 쓴다. 경로는 같다.
   - 워크트리가 아직 없으면, 사용자 승인을 받고 `git worktree add` 로 만든다.
   - 트랙의 모든 레포에 같은 접미사와 같은 브랜치 이름을 쓴다.
2. 템플릿 `~/.claude/skills/work-session/PROGRESS_TEMPLATE.md` 로 진행 파일을 만든다.
3. 「메타」 표의 `목표` 칸과 `브랜치` 칸을 채운다.
4. 「메타」 표에 `대상 레포` 행과 `선행 트랙` 행을 더한다.
   - 선행 트랙이 없으면, 칸에 `없음` 을 쓴다.
5. 「완료 기준」 절에 완료 조건을 검증 명령으로 쓴다.
   - 완료 조건은 이 절에만 쓴다. 다른 절이나 다른 파일에 옮겨 적지 않는다.
   - 왜(추론): 완료 조건이 두 곳에 있으면 한쪽만 고쳐져 서로 갈린다.
   - 기획 문서가 있으면, 항목마다 충족할 R 번호를 적는다(예: `- [ ] R1 · R3 충족 — <검증 명령>`).
   - R 번호는 기획 문서 「실행계획」 표에서 이 트랙에 배정된 것을 모두 쓴다.
   - 기획 문서가 있으면, 「메타」 표에 `기획 문서` 행을 더하고 경로를 적는다.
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
   2. 레포마다 한 번, `.git/info/exclude` 에 아래 두 줄이 있는지 확인한다. 없으면 더한다.
      ```
      /.mcp.json
      /.claude/skills/graft/
      ```
      - 왜: `info/exclude` 는 모든 워크트리가 함께 쓴다(`git rev-parse --git-path info/exclude`).
      - 그래서 생긴 파일이 미추적 변경으로 보이지 않는다. 추적 파일의 변경은 막지 못한다.
   3. 새 워크트리 루트에서 그래프를 1회 만든다.
      ```
      graft build .
      ```
      - 대상 `graft/` 폴더에 `INDEX.md` 가 있으면, 만들지 않는다.
      - 종료코드가 0 이 아니면, 세션 열기를 멈추지 않는다. 실패를 보고에 적고 사용자에게 알린다.
      - 워크트리 루트에 추적 안 됨 `.ignore` 가 생길 수 있다. 커밋하지 않는다.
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

완료 기준: 진행 파일의 목표 · 브랜치 · 대상 레포 · 선행 트랙 · 완료 기준이 모두 채워져 있다.
세션을 연 방법이 보고에 있다. graft 를 쓰면, stamp 복사 결과와 그래프 만들기 결과도 보고에 있다.

### 기획 트랙 개설

실행: 백그라운드 서브에이전트

1. 문서 레포와 워크트리 폴더를 정한다. 기준은 [PLAN_TRACK.md](../work-session/PLAN_TRACK.md) 「문서 자리」 표다.
   - 짝 레포 워크트리는 만들지 않는다.
2. 진행 파일은 그 워크트리의 `docs/plans/<주제>.progress.md` 다. 위 「트랙 개설」 2~4 단계로 만든다.
3. 「완료 기준」 절과 기획 문서는 기획 트랙 세션이 채운다.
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

완료 기준: 워크트리 폴더 이름이 `<app>-<web|api>-plan-<주제>` 꼴이고, 진행 파일 메타가 채워져 있다.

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
   - 「메타」 `브랜치` 칸에 `없음(detached @<sha>)` 을 쓴다.
   - 「메타」 `커밋 정책` 칸에 `커밋 안 함(브랜치 없음)` 을 쓴다.
   - 「메타」에 `시험 대상` 행을 더한다. 트랙 · 커밋 · 환경을 적는다.
   - 화면 시험이면, 「메타」에 `화면 진입 조건` 행을 더한다.
   - `화면 진입 조건` 에는 케이스가 화면에 보이는 조건(보기 방식 · 필터 · 날짜 등)을 적는다.
   - 왜: 2026-12-01 시범에서 기본 설정으로 열었다. 케이스 7건 중 6건이 화면에 안 보였다.
   - 「메타」에 `짝짓기 키` 행을 더한다. 케이스와 화면 항목을 잇는 값이다.
   - `짝짓기 키` 는 화면에 보이는 값으로 정한다.
   - 왜: 2026-12-01 시범에서 상세 팝업에 내부 ID 가 보이지 않았다.
   - 「완료 기준」 절에는 `- [ ] 케이스마다 결과가 있다` 한 줄만 쓴다.
   - 「태스크」 표에 케이스를 한 행씩 쓴다.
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
   - 탭 이름을 얻는 방법과 근거는 [SKILL.md](SKILL.md) 「시작 절차」 5 단계다.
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

[SKILL.md](SKILL.md) 의 「트랙 종료」가 이 파일을 부른다. 「세션 규칙」 · 「닫기 전 기록」은 SKILL.md 에 있다.
시작 전에 SKILL.md 「닫을 때 꼭 지킬 줄」을 확인한다. 자리표시(`<app>-web` 등)의 뜻은 SKILL.md 「이름과 설정」 절이다.

## 트랙 종료 — 인수 검증

기획 문서가 있는 개발 트랙과 기획 트랙을 닫을 때 한다.

개발 트랙이면, 아래를 한다.

1. 서브에이전트가 두 목록을 대조해 보고한다.
   - 목록 1: 기획 문서 「실행계획」 표에서 이 트랙에 배정된 R 번호.
   - 목록 2: 개발 트랙 진행 파일 「완료 기준」의 R 번호와 충족 여부(`- [x]` · `- [ ]`).
2. 목록 1 의 R 이 모두 목록 2 에 있고 `- [x]` 이면, 트랙을 닫는다.
3. 빠진 R 이나 `- [ ]` 인 R 이 있으면, 트랙을 닫지 않는다. 사용자에게 그 R 번호와 이유를 보고한다.

기획 트랙이면, 위 1~3 단계 대신 아래를 한다.
`<정본 레포>` 의 뜻은 [PLAN_TRACK.md](../work-session/PLAN_TRACK.md) 「문서 자리」 절이다.

1. 서브에이전트가 문서 레포에 맞는 항목을 모두 확인해 보고한다.

   | 문서 레포 | 확인할 항목 |
   | - | - |
   | `<정본 레포>` 다 | 확정 R 이 모두 정본 문서에 있다. 정본 자리는 아래 표로 고른다 |
   | `<정본 레포>` 다 | 기획 문서 머리에 그 정본 문서의 링크가 있다 |
   | `<정본 레포>` 다 | 기획 문서가 `docs/archive/` 에 있다 |
   | `<정본 레포>` 가 아니다 | 진행 파일 종료 요약 「문서 갱신 필요」에 옮길 R 번호가 모두 있다 |
   | `<정본 레포>` 가 아니다 | 그 R 을 정본으로 옮길 트랙이 정해졌다 |

2. 모두 맞으면, 트랙을 닫는다.
3. 하나라도 아니면, 트랙을 닫지 않는다. 사용자에게 빠진 항목을 보고한다.
   - 옮길 트랙이 정해지지 않았으면, 사용자에게 어느 트랙이 옮길지 묻는다.
   - 절차 근거: [PLAN_TRACK.md](../work-session/PLAN_TRACK.md) 「종료」 절.

| R 의 종류 | 정본 자리 |
| - | - |
| 제품 요구사항 | `<정본 레포>`(예: `<app>-api`) `docs/prd.md` |
| 개발 도구 · 작업 절차의 요구사항 | `<정본 레포>` `docs/rules/` 아래 규범 문서 |

- 정본 자리가 다르면, 그 자리로 바꿔 읽는다.

완료 기준: 배정된 R 마다 충족 여부와 근거가 보고에 있다. 기획 트랙이면, 위 표의 항목마다 확인 결과가 보고에 있다.

## 시험 세션이 끝나면

시험 세션이 끝나면, 통합 세션이 아래를 한다.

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
   5. `--force` 로 워크트리를 지운다.
      ```
      git -C <원본 레포> worktree remove --force ../<app>-<web|api>-test-<주제>
      ```
   - 왜: 추적 안 됨 파일(진행 파일 · graft `.ignore` 등)이 있으면, `git worktree remove` 가 거부한다.
   - 근거: 2026-12-01 통합 세션이 시범 워크트리를 위 순서로 지웠다. `--force` 종료코드는 0 이었다.
   - 폴더가 남으면, 아래 「워크트리 폴더가 지워지지 않을 때」를 따른다.

완료 기준: 결과가 기록된 자리와 적은 창(시험 세션 · 통합 세션)이 보고에 있다. `git worktree list` 에 그 워크트리가 없다.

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

[SKILL.md](SKILL.md) 의 「어떻게 띄우나」가 이 파일을 부른다. 「출력 읽는 법」과 「이름과 설정」은 SKILL.md 에 있다.

`track-board.mjs` 는 트랙 진행을 표 하나로 보인다. 사용자가 herdr 칸 하나에 띄워 두고 본다.

- 값은 git · herdr · MR 원천(선택: GitLab 또는 GitHub)에서 읽는다. 세션의 자기 보고는 읽지 않는다.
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
  - watch 는 첫 레포의 원본 폴더에서 돈다.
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
- 작업공간에 레포가 없으면, `레포 없음 (작업공간 <이름>)` 한 줄을 쓰고 끝난다. 종료코드는 0 이다.
- 인자가 틀리면, `ERROR: usage:` 줄을 쓰고 종료코드 1 로 끝난다.
- 설정 파일이 없거나 틀리면, `ERROR: settings file` 줄을 쓰고 종료코드 1 로 끝난다.
- 설정 `gitlab` · `github` 가 틀리면, `ERROR: settings` 줄을 쓰고 종료코드 1 로 끝난다(`boardSettings`).
  - 예: `github` 의 `repos.web` 이 `<owner>/<repo>` 꼴이 아니다. `gitlab` 과 `github` 를 함께 적었다.
- 표를 만들다 실패하면, 머리 줄 아래에 `ERROR:` 줄을 쓴다(`screen`). watch 는 다음 주기에 다시 읽는다.

### MR 원천 설정

작업공간 항목에 둘 중 하나만 적는다. 레포의 `side` 마다 값이 하나씩 있어야 한다.

```json
"gitlab": { "host": "<gitlab host>", "projects": { "web": "<id>", "api": "<id>" } }
```

```json
"github": { "repos": { "web": "<owner>/myapp-web", "api": "<owner>/myapp-api" } }
```

## 칸

행은 워크트리 한 쪽(web 또는 api)이다. 쪽은 설정 `repos` 순서로 쓴다. 워크트리가 없는 쪽은 행이 없다(`boardLines`).

| 칸 | 값 | 다른 값 |
| - | - | - |
| 탭 이름 | 그 폴더에서 도는 herdr 세션의 탭 `label`. 탭이 여럿이면 `,` 로 잇는다 | `-`: herdr 를 읽지 못했다. 또는 그 폴더에 세션이 없다 |
| 트랙 | 폴더 접미사. 원본 폴더는 `(root)` | - |
| 레포 | 설정 `side` 값(`web` · `api`) | - |
| 브랜치 | 브랜치 이름 | `(detached <커밋 7자>)` |
| 시작 | 워크트리 생성 시각(`MM-DD HH:mm`, 로컬 시각) | `-`: 원본 폴더다. 또는 시각을 읽지 못했다 |
| 커밋/푸시 | 로컬 upstream ref 와 비교한 `+ahead/-behind` | `no-up` · `gone` · `-` 는 [SKILL.md](SKILL.md) 「출력 읽는 법」과 같다. `MISSING`: 폴더가 없다 |
| MR | `<기본 브랜치>` 대상 최신 MR. GitLab 은 `!<iid> <state>`, GitHub 는 `#<번호> <state>` 꼴 | `-`: MR 이 없다. `?`: MR 원천을 읽지 못했다. 또는 설정 `gitlab` · `github` 가 없다 |
| 상태 | 아래 「상태」의 4단어 중 하나 | `-`: 폴더가 없다 |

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

위에서부터 처음 맞는 것을 쓴다(`judgeStatus`). 레포 쪽마다 따로 정한다.

| 순서 | 상태 | 조건 |
| - | - | - |
| 1 | `끝` | 최신 MR 이 `merged` 다. MR 의 `sha` 가 로컬 브랜치 끝 커밋과 같다 |
| 2 | `MR 열림` | 최신 MR 이 `opened` 다 |
| 3 | `푸시됨` | `refs/remotes/origin/<브랜치>` 가 있다. 로컬 브랜치가 그 ref 보다 앞서지 않는다(`isPushed`) |
| 4 | `진행` | 위 셋에 맞지 않는다 |

- 푸시 판정은 upstream 이 아니라 `origin/<브랜치>` ref 로 한다.
  - 왜: 첫 push 전 upstream 이 `origin/<기본 브랜치>` 다. 그 상태를 `푸시됨` 으로 세지 않는다.
- 병합 뒤 로컬 브랜치에 커밋을 더하면, `끝` 이 아니다. MR `sha` 와 브랜치 끝이 달라진다.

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
| 브랜치 · 커밋/푸시 · 상태의 푸시 판정 | 로컬 git. `git fetch` 를 하지 않는다 | 화면마다 |
| 시작 | 로컬 git 폴더 생성 시각 · reflog | 처음 1회 |
| 탭 이름 | `herdr tab list` · `herdr agent list` | 화면마다 |
| MR · 상태의 `끝` · `MR 열림` (GitLab) | GitLab API GET(`glab api`, 설정의 `host` 를 `GITLAB_HOST` 로 준다). 설정 `gitlab` 이 있을 때만 | 레포마다 1회, `MR_INTERVAL_MS` 마다 |
| MR · 상태의 `끝` · `MR 열림` (GitHub) | GitHub REST API GET `/repos/<owner>/<repo>/pulls`(Node 내장 `fetch`). 설정 `github` 가 있을 때만 | 레포마다 1회. 주기는 `mrIntervalMs` 가 정한다 |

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

## 알려진 한계

- MR 원천을 읽지 못하거나 설정 `gitlab` · `github` 가 없으면, MR 칸은 `?` 다. 상태는 git 만으로 정한다.
  - 그래서 끝난 브랜치가 `푸시됨` 으로 보일 수 있다.
- MR 원천은 작업공간 하나에 하나다. 레포마다 원천(GitLab 과 GitHub)이 다르면 쓰지 못한다.
- MR 목록 첫 페이지 밖의 MR 은 찾지 못한다. 그 행의 MR 칸은 `-` 다.
  - 첫 페이지는 최근에 갱신된 MR 이다. 크기는 `mrQuery` · `prQuery` 의 `per_page` 다.
- 포크에서 온 GitHub PR 은 맞추지 않는다. 그 행의 MR 칸은 `-` 다.
- GitHub 는 `github.com` 만 부른다(`GITHUB_API`). GitHub Enterprise Server 는 읽지 않는다.
- 탭 이름 칸은 herdr 탭 `label` 이다. 탭 이름을 바꾸지 않으면, herdr 기본 숫자(`1` · `2`)가 나온다.
  - 세션 제목(`terminal_title`)이나 agent 이름으로 대신하지 않는다.
- git 호출에는 timeout 이 없다(`pair-status.mjs` 의 `git`). git 이 멈추면, watch 도 멈춘다.

## 한글

- 탭 `label` 은 변환 없이 UTF-8 그대로 쓴다. `pair-status.mjs` 의 ASCII 전용 출력과 다르다.
- 표 정렬은 한글을 2칸으로 센다(`displayWidth`).
- 근거: 2026-12-03 herdr 칸 실측. 한글 탭 이름이 깨지지 않았다. 정렬도 맞았다(사용자 눈검증).
````

### `skills/control-session/settings.mjs`

설치 자리: ~/.claude/skills/control-session/settings.mjs

```js
// 설정 읽기와 작업공간 고르기. pair-status.mjs 와 track-board.mjs 가 함께 쓴다.
//
// 자리: ~/.claude/session-kit/config.json. 환경 변수 SESSION_KIT_CONFIG 로 바꾼다(시험용).
// 스킬 폴더에 두지 않는다. 플러그인을 갱신하면 그 폴더가 바뀌어 설정이 사라진다.
//
// { "workspaces": { "<이름>": {
//     "root": "<레포들이 있는 절대 경로>",
//     "repos": [{ "name": "<폴더 이름>", "side": "<짧은 쪽 이름>" }],   레포가 없으면 []
//     "baseBranch": "develop", "gitlab": {...}, "github": {...}         선택. track-board.mjs 가 읽는다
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

export function settingsPath(env = process.env) {
  return env.SESSION_KIT_CONFIG || path.join(os.homedir(), '.claude', 'session-kit', 'config.json');
}

function checkWorkspace(name, ws) {
  const bad = (why) => new Error(`workspace "${name}": ${why}`);
  if (!ws || typeof ws.root !== 'string' || !path.isAbsolute(ws.root)) throw bad('"root" must be an absolute path');
  if (!Array.isArray(ws.repos)) throw bad('"repos" must be a list ([] when there is no repo)');
  for (const r of ws.repos) {
    if (!r || typeof r.name !== 'string' || !r.name) throw bad('each repo needs a "name"');
    if (typeof r.side !== 'string' || !SIDE.test(r.side)) throw bad(`repo "${r.name}" needs a "side" (letters, digits, - and _)`);
  }
  for (const key of ['name', 'side']) {
    if (new Set(ws.repos.map((r) => r[key])).size !== ws.repos.length) throw bad(`two repos have the same "${key}"`);
  }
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
  for (const [name, ws] of Object.entries(config.workspaces)) {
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

/** CLI 인자에서 `--workspace <이름>` 을 뗀다 -> { name: 이름 | null, rest: 남은 인자 }. */
export function takeWorkspaceArg(argv) {
  const at = argv.indexOf('--workspace');
  if (at < 0) return { name: null, rest: argv };
  const name = argv[at + 1];
  if (!name || name.startsWith('--')) throw new Error('--workspace needs a name');
  return { name, rest: [...argv.slice(0, at), ...argv.slice(at + 2)] };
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
import { readWorkspaces, repoPaths, selectWorkspace, settingsPath, takeWorkspaceArg } from './settings.mjs';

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

### `skills/control-session/pair-status.mjs`

설치 자리: ~/.claude/skills/control-session/pair-status.mjs

```js
#!/usr/bin/env node
// 작업공간 레포들의 워크트리 현황. git 은 읽기만 하고 fetch 하지 않는다. 레포가 있으면 출력은 ASCII 다.
// Pure functions (parse, pair, flags, format) are exported; git calls and file reads live in the outer layer only.
//
// 사용: pair-status.mjs [--workspace <이름>]. 이름이 없으면 지금 폴더로 고른다. 설정 꼴은 settings.mjs 머리 주석에 있다.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { isDirectRun } from './paths.mjs';
import { loadWorkspace, noRepoLine, repoPaths, takeWorkspaceArg } from './settings.mjs';

// Fixed flag order in output. Row-level codes first, then side-level codes.
export const FLAG_ORDER = ['MISMATCH', 'UNPAIRED', 'MISSING', 'DETACHED', 'DIRTY', 'UNPUSHED', 'BEHIND', 'BLOCKED', 'DECIDE'];

// Folder suffix prefixes of single-repo tracks (planning track, test session): one repo only, so no UNPAIRED.
export const SINGLE_REPO_PREFIXES = ['plan-', 'test-'];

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

/** Markdown table row -> trimmed cells. `\|` inside a cell is text, not a column break. */
function tableCells(line) {
  return line.trim().replace(/\\\|/g, '\u0000').replace(/^\|/, '').replace(/\|$/, '')
    .split('|').map((c) => c.replace(/\u0000/g, '|').trim());
}

/**
 * First table under `## 태스크` -> { done, doing, blocked, waiting, decide, total }.
 * `decide` counts rows where isPendingDecision(`태스크` cell, status) holds; 0 when the `태스크` column is absent.
 * Returns null (unparsed) when the section, the table, or its `상태` column is absent,
 * when a row has a different cell count, or when a status is not a known word.
 * A trailing parenthesis on the status is ignored: `막힘(승인 필요)` counts as blocked.
 */
export function parseProgressTable(text) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim() === '## 태스크');
  if (start < 0) return null;
  const counts = { done: 0, doing: 0, blocked: 0, waiting: 0, decide: 0, total: 0 };
  let header = null;
  let col = -1;
  let taskCol = -1;
  for (const raw of lines.slice(start + 1)) {
    const line = raw.trim();
    if (/^#{1,2}\s/.test(line)) break;
    if (!line.startsWith('|')) {
      if (header) break;
      continue;
    }
    const cells = tableCells(line);
    if (!header) {
      header = cells;
      col = header.indexOf('상태');
      taskCol = header.indexOf('태스크');
      if (col < 0) return null;
      continue;
    }
    if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
    if (cells.length !== header.length) return null;
    const key = PROGRESS_STATUS[cells[col].replace(/\s*\(.*\)$/, '')];
    if (!key) return null;
    counts[key] += 1;
    counts.total += 1;
    if (taskCol >= 0 && isPendingDecision(cells[taskCol], key)) counts.decide += 1;
  }
  return header ? counts : null;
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

export const isMissing = (side) => side.prunable || side.exists === false;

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
  if (side.modified + side.untracked > 0) flags.push('DIRTY');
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
 * UNPAIRED 는 레포가 둘 이상인데 한 쪽에만 있을 때다. `plan-` · `test-` 행에는 붙이지 않는다.
 */
export function rowFlags(row) {
  const names = Object.keys(row.sides);
  const present = names.filter((n) => row.sides[n]);
  const found = new Map();
  if (sameBranch(row) === 'N') found.set('MISMATCH', 'MISMATCH');
  if (names.length > 1 && present.length === 1 && !isSingleRepoTrack(row.suffix)) found.set('UNPAIRED', `UNPAIRED:${present[0]}`);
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
  return side.upstream ? 'gone' : 'no-up';
}

/** One side as `branch m/u ab date`. */
export function formatSide(side) {
  if (!side) return '-';
  const name = side.branch || `(detached ${String(side.head || '').slice(0, 7)})`;
  if (isMissing(side)) return `${name} MISSING`;
  return `${name} ${side.modified}/${side.untracked} ${upstreamText(side)} ${side.date || '?'}`;
}

/** counts = { <쪽>: 워크트리 수 }. */
export function formatReport(rows, counts) {
  const flagged = rows.filter((r) => rowFlags(r)[0] !== 'OK').length;
  const lines = [
    'pair status | ahead/behind = vs LOCAL upstream ref (no fetch) | side = branch mod/untracked +ahead/-behind last-commit',
    `rows ${rows.length}: ok ${rows.length - flagged}, flagged ${flagged} | worktrees ${Object.entries(counts).map(([side, n]) => `${side} ${n}`).join(', ')}`,
  ];
  for (const r of rows) {
    lines.push(`${r.suffix === '' ? '(root)' : r.suffix} same=${sameBranch(r)} ${rowFlags(r).join(',')}`);
    for (const [sideName, side] of Object.entries(r.sides)) {
      lines.push(`  ${sideName}: ${formatSide(side)}`);
      for (const p of (side && side.progress) || []) lines.push(`    ${formatProgress(p)}`);
    }
  }
  return lines.join('\n');
}

// ---- thin git layer ----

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

/** `<worktree>/docs/plans/*.progress.md` from the file system (not git), sorted by name. */
async function readProgress(wtPath) {
  const dir = path.join(wtPath, 'docs', 'plans');
  let names;
  try {
    names = await readdir(dir);
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  const files = names.filter((n) => n.endsWith('.progress.md')).sort();
  return Promise.all(files.map(async (file) => ({
    file,
    counts: parseProgressTable(await readFile(path.join(dir, file), 'utf8')),
  })));
}

async function enrich(wt) {
  const exists = existsSync(wt.path);
  const side = { ...wt, exists, modified: 0, untracked: 0, upstream: null, ahead: null, behind: null, date: null, progress: [] };
  if (isMissing(side)) return side;
  const [status, date, progress] = await Promise.all([
    git(wt.path, ['status', '--porcelain=v2', '--branch']),
    git(wt.path, ['log', '-1', '--format=%cs']),
    readProgress(wt.path),
  ]);
  return { ...side, ...parseStatusV2(status), date: date.trim(), progress };
}

/** 작업공간 모든 레포의 워크트리를 읽어 묶는다 -> { rows, counts: { <쪽>: 워크트리 수 } }. */
export async function collectRows(workspace) {
  const entries = await Promise.all(Object.entries(repoPaths(workspace)).map(async ([side, repo]) => {
    const list = parseWorktreePorcelain(await git(repo, ['worktree', 'list', '--porcelain']));
    return [side, await Promise.all(list.map(enrich))];
  }));
  return {
    rows: pairWorktrees(Object.fromEntries(entries)),
    counts: Object.fromEntries(entries.map(([side, list]) => [side, list.length])),
  };
}

async function main() {
  const { name, rest } = takeWorkspaceArg(process.argv.slice(2));
  if (rest.length > 0) throw new Error(`usage: pair-status.mjs [--workspace <name>] (got: ${rest.join(' ')})`);
  const workspace = loadWorkspace(name);
  if (workspace.repos.length === 0) {
    console.log(noRepoLine(workspace));
    return;
  }
  const { rows, counts } = await collectRows(workspace);
  console.log(formatReport(rows, counts));
}

if (isDirectRun(import.meta.url)) {
  main().then(() => process.exit(0), (err) => {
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
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseWorktreePorcelain, suffixOf, pairWorktrees, parseStatusV2,
  sideFlags, sameBranch, rowFlags, formatSide,
  parseProgressTable, formatProgress, isSingleRepoTrack, isPendingDecision,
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

/** sides = { <쪽>: <레포 폴더 이름> }. root 아래에 레포를 만들고 작업공간 shop 의 설정 파일을 쓴다 -> 실행 env. */
function makeWorkspace(root, sides) {
  for (const name of Object.values(sides)) {
    const repo = path.join(root, name);
    mkdirSync(repo);
    gitIn(repo, 'init', '-q', '-b', 'develop');
    gitIn(repo, 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'init');
  }
  const file = path.join(root, 'config.json');
  const repos = Object.entries(sides).map(([side, name]) => ({ name, side }));
  writeFileSync(file, JSON.stringify({ workspaces: { shop: { root, repos } } }));
  return { ...process.env, SESSION_KIT_CONFIG: file };
}

const runCli = (env, cwd, args = [], script = SCRIPT) => spawnSync(process.execPath, [script, ...args], { cwd, env, encoding: 'utf8', windowsHide: true });

/** 출력의 머리 1줄을 떼고 날짜를 지운다. 나머지는 그대로 비교한다. */
const body = (out) => out.trimEnd().split(/\r?\n/).slice(1).map((l) => l.replace(/ \d{4}-\d{2}-\d{2}$/, ' DATE'));

function inTempDir(fn) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'pair-status-'));
  try {
    fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('실행: 레포 0개 -> 「레포 없음」 한 줄, 종료코드 0', () => inTempDir((root) => {
  const r = runCli(makeWorkspace(root, {}), root);
  assert.equal(r.stdout, '레포 없음 (작업공간 shop)\n');
  assert.equal(r.status, 0);
}));

test('실행: 레포 1개 -> 쪽이 하나인 행, 짝 플래그 없음', () => inTempDir((root) => {
  const env = makeWorkspace(root, { app: 'shop-app' });
  gitIn(path.join(root, 'shop-app'), 'worktree', 'add', '-q', '-b', 'feat/cart', path.join(root, 'shop-app-cart'));
  const r = runCli(env, path.join(root, 'shop-app-cart'));
  assert.deepEqual(body(r.stdout), [
    'rows 2: ok 0, flagged 2 | worktrees app 2',
    '(root) same=- UNPUSHED', // 원격이 없는 레포라 upstream 이 없다
    '  app: develop 0/0 no-up DATE',
    'cart same=- UNPUSHED',
    '  app: feat/cart 0/0 no-up DATE',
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
    '(root) same=Y UNPUSHED',
    '  web: develop 0/0 no-up DATE',
    '  api: develop 0/0 no-up DATE',
    '  app: develop 0/0 no-up DATE',
    'cart same=Y UNPUSHED:web+app',
    '  web: feat/cart 0/0 no-up DATE',
    '  api: -',
    '  app: feat/cart 0/0 no-up DATE',
    'tax same=- UNPAIRED:api,UNPUSHED:api',
    '  web: -',
    '  api: fix/tax 0/0 no-up DATE',
    '  app: -',
  ]);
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
  assert.equal(named.stdout, '레포 없음 (작업공간 shop)\n');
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
    assert.equal(r.stdout, '레포 없음 (작업공간 shop)\n');
    assert.equal(r.status, 0);
  } finally {
    unlinkSync(link); // 링크만 지운다. 원본 폴더는 그대로다
  }
}));

// readProgress is not exported, so this runs the script itself against a throwaway local repo pair.
test('report: test session progress file <topic>.test.progress.md is listed as a progress line', () => {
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
    assert.match(lines[at - 1], /^ {2}api: \(detached [0-9a-f]{7}\) 0\/1 - \d{4}-\d{2}-\d{2}$/);
    assert.equal(lines[at - 3], 'test-login same=- DETACHED:api,DIRTY:api');
    assert.equal(lines[at - 2], '  web: -');
  } finally {
    rmSync(root, { recursive: true, force: true });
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
// Read-only: local git through pair-status (no fetch), `herdr tab list` / `herdr agent list`,
// and one optional MR source: GitLab GET through `glab api`, or GitHub GET through the built-in fetch.
// Exception: `--open` creates or focuses a herdr tab and starts the watch in it.
// Pure functions are exported; git, herdr, glab, network and file-system calls live in the outer layer only.
//
// 작업공간은 pair-status.mjs 와 같은 방법으로 고른다(settings.mjs). 여기서만 읽는 작업공간의 선택 키:
//   "baseBranch": "develop"                                          the branch MRs go to
//   "gitlab": { "host": "<gitlab host>", "projects": { "<side>": <id>, ... } }
//   "github": { "repos": { "<side>": "<owner>/<repo>", ... } }
// 쪽마다 값이 하나씩 있어야 한다. Set at most one of gitlab / github; neither -> MR cells stay ?.
// GitHub token: env GITHUB_TOKEN (optional). Without it the calls are unauthenticated (public repos only).
import { execFile } from 'node:child_process';
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { collectRows, git, isMissing, upstreamText } from './pair-status.mjs';
import { isDirectRun } from './paths.mjs';
import { loadWorkspace, noRepoLine, repoPaths, takeWorkspaceArg } from './settings.mjs';

const DEFAULT_BASE_BRANCH = 'develop';
const MR_INTERVAL_MS = 60 * 1000;
// GitHub allows 60 unauthenticated requests per hour per IP. Two repos every 5 minutes use 24 of them.
// 레포가 더 많으면 그만큼 간격을 늘려 시간당 24회를 지킨다(mrIntervalMs).
const GITHUB_ANON_INTERVAL_MS = 5 * 60 * 1000;
const GITHUB_API = 'https://api.github.com';
const DEFAULT_WATCH_SEC = 15;
const RUN_TIMEOUT_MS = 20 * 1000;
const OPEN_WAIT_MS = 15 * 1000;

export const STATUS = { doing: '진행', pushed: '푸시됨', mrOpen: 'MR 열림', done: '끝' };
export const HEADER = ['탭 이름', '트랙', '레포', '브랜치', '시작', '커밋/푸시', 'MR', '상태'];

// ---- settings ----

const OWNER_REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

/**
 * 작업공간 -> { baseBranch, gitlab, github }. gitlab and github are null when the key is absent.
 * A malformed `gitlab` or `github` key is an error, so a typo does not hide every MR. Both keys set is an error.
 */
export function boardSettings(workspace) {
  const { baseBranch, gitlab: g, github: h } = workspace;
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
  return { baseBranch: typeof baseBranch === 'string' && baseBranch ? baseBranch : DEFAULT_BASE_BRANCH, gitlab, github };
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
const pad2 = (n) => String(n).padStart(2, '0');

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

// ---- push, MR, status ----

/**
 * Pushed when refs/remotes/origin/<branch> exists (`origin.sha`) and the local branch is not ahead of it.
 * The upstream of `git status` is not used: before the first push it is origin/develop.
 */
export function isPushed(origin) {
  return Boolean(origin && origin.sha) && origin.ahead === 0;
}

/**
 * MR list (GitLab, or GitHub through fromGithubPulls) -> the latest MR (updated_at, then iid) from `branch` to `base`.
 * null when there is none or no branch; undefined when the list is unknown (null: the MR source failed or is not set).
 */
export function pickMr(mrs, branch, base = DEFAULT_BASE_BRANCH) {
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

/**
 * Status of one side, first match wins: merged MR whose sha is the local branch tip -> 끝,
 * opened MR -> MR 열림, pushed to origin/<branch> -> 푸시됨, else 진행.
 */
export function judgeStatus(side, origin, mr) {
  if (mr && mr.state === 'merged' && mr.sha === side.head) return STATUS.done;
  if (mr && mr.state === 'opened') return STATUS.mrOpen;
  if (isPushed(origin)) return STATUS.pushed;
  return STATUS.doing;
}

// ---- table ----

const WIDE = /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/;

/** Terminal columns of a string: East Asian wide characters take 2. */
export function displayWidth(s) {
  let w = 0;
  for (const ch of String(s)) w += WIDE.test(ch) ? 2 : 1;
  return w;
}

/**
 * pair-status 행 + facts -> 표의 줄(칸은 HEADER 순서). 쪽은 설정 순서이고 없는 쪽은 건너뛴다.
 * facts = { tabs: Map|null, mrs: { <쪽>: MR 목록 | null }, sides: Map(path -> { origin, start }), baseBranch }.
 */
export function boardLines(rows, facts) {
  const lines = [];
  for (const row of rows) {
    for (const [repo, side] of Object.entries(row.sides)) {
      if (!side) continue;
      const f = facts.sides.get(side.path) || {};
      const missing = isMissing(side);
      const mr = missing ? null : pickMr(facts.mrs[repo], side.branch, facts.baseBranch);
      lines.push([
        tabCell(facts.tabs, side.path),
        row.suffix === '' ? '(root)' : row.suffix,
        repo,
        side.branch || `(detached ${String(side.head || '').slice(0, 7)})`,
        f.start || '-',
        missing ? 'MISSING' : upstreamText(side),
        mrCell(mr),
        missing ? '-' : judgeStatus(side, f.origin, mr),
      ]);
    }
  }
  return lines;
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

/** { sha, ahead } of refs/remotes/origin/<branch> against refs/heads/<branch>; sha null when that ref is absent. */
async function readOrigin(side) {
  if (!side.branch || isMissing(side)) return { sha: null, ahead: null };
  const ref = `refs/remotes/origin/${side.branch}`;
  const out = await git(side.path, ['for-each-ref', '--format=%(refname) %(objectname)', ref]);
  const hit = out.split(/\r?\n/).map((l) => l.split(' ')).find(([name]) => name === ref);
  if (!hit) return { sha: null, ahead: null };
  if (hit[1] === side.head) return { sha: hit[1], ahead: 0 };
  const n = await git(side.path, ['rev-list', '--count', `${ref}..refs/heads/${side.branch}`]);
  return { sha: hit[1], ahead: Number(n.trim()) };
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

async function frame(state, now, workspace, settings) {
  const token = process.env.GITHUB_TOKEN;
  if ((settings.gitlab || settings.github) && now - state.mrAt >= mrIntervalMs(settings, token)) {
    state.mrAt = now;
    state.mrs = await readMrLists(settings, token);
    state.mrFailed = Object.keys(state.mrs).filter((r) => state.mrs[r] === null);
  }
  const [{ rows }, tabs] = await Promise.all([collectRows(workspace), readTabs()]);
  const sides = new Map();
  await Promise.all(rows.flatMap((row) => Object.values(row.sides).filter(Boolean).map(async (side) => {
    const [origin, start] = await Promise.all([readOrigin(side), readStart(side, row.suffix === '')]);
    sides.set(side.path, { origin, start });
  })));
  return renderTable(HEADER, boardLines(rows, { tabs, mrs: state.mrs, sides, baseBranch: settings.baseBranch }));
}

/** Head line + table of one frame. A failed frame still gets the head line, with the error under it. */
async function screen(state, watchSec, now, workspace, settings) {
  let body;
  try {
    body = await frame(state, now, workspace, settings);
  } catch (err) {
    body = `ERROR: ${err.message}`;
  }
  const mrAt = Number.isFinite(state.mrAt) ? new Date(state.mrAt) : null;
  const source = settings.github ? 'github' : settings.gitlab ? 'gitlab' : null;
  return `${headLine({ refreshed: new Date(now), watchSec, source, mrAt, mrFailed: state.mrFailed })}\n${body}`;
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
  const [firstRepo] = Object.values(repos);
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
    console.log(noRepoLine(workspace));
    return;
  }
  if (open) {
    try {
      console.log(await openBoard(workspace));
    } catch (err) {
      // execFile messages carry the command's stderr on further lines; --open reports one line.
      throw new Error(err.message.trim().replace(/\s*[\r\n]+\s*/g, ' '));
    }
    return;
  }
  const settings = boardSettings(workspace);
  const state = { mrAt: -Infinity, mrFailed: [], mrs: {} };
  if (watchSec === null) {
    console.log(await screen(state, null, Date.now(), workspace, settings));
    return;
  }
  for (;;) {
    const started = Date.now();
    const text = await screen(state, watchSec, started, workspace, settings);
    process.stdout.write(`\x1b[2J\x1b[3J\x1b[H${text}\n`);
    // Fixed rate: the next frame starts watchSec after this one started, not after it ended.
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, watchSec * 1000 - (Date.now() - started))));
  }
}

if (isDirectRun(import.meta.url)) {
  main().then(() => process.exit(0), (err) => {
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
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  normPath, tabLabelsByPath, tabCell, formatTime, parseReflogOldest, startCell,
  isPushed, pickMr, mrCell, judgeStatus, displayWidth, boardLines, renderTable, parseArgs,
  formatClock, headLine, BOARD_TAB, descendants, planOpen, pickWorkspace, boardCommand, boardSettings, mrQuery,
  prQuery, githubHeaders, mrIntervalMs, fromGithubPulls,
} from './track-board.mjs';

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

test('GitHub PR through pickMr, mrCell and judgeStatus: #number, 끝 only when the head sha is the local tip', () => {
  const head = 'a'.repeat(40);
  const mrs = fromGithubPulls([pr(7, { state: 'closed', merged_at: '2026-12-02T00:00:00Z' })]);
  const mr = pickMr(mrs, 'feat/x');
  assert.equal(mrCell(mr), '#7 merged');
  const s = { branch: 'feat/x', head };
  assert.equal(judgeStatus(s, { sha: head, ahead: 0 }, mr), '끝');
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

test('status: merged MR whose sha is the local tip -> 끝', () => {
  assert.equal(judgeStatus(side(), { sha: HEAD, ahead: 0 }, mrOf(52, 'merged', HEAD)), '끝');
});

test('status: merged MR but local tip moved on -> not 끝', () => {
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

## 먼저 읽을 파일

아래 일을 하기 전에 그 파일을 끝까지 읽는다.

| 할 일 | 먼저 읽을 파일 |
| - | - |
| 폴더 접미사가 `plan-` 으로 시작하는 창의 모든 일 | `~/.claude/skills/work-session/PLAN_TRACK.md`([PLAN_TRACK.md](PLAN_TRACK.md)) |
| 폴더 접미사가 `test-` 로 시작하는 창의 모든 일 | `~/.claude/skills/work-session/TEST_SESSION.md`([TEST_SESSION.md](TEST_SESSION.md)) |
| `<기본 브랜치>` 로 가는 MR · PR · 병합 | `~/.claude/skills/work-session/MERGE.md`([MERGE.md](MERGE.md)) |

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

- `root` · `repos` · `baseBranch` 는 스크립트도 읽는다. 꼴은 [control-session](../control-session/SKILL.md) 「이름과 설정」 절이다.
- `homeRepo` · `deployBranches` · `riskCommand` 는 스크립트가 읽지 않는다. 세션(Claude)이 설정 파일을 열어 읽는다.
- 이 문서와 딸린 파일은 레포가 web · api 둘인 작업공간을 예로 쓴다.
  - 레포가 하나이면, 짝 레포에 하는 단계를 건너뛴다.
  - 레포가 셋 이상이면, 짝 레포에 하는 단계를 레포마다 되풀이한다.

## 기획 트랙

폴더 접미사가 `plan-` 으로 시작하면, 기획 트랙이다.

- 「시작 절차」 1 단계 전에 [PLAN_TRACK.md](PLAN_TRACK.md) 를 끝까지 읽는다.
- 읽기 전에는 기획 문서와 진행 파일을 만들지 않는다.
- 코드를 고치지 않는다. 쓰기 범위는 기획 문서와 진행 파일이다.
  - 예외는 PLAN_TRACK.md 「종료」 2 단계뿐이다.
- 사용자 결정이 필요하면, 진행 파일 「태스크」 표에 `막힘` 행을 더한다.
  - `태스크` 칸은 `D<번호>` 로 시작한다. 그래야 현황판이 결정 대기로 센다.
- 대기 중인 D 가 1건이라도 있으면, 요구사항을 정본으로 옮기지 않는다.
- 문서 레포가 정본 레포가 아니면, 정본을 고치지 않는다. 종료 요약에 옮길 R 번호와 옮길 트랙을 적는다.
- 커밋하지 않는다. 커밋 · 푸시는 사용자가 한다.

## 시험 세션

폴더 접미사가 `test-` 로 시작하면, 시험 세션이다.

- 「시작 절차」 1 단계 전에 [TEST_SESSION.md](TEST_SESSION.md) 를 끝까지 읽는다.
- 읽기 전에는 서버 · DB · 브라우저를 쓰지 않는다.
- 코드를 고치지 않는다. 결함을 찾으면, 진행 파일 「결정 기록」에 적는다.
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
   - 종료코드가 1 이면, `ERROR:` 줄을 사용자에게 보이고 멈춘다.
   - 왜: 한 레포의 메인 세션이 두 레포 상태용 git 명령을 세션당 약 22회 반복했다.
2. 출력에서 자기 폴더의 접미사 행을 찾는다.
   - 접미사는 폴더 이름 `<레포>-<접미사>` 의 끝부분이다.
   - 출력 읽는 법은 [control-session](../control-session/SKILL.md) 「출력 읽는 법」 절을 따른다.
3. 그 행의 플래그를 확인한다.
   - `MISMATCH` 가 있으면, 멈추고 사용자에게 묻는다.
   - `MISSING` 이 있으면, 멈추고 사용자에게 묻는다.
   - 트랙이 레포 둘 이상을 고치고 `UNPAIRED` 가 있으면, 멈추고 사용자에게 묻는다.
   - 다른 플래그가 있으면, 사용자에게 알리고 계속한다.
   - 왜(추론): 짝이 어긋난 채로 고치면, 한쪽 레포의 다른 브랜치를 근거로 판단하게 된다.
4. 자기 진행 파일을 읽는다.
   - 자리: 그 트랙의 `<홈 레포>` 워크트리 `docs/plans/<slug>.progress.md` 다.
   - 그 트랙에 `<홈 레포>` 워크트리가 없으면, `repos` 순서로 그 트랙의 첫 워크트리를 쓴다. 경로는 같다.
   - 이 트랙의 진행 파일이 짝의 다른 워크트리에 이미 있으면, 그 파일을 쓴다. 새로 만들지 않는다.
   - 기획 트랙이면, 자기 워크트리의 같은 경로를 쓴다.
   - 진행 파일이 여럿이면, 사용자에게 어느 트랙인지 묻는다.
   - 진행 파일이 없으면, 템플릿 `~/.claude/skills/work-session/PROGRESS_TEMPLATE.md` 로 만든다.
5. 진행 파일의 「완료 기준」 절을 확인한다.
   - 완료 조건이 비어 있으면, 멈추고 사용자에게 묻는다.
   - 비어 있음 = `- [ ]` 항목이 없거나, 항목이 템플릿 자리표시(`<...>`)뿐이다.
   - 완료 조건은 이 절에만 둔다. 다른 절이나 다른 파일에 옮겨 적지 않는다.
   - 왜(추론): 완료 조건이 두 곳에 있으면 한쪽만 고쳐져 서로 갈린다.
6. 트랙 범위 안의 파일만 고친다.
   - 범위는 진행 파일의 「메타」 목표 · 「태스크」 · 「제약·금지」 절이다.
   - 범위 밖 결함을 보면, 진행 파일 「결정 기록」에 적는다.
   - 왜(추론): 한 워크트리에 두 트랙의 변경이 섞이면, 통합 세션이 트랙별 상태를 가를 수 없다.

완료 기준: 자기 행의 플래그를 확인했고, 진행 파일의 완료 기준이 채워져 있다.

## 작업 중 규칙

- 태스크 상태가 바뀌면, 「태스크」 표의 `상태` 칸을 고친다.
  - 상태 단어는 `대기` · `진행` · `완료` · `막힘` 넷만 쓴다. 끝 괄호는 붙여도 된다(`막힘(승인 필요)`).
  - 왜: 현황판 스크립트가 이 칸을 센다. 네 단어 밖이면 그 파일은 `unparsed` 가 된다(`pair-status.mjs` 의 `parseProgressTable`).
- 기록 거리는 자기 진행 파일에 쓴다.
  - 결정은 정한 즉시 「결정 기록」 절에 적는다.
  - 왜: 창을 언제 닫아도, 다음 창이 파일로 이어받는다.
- 공유 메모리는 자기 토픽 파일과 `MEMORY.md` 의 자기 줄만 고친다.
  - `MEMORY.md` 는 Edit 로만 고친다. Write 로 파일 전체를 다시 쓰지 않는다.
  - 자기 워크트리 경로로 만든 메모리 폴더에 쓰지 않는다. 다른 창이 싣지 않는다.
  - 자리와 자세한 규칙은 [control-session](../control-session/SKILL.md) 「공유 메모리 쓰기」 절이다.
- 커밋 · 푸시는 사용자가 지시할 때만 한다.
- 다른 트랙 현황이 필요하면, `/pair-status` 로 본다.
  - 띄워 두는 현황 표는 [TRACK_BOARD.md](../control-session/TRACK_BOARD.md) 를 본다.
  - 작업 세션은 다른 트랙을 열거나 정리하지 않는다. 그 일은 통합 세션(관제 창)이 한다.
- 실행 자원은 아래 표를 따른다. 「동시 실행」은 작업 세션 전체에서 센다.

  | 대상 | 동시 실행 | 조건 |
  | - | - | - |
  | 단위 테스트(DB 를 안 쓰는 것) | 제한 없음 | - |
  | API 서버 · FE 개발 서버 | 여러 개 가능 | 포트가 달라야 한다. 쓰는 포트를 진행 파일에 적는다 |
  | DB 에 쓰는 테스트(e2e · 통합) | 여러 개 가능 | 테스트 데이터(조직 · 계정 · 날짜)가 겹치지 않을 때만. 겹치거나 모르면 1개 |
  | 별도 docker DB | 제한 없음 | - |
  | 공통 | - | 실행 전에 대상 환경(실 DB · docker)을 사용자에게 승인받는다 |

  - 쓰는 포트 · DB · 테스트 데이터는 진행 파일 「메타」 표의 `실행 환경` 칸에 한 줄로 적는다.
  - 대상 환경은 설정(DataSource · 프록시 대상)으로 확인한다. 프로파일 이름으로 추정하지 않는다.
    - 왜: 이름이 `local` 인 프로파일이 공유 dev DB 를 향한 실례가 있었다.
  - 왜: 포트를 나눈 실례가 있었다.
    - FE 개발 서버 설정 사본이 원본 설정 파일을 import 했다.
    - 그 사본은 API 프록시 타깃 포트만 덮어썼다.
    - 그 사본으로 API 서버 두 개를 다른 포트로 동시에 띄웠다.
  - e2e 가 고정 테스트 데이터를 쓰는지 확인하지 않았으면, 「모르면 1개」를 따른다.
  - Gradle 데몬을 쓰면, 데몬은 PID 를 지정해서 정리한다. `gradlew --stop` 은 쓰지 않는다.
    - 왜: `gradlew --stop` 은 계정의 데몬을 모두 끈다. 다른 워크트리의 서버까지 내려간다.
- 보고 언어를 정했으면, 보고 · 진행 파일 · 커밋 메시지를 그 언어로 쓴다. 기획 트랙과 시험 세션도 같다.
  - 서브에이전트가 다른 언어로 보고해도, 정한 언어로 옮겨 보고한다.
  - 서브에이전트에 맡기는 프롬프트에 보고 언어를 적는다.
  - 왜: 작업 세션이 정한 언어 밖으로 보고한 실례가 있다. 서브에이전트 보고 뒤와 컨텍스트 130k 를 넘은 후반이었다.

## 종료 절차

1. 「완료 기준」 절에 완료 조건마다 충족 여부를 적는다.
   - 충족이면, `- [x]` 로 바꾸고 근거 명령과 결과 줄을 붙인다.
   - 미충족이면, `- [ ]` 로 두고 이유를 붙인다.
2. 「태스크」 표의 `상태` 칸과 `결과` 칸을 고친다.
3. 「결정 기록」 절에 이번 세션에서 정한 것을 적는다.
4. 「종료 요약」 절에 결과를 적는다.
   - 템플릿 항목(완료 · 막힘 · 미착수 · 변경 파일 · 남은 레드 · 사용자 결정 필요)을 채운다.
   - `다음 확인 사항` 항목을 더한다.
   - `문서 갱신 필요` 항목을 더한다. 필요 없으면 `없음` 을 쓴다.
5. 아래 「닫기 전 기록」을 한다.
6. 작업 브랜치를 푸시했으면, 아래 「기본 브랜치 병합」 절을 따른다.
7. 사용자에게 진행 파일 경로를 알린다. 이 창은 그 뒤 언제든 닫아도 된다.

완료 기준: 완료 조건마다 충족 여부가 있다. 「종료 요약」에 다음 확인 사항과 문서 갱신 필요 여부가 있다.
「닫기 전 기록」의 완료 기준도 채웠다.

이어받기 명령(예: `/handoff`)이 있으면, 작업 세션은 그 명령 대신 이 종료 절차를 쓴다.
왜: 이어받기 명령은 공유 메모리 전체를 정리한다. 작업 세션은 자기 줄만 고친다. 분기 조각은 키트 `snippets/handoff-worktree-branch.md` 다.

### 닫기 전 기록

창을 닫기 전에 아래를 기록 자리에 적는다. 다음 창은 대화 없이 파일만으로 이어받는다.

| 적을 것 | 기록 자리 |
| - | - |
| 결정 | 진행 파일 「결정 기록」 |
| 대기 질문 | 진행 파일 「종료 요약」의 `사용자 결정 필요` |
| 미완료 백그라운드 위임 | 진행 파일 「종료 요약」의 `다음 확인 사항` |
| 교정 사건(선택) | `~/.claude/corrections-log.md` 끝 |

- 위임마다 맡긴 일 · 결과 자리(파일 경로) · 상태를 한 줄로 적는다.
- 파일을 고치는 위임이 도는 중이면, 창을 닫지 않는다. 끝난 뒤 다시 기록한다.
- 공유 메모리에 남길 사실이 있으면, 이 창이 직접 적는다. 통합 세션에 맡기지 않는다.
- 교정 사건은 사용자가 이번 창에서 「확인 없이 넘김」을 바로잡은 일이다.
  - `~/.claude/corrections-log.md` 가 없으면, 건너뛴다. 알리지 않는다. 이 파일은 개인 자산이다.
  - 파일이 있으면, 파일 머리의 표를 따라 사건마다 한 줄을 덧붙인다. Edit 로만 덧붙인다.
  - 사용자가 바로잡은 말만 재료로 쓴다. 추정으로 채우지 않는다.
  - 같은 사건의 줄이 이미 있으면, 덧붙이지 않는다.
- 적을 것이 하나도 없으면, 사용자에게 「기록할 것 없음」이라고 알린다.
- 자세한 절차는 [control-session](../control-session/SKILL.md) 「닫기 전 기록」 절이다.

완료 기준: 결정 · 대기 질문 · 위임이 진행 파일에 있다. 또는 「기록할 것 없음」을 알렸다.

## 기본 브랜치 병합

푸시까지 끝난 작업 브랜치를 `<기본 브랜치>` 에 MR(GitHub 는 PR)로 병합하는 규칙이다.
병합을 시작하기 전에 [MERGE.md](MERGE.md) 를 끝까지 읽는다. 절차와 명령은 그 파일에 있다.

### 범위

- 대상은 작업 브랜치에서 `<기본 브랜치>` 로 가는 MR · 병합뿐이다.
- `<배포 브랜치>` 대상 MR · 병합은 사용자가 지시할 때만 한다.
  - `deployBranches` 설정이 없어도 같다. `<기본 브랜치>` 밖의 대상은 모두 지시를 기다린다.
- 커밋 · 푸시 규칙은 바뀌지 않는다. 사용자가 지시할 때만 한다.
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
- 둘 다 채우지 못하면, 결과 줄을 보이고 사용자에게 묻는다.
- 명령이 실패하거나 출력이 0줄이면, 멈추고 사용자에게 보고한다.
- 확인한 sha 로만 병합한다. 확인한 뒤에 들어온 커밋은 병합하지 않는다.
- 병합 커밋이 `origin/<기본 브랜치>` 에 있는지 확인한다. 그 전에는 「병합했다」고 보고하지 않는다.

## 파일

| 파일 | 내용 |
| - | - |
| `PLAN_TRACK.md` | 기획 트랙의 문서 자리 · 시작 · 결정 대기 · 종료 |
| `TEST_SESSION.md` | 시험 세션의 시작 · 진행 · 정리 |
| `MERGE.md` | 기본 브랜치 병합의 등급 명령 · GitLab 절차 · GitHub 절차 |
| `PROGRESS_TEMPLATE.md` | 진행 파일 틀. 현황판이 「태스크」 표를 센다 |
| `PLAN_TEMPLATE.md` | 기획 문서 틀. R · D · 실행계획 표를 둔다 |
````

### `skills/work-session/PLAN_TRACK.md`

설치 자리: ~/.claude/skills/work-session/PLAN_TRACK.md

```markdown
# 기획 트랙 — work-session 딸린 파일

[SKILL.md](SKILL.md) 의 「기획 트랙」이 이 파일을 부른다. 「시작 절차」 · 「종료 절차」 · 「기본 브랜치 병합」은 SKILL.md 에 있다.
SKILL.md 「기획 트랙」 절의 금지 줄도 함께 지킨다.

기획 트랙은 코드를 고치지 않는다. 기획 문서 하나와 진행 파일 하나만 쓴다.
기획 트랙의 결과는 개발 트랙이 쓸 요구사항(R)과 결정(D)이다.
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

1. [SKILL.md](SKILL.md) 「시작 절차」 1~3 단계를 한다. 4~6 단계 대신 아래 2~6 단계를 한다.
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
6. 진행 파일 「완료 기준」 절에 아래 세 항목 중 없는 것만 쓴다.
   - `- [ ] 기획 문서 결정 표의 모든 D 가 확정이다`
   - `- [ ] 모든 R 에 검증 방법이 있다`
   - `- [ ] 모든 R 이 실행계획의 개발 트랙 하나 이상에 있다`
   - 이미 있는 항목은 고치지 않는다. 체크(`- [x]`)와 뒤에 붙은 근거도 그대로 둔다.
   - 왜(추론): 다시 연 트랙에서 덮어쓰면, 앞선 창의 확인 기록이 사라진다.

완료 기준: 진행 파일 메타에 `기획 문서` 행이 있고, 그 경로에 기획 문서가 있다.

## 진행

- 요구사항을 끌어낼 때는 사용자에게 질문을 하나씩 한다. 인터뷰용 명령이 있으면, 사용자에게 안내한다.
  - 사용자 답은 R 행의 `출처` 칸에 날짜와 함께 적는다.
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

1. 사용자 결정이 필요하면, 기획 문서 결정 표에 `D<번호>` 행을 더한다. 상태는 `대기` 다.
2. 진행 파일 「태스크」 표에 행을 하나 더한다.
   - `ID` 칸은 다른 태스크처럼 `T<번호>` 를 쓴다.
   - `태스크` 칸은 `D<번호> <질문 요약>` 으로 시작한다. D 번호는 기획 문서와 같다.
   - `상태` 칸은 `막힘` 이다. 끝 괄호를 붙여도 된다(`막힘(사용자 답 대기)`).
   - 왜: 현황판이 이 행을 `decide` 로 세고 `DECIDE` 플래그를 붙인다(`pair-status.mjs` 의 `isPendingDecision`).
   - `ID` 칸만 `D` 로 쓰면, 현황판은 세지 않는다.
3. 사용자에게 질문과 선택지를 보이고, 답을 기다린다.
4. 답을 받으면, 아래 세 곳을 고친다.
   - 기획 문서 결정 표: 상태를 `확정` 으로, 결정일을 적는다.
   - 진행 파일 「태스크」 표: 그 행의 상태를 `완료` 로 고친다.
   - 진행 파일 「결정 기록」: 날짜 · D 번호 · 선택을 한 줄로 적는다.

## 종료

기획 문서는 진행 중 초안이다. 확정 R 은 `<정본 레포>` 의 `docs/prd.md` 로 옮긴다(예외는 2 단계).
근거: 이 구성은 `docs/prd.md` 를 제품 요구사항의 정본(SSOT)으로 둔다.
`docs/prd.md` 의 머리 규칙은 고치지 않는다.

1. 기획 문서 결정 표에서 `대기` 인 D 를 센다.
   - 1건 이상이면, 종료 요약 「사용자 결정 필요」에 그 D 번호를 적는다.
   - 1건 이상이면, 2~4 단계를 하지 않는다.
2. 확정 R 을 `docs/prd.md` 의 맞는 절로 옮긴다.
   - 예외: 개발 도구 · 작업 절차의 R 은 제품 요구사항이 아니다. 새 규범 문서로 옮긴다.
     - 규범 문서의 기본 자리는 `<정본 레포>` 의 `docs/rules/` 다.
     - `docs/prd.md` 와 관련 규칙 문서에는 그 문서의 링크 한 줄만 둔다.
   - 문서 레포가 `<정본 레포>` 가 아니면, `docs/prd.md` 와 규범 문서를 고치지 않는다.
     - 종료 요약 「문서 갱신 필요」에 옮길 R 번호를 모두 적는다. 3~4 단계는 하지 않는다.
     - 그 R 을 옮길 트랙을 사용자에게 묻는다. 정해지면, 같은 항목에 트랙 이름을 적는다.
     - 정해지지 않았으면, 종료 요약 「사용자 결정 필요」에 적는다. 통합 세션은 그 전에 트랙을 닫지 않는다.
     - 닫는 조건은 [TRACK_CLOSE.md](../control-session/TRACK_CLOSE.md) 「트랙 종료 — 인수 검증」 절이다.
     - 왜(추론): 이 기획 트랙은 `<정본 레포>` 워크트리를 만들지 않는다.
3. 기획 문서 머리에 R 을 옮긴 문서의 링크를 단다. 대상은 `docs/prd.md` 의 절이나 규범 문서다.
   - 링크 경로는 4 단계 뒤의 자리 기준으로 쓴다(`../prd.md` 또는 `../rules/<문서>.md`).
4. 기획 문서를 같은 레포 `docs/archive/` 로 옮긴다.
   - 머리에 시점 문서 배너를 단다. 꼴은 그 폴더의 기존 문서를 따른다.
   - 진행 파일 「메타」 표의 `기획 문서` 행을 새 경로로 고친다.
5. [SKILL.md](SKILL.md) 「종료 절차」 1~7 단계를 한다.
6. 사용자에게 기획 문서 경로와 진행 파일 경로를 함께 알린다.
7. 커밋 · 푸시는 사용자가 한다. 기획 트랙 세션은 커밋하지 않는다.
   - 사용자가 푸시한 뒤, 기본 브랜치 MR · 병합은 [SKILL.md](SKILL.md) 「기본 브랜치 병합」 절을 따른다.
   - 문서만 바꾼 브랜치도 같은 조건으로 판정한다. 등급은 설정 `riskCommand` 의 명령이 정한다.

완료 기준: 대기 D 건수를 보고했다. 사용자에게 두 경로를 알렸다.
대기 D 가 0건이면, 문서 레포에 맞는 줄도 채운다.

| 문서 레포 | 채울 것 |
| - | - |
| `<정본 레포>` 다 | 확정 R 이 `docs/prd.md` 나 규범 문서에 있다. 기획 문서가 `docs/archive/` 에 있다 |
| `<정본 레포>` 가 아니다 | 종료 요약 「문서 갱신 필요」에 옮길 R 번호가 모두 있다. 옮길 트랙이 같은 항목이나 「사용자 결정 필요」에 있다 |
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
   - 승인 일시와 범위(조직 · 날짜 · 건수 · 정리 방법)를 「메타」 `승인` 칸에 쓴다.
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
- 만든 시험 데이터를 「결정 기록」에 한 줄씩 쌓는다. 「정리」 1 단계가 이 목록을 쓴다.
- 결함을 찾으면, 고치지 않는다. 「결정 기록」에 재현 입력과 결과 줄을 쓴다.
  - 시험 범위 밖 결함도 「결정 기록」에 쓴다.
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

GitLab 기준이다. GitHub 를 쓰면, 4 ~ 7 단계를 아래 「GitHub 절차」로 바꾼다.

1. `git fetch origin` 을 한다.
2. 로컬 브랜치와 `origin/<브랜치>` 가 같은 커밋인지 확인한다.
   - 다르면, 멈추고 사용자에게 묻는다. 푸시가 끝나지 않았다.
   - 같으면, 그 sha 를 적어 둔다. 6 단계에서 쓴다.
3. 위 「등급 명령」으로 조건 A · B 를 판정한다.
   - 등급 명령이 없으면, 사용자에게 묻는다.
   - `fail` 판정이 하나라도 있으면, 그 줄을 보이고 사용자에게 묻는다.
   - 둘 다 못 채우면, 결과 줄을 보이고 사용자에게 묻는다.
4. MR 을 만든다.
   ```bash
   GITLAB_HOST=<gitlab host> glab api -X POST "projects/<프로젝트 id>/merge_requests" \
     -f source_branch=<브랜치> -f target_branch=<기본 브랜치> -f title="<제목>" -f remove_source_branch=true
   ```
   - 설정에 `gitlab` 키가 있으면, 호스트와 프로젝트 id 는 그 값을 쓴다.
5. 응답의 `iid` 와 `merge_status` 를 확인한다.
   - `merge_status` 가 `can_be_merged` 가 아니면, 멈추고 사용자에게 보고한다.
6. 2 단계의 sha 로 병합한다.
   ```bash
   GITLAB_HOST=<gitlab host> glab api -X PUT "projects/<프로젝트 id>/merge_requests/<iid>/merge?sha=<sha>"
   ```
   - 왜 `sha` 인가: 확인한 뒤 누가 푸시하면, 병합이 거절된다. 보지 않은 커밋이 들어가지 않는다.
   - 오래된 GitLab 판에서 `glab mr merge` 가 거짓 권한 오류를 낸 실례가 있다. 그래서 API 를 쓴다.
7. 응답의 `"state":"merged"` 와 `merge_commit_sha` 를 확인한다.
   - `merged` 가 아니면, 멈추고 응답 원문을 사용자에게 보고한다.
   - 충돌 · 파이프라인 실패 · sha 불일치가 이 응답에서 드러난다.
8. `git fetch origin` 뒤 기본 브랜치 포함을 확인한다.
   ```bash
   git merge-base --is-ancestor <merge_commit_sha> origin/<기본 브랜치>; echo $?
   ```
   - 종료코드가 0 이 아니면, 멈추고 사용자에게 보고한다.
9. 사용자에게 보고한다.
   - 보고 항목: MR 번호(`iid`) · 병합 커밋 · `is-ancestor` 종료코드 · 충족한 조건(A · B · 사용자 승인).

완료 기준: 병합했으면, 보고에 위 네 항목이 있다. 멈췄으면, 보고에 멈춘 단계와 응답 원문이 있다.

## GitHub 절차

원칙은 GitLab 과 같다. 확인한 head sha 로만 병합한다. 위 「절차」의 4 ~ 7 단계를 아래로 바꾼다.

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
3. 「절차」 2 단계에서 적은 sha 로 병합한다.
   ```bash
   gh api -X PUT "repos/<owner>/<repo>/pulls/<번호>/merge" -f sha=<sha>
   ```
   - `-X` 를 꼭 준다. `-f` 가 있으면 `gh api` 의 기본 메서드가 POST 가 된다.
   - `-f` 값은 요청 본문으로 간다. `sha` 는 PR head 가 이 값과 같을 때만 병합하게 한다.
4. 응답의 `"merged": true` 와 `sha` 를 확인한다. 이 `sha` 가 병합 커밋이다.
   - 「절차」 8 단계의 `<merge_commit_sha>` 자리에 이 `sha` 를 쓴다.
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
| 목표 | <한 문장> |
| 브랜치 | <착수 시점 브랜치> |
| 시작일 | <YYYY-MM-DD> |
| 커밋 정책 | 커밋 안 함 / 태스크마다 커밋 (커밋은 메인이 함 · 서브에이전트는 git 쓰기 안 함 · 푸시는 사용자 지시가 있을 때만 · 기본 브랜치 MR·병합은 work-session 「기본 브랜치 병합」 절을 따름) |
| 실행 환경 | <실 DB / docker / mock 등 — 승인받은 대상 명시> |
| 승인 | <YYYY-MM-DD 착수 승인 — 태스크 목록·커밋 정책·실행 환경> |

## 완료 기준

전체 작업이 끝났다고 말할 수 있는 조건. 검증 명령으로 적는다.

- [ ] <예: `npm run lint` 오류 0>
- [ ] <예: `npx vitest run src/foo` 전건 통과>

## 제약·금지

- <건드리지 말 파일·디렉토리>
- <쓰지 말 라이브러리·방식>
- <승인 없이 하지 말 조작 — 공유 DB 쓰기 등>

## 태스크

| ID | 태스크 | 의존 | 완료 기준(검증 명령) | 상태 | 결과 |
| - | - | - | - | - | - |
| T1 | <무엇을> | - | <명령과 기대 결과> | 대기 | |
| T2 | <무엇을> | T1 | <명령과 기대 결과> | 대기 | |

## 결정 기록

진행 중 새로 정한 것·알게 된 제약. 다음 태스크 위임 프롬프트에 관련 항목을 옮긴다.

- <YYYY-MM-DD> <T번호> — <결정과 이유 한 줄>

## 막힘

| ID | 원인 | 시도 횟수 | 필요한 것(사용자 결정·승인 등) |
| - | - | - | - |

## 종료 요약

- 완료: <ID 목록>
- 막힘: <ID 목록과 사유>
- 미착수: <ID 목록>
- 변경 파일: <목록>
- 남은 레드: <목록>
- 사용자 결정 필요: <목록>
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
- 검증 방법을 정할 수 없으면, R 로 쓰지 않는다. 결정 표에 D 로 올린다.

## 4. 설계 방안 비교

| 방안 | 내용 | 장점 | 단점 | 충족 R |
| - | - | - | - | - |
| A | <한 줄> | <한 줄> | <한 줄> | <R1 · R2> |
| B | <한 줄> | <한 줄> | <한 줄> | <R1> |

- 권고: <방안>. 이유: <한 줄>.
- 방안 선택은 아래 결정 표의 D 로 한다.

## 5. 결정

| D번호 | 질문 | 선택지 | 상태 | 결정일 |
| - | - | - | - | - |
| D1 | <질문 한 문장> | <A: … / B: …> | 대기 | - |

- 상태는 `대기` · `확정` 둘만 쓴다.
- 확정이면, 선택지 칸에 고른 것을 `확정: <선택>` 으로 적고 결정일을 적는다.
- D 가 대기이면, 진행 파일 「태스크」 표에 `D<번호> <질문 요약>` 행이 `막힘` 상태로 있다.
- D 가 하나라도 대기이면, 통합 세션은 개발 트랙을 열지 않는다. 사용자가 예외를 승인하면 연다.

## 6. 실행계획

| 개발 트랙 | 대상 레포 | 워크트리 접미사 | 충족 R | 선행 트랙 |
| - | - | - | - | - |
| <slug> | <예: `myapp-api` · `myapp-web`> | <접미사> | <R1 · R3> | <없음> |

- 모든 R 은 개발 트랙 하나 이상에 넣는다. 빠진 R 이 있으면, 이유를 이 절에 적는다.
- 트랙의 완료 기준 명령은 그 트랙 진행 파일 「완료 기준」 절에 쓴다. 이 문서에 옮겨 적지 않는다.

## 7. 확정 뒤 처리

1. 모든 D 가 확정이면, 확정 R 을 `<정본 레포>` 의 `docs/prd.md` 로 옮긴다.
   - 개발 도구 · 작업 절차의 R 이면, `docs/rules/` 의 새 규범 문서로 옮긴다.
   - 이 문서가 `<정본 레포>` 에 없으면, 옮기지 않는다. 진행 파일 「종료 요약」에 R 번호와 옮길 트랙을 적는다. 2~3 단계는 하지 않는다.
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
description: 현황 — 작업공간 레포들의 워크트리 짝 상태와 트랙 진행 파일 현황을 pair-status.mjs 1회로 읽고 플래그 행만 보고한다. 관제 창 · 작업 세션 어느 창에서나 부른다. 읽기 전용이다.
---

# /pair-status — 짝 상태 · 트랙 현황 (읽기 전용)

어느 창에서나 부른다. 관제 창이 아니어도 된다.
이 커맨드는 보기만 한다. 트랙을 열거나 정리하지 않는다.
트랙 열기 · 정리는 `control-session` 스킬(관제 창)이 한다.

## Step 1: 스크립트 실행

1. 스크립트를 1회 실행한다. 스크립트를 복사하지 않는다.
   ```
   node ~/.claude/skills/control-session/pair-status.mjs
   ```
   - 스크립트는 지금 폴더를 담은 작업공간을 고른다. 사용자가 작업공간 이름을 말하면, `--workspace <이름>` 을 붙인다.
   - 출력을 파이프로 넘기지 않는다. 종료코드로 판정한다.
   - 종료코드가 1 이면, `ERROR:` 줄을 사용자에게 그대로 보인다. 멈춘다.
   - 왜: 설정이 틀리거나 지금 폴더가 작업공간 밖이면, 스크립트가 `ERROR:` 줄과 종료코드 1 로 끝난다.
   - 출력이 `레포 없음 (작업공간 <이름>)` 이면, 그 줄만 보고하고 끝낸다.

## Step 2: 보고

보고 규칙은 `control-session` 스킬에 있다. 여기에 옮겨 적지 않는다.

- 플래그 행 표와 `progress:` 줄의 보고 순서: 「시작 절차」 3 · 4 단계.
- 출력 줄과 플래그 코드의 뜻: 「출력 읽는 법」 절.
- herdr 세션 표(「시작 절차」 5 단계)는 하지 않는다. 관제 창의 일이다.

완료 기준: 출력의 플래그 행과 `progress:` 줄이 하나도 빠짐없이 보고에 있다. 레포가 없으면, 그 한 줄이 보고에 있다.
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

트랙을 열지는 Claude 가 판단해 제안한다. 사용자는 예·아니오만 답한다.

- 적용 창: 원본 폴더 창에만 적용한다.
- 워크트리 창(`<app>-web-*` · `<app>-api-*`)은 이미 트랙 안이다. 적용하지 않는다.
- 관제는 `<app>-web` 원본 창이 맡는다. 상설 창이 아니다. 필요할 때 열고 언제든 닫는다.
- 개발 일은 워크트리 폴더에서 창을 연다.
- 적용 일: 레포에 커밋이 남는 일을 받았을 때 적용한다.
- 질문 · 조사 · 메모리 정리 · `~/.claude` 전역 자산 수정에는 적용하지 않는다.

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

제안하는 방법:

- 제안은 한 문장으로 한다. 이유와 「열까요?」를 넣는다.
  - 예: 「B 트랙이 진행 중이라 트랙으로 여는 편이 좋겠습니다. 열까요?」
- 사용자가 예라고 하면 `control-session` 의 「트랙 개설」 절차를 따른다.
- 사용자가 아니오라고 하면 원본 창에서 진행한다.
<!-- api 원본에만 — 시작 -->
- 트랙 개설은 `<app>-web` 원본 창(관제 창)에서 한다. `<app>-api` 창에서는 트랙을 열지 않는다.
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
