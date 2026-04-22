/**
 * エラー報告の共通ヘルパー。
 *
 * - 常に console.error に context を付与して記録する。
 * - 呼び出し元の silent catch (`catch {}` / `.catch(() => {})`) を廃止するための入口。
 * - 将来的に Sentry / Crashlytics / analytics 等のシンクを差し込むため、
 *   呼び出し元のシグネチャを `reportError(err, context, extra?)` に固定する。
 *
 * **使い方**:
 * ```ts
 * try {
 *   await doThing();
 * } catch (err) {
 *   reportError(err, "Chat.sendMessage", { channelId });
 *   dispatch(addToast({ kind: "error", message: "送信に失敗しました" }));
 * }
 * ```
 */

export type ReportedError = unknown;
export type ReportContext = string;
export type ReportExtras = Record<string, unknown> | undefined;

type ReportSink = (
    error: ReportedError,
    context: ReportContext,
    extras?: ReportExtras,
) => void;

let externalSink: ReportSink | null = null;

/** Sentry など外部シンクを後付けで差し込む。*/
export const setExternalReportSink = (sink: ReportSink | null): void => {
    externalSink = sink;
};

const formatError = (err: ReportedError): string => {
    if (err instanceof Error) {
        return `${err.name}: ${err.message}`;
    }
    if (typeof err === "string") return err;
    try {
        return JSON.stringify(err);
    } catch {
        return String(err);
    }
};

export const reportError = (
    err: ReportedError,
    context: ReportContext,
    extras?: ReportExtras,
): void => {
    const line = `[${context}] ${formatError(err)}`;
    if (extras) {
        console.error(line, { error: err, ...extras });
    } else {
        console.error(line, err);
    }
    if (externalSink) {
        try {
            externalSink(err, context, extras);
        } catch (sinkErr) {
            console.error("[reportError] external sink threw:", sinkErr);
        }
    }
};

/** ユーザーへの表示メッセージを Firestore / Firebase の error.code から選ぶ。*/
export const humanizeFirebaseError = (err: ReportedError): string => {
    const code =
        typeof err === "object" && err !== null && "code" in err
            ? String((err as { code: unknown }).code)
            : "";
    switch (code) {
        case "permission-denied":
            return "権限がありません。ページを再読み込みするか、サインインし直してください。";
        case "unauthenticated":
            return "サインインが必要です。";
        case "unavailable":
            return "サーバーに接続できません。時間を置いて再度お試しください。";
        case "not-found":
            return "対象が見つかりませんでした。";
        case "resource-exhausted":
            return "リクエストが集中しています。少し待ってから再度お試しください。";
        case "invalid-argument":
            return "入力値が不正です。";
        default:
            return "処理に失敗しました。";
    }
};

/** 明らかにリトライして意味のないエラーか？ */
export const isNonRetryableFirebaseError = (err: ReportedError): boolean => {
    const code =
        typeof err === "object" && err !== null && "code" in err
            ? String((err as { code: unknown }).code)
            : "";
    return [
        "permission-denied",
        "unauthenticated",
        "invalid-argument",
        "not-found",
        "failed-precondition",
        "already-exists",
    ].includes(code);
};

/**
 * onSnapshot listener の想定済み終了 (チャンネル削除・除名・サインアウト直後) を、
 * error-level ログとして報告しないためのヘルパ。
 *
 * - `permission-denied`: rule 側が false に落ちて発火する正常な終了シーケンス。
 *   当該 listener は呼び出し側 useEffect のクリーンアップで unsubscribe される想定。
 * - それ以外 (unavailable, internal など): `reportError` に委譲して error-level ログ。
 *
 * 返り値 true は「想定済み終了として呑み込んだ」、false は「通常の error 経路」を表す。
 */
export const reportListenerTermination = (
    err: ReportedError,
    context: ReportContext,
    extras?: ReportExtras,
): boolean => {
    const code =
        typeof err === "object" && err !== null && "code" in err
            ? String((err as { code: unknown }).code)
            : "";
    if (code === "permission-denied") {
        const line = `[${context}] listener terminated: ${code}`;
        if (extras) {
            console.debug(line, extras);
        } else {
            console.debug(line);
        }
        return true;
    }
    reportError(err, context, extras);
    return false;
};
