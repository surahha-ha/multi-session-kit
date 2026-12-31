# 설치 절차

이 절차는 Claude 가 따라 한다. 사람이 따라 해도 된다.
이 키트는 Claude Code 플러그인이다. 설치하면 스킬 두 개 · 커맨드 두 개 · 알림 훅이 함께 들어온다.
이 절차는 레포가 web · api 둘인 작업공간을 예로 쓴다. 레포가 셋 이상이면, 짝 레포에 하는 단계를 레포마다 되풀이한다.

| 하려는 일 | 읽을 절 |
| - | - |
| 처음 설치한다 | 0~10 단계를 차례로 한다 |
| 파일을 복사해 설치했던 환경이나 v1 을 바꾼다 | 0~10 단계를 차례로 한다. 4단계가 「옛 설치에서 옮긴다」로 보낸다 |
| 새 판을 받는다 | 「갱신한다」 |
| 지운다 | 「되돌린다」 |

## 0. 전제

| 도구 | 필수 | 확인 명령 |
| - | - | - |
| Claude Code | 예 | `claude --version` (검증은 2.1.358, Windows 에서 했다) |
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

1. 백업 폴더 `~/.claude/backups/session-kit-<YYYYMMDD>/` 를 만든다.
2. 아래 파일이 있으면, 백업 폴더로 복사한다. 이름이 겹치면, 레포 이름으로 하위 폴더를 나눈다.
   - 설정 파일 `~/.claude/session-kit/config.json`.
   - `~/.claude/settings.json`.
   - 원본 폴더마다 있는 `CLAUDE.local.md` 와 `.claude/settings.local.json`.
3. 아래 옛 복사본이 있으면, 같은 폴더로 복사한다. 폴더는 통째로 복사한다.
   - `~/.claude/skills/control-session/` 과 `~/.claude/skills/work-session/`. v1 의 설정 파일도 이 안에 있다.
   - `~/.claude/commands/pair-status.md` 와 `~/.claude/commands/track-board.md`.
   - v1 의 훅 파일 `~/.claude/hooks/sibling-read-nudge.cjs` 와 `sibling-read-nudge.test.cjs`.
4. 백업한 파일 목록을 사용자에게 알린다.

## 3. 플러그인을 설치한다

1. 아래 두 명령을 차례로 돌린다.
   ```
   claude plugin marketplace add surahha-ha/multi-session-kit
   claude plugin install session-kit@multi-session-kit
   ```
   - 자동 모드에서 Claude 가 이 명령을 돌리지 못하면, 사용자에게 명령을 보인다. 사용자가 터미널에서 돌린다.
   - 기본 브랜치가 아닌 브랜치를 쓰려면, 첫 명령의 주소 뒤에 `#<브랜치>` 를 붙인다.
2. `claude plugin list` 를 돌린다.
   - `session-kit@multi-session-kit` 이 켜진 상태로 있으면, 통과다.

- 위 명령은 모든 폴더의 창에 설치한다. `~/.claude/settings.json` 의 `enabledPlugins` 에 적힌다.
- 한 폴더의 창에서만 쓰려면, 그 폴더에서 두 번째 명령에 `--scope local` 을 붙인다.
  - 그 폴더의 `.claude/settings.local.json` 에만 적힌다.
  - Windows 에서는 워크트리마다 한 번 한다. 새 트랙의 워크트리에서도 한다.
  - 왜: 원본 폴더에만 설치했을 때, 워크트리에서는 플러그인이 꺼져 있었다(2.1.358, Windows).
- 지금 열린 창에는 스킬이 없을 수 있다. 아래 확인은 새로 연 창에서 한다.

이 절차의 `snippets/` 와 `skills/` 는 이 저장소의 폴더다. 저장소를 클론하지 않았으면, 설치된 폴더에서 연다.

- `claude plugin list --json` 을 돌린다. `session-kit@multi-session-kit` 항목의 `installPath` 가 설치된 폴더다.
- 그 폴더의 파일은 읽기만 한다. 고치지 않는다. 왜: 갱신하면 새 폴더를 쓴다.

## 4. 설정 파일을 만든다

v1 을 쓰고 있었으면, 아래 「v1 설정을 옮긴다」 표에서 옛 값의 새 자리를 찾는다.

- 파일은 UTF-8(BOM 없음)로 쓴다.
- 한글이 든 파일은 셸 리다이렉션으로 쓰지 않는다. 파일 쓰기 도구로 쓴다.
  - 왜: 셸에 따라 한글이 다른 인코딩으로 저장된다.

1. `~/.claude/session-kit/config.json` 을 만든다. 폴더가 없으면, 먼저 만든다. 플러그인 폴더에는 두지 않는다.
   - 파일이 이미 있으면, `workspaces` 에 항목 하나를 더한다. 다른 항목은 고치지 않는다.
   - 같은 작업공간의 항목이 이미 있으면, 그 항목을 그대로 쓴다. 2 · 3 을 건너뛴다.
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
   | `boardPort` | 작업 보드의 주소가 쓰는 포트를 바꾼다. 없으면 47610 이다 | `board.mjs` |
   | `homeRepo` | 진행 파일을 `repos` 의 첫 레포가 아닌 레포에 둔다 | 세션(Claude) |
   | `riskCommand` | 병합 전에 커밋 위험도를 판정하는 명령이 있다 | 세션(Claude) |

   - `deployBranches` 는 브랜치 이름 목록이다. 예: `["stage", "production"]`.
   - `boardPort` 는 1024 부터 65526 까지의 정수다. 쓰는 중인 번호이면, 다음 번호를 9번까지 본다.
     - 작업공간이 둘 이상이면, 10 이상 떨어진 번호를 하나씩 적는다. 왜: 주소가 띄운 순서에 따라 바뀌지 않는다.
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
4. 2단계에서 옛 복사본이나 v1 의 파일을 백업했으면, 여기서 「옛 설치에서 옮긴다」 절을 한다. 그다음 5 로 간다.
   - `~/.claude/settings.json` 에 `new-decisions.mjs` 를 부르는 훅이 있을 때도 한다.
5. 사용자가 `<WORKSPACE>/<app>-web` 에서 새 창을 열고 `/session-kit:pair-status` 를 부른다.
   - 레포가 없는 작업공간이면, `<WORKSPACE>` 에서 연다.
   - `<WORKSPACE>` 밖의 창이면, 작업공간 이름을 함께 말한다.
6. 스크립트 출력으로 결과를 판정한다.
   - 첫 줄이 `내 차례` 로 시작하고 `ERROR:` 줄이 없으면, 통과다. 그 아래에 `pair status` 줄이 있다.
   - `repos` 가 `[]` 이면, `pair status` 줄 대신 `레포 없음` 줄이 있다.
   - `ERROR:` 줄이 있으면, 그 줄을 읽고 경로와 이름을 고친다.
     - 첫 줄이 `내 차례` 로 시작하면, `ERROR:` 줄의 쪽만 실패했다. 그 레포의 폴더 이름을 확인한다.
     - 첫 줄이 `ERROR:` 이면, 설정이 틀렸거나 지금 폴더가 작업공간 밖이다.
   - 커맨드가 없다고 나오면, 3단계의 `claude plugin list` 를 그 폴더에서 다시 본다.
7. herdr 를 쓰면, 사용자가 herdr 안의 창에서 `/session-kit:track-board` 를 부른다.
   - 새 탭의 첫 줄이 `track-board` 로 시작하면, 통과다.
   - `repos` 가 `[]` 이고 트랙이 없으면, 탭이 열리지 않는다. `레포 없음` 줄이 통과다.
   - `gitlab` 키를 넣었는데 머리 줄에 `FAILED` 가 있으면, `glab` 로그인과 프로젝트 id 를 확인한다.
   - `github` 키를 넣었는데 머리 줄에 `FAILED` 가 있으면, `<owner>/<repo>` 철자를 확인한다. 비공개 레포이면 `GITHUB_TOKEN` 을 확인한다.
   - 이 커맨드는 Windows 에서만 돈다. 다른 OS 이면, [TRACK_BOARD.md](skills/control-session/TRACK_BOARD.md) 「직접 실행 · 끄기」를 따른다.
8. 사용자가 `<WORKSPACE>` 안의 창에서 `/session-kit:board` 를 부른다.
   - 답에 나온 파일을 브라우저로 연다. 제목이 「작업 보드」이고 머리에 갱신 시각이 있으면, 통과다.
   - herdr 를 쓰면, 답에 나온 주소도 연다. 창 옆에 버튼이 있으면, 통과다.
   - Windows 의 herdr 이면, 「작업 보드」 탭도 생긴다. 그 탭을 닫지 않는다. 닫으면, 보드가 멈춘다.

- 설정 파일을 다른 자리에 두려면, 환경 변수 `SESSION_KIT_CONFIG` 에 그 경로를 준다.
  - 모든 트랙의 결정 기록과 워크트리 없는 트랙의 진행 파일은 설정 파일 옆 `<작업공간>/tracks/` 에 있다. 그 폴더도 함께 옮긴다.

## 5. 알림 훅을 확인한다

이 훅은 다른 창이 적은 질문과 결정을 그 트랙의 창에 알린다. 창에 입력이 있을 때 한 번 알린다.
훅은 플러그인이 건다. `settings.json` 에 손으로 적지 않는다. 왜: 두 곳에 있으면 훅이 두 번 돈다.

1. 사용자가 트랙의 워크트리 폴더에서 새 창을 열고 한 번 입력한다.
   - 워크트리가 아직 없으면, 이 단계를 미룬다. 첫 트랙을 연 뒤에 한다.
2. 설정 파일 옆 `<작업공간>/seen/` 을 본다.
   - 새 파일에 `"how":"start"` 가 든 줄이 있으면, 통과다.
   - 파일이 없으면, `claude --debug` 로 창을 다시 열고 한 번 입력한다. `~/.claude/debug/<세션 id>.txt` 에서 훅의 오류를 읽는다.

- 설치 전에 열린 창에는 훅이 없을 수 있다. 그 창을 다시 연다.

## 6. CLAUDE.local.md 에 트랙 제안 절을 넣는다

파일을 쓰는 규칙은 4단계 머리와 같다(UTF-8, 셸 리다이렉션 금지).

1. `snippets/CLAUDE.local.track-proposal.md` 를 연다.
2. `<app>-web` · `<app>-api` 를 1단계 값으로 바꾼다. 레포 수가 다르면, 파일 머리 주석대로 이름을 빼거나 더한다.
3. 파일 머리 주석은 빼고, `## 트랙 제안` 절을 `<WORKSPACE>/<app>-web/CLAUDE.local.md` 끝에 붙인다.
   - 「api 원본에만」 블록은 이 파일에 넣지 않는다.
   - `## 트랙 제안` 절이 이미 있으면, 새 절로 바꾼다. 사용자가 고친 줄이 있으면, 바꾸기 전에 묻는다.
4. 같은 절을 `<WORKSPACE>/<app>-api/CLAUDE.local.md` 끝에 붙인다.
   - 「api 원본에만」 블록의 두 줄을 넣는다. 블록 표시 주석은 뺀다.
   - 레포가 셋 이상이면, 나머지 레포마다 이 단계를 되풀이한다.
5. 파일이 없으면, 새로 만든다.
6. 각 레포에서 `git check-ignore CLAUDE.local.md` 를 실행한다.
   - 종료코드가 0 이 아니면, `.git/info/exclude` 에 `/CLAUDE.local.md` 줄을 더한다.
   - 왜: 이 파일은 개인 설정이다. 팀 레포에 커밋하지 않는다.

## 7. (선택) 이어받기 명령에 워크트리 분기를 넣는다

이어받기 명령(예: `~/.claude/commands/handoff.md`)이 없으면, 이 단계를 건너뛴다.

1. `snippets/handoff-worktree-branch.md` 의 `<app>-web` · `<app>-api` 를 1단계 값으로 바꾼다.
   - 저장소의 파일은 고치지 않는다. 붙여 넣을 글에서만 바꾼다.
2. 머리 주석은 빼고, 그 절을 이어받기 명령의 첫 단계 앞에 넣는다.
   - 「워크트리 분기」 절이 이미 있으면, 새 절로 바꾼다.

## 8. (선택) graft 를 쓰면 무시 목록을 더한다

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

## 9. (선택) 교정 기록 파일을 만든다

교정 기록은 사용자가 Claude 의 「확인 없이 넘김」을 바로잡은 일을 모은 파일이다.
쓰지 않으면, 이 단계를 건너뛴다. 파일이 없으면, 세션은 이 기록을 하지 않는다.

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

## 10. 동작을 확인한다

1. 사용자가 `<WORKSPACE>/<app>-web` 에서 새 Claude Code 세션을 연다.
2. 사용자가 「세션 현황」이라고 입력한다.
3. 결과를 판정한다.
   - `session-kit:control-session` 스킬이 불리고, 「내 차례」와 플래그 행 표나 `OK` 개수가 나오면 통과다.
   - 스킬이 불리지 않으면, 그 폴더에서 `claude plugin list` 를 돌린다. `session-kit@multi-session-kit` 이 켜져 있는지 확인한다.
4. 워크트리 폴더에서 연 세션에 「작업 세션 시작」을 입력하면, `session-kit:work-session` 스킬이 불린다.
   - 워크트리가 아직 없으면, 첫 트랙을 연 뒤에 확인한다.

## 갱신한다

1. 아래 두 명령을 차례로 돌린다.
   ```
   claude plugin marketplace update multi-session-kit
   claude plugin update session-kit@multi-session-kit
   ```
   - 첫 명령을 빼지 않는다. 왜: 두 번째 명령만 돌렸을 때, 새 커밋이 있는데도 「이미 최신」이라고 답했다(2.1.358).
   - `--scope local` 로 설치했으면, 두 번째 명령을 설치한 폴더마다 돌린다.
     - 왜: 두 폴더에 설치했을 때, 명령을 돌린 폴더만 새 판이 됐다(2.1.358).
2. 열린 창을 다시 열거나, 그 창에서 `/reload-plugins` 를 부른다.
3. 현황 칸이 떠 있으면, 그 칸에서 Ctrl+C 로 끈다. 그다음 `/session-kit:track-board` 로 다시 띄운다.
   - 왜: 떠 있는 칸은 옛 판의 스크립트를 계속 돌린다.
4. 작업 보드를 다시 띄운다. `/session-kit:board` 를 부른다.
   - 먼저 「작업 보드」 탭을 닫는다. 왜: 옛 판의 보드가 계속 돈다.
   - 탭이 없으면, 띄운 창에서 그 백그라운드 실행을 끝낸다. 그 창을 다시 열었으면, 옛 보드는 이미 멈췄다.

- 이 marketplace 의 자동 갱신은 기본으로 꺼져 있다. 새 판이 필요할 때 위 명령을 돌린다.
- 설정 파일과 결정 기록은 그대로다. 갱신은 `~/.claude/session-kit/` 을 건드리지 않는다.

## 옛 설치에서 옮긴다

파일을 `~/.claude` 에 복사해 설치했던 환경에서만 한다. 4단계의 4 에서 이 절로 온다. 끝나면, 4단계의 5 로 돌아간다.
시작하기 전에 두 가지를 확인한다.

- 2단계의 백업이 있다.
- 플러그인이 설치됐다(3단계의 2).

### 옛 복사본을 지운다

1. `~/.claude/settings.json` 의 `hooks.UserPromptSubmit` 에서 알림 훅 항목만 지운다.
   - `~/.claude/skills/control-session/new-decisions.mjs` 를 부르는 항목이다. 없으면, 이 단계를 건너뛴다.
   - 왜 지우나: 플러그인의 훅과 함께 있으면, 두 번 돈다.
   - 왜 먼저 하나: 파일을 먼저 지우면, 남은 훅 항목이 없는 파일을 부른다.
   - 자동 모드에서 Claude 가 이 파일을 고치지 못하면, 사용자에게 지울 항목을 보인다.
2. 현황 칸이 떠 있으면, 그 칸에서 Ctrl+C 로 끈다.
3. 아래 옛 복사본이 이 키트의 파일이 맞는지 하나씩 열어 본다.
   - `~/.claude/skills/control-session/`
   - `~/.claude/skills/work-session/`
   - `~/.claude/commands/pair-status.md`
   - `~/.claude/commands/track-board.md`
   - 이 키트의 파일이 아니면, 지우지 않고 사용자에게 묻는다. 폴더에 이 키트에 없는 파일이 섞여 있을 때도 묻는다.
   - `control-session/session-kit.config.json` 은 v1 의 설정 파일이다. 아래 「v1 설정을 옮긴다」를 먼저 한다.
4. 맞으면, 그 폴더와 파일을 지운다.
   - 왜: 남기면 같은 호출어에 스킬이 두 벌 뜬다.
5. 옛 조각을 새 조각으로 바꾼다. `CLAUDE.local.md` 는 6단계, 이어받기 명령은 7단계에서 한다.
   - 왜: 옛 조각은 방금 지운 폴더의 스크립트를 부른다.
6. 이미 열린 창을 다시 연다. 이 절차를 따르는 창은 10단계를 마친 뒤에 연다.

### v1 설정을 옮긴다

v1 을 쓰던 환경에서만 한다. 스크립트는 옛 꼴을 읽지 않는다. 옛 꼴을 만나면, 새 꼴을 알리고 실패한다.

| v1 | 새 자리 |
| - | - |
| 파일 `~/.claude/skills/control-session/session-kit.config.json` | 파일 `~/.claude/session-kit/config.json` |
| `workspace` | 작업공간 항목의 `root` |
| `feRepo` | `repos` 항목 `{ "name": "<옛 값>", "side": "web" }` |
| `beRepo` | `repos` 항목 `{ "name": "<옛 값>", "side": "api" }` |
| `baseBranch` · `gitlab` · `github` | 작업공간 항목 안. 값은 그대로다 |
| 환경 변수 `SESSION_KIT_WORKSPACE` · `SESSION_KIT_FE_REPO` · `SESSION_KIT_BE_REPO` | 없다. 값을 위 세 키의 새 자리로 옮긴다 |

1. 새 설정 파일이 위 표와 맞는지 확인한다. 아직 없으면, 4단계의 1~3 으로 만든다.
2. 셸 설정에서 옛 환경 변수 3개를 지운다.
   - `SESSION_KIT_CONFIG` 를 쓰고 있었으면, 그 파일도 새 꼴로 고친다.
3. 옛 설정 파일을 지운다. 백업에 그 파일이 있는지 먼저 확인한다.
4. v1 의 위임 상기 훅(`sibling-read-nudge`)을 걸었으면, 훅을 뺀다. 이 훅은 효과가 없어 키트에서 지웠다.
   1. 관제 창을 여는 레포의 `.claude/settings.local.json` 에서 그 훅 항목을 지운다.
   2. `~/.claude/hooks/sibling-read-nudge.cjs` 와 `sibling-read-nudge.test.cjs` 를 지운다.
   - 왜: 파일을 먼저 지우면, 남은 훅 항목이 없는 파일을 부른다.

## 되돌린다

1. 현황 칸이 떠 있으면, 그 칸에서 Ctrl+C 로 끈다. 작업 보드가 돌면, 「작업 보드」 탭을 닫는다. 탭이 없으면, 띄운 창에서 그 백그라운드 실행을 끝낸다.
2. 플러그인을 지운다. 알림 훅은 플러그인이 걸었으므로 따로 지우지 않는다.
   ```
   claude plugin uninstall session-kit@multi-session-kit
   claude plugin marketplace remove multi-session-kit
   ```
   - `--scope local` 로 설치했으면, 설치한 폴더마다 첫 명령에 `--scope local` 을 붙여 돌린다. 그다음 두 번째 명령을 돌린다.
   - 자동 모드에서 Claude 가 이 명령을 돌리지 못하면, 사용자에게 명령을 보인다.
3. 4단계의 설정 파일을 지운다. 플러그인을 지워도 이 파일은 남는다.
   - 설정 파일에 다른 작업공간이 있으면, 이번에 더한 항목만 지운다.
   - `~/.claude/session-kit/denylist.txt` 는 지우지 않는다. 아래 유출 검사가 쓴다.
   - `~/.claude/session-kit/<작업공간>/tracks/` 는 지우지 않는다. 모든 트랙의 결정 기록과 협의 · 단발 트랙의 진행 파일이 있다.
   - `~/.claude/session-kit/<작업공간>/seen/` 은 지워도 된다. 알림 훅이 창마다 본 기록을 적은 파일이다.
   - `~/.claude/session-kit/<작업공간>/` 의 `board.html` · `board-state.json` · `board-actions.jsonl` · `board-main.json` · `board.lock` 은 지워도 된다. 작업 보드가 만든 파일이다.
4. 원본 폴더마다 `CLAUDE.local.md` 에서 `## 트랙 제안` 절을 지운다.
5. 7단계를 했으면, 이어받기 명령에서 「워크트리 분기」 절을 지운다.
6. 6 · 8단계에서 `.git/info/exclude` 에 더한 줄을 지운다.
7. 새 세션을 열어 「세션 현황」에 스킬이 불리지 않는지 확인한다.
8. 설치하기 전의 꼴로 돌아가려면, 2단계 백업에서 필요한 파일을 원래 자리로 복사한다.
   - `~/.claude/settings.json` 은 복사하지 않는다. 왜: 백업한 뒤에 바꾼 다른 설정이 사라진다.
   - 옛 복사본은 파일 복사 설치로 돌아갈 때만 복사한다. 그때는 7 의 확인과 달리 스킬이 다시 불린다.
   - 옛 복사본을 되살렸으면, 백업한 `settings.json` 에서 알림 훅 항목만 옮겨 적는다.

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
