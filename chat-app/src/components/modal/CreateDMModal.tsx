import { useState, useRef, useEffect } from "react";
import Modal from "./Modal";
import { addDoc, collection, serverTimestamp, query, where, getDocs } from "firebase/firestore";
import { db } from "../../firebase";
import { useAppSelector, useAppDispatch } from "../../app/hooks";
import { addToast } from "../../features/uiSlice";
import { useNavigate } from "react-router-dom";

type Props = {
    open: boolean;
    onClose: () => void;
};

const CreateDMModal = ({ open, onClose }: Props) => {
    const dispatch = useAppDispatch();
    const user = useAppSelector((state) => state.user.user);
    const navigate = useNavigate();
    const [targetUid, setTargetUid] = useState("");
    const [targetName, setTargetName] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (open) {
            setTimeout(() => inputRef.current?.focus(), 50);
        }
    }, [open]);

    const handleClose = () => {
        setTargetUid("");
        setTargetName("");
        setError(null);
        onClose();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedName = targetName.trim();
        const trimmedUid = targetUid.trim();

        if (!trimmedUid || !trimmedName) {
            setError("相手のユーザー ID と名前を入力してください");
            return;
        }
        if (!user) return;
        if (trimmedUid === user.uid) {
            setError("自分自身には DM を送れません");
            return;
        }

        setSubmitting(true);
        setError(null);

        try {
            // 既存の DM チャンネルがあるか確認
            const channelsRef = collection(db, "channels");
            const q = query(channelsRef, where(`members.${user.uid}`, "==", true));
            const snapshot = await getDocs(q);

            const existingDM = snapshot.docs.find((doc) => {
                const data = doc.data();
                return (
                    data.isDM === true &&
                    data.members?.[trimmedUid] === true &&
                    Object.keys(data.members ?? {}).length === 2
                );
            });

            if (existingDM) {
                navigate(`/channels/${existingDM.id}`);
                handleClose();
                return;
            }

            const docRef = await addDoc(collection(db, "channels"), {
                channelName: `DM: ${trimmedName}`,
                description: "",
                createdBy: user.uid,
                members: { [user.uid]: true, [trimmedUid]: true },
                archived: false,
                isPublic: false,
                isDM: true,
                createdAt: serverTimestamp(),
                lastMessageAt: serverTimestamp(),
            });
            dispatch(addToast({ kind: "success", message: `${trimmedName} との DM を作成しました` }));
            navigate(`/channels/${docRef.id}`);
            handleClose();
        } catch {
            setError("DM の作成に失敗しました。もう一度お試しください。");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal open={open} title="ダイレクトメッセージ" onClose={handleClose}>
            <form onSubmit={handleSubmit}>
                <div style={{ marginBottom: "var(--space-3)" }}>
                    <label htmlFor="dm-uid">相手のユーザー ID</label>
                    <input
                        ref={inputRef}
                        id="dm-uid"
                        type="text"
                        value={targetUid}
                        onChange={(e) => setTargetUid(e.target.value)}
                        placeholder="ユーザー ID"
                        autoComplete="off"
                    />
                </div>

                <div style={{ marginBottom: "var(--space-3)" }}>
                    <label htmlFor="dm-name">相手の表示名</label>
                    <input
                        id="dm-name"
                        type="text"
                        value={targetName}
                        onChange={(e) => setTargetName(e.target.value)}
                        placeholder="表示名"
                        maxLength={32}
                    />
                </div>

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
                        disabled={submitting || !targetUid.trim() || !targetName.trim()}
                    >
                        {submitting ? "作成中…" : "DM を開始"}
                    </button>
                </div>
            </form>
        </Modal>
    );
};

export default CreateDMModal;
