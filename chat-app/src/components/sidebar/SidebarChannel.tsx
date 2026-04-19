import { useState } from "react";
import SettingsIcon from "@mui/icons-material/Settings";
import "./SidebarChannel.scss";
import { useAppDispatch } from "../../app/hooks";
import { setChannelInfo } from "../../features/channelSlice";
import { ChannelDocument } from "../../Types";
import { useNavigate } from "react-router-dom";
import { ChannelSettingsModal } from "../modal/ChannelSettingsModal";
import { cx } from "../../utils/cx";

type SidebarChannelProps = {
    channel: ChannelDocument;
    isSelected: boolean;
    isDM?: boolean;
    label?: string;
    isUnread?: boolean;
    onBeforeNavigate?: () => void;
    onSelect?: () => void;
};

export const SidebarChannel = ({
    channel,
    isSelected,
    isDM = false,
    label,
    isUnread = false,
    onBeforeNavigate,
    onSelect,
}: SidebarChannelProps) => {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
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
                    "sidebarChannelButton--active": isSelected,
                    "sidebarChannelButton--unread": isUnread,
                })}
                onClick={handleClick}
                aria-current={isSelected ? "page" : undefined}
                type="button"
            >
                <span className="sidebarChannelHash" aria-hidden="true">
                    {isDM ? "@" : "#"}
                </span>
                <span className="sidebarChannelLabel">{displayName}</span>
                {isUnread && !isSelected && (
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
