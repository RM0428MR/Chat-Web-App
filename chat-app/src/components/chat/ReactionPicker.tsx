import { memo, useEffect, useRef, useState } from "react";
import AddReactionIcon from "@mui/icons-material/AddReaction";
import "./ReactionPicker.scss";

const EMOJI_SET = ["👍", "❤️", "😂", "😮", "😢", "🎉", "🔥", "👀"];

type ReactionPickerProps = {
    onSelect: (emoji: string) => void;
};

export const ReactionPicker = memo(({ onSelect }: ReactionPickerProps) => {
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false);
        };
        const handleClickOutside = (e: MouseEvent) => {
            const container = containerRef.current;
            if (container && !container.contains(e.target as Node)) {
                setOpen(false);
            }
        };

        document.addEventListener("keydown", handleKeyDown);
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [open]);

    return (
        <div className="reactionPicker" ref={containerRef}>
            <button
                className="reactionPickerToggle"
                onClick={() => setOpen((prev) => !prev)}
                aria-label="リアクションを追加"
                aria-expanded={open}
                type="button"
            >
                <AddReactionIcon fontSize="small" />
            </button>
            {open && (
                <div
                    className="reactionPickerPopover"
                    role="toolbar"
                    aria-label="絵文字を選択"
                >
                    {EMOJI_SET.map((emoji) => (
                        <button
                            key={emoji}
                            className="reactionPickerEmoji"
                            onClick={() => {
                                onSelect(emoji);
                                setOpen(false);
                            }}
                            aria-label={emoji}
                            type="button"
                        >
                            {emoji}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
});

ReactionPicker.displayName = "ReactionPicker";
