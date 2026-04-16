import { useEffect, useState } from "react";
import { useAppSelector } from "../app/hooks";
import { ChannelDocument } from "../Types";
import { READ_STATE_CHANGED_EVENT, getUnreadChannelIds, loadReadState } from "./channelReadState";

const useUnreadChannels = (channels: ChannelDocument[], activeChannelId: string | null) => {
    const user = useAppSelector((state) => state.user.user);
    const [unreadChannelIds, setUnreadChannelIds] = useState<Set<string>>(() => new Set());

    useEffect(() => {
        if (!user) {
            setUnreadChannelIds(new Set());
            return;
        }

        const refresh = () => {
            const readState = loadReadState(user.uid);
            setUnreadChannelIds(getUnreadChannelIds(channels, readState, activeChannelId));
        };

        refresh();

        window.addEventListener(READ_STATE_CHANGED_EVENT, refresh);
        window.addEventListener("storage", refresh);

        return () => {
            window.removeEventListener(READ_STATE_CHANGED_EVENT, refresh);
            window.removeEventListener("storage", refresh);
        };
    }, [channels, activeChannelId, user]);

    return unreadChannelIds;
};

export default useUnreadChannels;
