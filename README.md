# MonoLog Personal Collection OS

個人の本・映画・音楽・ゲームなどを記録し、検索できるコレクションOSのMVPです。

## 技術構成

- Next.js App Router / TypeScript / Tailwind CSS
- Supabase Auth、Postgres、Storage、RLS
- Zodによる入力検証

## ローカル起動

1. Supabaseプロジェクトを作成し、SQL EditorまたはSupabase CLIで`supabase/migrations/20260813000100_create_items.sql`を適用します。
2. `.env.example`を`.env.local`へコピーし、SupabaseのProject URLとPublishable keyを設定します。
3. 依存関係をインストールして起動します。

```bash
npm ci
npm run dev
```

Supabase Authでメール確認を有効にする場合は、メール内リンクのリダイレクト先に`http://localhost:3000/auth/callback`を追加してください。本番ではデプロイ先URLも追加します。

## 検証コマンド

```bash
npm run check    # 型検査・lint・単体テスト（反復用）
npm run verify   # check + 本番ビルド（提出前・CI用）

# 個別実行が必要な場合
npm run typecheck
npm run lint
npm test
npm run build
```

## エージェント支援開発

このプロジェクトでは、短い反復（目的 → 最小変更とテスト → `npm run check` → 修正）と、
提出前の `npm run verify` を共通の品質ゲートにしています。作業境界と停止条件は
[`AGENTS.md`](AGENTS.md)、中規模以上の変更のタスク契約は
[`docs/tasks/TEMPLATE.md`](docs/tasks/TEMPLATE.md) を参照してください。

CI は Node 24 で同じ `npm run verify` を実行します。ローカルでも `.nvmrc` に合わせた
Node 24 を使用してください。

画像は非公開の`collection-images`バケットへユーザーID配下のパスで保存され、Storage RLSと署名付きURLで保護されます。

## AI 登録支援（任意）

`.env.local` に `AI_PROVIDER` / `ANTHROPIC_API_KEY` / `AI_MODEL` を設定したときだけ、アイテム登録フォームに「写真から候補を出す」が表示されます。未設定なら機能ごと非表示で、通常の登録には影響しません。AIの出力は候補として表示され、採用した項目だけがフォームに反映されます（保存はいつもどおり人が行います）。既存の入力を置き換える候補は、初期状態では採用がオフです。ベンダー固有のコードは `lib/ai/` のアダプタ内に閉じています。

## ダミーデータで動かす（Supabase なし）

Supabase のプロジェクトがない環境でも、画面と API を一通り確認できます。

```bash
NEXT_PUBLIC_MONOLOG_DATA_SOURCE=mock npm run dev
```

- ログインなしのデモユーザー（`demo@monolog.local`）で、サンプルのアイテム10件と履歴が入った状態で起動します（メンテナンスの期限切れ・間近、ほしいもの、売却済みの例を含みます）
- データはサーバープロセスのメモリにだけ保存され、再起動すると元に戻ります。画像のアップロードも同様です
- 画面上部に「ダミーデータで動作中」の帯が出ます
- 実データベースに戻すには、環境変数を外して再起動するだけです。アプリのコードは同じものが動きます
- 実装は `lib/mock/` にあります。Supabase クライアントの代わりに、このアプリが使う範囲（クエリ・rpc・Storage・認証）だけを再現する小さな代替です。実際の DB と完全に同じではないため、リリース前の確認は実 DB で行ってください
