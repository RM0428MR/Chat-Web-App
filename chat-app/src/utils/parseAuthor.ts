import { Author, AuthorSchema } from "../Types";

const FALLBACK_AUTHOR: Author = {
    uid: "",
    displayName: "不明なユーザー",
    photoUrl: null,
};

/**
 * Firestore から返ってきた任意の shape を Author に正規化する。
 *
 * - 新フォーマット `{ uid, displayName, photoUrl }` は `AuthorSchema` で検証。
 * - 旧フォーマット `{ user: { displayName, photo } }` は互換変換してから検証。
 * - 不正な shape はフォールバックの「不明なユーザー」に落とす (UI 側の null 化を防ぐ)。
 */
export const parseAuthor = (raw: unknown): Author => {
    if (raw && typeof raw === "object") {
        const parsed = AuthorSchema.safeParse(raw);
        if (parsed.success) return parsed.data;
    }
    const legacy = raw as
        | {
              uid?: unknown;
              displayName?: unknown;
              photo?: unknown;
              photoUrl?: unknown;
          }
        | null
        | undefined;
    if (legacy && typeof legacy === "object") {
        const candidate = {
            uid: typeof legacy.uid === "string" ? legacy.uid : "",
            displayName:
                typeof legacy.displayName === "string" && legacy.displayName.length > 0
                    ? legacy.displayName
                    : FALLBACK_AUTHOR.displayName,
            photoUrl:
                typeof legacy.photoUrl === "string"
                    ? legacy.photoUrl
                    : typeof legacy.photo === "string"
                      ? legacy.photo
                      : null,
        };
        const parsed = AuthorSchema.safeParse(candidate);
        if (parsed.success) return parsed.data;
    }
    return FALLBACK_AUTHOR;
};
