import "./ChatHeader.scss";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PushPinIcon from "@mui/icons-material/PushPin";
import PeopleAltIcon from "@mui/icons-material/PeopleAlt";
import SearchIcon from "@mui/icons-material/Search";
import HelpIcon from "@mui/icons-material/Help";
import MenuIcon from "@mui/icons-material/Menu";
import { useAppDispatch } from "../../app/hooks";
import { toggleSidebar } from "../../features/uiSlice";
import PinnedMessages from "./PinnedMessages";
import usePinnedMessages from "../../hooks/usePinnedMessages";

type Props = {
    channelName: string | null;
    searchQuery: string;
    onSearchChange: (query: string) => void;
    showPinnedMessages: boolean;
    onTogglePinnedMessages: () => void;
    onUnpinMessage: (messageId: string) => void;
    onNavigateToMessage: (messageId: string) => void;
};

const ChatHeader = ({
    channelName,
    searchQuery,
    onSearchChange,
    showPinnedMessages,
    onTogglePinnedMessages,
    onUnpinMessage,
    onNavigateToMessage,
}: Props) => {
    const dispatch = useAppDispatch();
    const { pinnedMessages } = usePinnedMessages();

    return (
        <header className="chatHeader">
            <div className="chatHeaderLeft">
                <button
                    className="chatHeaderMenuButton"
                    onClick={() => dispatch(toggleSidebar())}
                    aria-label="サイドバーを開閉"
                    type="button"
                >
                    <MenuIcon />
                </button>
                <h3>
                    <span className="chatHeaderHash" aria-hidden="true">
                        #
                    </span>
                    {channelName ?? "チャンネル未選択"}
                </h3>
            </div>

            <div className="chatHeaderRight">
                <button className="chatHeaderIcon" aria-label="通知" type="button">
                    <NotificationsIcon />
                </button>
                <div className="chatHeaderPinWrapper">
                    <button
                        className={`chatHeaderIcon${showPinnedMessages ? " chatHeaderIcon--active" : ""}`}
                        aria-label="ピン留め"
                        type="button"
                        onClick={onTogglePinnedMessages}
                    >
                        <PushPinIcon />
                        {pinnedMessages.length > 0 && (
                            <span className="chatHeaderPinBadge">
                                {pinnedMessages.length}
                            </span>
                        )}
                    </button>
                    {showPinnedMessages && (
                        <PinnedMessages
                            onUnpin={onUnpinMessage}
                            onClose={onTogglePinnedMessages}
                            onNavigate={onNavigateToMessage}
                        />
                    )}
                </div>
                <button className="chatHeaderIcon" aria-label="メンバー一覧" type="button">
                    <PeopleAltIcon />
                </button>
                <div className="chatHeaderSearch">
                    <label htmlFor="header-search" className="srOnly">
                        メッセージを検索
                    </label>
                    <input
                        id="header-search"
                        type="search"
                        placeholder="検索"
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                    />
                    <SearchIcon aria-hidden="true" />
                </div>
                <button className="chatHeaderIcon" aria-label="ヘルプ" type="button">
                    <HelpIcon />
                </button>
            </div>
        </header>
    );
};

export default ChatHeader;
