# 작업 현황 칸 — control-session 딸린 파일

[SKILL.md](SKILL.md) 의 「딸린 파일」 표가 이 파일을 부른다. 「출력 읽는 법」과 「이름과 설정」은 SKILL.md 에 있다.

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
- 작업공간에 레포도 트랙도 없으면, `레포 없음 (작업공간 <이름>)` 한 줄을 쓰고 끝난다. 종료코드는 0 이다.
  - 레포가 없어도 워크트리가 없는 트랙이 있으면, 표를 쓴다.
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
  - 맞는 파일이 여럿이고 값이 서로 다르면, 그 값은 `?` 다.
  - `종류` 가 없으면, 접미사로 정한다. `plan-` 은 기획, `test-` 는 시험, 그 밖은 코드다.
- `same` 칸: `Y` = 브랜치 이름이 모두 같다. `N` = 다른 이름이 있다. `-` = 비교할 브랜치가 둘이 안 된다(한쪽 없음 · detached).
- 추적 안 됨 건수는 git 기본 모드로 센다. 새 폴더 하나는 1건이다. 커밋 전인 진행 파일도 센다.
- ahead/behind 는 로컬에 있는 upstream ref 와 비교한 값이다. `no-up` 이면 upstream 이 없다. `gone` 이면 그 ref 가 사라졌다. `-` 이면 detached 다.
- 한쪽이 없으면 그 줄은 `-` 다. 폴더가 사라졌으면 `<브랜치> MISSING` 이다.
- `unparsed` 의 까닭은 셋이다. 스크립트는 실패하지 않는다.
  - 절 · 표 · `상태` 칸이 없다.
  - 칸 수가 머리줄과 다르다.
  - 상태가 네 단어 밖이다.
- 파일 이름의 ASCII 밖 글자는 `?` 로 쓴다.
- 플래그 순서는 SKILL.md 「플래그 코드」 표의 순서로 고정이다. 정의는 `FLAG_ORDER` · `sideFlags` · `rowFlags` 에 있다.

## 알려진 한계

- MR 원천을 읽지 못하거나 설정 `gitlab` · `github` 가 없으면, MR 칸은 `?` 다. 상태는 git 만으로 정한다.
  - 그래서 squash 로 병합한 브랜치가 `푸시됨` 으로 보일 수 있다.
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
