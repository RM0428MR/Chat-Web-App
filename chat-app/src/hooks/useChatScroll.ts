import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { MessageDocument } from "../Types";

const SCROLL_THRESHOLD = 100;
const INFINITE_SCROLL_ROOT_MARGIN = "200px 0px 0px 0px";

type UseChatScrollArgs = {
    messages: MessageDocument[];
    loadMore: () => void;
    loadingMore: boolean;
    hasMore: boolean;
    loading: boolean;
};

type UseChatScrollResult = {
    chatMessageRef: RefObject<HTMLDivElement | null>;
    messageEndRef: RefObject<HTMLDivElement | null>;
    sentinelRef: RefObject<HTMLDivElement | null>;
    handleScroll: () => void;
};

/**
 * チャット欄のスクロール制御を集約するフック。
 *
 * - 末尾 100px 以内に留まっているときだけ新着メッセージで自動スクロール
 * - `prefers-reduced-motion` を購読し、`smooth`/`auto` を切り替える
 * - 追加読み込み時に scrollHeight を記録してビューポートを維持
 * - IntersectionObserver で sentinel が可視になったら `loadMore` を起動
 */
export function useChatScroll({
    messages,
    loadMore,
    loadingMore,
    hasMore,
    loading,
}: UseChatScrollArgs): UseChatScrollResult {
    const chatMessageRef = useRef<HTMLDivElement>(null);
    const messageEndRef = useRef<HTMLDivElement>(null);
    const sentinelRef = useRef<HTMLDivElement>(null);
    const isNearBottomRef = useRef(true);
    const prevScrollHeightRef = useRef<number>(0);
    const prevMessageCountRef = useRef(0);

    const handleScroll = useCallback(() => {
        const el = chatMessageRef.current;
        if (!el) return;
        isNearBottomRef.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < SCROLL_THRESHOLD;
    }, []);

    const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
        if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
            return false;
        }
        return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    });
    useEffect(() => {
        if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
            return;
        }
        const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
        const handler = (event: MediaQueryListEvent) =>
            setPrefersReducedMotion(event.matches);
        mql.addEventListener("change", handler);
        return () => mql.removeEventListener("change", handler);
    }, []);

    // 新着メッセージで末尾にスクロール (最新ID のみ監視 — FE-22)
    const latestMessageId = messages[messages.length - 1]?.id ?? null;
    useEffect(() => {
        if (!isNearBottomRef.current) return;
        messageEndRef.current?.scrollIntoView({
            behavior: prefersReducedMotion ? "auto" : "smooth",
        });
    }, [latestMessageId, prefersReducedMotion]);

    // 追加読み込み開始時に scrollHeight を記録
    useEffect(() => {
        if (loadingMore && chatMessageRef.current) {
            prevScrollHeightRef.current = chatMessageRef.current.scrollHeight;
        }
    }, [loadingMore]);

    // 古いメッセージ追加後にスクロール位置を補正
    useEffect(() => {
        const el = chatMessageRef.current;
        if (!el) return;

        if (
            prevScrollHeightRef.current > 0 &&
            messages.length > prevMessageCountRef.current
        ) {
            const diff = el.scrollHeight - prevScrollHeightRef.current;
            if (diff > 0) {
                el.scrollTop += diff;
            }
            prevScrollHeightRef.current = 0;
        }
        prevMessageCountRef.current = messages.length;
    }, [messages]);

    // sentinel が可視になったら loadMore
    useEffect(() => {
        const sentinel = sentinelRef.current;
        const container = chatMessageRef.current;
        if (!sentinel || !container) return;

        const observer = new IntersectionObserver(
            (entries) => {
                const entry = entries[0];
                if (!entry) return;
                if (entry.isIntersecting && hasMore && !loadingMore && !loading) {
                    loadMore();
                }
            },
            {
                root: container,
                rootMargin: INFINITE_SCROLL_ROOT_MARGIN,
                threshold: 0,
            },
        );

        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [hasMore, loadingMore, loading, loadMore]);

    return { chatMessageRef, messageEndRef, sentinelRef, handleScroll };
}
