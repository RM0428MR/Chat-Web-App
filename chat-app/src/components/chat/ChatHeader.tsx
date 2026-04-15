import "./ChatHeader.scss";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PushPinIcon from "@mui/icons-material/PushPin";
import PeopleAltIcon from "@mui/icons-material/PeopleAlt";
import SearchIcon from "@mui/icons-material/Search";
import HelpIcon from "@mui/icons-material/Help";
import MenuIcon from "@mui/icons-material/Menu";
import { useAppDispatch } from "../../app/hooks";
import { toggleSidebar } from "../../features/uiSlice";

type Props = {
    channelName: string | null;
    searchQuery: string;
    onSearchChange: (query: string) => void;
};

const ChatHeader = ({ channelName, searchQuery, onSearchChange }: Props) => {
    const dispatch = useAppDispatch();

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
                <button className="chatHeaderIcon" aria-label="ピン留め" type="button">
                    <PushPinIcon />
                </button>
                <button className="chatHeaderIcon" aria-label="メンバー一覧" type="button">
                    <PeopleAltIcon />
                </button>
                <div className="chatHeaderSearch">
                    <label htmlFor="header-search" className="srOnly">
                        読み込み済みメッセージを検索
                    </label>
                    <input
                        id="header-search"
                        type="search"
                        placeholder="読み込み済みメッセージを検索"
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        maxLength={100}
                        aria-describedby="header-search-help"
                    />
                    <span id="header-search-help" className="srOnly">
                        現在読み込まれているメッセージのみを検索します。
                    </span>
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
