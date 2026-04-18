import { useState } from "react";
import SettingsIcon from "@mui/icons-material/Settings";
import "./SidebarChannel.scss";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { setChannelInfo } from "../../features/channelSlice";
import { ChannelDocument } from "../../Types";
import { useNavigate } from "react-router-dom";
import ChannelSettingsModal from "../modal/ChannelSettingsModal";
import { cx } from "../../utils/cx";

type Props = {
    channel: ChannelDocument;
    isDM?: boolean;
    label?: string;
    isUnread?: boolean;
    onBeforeNavigate?: () => void;
    onSelect?: () => void;
};

const SidebarChannel = ({
    channel,
    isDM = false,
    label,
    isUnread = false,
    onBeforeNavigate,
    onSelect,
}: Props) => {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const currentChannelId = useAppSelector((state) => state.channel.channelId);
    const isActive = currentChannelId === channel.id;
    const [settingsOpen, setSettingsOpen] = useState(false);
    const displayName = isDM ? (label?.trim() || channel.channelName) : channel.channelName;

    const handleClick = () => {
        onBeforeNavigate?.();
        dispatch(setChannelInfo({ channelId: channel.id }));
        onSelect?.();
        navigate(`/channels/${channel.id}`);
    };

    return (
        <li className="sidebarChannel">
            <button
                className={cx("sidebarChannelButton", {
                    "sidebarChannelButton--active": isActive,
                    "sidebarChannelButton--unread": isUnread,
                })}
                onClick={handleClick}
                aria-current={isActive ? "page" : undefined}
                type="button"
            >
                <span className="sidebarChannelHash" aria-hidden="true">
                    {isDM ? "@" : "#"}
                </span>
                <span className="sidebarChannelLabel">{displayName}</span>
                {isUnread && !isActive && (
                    <>
                        <span className="sidebarChannelUnreadDot" aria-hidden="true" />
                        <span className="srOnly">未読</span>
                    </>
                )}
            </button>
            {!isDM && (
                <button
                    className="sidebarChannelSettings"
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    aria-label="チャンネル設定"
                >
                    <SettingsIcon fontSize="small" />
                </button>
            )}
            {settingsOpen && (
                <ChannelSettingsModal
                    open={settingsOpen}
                    onClose={() => setSettingsOpen(false)}
                    channel={channel}
                />
            )}
        </li>
    );
};

export default SidebarChannel;
