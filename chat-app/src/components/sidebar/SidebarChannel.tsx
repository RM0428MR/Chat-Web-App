import "./SidebarChannel.scss";
import { useAppDispatch } from "../../app/hooks";
import { setChannelInfo } from "../../features/channelSlice";
import { ChannelDocument } from "../../Types";

type Props = {
    channel: ChannelDocument;
};

const SidebarChannel = ({ channel }: Props) => {
    const dispatch = useAppDispatch();
    return (
        <div
            className="sidebarChannel"
            onClick={() =>
                dispatch(
                    setChannelInfo({
                        channelId: channel.id,
                        channelName: channel.channelName,
                    })
                )
            }
        >
            <h4>
                <span className="sidebarChannelHash">#</span>
                {channel.channelName}
            </h4>
        </div>
    );
};

export default SidebarChannel;
