import { memo } from "react";
import "./ReactionBar.scss";
import type { Reaction } from "../../Types";

type ReactionBarProps = {
    reactions: Reaction[];
    currentUserId: string;
    onToggle: (emoji: string) => void;
};

export const ReactionBar = memo(({ reactions, currentUserId, onToggle }: ReactionBarProps) => {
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
