import { ChannelDocument, UserDocument } from "../Types";

const DM_NAME_PREFIX = /^DM:\s*/i;

/**
 * DM 用の決定的なチャンネル ID を組み立てる。
 * 同じ UID を 2 回渡すのは呼び出し側のバグなので例外にする。
 */
export const buildDirectMessageChannelId = (firstUid: string, secondUid: string): string => {
    if (!firstUid || !secondUid) {
        throw new Error("buildDirectMessageChannelId: both uids are required");
    }
    if (firstUid === secondUid) {
        throw new Error("buildDirectMessageChannelId: cannot build self-DM");
    }
    return `dm:${[firstUid, secondUid].sort().join("__")}`;
};

export const getDirectMessagePeerId = (
    members: Record<string, boolean>,
    currentUserId: string
): string | null => Object.keys(members).find((uid) => uid !== currentUserId) ?? null;

export const getDirectMessageLabel = (
    channel: ChannelDocument,
    currentUserId: string | null | undefined,
    usersById: Map<string, UserDocument>
): string => {
    if (!channel.isDM) {
        return channel.channelName;
    }

    const fallbackName = channel.channelName.replace(DM_NAME_PREFIX, "").trim();

    if (!currentUserId) {
        return fallbackName || "ダイレクトメッセージ";
    }

    const peerId = getDirectMessagePeerId(channel.members, currentUserId);
    if (!peerId) {
        return fallbackName || "ダイレクトメッセージ";
    }

    const peerDisplayName = usersById.get(peerId)?.displayName?.trim();
    return peerDisplayName || fallbackName || peerId.slice(0, 8);
};
