import { Timestamp } from "firebase/firestore";
import { z } from "zod";

// --- Auth (Redux store 用 — email は Redux に残すが Firestore には書かない) ---

export interface AuthUser {
    uid: string;
    photo: string | null;
    email: string | null;
    displayName: string | null;
}

export interface UserState {
    user: AuthUser | null;
}

// --- Author (Firestore メッセージ埋め込み用 — PII 最小化) ---

export const AuthorSchema = z.object({
    uid: z.string().min(1),
    displayName: z.string().min(1).max(32),
    photoUrl: z.string().nullable(),
});
export type Author = z.infer<typeof AuthorSchema>;

// --- Channel ---

export interface ChannelState {
    channelId: string | null;
    channelName: string | null;
    isDM: boolean;
}

export interface ChannelDocument {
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
}

export interface UserDocument {
    id: string;
    displayName: string;
    photoUrl: string | null;
    createdAt: Timestamp | null;
    updatedAt: Timestamp | null;
}

// --- Attachment ---

export interface Attachment {
    name: string;
    url: string;
    type: string;      // MIME type
    size: number;       // bytes
    spoiler?: boolean;  // ネタバレ禁止モード
}

// --- Message ---

export interface MessageDocument {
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
    createdAt: Timestamp | null;
    updatedAt: Timestamp | null;
}

// --- UI ---

export type ThemeMode = "light" | "dark";

export interface Toast {
    id: string;
    kind: "info" | "success" | "error";
    message: string;
}

export interface UIState {
    theme: ThemeMode;
    sidebarOpen: boolean;
    toasts: Toast[];
    createChannelModalOpen: boolean;
}
