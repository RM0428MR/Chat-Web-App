import { useState, useEffect } from "react";
import { updateDoc, deleteDoc, doc } from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import { db } from "../../firebase";
import { useAppSelector, useAppDispatch } from "../../app/hooks";
import { addToast } from "../../features/uiSlice";
import { setChannelInfo } from "../../features/channelSlice";
import { ChannelDocument } from "../../Types";
import Modal from "./Modal";
import { humanizeFirebaseError, reportError } from "../../utils/reportError";

type Props = {
    open: boolean;
    onClose: () => void;
    channel: ChannelDocument;
};

const ChannelSettingsModal = ({ open, onClose, channel }: Props) => {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const user = useAppSelector((state) => state.user.user);

    const [channelName, setChannelName] = useState(channel.channelName);
    const [description, setDescription] = useState(channel.description);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState("");

    const isOwner = user?.uid === channel.createdBy;

    useEffect(() => {
        if (open) {
            setChannelName(channel.channelName);
            setDescription(channel.description);
            setError("");
        }
    }, [open, channel.channelName, channel.description]);

    const handleSave = async () => {
        const trimmedName = channelName.trim();
        if (!trimmedName) {
            setError("チャンネル名を入力してください");
            return;
        }
        if (trimmedName.length > 100) {
            setError("チャンネル名は100文字以内にしてください");
            return;
        }
        if (description.length > 500) {
            setError("説明は500文字以内にしてください");
            return;
        }

        setSaving(true);
        setError("");
        try {
            await updateDoc(doc(db, "channels", channel.id), {
                channelName: trimmedName,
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

    const handleDelete = async () => {
        if (
            !window.confirm(
                "本当にこのチャンネルを削除しますか？この操作は取り消せず、以後このチャンネルのメッセージにはアクセスできなくなります。"
            )
        ) {
            return;
        }

        setDeleting(true);
        setError("");
        try {
            await deleteDoc(doc(db, "channels", channel.id));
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
                <div className="u-mb-4">
                    <label htmlFor="channel-name">チャンネル名</label>
                    <input
                        id="channel-name"
                        type="text"
                        value={channelName}
                        onChange={(e) => setChannelName(e.target.value)}
                        maxLength={100}
                        required
                    />
                </div>
                <div className="u-mb-4">
                    <label htmlFor="channel-description">説明</label>
                    <textarea
                        id="channel-description"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        maxLength={500}
                        rows={3}
                    />
                </div>

                {error && <p className="modalError">{error}</p>}

                <div className="modalActions">
                    <button
                        className="modalCancel"
                        type="button"
                        onClick={onClose}
                    >
                        キャンセル
                    </button>
                    <button
                        className="modalSubmit"
                        type="button"
                        onClick={handleSave}
                        disabled={saving}
                    >
                        {saving ? "保存中..." : "保存"}
                    </button>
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
                            onClick={handleDelete}
                            disabled={deleting}
                            aria-label="チャンネルを削除"
                        >
                            {deleting ? "削除中..." : "チャンネルを削除"}
                        </button>
                    </div>
                )}
            </div>
        </Modal>
    );
};

export default ChannelSettingsModal;
