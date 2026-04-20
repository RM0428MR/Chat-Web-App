/**
 * 複数箇所で参照される日本語メッセージの集約。
 *
 * 「ログアウトに失敗しました」のように句点の有無で分岐させると表記揺れが
 * 発生するため、同じ意味のものはここで一意にする。
 */
export const COMMON_MESSAGES = {
    LOGOUT_FAILED: "ログアウトに失敗しました。",
    DIRECT_MESSAGE_LABEL: "ダイレクトメッセージ",
} as const;
