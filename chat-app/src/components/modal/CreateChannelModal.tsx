import { useState, useRef } from "react";
import { Modal } from "./Modal";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "../../firebase";
import { useAppSelector, useAppDispatch } from "../../app/hooks";
import { setCreateChannelModalOpen, addToast } from "../../features/uiSlice";
import { humanizeFirebaseError, reportError } from "../../utils/reportError";
import { useResetOnClose } from "../../hooks/useResetOnClose";
import { FIRESTORE_PATHS } from "../../constants/firestorePaths";
import {
    CHANNEL_DESCRIPTION_MAX_LENGTH,
    CHANNEL_NAME_MAX_LENGTH,
    validateChannelName,
} from "../../utils/validateChannelName";

export const CreateChannelModal = () => {
    const dispatch = useAppDispatch();
    const open = useAppSelector((state) => state.ui.createChannelModalOpen);
    const user = useAppSelector((state) => state.user.user);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [isPublic, setIsPublic] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    const handleClose = () => {
        dispatch(setCreateChannelModalOpen(false));
    };

    useResetOnClose(open, () => {
        setName("");
        setDescription("");
        setIsPublic(true);
        setError(null);
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const nameResult = validateChannelName(name);
        if (!nameResult.ok) {
            setError(nameResult.error);
            return;
        }
        const trimmed = nameResult.trimmed;
        if (!user) return;

        setSubmitting(true);
        setError(null);

        try {
            await addDoc(collection(db, FIRESTORE_PATHS.CHANNELS), {
                channelName: trimmed,
                description: description.trim(),
                createdBy: user.uid,
                members: { [user.uid]: true },
                archived: false,
                isPublic,
                isDM: false,
                createdAt: serverTimestamp(),
                lastMessageAt: serverTimestamp(),
            });
            dispatch(addToast({ kind: "success", message: `#${trimmed} を作成しました` }));
            handleClose();
        } catch (err) {
            reportError(err, "CreateChannelModal.addDoc", { channelName: trimmed });
            setError(humanizeFirebaseError(err));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal
            open={open}
            title="チャンネルを作成"
            onClose={handleClose}
            initialFocusRef={inputRef}
        >
            <form onSubmit={handleSubmit}>
                <div className="u-mb-3">
                    <label htmlFor="channel-name">チャンネル名</label>
                    <input
                        ref={inputRef}
                        id="channel-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="例: 雑談"
                        maxLength={CHANNEL_NAME_MAX_LENGTH}
                        autoComplete="off"
                    />
                </div>

                <div className="u-mb-3">
                    <label htmlFor="channel-description">説明（任意）</label>
                    <input
                        id="channel-description"
                        type="text"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="このチャンネルの説明"
                        maxLength={CHANNEL_DESCRIPTION_MAX_LENGTH}
                    />
                </div>

                <div className="u-mb-3">
                    <label className="u-form-row">
                        <input
                            type="checkbox"
                            checked={isPublic}
                            onChange={(e) => setIsPublic(e.target.checked)}
                        />
                        公開チャンネル（誰でも参加可能）
                    </label>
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
                        disabled={submitting || !name.trim()}
                    >
                        {submitting ? "作成中…" : "作成"}
                    </button>
                </div>
            </form>
        </Modal>
    );
};
