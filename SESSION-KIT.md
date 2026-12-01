# SESSION-KIT — 통합 세션 · 작업 세션 · 기획 세션 구조 (단일 파일판)

> 이 파일은 `scripts/build-bundle.mjs` 가 만든다. 직접 고치지 않는다. 원본은 저장소의 각 파일이다.
> Claude 에게: 사용자가 「이 문서대로 환경 구성해 줘」라고 하면, 아래 「설치 절차」를 1단계부터 따른다. 파일 원본은 「파일 본문」 절의 코드 블록이다.

## 소개

Claude Code 창(세션) 하나로 모든 일을 하던 방식을 역할별 여러 창으로 바꾼 기록입니다.
역할은 통합 세션 1개 · 작업 세션 N개 · 기획 세션입니다.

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
| 사용자 | - | 트랙 개설 · 결정 · 병합을 결재한다 | - |
| 통합 세션(1개) | FE 원본 폴더 | 현황 보기 · 트랙 열기와 닫기 · 공유 메모리 쓰기 | 코드 본문 읽기 · 코드 고치기 |
| 작업 세션(N개) | 트랙의 워크트리 짝 | 트랙 하나의 코드 고치기 · 진행 파일 쓰기 | 공유 메모리 쓰기 · 다른 트랙 파일 고치기 |
| 기획 세션 | `plan-` 워크트리 | 요구사항(R)과 결정(D)을 기획 문서에 쓰기 | 코드 고치기 |

통합 세션은 관제탑과 비슷합니다. 비행기(작업 세션)를 직접 몰지 않고, 어느 활주로가 비었는지 보고 이착륙을 허가합니다.

### 트랙은 무엇인가요?

트랙은 일 하나를 담는 칸입니다. 트랙마다 워크트리 짝 하나와 진행 파일 하나가 붙습니다.

워크트리는 같은 git 레포를 다른 폴더에 하나 더 꺼내 둔 것입니다(`git worktree`). 폴더마다 다른 브랜치를 쓸 수 있어서, 두 일이 서로의 파일을 건드리지 않습니다.

「짝」은 FE 와 BE 에 같은 끝 이름으로 만든 워크트리 두 개입니다. 예를 들어 `myapp-web-login` 과 `myapp-api-login` 은 `login` 트랙의 짝입니다.

진행 파일은 트랙의 목표 · 완료 기준 · 태스크 표를 담은 마크다운 파일입니다. 표의 `상태` 칸을 보면 누구든 그 일이 어디까지 왔는지 압니다.

### 하루 흐름은 어떻게 되나요?

```
사용자 ──결재──▶ 통합 세션 (FE 원본 폴더)
                  │  「세션 현황」 → pair-status.mjs 1회
                  ├── 트랙 개설 ──────▶ 작업 세션 (myapp-web-login + myapp-api-login)
                  ├── 기획 트랙 개설 ──▶ 기획 세션 (myapp-api-plan-search)
                  ◀── 진행 파일 표 ─────┘ (작업 세션은 자기 진행 파일에만 기록)
```

1. 사용자가 FE 원본 폴더에서 통합 세션을 열고 「세션 현황」이라고 말합니다.
2. 통합 세션이 현황판 스크립트를 한 번 돌리고, 손볼 행만 표로 보여 줍니다.
3. 커밋이 남는 일이 들어오면, 통합 세션이 트랙으로 열지 제안합니다. 사용자는 예 · 아니오만 답합니다.
4. 트랙을 열면 작업 세션이 워크트리 짝에서 일하고, 진행 파일에 상태를 적습니다.
5. 요구사항이 덜 정해졌으면 기획 트랙을 먼저 엽니다. 결정이 다 나면 개발 트랙을 엽니다.
6. 트랙이 끝나면 통합 세션이 완료 기준과 요구사항을 대조하고 트랙을 닫습니다.

### 현황판은 무엇을 보여 주나요?

`pair-status.mjs` 는 두 레포의 워크트리를 끝 이름으로 짝 지어 한 줄씩 보여 줍니다. git 을 읽기만 하고 fetch 는 하지 않습니다.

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
| 공유 메모리 | 여러 창이 함께 고친다 | 통합 세션만 고친다 |
| 일의 경계 | 한 폴더에 여러 일이 섞인다 | 트랙마다 워크트리 짝 |
| 진행 상태 | 대화 기록 안에 있다 | 진행 파일 표에 있다 |
| 결정 대기 | 대화 속에 묻힌다 | `DECIDE` 플래그로 맨 위에 보인다 |
| 코드 본문 읽기 | 메인 창이 직접 읽는다 | 통합 세션은 서브에이전트에 맡긴다 |

### 설치 개요

1. 전제를 확인한다: Claude Code · git · Node.js. 선택: herdr · graft.
2. FE 레포 · BE 레포 이름과 작업공간 폴더를 정한다.
3. 스킬 두 개를 `~/.claude/skills/` 에 복사한다.
4. `session-kit.config.json` 에 이름과 폴더를 적는다.
5. 두 원본 폴더의 `CLAUDE.local.md` 에 트랙 제안 절을 넣는다.
6. (선택) 이어받기 명령 분기 · graft 대책 · 시험 중 훅을 넣는다.
7. FE 원본 폴더에서 「세션 현황」이라고 말해 확인한다.

자세한 단계와 되돌리는 방법은 [INSTALL.md](INSTALL.md) 에 있습니다. [SESSION-KIT.md](SESSION-KIT.md) 는 이 README · 설치 절차 · 모든 파일 본문을 한 파일에 모은 판입니다.

### 무엇이 필요한가요?

| 도구 | 필수 | 쓰는 곳 |
| - | - | - |
| Claude Code | 예 | 모든 세션 |
| git | 예 | 워크트리 · 현황판 |
| Node.js | 예 | `pair-status.mjs` · 훅. 검증은 v24 에서 했다 |
| herdr | 아니오 | 작업 세션 창을 자동으로 연다. 없으면 `cd <워크트리> && claude` 한 줄을 받는다 |
| graft | 아니오 | 코드 색인 도구. 쓰면 워크트리마다 stamp 를 복사한다 |

herdr 는 터미널 안에서 여러 Claude 세션을 작업공간 · 탭으로 나눠 띄우는 도구입니다. 없어도 모든 절차가 돌아가고, 창을 사람이 직접 엽니다.

### 파일 지도

| 경로 | 내용 |
| - | - |
| `README.md` | 이 소개 |
| `INSTALL.md` | 설치 · 확인 · 되돌리기 절차 |
| `SESSION-KIT.md` | 단일 파일판. `scripts/build-bundle.mjs` 가 만든다 |
| `skills/control-session/SKILL.md` | 통합 세션 절차 |
| `skills/control-session/pair-status.mjs` | 현황판 스크립트 |
| `skills/control-session/pair-status.test.mjs` | 현황판 테스트 |
| `skills/control-session/session-kit.config.example.json` | 설정 예시 |
| `skills/work-session/SKILL.md` | 작업 세션 · 기획 트랙 절차 |
| `skills/work-session/PROGRESS_TEMPLATE.md` | 진행 파일 틀 |
| `skills/work-session/PLAN_TEMPLATE.md` | 기획 문서 틀 |
| `snippets/CLAUDE.local.track-proposal.md` | 원본 폴더 `CLAUDE.local.md` 에 넣는 트랙 제안 절 |
| `snippets/handoff-worktree-branch.md` | 이어받기 명령에 넣는 워크트리 분기 절 |
| `snippets/settings.local.hooks.json` | 시험 중 훅 배선 예시 |
| `hooks/sibling-read-nudge.cjs` | 시험 중 훅: 통합 세션이 BE 소스를 읽기 시작하면 위임을 한 번 알린다 |
| `hooks/sibling-read-nudge.test.cjs` | 훅 테스트 |
| `scripts/build-bundle.mjs` | `SESSION-KIT.md` 를 다시 만든다 |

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

### 상태

- 스킬 두 개와 현황판은 실제로 쓰는 중이다.
- `hooks/sibling-read-nudge.cjs` 는 시험 중이다(효과 판정 전). 선택 사항이다.
- 숫자(git 명령 약 22회 · 새 세션 약 88k 토큰)는 원래 환경의 실측값이다. 환경마다 다르다.

## 설치 절차

이 절차는 Claude 가 따라 한다. 사람이 따라 해도 된다.
파일 원본은 이 저장소의 파일이다. `SESSION-KIT.md` 만 받았으면, 그 안의 「파일 본문」 절 코드 블록을 쓴다.

### 0. 전제

| 도구 | 필수 | 확인 명령 |
| - | - | - |
| Claude Code | 예 | `claude --version` |
| git | 예 | `git --version` |
| Node.js | 예 | `node --version` (검증은 v24 에서 했다) |
| herdr | 아니오 | `herdr --version`. 없으면 작업 세션 창을 사람이 연다 |
| graft | 아니오 | `graft --version`. 없으면 graft 단계를 건너뛴다 |

- FE 레포와 BE 레포가 같은 폴더 아래에 형제로 있어야 한다.
- 워크트리도 같은 폴더에 `<레포 이름>-<접미사>` 꼴로 만든다.
- 왜: 현황판은 폴더 이름의 끝부분(접미사)으로 짝을 맺는다.

### 1. 이름을 정한다

1. 사용자에게 아래 세 값을 묻는다.
2. 답을 받으면, 이 절차의 자리표시를 그 값으로 읽는다.

| 자리표시 | 뜻 | 예 |
| - | - | - |
| `<WORKSPACE>` | 두 레포가 있는 폴더의 절대 경로 | `C:/work` · `/home/me/work` |
| `<app>-web` | FE 레포 폴더 이름 | `myapp-web` |
| `<app>-api` | BE 레포 폴더 이름 | `myapp-api` |

- 레포 이름이 `-web` · `-api` 로 끝나지 않아도 된다. 설정 값이 레포 폴더 이름과 같으면 된다.
- `<HOME>` 은 사용자 홈 폴더의 절대 경로다. 슬래시(`/`)로 쓴다.

### 2. 기존 파일을 백업한다

1. 아래 「3. 파일을 복사한다」 표의 대상 경로를 하나씩 확인한다.
2. 같은 이름의 파일이 있으면, `~/.claude/backups/session-kit-<YYYYMMDD>/` 로 복사한다.
3. 두 원본 폴더의 `CLAUDE.local.md` 와 `.claude/settings.local.json` 도 같은 폴더로 복사한다.
4. 백업한 파일 목록을 사용자에게 알린다.

### 3. 파일을 복사한다

| 키트 파일 | 대상 경로 | 필수 |
| - | - | - |
| `skills/control-session/SKILL.md` | `~/.claude/skills/control-session/SKILL.md` | 예 |
| `skills/control-session/pair-status.mjs` | `~/.claude/skills/control-session/pair-status.mjs` | 예 |
| `skills/control-session/pair-status.test.mjs` | `~/.claude/skills/control-session/pair-status.test.mjs` | 예 |
| `skills/control-session/session-kit.config.example.json` | `~/.claude/skills/control-session/session-kit.config.example.json` | 예 |
| `skills/work-session/SKILL.md` | `~/.claude/skills/work-session/SKILL.md` | 예 |
| `skills/work-session/PROGRESS_TEMPLATE.md` | `~/.claude/skills/work-session/PROGRESS_TEMPLATE.md` | 예 |
| `skills/work-session/PLAN_TEMPLATE.md` | `~/.claude/skills/work-session/PLAN_TEMPLATE.md` | 예 |
| `hooks/sibling-read-nudge.cjs` | `~/.claude/hooks/sibling-read-nudge.cjs` | 아니오(7단계) |
| `hooks/sibling-read-nudge.test.cjs` | `~/.claude/hooks/sibling-read-nudge.test.cjs` | 아니오(7단계) |

- 파일은 UTF-8(BOM 없음)로 쓴다.
- 한글이 든 파일은 셸 리다이렉션으로 쓰지 않는다. 파일 쓰기 도구로 쓴다.
- 왜: 셸에 따라 한글이 다른 인코딩으로 저장된다.

### 4. 설정 파일을 만든다

1. `~/.claude/skills/control-session/session-kit.config.json` 을 만든다.
2. 1단계 값으로 아래 꼴을 채운다.
   ```json
   {
     "workspace": "<WORKSPACE>",
     "feRepo": "<app>-web",
     "beRepo": "<app>-api"
   }
   ```
3. 현황판을 1회 실행한다.
   ```
   node ~/.claude/skills/control-session/pair-status.mjs
   ```
4. 결과를 판정한다.
   - 종료코드 0 이고 첫 줄이 `pair status` 로 시작하면, 통과다.
   - 종료코드 1 이면, `ERROR:` 줄을 읽고 경로와 이름을 고친다.
5. 테스트를 1회 실행한다.
   ```
   node --test ~/.claude/skills/control-session/pair-status.test.mjs
   ```
   - 종료코드 0 이고 `fail 0` 이면, 통과다.
   - 출력을 파이프로 넘기지 않는다. 종료코드가 가려진다.

- 환경 변수 `SESSION_KIT_WORKSPACE` · `SESSION_KIT_FE_REPO` · `SESSION_KIT_BE_REPO` 는 설정 파일보다 앞선다.
- 설정 파일을 다른 자리에 두려면, `SESSION_KIT_CONFIG` 에 그 경로를 준다.

### 5. CLAUDE.local.md 에 트랙 제안 절을 넣는다

1. `snippets/CLAUDE.local.track-proposal.md` 를 연다.
2. `<app>-web` · `<app>-api` 를 1단계 값으로 바꾼다.
3. 파일 머리 주석은 빼고, `## 트랙 제안` 절을 `<WORKSPACE>/<app>-web/CLAUDE.local.md` 끝에 붙인다.
   - 「api 원본에만」 블록은 이 파일에 넣지 않는다.
4. 같은 절을 `<WORKSPACE>/<app>-api/CLAUDE.local.md` 끝에 붙인다.
   - 「api 원본에만」 블록의 두 줄을 넣는다. 블록 표시 주석은 뺀다.
5. 파일이 없으면, 새로 만든다.
6. 각 레포에서 `git check-ignore CLAUDE.local.md` 를 실행한다.
   - 종료코드가 0 이 아니면, `.git/info/exclude` 에 `/CLAUDE.local.md` 줄을 더한다.
   - 왜: 이 파일은 개인 설정이다. 팀 레포에 커밋하지 않는다.

### 6. (선택) 이어받기 명령에 워크트리 분기를 넣는다

이어받기 명령(예: `~/.claude/commands/handoff.md`)이 없으면, 이 단계를 건너뛴다.

1. `snippets/handoff-worktree-branch.md` 의 `<app>-web` · `<app>-api` 를 1단계 값으로 바꾼다.
2. 머리 주석은 빼고, 그 절을 이어받기 명령의 첫 단계 앞에 넣는다.

### 7. (선택, 시험 중) 위임 상기 훅을 건다

이 훅은 효과 판정 전이다. 사용자가 원할 때만 건다.
훅은 통합 세션이 BE 레포 소스를 한 턴에 두 번째 읽을 때, 위임하라는 알림을 한 번 낸다. 막지는 않는다.

1. 3단계 표의 훅 파일 두 개를 복사한다.
2. 훅 테스트를 1회 실행한다.
   ```
   node --test ~/.claude/hooks/sibling-read-nudge.test.cjs
   ```
   - 종료코드 0 이고 `fail 0` 이면, 통과다.
3. `snippets/settings.local.hooks.json` 의 `<HOME>` 을 홈 폴더 절대 경로로 바꾼다.
4. 그 `hooks` 블록을 `<WORKSPACE>/<app>-web/.claude/settings.local.json` 에 합친다.
   - 파일에 `hooks.PreToolUse` 가 있으면, 배열에 항목 하나를 더한다. 기존 항목은 지우지 않는다.
   - 합친 뒤 JSON 이 파싱되는지 확인한다(`node -e "JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'))" <파일>`).
5. 전역 `~/.claude/settings.json` 에는 걸지 않는다.
   - 왜: 다른 프로젝트에서는 이 알림이 틀린 지시가 된다.

- 훅은 BE 레포 이름을 `SESSION_KIT_BE_REPO` 또는 4단계 설정 파일의 `beRepo` 에서 읽는다.
- 알림이 날 때마다 `~/.claude/logs/sibling-read-nudge.log` 에 한 줄을 남긴다. 효과 판정에 쓴다.

### 8. (선택) graft 를 쓰면 무시 목록을 더한다

graft 를 쓰지 않으면, 이 단계를 건너뛴다.

1. 두 원본 레포에서 `.git/info/exclude` 를 연다.
2. 아래 두 줄이 없으면 더한다.
   ```
   /.mcp.json
   /.claude/skills/graft/
   ```
- 이 파일은 모든 워크트리가 함께 쓴다. 레포마다 한 번만 한다.
- 워크트리마다 하는 stamp 복사는 control-session 「트랙 개설」 6단계가 한다.

### 9. 동작을 확인한다

1. 사용자가 `<WORKSPACE>/<app>-web` 에서 새 Claude Code 세션을 연다.
2. 사용자가 「세션 현황」이라고 입력한다.
3. 결과를 판정한다.
   - control-session 스킬이 불리고, 플래그 행 표나 `OK` 개수가 나오면 통과다.
   - 스킬이 불리지 않으면, `~/.claude/skills/control-session/SKILL.md` 자리와 머리(`name`)를 확인한다.
4. 워크트리 폴더에서 연 세션에 「작업 세션 시작」을 입력하면, work-session 스킬이 불린다.

### 10. 되돌린다

1. 3단계에서 복사한 파일과 4단계 설정 파일을 지운다.
2. 2단계 백업이 있으면, 원래 자리로 복사한다.
3. 두 `CLAUDE.local.md` 에서 `## 트랙 제안` 절을 지운다.
4. 6단계를 했으면, 이어받기 명령에서 「워크트리 분기」 절을 지운다.
5. 7단계를 했으면, `settings.local.json` 에서 훅 항목을 지운다.
6. 5 · 8단계에서 `.git/info/exclude` 에 더한 줄을 지운다.
7. 새 세션을 열어 「세션 현황」에 스킬이 불리지 않는지 확인한다.

- 이 절차는 워크트리 · 브랜치 · 진행 파일을 지우지 않는다. 그것들은 사용자가 정한다.

## 파일 본문

각 블록의 내용을 그대로 「설치 자리」에 쓴다. 블록의 첫 줄과 끝 줄(울타리)은 넣지 않는다.

### `skills/control-session/SKILL.md`

설치 자리: ~/.claude/skills/control-session/SKILL.md

````markdown
---
name: control-session
description: 통합 세션 시작 절차 — FE·BE 두 레포의 워크트리 짝 상태를 스크립트 1회로 읽고 플래그 행만 보고한다. 트랙 개설 · 기획 트랙 개설 · 승인 관문 · 인수 검증도 맡는다. 트리거 — "통합 세션", "관제 세션", "세션 현황", "짝 상태", "워크트리 상태", "어느 브랜치에 뭐 있어", "기획 트랙 열기", "작업 세션 열어 줘", "<이름> 작업 세션 열어 줘", "기획 세션 열어 줘".
---

# 통합 세션

통합 세션은 FE · BE 두 레포의 워크트리 전체를 보고 판단하는 세션이다.
작업 세션은 워크트리 하나에서 코드를 고친다. 통합 세션은 그 작업들을 관제한다.
작업 세션 절차는 [work-session](../work-session/SKILL.md) 이 정한다.

역할: 사용자가 결재한다. 통합 세션은 트랙을 열고 닫는다. 작업 세션은 개발 트랙이나 기획 트랙 하나를 맡는다.

## 이름과 설정

| 자리표시 | 뜻 | 값의 자리 |
| - | - | - |
| `<WORKSPACE>` | 두 레포와 모든 워크트리가 있는 폴더 | 설정 `workspace` |
| `<app>-web` | FE 레포 폴더 이름. 이 레포를 web 쪽이라고 부른다 | 설정 `feRepo` |
| `<app>-api` | BE 레포 폴더 이름. 이 레포를 api 쪽이라고 부른다 | 설정 `beRepo` |
| `<접미사>` | 워크트리 폴더 이름의 끝부분. 짝을 맺는 열쇠다 | 폴더 이름 `<app>-web-<접미사>` · `<app>-api-<접미사>` |

- 설정 파일은 이 스킬 폴더의 `session-kit.config.json` 이다.
- 환경 변수 `SESSION_KIT_WORKSPACE` · `SESSION_KIT_FE_REPO` · `SESSION_KIT_BE_REPO` 가 있으면, 그 값이 설정 파일보다 앞선다.
- 원본 폴더는 `<WORKSPACE>/<app>-web` 과 `<WORKSPACE>/<app>-api` 다. 워크트리가 아닌 첫 체크아웃이다.

## 시작 절차

1. 세션 작업 폴더가 FE 원본 폴더(`<WORKSPACE>/<app>-web`)인지 확인한다.
   - 다른 폴더이면, 사용자에게 FE 원본 폴더에서 다시 열라고 알린다.
   - 왜(추론): Claude Code 자동 메모리 폴더 이름이 작업 폴더 경로에서 나온다. 워크트리 폴더의 세션은 이 메모리를 싣지 않을 수 있다.
2. 스크립트를 1회 실행한다.
   ```
   node ~/.claude/skills/control-session/pair-status.mjs
   ```
   - 종료코드가 1 이면, `ERROR:` 줄을 사용자에게 그대로 보인다. 절차를 멈춘다.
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
   - 공유 메모리 갱신은 통합 세션이 한다. 아래 「세션 규칙」을 따른다.
5. `HERDR_ENV=1` 이면, `herdr agent list` 를 1회 실행한다.
   - `HERDR_ENV` 가 없으면, 이 단계를 건너뛴다.
   - 출력은 JSON 이다. 세션 목록은 `.result.agents` 에 있다.
   - `cwd` 가 두 레포 폴더(`<app>-web*` · `<app>-api*`)인 행만 쓴다.
   - 이 창의 행은 표에서 뺀다.
   - 이 창의 행: `pane_id` 가 `HERDR_PANE_ID` 와 같다. 또는 `agent_session.value` 가 이 세션 ID 와 같다.
   - 표로 보고한다. 표 칸: 제목 · 폴더 · 상태.
   - 제목은 `terminal_title_stripped` 칸이다. 상태는 `agent_status` 칸이다.
   - 원본 폴더의 `working` 세션이 2개 이상이면, 「원본 창 여러 개」 경고를 낸다.
   - 원본 폴더는 `<app>-web` · `<app>-api` 두 폴더다. 이 창도 넣어 센다.
   - 왜: 실측(2026-11-26)에서 FE 원본 폴더에 세션 7개가 있었다. 그중 3개가 `working` 이었다.

완료 기준: 출력의 플래그 행과 `progress:` 줄이 하나도 빠짐없이 보고에 있다.
`HERDR_ENV=1` 이면, 세션 표와 경고 여부도 보고에 있다.

## 트랙 개설

통합 세션이 트랙을 열고, 그다음에 작업 세션이 그 트랙을 맡는다.

1. 진행 파일 자리를 정한다. 짝의 web 워크트리 `docs/plans/<slug>.progress.md` 를 쓴다.
   - web 워크트리가 없으면, api 워크트리의 같은 경로를 쓴다.
   - 워크트리가 아직 없으면, 사용자 승인을 받고 `git worktree add` 로 두 레포에 같은 접미사 · 같은 브랜치 이름으로 만든다.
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
6. graft 를 쓰면, graft stamp 를 복사한다. 세션을 열기 전에 한다.
   - graft 를 쓰지 않으면, 이 단계를 건너뛴다.
   - 원본 파일: 원본 레포의 `graft/.cache/wiring-stamp.json`.
   - 대상: 새 워크트리의 같은 자리. 폴더가 없으면 만든다.
   - 레포마다 한다(web · api).
   - 대상에 stamp 가 있고 원본과 같으면, 복사하지 않는다.
   - 원본에 stamp 가 없으면, 건너뛰고 사용자에게 알린다.
   - 왜: stamp 가 없으면, 새 세션 시작 때 graft SessionStart 훅이 파일을 다시 쓴다.
   - 다시 쓰는 대상: `.claude/settings.json` · helpers 2개 · `.mcp.json` · `.claude/skills/graft/`.
   - graft 를 업그레이드하면 stamp 판이 바뀐다. 그때 원본 stamp 를 다시 복사한다.
   - 레포마다 한 번, `.git/info/exclude` 에 `/.mcp.json` 과 `/.claude/skills/graft/` 두 줄이 있는지 확인한다. 없으면 더한다.
   - 왜: `info/exclude` 는 모든 워크트리가 함께 쓴다(`git rev-parse --git-path info/exclude`). 그래서 생긴 파일이 미추적 변경으로 보이지 않는다. 추적 파일의 변경은 막지 못한다.
7. 작업 세션을 연다. `HERDR_ENV=1` 일 때만 herdr 로 연다.
   1. 트랙 이름을 정한다. herdr 에 보이는 이름이다.
      - 진행 파일 첫 줄 `# <작업 이름> — 진행 파일` 의 `<작업 이름>` 을 트랙 이름으로 쓴다.
      - 제목이 템플릿 자리표시 그대로이면, 사용자 요청을 12자 안팎 한국어 명사구로 줄인다.
      - 그 이름을 진행 파일 제목에 쓴다.
      - 확인: 한글 탭 이름이 화면에 표시된다(2026-11-26 `herdr tab list` 실측).
   2. `herdr workspace list` 를 실행한다.
   3. `label` 이 `<app>-web` 인 항목의 `workspace_id` 를 읽는다.
      - 레포 하나뿐인 워크트리(예: `<app>-api-plan-*`)이면, 그 레포 label 의 작업공간을 쓴다. `--path` 는 그 워크트리다.
      - 미확인: `herdr worktree open --help` 에 `--workspace` 의 설명이 없다.
   4. 워크트리 작업공간을 연다.
      ```
      herdr worktree open --workspace <ID> --path <web 워크트리> --label "<트랙 이름>" --no-focus
      ```
      - 트랙 이름에 공백 · 한글이 있으므로, 따옴표로 감싼다.
      - `--label` 은 작업공간 이름을 정한다. 새 탭 이름은 기본값 `1` 로 남는다.
      - 근거: 2026-11-26 `herdr workspace list` · `herdr tab list` 실측(`<app>-web-<접미사>` 작업공간 label 이 접미사, 탭 label `1`).
   5. 응답 JSON 의 `.result.root_pane.pane_id` 에서 pane ID 를 읽는다.
   6. 새 탭 이름을 트랙 이름으로 바꾼다. 통합 세션이 만든 탭이라 요청 없이 한다.
      ```
      herdr tab rename <탭 ID> "<트랙 이름>"
      ```
      - `<탭 ID>` 는 `worktree open` 결과의 탭 ID 다.
      - 결과에 탭 ID 가 없으면, `herdr agent list` 에서 pane ID 행의 `tab_id` 를 읽는다.
      - 미확인: `worktree open` 결과에서 탭 ID 의 정확한 키.
      - 왜: 사용자가 말하는 「세션명」은 탭 이름이다.
   7. 그 칸에서 Claude 를 시작한다.
      ```
      herdr agent start <접미사> --kind claude --pane <pane ID>
      ```
      - 결과가 `agent_not_ready` 이면, 프롬프트를 보내지 않는다. 사용자에게 알린다.
   8. 첫 지시를 보낸다.
      ```
      herdr agent prompt <접미사> "작업 세션 시작"
      ```
      - 에이전트 이름은 접미사(ASCII)로 둔다. 명령 대상을 안정적으로 식별하기 위해서다.
      - 에이전트 이름을 트랙 이름으로 바꾸지 않는다. 한글 트랙 이름은 작업공간 이름(4)과 탭 이름(6)에만 쓴다.
      - 왜: herdr 에이전트 이름은 소문자로 시작하고 소문자 · 숫자 · `-` · `_` 만 받는다(1~32자). 한글 이름은 `invalid_agent_name` 으로 거부된다(2026-11-30 `herdr agent rename` 실측).
   9. 사용자에게 「사이드바의 <트랙 이름> 작업공간으로 넘어가세요」라고만 알린다.
   - `HERDR_ENV` 가 없으면, 사용자에게 아래 한 줄을 준다. 사용자가 새 터미널에 붙여 넣고, 첫 지시로 「작업 세션 시작」을 쓴다.
     ```
     cd <워크트리 경로> && claude
     ```

완료 기준: 진행 파일의 목표 · 브랜치 · 대상 레포 · 선행 트랙 · 완료 기준이 모두 채워져 있다.
stamp 복사 결과(graft 를 쓸 때)와 세션을 연 방법이 보고에 있다.

### 승인 관문 — 기획 문서가 있는 개발 트랙

개발 트랙을 열기 전에 기획 문서의 결정 표를 확인한다.

1. 서브에이전트가 기획 문서 결정 표에서 `대기` 인 D 를 세어 보고한다.
   - 현황판의 `decide` 는 진행 파일에서 막힌 D 행만 센다. 그래서 `decide 0` 만으로 판정하지 않는다.
2. 대기 D 가 0건이면, 트랙을 연다.
3. 대기 D 가 1건 이상이면, 트랙을 열지 않는다. 사용자에게 남은 D 번호를 보인다.
4. 사용자가 예외를 승인하면, 트랙을 연다.
   - 진행 파일 「결정 기록」에 날짜 · 남은 D 번호 · 「사용자 예외 승인」을 적는다.

완료 기준: 대기 D 가 0건이거나, 예외 승인이 진행 파일에 기록되어 있다.

### 기획 트랙 개설

1. 문서 레포와 워크트리 폴더를 정한다. 기준은 [work-session](../work-session/SKILL.md) 「기획 트랙」 「문서 자리」 표다.
   - 짝 레포 워크트리는 만들지 않는다.
2. 진행 파일은 그 워크트리의 `docs/plans/<주제>.progress.md` 다. 위 「트랙 개설」 2~4 단계로 만든다.
3. 「완료 기준」 절과 기획 문서는 기획 트랙 세션이 채운다.
4. 위 「트랙 개설」 6·7 단계로 stamp 를 복사하고 작업 세션을 연다.
   - stamp 는 워크트리가 있는 레포에만 복사한다.
   - 첫 지시만 다르다. `"작업 세션 시작"` 대신 `"기획 트랙 시작"` 을 보낸다.

완료 기준: 워크트리 폴더 이름이 `<app>-<web|api>-plan-<주제>` 꼴이고, 진행 파일 메타가 채워져 있다.

## 기존 워크트리에서 작업 세션 열기

사용자가 「login 작업 세션 열어 줘」처럼 말하면 쓴다. 워크트리가 이미 있을 때다.

1. `HERDR_ENV=1` 이면, `herdr agent list` 를 실행한다.
2. 그 워크트리를 `cwd` 로 둔 `working` 세션이 있으면, 세션을 열지 않는다.
   - 사용자에게 그 세션 제목(`terminal_title_stripped`)을 알린다.
3. 「트랙 개설」 6 단계로 stamp 를 확인하고 복사한다.
4. 「트랙 개설」 7 단계로 작업 세션을 연다.
   - pane ID 는 `herdr worktree open` 응답의 `.result.root_pane.pane_id` 에서 읽는다.
   - 트랙 이름은 그 워크트리 진행 파일의 제목(`<작업 이름>`)이다.
   - 진행 파일이 여럿이면, 사용자에게 어느 트랙인지 묻는다.
   - 진행 파일이 없으면, 트랙 이름 자리에 접미사를 쓴다.
5. 탭이 이미 열려 있으면, 새로 열지 않고 탭 이름만 바꿀 수 있다. 사용자가 요청할 때만 한다.
   ```
   herdr tab rename <TAB_ID> "<트랙 이름>"
   ```
   - `<TAB_ID>` 는 `herdr agent list` 응답의 `tab_id` 칸에서 읽는다.
   - 왜: 통합 세션은 직접 만들지 않은 탭을 사용자 요청 없이 건드리지 않는다.
   - 작업공간 이름도 바꿔야 하면, `herdr workspace rename <WORKSPACE_ID> "<트랙 이름>"` 을 쓴다. 이것도 사용자가 요청할 때만 한다.

완료 기준: 세션을 열었거나, 열지 않은 이유를 사용자에게 알렸다.

## 트랙 종료 — 인수 검증

기획 문서가 있는 개발 트랙과 기획 트랙을 닫을 때 한다.

1. 서브에이전트가 두 목록을 대조해 보고한다.
   - 목록 1: 기획 문서 「실행계획」 표에서 이 트랙에 배정된 R 번호.
   - 목록 2: 개발 트랙 진행 파일 「완료 기준」의 R 번호와 충족 여부(`- [x]` · `- [ ]`).
2. 목록 1 의 R 이 모두 목록 2 에 있고 `- [x]` 이면, 트랙을 닫는다.
3. 빠진 R 이나 `- [ ]` 인 R 이 있으면, 트랙을 닫지 않는다. 사용자에게 그 R 번호와 이유를 보고한다.

기획 트랙이면, 위 1~3 단계 대신 아래를 한다.

1. 서브에이전트가 아래 셋을 확인해 보고한다.
   - 확정 R 이 모두 요구사항 정본(`<app>-api` 레포 `docs/prd.md`)에 있다.
   - 기획 문서 머리에 prd.md 링크가 있다.
   - 기획 문서가 `docs/archive/` 에 있다.
2. 셋 다 맞으면, 트랙을 닫는다.
3. 하나라도 아니면, 트랙을 닫지 않는다. 사용자에게 빠진 항목을 보고한다.
   - 절차 근거: [work-session](../work-session/SKILL.md) 「기획 트랙」 「종료」 절.

완료 기준: 배정된 R 마다 충족 여부와 근거가 보고에 있다. 기획 트랙이면, 세 항목의 확인 결과가 보고에 있다.

## 세션 규칙

- 두 레포 상태는 스크립트 출력으로 판단한다.
  - 상태가 바뀌었을 수 있으면, 스크립트를 다시 실행한다.
  - 왜: FE 메인 세션이 두 레포 상태용 git 명령을 세션당 약 22회 반복했다.
- 통합 세션은 코드 · diff · 로그 본문을 읽지 않는다. 본문이 필요하면, 서브에이전트에 맡긴다.
  - 왜: 실측에서 비용 대부분이 세션 성장이었다. 서브에이전트 비용은 작았다. 본문을 읽을수록 통합 세션이 커진다.
- 통합 세션은 코드를 고치지 않는다. 고칠 일은 해당 워크트리의 작업 세션이나 서브에이전트에 넘긴다.
  - 왜(추론): 통합 세션이 고치면 작업 세션과 같은 워크트리를 동시에 쓰게 된다.
- 공유 메모리는 통합 세션만 쓴다. 대상은 자동 메모리 폴더의 `MEMORY.md` 와 이어받기 메모다.
  - 작업 세션의 기록 거리는 진행 파일로 받아 통합 세션이 옮긴다.
  - 왜: 측정 중에 다른 세션이 `MEMORY.md` 를 바꿨다.
  - 위치: `~/.claude/projects/<FE 원본 폴더 경로에서 만든 이름>/memory/`
- 컨텍스트가 커지면, 이어받기 명령(예: `/handoff`)으로 기록하고 새 통합 세션을 연다.
  - 기준 값은 각자 정한다(예: 컨텍스트 150k 토큰을 넘으면).
  - 왜: 위 실측에서 비용 대부분이 세션 성장이었다.
- 새 작업 세션은 시작만으로 약 88k 토큰을 쓴다.
  - 근거: 2026-11-26 herdr 시험 세션의 화면 표시 87762 tokens. 값은 전역 설정 · 플러그인 수에 따라 다르다.
  - 여러 레포를 오가는 짧은 일에는 새 세션을 열지 않는다. 서브에이전트에 맡긴다.
- herdr 작업공간은 사용자가 트랙 개설이나 세션 열기를 승인했을 때만 만든다.
- 통합 세션이 만든 작업공간만 닫는다. 사용자가 닫으라고 할 때만 닫는다.
  - 닫기 명령: `herdr workspace close <workspace_id>`.
- herdr ID 는 JSON 응답에서 읽는다. 짐작하지 않는다.
- `blocked` 인 에이전트에는 답을 보내지 않는다. 사용자에게 먼저 묻는다.
  - 왜: `herdr --skill` 안내가 위 네 규칙을 정한다.

## 출력 읽는 법

스크립트는 출력을 ASCII 로만 쓴다. 머리 2줄 뒤에 짝마다 아래 꼴을 쓴다.

```
<접미사> same=<Y|N|-> <플래그,...>
  web: <브랜치> <수정>/<추적 안 됨> <+ahead/-behind> <마지막 커밋 날짜>
    progress: <파일 이름> done <완료>/<전체>, doing <진행>, blocked <막힘>, waiting <대기>, decide <결정 대기>
  api: (같은 꼴)
```

- 접미사는 폴더 이름 `<app>-web-<접미사>` 의 끝부분이다. 원본 폴더는 `(root)` 로 쓴다.
- 접미사가 `plan-` 으로 시작하면 기획 트랙이다. 한 레포에만 워크트리가 있다.
- `same` 칸: `Y` = 브랜치 이름이 같다. `N` = 다르다. `-` = 비교할 수 없다(한쪽 없음 · detached).
- 추적 안 됨 건수는 git 기본 모드로 센다. 새 폴더 하나는 1건이다.
- ahead/behind 는 로컬에 있는 upstream ref 와 비교한 값이다. 스크립트는 fetch 하지 않는다.
- ahead/behind 자리에 `no-up` 이면 upstream 이 없다. `gone` 이면 upstream ref 가 사라졌다. `-` 이면 detached 다.
- 한쪽이 없으면 그 줄은 `-` 다. 폴더가 사라졌으면 `<브랜치> MISSING` 이다.

### progress 줄

- 그 쪽 워크트리의 `docs/plans/*.progress.md` 파일마다 한 줄이다. 파일이 없으면 줄도 없다.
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

플래그 뒤의 `:web` · `:api` 는 그 쪽에만 있다는 뜻이다. 태그가 없으면 양쪽 모두이거나 행 단위 코드다.

| 코드 | 뜻 | 판정 규칙 |
| - | - | - |
| `MISMATCH` | 짝의 브랜치 이름이 다르다 | 양쪽에 브랜치가 있고 이름이 다르면 |
| `UNPAIRED` | 한쪽 레포에만 워크트리가 있다 | `UNPAIRED:web` 은 web 에만 있다. 접미사가 `plan-` 으로 시작하면 붙이지 않는다 |
| `MISSING` | 워크트리 폴더가 없다 | git 이 prunable 로 표시하거나 폴더가 없으면. 그 쪽의 다른 플래그는 계산하지 않는다 |
| `DETACHED` | HEAD 가 브랜치에 붙어 있지 않다 | detached 이면. 그 쪽은 `UNPUSHED` · `BEHIND` 를 계산하지 않는다 |
| `DIRTY` | 미커밋 변경이 있다 | 수정 건수와 추적 안 됨 건수의 합이 0 보다 크면 |
| `UNPUSHED` | 푸시 안 된 커밋이 있을 수 있다 | ahead 가 0 보다 크거나, upstream 이 없거나 사라졌으면 |
| `BEHIND` | 로컬 upstream 보다 뒤처졌다 | behind 가 0 보다 크면 |
| `BLOCKED` | 진행 파일에 막힌 태스크가 있다 | 그 쪽 진행 파일 하나라도 막힘이 1건 이상이면. `unparsed` 파일은 세지 않는다 |
| `DECIDE` | 진행 파일에 사용자 결정 대기 태스크가 있다 | 그 쪽 진행 파일 하나라도 `decide` 가 1건 이상이면. `BLOCKED` 와 함께 붙는다 |
| `OK` | 플래그가 없다 | 위 코드가 하나도 없으면 |

플래그 순서는 위 표의 순서로 고정이다. 코드 정의는 `pair-status.mjs` 의 `FLAG_ORDER` · `sideFlags` · `rowFlags` · `isSingleRepoTrack` · `parseProgressTable` · `isPendingDecision` 에 있다.

## 파일

| 파일 | 내용 |
| - | - |
| `pair-status.mjs` | 스크립트. 순수 함수(설정 · 파싱 · 짝 짓기 · 플래그 · 진행 파일 표)와 얇은 git · 파일 읽기 층 |
| `pair-status.test.mjs` | 순수 함수 테스트. `node --test <경로>` 로 돌린다 |
| `session-kit.config.example.json` | 설정 예시. 복사해 `session-kit.config.json` 으로 쓴다 |

스크립트를 고치면, 테스트를 돌리고 위 플래그 표와 「progress 줄」 절을 함께 고친다.
````

### `skills/control-session/pair-status.mjs`

설치 자리: ~/.claude/skills/control-session/pair-status.mjs

```js
#!/usr/bin/env node
// FE/BE worktree pair status. Read-only git, no fetch, ASCII output.
// Pure functions (parse, pair, flags, format) are exported; git calls and file reads live in the outer layer only.
//
// Settings (first match wins, per key):
//   1. env SESSION_KIT_WORKSPACE / SESSION_KIT_FE_REPO / SESSION_KIT_BE_REPO
//   2. JSON file: env SESSION_KIT_CONFIG, else session-kit.config.json next to this script
//      { "workspace": "<absolute folder that holds both repos>", "feRepo": "<app>-web", "beRepo": "<app>-api" }
//   3. defaults below (examples only; set your own values)
import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULTS = {
  workspace: path.join(os.homedir(), 'workspace'),
  feRepo: 'myapp-web',
  beRepo: 'myapp-api',
};

const CONFIG_KEYS = { workspace: 'SESSION_KIT_WORKSPACE', feRepo: 'SESSION_KIT_FE_REPO', beRepo: 'SESSION_KIT_BE_REPO' };

/** Settings from env, then the JSON file, then DEFAULTS. A missing file is fine; a broken file is an error. */
export function loadSettings(env = process.env) {
  const file = env.SESSION_KIT_CONFIG || path.join(path.dirname(fileURLToPath(import.meta.url)), 'session-kit.config.json');
  let fromFile = {};
  try {
    fromFile = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    if (err.code !== 'ENOENT') throw new Error(`settings file ${file}: ${err.message}`);
  }
  const out = {};
  for (const [key, envName] of Object.entries(CONFIG_KEYS)) out[key] = env[envName] || fromFile[key] || DEFAULTS[key];
  return out;
}

/** Repo folders for the two sides: web = FE repo, api = BE repo. */
export function repoPaths(settings) {
  return {
    web: path.join(settings.workspace, settings.feRepo),
    api: path.join(settings.workspace, settings.beRepo),
  };
}

// Fixed flag order in output. Row-level codes first, then side-level codes.
export const FLAG_ORDER = ['MISMATCH', 'UNPAIRED', 'MISSING', 'DETACHED', 'DIRTY', 'UNPUSHED', 'BEHIND', 'BLOCKED', 'DECIDE'];

// Folder suffix prefix of a planning track: one repo only, so no UNPAIRED.
export const PLAN_PREFIX = 'plan-';

/** True when the suffix names a single-repo planning track (`plan-<topic>`). */
export function isSingleRepoTrack(suffix) {
  return suffix.startsWith(PLAN_PREFIX);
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

/** Pair two parsed worktree lists by suffix. First entry of each list is the main worktree. */
export function pairWorktrees(webList, apiList) {
  const rows = new Map();
  const add = (side, list) => {
    if (list.length === 0) return;
    const repoName = baseName(list[0].path);
    for (const wt of list) {
      const sfx = suffixOf(wt.path, repoName);
      if (!rows.has(sfx)) rows.set(sfx, { suffix: sfx, web: null, api: null });
      rows.get(sfx)[side] = wt;
    }
  };
  add('web', webList);
  add('api', apiList);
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

const isMissing = (side) => side.prunable || side.exists === false;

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

/** 'Y' same branch name, 'N' different, '-' not comparable (one side absent or detached). */
export function sameBranch(row) {
  if (!row.web || !row.api || !row.web.branch || !row.api.branch) return '-';
  return row.web.branch === row.api.branch ? 'Y' : 'N';
}

/** Row flags: CODE when on both sides or row-level, CODE:web / CODE:api when on one side. A `plan-` row never gets UNPAIRED. */
export function rowFlags(row) {
  const found = new Map();
  if (sameBranch(row) === 'N') found.set('MISMATCH', 'MISMATCH');
  if ((!row.web || !row.api) && !isSingleRepoTrack(row.suffix)) found.set('UNPAIRED', row.web ? 'UNPAIRED:web' : 'UNPAIRED:api');
  const web = new Set(sideFlags(row.web));
  const api = new Set(sideFlags(row.api));
  for (const code of FLAG_ORDER) {
    if (web.has(code) && api.has(code)) found.set(code, code);
    else if (web.has(code)) found.set(code, code + ':web');
    else if (api.has(code)) found.set(code, code + ':api');
  }
  const out = FLAG_ORDER.filter((c) => found.has(c)).map((c) => found.get(c));
  return out.length ? out : ['OK'];
}

function upstreamText(side) {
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

export function formatReport(rows, counts) {
  const flagged = rows.filter((r) => rowFlags(r)[0] !== 'OK').length;
  const lines = [
    'pair status | ahead/behind = vs LOCAL upstream ref (no fetch) | side = branch mod/untracked +ahead/-behind last-commit',
    `rows ${rows.length}: ok ${rows.length - flagged}, flagged ${flagged} | worktrees web ${counts.web}, api ${counts.api}`,
  ];
  for (const r of rows) {
    lines.push(`${r.suffix === '' ? '(root)' : r.suffix} same=${sameBranch(r)} ${rowFlags(r).join(',')}`);
    for (const sideName of ['web', 'api']) {
      lines.push(`  ${sideName}: ${formatSide(r[sideName])}`);
      for (const p of (r[sideName] && r[sideName].progress) || []) lines.push(`    ${formatProgress(p)}`);
    }
  }
  return lines.join('\n');
}

// ---- thin git layer ----

function git(cwd, args) {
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

async function main() {
  const repos = repoPaths(loadSettings());
  const [webText, apiText] = await Promise.all([
    git(repos.web, ['worktree', 'list', '--porcelain']),
    git(repos.api, ['worktree', 'list', '--porcelain']),
  ]);
  const webList = parseWorktreePorcelain(webText);
  const apiList = parseWorktreePorcelain(apiText);
  const [webSides, apiSides] = await Promise.all([
    Promise.all(webList.map(enrich)),
    Promise.all(apiList.map(enrich)),
  ]);
  const rows = pairWorktrees(webSides, apiSides);
  console.log(formatReport(rows, { web: webList.length, api: apiList.length }));
}

const invoked = process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
if (invoked) {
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
import { mkdtempSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  parseWorktreePorcelain, suffixOf, pairWorktrees, parseStatusV2,
  sideFlags, sameBranch, rowFlags, formatSide,
  parseProgressTable, formatProgress, isSingleRepoTrack, isPendingDecision,
  loadSettings, repoPaths, DEFAULTS,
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

// ---- settings: env > JSON file > defaults ----

test('loadSettings: env beats file, file beats defaults, missing file is fine, broken file throws', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'session-kit-test-'));
  const file = path.join(dir, 'session-kit.config.json');
  writeFileSync(file, JSON.stringify({ workspace: '/ws', feRepo: 'shop-web', beRepo: 'shop-api' }));
  assert.deepEqual(loadSettings({ SESSION_KIT_CONFIG: file }), { workspace: '/ws', feRepo: 'shop-web', beRepo: 'shop-api' });
  assert.deepEqual(loadSettings({ SESSION_KIT_CONFIG: file, SESSION_KIT_BE_REPO: 'shop-server' }),
    { workspace: '/ws', feRepo: 'shop-web', beRepo: 'shop-server' });
  assert.deepEqual(loadSettings({ SESSION_KIT_CONFIG: path.join(dir, 'none.json') }), DEFAULTS);
  writeFileSync(file, '{ broken');
  assert.throws(() => loadSettings({ SESSION_KIT_CONFIG: file }), /settings file/);
});

test('repoPaths: workspace joined with each repo name', () => {
  const p = repoPaths({ workspace: '/ws', feRepo: 'shop-web', beRepo: 'shop-api' });
  assert.equal(p.web, path.join('/ws', 'shop-web'));
  assert.equal(p.api, path.join('/ws', 'shop-api'));
});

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
  const rows = pairWorktrees(parseWorktreePorcelain(WEB_PORCELAIN), parseWorktreePorcelain(API_PORCELAIN));
  assert.deepEqual(
    rows.map((r) => [r.suffix, r.web && r.web.path, r.api && r.api.path]),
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
  const row = { suffix: 'alpha', web: clean({ branch: 'feat/alpha' }), api: clean({ branch: 'feat/alpha' }) };
  assert.equal(sameBranch(row), 'Y');
  assert.deepEqual(rowFlags(row), ['OK']);
});

test('rowFlags: root pair (empty suffix) with web dirty only', () => {
  const row = { suffix: '', web: clean({ branch: 'develop', untracked: 5 }), api: clean({ branch: 'develop' }) };
  assert.equal(sameBranch(row), 'Y');
  assert.deepEqual(rowFlags(row), ['DIRTY:web']);
});

test('rowFlags: branch names differ -> MISMATCH', () => {
  const row = { suffix: 'beta', web: clean({ branch: 'feat/beta-web' }), api: clean({ branch: 'feat/beta-api' }) };
  assert.equal(sameBranch(row), 'N');
  assert.deepEqual(rowFlags(row), ['MISMATCH']);
});

test('rowFlags: one side only -> UNPAIRED with that side', () => {
  const webOnly = { suffix: 'solo', web: clean({ branch: 'feat/solo' }), api: null };
  const apiOnly = { suffix: 'apionly', web: null, api: clean({ branch: 'feat/apionly', ahead: 3 }) };
  assert.equal(sameBranch(webOnly), '-');
  assert.deepEqual(rowFlags(webOnly), ['UNPAIRED:web']);
  assert.deepEqual(rowFlags(apiOnly), ['UNPAIRED:api', 'UNPUSHED:api']);
});

test('rowFlags: detached one side -> DETACHED, not MISMATCH', () => {
  const row = {
    suffix: 'det',
    web: clean({ branch: null, detached: true, upstream: null, ahead: null, behind: null }),
    api: clean({ branch: 'feat/det' }),
  };
  assert.equal(sameBranch(row), '-');
  assert.deepEqual(rowFlags(row), ['DETACHED:web']);
});

test('rowFlags: prunable side -> MISSING', () => {
  const row = { suffix: 'gone', web: clean({ branch: 'feat/gone', prunable: true }), api: clean({ branch: 'feat/gone' }) };
  assert.deepEqual(rowFlags(row), ['MISSING:web']);
});

test('rowFlags: same flag on both sides has no side tag; fixed order', () => {
  const row = {
    suffix: 'x',
    web: clean({ branch: 'feat/a', modified: 1, upstream: null, ahead: null, behind: null }),
    api: clean({ branch: 'feat/b', untracked: 1, behind: 2 }),
  };
  assert.deepEqual(rowFlags(row), ['MISMATCH', 'DIRTY', 'UNPUSHED:web', 'BEHIND:api']);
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
  const webOnly = { suffix: 'x', web: clean({ progress: p(1), modified: 1 }), api: clean() };
  assert.deepEqual(rowFlags(webOnly), ['DIRTY:web', 'BLOCKED:web']);
  const both = { suffix: 'x', web: clean({ progress: p(1) }), api: clean({ progress: p(3) }) };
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
  assert.deepEqual(rowFlags({ suffix: 'plan-mobile', web: clean({ branch: 'docs/plan-mobile' }), api: null }), ['OK']);
  assert.deepEqual(rowFlags({ suffix: 'plan-mobile', web: null, api: clean({ branch: 'docs/plan-mobile', ahead: 1 }) }), ['UNPUSHED:api']);
  assert.deepEqual(rowFlags({ suffix: 'plan-x', web: clean({ untracked: 2 }), api: null }), ['DIRTY:web']);
});

test('rowFlags: root and other suffixes still get UNPAIRED', () => {
  assert.deepEqual(rowFlags({ suffix: '', web: clean({ branch: 'develop' }), api: null }), ['UNPAIRED:web']);
  assert.deepEqual(rowFlags({ suffix: 'plan', web: null, api: clean() }), ['UNPAIRED:api']);
  assert.deepEqual(rowFlags({ suffix: 'planner', web: clean(), api: null }), ['UNPAIRED:web']);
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
  const planWebOnly = { suffix: 'plan-x', web: clean({ progress: p(1, 1), modified: 1 }), api: null };
  assert.deepEqual(rowFlags(planWebOnly), ['DIRTY:web', 'BLOCKED:web', 'DECIDE:web']);
  const both = { suffix: 'x', web: clean({ progress: p(1, 1) }), api: clean({ progress: p(2, 2) }) };
  assert.deepEqual(rowFlags(both), ['BLOCKED', 'DECIDE']);
});
```

### `skills/control-session/session-kit.config.example.json`

설치 자리: ~/.claude/skills/control-session/session-kit.config.example.json

```json
{
  "workspace": "C:/work",
  "feRepo": "myapp-web",
  "beRepo": "myapp-api"
}
```

### `skills/work-session/SKILL.md`

설치 자리: ~/.claude/skills/work-session/SKILL.md

````markdown
---
name: work-session
description: 작업 세션 시작·종료 절차 — 짝 워크트리 하나에서 트랙 하나를 맡고, 기록은 자기 진행 파일에만 쓴다. 기획 트랙(plan- 워크트리에서 기획 문서 작성)도 맡는다. 트리거 — "작업 세션 시작", "작업 세션 종료", "트랙 시작", "트랙 마무리", "이 워크트리에서 작업", "기획 트랙", "기획 문서 작성".
---

# 작업 세션

작업 세션은 짝 워크트리 하나에서 트랙 하나만 맡는다.
통합 세션([control-session](../control-session/SKILL.md))이 트랙을 열고, 진행 파일을 모은다.
작업 세션의 기록 자리는 자기 진행 파일 하나다.
폴더 접미사가 `plan-` 으로 시작하면 기획 트랙이다. 아래 「기획 트랙」 절도 따른다.
이름(`<WORKSPACE>` · `<app>-web` · `<app>-api` · `<접미사>`)의 뜻은 control-session 「이름과 설정」 절을 따른다.

## 시작 절차

통합 세션이 herdr 로 연 세션이면, 첫 지시가 「작업 세션 시작」으로 온다.

1. 현황판 스크립트를 1회 실행한다.
   ```
   node ~/.claude/skills/control-session/pair-status.mjs
   ```
   - 스크립트는 control-session 폴더의 것을 그대로 쓴다. 복사하지 않는다.
   - 종료코드가 1 이면, `ERROR:` 줄을 사용자에게 보이고 멈춘다.
   - 왜: FE 메인 세션이 두 레포 상태용 git 명령을 세션당 약 22회 반복했다.
2. 출력에서 자기 폴더의 접미사 행을 찾는다.
   - 접미사는 폴더 이름 `<app>-web-<접미사>` 또는 `<app>-api-<접미사>` 의 끝부분이다.
   - 출력 읽는 법은 control-session 의 「출력 읽는 법」 절을 따른다.
3. 그 행의 플래그를 확인한다.
   - `MISMATCH` 가 있으면, 멈추고 사용자에게 묻는다.
   - `MISSING` 이 있으면, 멈추고 사용자에게 묻는다.
   - 트랙이 두 레포를 고치고 `UNPAIRED` 가 있으면, 멈추고 사용자에게 묻는다.
   - 다른 플래그가 있으면, 사용자에게 알리고 계속한다.
   - 왜(추론): 짝이 어긋난 채로 고치면, 한쪽 레포의 다른 브랜치를 근거로 판단하게 된다.
4. 자기 진행 파일을 읽는다.
   - 자리: 짝의 web 워크트리 `docs/plans/<slug>.progress.md` 다.
   - web 워크트리가 없으면, api 워크트리의 같은 경로를 쓴다.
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
- 기록 거리는 자기 진행 파일에만 쓴다.
  - 공유 메모리(`MEMORY.md` · 이어받기 메모)는 통합 세션이 쓴다.
  - 왜: 측정 중에 다른 세션이 `MEMORY.md` 를 바꿨다.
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
  - 미확인: e2e 가 고정 테스트 데이터를 쓰는지 확인하지 않았으면, 「모르면 1개」가 기본이다.
  - Gradle 데몬을 쓰면, 데몬은 PID 를 지정해서 정리한다. `gradlew --stop` 은 쓰지 않는다.
    - 왜: `gradlew --stop` 은 계정의 데몬을 모두 끈다. 다른 워크트리의 서버까지 내려간다.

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
5. 공유 메모리는 열지 않고 종료한다.
6. 사용자에게 알린다: 「통합 세션이 진행 파일을 모은다.」 진행 파일 경로를 함께 적는다.

완료 기준: 완료 조건마다 충족 여부가 있다. 「종료 요약」에 다음 확인 사항과 문서 갱신 필요 여부가 있다.

이어받기 명령(예: `/handoff`)은 통합 세션용이다. 작업 세션은 이 종료 절차를 쓴다.
왜: 이어받기 명령은 공유 메모리 `MEMORY.md` 인덱스를 고친다.

## 기획 트랙

기획 트랙은 코드를 고치지 않는다. 기획 문서 하나와 진행 파일 하나만 쓴다.
기획 트랙의 결과는 개발 트랙이 쓸 요구사항(R)과 결정(D)이다.
역할: 사용자가 결재한다. 통합 세션이 트랙을 연다. 기획 트랙 세션이 문서를 쓴다.

### 문서 자리

| 기획 범위 | 문서 레포 | 기획 문서 | 워크트리 폴더 |
| - | - | - | - |
| api · web 두 레포 | api | `docs/plans/<주제>.md` | `<app>-api-plan-<주제>` |
| 화면만 | web | `docs/plans/<주제>.md` | `<app>-web-plan-<주제>` |

- 진행 파일은 같은 워크트리의 `docs/plans/<주제>.progress.md` 다.
- 짝 레포 워크트리는 만들지 않는다.
  - 현황판은 `plan-` 접미사 행에 `UNPAIRED` 를 붙이지 않는다(`pair-status.mjs` 의 `isSingleRepoTrack`).
- 레포에 `docs/plans/` 가 없으면, 첫 기획 트랙이 만든다.
  - 레포 문서 목차에 `docs/plans/` 행이 없으면, 종료 요약 「문서 갱신 필요」에 적는다.

### 시작

1. 「시작 절차」 1~3 단계를 한다. 4~6 단계 대신 아래 2~6 단계를 한다.
2. 폴더 이름이 위 표의 꼴인지 확인한다.
   - 꼴이 다르면, 멈추고 사용자에게 묻는다.
   - 기획 범위와 문서 레포가 위 표와 다르면, 멈추고 사용자에게 묻는다.
3. 진행 파일을 연다. 없으면, 템플릿 `~/.claude/skills/work-session/PROGRESS_TEMPLATE.md` 로 만든다.
4. 진행 파일 「메타」 표에 `기획 문서` 행을 더한다.
   - 값은 레포 루트 기준 경로다(예: `docs/plans/<주제>.md`).
5. 기획 문서가 없으면, 틀 `~/.claude/skills/work-session/PLAN_TEMPLATE.md` 로 만든다.
   - 기준줄에 브랜치와 커밋을 적는다. 화면만 다루면 web 만 적는다.
6. 진행 파일 「완료 기준」 절에 아래 세 항목을 쓴다.
   - `- [ ] 기획 문서 결정 표의 모든 D 가 확정이다`
   - `- [ ] 모든 R 에 검증 방법이 있다`
   - `- [ ] 모든 R 이 실행계획의 개발 트랙 하나 이상에 있다`

완료 기준: 진행 파일 메타에 `기획 문서` 행이 있고, 그 경로에 기획 문서가 있다.

### 진행

- 요구사항을 끌어낼 때는 사용자에게 질문을 하나씩 한다. 인터뷰용 명령이 있으면, 사용자에게 안내한다.
  - 사용자 답은 R 행의 `출처` 칸에 날짜와 함께 적는다.
- 화면을 기획하면, 레포의 UI 규칙 문서와 UI 가이드 스킬이 있으면 따른다.
- 이해관계자 공유 문서가 필요하면, 공유 문서용 스킬이 있으면 그것으로 만든다.
  - 기획 문서에는 그 산출물의 경로만 적는다.
- 위 스킬과 규칙 문서의 내용은 기획 문서에 옮겨 적지 않는다. 링크만 적는다.
  - 왜(추론): 옮겨 적으면 원본만 고쳐지고 사본은 낡는다.
- 기획 문서는 간결한 규칙 문체(STE)로 쓴다. 한 문장에 행동 하나를 쓰고, 조건은 문장 앞에 둔다.
- 쓰기 범위는 기획 문서와 진행 파일이다. 코드와 다른 문서는 고치지 않는다.
  - 예외: 「종료」 2단계에서 `<app>-api` 레포 `docs/prd.md` 를 고친다.

### 결정 대기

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

### 종료

기획 문서는 진행 중 초안이다. 확정 R 은 요구사항 정본 `<app>-api` 레포 `docs/prd.md` 로 옮긴다.
근거: 이 구성은 prd.md 를 제품 요구사항의 정본(SSOT)으로 둔다. 정본 자리가 다르면 그 자리로 바꾼다.
prd.md 의 머리 규칙은 고치지 않는다.

1. 기획 문서 결정 표에서 `대기` 인 D 를 센다.
   - 1건 이상이면, 종료 요약 「사용자 결정 필요」에 그 D 번호를 적는다.
   - 1건 이상이면, 2~4 단계를 하지 않는다.
2. 확정 R 을 `<app>-api` 레포 `docs/prd.md` 의 맞는 절로 옮긴다.
   - 문서 레포가 web 이면, prd.md 를 고치지 않는다.
   - 문서 레포가 web 이면, 종료 요약 「문서 갱신 필요」에 옮길 R 번호를 적는다. 3~4 단계는 하지 않는다.
   - 왜(추론): web 기획 트랙은 api 워크트리를 만들지 않는다.
3. 기획 문서 머리에 R 을 옮긴 prd.md 절의 링크를 단다.
   - 링크 경로는 4 단계 뒤의 자리 기준으로 쓴다(`../prd.md`).
4. 기획 문서를 같은 레포 `docs/archive/` 로 옮긴다.
   - 머리에 시점 문서 배너를 단다. 꼴은 그 폴더의 기존 문서를 따른다.
   - 진행 파일 「메타」 표의 `기획 문서` 행을 새 경로로 고친다.
5. 위 「종료 절차」 1~6 단계를 한다.
6. 사용자에게 기획 문서 경로와 진행 파일 경로를 함께 알린다.
7. 커밋 · 푸시 · 병합 요청은 사용자가 한다. 기획 트랙 세션은 커밋하지 않는다.

완료 기준: 대기 D 건수를 보고했다. 사용자에게 두 경로를 알렸다.
대기 D 가 0건이면, 확정 R 이 prd.md 에 있고 기획 문서가 archive 에 있다.

## 파일

| 파일 | 내용 |
| - | - |
| `PROGRESS_TEMPLATE.md` | 진행 파일 틀. 현황판이 「태스크」 표를 센다 |
| `PLAN_TEMPLATE.md` | 기획 문서 틀. R · D · 실행계획 표를 둔다 |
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
| 커밋 정책 | 커밋 안 함 / 태스크마다 커밋 (커밋은 메인이 함 · 서브에이전트는 git 쓰기 안 함 · 푸시는 사용자 지시가 있을 때만) |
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

> 기준: api <브랜치> @<커밋> · web <브랜치> @<커밋> · 작성 <YYYY-MM-DD> · 상태: <기획 중 | 결정 대기 | 확정> — 목적: <이 기획이 정하는 것 한 문장>
>
> **규범 문서다.** 코드가 이 문서와 다르면, 코드의 미이행을 먼저 의심한다.
> 구현에 맞춰 이 문서를 고치지 않는다. 바꿀 때는 근거를 적고 사용자 확인을 받는다.

> **진행 중 초안이다.** 확정 R 은 `<app>-api` 레포 `docs/prd.md` 가 정본(제품 요구사항의 SSOT)이다.

<!-- 작성 규칙(문서를 다 쓰면 이 주석을 지운다)
- 문체는 STE 다. 절차문은 14어절 이하, 설명문은 18어절 이하로 쓴다.
- 화면만 다루는 기획이면, 기준줄에 web 만 적는다.
- 코드가 SSOT 인 값(상수 · 시그니처)은 적지 않는다. 위치(파일 · 심볼)를 적는다.
-->

## 1. 목적

- <이 기획이 끝나면 무엇이 되는가 — 한 문장>
- <누가 쓰는가 — 사용자 유형>

## 2. 범위

| 항목 | 값 |
| - | - |
| 대상 레포 | <api · web / web 만> |
| 대상 화면 · 기능 | <라우트 · 화면 이름 · 엔드포인트> |
| 범위 밖 | <이번에 다루지 않는 것> |
| 관련 문서 | <api `docs/prd.md` 절 · 설계 결정 기록 번호 · web UI 규칙 문서> |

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
| <slug> | <api · web> | <접미사> | <R1 · R3> | <없음> |

- 모든 R 은 개발 트랙 하나 이상에 넣는다. 빠진 R 이 있으면, 이유를 이 절에 적는다.
- 트랙의 완료 기준 명령은 그 트랙 진행 파일 「완료 기준」 절에 쓴다. 이 문서에 옮겨 적지 않는다.

## 7. 확정 뒤 처리

1. 모든 D 가 확정이면, 확정 R 을 `<app>-api` 레포 `docs/prd.md` 로 옮긴다.
2. 이 문서 머리에 R 을 옮긴 prd.md 절의 링크를 단다.
3. 이 문서를 같은 레포 `docs/archive/` 로 옮긴다.

- 절차의 상세는 `work-session` 스킬 「기획 트랙」 「종료」 절이다.

## 이력

- <YYYY-MM-DD> <무엇을 바꿨나> · <사용자 확인 근거>
```

### `snippets/CLAUDE.local.track-proposal.md`

설치 자리: 두 원본 폴더의 CLAUDE.local.md 에 붙인다(설치 5단계)

```markdown
<!--
붙이는 자리: 두 원본 폴더의 CLAUDE.local.md (<WORKSPACE>/<app>-web/CLAUDE.local.md · <WORKSPACE>/<app>-api/CLAUDE.local.md).
붙일 때 할 일:
- <app>-web · <app>-api 를 실제 레포 폴더 이름으로 바꾼다.
- 「api 원본에만」 블록은 <app>-api 쪽 파일에만 넣는다. 이 주석과 블록 표시 줄은 넣지 않는다.
-->
## 트랙 제안 — 커밋이 남는 일을 받을 때

트랙을 열지는 Claude 가 판단해 제안한다. 사용자는 예·아니오만 답한다.

- 적용 창: 원본 폴더 창에만 적용한다.
- 워크트리 창(`<app>-web-*` · `<app>-api-*`)은 이미 트랙 안이다. 적용하지 않는다.
- 원본 폴더 창은 하나만 둔다(통합 세션). 개발 일은 워크트리 폴더에서 창을 연다.
- 적용 일: 레포에 커밋이 남는 일을 받았을 때 적용한다.
- 질문 · 조사 · 메모리 정리 · `~/.claude` 전역 자산 수정에는 적용하지 않는다.

절차:

1. `node ~/.claude/skills/control-session/pair-status.mjs` 를 한 번 돌린다.
2. 진행 중인 다른 트랙이 있으면 트랙 개설을 제안한다.
   - 판정 0: `HERDR_ENV=1` 이면 `herdr agent list` 를 쓴다.
     - 두 레포 폴더(`<app>-web*` · `<app>-api*`)를 cwd 로 둔 다른 세션을 본다.
     - 이 창은 뺀다. `pane_id` 가 `HERDR_PANE_ID` 와 같은 행이다.
     - 그중 `working` 이 있으면 제안한다.
     - 제안 문장에 그 세션 제목(`terminal_title_stripped`)을 넣는다.
     - 예: 「'<세션 제목>' 창이 작업 중이라 트랙으로 여는 편이 좋겠습니다. 열까요?」
   - herdr 가 없으면, 아래 판정 1 · 2 를 쓴다.
   - 판정 1: progress 줄의 doing 이 1 이상이다.
   - 판정 2: 원본 폴더(web · api)에 추적 파일 수정이 있다. 다른 창이 원본을 고치는 중이다.
     - 확인: `git -C <원본> status --porcelain` 에서 `??` 가 아닌 줄을 센다.
     - 이 창이 직접 고친 파일은 세지 않는다.
     - 늘 수정 상태인 로컬 설정 파일이 있으면, 여기에 경로를 적고 세지 않는다.
   - DIRTY 만으로는 제안하지 않는다. 진행 파일이 없는 옛 워크트리는 늘 DIRTY 다.
3. 요구사항이나 결정이 정해지지 않아 인터뷰가 필요하면 기획 트랙을 제안한다.
4. 셋 다 아니면 제안하지 않는다. 지금처럼 원본 창에서 진행한다.

워크트리를 쓰는 일:

- 원본 창에서 경로만 바꿔 워크트리를 고치지 않는다.
- 통합 창이 herdr 로 그 워크트리 세션을 열어 주겠다고 먼저 제안한다.
  - 절차: `control-session` 의 「기존 워크트리에서 작업 세션 열기」.
- 사용자가 이 창에서 하라고 하면, 그 워크트리의 `docs/plans/<slug>.progress.md` 에 진행 행을 둔다.
- 진행 파일이 없으면 `work-session` 의 시작 절차로 만든다.
- 이유: 진행 파일이 없으면 다른 창의 현황에 doing 으로 보이지 않는다.

- 제안은 한 문장으로 한다. 이유와 「열까요?」를 넣는다.
  - 예: 「B 트랙이 진행 중이라 트랙으로 여는 편이 좋겠습니다. 열까요?」
- 사용자가 예라고 하면 `control-session` 의 「트랙 개설」 절차를 따른다.
- 사용자가 아니오라고 하면 원본 창에서 진행한다.
<!-- api 원본에만 — 시작 -->
- 트랙 개설은 web 원본 창(통합 세션)에서 한다. api 창에서는 트랙을 열지 않는다.
- api 원본 창에서 조건에 맞으면 web 원본 창에서 열자고 제안한다.
<!-- api 원본에만 — 끝 -->
- 시험 기간을 정해 둔다(예: 2주). 그때까지 트랙이 한 번도 열리지 않으면 구조를 줄인다.
```

### `snippets/handoff-worktree-branch.md`

설치 자리: 이어받기 명령에 넣는다(설치 6단계, 선택)

```markdown
<!--
붙이는 자리: 이어받기 명령(예: ~/.claude/commands/handoff.md)이 있으면, 그 첫 단계보다 앞.
이어받기 명령이 없으면 이 파일은 쓰지 않는다.
붙일 때 할 일: <app>-web · <app>-api 를 실제 레포 폴더 이름으로 바꾼다. 이 주석은 넣지 않는다.
-->
## 워크트리 분기 — 첫 단계보다 먼저

현재 작업 폴더 경로를 확인한다.

- 현재 작업 폴더 경로에 `\<app>-web-` 또는 `\<app>-api-` 가 들어 있으면, 메모리를 쓰지 않는다.
  - 경로 구분자 `/` 는 `\` 와 같은 뜻으로 본다.
  - 대신 [work-session](../skills/work-session/SKILL.md) 의 「종료 절차」를 따른다.
  - 사용자에게 알린다: 「공유 메모리는 통합 세션(web 원본 폴더)에서 이어받기 명령으로 쓴다.」
  - 그 뒤 멈춘다. 이 명령의 나머지 단계는 하지 않는다.
- 원본 폴더 `<app>-web` · `<app>-api` 와 그 하위 폴더는 이 분기에 해당하지 않는다.
- 그 밖의 폴더이면, 이 명령의 첫 단계부터 그대로 따른다.
- 왜: 공유 메모리는 통합 세션만 쓴다. 측정 중에 다른 세션이 `MEMORY.md` 를 바꿨다.
```

### `snippets/settings.local.hooks.json`

설치 자리: <app>-web/.claude/settings.local.json 에 합친다(설치 7단계, 선택)

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Read|Grep|Glob|Bash|PowerShell|Agent|Task",
        "hooks": [
          {
            "type": "command",
            "command": "node \"<HOME>/.claude/hooks/sibling-read-nudge.cjs\""
          }
        ]
      }
    ]
  }
}
```

### `hooks/sibling-read-nudge.cjs`

설치 자리: ~/.claude/hooks/sibling-read-nudge.cjs (설치 7단계, 선택 · 시험 중)

```js
#!/usr/bin/env node
/**
 * PreToolUse 훅 — 형제 레포(BE 레포) 소스 읽기 위임 상기. 시험 중(효과 판정 전).
 * 배선 = FE 레포 `.claude/settings.local.json` 한 곳(git 무시 파일). 전역 settings 에는 걸지 않는다 —
 * 다른 프로젝트에서는 이 규칙이 오지시가 된다.
 *
 * 동작: 같은 턴(prompt_id)에서 Agent 호출 전에 형제 레포 소스를 읽는 2건째 호출에 additionalContext 한 줄. 턴당 1회.
 *   - 막지 않는다. permissionDecision 없음, 항상 exit 0.
 *   - stdin 에 agent_id 가 있으면 서브에이전트 문맥이라 아무것도 하지 않는다.
 *   - prompt_id 가 없으면 session_id 로 대신한다(세션 전체가 한 턴). 로그에 fallback 으로 남는다.
 * 왜: 실측에서 메인의 형제 레포 소스 본문 읽기 68회 중 60회가 Grep·Bash 였다. Read 만 세면 대부분을 놓친다.
 *   턴 첫 1건은 세지 않는다 — 작은 지점 확인마다 위임을 띄우면 시작 컨텍스트가 곱해진다.
 * 측정: 발화마다 ~/.claude/logs/sibling-read-nudge.log 에 ASCII 한 줄(시각 · session · 턴 키 종류 · 도구 · 경로 앞부분).
 * 재생: node sibling-read-nudge.cjs --replay [--since ISO] [--cutoff ISO] [--detail] <세션.jsonl>...
 *   세션 기록에는 prompt_id 가 없어 사람 프롬프트 경계로 턴을 나눈다. 판정 함수는 훅과 같다.
 * 형제 레포 이름: env SESSION_KIT_BE_REPO, 아니면 설정 파일(env SESSION_KIT_CONFIG, 기본
 *   ~/.claude/skills/control-session/session-kit.config.json)의 beRepo, 아니면 DEFAULT_BE_REPO.
 * 시험 경로 바꾸기: SIBLING_READ_NUDGE_STATE_DIR · SIBLING_READ_NUDGE_LOG.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const THRESHOLD = 2;
const FILE_TOOLS = new Set(['Read', 'Grep', 'Glob']);
const SHELL_TOOLS = new Set(['Bash', 'PowerShell']);
const AGENT_TOOLS = new Set(['Agent', 'Task']);
const DEFAULT_BE_REPO = 'myapp-api';

function beRepoName() {
  if (process.env.SESSION_KIT_BE_REPO) return process.env.SESSION_KIT_BE_REPO;
  const file = process.env.SESSION_KIT_CONFIG
    || path.join(os.homedir(), '.claude', 'skills', 'control-session', 'session-kit.config.json');
  try {
    const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (cfg && typeof cfg.beRepo === 'string' && cfg.beRepo) return cfg.beRepo;
  } catch (e) {
    // 설정 파일이 없거나 깨졌으면 기본값을 쓴다. 훅은 도구 호출을 막지 않는다.
  }
  return DEFAULT_BE_REPO;
}

const BE_REPO = beRepoName();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// 형제 레포 경로 조각. 앞은 경로·인용·대입 경계여야 한다 — `c--work-<repo>/memory` 는 아니다.
const SIBLING = new RegExp(
  '(^|[/\\s"\'=(<`])(' + escapeRe(BE_REPO) + '(?:-[a-z0-9._]+)*)(\\/[^\\s"\'`;&|)<>]*)?(?=[/\\s"\'`;&|)<>]|$)',
  'gi',
);
// 소스가 아닌 영역. 이 아래만 가리키면 세지 않는다.
const NON_SOURCE = /^\/(docs|build|\.harness|\.claude|\.githooks|plugins|evals|logs)(\/|$)|\.md$/i;
const SOURCE_HINT = /(^|[/\s"'=])src\/|\.(java|xml|ya?ml|properties|sql|ddl|kts)\b|\bgraft\s+ask\b/i;
const READ_VERB = /(^|[\s;&|(`$])(cat|head|tail|less|more|awk|grep|egrep|rg|findstr|get-content|gc|select-string|sls|sed)\s|\bgit\b[^;&|\n]*\b(grep|show)\b|\bgraft\s+ask\b/i;
const NOT_READ = /\bglab\s|\bgit\s+(commit|push|merge|rebase|tag)\b|\bsed\s+(-[a-z]*\s+)*-i/i;
const NOISE_TOKEN = /\S*(appdata\/local\/temp|\bbuild\/|\.claude\/projects)\S*/gi;

const MESSAGE =
  '이 턴에서 위임 전에 형제 레포(' + BE_REPO + ') 소스를 2건째 읽고 있다. ' +
  '통합 세션 규칙은 메인이 파일 본문을 읽어야 하는 순간을 위임 시점으로 본다.';

function norm(s) {
  return String(s || '').split('\\').join('/');
}

/** 텍스트 안의 형제 레포 조각들. [{repo, rest}] — rest 는 레포 뒤 경로('' 이면 레포 뿌리). */
function siblingRefs(text) {
  const out = [];
  const s = norm(text);
  SIBLING.lastIndex = 0;
  let m;
  while ((m = SIBLING.exec(s))) out.push({ repo: m[2], rest: m[3] || '' });
  return out;
}

function isSourceRest(rest) {
  return !NON_SOURCE.test(rest);
}

function fileToolTarget(toolName, input) {
  if (toolName === 'Read') return input.file_path;
  if (toolName === 'Grep') return input.path;
  return input.path || input.pattern; // Glob
}

/** 셸 명령이 형제 레포 소스를 읽는가. */
function shellReadsSibling(command) {
  const cmd = norm(command);
  const refs = siblingRefs(cmd);
  if (refs.length === 0 || !refs.some((r) => isSourceRest(r.rest))) return false;
  if (NOT_READ.test(cmd) || !READ_VERB.test(cmd)) return false;
  const gitGrep = cmd.match(/\bgit\b[^;&|\n]*\bgrep\b([^;&|\n]*)/i);
  if (gitGrep) {
    const spec = gitGrep[1].split(/\s--\s/)[1];
    if (spec === undefined || SOURCE_HINT.test(spec)) return true;
  }
  const rest = cmd.replace(NOISE_TOKEN, ' ').replace(/\S*docs\/\S*/gi, ' ');
  return SOURCE_HINT.test(rest);
}

/** 도구 호출의 종류: 'agent' · 'read'(형제 레포 소스 읽기) · 'other'. */
function classify(toolName, toolInput) {
  const input = toolInput || {};
  if (AGENT_TOOLS.has(toolName)) return 'agent';
  if (FILE_TOOLS.has(toolName)) {
    const refs = siblingRefs(fileToolTarget(toolName, input));
    return refs.length > 0 && isSourceRest(refs[refs.length - 1].rest) ? 'read' : 'other';
  }
  if (SHELL_TOOLS.has(toolName)) return shellReadsSibling(input.command) ? 'read' : 'other';
  return 'other';
}

/** 한 호출을 턴 상태에 반영한다. 알림을 낼 차례면 true. */
function step(state, turnKey, kind) {
  if (state.turn !== turnKey) {
    state.turn = turnKey;
    state.agent = false;
    state.reads = 0;
    state.fired = false;
  }
  if (kind === 'agent') {
    state.agent = true;
    return false;
  }
  if (kind !== 'read' || state.agent) return false;
  state.reads += 1;
  if (state.reads >= THRESHOLD && !state.fired) {
    state.fired = true;
    return true;
  }
  return false;
}

function ascii(s, max) {
  return String(s || '').replace(/[^\x20-\x7e]/g, '?').replace(/\t/g, ' ').slice(0, max);
}

function logLine(now, sessionId, turnKind, toolName, toolInput) {
  const input = toolInput || {};
  const text = SHELL_TOOLS.has(toolName) ? input.command : fileToolTarget(toolName, input);
  const ref = siblingRefs(text).find((r) => isSourceRest(r.rest)) || { repo: '', rest: '' };
  return [now, ascii(sessionId, 64), turnKind, toolName, ascii(ref.repo + ref.rest, 100)].join('\t') + '\n';
}

function stateDir() {
  return process.env.SIBLING_READ_NUDGE_STATE_DIR || path.join(os.tmpdir(), 'claude-sibling-read-nudge');
}

function logPath() {
  return process.env.SIBLING_READ_NUDGE_LOG || path.join(os.homedir(), '.claude', 'logs', 'sibling-read-nudge.log');
}

/** 훅 본체. 낼 stdout 문자열(없으면 '')을 돌려준다. */
function runHook(raw, now) {
  let input;
  try {
    input = JSON.parse(raw);
  } catch (e) {
    return '';
  }
  if (!input || typeof input !== 'object' || 'agent_id' in input) return '';
  const kind = classify(input.tool_name, input.tool_input);
  if (kind === 'other') return '';
  const hasPid = typeof input.prompt_id === 'string' && input.prompt_id !== '';
  const turnKey = hasPid ? input.prompt_id : 'session:' + String(input.session_id || 'default');
  const dir = stateDir();
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, String(input.session_id || 'default').replace(/[^\w-]/g, '_') + '.json');
  let state = {};
  try {
    state = JSON.parse(fs.readFileSync(file, 'utf8')) || {};
  } catch (e) {
    state = {};
  }
  const notify = step(state, turnKey, kind);
  fs.writeFileSync(file, JSON.stringify(state));
  if (!notify) return '';
  const lp = logPath();
  fs.mkdirSync(path.dirname(lp), { recursive: true });
  fs.appendFileSync(lp, logLine(now, input.session_id, hasPid ? 'pid' : 'fallback', input.tool_name, input.tool_input));
  const out = JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: MESSAGE } });
  return out.replace(/[\u007f-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + '\n';
}

function textOf(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    if (content.some((x) => x && x.type === 'tool_result')) return null;
    return content.filter((x) => x && x.type === 'text').map((x) => x.text).join('\n');
  }
  return null;
}

function resultChars(content) {
  if (typeof content === 'string') return content.length;
  if (Array.isArray(content)) return content.reduce((a, x) => a + (x && x.type === 'text' ? String(x.text || '').length : 0), 0);
  return 0;
}

/** 메인 세션 기록 한 개에 같은 판정을 다시 돌린다. 턴 = 사람 프롬프트(알림·압축 이어하기 포함) 경계. */
function replayLines(lines, opts) {
  const o = opts || {};
  const r = { reads: 0, readChars: 0, readsPre: 0, fires: 0, readsAfterFire: 0, fireThenAgent: 0, turns: 0, detail: [] };
  const state = {};
  let turn = 0;
  let firedTurn = -1;
  let agentAfterFire = -1;
  const readIds = new Map();
  const seen = new Set();
  for (const line of lines) {
    if (!line.trim()) continue;
    let e;
    try {
      e = JSON.parse(line);
    } catch (err) {
      continue;
    }
    const m = e.message;
    if (!m || typeof m !== 'object' || e.isSidechain) continue;
    if (e.type === 'user') {
      const t = textOf(m.content);
      if (t !== null && !e.isMeta && t.trim() && !/^\s*<system-reminder>[\s\S]*<\/system-reminder>\s*$/.test(t)) {
        turn += 1;
        r.turns += 1;
      } else if (Array.isArray(m.content)) {
        for (const c of m.content) if (c && c.type === 'tool_result' && readIds.has(c.tool_use_id)) r.readChars += resultChars(c.content);
      }
      continue;
    }
    if (e.type !== 'assistant') continue;
    const ts = e.timestamp || '';
    if (o.since && ts < o.since) continue;
    if (o.cutoff && ts > o.cutoff) continue;
    for (const c of m.content || []) {
      if (!c || c.type !== 'tool_use' || seen.has(c.id)) continue;
      seen.add(c.id);
      const kind = classify(c.name, c.input);
      const wasAgent = state.turn === turn && state.agent;
      const fire = step(state, turn, kind);
      if (kind === 'read') {
        r.reads += 1;
        readIds.set(c.id, true);
        if (!wasAgent) r.readsPre += 1;
        if (firedTurn === turn && !fire && !wasAgent) r.readsAfterFire += 1; // 발화 뒤에도 위임 없이 계속 읽은 수
        if (o.detail) r.detail.push({ ts, tool: c.name, input: ascii(JSON.stringify(c.input), 160) });
      }
      if (fire) {
        r.fires += 1;
        firedTurn = turn;
      }
      if (kind === 'agent' && firedTurn === turn && agentAfterFire !== turn) {
        r.fireThenAgent += 1;
        agentAfterFire = turn;
      }
    }
  }
  if (!o.detail) delete r.detail;
  return r;
}

function replayMain(argv) {
  const opts = {};
  const files = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--since') opts.since = argv[++i];
    else if (argv[i] === '--cutoff') opts.cutoff = argv[++i];
    else if (argv[i] === '--detail') opts.detail = true;
    else files.push(argv[i]);
  }
  for (const f of files) {
    const r = replayLines(fs.readFileSync(f, 'utf8').split('\n'), opts);
    process.stdout.write(JSON.stringify(Object.assign({ file: path.basename(f) }, r)) + '\n');
  }
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  if (argv[0] === '--replay') {
    replayMain(argv.slice(1));
  } else {
    try {
      let raw = '';
      try {
        raw = fs.readFileSync(0, 'utf8');
      } catch (e) {
        raw = '';
      }
      const out = raw.trim() ? runHook(raw, new Date().toISOString()) : '';
      if (out) process.stdout.write(out);
    } catch (e) {
      process.stderr.write('[sibling-read-nudge] hook did not run: ' + e.message + ' (tool call is not blocked)\n');
    }
    process.exit(0);
  }
}

module.exports = { THRESHOLD, MESSAGE, BE_REPO, siblingRefs, classify, step, runHook, logLine, replayLines, stateDir, logPath };
```

### `hooks/sibling-read-nudge.test.cjs`

설치 자리: ~/.claude/hooks/sibling-read-nudge.test.cjs (설치 7단계, 선택 · 시험 중)

```js
// node --test sibling-read-nudge.test.cjs
// 변이 시험은 NUDGE_MODULE 로 바꾼 사본을 가리킨다.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

// 시험은 실제 설정 파일을 읽지 않는다. 형제 레포 이름을 고정한다.
process.env.SESSION_KIT_BE_REPO = 'myapp-api';

const MOD = process.env.NUDGE_MODULE || path.join(__dirname, 'sibling-read-nudge.cjs');
const H = require(MOD);

const API_SRC = 'C:\\work\\myapp-api\\src\\main\\java\\com\\example\\app\\service\\OrderService.java';
const read = (p) => ['Read', { file_path: p }];

function run(events) {
  // events: [turnKey, toolName, toolInput] — 알림이 난 위치 목록을 돌려준다
  const state = {};
  const fired = [];
  events.forEach(([turn, tool, input], i) => {
    if (H.step(state, turn, H.classify(tool, input))) fired.push(i);
  });
  return fired;
}

test('형제 레포 이름은 SESSION_KIT_BE_REPO 를 따른다', () => {
  assert.equal(H.BE_REPO, 'myapp-api');
});

test('문구는 원래 뜻의 한글 두 문장과 같다', () => {
  assert.equal(
    H.MESSAGE,
    '이 턴에서 위임 전에 형제 레포(myapp-api) 소스를 2건째 읽고 있다. 통합 세션 규칙은 메인이 파일 본문을 읽어야 하는 순간을 위임 시점으로 본다.',
  );
});

test('턴의 첫 형제 레포 읽기는 조용하고 둘째에 한 번 나고 셋째에는 다시 나지 않는다', () => {
  assert.deepEqual(run([['t1', ...read(API_SRC)], ['t1', ...read(API_SRC)], ['t1', ...read(API_SRC)], ['t1', ...read(API_SRC)]]), [1]);
});

test('Agent 호출 뒤의 읽기는 알림이 없다', () => {
  assert.deepEqual(run([['t1', 'Agent', { prompt: 'x' }], ['t1', ...read(API_SRC)], ['t1', ...read(API_SRC)]]), []);
  assert.deepEqual(run([['t1', ...read(API_SRC)], ['t1', 'Task', {}], ['t1', ...read(API_SRC)], ['t1', ...read(API_SRC)]]), []);
});

test('새 턴이 오면 읽기 수·발화·Agent 표시가 초기화된다', () => {
  assert.deepEqual(
    run([
      ['t1', ...read(API_SRC)], ['t1', ...read(API_SRC)],
      ['t2', ...read(API_SRC)], ['t2', ...read(API_SRC)],
    ]),
    [1, 3],
  );
  assert.deepEqual(run([['t1', 'Agent', {}], ['t2', ...read(API_SRC)], ['t2', ...read(API_SRC)]]), [2]);
  assert.deepEqual(run([['t1', ...read(API_SRC)], ['t2', ...read(API_SRC)]]), []);
});

test('형제 레포가 아닌 호출이 사이에 끼어도 같은 턴의 수는 이어진다', () => {
  assert.deepEqual(run([['t1', ...read(API_SRC)], ['t1', ...read('C:/work/myapp-web/src/a.ts')], ['t1', ...read(API_SRC)]]), [2]);
});

test('FE 경로·다른 프로젝트·형제 레포 메모리 경로는 세지 않는다', () => {
  for (const p of [
    'C:\\work\\myapp-web\\src\\stores\\orderStore.ts',
    'C:/work/myapp-web-mobile/src/main.ts',
    'C:\\work\\other-project\\src\\main\\java\\A.java',
    'C:\\Users\\me\\.claude\\projects\\c--work-myapp-api\\memory\\x.md',
    '/c/x/my-myapp-api/src/A.java',
    '/c/x/myapp-apiary/src/A.java',
  ]) assert.equal(H.classify('Read', { file_path: p }), 'other', p);
  assert.equal(H.classify('Bash', { command: 'grep -rn foo src/main/java' }), 'other');
});

test('형제 레포 문서·설정 밖 영역은 세지 않는다', () => {
  assert.equal(H.classify('Read', { file_path: 'C:/work/myapp-api/docs/domain/order.md' }), 'other');
  assert.equal(H.classify('Grep', { pattern: 'x', path: 'C:\\work\\myapp-api-login\\docs\\adr' }), 'other');
  assert.equal(H.classify('Read', { file_path: 'C:/work/myapp-api/CLAUDE.md' }), 'other');
  assert.equal(H.classify('Read', { file_path: 'C:/work/myapp-api/plugins/myplugin/hooks/x.cjs' }), 'other');
});

test('Read·Grep·Glob 의 형제 레포 소스는 센다', () => {
  assert.equal(H.classify('Read', { file_path: API_SRC }), 'read');
  assert.equal(H.classify('Grep', { pattern: 'x', path: 'C:\\work\\myapp-api-login\\src\\main' }), 'read');
  assert.equal(H.classify('Grep', { pattern: 'x', path: 'C:/work/myapp-api' }), 'read');
  assert.equal(H.classify('Grep', { pattern: 'x', path: 'C:/work/myapp-api/docker/init/01_scheme.sql' }), 'read');
  assert.equal(H.classify('Glob', { pattern: '**/*.java', path: 'C:/work/myapp-api/src' }), 'read');
  assert.equal(H.classify('Glob', { pattern: 'C:/work/myapp-api/src/**/*Mapper.xml' }), 'read');
});

test('경로 표기: 역슬래시·슬래시·대소문자 섞임을 모두 센다', () => {
  assert.equal(H.classify('Read', { file_path: 'C:/work/MYAPP-API/src/Main.java' }), 'read');
  assert.equal(H.classify('Read', { file_path: 'C:\\work\\MyApp-Api-Mfa\\src\\test\\java\\T.java' }), 'read');
  assert.equal(H.classify('Bash', { command: 'sed -n 1,20p /c/work/MyApp-Api-login/src/main/java/A.java' }), 'read');
  assert.equal(H.classify('PowerShell', { command: 'Get-Content C:\\work\\myapp-api\\src\\main\\resources\\application.yml' }), 'read');
});

test('Bash 의 형제 레포 소스 읽기는 센다', () => {
  for (const c of [
    'cd /c/work/myapp-api-login && sed -n 60,80p src/main/java/A.java',
    'W=C:/work/myapp-api-login; grep -rn "x" $W/src/main/java | head',
    'grep -rn "findOrder" ../myapp-api-copy/src/main/java | head -3',
    'cd /c/work/myapp-api && git grep -n "orderId" origin/develop',
    'cd C:/work/myapp-api-login && git grep -n x -- src/main/java',
    'git -C /c/work/myapp-api show origin/develop:src/main/java/A.java',
    'cd /c/work/myapp-api-login && graft ask "global exception handler"',
    'cat C:\\work\\myapp-api\\docker\\init\\01_scheme.sql',
  ]) assert.equal(H.classify('Bash', { command: c }), 'read', c);
});

test('Bash 의 형제 레포 비소스 조작은 세지 않는다', () => {
  for (const c of [
    'cd /c/work/myapp-api-login && git grep -n x -- docs/external-interfaces.md',
    'cd /c/work/myapp-api-login && grep -n "orderNo" docs/external-interfaces.md',
    'cd /c/work/myapp-api-status && glab mr create --title "fix" --description "$(cat d.md)" src/main/java/A.java',
    'cd /c/work/myapp-api-login && cat .harness/review-findings.json; node plugins/myplugin/hooks/risk-check.mjs record',
    'cd /c/work/myapp-api-login && ./gradlew test --tests "*OrderMapper*"',
    'cd /c/work/myapp-api-login/build/test-results/test && head -c 300 TEST-com.x.OrderTest.xml',
    'cd /c/work/myapp-api && head -40 build/test-results/test/TEST-com.x.OrderTest.xml',
    'cd "C:/work/myapp-api" && cat "build/reports/tests/x.xml"',
    'cd /c/work/myapp-api && sed -i "s/a/b/" src/main/java/A.java',
    'cd /c/work/myapp-api && git commit -m "src/main/java/A.java"',
    'ls /c/work/myapp-api/src/main/java',
  ]) assert.equal(H.classify('Bash', { command: c }), 'other', c);
});

test('쓰기(Edit·Write)는 형제 레포 소스여도 세지 않는다', () => {
  assert.equal(H.classify('Edit', { file_path: API_SRC, old_string: 'a', new_string: 'b' }), 'other');
  assert.equal(H.classify('Write', { file_path: API_SRC, content: 'x' }), 'other');
  assert.deepEqual(run([['t1', 'Edit', { file_path: API_SRC }], ['t1', 'Write', { file_path: API_SRC }], ['t1', ...read(API_SRC)]]), []);
});

// ---- 프로세스 경계: stdin → stdout · 로그 · 상태 ----
function tmpEnv() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sibling-nudge-test-'));
  return { dir: d, env: Object.assign({}, process.env, { SIBLING_READ_NUDGE_STATE_DIR: path.join(d, 'state'), SIBLING_READ_NUDGE_LOG: path.join(d, 'logs', 'n.log') }) };
}
function hook(env, payload) {
  return spawnSync(process.execPath, [MOD], { input: typeof payload === 'string' ? payload : JSON.stringify(payload), env, encoding: 'utf8' });
}

test('훅 프로세스: 둘째 읽기에만 additionalContext 를 내고 로그 한 줄(ASCII)을 남긴다', () => {
  const { dir, env } = tmpEnv();
  const base = { session_id: 's-1', prompt_id: 'p-1', hook_event_name: 'PreToolUse', tool_name: 'Grep', tool_input: { pattern: 'x', path: 'C:\\work\\myapp-api-login\\src\\main' } };
  const r1 = hook(env, base);
  assert.equal(r1.status, 0);
  assert.equal(r1.stdout, '');
  const r2 = hook(env, base);
  assert.equal(r2.status, 0);
  assert.match(r2.stdout, /^[\x00-\x7f]*$/);
  const o = JSON.parse(r2.stdout);
  assert.equal(o.hookSpecificOutput.hookEventName, 'PreToolUse');
  assert.equal(o.hookSpecificOutput.additionalContext, H.MESSAGE);
  assert.equal('permissionDecision' in o.hookSpecificOutput, false);
  const r3 = hook(env, base);
  assert.equal(r3.stdout, '');
  const log = fs.readFileSync(path.join(dir, 'logs', 'n.log'), 'utf8');
  const lines = log.trim().split('\n');
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^[\x20-\x7e\t]+$/);
  const cols = lines[0].split('\t');
  assert.deepEqual(cols.slice(1, 4), ['s-1', 'pid', 'Grep']);
  assert.equal(cols[4], 'myapp-api-login/src/main');
});

test('훅 프로세스: 같은 세션이라도 prompt_id 가 바뀌면 새 턴으로 센다', () => {
  const { env } = tmpEnv();
  const p = (pid) => ({ session_id: 's-4', prompt_id: pid, tool_name: 'Read', tool_input: { file_path: API_SRC } });
  assert.equal(hook(env, p('p-1')).stdout, '');
  assert.equal(hook(env, p('p-2')).stdout, '');
  assert.notEqual(hook(env, p('p-2')).stdout, '');
});

test('훅 프로세스: 서브에이전트 입력(agent_id)은 세지도 내지도 않는다', () => {
  const { dir, env } = tmpEnv();
  const p = { session_id: 's-2', prompt_id: 'p-1', agent_id: 'a1', tool_name: 'Read', tool_input: { file_path: API_SRC } };
  assert.equal(hook(env, p).stdout, '');
  assert.equal(hook(env, p).stdout, '');
  assert.equal(fs.existsSync(path.join(dir, 'state', 's-2.json')), false);
});

test('훅 프로세스: prompt_id 가 없으면 session_id 로 대신하고 로그에 fallback 으로 남긴다', () => {
  const { dir, env } = tmpEnv();
  const p = { session_id: 's-3', tool_name: 'Read', tool_input: { file_path: API_SRC } };
  hook(env, p);
  const r = hook(env, p);
  assert.notEqual(r.stdout, '');
  assert.equal(fs.readFileSync(path.join(dir, 'logs', 'n.log'), 'utf8').split('\t')[2], 'fallback');
});

test('훅 프로세스: 깨진 입력과 빈 입력은 조용히 exit 0', () => {
  const { env } = tmpEnv();
  for (const raw of ['{not json', '', 'null', '[]']) {
    const r = hook(env, raw);
    assert.equal(r.status, 0, raw);
    assert.equal(r.stdout, '', raw);
  }
});

test('훅 프로세스: 설정 파일의 beRepo 를 읽는다(env 가 없을 때)', () => {
  const { dir, env } = tmpEnv();
  const cfg = path.join(dir, 'session-kit.config.json');
  fs.writeFileSync(cfg, JSON.stringify({ beRepo: 'shop-server' }));
  const e = Object.assign({}, env, { SESSION_KIT_CONFIG: cfg });
  delete e.SESSION_KIT_BE_REPO;
  const p = { session_id: 's-5', prompt_id: 'p-1', tool_name: 'Read', tool_input: { file_path: 'C:/work/shop-server/src/A.java' } };
  assert.equal(hook(e, p).stdout, '');
  const o = JSON.parse(hook(e, p).stdout);
  assert.match(o.hookSpecificOutput.additionalContext, /\(shop-server\)/);
});

// ---- 재생: 같은 판정을 세션 기록에 ----
test('재생: 턴 경계·위임 전후·발화 뒤 Agent 를 센다', () => {
  const u = (text) => JSON.stringify({ type: 'user', message: { role: 'user', content: text } });
  const a = (ts, id, name, input) => JSON.stringify({ type: 'assistant', timestamp: ts, message: { content: [{ type: 'tool_use', id, name, input }] } });
  const res = (id, s) => JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: s }] } });
  const lines = [
    u('질문 1'),
    a('2026-11-01T00:00:01Z', 'r1', 'Read', { file_path: API_SRC }), res('r1', 'abc'),
    a('2026-11-01T00:00:02Z', 'r2', 'Read', { file_path: API_SRC }), res('r2', 'de'),
    a('2026-11-01T00:00:03Z', 'r3', 'Read', { file_path: API_SRC }),
    a('2026-11-01T00:00:04Z', 'g1', 'Agent', { prompt: 'x' }),
    a('2026-11-01T00:00:05Z', 'r4', 'Read', { file_path: API_SRC }),
    u('<system-reminder>x</system-reminder>'),
    u('질문 2'),
    a('2026-11-02T00:00:01Z', 'r5', 'Read', { file_path: API_SRC }),
  ];
  const r = H.replayLines(lines, {});
  assert.deepEqual(
    { reads: r.reads, readsPre: r.readsPre, fires: r.fires, readsAfterFire: r.readsAfterFire, fireThenAgent: r.fireThenAgent, turns: r.turns, readChars: r.readChars },
    { reads: 5, readsPre: 4, fires: 1, readsAfterFire: 1, fireThenAgent: 1, turns: 2, readChars: 5 },
  );
  const cut = H.replayLines(lines, { cutoff: '2026-11-01T23:59:59Z' });
  assert.equal(cut.reads, 4);
  const since = H.replayLines(lines, { since: '2026-11-02T00:00:00Z' });
  assert.equal(since.reads, 1);
});
```
