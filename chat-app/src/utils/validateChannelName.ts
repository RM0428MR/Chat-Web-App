export const CHANNEL_NAME_MAX_LENGTH = 100;
export const CHANNEL_DESCRIPTION_MAX_LENGTH = 500;

export type ChannelNameValidationResult = {
    ok: boolean;
    trimmed: string;
    error: string | null;
};

export const validateChannelName = (
    name: string,
): ChannelNameValidationResult => {
    const trimmed = name.trim();
    if (!trimmed) {
        return { ok: false, trimmed, error: "チャンネル名を入力してください" };
    }
    if (trimmed.length > CHANNEL_NAME_MAX_LENGTH) {
        return {
            ok: false,
            trimmed,
            error: `チャンネル名は${CHANNEL_NAME_MAX_LENGTH}文字以内にしてください`,
        };
    }
    return { ok: true, trimmed, error: null };
};

export const validateChannelDescription = (
    description: string,
): string | null => {
    if (description.length > CHANNEL_DESCRIPTION_MAX_LENGTH) {
        return `説明は${CHANNEL_DESCRIPTION_MAX_LENGTH}文字以内にしてください`;
    }
    return null;
};
