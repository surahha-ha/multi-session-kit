# 기본 브랜치 병합 절차 — work-session 딸린 파일

병합의 범위와 조건 A · B 는 [SKILL.md](SKILL.md) 「기본 브랜치 병합」에, 자리표시의 뜻은 「이름과 설정」에 있다.
아래 「절차」는 조건을 채웠을 때와 사용자가 승인했을 때가 같다.

## 등급 명령

설정 `riskCommand` 의 명령이다. 값이 없거나 `null` 이면, 이 절을 건너뛰고 사용자에게 병합 여부를 묻는다.

1. 그 레포의 워크트리 루트에서 실행한다. 출력을 파이프로 넘기지 않는다.
   ```bash
   <riskCommand 값> "origin/<기본 브랜치>..origin/<브랜치>"
   ```
2. 종료코드가 0 이고, 출력 줄 수가 아래 커밋 수와 같은지 확인한다. 다르거나 0줄이면, 멈추고 사용자에게 보고한다.
   ```bash
   git rev-list --no-merges --count "origin/<기본 브랜치>..origin/<브랜치>"
   ```

명령은 커밋마다 `sha 등급 판정` 한 줄을 낸다. 등급은 `low` · `medium` · `high` 다.

| 판정 값 | 뜻 |
| - | - |
| `pass` · `fail` | 리뷰 기록의 판정이다. `fail` 이면, 트레일러가 있어도 `fail` 이다 |
| `trailer-pass` | 리뷰 기록이 없고, 커밋 메시지에 `Reviewed: pass` 트레일러가 있다 |
| `none` | 리뷰 기록과 트레일러가 모두 없다 |

- 함정: 「리뷰 안 된 커밋 0건」은 「전부 pass」가 아니다. `fail` 커밋도 「리뷰됨」으로 세는 도구가 있다.

## 절차

GitLab 기준이다. GitHub 를 쓰면, 5 ~ 8 단계를 아래 「GitHub 절차」로 바꾼다.
레포가 둘 이상인 트랙이면, 모든 레포의 1 ~ 3 단계를 먼저 하고 한 번만 묻는다. 그다음 레포마다 4 단계부터 한다.

1. `git fetch origin` 을 한다.
2. 로컬 브랜치와 `origin/<브랜치>` 가 같은 커밋인지 확인한다. 다르면, 멈추고 사용자에게 묻는다. 같으면, 그 sha 를 적어 둔다.
3. 열린 질문과 등급을 확인한다. 사용자에게 물을 것을 모아 한 번만 묻는다.
   1. `decide.mjs export` 를 1회 돌린다. 표시 구역의 `- Q` 줄이 열린 질문이다.
      - 줄 끝이 `(사용자의 답을 기다림)` 이면, 사용자에게 물을 질문이다. 그 밖은 상대 질문이다.
      - 기획 트랙이면, 상대 질문이 하나라도 있을 때도 멈춘다. [PLAN_TRACK.md](PLAN_TRACK.md) 「종료」 1 단계를 따른다.
      - 기획 트랙이면, `git status --short` 도 본다. 진행 파일이나 기획 문서가 나오면, 사용자에게 커밋 · 푸시를 부탁한다. 그다음 1 단계부터 다시 한다.
   2. 위 「등급 명령」을 돌리고, SKILL.md 「기본 브랜치 병합」의 표로 물을지 정한다.
   3. 물을 것이 있으면, 아래를 한 메시지로 묻는다.
      - 사용자에게 물을 열린 질문.
      - 병합 승인. 등급 명령의 결과 줄을 함께 보인다. 묻기 전에 `ask` 로 적는다. 기획 트랙이면, 적지 않는다.
      - 4 단계의 진행 파일 커밋 · 푸시. 기획 트랙이면, 뺀다.
   4. 답은 질문마다 `answer` 로 적는다. 병합하지 말라는 답도 적고 멈춘다.
   5. 사용자에게 물은 질문이 남았으면, 병합하지 않는다. 상대 질문만 남았으면, 계속하고 10 단계에서 보고한다.
4. 진행 파일을 커밋하고 푸시한다. 따로 묻지 않는다. 기획 트랙이면, 건너뛴다.
   1. 3 단계에서 답을 적었으면, `decide.mjs export` 를 다시 돌린다. 이 레포에 바뀐 진행 파일이 없으면, 2 ~ 6 을 건너뛴다.
   2. 「완료 기준」의 `결과` 칸과 「종료 요약」을 채웠는지 확인한다.
   3. 진행 파일 경로만 지정해 커밋한다. 다른 파일을 함께 넣지 않는다.
      ```bash
      git add -- docs/plans/<slug>.progress.md
      git commit -m "<메시지>" -- docs/plans/<slug>.progress.md
      git push origin <브랜치>
      ```
   4. 2 단계의 sha 뒤에 진행 파일만 바뀌었는지 확인한다. 다른 파일이 있으면, 멈추고 사용자에게 보고한다.
      ```bash
      git fetch origin
      git diff --name-only <2 단계의 sha> origin/<브랜치>
      ```
   5. `origin/<브랜치>` 의 새 sha 를 적어 둔다.
   6. 등급 명령이 있으면, 다시 실행해 새 커밋도 판정한다. 병합 승인을 받았으면, 새 커밋에 `fail` 이 없을 때 계속한다. 그 밖에 다시 물어야 하면, 3 단계의 3 부터 한다.
5. MR 을 만든다. 호스트와 프로젝트 id 는 설정 `gitlab` 의 값이다.
   ```bash
   GITLAB_HOST=<gitlab host> glab api -X POST "projects/<프로젝트 id>/merge_requests" \
     -f source_branch=<브랜치> -f target_branch=<기본 브랜치> -f title="<제목>" -f remove_source_branch=true
   ```
6. 응답의 `iid` 를 적는다. `merge_status` 가 `can_be_merged` 가 아니면, 멈추고 사용자에게 보고한다.
7. 마지막으로 적어 둔 sha 로 병합한다. 왜 `sha` 인가: 확인한 뒤 누가 푸시하면, 병합이 거절된다.
   ```bash
   GITLAB_HOST=<gitlab host> glab api -X PUT "projects/<프로젝트 id>/merge_requests/<iid>/merge?sha=<sha>"
   ```
   - `glab mr merge` 를 쓰지 않는다. 왜: 오래된 GitLab 판에서 거짓 권한 오류를 냈다.
8. 응답의 `"state":"merged"` 와 `merge_commit_sha` 를 확인한다. `merged` 가 아니면, 멈추고 응답 원문을 보고한다.
9. `git fetch origin` 뒤 기본 브랜치 포함을 확인한다. 종료코드가 0 이 아니면, 멈추고 사용자에게 보고한다.
   ```bash
   git merge-base --is-ancestor <merge_commit_sha> origin/<기본 브랜치>; echo $?
   ```
10. 사용자에게 보고한다.
    - 항목: MR 번호 · 병합 커밋 · `is-ancestor` 종료코드 · 충족한 조건(A · B · 사용자 승인) · 남은 상대 질문.
    - low 가 아니고 판정이 `none` 인데 병합한 커밋도 적는다.
    - 상대 질문이 남았으면, 병합해도 트랙은 닫지 못한다고 알린다.

완료 기준: 병합했으면, 보고에 위 항목이 모두 있다. 멈췄으면, 보고에 멈춘 단계와 응답 원문이 있다.

## GitHub 절차

위 「절차」의 5 ~ 8 단계를 아래로 바꾼다. 미확인: 이 키트는 GitHub 판을 실행하지 않았다.

1. PR 을 만든다. `<owner>/<repo>` 는 설정 `github` 의 값이다.
   ```bash
   gh api -X POST "repos/<owner>/<repo>/pulls" \
     -f head=<브랜치> -f base=<기본 브랜치> -f title="<제목>"
   ```
2. 응답의 `number` 를 적는다. PR 을 다시 읽어 `mergeable` 을 본다.
   ```bash
   gh api "repos/<owner>/<repo>/pulls/<번호>"
   ```
   - `null` 이면, 아직 계산 중이다. 잠시 뒤 다시 읽는다. `false` 이면, 멈추고 사용자에게 보고한다.
3. 마지막으로 적어 둔 sha 로 병합한다. `-X PUT` 을 꼭 준다. 왜: `-f` 가 있으면 기본 메서드가 POST 다.
   ```bash
   gh api -X PUT "repos/<owner>/<repo>/pulls/<번호>/merge" -f sha=<sha>
   ```
4. 응답의 `"merged": true` 를 확인한다. 응답의 `sha` 가 병합 커밋이다. 「절차」 9 단계에 쓴다.
   - 오류 응답이면, 멈추고 응답 원문을 보고한다. 409 는 PR head 가 `sha` 와 다르다는 뜻이다.
   - 병합 전 PR 의 `merge_commit_sha` 는 시험 병합 커밋이다. 병합 커밋으로 쓰지 않는다.
