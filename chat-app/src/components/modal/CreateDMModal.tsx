import { useCallback, useEffect, useRef, useState } from "react";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    serverTimestamp,
    setDoc,
    where,
} from "firebase/firestore";
import Modal from "./Modal";
import "./CreateDMModal.scss";
import { db } from "../../firebase";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { addToast } from "../../features/uiSlice";
import { useNavigate } from "react-router-dom";
import useUserDirectory from "../../hooks/useUserDirectory";
import { setChannelInfo } from "../../features/channelSlice";
import { UserDocument } from "../../Types";
import { humanizeFirebaseError, reportError } from "../../utils/reportError";
import { cx } from "../../utils/cx";
import { buildDirectMessageChannelId } from "../../utils/dm";
import { useResetOnClose } from "../../hooks/useResetOnClose";

type Props = {
    open: boolean;
    onClose: () => void;
};

const DM_NAME_FALLBACK = "DM";

const resolveDisplayName = (user: UserDocument) => {
    const name = user.displayName.trim();
    return name || user.id.slice(0, 8);
};

const resolveChannelLabel = (user: UserDocument) => `@${resolveDisplayName(user)}`;

const CreateDMModal = ({ open, onClose }: Props) => {
    const dispatch = useAppDispatch();
    const currentUser = useAppSelector((state) => state.user.user);
    const navigate = useNavigate();
    const { documents: users, loading: usersLoading, error: usersError } = useUserDirectory();
    const [searchQuery, setSearchQuery] = useState("");
    const [manualUid, setManualUid] = useState("");
    const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const searchInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!selectedUserId) return;
        const nextUser = users.find((user) => user.id === selectedUserId);
        if (!nextUser) {
            setSelectedUserId(null);
        }
    }, [selectedUserId, users]);

    const handleClose = useCallback(() => {
        onClose();
    }, [onClose]);

    useResetOnClose(open, () => {
        setSearchQuery("");
        setManualUid("");
        setSelectedUserId(null);
        setError(null);
    });

    const availableUsers = currentUser
        ? users.filter((user) => user.id !== currentUser.uid)
        : users;

    const filteredUsers = availableUsers.filter((user) => {
        const queryText = searchQuery.trim().toLowerCase();
        if (!queryText) return true;
        return (
            user.displayName.toLowerCase().includes(queryText) ||
            user.id.toLowerCase().includes(queryText)
        );
    });

    const selectedUser =
        selectedUserId === null
            ? null
            : users.find((user) => user.id === selectedUserId) ?? null;

    /** 既存/新規 DM を解決してナビゲートする。成功時には必ず handleClose() する。 */
    const openDmChannel = useCallback(
        async (targetUid: string, targetLabel: string) => {
            if (!currentUser) return;

            const dmId = buildDirectMessageChannelId(currentUser.uid, targetUid);
            const dmRef = doc(db, "channels", dmId);
            const dmSnapshot = await getDoc(dmRef);
            if (dmSnapshot.exists()) {
                dispatch(setChannelInfo({ channelId: dmId }));
                navigate(`/channels/${dmId}`);
                handleClose();
                return;
            }

            // id が異なる旧仕様の DM が残っている可能性があるので members から探す
            const channelsRef = collection(db, "channels");
            const membershipQuery = query(
                channelsRef,
                where(`members.${currentUser.uid}`, "==", true),
            );
            const snapshot = await getDocs(membershipQuery);
            const existingDM = snapshot.docs.find((channelDoc) => {
                const data = channelDoc.data();
                return (
                    data.isDM === true &&
                    data.members?.[targetUid] === true &&
                    Object.keys(data.members ?? {}).length === 2
                );
            });

            if (existingDM) {
                dispatch(setChannelInfo({ channelId: existingDM.id }));
                navigate(`/channels/${existingDM.id}`);
                handleClose();
                return;
            }

            await setDoc(dmRef, {
                channelName: DM_NAME_FALLBACK,
                description: "",
                createdBy: currentUser.uid,
                members: { [currentUser.uid]: true, [targetUid]: true },
                archived: false,
                isPublic: false,
                isDM: true,
                createdAt: serverTimestamp(),
                lastMessageAt: serverTimestamp(),
            });

            dispatch(addToast({ kind: "success", message: `${targetLabel} との DM を作成しました` }));
            dispatch(setChannelInfo({ channelId: dmId }));
            navigate(`/channels/${dmId}`);
            handleClose();
        },
        [currentUser, dispatch, handleClose, navigate],
    );

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!currentUser) return;

        const target = selectedUser ?? null;
        const fallbackUid = manualUid.trim();
        const targetUid = target?.id.trim() || fallbackUid;

        if (!targetUid) {
            setError("DM を開始する相手を選択してください");
            return;
        }
        if (targetUid === currentUser.uid) {
            setError("自分自身には DM を送れません");
            return;
        }

        if (!target && availableUsers.length > 0) {
            setError("一覧から相手を選択してください。候補が見つからない場合のみ UID を直接入力できます");
            return;
        }

        setSubmitting(true);
        try {
            // 手動 UID 入力時は対象ユーザー存在確認 (orphan DM 防止)
            if (!target && fallbackUid) {
                const snapshot = await getDoc(doc(db, "publicProfiles", fallbackUid));
                if (!snapshot.exists()) {
                    setError("指定した UID のユーザーが見つかりません");
                    return;
                }
            }
            const label = target ? resolveChannelLabel(target) : `@${targetUid.slice(0, 8)}`;
            await openDmChannel(targetUid, label);
        } catch (err) {
            reportError(err, "CreateDMModal.handleSubmit", { targetUid });
            setError(humanizeFirebaseError(err));
        } finally {
            setSubmitting(false);
        }
    };

    const showManualFallback = !usersLoading && availableUsers.length === 0;

    return (
        <Modal
            open={open}
            title="ダイレクトメッセージ"
            onClose={handleClose}
            initialFocusRef={searchInputRef}
        >
            <form onSubmit={handleSubmit}>
                <div className="createDmField">
                    <label htmlFor="dm-search">相手を検索</label>
                    <input
                        ref={searchInputRef}
                        id="dm-search"
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="表示名または UID"
                        autoComplete="off"
                        disabled={usersLoading}
                    />
                </div>

                <div
                    role="listbox"
                    aria-label="ユーザー候補"
                    className="createDmList"
                >
                    {usersLoading && <p className="createDmHint">ユーザー一覧を読み込み中…</p>}
                    {usersError && <p className="modalError">{usersError}</p>}
                    {!usersLoading && !usersError && filteredUsers.length === 0 && (
                        <p className="createDmHint">一致するユーザーがいません。</p>
                    )}
                    {!usersLoading &&
                        !usersError &&
                        filteredUsers.map((candidate) => {
                            const isSelected = candidate.id === selectedUserId;
                            const displayName = resolveDisplayName(candidate);
                            return (
                                <button
                                    key={candidate.id}
                                    type="button"
                                    onClick={() => {
                                        setSelectedUserId(candidate.id);
                                        setManualUid("");
                                        setError(null);
                                    }}
                                    aria-pressed={isSelected}
                                    className={cx("createDmCandidate", {
                                        "createDmCandidate--selected": isSelected,
                                    })}
                                >
                                    <span className="createDmCandidateName">
                                        {displayName}
                                    </span>
                                    <span className="createDmCandidateId">
                                        {candidate.id}
                                    </span>
                                </button>
                            );
                        })}
                </div>

                {showManualFallback && (
                    <div className="createDmField">
                        <label htmlFor="dm-uid">相手の UID</label>
                        <input
                            id="dm-uid"
                            type="text"
                            value={manualUid}
                            onChange={(e) => setManualUid(e.target.value)}
                            placeholder="ユーザー UID"
                            autoComplete="off"
                        />
                    </div>
                )}

                {selectedUser && (
                    <p className="createDmHint">
                        選択中: <strong>{resolveChannelLabel(selectedUser)}</strong>
                    </p>
                )}

                {error && <p className="modalError">{error}</p>}

                <div className="modalActions">
                    <button
                        type="button"
                        className="modalCancel"
                        onClick={handleClose}
                    >
                        キャンセル
                    </button>
                    <button
                        type="submit"
                        className="modalSubmit"
                        disabled={
                            submitting ||
                            (!selectedUser && !manualUid.trim()) ||
                            usersLoading
                        }
                    >
                        {submitting ? "作成中…" : "DM を開始"}
                    </button>
                </div>
            </form>
        </Modal>
    );
};

export default CreateDMModal;
