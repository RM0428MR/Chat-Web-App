/**
 * UI 側のバリデーション上限。
 *
 * zod スキーマ (Types.ts) や maxLength 属性と値を揃える必要があるので、
 * 数値だけでなく「どこと同期しているか」をコメントに残す。
 */
export const DISPLAY_NAME_MAX_LENGTH = 32;
export const MESSAGE_SEARCH_QUERY_MAX_LENGTH = 100;
