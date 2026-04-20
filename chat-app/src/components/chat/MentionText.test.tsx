import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MentionText } from "./MentionText";

describe("MentionText", () => {
    it("highlights a mention at the start of the string", () => {
        render(<MentionText>@Alice hello</MentionText>);
        const span = screen.getByText("@Alice");
        expect(span.tagName).toBe("SPAN");
        expect(span).toHaveClass("mention");
    });

    it("highlights a mention preceded by whitespace", () => {
        const { container } = render(<MentionText>hello @Alice!</MentionText>);
        const span = container.querySelector("span.mention");
        expect(span).not.toBeNull();
        expect(span?.textContent).toBe("@Alice");
    });

    it("does not highlight an email-like `a@b`", () => {
        const { container } = render(<MentionText>foo@example</MentionText>);
        expect(container.querySelector("span.mention")).toBeNull();
    });

    it("highlights multiple mentions within the same string", () => {
        const { container } = render(<MentionText>@Alice and @Bob</MentionText>);
        const spans = container.querySelectorAll("span.mention");
        expect(spans).toHaveLength(2);
        expect(spans[0].textContent).toBe("@Alice");
        expect(spans[1].textContent).toBe("@Bob");
    });

    it("supports Unicode letters (Japanese) in the mention body", () => {
        const { container } = render(<MentionText>こんにちは @田中さん です</MentionText>);
        const span = container.querySelector("span.mention");
        expect(span?.textContent).toBe("@田中さん");
    });

    it("renders plain text untouched when there is no mention", () => {
        const { container } = render(<MentionText>plain text only</MentionText>);
        expect(container.querySelector("span.mention")).toBeNull();
        expect(container.textContent).toBe("plain text only");
    });

    it("produces identical output across repeated renders (regex lastIndex safety)", () => {
        // Regression: when the regex lives at module scope, the stateful
        // `lastIndex` of a /g regex leaks between calls and the second render
        // drops matches. Rendering the same input twice must yield the same DOM.
        const first = render(<MentionText>@Alice and @Bob</MentionText>);
        const firstSpans = first.container.querySelectorAll("span.mention");
        expect(firstSpans).toHaveLength(2);
        first.unmount();

        const second = render(<MentionText>@Alice and @Bob</MentionText>);
        const secondSpans = second.container.querySelectorAll("span.mention");
        expect(secondSpans).toHaveLength(2);
        expect(secondSpans[0].textContent).toBe("@Alice");
        expect(secondSpans[1].textContent).toBe("@Bob");
    });

    it("passes non-string children through unchanged", () => {
        const { container } = render(
            <MentionText>
                <em>emphasis</em>
            </MentionText>
        );
        expect(container.querySelector("em")?.textContent).toBe("emphasis");
    });

    it("walks through array children, highlighting string segments only", () => {
        const { container } = render(
            <MentionText>{["@Alice ", <em key="x">inline</em>, " @Bob"]}</MentionText>
        );
        const spans = container.querySelectorAll("span.mention");
        expect(spans).toHaveLength(2);
        expect(container.querySelector("em")?.textContent).toBe("inline");
    });
});
