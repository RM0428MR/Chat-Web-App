import { act, renderHook } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import type { PropsWithChildren } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Timestamp } from "firebase/firestore";

import { useMessageActions } from "./useMessageActions";
import { uiReducer } from "../features/uiSlice";
import { userReducer } from "../features/userSlice";
import { channelReducer } from "../features/channelSlice";
import type { MessageDocument } from "../Types";

vi.mock("../firebase", () => ({
    db: {},
}));

const updateDocMock = vi.fn();
vi.mock("firebase/firestore", async () => {
    const actual =
        await vi.importActual<typeof import("firebase/firestore")>(
            "firebase/firestore",
        );
    return {
        ...actual,
        doc: vi.fn((...args: unknown[]) => ({ __ref: args })),
        updateDoc: (...args: unknown[]) => updateDocMock(...args),
        serverTimestamp: () => "SERVER_TS",
        deleteField: () => "DELETE_FIELD",
    };
});

const reportErrorMock = vi.fn();
vi.mock("../utils/reportError", () => ({
    reportError: (...args: unknown[]) => reportErrorMock(...args),
    humanizeFirebaseError: () => "humanized",
    isNonRetryableFirebaseError: () => false,
}));

const message: MessageDocument = {
    id: "m1",
    text: "hi",
    author: { uid: "u1", displayName: "Alice", photoUrl: null },
    mentioned: [],
    edited: false,
    deleted: false,
    pinned: false,
    pinnedAt: null,
    createdAt: new Timestamp(100, 0),
    updatedAt: null,
};

const makeStore = () =>
    configureStore({
        reducer: { ui: uiReducer, user: userReducer, channel: channelReducer },
    });

const wrapper =
    (store: ReturnType<typeof makeStore>) =>
    ({ children }: PropsWithChildren) =>
        <Provider store={store}>{children}</Provider>;

const renderActions = (
    channelId: string | null,
    extras?: Partial<Parameters<typeof useMessageActions>[0]>,
) => {
    const store = makeStore();
    const buildMessageTextData = vi.fn(async (text: string) => ({
        text,
        textFileUrl: undefined,
    }));
    const findMessage = vi.fn((id: string) =>
        id === message.id ? message : undefined,
    );
    const rendered = renderHook(
        () =>
            useMessageActions({
                channelId,
                buildMessageTextData,
                findMessage,
                ...extras,
            }),
        { wrapper: wrapper(store) },
    );
    return { rendered, buildMessageTextData, findMessage, store };
};

describe("useMessageActions", () => {
    beforeEach(() => {
        updateDocMock.mockReset();
        updateDocMock.mockResolvedValue(undefined);
        reportErrorMock.mockReset();
    });

    it("editMessage writes an edited payload through updateDoc", async () => {
        const { rendered, buildMessageTextData } = renderActions("c1");
        await act(async () => {
            await rendered.result.current.editMessage(message, "updated");
        });
        expect(buildMessageTextData).toHaveBeenCalledWith("updated");
        expect(updateDocMock).toHaveBeenCalledTimes(1);
        const payload = updateDocMock.mock.calls[0][1];
        expect(payload.text).toBe("updated");
        expect(payload.edited).toBe(true);
    });

    it("deleteMessage writes a deleted payload", async () => {
        const { rendered } = renderActions("c1");
        await act(async () => {
            await rendered.result.current.deleteMessage(message);
        });
        expect(updateDocMock).toHaveBeenCalledTimes(1);
        expect(updateDocMock.mock.calls[0][1].deleted).toBe(true);
    });

    it("pinMessage skips when the message is not found", async () => {
        const { rendered, findMessage } = renderActions("c1");
        await act(async () => {
            await rendered.result.current.pinMessage("missing", true);
        });
        expect(findMessage).toHaveBeenCalledWith("missing");
        expect(updateDocMock).not.toHaveBeenCalled();
    });

    it("pinMessage writes pinned: true with a server timestamp", async () => {
        const { rendered } = renderActions("c1");
        await act(async () => {
            await rendered.result.current.pinMessage("m1", true);
        });
        expect(updateDocMock).toHaveBeenCalledTimes(1);
        const payload = updateDocMock.mock.calls[0][1];
        expect(payload.pinned).toBe(true);
        expect(payload.pinnedAt).toBe("SERVER_TS");
    });

    it("all actions are no-ops without a channelId", async () => {
        const { rendered } = renderActions(null);
        await act(async () => {
            await rendered.result.current.editMessage(message, "x");
            await rendered.result.current.deleteMessage(message);
            await rendered.result.current.pinMessage("m1", true);
        });
        expect(updateDocMock).not.toHaveBeenCalled();
    });

    it("reports and surfaces errors on failure", async () => {
        updateDocMock.mockRejectedValueOnce(new Error("boom"));
        const { rendered, store } = renderActions("c1");
        await act(async () => {
            await rendered.result.current.deleteMessage(message);
        });
        expect(reportErrorMock).toHaveBeenCalled();
        expect(store.getState().ui.toasts.length).toBe(1);
        expect(store.getState().ui.toasts[0].message).toBe("humanized");
    });
});
