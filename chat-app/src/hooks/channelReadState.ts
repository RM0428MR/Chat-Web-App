import { ChannelDocument } from "../Types";
import { reportError } from "../utils/reportError";

const READ_STATE_STORAGE_PREFIX = "chat-read-state-";
export const READ_STATE_CHANGED_EVENT = "chat-read-state-changed";

type ReadState = Record<string, number>;

const isBrowser = () => typeof window !== "undefined";

const getStorageKey = (userId: string) => `${READ_STATE_STORAGE_PREFIX}${userId}`;

const sanitizeReadState = (value: unknown): ReadState => {
    if (!value || typeof value !== "object") {
        return {};
    }

    return Object.entries(value as Record<string, unknown>).reduce<ReadState>((acc, [channelId, raw]) => {
        const timestamp = typeof raw === "number" ? raw : Number(raw);
        if (channelId && Number.isFinite(timestamp) && timestamp >= 0) {
            acc[channelId] = timestamp;
        }
        return acc;
    }, {});
};

export const loadReadState = (userId: string): ReadState => {
    if (!isBrowser()) {
        return {};
    }

    try {
        const stored = window.localStorage.getItem(getStorageKey(userId));
        if (!stored) {
            return {};
        }

        return sanitizeReadState(JSON.parse(stored));
    } catch (err) {
        reportError(err, "channelReadState.loadReadState", { userId });
        return {};
    }
};

export const saveReadState = (userId: string, nextState: ReadState) => {
    if (!isBrowser()) {
        return;
    }

    try {
        window.localStorage.setItem(getStorageKey(userId), JSON.stringify(nextState));
        window.dispatchEvent(new Event(READ_STATE_CHANGED_EVENT));
    } catch (err) {
        reportError(err, "channelReadState.saveReadState", { userId });
    }
};

const resolveReadTimestamp = (
    channel: Pick<ChannelDocument, "id" | "lastMessageAt">,
    fallback = Date.now()
) => channel.lastMessageAt?.toMillis() ?? fallback;

export const markChannelRead = (
    userId: string,
    channel: Pick<ChannelDocument, "id" | "lastMessageAt"> | string,
    fallback = Date.now()
) => {
    const channelId = typeof channel === "string" ? channel : channel.id;
    if (!channelId) {
        return;
    }

    const nextState = loadReadState(userId);
    const nextReadAt =
        typeof channel === "string" ? fallback : resolveReadTimestamp(channel, fallback);
    const currentReadAt = nextState[channelId] ?? 0;

    if (nextReadAt <= currentReadAt) {
        return;
    }

    nextState[channelId] = nextReadAt;
    saveReadState(userId, nextState);
};

export const getUnreadChannelIds = (
    channels: ChannelDocument[],
    readState: ReadState,
    activeChannelId: string | null
) => {
    const unreadChannelIds = new Set<string>();

    channels.forEach((channel) => {
        if (!channel.lastMessageAt || channel.id === activeChannelId) {
            return;
        }

        const readAt = readState[channel.id] ?? 0;
        const lastMessageAt = channel.lastMessageAt.toMillis();

        if (lastMessageAt > readAt) {
            unreadChannelIds.add(channel.id);
        }
    });

    return unreadChannelIds;
};
