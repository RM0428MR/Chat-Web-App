import "./MemberList.scss";
import { Avatar } from "@mui/material";
import PeopleAltIcon from "@mui/icons-material/PeopleAlt";
import CloseIcon from "@mui/icons-material/Close";
import useChannelMembers, { ChannelMember } from "../../hooks/useChannelMembers";

type Props = {
    channelId: string | null;
    memberMap: Record<string, boolean> | undefined;
    onClose: () => void;
};

const MemberList = ({ channelId, memberMap, onClose }: Props) => {
    const { members, loading } = useChannelMembers(channelId, memberMap);

    return (
        <aside className="memberList" aria-label="メンバー一覧">
            <div className="memberListHeader">
                <PeopleAltIcon fontSize="small" />
                <h4>メンバー — {loading ? "…" : members.length}</h4>
                <button
                    className="memberListClose"
                    onClick={onClose}
                    aria-label="パネルを閉じる"
                    type="button"
                >
                    <CloseIcon fontSize="small" />
                </button>
            </div>

            <div className="memberListBody">
                {loading && (
                    <p className="memberListEmpty">読み込み中...</p>
                )}

                {!loading && members.length === 0 && (
                    <p className="memberListEmpty">
                        メンバーがいません
                    </p>
                )}

                {members.map((member: ChannelMember) => (
                    <div key={member.uid} className="memberListItem">
                        <Avatar
                            src={member.photoUrl ?? undefined}
                            alt={member.displayName}
                            sx={{ width: 32, height: 32 }}
                        />
                        <span className="memberListName">
                            {member.displayName}
                        </span>
                    </div>
                ))}
            </div>
        </aside>
    );
};

export default MemberList;
