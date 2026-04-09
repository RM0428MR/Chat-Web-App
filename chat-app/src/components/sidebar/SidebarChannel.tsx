import "./SidebarChannel.scss";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { setChannelInfo } from "../../features/channelSlice";
import { ChannelDocument } from "../../Types";
import { useNavigate } from "react-router-dom";

type Props = {
    channel: ChannelDocument;
    isDM?: boolean;
};

const SidebarChannel = ({ channel, isDM = false }: Props) => {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const currentChannelId = useAppSelector((state) => state.channel.channelId);
    const isActive = currentChannelId === channel.id;

    const handleClick = () => {
        dispatch(
            setChannelInfo({
                channelId: channel.id,
                channelName: channel.channelName,
            })
        );
        navigate(`/channels/${channel.id}`);
    };

    return (
        <li className="sidebarChannel">
            <button
                className={`sidebarChannelButton ${isActive ? "sidebarChannelButton--active" : ""}`}
                onClick={handleClick}
                aria-current={isActive ? "page" : undefined}
                type="button"
            >
                <span className="sidebarChannelHash" aria-hidden="true">
                    {isDM ? "@" : "#"}
                </span>
                {channel.channelName}
            </button>
        </li>
    );
};

export default SidebarChannel;
