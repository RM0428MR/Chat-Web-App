import { useCallback, useRef, useState } from "react";
import type { MessageDocument } from "../Types";

type UseMessageEditArgs = {
    message: MessageDocument;
    onEdit: (message: MessageDocument, newText: string) => void;
    ensureFullText: () => Promise<string | null>;
};

type UseMessageEditResult = {
    editing: boolean;
    editText: string;
    editLoading: boolean;
    setEditText: (text: string) => void;
    handleEditSubmit: (e: React.FormEvent) => void;
    handleEditKeyDown: (e: React.KeyboardEvent) => void;
    handleStartEditing: () => Promise<void>;
    handleEditCancel: () => void;
};

/**
 * メッセージ編集モードの状態と、textFileUrl に退避した長文の
 * 読み込みを隠蔽するフック。
 */
export function useMessageEdit({
    message,
    onEdit,
    ensureFullText,
}: UseMessageEditArgs): UseMessageEditResult {
    const [editing, setEditing] = useState(false);
    const [editText, setEditText] = useState(message.text);
    const [editLoading, setEditLoading] = useState(false);
    /** textFileUrl のあるメッセージで、編集開始時にロードした full text を保持する。 */
    const loadedFullTextRef = useRef<string | null>(null);

    const handleEditSubmit = useCallback(
        (e: React.FormEvent) => {
            e.preventDefault();
            const trimmed = editText.trim();
            const originalText = message.textFileUrl
                ? loadedFullTextRef.current ?? message.text
                : message.text;
            if (trimmed && trimmed !== originalText) {
                onEdit(message, trimmed);
            }
            setEditing(false);
        },
        [editText, message, onEdit],
    );

    const handleEditKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (e.key === "Escape") {
                setEditText(message.text);
                setEditing(false);
            }
        },
        [message.text],
    );

    const handleStartEditing = useCallback(async () => {
        if (editing || editLoading) return;

        if (!message.textFileUrl) {
            setEditText(message.text);
            setEditing(true);
            return;
        }

        setEditLoading(true);
        try {
            const nextText = await ensureFullText();
            loadedFullTextRef.current = nextText;
            setEditText(nextText ?? message.text);
        } finally {
            setEditLoading(false);
            setEditing(true);
        }
    }, [message.text, message.textFileUrl, editLoading, editing, ensureFullText]);

    const handleEditCancel = useCallback(() => {
        setEditText(message.text);
        setEditing(false);
    }, [message.text]);

    return {
        editing,
        editText,
        editLoading,
        setEditText,
        handleEditSubmit,
        handleEditKeyDown,
        handleStartEditing,
        handleEditCancel,
    };
}
