import { useDeferredValue, useMemo, useState } from "react";
import { MessageDocument } from "../Types";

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

    const filteredMessages = useMemo(() => {
        if (!deferredQuery.trim()) return messages;
        const lower = deferredQuery.toLowerCase();
        return messages.filter(
            (msg) =>
                !msg.deleted &&
                (msg.text.toLowerCase().includes(lower) ||
                    msg.author.displayName.toLowerCase().includes(lower))
        );
    }, [messages, deferredQuery]);

    return { query, setQuery, filteredMessages, isFiltering };
};

export default useMessageSearch;
