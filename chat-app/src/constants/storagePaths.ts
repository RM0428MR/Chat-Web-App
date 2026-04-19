/**
 * Firebase Storage のパス生成ユーティリティ。
 *
 * Firestore 同様に文字列を直書きすると storage.rules との整合が
 * 崩れた際に気付きにくいので、必ずここを経由する。
 */
export const storagePaths = {
    /** チャンネル本文が TEXT_FILE_THRESHOLD を超えた際の本文ファイル格納先。 */
    textMessage: (channelId: string, fileName: string) =>
        `text-messages/${channelId}/${fileName}`,
    /** メッセージに添付するファイルの格納先。 */
    channelAttachment: (channelId: string, fileName: string) =>
        `channels/${channelId}/attachments/${fileName}`,
};
