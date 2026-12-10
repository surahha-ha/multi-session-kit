# 설치 절차

이 절차는 Claude 가 따라 한다. 사람이 따라 해도 된다.
파일 원본은 이 저장소의 파일이다. `SESSION-KIT.md` 만 받았으면, 그 안의 「파일 본문」 절 코드 블록을 쓴다.

## 0. 전제

| 도구 | 필수 | 확인 명령 |
| - | - | - |
| Claude Code | 예 | `claude --version` |
| git | 예 | `git --version` |
| Node.js | 예 | `node --version` (검증은 v24 에서 했다) |
| herdr | 아니오 | `herdr --version`. 없으면 작업 세션 창을 사람이 연다 |
| glab | 아니오 | `glab --version`. GitLab 을 쓸 때만 필요하다. 없으면 현황 칸의 MR 칸이 `?` 다. GitHub 는 도구 없이 Node 로 읽는다 |
| graft | 아니오 | `graft --version`. 없으면 graft 단계를 건너뛴다 |

- FE 레포와 BE 레포가 같은 폴더 아래에 형제로 있어야 한다.
- 워크트리도 같은 폴더에 `<레포 이름>-<접미사>` 꼴로 만든다.
- 왜: 현황판은 폴더 이름의 끝부분(접미사)으로 짝을 맺는다.

## 1. 이름을 정한다

1. 사용자에게 아래 세 값을 묻는다.
2. 답을 받으면, 이 절차의 자리표시를 그 값으로 읽는다.

| 자리표시 | 뜻 | 예 |
| - | - | - |
| `<WORKSPACE>` | 두 레포가 있는 폴더의 절대 경로 | `C:/work` · `/home/me/work` |
| `<app>-web` | FE 레포 폴더 이름 | `myapp-web` |
| `<app>-api` | BE 레포 폴더 이름 | `myapp-api` |

- 레포 이름이 `-web` · `-api` 로 끝나지 않아도 된다. 설정 값이 레포 폴더 이름과 같으면 된다.
- `<HOME>` 은 사용자 홈 폴더의 절대 경로다. 슬래시(`/`)로 쓴다.

## 2. 기존 파일을 백업한다

1. 아래 「3. 파일을 복사한다」 표의 대상 경로를 하나씩 확인한다.
2. 같은 이름의 파일이 있으면, `~/.claude/backups/session-kit-<YYYYMMDD>/` 로 복사한다.
3. 두 원본 폴더의 `CLAUDE.local.md` 와 `.claude/settings.local.json` 도 같은 폴더로 복사한다.
4. 백업한 파일 목록을 사용자에게 알린다.

## 3. 파일을 복사한다

| 키트 파일 | 대상 경로 | 필수 |
| - | - | - |
| `skills/control-session/SKILL.md` | `~/.claude/skills/control-session/SKILL.md` | 예 |
| `skills/control-session/pair-status.mjs` | `~/.claude/skills/control-session/pair-status.mjs` | 예 |
| `skills/control-session/pair-status.test.mjs` | `~/.claude/skills/control-session/pair-status.test.mjs` | 예 |
| `skills/control-session/session-kit.config.example.json` | `~/.claude/skills/control-session/session-kit.config.example.json` | 예 |
| `skills/control-session/track-board.mjs` | `~/.claude/skills/control-session/track-board.mjs` | 예 |
| `skills/control-session/track-board.test.mjs` | `~/.claude/skills/control-session/track-board.test.mjs` | 예 |
| `skills/control-session/find-cwd.ps1` | `~/.claude/skills/control-session/find-cwd.ps1` | 아니오(Windows 만) |
| `skills/work-session/SKILL.md` | `~/.claude/skills/work-session/SKILL.md` | 예 |
| `skills/work-session/PROGRESS_TEMPLATE.md` | `~/.claude/skills/work-session/PROGRESS_TEMPLATE.md` | 예 |
| `skills/work-session/PLAN_TEMPLATE.md` | `~/.claude/skills/work-session/PLAN_TEMPLATE.md` | 예 |
| `commands/pair-status.md` | `~/.claude/commands/pair-status.md` | 예 |
| `commands/track-board.md` | `~/.claude/commands/track-board.md` | 아니오(herdr 를 쓸 때) |
| `hooks/sibling-read-nudge.cjs` | `~/.claude/hooks/sibling-read-nudge.cjs` | 아니오(7단계) |
| `hooks/sibling-read-nudge.test.cjs` | `~/.claude/hooks/sibling-read-nudge.test.cjs` | 아니오(7단계) |

- 같은 이름의 커맨드가 `~/.claude/commands/` 에 이미 있으면, 덮어쓰기 전에 사용자에게 묻는다.
- 파일은 UTF-8(BOM 없음)로 쓴다.
- `find-cwd.ps1` 은 ASCII 그대로 둔다. 왜: Windows PowerShell 5.1 은 BOM 없는 `.ps1` 을 ANSI 로 읽는다.
- 한글이 든 파일은 셸 리다이렉션으로 쓰지 않는다. 파일 쓰기 도구로 쓴다.
- 왜: 셸에 따라 한글이 다른 인코딩으로 저장된다.

## 4. 설정 파일을 만든다

1. `~/.claude/skills/control-session/session-kit.config.json` 을 만든다.
2. 1단계 값으로 아래 꼴을 채운다.
   ```json
   {
     "workspace": "<WORKSPACE>",
     "feRepo": "<app>-web",
     "beRepo": "<app>-api",
     "baseBranch": "develop"
   }
   ```
   - `baseBranch` 는 작업 브랜치가 병합되는 브랜치다. 없으면 `develop` 이다.
   - GitLab 을 쓰고 현황 칸의 MR 칸을 보려면, 사용자에게 GitLab 호스트와 두 프로젝트 id 를 묻는다. 그 값으로 `gitlab` 키를 더한다.
     ```json
     "gitlab": { "host": "<gitlab 호스트>", "projects": { "web": <FE 프로젝트 id>, "api": <BE 프로젝트 id> } }
     ```
   - 프로젝트 id 자리에 URL 인코딩한 경로(예: `"group%2Fmyapp-web"`)를 써도 된다.
   - `glab` 은 그 호스트에 로그인돼 있어야 한다(`glab auth status`).
   - GitHub 를 쓰고 현황 칸의 MR 칸을 보려면, 사용자에게 두 레포의 `<owner>/<repo>` 를 묻는다. 그 값으로 `github` 키를 더한다.
     ```json
     "github": { "repos": { "web": "<owner>/<FE 레포>", "api": "<owner>/<BE 레포>" } }
     ```
   - `gitlab` 과 `github` 는 함께 적지 않는다. 함께 적으면 현황 칸이 `ERROR: settings` 로 끝난다.
   - 비공개 레포이면, 환경 변수 `GITHUB_TOKEN` 에 읽기 권한 토큰을 둔다. 공개 레포는 토큰 없이 읽힌다.
   - 토큰 값은 설정 파일과 대화에 적지 않는다. 사용자가 환경 변수로 직접 넣는다.
3. 현황판을 1회 실행한다.
   ```
   node ~/.claude/skills/control-session/pair-status.mjs
   ```
4. 결과를 판정한다.
   - 종료코드 0 이고 첫 줄이 `pair status` 로 시작하면, 통과다.
   - 종료코드 1 이면, `ERROR:` 줄을 읽고 경로와 이름을 고친다.
5. 테스트를 1회 실행한다.
   ```
   node --test ~/.claude/skills/control-session/pair-status.test.mjs ~/.claude/skills/control-session/track-board.test.mjs
   ```
   - 종료코드 0 이고 `fail 0` 이면, 통과다.
   - 출력을 파이프로 넘기지 않는다. 종료코드가 가려진다.
   - `pair-status.test.mjs` 의 한 테스트는 임시 폴더에 git 레포를 만들어 스크립트를 실행한다. 원격이나 네트워크는 쓰지 않는다.
6. 현황 칸을 1회 실행한다.
   ```
   node ~/.claude/skills/control-session/track-board.mjs
   ```
   - 종료코드 0 이고 첫 줄이 `track-board` 로 시작하면, 통과다.
   - `gitlab` 키를 넣었는데 MR 칸이 모두 `?` 이고 머리 줄에 `FAILED` 가 있으면, `glab` 로그인과 프로젝트 id 를 확인한다.
   - `github` 키를 넣었는데 머리 줄에 `FAILED` 가 있으면, `<owner>/<repo>` 철자를 확인한다. 비공개 레포이면 `GITHUB_TOKEN` 을 확인한다.

- 환경 변수 `SESSION_KIT_WORKSPACE` · `SESSION_KIT_FE_REPO` · `SESSION_KIT_BE_REPO` 는 설정 파일보다 앞선다.
- 설정 파일을 다른 자리에 두려면, `SESSION_KIT_CONFIG` 에 그 경로를 준다.

## 5. CLAUDE.local.md 에 트랙 제안 절을 넣는다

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

## 6. (선택) 이어받기 명령에 워크트리 분기를 넣는다

이어받기 명령(예: `~/.claude/commands/handoff.md`)이 없으면, 이 단계를 건너뛴다.

1. `snippets/handoff-worktree-branch.md` 의 `<app>-web` · `<app>-api` 를 1단계 값으로 바꾼다.
2. 머리 주석은 빼고, 그 절을 이어받기 명령의 첫 단계 앞에 넣는다.

## 7. (선택, 시험 중) 위임 상기 훅을 건다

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

## 8. (선택) graft 를 쓰면 무시 목록을 더한다

graft 를 쓰지 않으면, 이 단계를 건너뛴다.

1. 두 원본 레포에서 `.git/info/exclude` 를 연다.
2. 아래 두 줄이 없으면 더한다.
   ```
   /.mcp.json
   /.claude/skills/graft/
   ```
- 이 파일은 모든 워크트리가 함께 쓴다. 레포마다 한 번만 한다.
- 워크트리마다 하는 stamp 복사는 control-session 「트랙 개설」 6단계가 한다.

## 9. 동작을 확인한다

1. 사용자가 `<WORKSPACE>/<app>-web` 에서 새 Claude Code 세션을 연다.
2. 사용자가 「세션 현황」이라고 입력한다.
3. 결과를 판정한다.
   - control-session 스킬이 불리고, 플래그 행 표나 `OK` 개수가 나오면 통과다.
   - 스킬이 불리지 않으면, `~/.claude/skills/control-session/SKILL.md` 자리와 머리(`name`)를 확인한다.
4. 워크트리 폴더에서 연 세션에 「작업 세션 시작」을 입력하면, work-session 스킬이 불린다.
5. 아무 창에서 `/pair-status` 를 입력하면, 현황 보고가 나온다.
   - 커맨드가 없다고 나오면, `~/.claude/commands/pair-status.md` 자리를 확인한다.

## 10. 되돌린다

1. 3단계에서 복사한 파일(스킬 · 커맨드 · 훅)과 4단계 설정 파일을 지운다.
   - 현황 칸이 떠 있으면, 먼저 그 칸에서 Ctrl+C 로 끈다.
2. 2단계 백업이 있으면, 원래 자리로 복사한다.
3. 두 `CLAUDE.local.md` 에서 `## 트랙 제안` 절을 지운다.
4. 6단계를 했으면, 이어받기 명령에서 「워크트리 분기」 절을 지운다.
5. 7단계를 했으면, `settings.local.json` 에서 훅 항목을 지운다.
6. 5 · 8단계에서 `.git/info/exclude` 에 더한 줄을 지운다.
7. 새 세션을 열어 「세션 현황」에 스킬이 불리지 않는지 확인한다.

- 이 절차는 워크트리 · 브랜치 · 진행 파일을 지우지 않는다. 그것들은 사용자가 정한다.
