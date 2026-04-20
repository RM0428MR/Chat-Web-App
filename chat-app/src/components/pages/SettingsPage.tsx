import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { updateProfile } from "firebase/auth";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { auth } from "../../firebase";
import { useAppSelector, useAppDispatch } from "../../app/hooks";
import { login } from "../../features/userSlice";
import { setTheme, addToast } from "../../features/uiSlice";
import type { ThemeMode } from "../../Types";
import { syncUserProfile } from "../../utils/syncUserProfile";
import { reportError } from "../../utils/reportError";
import { DISPLAY_NAME_MAX_LENGTH } from "../../constants/validation";
import { COMMON_MESSAGES } from "../../constants/messages";
import "./SettingsPage.scss";

export const SettingsPage = () => {
    const user = useAppSelector((state) => state.user.user);
    const theme = useAppSelector((state) => state.ui.theme);
    const dispatch = useAppDispatch();
    const navigate = useNavigate();

    const [displayName, setDisplayName] = useState(user?.displayName ?? "");
    const [saving, setSaving] = useState(false);

    const handleSaveDisplayName = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = displayName.trim();
        if (!trimmed || !auth.currentUser || !user) return;

        setSaving(true);
        try {
            await updateProfile(auth.currentUser, { displayName: trimmed });
            await syncUserProfile({
                uid: user.uid,
                displayName: trimmed,
                photoUrl: user.photoUrl,
            });
            dispatch(
                login({
                    uid: user.uid,
                    displayName: trimmed,
                    photoUrl: user.photoUrl,
                })
            );
            dispatch(addToast({ kind: "success", message: "表示名を更新しました" }));
        } catch (err) {
            reportError(err, "SettingsPage.handleSaveDisplayName", {
                uid: user.uid,
            });
            dispatch(addToast({ kind: "error", message: "表示名の更新に失敗しました" }));
        } finally {
            setSaving(false);
        }
    };

    const handleSignOut = async () => {
        try {
            await auth.signOut();
            navigate("/login");
        } catch (err) {
            reportError(err, "SettingsPage.handleSignOut", {
                uid: user?.uid ?? null,
            });
            dispatch(
                addToast({ kind: "error", message: COMMON_MESSAGES.LOGOUT_FAILED }),
            );
        }
    };

    return (
        <main className="settings">
            <header className="settingsHeader">
                <button
                    className="settingsBack"
                    onClick={() => navigate(-1)}
                    aria-label="戻る"
                    type="button"
                >
                    <ArrowBackIcon />
                </button>
                <h1>設定</h1>
            </header>

            <section className="settingsSection">
                <h2>プロフィール</h2>
                <form onSubmit={handleSaveDisplayName} className="settingsForm">
                    <label htmlFor="settings-displayname">表示名</label>
                    <div className="settingsInputGroup">
                        <input
                            id="settings-displayname"
                            type="text"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            maxLength={DISPLAY_NAME_MAX_LENGTH}
                            required
                        />
                        <button type="submit" disabled={saving || !displayName.trim()}>
                            {saving ? "保存中…" : "保存"}
                        </button>
                    </div>
                </form>
            </section>

            <section className="settingsSection">
                <h2>外観</h2>
                <div className="settingsTheme">
                    <label htmlFor="settings-theme">テーマ</label>
                    <select
                        id="settings-theme"
                        value={theme}
                        onChange={(e) => dispatch(setTheme(e.target.value as ThemeMode))}
                    >
                        <option value="dark">黒板</option>
                        <option value="light">ノート</option>
                    </select>
                </div>
            </section>

            <section className="settingsSection">
                <h2>アカウント</h2>
                <button
                    className="settingsSignOut"
                    onClick={handleSignOut}
                    type="button"
                >
                    ログアウト
                </button>
            </section>
        </main>
    );
};
