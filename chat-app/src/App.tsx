import { useCallback, useEffect, useState } from "react";
import {
    Routes,
    Route,
    Navigate,
    Outlet,
    useNavigate,
    useParams,
} from "react-router-dom";
import "./App.scss";
import { useAppDispatch, useAppSelector } from "./app/hooks";
import { Chat } from "./components/chat/Chat";
import { Sidebar } from "./components/sidebar/Sidebar";
import { Login } from "./components/login/Login";
import { NotFoundPage } from "./components/pages/NotFoundPage";
import { SettingsPage } from "./components/pages/SettingsPage";
import { ToastContainer } from "./components/toast/ToastContainer";
import { CreateChannelModal } from "./components/modal/CreateChannelModal";
import { auth, isFirebaseConfigured, getMissingFirebaseKeys } from "./firebase";
import { login, logout } from "./features/userSlice";
import { setChannelInfo } from "./features/channelSlice";
import { ErrorBoundary } from "react-error-boundary";
import { ErrorFallBack } from "./utils/ErrorFallBack";
import { syncUserProfile } from "./utils/syncUserProfile";
import { addToast } from "./features/uiSlice";
import { reportError } from "./utils/reportError";
import type { ThemeMode } from "./Types";

type MobileView = "channelList" | "chat";

const MOBILE_MEDIA_QUERY = "(max-width: 767px)";

const THEME_DATA_ATTRIBUTE: Record<ThemeMode, string> = {
    light: "notebook",
    dark: "chalkboard",
};

const THEME_COLOR_SCHEME: Record<ThemeMode, "light" | "dark"> = {
    light: "light",
    dark: "dark",
};

const getInitialMobileViewport = () => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
        return false;
    }

    return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
};

const useIsMobileViewport = () => {
    const [isMobileViewport, setIsMobileViewport] = useState(getInitialMobileViewport);

    useEffect(() => {
        if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
            return;
        }

        const mediaQuery = window.matchMedia(MOBILE_MEDIA_QUERY);
        const handleChange = (event: MediaQueryListEvent) => {
            setIsMobileViewport(event.matches);
        };
        mediaQuery.addEventListener("change", handleChange);
        return () => mediaQuery.removeEventListener("change", handleChange);
    }, []);

    return isMobileViewport;
};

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

const ChannelWorkspace = ({ activeChannelId }: { activeChannelId: string | null }) => {
    const isMobileViewport = useIsMobileViewport();
    const navigate = useNavigate();
    const [mobileView, setMobileView] = useState<MobileView>(() =>
        activeChannelId ? "chat" : "channelList"
    );

    useEffect(() => {
        setMobileView(activeChannelId ? "chat" : "channelList");
    }, [activeChannelId]);

    const handleChannelSelect = useCallback(() => {
        if (isMobileViewport) {
            setMobileView("chat");
        }
    }, [isMobileViewport]);

    const handleBackToChannelList = useCallback(() => {
        if (!isMobileViewport) return;

        setMobileView("channelList");
        navigate("/");
    }, [isMobileViewport, navigate]);

    const pageClassName = [
        "channelPage",
        isMobileViewport ? "channelPage--mobile" : "",
        isMobileViewport && mobileView === "channelList"
            ? "channelPage--mobile-list"
            : "",
        isMobileViewport && mobileView === "chat" ? "channelPage--mobile-chat" : "",
    ]
        .filter(Boolean)
        .join(" ");

    return (
        <div className={pageClassName}>
            <ThemeSceneDecorations />
            <Sidebar
                isMobileViewport={isMobileViewport}
                mobileView={mobileView}
                onChannelSelect={handleChannelSelect}
            />
            <Chat
                isMobileViewport={isMobileViewport}
                mobileView={mobileView}
                onMobileBack={handleBackToChannelList}
            />
            <CreateChannelModal />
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
    const currentChannelId = useAppSelector((state) => state.channel.channelId);

    useEffect(() => {
        if (channelId && channelId !== currentChannelId) {
            dispatch(setChannelInfo({ channelId }));
        }
    }, [channelId, currentChannelId, dispatch]);

    return <ChannelWorkspace activeChannelId={channelId ?? null} />;
};

/** 認証ガード: 子ルートを Outlet 経由でレンダリングする layout route として使う。 */
const AuthGuard = () => {
    const user = useAppSelector((state) => state.user.user);
    const authReady = useAppSelector((state) => state.user.authReady);

    // onAuthStateChanged の初回発火前に redirect するとテストが直接 /settings 等を
    // 開いた際に /login → / へミスバウンスしてしまうため、解決を待つ。
    if (!authReady) {
        return null;
    }
    if (!user) {
        return <Navigate to="/login" replace />;
    }
    return <Outlet />;
};

export function App() {
    const user = useAppSelector((state) => state.user.user);
    const authReady = useAppSelector((state) => state.user.authReady);
    const theme = useAppSelector((state) => state.ui.theme);
    const dispatch = useAppDispatch();

    useEffect(() => {
        if (!isFirebaseConfigured()) return;

        const unsubscribe = auth.onAuthStateChanged(async (loginUser) => {
            if (!loginUser) {
                dispatch(logout());
                return;
            }

            // REV-002: publicProfiles を先に同期しないと messages create の
            // ルール (authorMatchesSelfPublicProfile) が初回投稿で落ちるため、
            // login() を dispatch する前に同期完了を待つ。
            try {
                await syncUserProfile({
                    uid: loginUser.uid,
                    displayName: loginUser.displayName,
                    photoUrl: loginUser.photoURL,
                });
            } catch (err) {
                reportError(err, "App.syncUserProfile", {
                    uid: loginUser.uid,
                });
                dispatch(
                    addToast({
                        kind: "error",
                        message:
                            "プロフィール同期に失敗しました。再度サインインしてください。",
                    })
                );
                dispatch(logout());
                return;
            }

            dispatch(
                login({
                    uid: loginUser.uid,
                    displayName: loginUser.displayName,
                    photoUrl: loginUser.photoURL,
                })
            );
        });

        return unsubscribe;
    }, [dispatch]);

    useEffect(() => {
        document.documentElement.setAttribute(
            "data-theme",
            THEME_DATA_ATTRIBUTE[theme],
        );
        document.documentElement.style.colorScheme = THEME_COLOR_SCHEME[theme];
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
                        element={
                            !authReady ? null : user ? (
                                <Navigate to="/" replace />
                            ) : (
                                <Login />
                            )
                        }
                    />
                    <Route element={<AuthGuard />}>
                        <Route
                            path="/"
                            element={<ChannelWorkspace activeChannelId={null} />}
                        />
                        <Route
                            path="/channels/:channelId"
                            element={<ChannelPageWrapper />}
                        />
                        <Route path="/settings" element={<SettingsPage />} />
                    </Route>
                    <Route path="*" element={<NotFoundPage />} />
                </Routes>
            </ErrorBoundary>
            <ToastContainer />
        </div>
    );
}
