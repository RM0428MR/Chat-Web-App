/**
 * Firestore コレクション/サブコレクション名の一元管理。
 *
 * ハードコードされた文字列リテラルを散在させるとタイポ混入時に静かに壊れる。
 * 参照は常にこの定数経由にし、ルール側 (firestore.rules) とパスを揃える。
 */
export const FIRESTORE_PATHS = {
    CHANNELS: "channels",
    MESSAGES: "messages",
    PUBLIC_PROFILES: "publicProfiles",
    USERS: "users",
    TYPING: "typing",
} as const;

export type FirestorePath = (typeof FIRESTORE_PATHS)[keyof typeof FIRESTORE_PATHS];
