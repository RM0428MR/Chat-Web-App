import { memo } from "react";
import "./ReactionBar.scss";

export interface Reaction {
    emoji: string;
    userIds: string[];
}

type Props = {
    reactions: Reaction[];
    currentUserId: string;
    onToggle: (emoji: string) => void;
};

const ReactionBar = memo(({ reactions, currentUserId, onToggle }: Props) => {
    if (reactions.length === 0) return null;

    return (
        <div className="reactionBar">
            {reactions.map((r) => {
                const isActive = r.userIds.includes(currentUserId);
                return (
                    <button
                        key={r.emoji}
                        className={`reactionChip${isActive ? " reactionChip--active" : ""}`}
                        onClick={() => onToggle(r.emoji)}
                        aria-label={`${r.emoji} ${r.userIds.length}件${isActive ? " (自分もリアクション済み)" : ""}`}
                        aria-pressed={isActive}
                        type="button"
                    >
                        <span className="reactionChipEmoji">{r.emoji}</span>
                        <span className="reactionChipCount">{r.userIds.length}</span>
                    </button>
                );
            })}
        </div>
    );
});

ReactionBar.displayName = "ReactionBar";

export default ReactionBar;
