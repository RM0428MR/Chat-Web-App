import {
    useCallback,
    useMemo,
    useRef,
    useState,
    type KeyboardEvent,
    type RefObject,
} from "react";
import type { UserInfo } from "./useUsers";
import { MAX_SUGGESTIONS } from "../components/chat/MentionAutocomplete";

/**
 * `@displayName` が `finalText` の中に「メンショントークン」として残っているか。
 * 単純な substring では `@Ali` が `@Alice` の前方一致で誤検出される一方、
 * 終端を空白限定にすると `@Alice,` や `(@Alice)`、`@Alice。` のように
 * 句読点が直後に付いたメンションを取りこぼす (REV3-001)。
 * MentionText の正規表現 (/[\p{L}\p{N}_]+/u) とトークン境界を揃え、
 * 前は空白/行頭、後ろは「名前を構成する文字でないこと」を要求する。
 */
const isNameChar = (ch: string): boolean => /[\p{L}\p{N}_]/u.test(ch);

const hasMentionToken = (finalText: string, displayName: string): boolean => {
    const needle = `@${displayName}`;
    let from = 0;
    while (from <= finalText.length) {
        const idx = finalText.indexOf(needle, from);
        if (idx === -1) return false;
        const before = idx === 0 ? "" : finalText[idx - 1] ?? "";
        const afterIdx = idx + needle.length;
        const after = afterIdx >= finalText.length ? "" : finalText[afterIdx] ?? "";
        const beforeOk = before === "" || /\s/.test(before);
        const afterOk = after === "" || !isNameChar(after);
        if (beforeOk && afterOk) return true;
        from = afterIdx;
    }
    return false;
};

type UseMentionAutocompleteArgs = {
    textareaRef: RefObject<HTMLTextAreaElement | null>;
    inputText: string;
    setInputText: (text: string) => void;
    users: UserInfo[];
};

type UseMentionAutocompleteResult = {
    mentionQuery: string;
    mentionVisible: boolean;
    mentionIndex: number;
    /** `mentionQuery` で絞り込み済みの候補 (最大 `MAX_SUGGESTIONS` 件) */
    mentionSuggestions: UserInfo[];
    detectMention: (textarea: HTMLTextAreaElement) => void;
    selectMention: (user: UserInfo) => void;
    closeMention: () => void;
    /** Arrow / Tab / Enter / Escape をメンションが消費した場合に true。*/
    handleKeyDown: (
        e: KeyboardEvent<HTMLTextAreaElement>,
        isComposing: boolean,
    ) => boolean;
    /**
     * 送信時に呼び出すと、これまでに選ばれた UID のうち
     * `finalText` 内にまだ `@displayName` が残っているものだけを返してリセットする。
     * 候補を選んだ後に本文から `@xxx` を消されても誤って mention 通知が飛ばないようにする (REV-004)。
     */
    consumeMentionedUids: (finalText: string) => string[];
};

/**
 * `@` から始まるメンション補完の状態と入力ハンドラを集約する。
 *
 * - textarea のキャレット位置と入力文字列から「いま `@xxx` をタイプ中か」を判定
 * - 候補選択・キーボード操作 (↑ ↓ Enter Tab Esc) を一元化
 * - 送信時に選ばれた UID 群を `consumeMentionedUids` でまとめて吸い上げる
 */
export function useMentionAutocomplete({
    textareaRef,
    inputText,
    setInputText,
    users,
}: UseMentionAutocompleteArgs): UseMentionAutocompleteResult {
    const [mentionQuery, setMentionQuery] = useState("");
    const [mentionVisible, setMentionVisible] = useState(false);
    const [mentionIndex, setMentionIndex] = useState(0);
    const mentionStartRef = useRef<number | null>(null);
    const mentionedRef = useRef<Map<string, string>>(new Map());

    const detectMention = useCallback((textarea: HTMLTextAreaElement) => {
        const cursorPos = textarea.selectionStart;
        const textBefore = textarea.value.slice(0, cursorPos);

        const lastAt = textBefore.lastIndexOf("@");
        if (lastAt === -1) {
            setMentionVisible(false);
            return;
        }

        const charBeforeAt = lastAt > 0 ? textBefore.at(lastAt - 1) : null;
        if (charBeforeAt && !/\s/.test(charBeforeAt)) {
            setMentionVisible(false);
            return;
        }

        const partial = textBefore.slice(lastAt + 1);
        if (partial.includes(" ") || partial.includes("\n")) {
            setMentionVisible(false);
            return;
        }

        mentionStartRef.current = lastAt;
        setMentionQuery(partial);
        setMentionIndex(0);
        setMentionVisible(true);
    }, []);

    const selectMention = useCallback(
        (user: UserInfo) => {
            const textarea = textareaRef.current;
            if (!textarea || mentionStartRef.current === null) return;

            const start = mentionStartRef.current;
            const cursorPos = textarea.selectionStart;
            const before = inputText.slice(0, start);
            const after = inputText.slice(cursorPos);
            const mention = `@${user.displayName} `;
            const newText = before + mention + after;

            setInputText(newText);
            mentionedRef.current.set(user.uid, user.displayName);
            setMentionVisible(false);
            mentionStartRef.current = null;

            requestAnimationFrame(() => {
                const newPos = start + mention.length;
                textarea.selectionStart = newPos;
                textarea.selectionEnd = newPos;
                textarea.focus();
            });
        },
        [inputText, setInputText, textareaRef],
    );

    const closeMention = useCallback(() => {
        setMentionVisible(false);
    }, []);

    const mentionSuggestions = useMemo(() => {
        const q = mentionQuery.toLowerCase();
        return users
            .filter((u) => u.displayName.toLowerCase().includes(q))
            .slice(0, MAX_SUGGESTIONS);
    }, [users, mentionQuery]);

    const handleKeyDown = useCallback(
        (e: KeyboardEvent<HTMLTextAreaElement>, isComposing: boolean): boolean => {
            if (!mentionVisible || isComposing) return false;

            const filtered = mentionSuggestions;
            if (e.key === "ArrowDown") {
                e.preventDefault();
                setMentionIndex((prev) =>
                    filtered.length === 0 ? 0 : (prev + 1) % filtered.length,
                );
                return true;
            }
            if (e.key === "ArrowUp") {
                e.preventDefault();
                setMentionIndex((prev) =>
                    filtered.length === 0
                        ? 0
                        : (prev - 1 + filtered.length) % filtered.length,
                );
                return true;
            }
            if (e.key === "Enter" || e.key === "Tab") {
                if (filtered.length === 0) return false;
                const selected = filtered[mentionIndex];
                if (!selected) return false;
                e.preventDefault();
                selectMention(selected);
                return true;
            }
            if (e.key === "Escape") {
                e.preventDefault();
                setMentionVisible(false);
                return true;
            }
            return false;
        },
        [mentionVisible, mentionIndex, mentionSuggestions, selectMention],
    );

    const consumeMentionedUids = useCallback((finalText: string) => {
        const entries = Array.from(mentionedRef.current.entries());
        mentionedRef.current.clear();
        return entries
            .filter(([, displayName]) =>
                hasMentionToken(finalText, displayName),
            )
            .map(([uid]) => uid);
    }, []);

    return {
        mentionQuery,
        mentionVisible,
        mentionIndex,
        mentionSuggestions,
        detectMention,
        selectMention,
        closeMention,
        handleKeyDown,
        consumeMentionedUids,
    };
}
