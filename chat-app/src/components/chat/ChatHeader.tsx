import "./ChatHeader.scss";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import PushPinIcon from "@mui/icons-material/PushPin";
import PeopleAltIcon from "@mui/icons-material/PeopleAlt";
import SearchIcon from "@mui/icons-material/Search";
import { PinnedMessages } from "./PinnedMessages";
import { MemberList } from "./MemberList";
import type { MessageDocument } from "../../Types";
import type { ChannelMember } from "../../hooks/useChannelMembers";
import type { UserInfo } from "../../hooks/useUsers";
import { MESSAGE_SEARCH_QUERY_MAX_LENGTH } from "../../constants/validation";

type ChatHeaderProps = {
    channelName: string | null;
    isDirectMessage: boolean;
    channelId: string | null;
    memberMap: Record<string, boolean> | undefined;
    channelIsPublic: boolean;
    searchQuery: string;
    onSearchChange: (query: string) => void;
    pinnedMessages: MessageDocument[];
    pinnedMessagesLoading: boolean;
    showPinnedMessages: boolean;
    onTogglePinnedMessages: () => void;
    onUnpinMessage: (messageId: string) => void;
    onNavigateToMessage: (messageId: string) => void;
    showMemberList: boolean;
    onToggleMemberList: () => void;
    currentUserId: string;
    members: ChannelMember[];
    membersLoading: boolean;
    membersError: string | null;
    users: UserInfo[];
    usersLoading: boolean;
    showBackButton: boolean;
    onBack?: () => void;
};

export const ChatHeader = ({
    channelName,
    isDirectMessage,
    channelId,
    memberMap,
    channelIsPublic,
    searchQuery,
    onSearchChange,
    pinnedMessages,
    pinnedMessagesLoading,
    showPinnedMessages,
    onTogglePinnedMessages,
    onUnpinMessage,
    onNavigateToMessage,
    showMemberList,
    onToggleMemberList,
    currentUserId,
    members,
    membersLoading,
    membersError,
    users,
    usersLoading,
    showBackButton,
    onBack,
}: ChatHeaderProps) => {
    const hasActiveChannel = Boolean(channelId);

    return (
        <header className="chatHeader">
            <div className="chatHeaderLeft">
                {showBackButton && onBack && (
                    <button
                        className="chatHeaderBackButton"
                        onClick={onBack}
                        aria-label="チャンネル一覧へ戻る"
                        type="button"
                    >
                        <ArrowBackRoundedIcon />
                    </button>
                )}
                <h3>
                    <span className="chatHeaderHash" aria-hidden="true">
                        {isDirectMessage ? "@" : "#"}
                    </span>
                    {channelName ?? "チャンネル未選択"}
                </h3>
            </div>

            <div className="chatHeaderRight">
                <div className="chatHeaderPinWrapper">
                    <button
                        className={`chatHeaderIcon${showPinnedMessages ? " chatHeaderIcon--active" : ""}`}
                        aria-label="ピン留め"
                        type="button"
                        onClick={onTogglePinnedMessages}
                        disabled={!hasActiveChannel}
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
                            pinnedMessages={pinnedMessages}
                            loading={pinnedMessagesLoading}
                            onUnpin={onUnpinMessage}
                            onClose={onTogglePinnedMessages}
                            onNavigate={onNavigateToMessage}
                        />
                    )}
                </div>
                <div className="chatHeaderMemberWrapper">
                    <button
                        className={`chatHeaderIcon${showMemberList ? " chatHeaderIcon--active" : ""}`}
                        aria-label="メンバー一覧"
                        type="button"
                        onClick={onToggleMemberList}
                        disabled={!hasActiveChannel}
                    >
                        <PeopleAltIcon />
                        {memberMap && Object.keys(memberMap).length > 0 && (
                            <span className="chatHeaderMemberBadge">
                                {Object.values(memberMap).filter(Boolean).length}
                            </span>
                        )}
                    </button>
                        {showMemberList && (
                            <MemberList
                                channelId={channelId}
                                memberMap={memberMap}
                                isPublic={channelIsPublic}
                                currentUserId={currentUserId}
                                members={members}
                                membersLoading={membersLoading}
                                membersError={membersError}
                                users={users}
                                usersLoading={usersLoading}
                                onClose={onToggleMemberList}
                            />
                        )}
                </div>
                <div
                    className={`chatHeaderSearch${searchQuery.trim() ? " chatHeaderSearch--active" : ""}`}
                >
                    <label htmlFor="header-search" className="srOnly">
                        読み込み済みメッセージを検索
                    </label>
                    <input
                        id="header-search"
                        type="search"
                        placeholder="読み込み済みメッセージを検索"
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        maxLength={MESSAGE_SEARCH_QUERY_MAX_LENGTH}
                        aria-describedby="header-search-help"
                        disabled={!hasActiveChannel}
                    />
                    <span id="header-search-help" className="srOnly">
                        現在読み込まれているメッセージのみを検索します。
                    </span>
                    <SearchIcon aria-hidden="true" />
                </div>
            </div>
        </header>
    );
};
