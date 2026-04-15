import { useCallback } from "react";
import { useAppSelector } from "../app/hooks";
import { ChannelDocument } from "../Types";
import { markChannelRead } from "./channelReadState";

type MarkAsReadTarget = Pick<ChannelDocument, "id" | "lastMessageAt"> | string | null | undefined;

const useMarkAsRead = () => {
    const user = useAppSelector((state) => state.user.user);

    return useCallback(
        (target: MarkAsReadTarget) => {
            if (!user || !target) {
                return;
            }

            markChannelRead(user.uid, target);
        },
        [user]
    );
};

export default useMarkAsRead;
