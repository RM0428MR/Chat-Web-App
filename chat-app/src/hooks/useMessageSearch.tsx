import { useDeferredValue, useMemo, useState } from "react";
import { MessageDocument } from "../Types";

const MAX_SEARCHABLE_MESSAGES = 300;

interface UseMessageSearchResult {
    query: string;
    setQuery: (q: string) => void;
    filteredMessages: MessageDocument[];
    isFiltering: boolean;
}

const useMessageSearch = (messages: MessageDocument[]): UseMessageSearchResult => {
    const [query, setQuery] = useState("");
    const deferredQuery = useDeferredValue(query);
    const isFiltering = query !== deferredQuery;
    const searchableMessages = useMemo(
        () => messages.slice(-MAX_SEARCHABLE_MESSAGES),
        [messages]
    );

    const filteredMessages = useMemo(() => {
        if (!deferredQuery.trim()) return messages;
        const lower = deferredQuery.trim().toLowerCase();
        return searchableMessages.filter(
            (msg) =>
                !msg.deleted &&
                (msg.text.toLowerCase().includes(lower) ||
                    msg.author.displayName.toLowerCase().includes(lower))
        );
    }, [messages, searchableMessages, deferredQuery]);

    return { query, setQuery, filteredMessages, isFiltering };
};

export default useMessageSearch;
