import { useEffect } from "react";
import { Routes, Route, Navigate, useParams } from "react-router-dom";
import "./App.scss";
import { useAppDispatch, useAppSelector } from "./app/hooks";
import Chat from "./components/chat/Chat";
import Sidebar from "./components/sidebar/Sidebar";
import Login from "./components/login/Login";
import NotFoundPage from "./components/pages/NotFoundPage";
import SettingsPage from "./components/pages/SettingsPage";
import ToastContainer from "./components/toast/ToastContainer";
import CreateChannelModal from "./components/modal/CreateChannelModal";
import { auth, isFirebaseConfigured, getMissingFirebaseKeys } from "./firebase";
import { login, logout } from "./features/userSlice";
import { setChannelInfo } from "./features/channelSlice";
import { ErrorBoundary } from "react-error-boundary";
import { ErrorFallBack } from "./utils/ErrorFallBack";
import { syncUserProfile } from "./utils/syncUserProfile";

const ThemeSceneDecorations = () => {
    return (
        <div className="channelPageDecor" aria-hidden="true">
            <div className="channelPageSpine">
                {Array.from({ length: 8 }).map((_, index) => (
                    <span className="channelPageRing" key={index} />
                ))}
            </div>
            <div className="channelPageProps channelPageProps--right">
                <span className="channelPageChalk channelPageChalk--white channelPageChalk--single" />
                <span className="channelPagePencil" />
            </div>
        </div>
    );
};

/** Firebase 未設定時に表示するセットアップガイド */
const FirebaseSetupGuide = () => {
    const missing = getMissingFirebaseKeys();
    return (
        <main className="setupGuide">
            <h2>Firebase の設定が必要です</h2>
            <p className="setupGuideDesc">
                <code>.env.example</code> を参考に <code>.env</code> ファイルを作成し、
                Firebase プロジェクトの設定値を記入してください。
            </p>
            <div className="setupGuideKeys">
                <p className="setupGuideKeysTitle">不足している環境変数:</p>
                <ul>
                    {missing.map((key) => (
                        <li key={key}>
                            <code>{key}</code>
                        </li>
                    ))}
                </ul>
            </div>
            <p className="setupGuideHint">
                設定後、開発サーバーを再起動してください。
            </p>
        </main>
    );
};

/** URL パラメータからチャンネル ID を同期するラッパー */
const ChannelPageWrapper = () => {
    const { channelId } = useParams<{ channelId: string }>();
    const dispatch = useAppDispatch();
    const channels = useAppSelector((state) => state.channel);

    useEffect(() => {
        if (channelId && channelId !== channels.channelId) {
            dispatch(setChannelInfo({ channelId, channelName: "", isDM: false }));
        }
    }, [channelId, channels.channelId, dispatch]);

    return (
        <div className="channelPage">
            <ThemeSceneDecorations />
            <Sidebar />
            <Chat />
            <CreateChannelModal />
        </div>
    );
};

/** メインチャンネルページ（チャンネル未選択） */
const MainPage = () => {
    return (
        <div className="channelPage">
            <ThemeSceneDecorations />
            <Sidebar />
            <Chat />
            <CreateChannelModal />
        </div>
    );
};

/** 認証ガード */
const AuthGuard = ({ children }: { children: React.ReactNode }) => {
    const user = useAppSelector((state) => state.user.user);

    if (!user) {
        return <Navigate to="/login" replace />;
    }
    return <>{children}</>;
};

function App() {
    const user = useAppSelector((state) => state.user.user);
    const theme = useAppSelector((state) => state.ui.theme);
    const dispatch = useAppDispatch();

    useEffect(() => {
        if (!isFirebaseConfigured()) return;

        const unsubscribe = auth.onAuthStateChanged((loginUser) => {
            if (loginUser) {
                void syncUserProfile({
                    uid: loginUser.uid,
                    displayName: loginUser.displayName,
                    photoUrl: loginUser.photoURL,
                }).catch((err) => {
                    console.error("ユーザープロフィールの同期に失敗:", err);
                });
                dispatch(
                    login({
                        uid: loginUser.uid,
                        displayName: loginUser.displayName,
                        email: loginUser.email,
                        photo: loginUser.photoURL,
                    })
                );
            } else {
                dispatch(logout());
            }
        });

        return unsubscribe;
    }, [dispatch]);

    useEffect(() => {
        document.documentElement.setAttribute(
            "data-theme",
            theme === "dark" ? "chalkboard" : "notebook"
        );
        document.documentElement.style.colorScheme =
            theme === "dark" ? "dark" : "light";
    }, [theme]);

    if (!isFirebaseConfigured()) {
        return <FirebaseSetupGuide />;
    }

    return (
        <div className="App">
            <ErrorBoundary FallbackComponent={ErrorFallBack}>
                <Routes>
                    <Route
                        path="/login"
                        element={user ? <Navigate to="/" replace /> : <Login />}
                    />
                    <Route
                        path="/"
                        element={
                            <AuthGuard>
                                <MainPage />
                            </AuthGuard>
                        }
                    />
                    <Route
                        path="/channels/:channelId"
                        element={
                            <AuthGuard>
                                <ChannelPageWrapper />
                            </AuthGuard>
                        }
                    />
                    <Route
                        path="/settings"
                        element={
                            <AuthGuard>
                                <SettingsPage />
                            </AuthGuard>
                        }
                    />
                    <Route path="*" element={<NotFoundPage />} />
                </Routes>
            </ErrorBoundary>
            <ToastContainer />
        </div>
    );
}

export default App;
