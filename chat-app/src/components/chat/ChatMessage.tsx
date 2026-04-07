import { memo } from "react";
import "./ChatMessage.scss";
import { Avatar } from "@mui/material";
import { MessageDocument } from "../../Types";

type Props = {
    message: MessageDocument;
};

const ChatMessage = memo(({ message: doc }: Props) => {
    const formattedTimestamp = doc.timestamp
        ? doc.timestamp.toDate().toLocaleString("ja-JP")
        : "";

    return (
        <div className="message">
            <Avatar src={doc.user?.photo ?? undefined} alt={doc.user?.displayName ?? "ユーザー"} />
            <div className="messageInfo">
                <h4>
                    {doc.user?.displayName ?? "不明なユーザー"}
                    <span className="messageTimestamp">{formattedTimestamp}</span>
                </h4>
                <p>{doc.message}</p>
            </div>
        </div>
    );
});

ChatMessage.displayName = "ChatMessage";

export default ChatMessage;
