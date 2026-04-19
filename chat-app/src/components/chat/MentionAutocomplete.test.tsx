import { render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MentionAutocomplete, { MAX_SUGGESTIONS } from "./MentionAutocomplete";
import type { UserInfo } from "../../hooks/useUsers";

beforeEach(() => {
    // jsdom doesn't implement scrollIntoView
    Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
    vi.restoreAllMocks();
});

const users: UserInfo[] = [
    { uid: "u1", displayName: "Alice", photoUrl: null },
    { uid: "u2", displayName: "alex", photoUrl: null },
    { uid: "u3", displayName: "Bob", photoUrl: null },
];

describe("MentionAutocomplete", () => {
    it("returns null when not visible", () => {
        const { container } = render(
            <MentionAutocomplete
                users={users}
                queryText="al"
                visible={false}
                selectedIndex={0}
                onSelect={vi.fn()}
            />
        );
        expect(container.firstChild).toBeNull();
    });

    it("returns null when no users match the query", () => {
        const { container } = render(
            <MentionAutocomplete
                users={users}
                queryText="zzz"
                visible
                selectedIndex={0}
                onSelect={vi.fn()}
            />
        );
        expect(container.firstChild).toBeNull();
    });

    it("renders a listbox with matching users", () => {
        render(
            <MentionAutocomplete
                users={users}
                queryText="al"
                visible
                selectedIndex={0}
                onSelect={vi.fn()}
            />
        );
        const listbox = screen.getByRole("listbox", { name: "メンション候補" });
        expect(listbox).toBeInTheDocument();
        const options = screen.getAllByRole("option");
        expect(options).toHaveLength(2);
        expect(options[0]).toHaveTextContent("Alice");
        expect(options[1]).toHaveTextContent("alex");
    });

    it("marks the currently selected option via aria-selected", () => {
        render(
            <MentionAutocomplete
                users={users}
                queryText="al"
                visible
                selectedIndex={1}
                onSelect={vi.fn()}
            />
        );
        const options = screen.getAllByRole("option");
        expect(options[0]).toHaveAttribute("aria-selected", "false");
        expect(options[1]).toHaveAttribute("aria-selected", "true");
    });

    it("calls onSelect with the clicked user (mouseDown, not click, to avoid blur)", () => {
        const onSelect = vi.fn();
        render(
            <MentionAutocomplete
                users={users}
                queryText="al"
                visible
                selectedIndex={0}
                onSelect={onSelect}
            />
        );
        fireEvent.mouseDown(screen.getAllByRole("option")[0]);
        expect(onSelect).toHaveBeenCalledWith(users[0]);
    });

    it(`caps the list at ${MAX_SUGGESTIONS} entries`, () => {
        const many: UserInfo[] = Array.from({ length: 20 }, (_, i) => ({
            uid: `u${i}`,
            displayName: `User${i}`,
            photoUrl: null,
        }));
        render(
            <MentionAutocomplete
                users={many}
                queryText="User"
                visible
                selectedIndex={0}
                onSelect={vi.fn()}
            />
        );
        expect(screen.getAllByRole("option")).toHaveLength(MAX_SUGGESTIONS);
    });
});
