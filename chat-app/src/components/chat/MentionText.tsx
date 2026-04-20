import { memo, type ReactNode } from "react";

const highlightMentions = (text: string): ReactNode[] => {
    const regex = /(^|\s)@([\p{L}\p{N}_]+)/gu;
    const parts: ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
        const prefix = match[1] ?? "";
        const body = match[2] ?? "";
        const start = match.index + prefix.length;

        if (start > lastIndex) {
            parts.push(text.slice(lastIndex, start));
        }
        parts.push(
            <span key={start} className="mention">
                @{body}
            </span>
        );
        lastIndex = start + body.length + 1;
    }

    if (lastIndex < text.length) {
        parts.push(text.slice(lastIndex));
    }

    return parts.length > 0 ? parts : [text];
};

type MentionTextProps = {
    children?: ReactNode;
};

const renderChildren = (children: ReactNode): ReactNode => {
    if (Array.isArray(children)) {
        return children.map((child, i) =>
            typeof child === "string" ? (
                <span key={`mention-text-${i}:${child.length}`}>
                    {highlightMentions(child)}
                </span>
            ) : (
                child
            )
        );
    }
    if (typeof children === "string") {
        return highlightMentions(children);
    }
    return children;
};

export const MentionText = memo(({ children }: MentionTextProps) => <>{renderChildren(children)}</>);
MentionText.displayName = "MentionText";
