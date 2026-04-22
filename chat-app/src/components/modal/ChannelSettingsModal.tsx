import { useState, useEffect } from "react";
import { updateDoc, deleteDoc, doc } from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import { db } from "../../firebase";
import { useAppSelector, useAppDispatch } from "../../app/hooks";
import { addToast } from "../../features/uiSlice";
import { setChannelInfo } from "../../features/channelSlice";
import { ChannelDocument } from "../../Types";
import { Modal } from "./Modal";
import { humanizeFirebaseError, reportError } from "../../utils/reportError";
import { FIRESTORE_PATHS } from "../../constants/firestorePaths";
import {
    CHANNEL_DESCRIPTION_MAX_LENGTH,
    CHANNEL_NAME_MAX_LENGTH,
    validateChannelDescription,
    validateChannelName,
} from "../../utils/validateChannelName";

type ChannelSettingsModalProps = {
    open: boolean;
    onClose: () => void;
    channel: ChannelDocument;
};

export const ChannelSettingsModal = ({ open, onClose, channel }: ChannelSettingsModalProps) => {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const user = useAppSelector((state) => state.user.user);

    const [channelName, setChannelName] = useState(channel.channelName);
    const [description, setDescription] = useState(channel.description);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState("");
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

    const isOwner = user?.uid === channel.createdBy;

    useEffect(() => {
        if (open) {
            setChannelName(channel.channelName);
            setDescription(channel.description);
            setError("");
        }
    }, [open, channel.channelName, channel.description]);

    const handleSave = async () => {
        const nameResult = validateChannelName(channelName);
        if (!nameResult.ok) {
            setError(nameResult.error ?? "");
            return;
        }
        const descriptionError = validateChannelDescription(description);
        if (descriptionError) {
            setError(descriptionError);
            return;
        }

        setSaving(true);
        setError("");
        try {
            await updateDoc(doc(db, FIRESTORE_PATHS.CHANNELS, channel.id), {
                channelName: nameResult.trimmed,
                description,
            });
            dispatch(addToast({ kind: "success", message: "チャンネル設定を保存しました" }));
            onClose();
        } catch (err) {
            reportError(err, "ChannelSettingsModal.save", { channelId: channel.id });
            setError(humanizeFirebaseError(err));
        } finally {
            setSaving(false);
        }
    };

    const performDelete = async () => {
        setConfirmDeleteOpen(false);
        setDeleting(true);
        setError("");
        try {
            await deleteDoc(doc(db, FIRESTORE_PATHS.CHANNELS, channel.id));
            dispatch(setChannelInfo({ channelId: null }));
            dispatch(addToast({ kind: "success", message: "チャンネルを削除しました" }));
            onClose();
            navigate("/");
        } catch (err) {
            reportError(err, "ChannelSettingsModal.delete", { channelId: channel.id });
            setError(humanizeFirebaseError(err));
        } finally {
            setDeleting(false);
        }
    };

    return (
        <Modal open={open} title="チャンネル設定" onClose={onClose}>
            <div className="channelSettingsForm">
                {!isOwner && (
                    <p
                        className="channelSettingsReadonlyNotice"
                        role="status"
                        data-testid="channel-settings-readonly-notice"
                    >
                        このチャンネルは別のユーザーが作成したため、編集・削除はできません。
                    </p>
                )}
                <div className="u-mb-4">
                    <label htmlFor="channel-name">チャンネル名</label>
                    <input
                        id="channel-name"
                        type="text"
                        value={channelName}
                        onChange={(e) => setChannelName(e.target.value)}
                        maxLength={CHANNEL_NAME_MAX_LENGTH}
                        required
                        disabled={!isOwner}
                        readOnly={!isOwner}
                        aria-readonly={!isOwner}
                    />
                </div>
                <div className="u-mb-4">
                    <label htmlFor="channel-description">説明</label>
                    <textarea
                        id="channel-description"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        maxLength={CHANNEL_DESCRIPTION_MAX_LENGTH}
                        rows={3}
                        disabled={!isOwner}
                        readOnly={!isOwner}
                        aria-readonly={!isOwner}
                    />
                </div>

                {error && <p className="modalError">{error}</p>}

                <div className="modalActions">
                    <button
                        className="modalCancel"
                        type="button"
                        onClick={onClose}
                    >
                        {isOwner ? "キャンセル" : "閉じる"}
                    </button>
                    {isOwner && (
                        <button
                            className="modalSubmit"
                            type="button"
                            onClick={handleSave}
                            disabled={saving}
                        >
                            {saving ? "保存中..." : "保存"}
                        </button>
                    )}
                </div>

                {isOwner && (
                    <div className="channelSettingsDanger">
                        <h3>危険な操作</h3>
                        <p>
                            チャンネルを削除すると、このチャンネルのメッセージには二度とアクセスできなくなります。
                            （サーバー上の自動削除は行われません）
                        </p>
                        <button
                            className="channelSettingsDeleteButton"
                            type="button"
                            onClick={() => setConfirmDeleteOpen(true)}
                            disabled={deleting}
                            aria-label="チャンネルを削除"
                        >
                            {deleting ? "削除中..." : "チャンネルを削除"}
                        </button>
                    </div>
                )}
            </div>
            <Modal
                open={confirmDeleteOpen}
                title="チャンネルの削除を確認"
                onClose={() => setConfirmDeleteOpen(false)}
            >
                <p>
                    本当にこのチャンネルを削除しますか？この操作は取り消せず、以後このチャンネルのメッセージにはアクセスできなくなります。
                </p>
                <div className="modalActions">
                    <button
                        type="button"
                        className="modalCancel"
                        onClick={() => setConfirmDeleteOpen(false)}
                    >
                        キャンセル
                    </button>
                    <button
                        type="button"
                        className="channelSettingsDeleteButton"
                        onClick={performDelete}
                        disabled={deleting}
                    >
                        {deleting ? "削除中..." : "削除する"}
                    </button>
                </div>
            </Modal>
        </Modal>
    );
};
