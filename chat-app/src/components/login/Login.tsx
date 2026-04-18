import { useEffect, useState } from "react";
import "./Login.scss";
import { Button } from "@mui/material";
import {
    browserPopupRedirectResolver,
    getRedirectResult,
    signInWithPopup,
    signInWithRedirect,
} from "firebase/auth";
import { auth, provider } from "../../firebase";
import { reportError } from "../../utils/reportError";

type FirebaseLikeError = { code?: string; message?: string };

const isMissingInitialStateError = (err: FirebaseLikeError | null | undefined) => {
    if (!err) return false;
    if (err.code === "auth/missing-initial-state") return true;
    const message = err.message ?? "";
    return /missing initial state/i.test(message);
};

const isStorageUnsupportedError = (err: FirebaseLikeError | null | undefined) =>
    err?.code === "auth/web-storage-unsupported";

const shouldFallbackToRedirect = (err: FirebaseLikeError | null | undefined) => {
    if (!err?.code) return false;
    return (
        err.code === "auth/popup-blocked" ||
        err.code === "auth/cancelled-popup-request" ||
        err.code === "auth/operation-not-supported-in-this-environment"
    );
};

const Login = () => {
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        // StrictMode で effect が 2 回走るため、unmount 後に setError しないよう
        // cancel フラグでガードする。
        let cancelled = false;
        // redirect 経由でログインが完了した場合の結果を受け取る。
        // resolver を明示することで、firebase.ts 側の initializeAuth と同じ
        // popupRedirectResolver が使われ、モバイルでの state 復元失敗を最小化する。
        getRedirectResult(auth, browserPopupRedirectResolver)
            .then((credential) => {
                if (cancelled || !credential) return;
                // onAuthStateChanged が反応してナビゲートされるまでローディング表示する。
                setLoading(true);
            })
            .catch((err: FirebaseLikeError) => {
                if (cancelled) return;
                if (err.code === "auth/popup-closed-by-user") return;

                if (isMissingInitialStateError(err) || isStorageUnsupportedError(err)) {
                    // sessionStorage / 3rd-party storage が失われていて初期 state が復元できない。
                    // ユーザーにはそのまま再ログインを促す（新規登録・ログインどちらも復帰可能）。
                    reportError(err, "Login.getRedirectResult.missingState");
                    setError(
                        "セッション情報を復元できませんでした。もう一度「Google でログイン」を押してください。"
                    );
                    return;
                }

                reportError(err, "Login.getRedirectResult");
                setError("ログインに失敗しました。もう一度お試しください。");
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const signIn = async () => {
        setError(null);
        setLoading(true);
        try {
            await signInWithPopup(auth, provider, browserPopupRedirectResolver);
        } catch (err: unknown) {
            const firebaseErr = err as FirebaseLikeError;

            if (shouldFallbackToRedirect(firebaseErr)) {
                try {
                    // 画面遷移するため finally の setLoading(false) が走らないケースがある。
                    // redirect 前にローディングを解除しておき、戻ってきたときに固まって
                    // 見えないようにする。
                    setLoading(false);
                    await signInWithRedirect(auth, provider, browserPopupRedirectResolver);
                    return;
                } catch (redirectErr) {
                    reportError(redirectErr, "Login.signInWithRedirect");
                    setError(
                        "このブラウザではログインが制限されている可能性があります。別ブラウザをお試しください。"
                    );
                    return;
                }
            }

            if (firebaseErr.code === "auth/popup-closed-by-user") {
                setError("ログインがキャンセルされました");
            } else if (isStorageUnsupportedError(firebaseErr)) {
                setError(
                    "このブラウザのストレージが利用できません。プライベートモードや Cookie ブロックを解除してお試しください。"
                );
            } else {
                reportError(err, "Login.signInWithPopup");
                setError("ログインに失敗しました。もう一度お試しください。");
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="login">
            <div className="loginLogo">
                <img src="/ChatAppIcon.png" alt="Chat アプリのロゴ" />
            </div>

            <h1 className="loginTitle">Chat</h1>
            <p className="loginDesc">友達とリアルタイムで会話しよう</p>

            <Button
                onClick={signIn}
                disabled={loading}
                aria-label="Google アカウントでログイン"
            >
                {loading ? "ログイン中…" : "Google でログイン"}
            </Button>

            {error && (
                <p className="loginError" role="alert">
                    {error}
                </p>
            )}
        </main>
    );
};

export default Login;
