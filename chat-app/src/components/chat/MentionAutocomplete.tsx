import { useEffect, useMemo, useRef, useCallback, memo } from "react";
import { Avatar } from "@mui/material";
import { UserInfo } from "../../hooks/useUsers";
import "./MentionAutocomplete.scss";

type Props = {
    users: UserInfo[];
    queryText: string;
    visible: boolean;
    selectedIndex: number;
    onSelect: (user: UserInfo) => void;
};

const MAX_SUGGESTIONS = 5;

const MentionAutocomplete = memo(({ users, queryText, visible, selectedIndex, onSelect }: Props) => {
    const listRef = useRef<HTMLUListElement>(null);

    const filtered = useMemo(() => {
        const lower = queryText.toLowerCase();
        return users
            .filter((u) => u.displayName.toLowerCase().includes(lower))
            .slice(0, MAX_SUGGESTIONS);
    }, [users, queryText]);

    // Scroll selected item into view
    useEffect(() => {
        if (!listRef.current || !visible) return;
        const items = listRef.current.children;
        const target = items[selectedIndex] as HTMLElement | undefined;
        target?.scrollIntoView({ block: "nearest" });
    }, [selectedIndex, visible]);

    const handleItemClick = useCallback(
        (user: UserInfo) => {
            onSelect(user);
        },
        [onSelect]
    );

    if (!visible || filtered.length === 0) return null;

    return (
        <div className="mentionAutocomplete">
            <ul
                ref={listRef}
                className="mentionAutocompleteList"
                role="listbox"
                aria-label="メンション候補"
            >
                {filtered.map((user, index) => (
                    <li
                        key={user.uid}
                        className={`mentionAutocompleteItem${index === selectedIndex ? " mentionAutocompleteItem--selected" : ""}`}
                        role="option"
                        aria-selected={index === selectedIndex}
                        onMouseDown={(e) => {
                            e.preventDefault(); // Prevent textarea blur
                            handleItemClick(user);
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
export default MentionAutocomplete;
