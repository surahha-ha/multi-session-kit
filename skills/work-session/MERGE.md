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
