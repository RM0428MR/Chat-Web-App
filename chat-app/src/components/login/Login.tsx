import { useState } from "react";
import "./Login.scss";
import { Button } from "@mui/material";
import { signInWithPopup } from "firebase/auth";
import { auth, provider } from "../../firebase";

const Login = () => {
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const signIn = async () => {
        setError(null);
        setLoading(true);
        try {
            await signInWithPopup(auth, provider);
        } catch (err) {
            const message = err instanceof Error ? err.message : "ログインに失敗しました";
            console.error("ログインエラー:", err);
            setError(message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login">
            <div className="loginLogo">
                <img src="/chat.jpg" alt="Chat app logo" />
            </div>

            <Button onClick={signIn} disabled={loading}>
                {loading ? "ログイン中…" : "ログイン"}
            </Button>

            {error && <p className="loginError">{error}</p>}
        </div>
    );
};

export default Login;
