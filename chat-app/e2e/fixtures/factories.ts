// テストデータのユニーク名生成ヘルパー。
// 同じ Emulator を使うテスト同士の衝突を避けるため、slug + epoch + short-random の 3 要素で名前を作る。

const shortRandom = () => Math.random().toString(36).slice(2, 7);

export const uniqueChannelName = (slug: string) =>
    `${slug}-${Date.now()}-${shortRandom()}`;

export const uniqueMessageText = (slug: string) =>
    `[${slug}] ${Date.now()}-${shortRandom()}`;

// 画像添付テスト用の最小 PNG (1x1 透明ピクセル)。data URL ではなく Buffer で扱えるように Base64 を保持する。
export const ONE_PIXEL_PNG_BASE64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNgAAIAAAUAAeImBZsAAAAASUVORK5CYII=";

export const onePixelPngBuffer = () => Buffer.from(ONE_PIXEL_PNG_BASE64, "base64");
