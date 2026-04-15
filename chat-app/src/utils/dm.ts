import { ChannelDocument, UserDocument } from "../Types";

const DM_NAME_PREFIX = /^DM:\s*/i;

export const buildDirectMessageChannelId = (firstUid: string, secondUid: string): string =>
    `dm:${[firstUid, secondUid].sort().join("__")}`;

export const getDirectMessagePeerId = (
    members: Record<string, boolean>,
    currentUserId: string
): string | null => Object.keys(members).find((uid) => uid !== currentUserId) ?? null;

export const getDirectMessageLabel = (
    channel: ChannelDocument,
    currentUserId: string,
    usersById: Record<string, UserDocument>
): string => {
    if (!channel.isDM) {
        return channel.channelName;
    }

    const fallbackName = channel.channelName.replace(DM_NAME_PREFIX, "").trim();
    const peerId = getDirectMessagePeerId(channel.members, currentUserId);

    if (!peerId) {
        return fallbackName || "ダイレクトメッセージ";
    }

    return usersById[peerId]?.displayName || fallbackName || peerId;
};
