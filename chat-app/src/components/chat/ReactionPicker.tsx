import { memo, useState } from "react";
import AddReactionIcon from "@mui/icons-material/AddReaction";
import "./ReactionPicker.scss";

const EMOJI_SET = ["👍", "❤️", "😂", "😮", "😢", "🎉", "🔥", "👀"];

type Props = {
    onSelect: (emoji: string) => void;
};

const ReactionPicker = memo(({ onSelect }: Props) => {
    const [open, setOpen] = useState(false);

    return (
        <div className="reactionPicker">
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
                <div className="reactionPickerPopover" role="listbox" aria-label="絵文字を選択">
                    {EMOJI_SET.map((emoji) => (
                        <button
                            key={emoji}
                            className="reactionPickerEmoji"
                            onClick={() => {
                                onSelect(emoji);
                                setOpen(false);
                            }}
                            role="option"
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

export default ReactionPicker;
