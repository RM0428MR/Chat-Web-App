import { useState } from "react";
import "./Login.scss";
import { Button } from "@mui/material";
import { signInWithPopup, signInWithRedirect, getRedirectResult } from "firebase/auth";
import { auth, provider } from "../../firebase";
import { useEffect } from "react";

const Login = () => {
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    // リダイレクト後の結果を処理
    useEffect(() => {
        getRedirectResult(auth).catch((err) => {
            if (err.code !== "auth/popup-closed-by-user") {
                console.error("リダイレクトログインエラー:", err);
                setError("ログインに失敗しました。もう一度お試しください。");
            }
        });
    }, []);

    const signIn = async () => {
        setError(null);
        setLoading(true);
        try {
            await signInWithPopup(auth, provider);
        } catch (err: unknown) {
            const firebaseErr = err as { code?: string; message?: string };

            // ポップアップブロック時は自動的にリダイレクトにフォールバック
            if (
                firebaseErr.code === "auth/popup-blocked" ||
                firebaseErr.code === "auth/cancelled-popup-request"
            ) {
                try {
                    await signInWithRedirect(auth, provider);
                    return;
                } catch (redirectErr) {
                    console.error("リダイレクトログインエラー:", redirectErr);
                }
            }

            const message =
                firebaseErr.code === "auth/popup-closed-by-user"
                    ? "ログインがキャンセルされました"
                    : err instanceof Error
                    ? err.message
                    : "ログインに失敗しました";
            console.error("ログインエラー:", err);
            setError(message);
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
