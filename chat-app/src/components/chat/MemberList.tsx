import "./MemberList.scss";
import { useEffect, useMemo, useState } from "react";
import { Avatar } from "@mui/material";
import PeopleAltIcon from "@mui/icons-material/PeopleAlt";
import CloseIcon from "@mui/icons-material/Close";
import { doc, setDoc } from "firebase/firestore";
import type { ChannelMember } from "../../hooks/useChannelMembers";
import type { UserInfo } from "../../hooks/useUsers";
import { useAppDispatch } from "../../app/hooks";
import { db } from "../../firebase";
import { addToast } from "../../features/uiSlice";
import { humanizeFirebaseError, reportError } from "../../utils/reportError";
import { FIRESTORE_PATHS } from "../../constants/firestorePaths";

type MemberListProps = {
    channelId: string | null;
    memberMap: Record<string, boolean> | undefined;
    isPublic: boolean;
    currentUserId: string;
    members: ChannelMember[];
    membersLoading: boolean;
    membersError: string | null;
    users: UserInfo[];
    usersLoading: boolean;
    onClose: () => void;
};

export const MemberList = ({
    channelId,
    memberMap,
    isPublic,
    currentUserId,
    members,
    membersLoading,
    membersError,
    users,
    usersLoading,
    onClose,
}: MemberListProps) => {
    const dispatch = useAppDispatch();
    const [selectedUid, setSelectedUid] = useState("");
    const [inviting, setInviting] = useState(false);
    const [inviteError, setInviteError] = useState<string | null>(null);

    const canInvite = Boolean(
        channelId &&
            currentUserId &&
            !isPublic &&
            memberMap?.[currentUserId] === true
    );
    const availableUsers = useMemo(
        () =>
            users.filter((user) => {
                if (user.uid === currentUserId) return false;
                return memberMap?.[user.uid] !== true;
            }),
        [currentUserId, memberMap, users]
    );

    useEffect(() => {
        if (availableUsers.length === 0) {
            setSelectedUid("");
            return;
        }
        if (!selectedUid || !availableUsers.some((user) => user.uid === selectedUid)) {
            const firstUser = availableUsers[0];
            if (firstUser) {
                setSelectedUid(firstUser.uid);
            }
        }
    }, [availableUsers, selectedUid]);

    const handleInvite = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        if (!channelId || !selectedUid) return;

        setInviting(true);
        setInviteError(null);

        try {
            await setDoc(
                doc(db, FIRESTORE_PATHS.CHANNELS, channelId),
                {
                    members: {
                        [selectedUid]: true,
                    },
                },
                { merge: true }
            );

            const invitedUser = users.find((user) => user.uid === selectedUid);
            dispatch(
                addToast({
                    kind: "success",
                    message: `${invitedUser?.displayName ?? selectedUid} を招待しました`,
                })
            );
            setSelectedUid("");
        } catch (err) {
            reportError(err, "MemberList.handleInvite", { channelId, selectedUid });
            setInviteError(humanizeFirebaseError(err));
        } finally {
            setInviting(false);
        }
    };

    return (
        <aside className="memberList" aria-label="メンバー一覧">
            <div className="memberListHeader">
                <PeopleAltIcon fontSize="small" />
                <h4>メンバー — {membersLoading ? "…" : members.length}</h4>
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
                {membersLoading && (
                    <p className="memberListEmpty">読み込み中...</p>
                )}

                {!membersLoading && members.length === 0 && (
                    <p className="memberListEmpty">
                        メンバーがいません
                    </p>
                )}

                {membersError && (
                    <p className="memberListEmpty" role="alert">
                        {membersError}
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

                {canInvite && (
                    <form onSubmit={handleInvite} className="memberListInvite">
                        <label htmlFor="invite-user" className="memberListInviteLabel">
                            ユーザーを招待
                        </label>
                        <select
                            id="invite-user"
                            value={selectedUid}
                            onChange={(e) => setSelectedUid(e.target.value)}
                            disabled={inviting || usersLoading || availableUsers.length === 0}
                            className="memberListInviteSelect"
                        >
                            {availableUsers.length === 0 ? (
                                <option value="">招待できるユーザーがいません</option>
                            ) : (
                                availableUsers.map((user) => (
                                    <option key={user.uid} value={user.uid}>
                                        {user.displayName}
                                    </option>
                                ))
                            )}
                        </select>

                        {inviteError && (
                            <p className="memberListEmpty" role="alert">
                                {inviteError}
                            </p>
                        )}

                        <button
                            type="submit"
                            className="memberListInviteButton"
                            disabled={inviting || !selectedUid || availableUsers.length === 0}
                        >
                            {inviting ? "招待中..." : "招待"}
                        </button>
                    </form>
                )}
            </div>
        </aside>
    );
};
