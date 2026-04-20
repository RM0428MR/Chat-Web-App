import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChatAttachmentPreview } from "./ChatAttachmentPreview";
import type { FileWithPreview } from "../../hooks/useFileUpload";

const makeFile = (overrides: Partial<FileWithPreview> = {}): FileWithPreview => ({
    id: "f1",
    previewUrl: null,
    file: new File(["x"], "doc.pdf", { type: "application/pdf" }),
    ...overrides,
});

describe("ChatAttachmentPreview", () => {
    it("renders nothing when there is no preview, no upload, no error", () => {
        const { container } = render(
            <ChatAttachmentPreview
                pendingFiles={[]}
                uploading={false}
                progress={0}
                uploadError={null}
                onRemove={vi.fn()}
            />
        );
        expect(container.firstChild).toBeNull();
    });

    it("renders a preview thumbnail for image files", () => {
        const file = makeFile({
            id: "img",
            previewUrl: "blob:https://example.com/x",
            file: new File(["x"], "image.png", { type: "image/png" }),
        });
        render(
            <ChatAttachmentPreview
                pendingFiles={[file]}
                uploading={false}
                progress={0}
                uploadError={null}
                onRemove={vi.fn()}
            />
        );
        const img = screen.getByAltText("image.png") as HTMLImageElement;
        expect(img.src).toContain("blob:https://example.com/x");
    });

    it("renders a generic file icon when previewUrl is absent", () => {
        const { container } = render(
            <ChatAttachmentPreview
                pendingFiles={[makeFile()]}
                uploading={false}
                progress={0}
                uploadError={null}
                onRemove={vi.fn()}
            />
        );
        expect(screen.getByText("doc.pdf")).toBeInTheDocument();
        expect(container.querySelector(".chatFilePreviewIcon")).not.toBeNull();
    });

    it("invokes onRemove(id) when the remove button is clicked", async () => {
        const onRemove = vi.fn();
        render(
            <ChatAttachmentPreview
                pendingFiles={[makeFile({ id: "abc" })]}
                uploading={false}
                progress={0}
                uploadError={null}
                onRemove={onRemove}
            />
        );
        await userEvent.click(screen.getByRole("button", { name: "doc.pdfを削除" }));
        expect(onRemove).toHaveBeenCalledWith("abc");
    });

    it("renders the upload progress bar when uploading", () => {
        render(
            <ChatAttachmentPreview
                pendingFiles={[]}
                uploading
                progress={42}
                uploadError={null}
                onRemove={vi.fn()}
            />
        );
        expect(screen.getByText(/アップロード中… 42%/)).toBeInTheDocument();
    });

    it("renders an alert when there is an upload error", () => {
        render(
            <ChatAttachmentPreview
                pendingFiles={[]}
                uploading={false}
                progress={0}
                uploadError="upload failed"
                onRemove={vi.fn()}
            />
        );
        const alert = screen.getByRole("alert");
        expect(alert).toHaveTextContent("upload failed");
    });
});
