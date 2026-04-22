# 07. テスト戦略書

- 作成日: 2026-04-05
- 最終更新日: 2026-04-21 (Playwright E2E 導入に伴い更新)

## 1. 目的と原則

- 認可とデータ整合性はルール側の統合テストで、UI の差分は Testing Library で担保する
- **テストは「書き換えに強い最小の契約」だけを検証する**。実装詳細に依存したアサートを書かない
- 失敗時は真因に最速でたどり着ける粒度で切る (テストを「動くドキュメント」として維持する)

## 2. テストピラミッド

```
               ┌──────────────────────────┐
               │  E2E (Playwright)         │  Critical Path 3 シナリオ
               ├──────────────────────────┤
               │  統合テスト               │  Firestore/Storage Rules 実機
               ├──────────────────────────┤
               │  コンポーネントテスト       │  Testing Library + Vitest
               ├──────────────────────────┤
               │  ユニットテスト            │  純粋関数・Hooks (renderHook)
               └──────────────────────────┘
```

現状の内訳 (ファイル数):

| 層 | 対象 | 実装例 |
| --- | --- | --- |
| ユニット | `utils/*.test.ts` | `deriveReactions`, `parseAuthor`, `dm`, `formatFileSize`, `triggerDownload`, `cx`, `syncUserProfile`, `reportError` |
| Hooks | `hooks/*.test.ts(x)` | `useSendMessage` を除く大半のフック |
| Slice | `features/*.test.ts` | 3 slice すべて |
| コンポーネント | `components/**/*.test.tsx` | Chat / ChatMessage / Sidebar / Modal 等 |
| ルール統合 | `src/rules/firestore.test.ts`, `storage.test.ts` | `@firebase/rules-unit-testing` + Emulator |
| E2E | `e2e/tests/*.spec.ts`, `e2e/tests/auth.setup.ts` | Playwright + Auth/Firestore/Storage Emulator |

## 3. ツールと設定

| ツール | バージョン | 役割 |
| --- | --- | --- |
| Vitest | ^4.1 | ランナー / カバレッジ (`@vitest/coverage-v8`) |
| @testing-library/react | ^16.3 | React コンポーネント DOM テスト |
| @testing-library/user-event | ^14.6 | 実ユーザー相当の入力シミュレート |
| jsdom | ^29 | DOM 環境 |
| @firebase/rules-unit-testing | ^4 | ルール統合テスト |
| firebase-tools (CI) | 13.35 | Rules テスト用 Emulator 起動 |
| @playwright/test | ^1.59 | E2E ランナー (Chromium) |
| firebase-tools (root) | ^15.14 | E2E 用 Emulator 起動 (`firebase.e2e.json`) |

設定:
- `vitest.config.ts` — アプリ本体のテスト (jsdom)
- `vitest.rules.config.ts` — ルールテスト専用 (Node 環境、Firestore/Storage Emulator 前提)
- `setupTests.ts` — `@testing-library/jest-dom` を global 拡張
- `playwright.config.ts` — E2E 設定。`setup` project で認証 storageState を作成し、`chromium` project が再利用
- `firebase.e2e.json` — E2E 専用の emulator ポート定義 (Auth 9199 / Firestore 8181 / Storage 9299) で rules-test と衝突しない

## 4. カバレッジ方針

- CI の `test` ジョブで `--coverage` を生成し、artifact として 7 日間保存
- 目標: Line 80% / Branch 70% / Function 80%
- カバレッジ至上主義にはしない。critical path を手厚く、ボイラプレートは省略可

## 5. 層別テスト方針

### 5.1 ユニットテスト (純粋関数)

- 入出力のみを検証、モック最小
- **境界値**: 文字数上限、配列サイズ上限、null / undefined、日付境界
- **例**: `deriveReactions.test.ts` — `reactions` マップ → 集計配列への変換、空マップ / 重複絵文字などを網羅

### 5.2 カスタムフックテスト

- `renderHook` + `act` でレンダリングサイクルを明示
- Firestore / Storage の SDK 呼び出しはモジュールモック (`vi.mock('firebase/firestore')`) で差し替え
- **避ける**: 内部 state 形状をそのままアサート。代わりに「呼び出し結果と副作用 (モックへの呼び出し引数)」で検証

### 5.3 コンポーネントテスト

- ユーザー操作視点 (役割 / 可視テキスト) でクエリする (`getByRole`, `getByText`)
- `data-testid` は最終手段
- Redux を使うコンポーネントは test 用に `Provider` でラップするヘルパーを共通化
- ハッピーパスだけでなく **エラー / 空 / 権限不足** の 3 状態を最低限網羅する

### 5.4 ルール統合テスト

- Firebase Emulator に対して `@firebase/rules-unit-testing` で匿名 / 認証済み / 別ユーザーの 3 コンテキストを切り替えて allow / deny を検証
- カバー対象:

  - `channels.create` の DM / 非 DM / 公開 / 非公開
  - `channels.update` の 4 分岐 (作成者更新 / メンバーの lastMessageAt / 公開自動参加 / 非公開招待)
  - `messages.update` の 4 分岐 (編集 / 論理削除 / ピン / リアクション)
  - 添付 URL の `https` 強制 / サイズ上限 / 最大 5 件
  - Storage の メンバーシップ連動と `text/plain` 厳格マッチ

- CI では `firebase emulators:exec --project demo-chat-app-rules-test --only firestore,storage "pnpm test:rules"` で起動と停止を自動化

### 5.5 E2E テスト (Playwright)

- **スコープ**: Critical Path のみ。ユニット / コンポーネントで担保できる挙動は書かない。
- **シナリオ (3 本)**:
  1. 未ログイン時に `/` へアクセスすると `/login` にリダイレクトされる (`smoke.spec.ts`)
  2. ログイン → チャンネル作成 → メッセージ送信 → メッセージが表示される (`messaging.spec.ts`)
  3. 送信済みメッセージにリアクション (👍) を追加すると 1 件カウントされる (`messaging.spec.ts`)
- **認証**: Firebase Auth Emulator の popup ハンドラをテスト用テストアカウントで突破する (`e2e/fixtures/auth.ts`)。`setup` project で 1 度だけサインインし、`storageState` に IndexedDB を含めて保存、`chromium` project が再利用することで毎回のログインを省略
- **Page Object Model**: `e2e/pages/LoginPage.ts` `e2e/pages/ChatPage.ts`。`aria-label` / `role` を優先、`data-testid` は使わない方針を踏襲
- **Flaky 対策**:
  - `useDraft` が `channelId` 変更でハイドレートし直すため、`openChannel()` は placeholder 更新を待ってから返る
  - `sendButton` は `toBeEnabled()` の後にクリック
- **ブラウザ**: Chromium のみ (CI 時間節約)。クロスブラウザは就活スコープ外
- **CI**: `firebase emulators:exec --config firebase.e2e.json --project demo-chat-app-e2e --only auth,firestore,storage "pnpm test:e2e"`。`playwright-report` と `test-results` を artifact として保存

## 6. 代表テストケース一覧

### 6.1 `messages.create`

| # | シナリオ | 期待 |
| --- | --- | --- |
| 1 | メンバーがテキスト投稿 | allow |
| 2 | 非メンバーが投稿 (非公開ch) | deny |
| 3 | 非メンバーが投稿 (公開ch) | allow |
| 4 | `author.uid` を別 uid に偽装 | deny |
| 5 | `author.displayName` を publicProfiles と不一致にする | deny |
| 6 | `text.size() > 2000` | deny |
| 7 | `attachments` の URL が `http://` | deny |
| 8 | `attachments` が 6 件 | deny |

### 6.2 `messages.update`

| # | シナリオ | 期待 |
| --- | --- | --- |
| 1 | 本人が `edited=true` で text を 1 文字以上に編集 | allow |
| 2 | 他人が編集 | deny |
| 3 | 本人が論理削除 (`deleted=true`, text `""`) | allow |
| 4 | 本人が論理削除で attachments を残す | deny |
| 5 | 作成者がピン留め | allow |
| 6 | メンバーがピン留め (非作成者) | deny (ただし投稿者本人ならOK) |
| 7 | 自分の uid 配下のリアクション追加 | allow |
| 8 | 他人の uid 配下のリアクションを書き換え | deny |

### 6.3 Storage

| # | シナリオ | 期待 |
| --- | --- | --- |
| 1 | メンバーが 5 MB の PNG をアップロード | allow |
| 2 | 11 MB をアップロード | deny |
| 3 | メンバーが SVG をアップロード | deny |
| 4 | 非メンバーが閲覧 (公開ch) | allow (DM でなく isPublic=true) |
| 5 | 非メンバーが DM の添付を閲覧 | deny |
| 6 | 本人以外がアバター書き込み | deny |

## 7. モック / フィクスチャ方針

- Firebase SDK は **モジュール単位** でモック化し、グローバルな手書きスタブは避ける
- 時刻依存ロジックは `vi.useFakeTimers()` + `setSystemTime`
- `setupTests.ts` で `matchMedia` / `IntersectionObserver` を polyfill (jsdom 非対応のため)
- Firestore Timestamp は `Timestamp.fromDate(new Date(...))` で合成

## 8. CI における位置づけ

| ジョブ | 対象 | 失敗時影響 |
| --- | --- | --- |
| `lint` | oxlint | PR blocker |
| `typecheck` | `tsc --noEmit` | PR blocker |
| `test` | Vitest + coverage | PR blocker |
| `rules-test` | Emulator + Rules テスト | PR blocker |
| `e2e` | Playwright + Auth/Firestore/Storage Emulator | PR blocker |
| `audit` | `pnpm audit --audit-level=high` | PR blocker |
| `build` | Vite build (dummy env) | PR blocker (`needs: [lint, typecheck, test, e2e]`) |
| `commitlint` | Conventional Commits | PR のみ blocker |

## 9. 今後の強化

- ~~E2E: Playwright で 3 シナリオ (ログイン → 送信 → リアクション) を追加~~ **実装済み (2026-04-21)**
- Visual Regression: Chromatic or Playwright のスクリーンショット比較
- Contract Test: Zod スキーマと Firestore Rules の形状一致をコード生成で担保する案
- Flaky 検出: `vitest --retry=1` で flaky を可視化し、原因調査を容易にする
- アクセシビリティ: `@axe-core/playwright` を e2e に 1 本追加して a11y 違反を CI で検知
- 未テストの hooks (`useSendMessage`, `useMessageEdit`, `useTextFilePreview`) と utils (`parseMessage`, `validateChannelName`) の Vitest 追加
