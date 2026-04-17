import { useEffect, useMemo, useState } from "react";
import "./Sidebar.scss";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import AddIcon from "@mui/icons-material/Add";
import ChatIcon from "@mui/icons-material/Chat";
import SidebarChannel from "./SidebarChannel";
import SettingsIcon from "@mui/icons-material/Settings";
import { useNavigate } from "react-router-dom";
import { auth } from "../../firebase";
import { useAppSelector, useAppDispatch } from "../../app/hooks";
import useCollection from "../../hooks/useCollection";
import { setChannelInfo } from "../../features/channelSlice";
import useUnreadChannels from "../../hooks/useUnreadChannels";
import useMarkAsRead from "../../hooks/useMarkAsRead";
import { setCreateChannelModalOpen, toggleTheme } from "../../features/uiSlice";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import LightModeIcon from "@mui/icons-material/LightMode";
import CreateDMModal from "../modal/CreateDMModal";
import { ChannelDocument, UserDocument } from "../../Types";

type Props = {
    isMobileViewport?: boolean;
    mobileView?: "channelList" | "chat";
    onChannelSelect?: () => void;
};

export const getDirectMessagePeerId = (
    channel: ChannelDocument,
    currentUserId: string | null | undefined
) => {
    if (!currentUserId) return null;
    return Object.keys(channel.members).find((memberId) => memberId !== currentUserId) ?? null;
};

export const buildDirectMessageLabel = (
    channel: ChannelDocument,
    currentUserId: string | null | undefined,
    usersById: Map<string, UserDocument>
) => {
    const peerId = getDirectMessagePeerId(channel, currentUserId);
    if (!peerId) return "DM";

    const peer = usersById.get(peerId);
    const displayName = peer?.displayName.trim() || peerId.slice(0, 8);
    return displayName;
};

const Sidebar = ({
    isMobileViewport = false,
    mobileView = "channelList",
    onChannelSelect,
}: Props) => {
    const user = useAppSelector((state) => state.user.user);
    const currentChannel = useAppSelector((state) => state.channel);
    const theme = useAppSelector((state) => state.ui.theme);
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const { documents: channels, loading, error } = useCollection("channels");
    const { documents: users } = useCollection("users");
    const unreadChannelIds = useUnreadChannels(channels, currentChannel.channelId);
    const markAsRead = useMarkAsRead();
    const [dmModalOpen, setDmModalOpen] = useState(false);
    const usersById = useMemo(
        () => new Map(users.map((candidate) => [candidate.id, candidate] as const)),
        [users]
    );

    const publicChannels = channels.filter((ch) => !ch.isDM);
    const dmChannels = channels.filter((ch) => ch.isDM);
    const currentChannelDocument =
        channels.find((channel) => channel.id === currentChannel.channelId) ?? null;

    const handleAddChannel = () => {
        dispatch(setCreateChannelModalOpen(true));
    };

    useEffect(() => {
        if (!currentChannel.channelId) return;

        const selectedChannel = channels.find(
            (channel) => channel.id === currentChannel.channelId
        );
        if (!selectedChannel) return;

        const nextName = selectedChannel.isDM
            ? buildDirectMessageLabel(selectedChannel, user?.uid, usersById)
            : selectedChannel.channelName;

        if (
            currentChannel.channelName === nextName &&
            currentChannel.isDM === selectedChannel.isDM
        ) {
            return;
        }

        dispatch(
            setChannelInfo({
                channelId: selectedChannel.id,
                channelName: nextName,
                isDM: selectedChannel.isDM,
            })
        );
    }, [channels, currentChannel, dispatch, user?.uid, usersById]);

    return (
        <>
            <nav
                className={`sidebar${isMobileViewport ? " sidebar--mobile" : ""}${
                    isMobileViewport && mobileView === "chat"
                        ? " sidebar--mobile-hidden"
                        : ""
                }`}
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
                                    isUnread={unreadChannelIds.has(channel.id)}
                                    onBeforeNavigate={() => {
                                        markAsRead(currentChannelDocument ?? currentChannel.channelId);
                                        markAsRead(channel);
                                    }}
                                    onSelect={onChannelSelect}
                                />
                            ))}
                        </ul>

                        <div className="sidebarChannelsHeader">
                            <div className="sidebarHeader">
                                <ExpandMoreIcon aria-hidden="true" />
                                <h4>ダイレクトメッセージ</h4>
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
                                    isDM
                                    label={buildDirectMessageLabel(channel, user?.uid, usersById)}
                                    isUnread={unreadChannelIds.has(channel.id)}
                                    onBeforeNavigate={() => {
                                        markAsRead(currentChannelDocument ?? currentChannel.channelId);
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
                                onClick={() => auth.signOut()}
                                aria-label="ログアウト"
                                type="button"
                            >
                                <img
                                    src={user?.photo ?? undefined}
                                    alt={user?.displayName ?? "ユーザーアバター"}
                                />
                            </button>
                            <div className="accountName">
                                <h4>{user?.displayName}</h4>
                                <span>{user ? `#${user.uid.substring(0, 4)}` : ""}</span>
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

export default Sidebar;
