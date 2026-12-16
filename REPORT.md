# REPORT — acro-record-partial-failure

## 概要

複数レコードをまとめて読む経路で、1件の不正レコードが全体停止・黙った欠落・部分的適用の無表示になっていないかを点検した。library render/load、library drop、metadata import、continuous auto-mix の4系統で伝播不良を確認したため是正し、回帰テストを `tests/smoke.mjs` に固定した。保存形式、データ形式、看板・仕様、版数は変更していない。既に是正済みの setlog 復元と sampler pad 復元は触っていない。

## 対象経路と部分失敗時の挙動

| 経路 | 是正前の観測・点検 | 是正後の挙動 |
| --- | --- | --- |
| library 行の一括描画 (`renderLibrary`) | `cues` が scalar の1レコードがあると `(t.cues || []).filter is not a function` で行一覧全体が描画されなかった。さらにコード点検では、検索語があるとき `name` が非文字列の1レコードで filter 全体が落ち得ること、`updated_at` が非数値だと順序計算を汚すことが分かった。 | 不正な `cues` は空配列扱い、非文字列 `name` は検索対象外、非 finite `updated_at` は 0 扱い。正常行と不正行の両方が描画され、検索も正常行へ適用される。 |
| library レコードの復元ロード (`Library.loadInto` → `Deck.load`) | `cues` が配列でないレコードを読むと deck 側でも scalar を信頼し得た。`key` は object なら中身の Camelot/name 整合を見ず、後続の transpose/harmonic 計算へ不正な値が残り得た。 | `cues` は配列のときだけ要素単位で sanitize し、非配列なら8個の未設定 cue へ落とす。`key` は num/letter/name が Camelot 対応へ一致するときだけ復元し、不正・不整合なら `null` に落とす。音声そのものは引き続きロードする。 |
| library 複数ファイル drop | 3件中1件の保存失敗を注入すると `added 2 tracks to library` だけが出て、失敗1件は示されなかった。また `_mutate` が失敗を飲み込む既存設計では、保存失敗を外側の `catch` だけでは検出できなかった。 | `addFromFile` が id を返さなかった場合も失敗件数へ数える。実際の `Library.put` 失敗注入で、正常2件は保存され、状態表示は `added 2 of 3 tracks to library · 1 failed` になる。 |
| metadata import | 入力行5件のうち適用1件でも `imported 1 record` のみで、null/scalar の不正行、マッチしない行、適用可能フィールドのない行は件数も理由も出なかった。書込失敗も成功件数と区別できなかった。 | 不正行、音声未所持の行、書込失敗をそれぞれ件数表示する。適用可能フィールドのないマッチ行は imported へ数えず invalid として報告する。最終プローブでは正常1件だけ適用され、`imported 1 record · skipped 4 invalid records · 1 without matching audio · 1 record write failed` になった。 |
| continuous auto-mix の連続ロード (`autoNext`) | 先頭候補が decode 不能でも `autoNext` が `true` を返し、`Auto-load: <bad>` を成功表示した。後続の正常候補は試されなかった。 | `Deck.load` が成功=`true`、失敗=`false`、新しい load/eject への横取り=`null` を返す。decode 不能候補は除外して次候補へ進み、成功表示に `skipped N unloadable` を残す。全候補が失敗なら `false` と `No next track available — N failed to load.` を返す。 |
| setlog 復元 | 不正 entry は捨てられ、正常 entry 2件だけ復元された。全体停止や誤った成功件数表示はなかった。 | 既に是正済みのため変更なし。既存回帰 `setLogDropsWrongShapes` が合格。 |
| sampler pad 復元 | 不正 pad は復元されず、正常 sibling は復元された。全体停止はなかった。 | 既に是正済みのため変更なし。既存回帰 `padsRestoreIsolatesBad` / `padsRestoreGoodIntact` / `padsRestoreNormalizesTrim` が合格。 |

## 点検したが是正対象にしなかった経路

- `bgScan`: library 行を順に decode/analyze する内部メンテナンスで、レコードごとの `try/catch` があり、decode 不能行は `_scanned` へ進む。ユーザーへ成功件数を約束する読み込み経路ではないため変更しなかった。
- library 行の手動ロード、‹ › stepper、deck への単一ファイル drop: 複数レコードを自動でまとめて取り込む経路ではなく、選んだ1件の decode 失敗は deck 状態表示へ出る。今回の「まとめて読み込む」対象から外した。
- metadata export / setlist export: 一括読み出しだが、不正データを mixer 状態へ適用する経路ではないため対象外とした。

## 変更内容と根拠

- `index.html`
  - `Deck.load` の結果を `true` / `false` / `null` に揃え、呼び出し側が「成功」「このレコードの失敗」「新しい操作への中断」を区別できるようにした。
  - 復元 meta の `cues` を配列限定にし、`key` を Camelot num/letter/name の整合まで検証するようにした。既存の consumer-side sanitize 方針（ADR-0367/0373）と同じく、不正フィールドだけを落とし、正常な音声や他フィールドまで巻き込まない。
  - `renderLibrary` の row read をレコード単位で寛容にし、1行の malformed 値が全行描画や検索を止めないようにした。
  - `autoNext` が unloadable 候補を明示的に skip し、次候補を試し、最終表示でも失敗件数を残すようにした。
  - library drop で `addFromFile` の返り id を見て、`_mutate` が失敗を吸収した場合も件数へ反映するようにした。
  - import で invalid/unmatched/write failure を分けて数え、`Library.tag` が実際に書けたかを boolean で返すようにした。`_mutate` の連鎖自体は変えていない。
- `tests/smoke.mjs`
  - 上記各経路の回帰を追加した。drop/import の書込失敗は `Library.put` へ選択的に失敗を注入し、外側だけの mock では通らない `_mutate` 吸収経路も実測する。

## テスト結果

実行コマンド:

```sh
CDP_URL=http://127.0.0.1:9222 node tests/smoke.mjs
```

最終結果:

- 全走: 110/110 assertions 合格、pageErrors 0/0。
- 本レーン直接の確認 assertion は 13件あり、すべて合格:
  - `setLogDropsWrongShapes`
  - `padsRestoreIsolatesBad`
  - `padsRestoreGoodIntact`
  - `padsRestoreNormalizesTrim`
  - `libraryRenderIsolatesBadCues`
  - `libraryRenderFilterIsolatesBadName`
  - `libraryLoadIgnoresBadCues`
  - `libraryLoadIgnoresBadKey`
  - `libraryLoadDropsInconsistentKey`
  - `libraryDropReportsPartialFailure`
  - `importReportsPartialFailure`
  - `autoNextSkipsUnloadable`
  - `autoNextReportsAllUnloadable`

このリポジトリの正規テストは単体の smoke gate で、対象テストだけを独立実行する仕組みはない。上記13件は同じ全走内の対象 assertion として確認した。`git diff --check` も合格した。

## 未検証事項

- 実ブラウザ上での手動 UI 操作、パッケージ済み Electron shell、長時間の実運用は未検証。検証は headless Chromium + synthetic WAV/Blob の smoke gate。
- quota exceeded や private-mode IndexedDB そのものは再現していない。`Library.put` への選択的失敗注入で、失敗が件数表示へ伝わることを確認したにとどまる。
- 大容量・多形式の実音声ファイル群に対する drop/import 性能は未検証。
- 是正前の挙動は本レーン前回区切りのプローブ結果（`LANE-CHECKPOINT.md` に記録）を引き継いだ。最終コードでは是正後の挙動のみを実行確認した。

## ループへの還元

- 仮説は一部確证された: すべての経路がレコード単位で表面化していたわけではなく、library render、library drop、metadata import、continuous auto-mix で黙った欠落/成功誤表示/全体停止があった。
- `_mutate` は ADR-0310 どおり失敗を吸収して連鎖を守るため、バッチ呼び出し側は `catch` だけでは個別失敗を検出できない。今後のレーンでは、戻り値の sentinel（id の有無、boolean）まで見る必要がある。
- `addFromFile` 自体を差し替えるプローブでは `_mutate` 内の失敗伝播を測れない。ストア失敗のプローブは `Library.put` など内側へ選択注入するのが有効。
- レコード単位の修復では「全体 fail-fast」ではなく「不正フィールド/不正レコードだけ落とし、正常レコードは同じ扱いにする」がこのリポジトリの既存契約と整合する。

## 選ばなかった案と理由

- `_mutate` を rejection 型へ全面的に変える案: write chain を壊さず連続実行する既存設計（ADR-0310）を広く変え、fire-and-forget 呼び出しに unhandled rejection を招く恐れがあったため。今回は返り値で成否を拾う局所修正に留めた。
- setlog 復元と sampler pad 復元へ通知を追加する案: 既に是正済みで、レーン指示も既存是正経路に触れないことだったため。既存回帰の合格確認に留めた。
- 不正レコードでバッチ全体を中止する案: 正常レコードまで失われ、既存の per-record validation 契約へ反するため。
- 行ごとの詳細エラー一覧 UI を足す案: 今回必要なのは失敗の表面化と件数の一致であって、新しい UI/仕様面を増やす必要性までは確認できなかったため。既存の deck status へ集約した。
