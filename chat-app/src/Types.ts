import { Timestamp } from "firebase/firestore";
import { z } from "zod";
import { DISPLAY_NAME_MAX_LENGTH } from "./constants/validation";

// --- Branded ID types (TYPE-2) ---
// 型レベルで Channel ID / User ID / Message ID の取り違えを防ぐ。
// 値としては string のままだが、型システム上は別物として扱う。
declare const __brand: unique symbol;
type Brand<T, B extends string> = T & { [__brand]: B };

export type UserId = Brand<string, "UserId">;
export type ChannelId = Brand<string, "ChannelId">;
export type MessageId = Brand<string, "MessageId">;

/** 既存の string を UserId として扱う (Firestore 境界など信頼できる入力用)。 */
export const asUserId = (value: string): UserId => value as UserId;
export const asChannelId = (value: string): ChannelId => value as ChannelId;
export const asMessageId = (value: string): MessageId => value as MessageId;

// --- Auth (Redux store 用 — email は PII 最小化のため保持しない) ---

export type AuthUser = {
    uid: string;
    photoUrl: string | null;
    displayName: string | null;
};

/** displayName が確定している AuthUser。メッセージ送信など Author を組み立てる
 *  ためには displayName が必須なので、型システムで不在ケースを排除する。 */
export type CompleteAuthUser = AuthUser & { displayName: string };

export const hasDisplayName = (
    user: AuthUser | null | undefined,
): user is CompleteAuthUser =>
    user !== null &&
    user !== undefined &&
    typeof user.displayName === "string" &&
    user.displayName.length > 0;

/** 判別共用体で auth の読み込み中 / 未ログイン / ログイン済み を明示的に区別する。
 *  既存の { user: AuthUser | null } 表現も互換のため残す (userSlice は両方を満たす)。 */
export type AuthStatus =
    | { kind: "loading" }
    | { kind: "anonymous" }
    | { kind: "authenticated"; user: AuthUser };

export type UserState = {
    user: AuthUser | null;
    /** onAuthStateChanged が初回発火するまでは true。AuthGuard や /login のリダイレクトは
     *  この値が false になるまで判断を保留し、「未ログイン → /login → 認証済 → / 」の
     *  ミスバウンスで直接 /settings などに goto したテストが主要画面へ飛ばされるのを防ぐ。 */
    authReady: boolean;
};

// --- Author (Firestore メッセージ埋め込み用 — PII 最小化) ---

export const AuthorSchema = z.object({
    uid: z.string().min(1),
    displayName: z.string().min(1).max(DISPLAY_NAME_MAX_LENGTH),
    photoUrl: z.string().nullable(),
});
export type Author = z.infer<typeof AuthorSchema>;

// --- Channel ---

export type ChannelState = {
    channelId: string | null;
};

export type ChannelDocument = {
    id: string;
    channelName: string;
    description: string;
    createdBy: string;
    members: Record<string, boolean>;
    archived: boolean;
    isPublic: boolean;
    isDM: boolean;
    createdAt: Timestamp | null;
    lastMessageAt: Timestamp | null;
};

export type UserDocument = {
    id: string;
    displayName: string;
    photoUrl: string | null;
    createdAt: Timestamp | null;
    updatedAt: Timestamp | null;
};

// --- Attachment ---

/** アップロード時の制約 (useFileUpload) と firestore.rules attachments[*] に対応。
 *  Attachment の構造を zod で境界検証するときに使う。 */
export const AttachmentSchema = z.object({
    name: z.string().min(1).max(255),
    url: z.string().url().refine((url) => url.startsWith("https://"), {
        message: "attachment url must be https",
    }),
    type: z.string().regex(/^[a-z]+\/[a-zA-Z0-9.\-+]+$/, {
        message: "attachment type must be a MIME type",
    }),
    size: z.number().int().nonnegative(),
    spoiler: z.boolean().optional(),
});
export type Attachment = z.infer<typeof AttachmentSchema>;

// --- Message ---

/** ピン留めは (pinned=true ∧ pinnedAt=Timestamp) / (pinned=false ∧ pinnedAt=null) の
 *  どちらかのみ。Firestore ルール `isValidPinnedState` と対応する。 */
export type PinnedState =
    | { pinned: true; pinnedAt: Timestamp }
    | { pinned: false; pinnedAt: null };

export type MessageDocument = {
    id: string;
    text: string;
    textFileUrl?: string;
    author: Author;
    replyTo?: {
        id: string;
        text: string;
        authorDisplayName: string;
        deleted: boolean;
    };
    mentioned: string[];
    edited: boolean;
    deleted: boolean;
    pinned: boolean;
    pinnedAt: Timestamp | null;
    attachments?: Attachment[];
    /** `{ [uid]: emoji[] }`。ルール上 uid 単位で diff 可能な形状に揃える。 */
    reactions?: Record<string, string[]>;
    createdAt: Timestamp | null;
    updatedAt: Timestamp | null;
};

/** 個別メッセージに紐づくリアクション集計。emoji ごとに押したユーザー uid の配列を持つ。 */
export type Reaction = {
    emoji: string;
    userIds: string[];
};

/** 型ガード: メッセージが「ちゃんと」ピン留めされているか。*/
export const isPinnedMessage = (
    msg: Pick<MessageDocument, "pinned" | "pinnedAt">,
): msg is Pick<MessageDocument, "pinned" | "pinnedAt"> & {
    pinned: true;
    pinnedAt: Timestamp;
} => msg.pinned === true && msg.pinnedAt !== null;

// --- UI ---

export type ThemeMode = "light" | "dark";

/** Toast ID はユニーク性を保証したいので branded 型で渡す側のミスを検出できるようにする。 */
export type ToastId = Brand<string, "ToastId">;
export const asToastId = (value: string): ToastId => value as ToastId;

export type Toast = {
    id: ToastId;
    kind: "info" | "success" | "error";
    message: string;
};

/** 編集中/削除済/ピン留め の派生型。UI 側でステータスに応じた表示切り替えが必要な場合に
 *  `messageStatus(msg)` で取り出して判別する。 */
export type MessageStatus =
    | { kind: "deleted" }
    | { kind: "edited-pinned"; pinnedAt: Timestamp }
    | { kind: "pinned"; pinnedAt: Timestamp }
    | { kind: "edited" }
    | { kind: "active" };

export const messageStatus = (
    msg: Pick<MessageDocument, "deleted" | "edited" | "pinned" | "pinnedAt">,
): MessageStatus => {
    if (msg.deleted) return { kind: "deleted" };
    if (msg.pinned && msg.pinnedAt) {
        return msg.edited
            ? { kind: "edited-pinned", pinnedAt: msg.pinnedAt }
            : { kind: "pinned", pinnedAt: msg.pinnedAt };
    }
    if (msg.edited) return { kind: "edited" };
    return { kind: "active" };
};

export type UIState = {
    theme: ThemeMode;
    sidebarOpen: boolean;
    toasts: Toast[];
    createChannelModalOpen: boolean;
};
