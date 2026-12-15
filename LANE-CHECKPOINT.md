# LANE-CHECKPOINT

状態: 完了

## 済
- 作業ツリー確認: ブランチ `lane/acro-record-partial-failure`、起点 `main 32d1698`。
- リポジトリ構成とテスト作法 (`tests/README.md`, `node tests/smoke.mjs`) を確認。
- 点検対象を列挙: setlog 復元、sampler pad 復元、library 行の描画/参照、複数ファイルの library drop、metadata import、auto-mix の連続ロード。内部メンテナンスの bgScan と単発手動ロードは対象外理由を REPORT に記録。
- library render/load、library drop、metadata import、continuous auto-mix の部分失敗伝播を是正。
- 回帰テストを `tests/smoke.mjs` に追加。
- 最終検証: `CDP_URL=http://127.0.0.1:9222 node tests/smoke.mjs` で 110/110 assertions 合格、pageErrors 0/0。`git diff --check` 合格。
- REPORT.md 作成。
- 実装・レポート・チェックポイントをコミット。

## 是正前プローブ記録
- metadata import: 入力行5件のうち適用1件でも `imported 1 record` のみ。null/scalar の不正行は件数も理由も出ない。
- library 複数 drop: 3件中1件の保存失敗を注入すると `added 2 tracks to library`。失敗した1件は示されない。
- library render: `cues` が scalar の1レコードがあると `(t.cues || []).filter is not a function` で行一覧全体が描画されない。
- auto-mix continuous load: 先頭候補が decode 不能でも `autoNext` が `true` を返し、`Auto-load: <bad>` を成功表示。後続の正常候補は試されない。
- sampler pad restore: 不正 pad は復元されず、正常 sibling は復元される（既存テスト済み）。変更なし。
- setlog restore: 不正 entry は捨てられ、正常 entry 2件だけ復元される。全体停止や誤った成功件数表示はなし。変更なし。

## 残り
- なし。
