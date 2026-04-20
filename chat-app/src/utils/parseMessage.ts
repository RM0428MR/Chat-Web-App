import type { DocumentData } from "firebase/firestore";
import type { MessageDocument } from "../Types";
import { parseAuthor, FALLBACK_DISPLAY_NAME } from "./parseAuthor";

/**
 * Firestore ドキュメントから MessageDocument を組み立てる。
 *
 * - 旧スキーマ (`message` / `user` / `timestamp`) との互換を吸収する
 * - author は parseAuthor で zod 検証し、破損データを「不明なユーザー」に落とす
 *
 * useSubCollection と usePinnedMessages から重複実装されていたため共通化した。
 */
export const toMessageDocument = (
    docId: string,
    data: DocumentData,
): MessageDocument => {
    const author = parseAuthor(data.author ?? data.user);
    return {
        id: docId,
        text: data.text ?? data.message ?? "",
        textFileUrl: data.textFileUrl,
        author,
        replyTo: data.replyTo?.id
            ? {
                  id: data.replyTo.id,
                  text: data.replyTo.text ?? "",
                  authorDisplayName:
                      data.replyTo.authorDisplayName ?? FALLBACK_DISPLAY_NAME,
                  deleted: data.replyTo.deleted ?? false,
              }
            : undefined,
        mentioned: data.mentioned ?? [],
        edited: data.edited ?? false,
        deleted: data.deleted ?? false,
        pinned: data.pinned ?? false,
        pinnedAt: data.pinnedAt ?? null,
        attachments: data.attachments,
        reactions: data.reactions,
        createdAt: data.createdAt ?? data.timestamp ?? null,
        updatedAt: data.updatedAt ?? null,
    };
};
