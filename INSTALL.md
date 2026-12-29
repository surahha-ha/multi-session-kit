# 설치 절차

이 절차는 Claude 가 따라 한다. 사람이 따라 해도 된다.
파일 원본은 이 저장소의 파일이다. `SESSION-KIT.md` 만 받았으면, 그 안의 「파일 본문」 절 코드 블록을 쓴다.
이 절차는 레포가 web · api 둘인 작업공간을 예로 쓴다. 레포가 셋 이상이면, 짝 레포에 하는 단계를 레포마다 되풀이한다.

## 0. 전제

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

## 1. 이름을 정한다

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

## 2. 기존 파일을 백업한다

1. 아래 「3. 파일을 복사한다」 표의 대상 경로를 하나씩 확인한다.
2. 같은 이름의 파일이 있으면, `~/.claude/backups/session-kit-<YYYYMMDD>/` 로 복사한다.
3. 아래 파일이 있으면, 같은 폴더로 복사한다.
   - 설정 파일 `~/.claude/session-kit/config.json`.
   - v1 의 설정 파일 `~/.claude/skills/control-session/session-kit.config.json`.
   - 원본 폴더마다 있는 `CLAUDE.local.md` 와 `.claude/settings.local.json`.
4. 백업한 파일 목록을 사용자에게 알린다.

## 3. 파일을 복사한다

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

## 4. 설정 파일을 만든다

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

### 알림 훅을 건다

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

### 옛 설정에서 옮긴다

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

## 5. CLAUDE.local.md 에 트랙 제안 절을 넣는다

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

## 6. (선택) 이어받기 명령에 워크트리 분기를 넣는다

이어받기 명령(예: `~/.claude/commands/handoff.md`)이 없으면, 이 단계를 건너뛴다.

1. `snippets/handoff-worktree-branch.md` 의 `<app>-web` · `<app>-api` 를 1단계 값으로 바꾼다.
2. 머리 주석은 빼고, 그 절을 이어받기 명령의 첫 단계 앞에 넣는다.

## 7. (선택) graft 를 쓰면 무시 목록을 더한다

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

### (선택) 교정 기록 파일을 만든다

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

## 8. 동작을 확인한다

1. 사용자가 `<WORKSPACE>/<app>-web` 에서 새 Claude Code 세션을 연다.
2. 사용자가 「세션 현황」이라고 입력한다.
3. 결과를 판정한다.
   - control-session 스킬이 불리고, 「내 차례」와 플래그 행 표나 `OK` 개수가 나오면 통과다.
   - 스킬이 불리지 않으면, `~/.claude/skills/control-session/SKILL.md` 자리와 머리(`name`)를 확인한다.
4. 워크트리 폴더에서 연 세션에 「작업 세션 시작」을 입력하면, work-session 스킬이 불린다.
5. 작업공간 안의 아무 창에서 `/pair-status` 를 입력하면, 현황 보고가 나온다.
   - 커맨드가 없다고 나오면, `~/.claude/commands/pair-status.md` 자리를 확인한다.

## 9. 되돌린다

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

## 이 레포에 커밋할 때 — 유출 검사를 켠다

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
