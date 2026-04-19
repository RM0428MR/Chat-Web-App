import type { Reaction } from "../Types";

/**
 * Firestore メッセージの `{ [uid]: emoji[] }` 形状を、
 * ReactionBar 向けの `{ emoji, userIds[] }[]` に集約する純粋関数。
 */
export const deriveReactions = (
    messageReactions: Record<string, string[]> | undefined,
): Reaction[] => {
    if (!messageReactions) return [];
    const byEmoji = new Map<string, string[]>();
    for (const [uid, emojis] of Object.entries(messageReactions)) {
        if (!Array.isArray(emojis)) continue;
        for (const emoji of emojis) {
            const list = byEmoji.get(emoji) ?? [];
            list.push(uid);
            byEmoji.set(emoji, list);
        }
    }
    return Array.from(byEmoji.entries()).map(([emoji, userIds]) => ({
        emoji,
        userIds,
    }));
};
