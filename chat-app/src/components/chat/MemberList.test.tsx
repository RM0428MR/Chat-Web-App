import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { doc, setDoc } from "firebase/firestore";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { MemberList } from "./MemberList";

const dispatchMock = vi.fn();

vi.mock("../../app/hooks", () => ({
    useAppDispatch: () => dispatchMock,
}));

vi.mock("../../firebase", () => ({
    db: {},
}));

vi.mock("firebase/firestore", () => ({
    doc: vi.fn((...args) => ({ kind: "doc", args })),
    setDoc: vi.fn(),
}));

describe("MemberList", () => {
    const mockedDoc = vi.mocked(doc);
    const mockedSetDoc = vi.mocked(setDoc);

    beforeEach(() => {
        mockedSetDoc.mockResolvedValue(undefined as never);
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it("invites another user into a private channel", async () => {
        render(
            <MemberList
                channelId="channel-1"
                memberMap={{ "user-1": true }}
                isPublic={false}
                currentUserId="user-1"
                members={[
                    { uid: "user-1", displayName: "Test User", photoUrl: null },
                ]}
                membersLoading={false}
                membersError={null}
                users={[
                    { uid: "user-1", displayName: "Test User", photoUrl: null },
                    { uid: "user-2", displayName: "Invite Target", photoUrl: null },
                ]}
                usersLoading={false}
                onClose={vi.fn()}
            />
        );

        await userEvent.selectOptions(
            screen.getByLabelText("ユーザーを招待"),
            "user-2"
        );
        await userEvent.click(screen.getByRole("button", { name: "招待" }));

        expect(mockedDoc).toHaveBeenCalledWith({}, "channels", "channel-1");
        expect(mockedSetDoc).toHaveBeenCalledWith(
            expect.objectContaining({ kind: "doc" }),
            {
                members: {
                    "user-2": true,
                },
            },
            { merge: true }
        );
    });
});
