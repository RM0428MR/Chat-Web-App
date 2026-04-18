import { memo, type ReactNode } from "react";

const MENTION_REGEX = /(^|\s)@([\p{L}\p{N}_]+)/gu;

const highlightMentions = (text: string): ReactNode[] => {
    const parts: ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = MENTION_REGEX.exec(text)) !== null) {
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

type Props = {
    children?: ReactNode;
};

const renderChildren = (children: ReactNode): ReactNode => {
    if (Array.isArray(children)) {
        return children.map((child, i) =>
            typeof child === "string" ? <span key={i}>{highlightMentions(child)}</span> : child
        );
    }
    if (typeof children === "string") {
        return highlightMentions(children);
    }
    return children;
};

const MentionText = memo(({ children }: Props) => <>{renderChildren(children)}</>);
MentionText.displayName = "MentionText";

export default MentionText;
