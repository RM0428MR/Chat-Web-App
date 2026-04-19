import { useEffect, useRef, memo } from "react";
import { Avatar } from "@mui/material";
import { UserInfo } from "../../hooks/useUsers";
import "./MentionAutocomplete.scss";

type MentionAutocompleteProps = {
    suggestions: UserInfo[];
    visible: boolean;
    selectedIndex: number;
    onSelect: (user: UserInfo) => void;
};

const MAX_SUGGESTIONS = 5;

export const MentionAutocomplete = memo(({ suggestions, visible, selectedIndex, onSelect }: MentionAutocompleteProps) => {
    const listRef = useRef<HTMLUListElement>(null);

    // Scroll selected item into view
    useEffect(() => {
        if (!listRef.current || !visible) return;
        const items = listRef.current.children;
        const target = items[selectedIndex] as HTMLElement | undefined;
        target?.scrollIntoView({ block: "nearest" });
    }, [selectedIndex, visible]);

    if (!visible || suggestions.length === 0) return null;

    return (
        <div className="mentionAutocomplete">
            <ul
                ref={listRef}
                className="mentionAutocompleteList"
                role="listbox"
                aria-label="メンション候補"
            >
                {suggestions.map((user, index) => (
                    <li
                        key={user.uid}
                        className={`mentionAutocompleteItem${index === selectedIndex ? " mentionAutocompleteItem--selected" : ""}`}
                        role="option"
                        aria-selected={index === selectedIndex}
                        onMouseDown={(e) => {
                            e.preventDefault(); // Prevent textarea blur
                            onSelect(user);
                        }}
                    >
                        <Avatar
                            src={user.photoUrl ?? undefined}
                            alt={user.displayName}
                            sx={{ width: 24, height: 24 }}
                        />
                        <span className="mentionAutocompleteName">{user.displayName}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
});

MentionAutocomplete.displayName = "MentionAutocomplete";

export { MAX_SUGGESTIONS };