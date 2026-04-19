import { useMemo, useState } from "react";
import "./Sidebar.scss";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import AddIcon from "@mui/icons-material/Add";
import ChatIcon from "@mui/icons-material/Chat";
import { SidebarChannel } from "./SidebarChannel";
import SettingsIcon from "@mui/icons-material/Settings";
import { useNavigate } from "react-router-dom";
import { auth } from "../../firebase";
import { useAppSelector, useAppDispatch } from "../../app/hooks";
import { useChannels } from "../../hooks/useChannels";
import { useUserDirectory } from "../../hooks/useUserDirectory";
import { useUnreadChannels } from "../../hooks/useUnreadChannels";
import { useMarkAsRead } from "../../hooks/useMarkAsRead";
import { addToast, setCreateChannelModalOpen, toggleTheme } from "../../features/uiSlice";
import { reportError } from "../../utils/reportError";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import LightModeIcon from "@mui/icons-material/LightMode";
import { CreateDMModal } from "../modal/CreateDMModal";
import { getDirectMessageLabel } from "../../utils/dm";
import { cx } from "../../utils/cx";
import { COMMON_MESSAGES } from "../../constants/messages";

type SidebarProps = {
    isMobileViewport?: boolean;
    mobileView?: "channelList" | "chat";
    onChannelSelect?: () => void;
};

/** サイドバーのアカウント表示で UID の先頭から見せる文字数 (識別性と長さのバランス) */
const UID_PREFIX_LENGTH = 4;

export const Sidebar = ({
    isMobileViewport = false,
    mobileView = "channelList",
    onChannelSelect,
}: SidebarProps) => {
    const user = useAppSelector((state) => state.user.user);
    const currentChannelId = useAppSelector((state) => state.channel.channelId);
    const theme = useAppSelector((state) => state.ui.theme);
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const { documents: channels, loading, error } = useChannels();
    const { documents: users } = useUserDirectory();
    const unreadChannelIds = useUnreadChannels(channels, currentChannelId);
    const markAsRead = useMarkAsRead();
    const [dmModalOpen, setDmModalOpen] = useState(false);
    const usersById = useMemo(
        () => new Map(users.map((candidate) => [candidate.id, candidate] as const)),
        [users]
    );

    const publicChannels = channels.filter((ch) => !ch.isDM);
    const dmChannels = channels.filter((ch) => ch.isDM);
    const currentChannelDocument =
        channels.find((channel) => channel.id === currentChannelId) ?? null;

    const handleAddChannel = () => {
        dispatch(setCreateChannelModalOpen(true));
    };

    return (
        <>
            <nav
                className={cx("sidebar", {
                    "sidebar--mobile": isMobileViewport,
                    "sidebar--mobile-hidden": isMobileViewport && mobileView === "chat",
                })}
                aria-label="チャンネル一覧"
                aria-hidden={isMobileViewport && mobileView === "chat" ? true : undefined}
            >
                <div className="sidebarRight">
                    <div className="sidebarTop">
                        <div className="sidebarTopBrand">
                            <div className="serverIcon">
                                <img src="/ChatAppIcon.png" alt="Chat app logo" />
                            </div>
                            <h3>{user?.displayName ?? "Chat"}</h3>
                        </div>
                        <ExpandMoreIcon aria-hidden="true" />
                    </div>

                    <div className="sidebarChannels">
                        <div className="sidebarChannelsHeader">
                            <div className="sidebarHeader">
                                <ExpandMoreIcon aria-hidden="true" />
                                <h4>チャンネル</h4>
                            </div>
                            <button
                                className="sidebarAddButton"
                                onClick={handleAddChannel}
                                aria-label="チャンネルを作成"
                                type="button"
                            >
                                <AddIcon />
                            </button>
                        </div>

                        <ul className="sidebarChannelList">
                            {loading && (
                                <li className="sidebarStatus" aria-live="polite">
                                    読み込み中…
                                </li>
                            )}
                            {error && (
                                <li className="sidebarError" role="alert">
                                    {error}
                                </li>
                            )}
                            {!loading && !error && publicChannels.length === 0 && (
                                <li className="sidebarStatus">チャンネルがありません</li>
                            )}
                            {publicChannels.map((channel) => (
                                <SidebarChannel
                                    channel={channel}
                                    key={channel.id}
                                    isSelected={channel.id === currentChannelId}
                                    isUnread={unreadChannelIds.has(channel.id)}
                                    onBeforeNavigate={() => {
                                        markAsRead(currentChannelDocument ?? currentChannelId);
                                        markAsRead(channel);
                                    }}
                                    onSelect={onChannelSelect}
                                />
                            ))}
                        </ul>

                        <div className="sidebarChannelsHeader">
                            <div className="sidebarHeader">
                                <ExpandMoreIcon aria-hidden="true" />
                                <h4>{COMMON_MESSAGES.DIRECT_MESSAGE_LABEL}</h4>
                            </div>
                            <button
                                className="sidebarAddButton"
                                onClick={() => setDmModalOpen(true)}
                                aria-label="DM を作成"
                                type="button"
                            >
                                <ChatIcon fontSize="small" />
                            </button>
                        </div>

                        <ul className="sidebarChannelList">
                            {!loading && dmChannels.length === 0 && (
                                <li className="sidebarStatus">DM はありません</li>
                            )}
                            {dmChannels.map((channel) => (
                                <SidebarChannel
                                    channel={channel}
                                    key={channel.id}
                                    isSelected={channel.id === currentChannelId}
                                    isDM
                                    label={getDirectMessageLabel(channel, user?.uid, usersById)}
                                    isUnread={unreadChannelIds.has(channel.id)}
                                    onBeforeNavigate={() => {
                                        markAsRead(currentChannelDocument ?? currentChannelId);
                                        markAsRead(channel);
                                    }}
                                    onSelect={onChannelSelect}
                                />
                            ))}
                        </ul>
                    </div>

                    <div className="sidebarFooter">
                        <div className="sidebarAccount">
                            <button
                                className="sidebarAvatarButton"
                                onClick={async () => {
                                    try {
                                        await auth.signOut();
                                    } catch (err) {
                                        reportError(err, "Sidebar.signOut");
                                        dispatch(
                                            addToast({
                                                kind: "error",
                                                message: COMMON_MESSAGES.LOGOUT_FAILED,
                                            })
                                        );
                                    }
                                }}
                                aria-label="ログアウト"
                                type="button"
                            >
                                {user?.photoUrl ? (
                                    <img
                                        src={user.photoUrl ?? undefined}
                                        alt={user.displayName ?? "ユーザーアバター"}
                                    />
                                ) : (
                                    <span
                                        className="sidebarAvatarFallback"
                                        aria-hidden="true"
                                    >
                                        {(user?.displayName ?? "?").charAt(0)}
                                    </span>
                                )}
                            </button>
                            <div className="accountName">
                                <h4>{user?.displayName}</h4>
                                <span>{user ? `#${user.uid.substring(0, UID_PREFIX_LENGTH)}` : ""}</span>
                            </div>
                        </div>
                        <div className="sidebarVoice">
                            <button
                                className="sidebarIconButton"
                                onClick={() => dispatch(toggleTheme())}
                                aria-label={
                                    theme === "dark"
                                        ? "ノートテーマに切替"
                                        : "黒板テーマに切替"
                                }
                                type="button"
                            >
                                {theme === "dark" ? <LightModeIcon /> : <DarkModeIcon />}
                            </button>
                            <button
                                className="sidebarIconButton"
                                aria-label="設定"
                                type="button"
                                onClick={() => navigate("/settings")}
                            >
                                <SettingsIcon />
                            </button>
                        </div>
                    </div>
                </div>
            </nav>
            <CreateDMModal open={dmModalOpen} onClose={() => setDmModalOpen(false)} />
        </>
    );
};
