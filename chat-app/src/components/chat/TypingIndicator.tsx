import { memo } from "react";
import "./TypingIndicator.scss";

interface TypingUser {
    uid: string;
    displayName: string;
}

interface TypingIndicatorProps {
    typingUsers: TypingUser[];
}

const TypingIndicator = memo(({ typingUsers }: TypingIndicatorProps) => {
    if (typingUsers.length === 0) return null;

    const names = typingUsers.map((u) => u.displayName);
    const label =
        names.length === 1
            ? `${names[0]}が入力中`
            : `${names.join("、")}が入力中`;

    return (
        <div className="typingIndicator" aria-live="polite" aria-atomic="true">
            <span className="typingDots" aria-hidden="true">
                <span />
                <span />
                <span />
            </span>
            <span className="typingText">{label}...</span>
        </div>
    );
});

TypingIndicator.displayName = "TypingIndicator";

export default TypingIndicator;
