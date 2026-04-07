import { useEffect } from "react";
import "./App.scss";
import { useAppDispatch, useAppSelector } from "./app/hooks";
import Chat from "./components/chat/Chat";
import Sidebar from "./components/sidebar/Sidebar";
import Login from "./components/login/Login";
import { auth, isFirebaseConfigured, getMissingFirebaseKeys } from "./firebase";
import { login, logout } from "./features/userSlice";
import { ErrorBoundary } from "react-error-boundary";
import { ErrorFallBack } from "./utils/ErrorFallBack";

/** Firebase 未設定時に表示するセットアップガイド */
const FirebaseSetupGuide = () => {
  const missing = getMissingFirebaseKeys();
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: "100vh",
        backgroundColor: "rgb(31, 15, 49)",
        color: "#fff",
        gap: "16px",
        padding: "20px",
        fontFamily: "'Noto Sans JP', sans-serif",
      }}
    >
      <h2>Firebase の設定が必要です</h2>
      <p style={{ color: "#7b7c85", maxWidth: 480, textAlign: "center" }}>
        <code>.env.example</code> を参考に <code>.env</code> ファイルを作成し、
        Firebase プロジェクトの設定値を記入してください。
      </p>
      <div
        style={{
          backgroundColor: "#1a1025",
          borderRadius: 8,
          padding: "16px 24px",
          maxWidth: 480,
          width: "100%",
        }}
      >
        <p style={{ color: "#ff6b6b", fontSize: "0.85rem", marginBottom: 8 }}>
          不足している環境変数:
        </p>
        <ul style={{ color: "#7b7c85", fontSize: "0.85rem", paddingLeft: 20 }}>
          {missing.map((key) => (
            <li key={key}>
              <code>{key}</code>
            </li>
          ))}
        </ul>
      </div>
      <p style={{ color: "#7b7c85", fontSize: "0.8rem" }}>
        設定後、開発サーバーを再起動してください。
      </p>
    </div>
  );
};

function App() {
  const user = useAppSelector((state) => state.user.user);
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!isFirebaseConfigured()) return;

    const unsubscribe = auth.onAuthStateChanged((loginUser) => {
      if (loginUser) {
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

  if (!isFirebaseConfigured()) {
    return <FirebaseSetupGuide />;
  }

  return (
    <div className="App">
      {user ? (
        <ErrorBoundary FallbackComponent={ErrorFallBack}>
          <Sidebar />
          <Chat />
        </ErrorBoundary>
      ) : (
        <Login />
      )}
    </div>
  );
}

export default App;
