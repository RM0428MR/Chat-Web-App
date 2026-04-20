# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| latest  | Yes       |

## Reporting a Vulnerability

セキュリティ脆弱性を発見した場合は、Issue ではなく直接メールでご連絡ください。

- 公開リポジトリに脆弱性の詳細を投稿しないでください
- 再現手順と影響範囲を記載してください
- 72 時間以内に返信します

## Content Security Policy

`firebase.json` の `style-src` / `style-src-elem` には意図的に `'unsafe-inline'`
を残しています。理由は以下の通り:

- 本アプリは MUI v6 + Emotion v11 で実装しており、ランタイムに動的な
  `<style>` タグを注入する (CSS-in-JS の本質)。内容はレンダー毎に変化するため
  固定ハッシュでは覆えない。
- Firebase Hosting は静的ヘッダのみを返すため、リクエスト毎に変化する
  nonce を HTML とヘッダで同期させる手段がない。静的 nonce は回転しないため
  `'unsafe-inline'` より強くはならない。
- `script-src` 側では既に `'unsafe-inline'` を排除しており、最大の XSS
  リスク (任意スクリプト実行) はブロック済み。スタイル経由の攻撃
  (data exfiltration via CSS selectors 等) は影響範囲が限定的と判断。

将来、MUI が static extraction / zero-runtime な代替 (pigment-css 等) に
移行でき、かつ React の inline `style={}` を全廃できれば `'unsafe-inline'`
を外す余地がある。
