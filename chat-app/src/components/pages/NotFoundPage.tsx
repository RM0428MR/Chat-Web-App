import { useEffect } from "react";
import { Link } from "react-router-dom";
import "./NotFoundPage.scss";

const NOT_FOUND_TITLE = "404 ページが見つかりません";

export const NotFoundPage = () => {
    useEffect(() => {
        const previousTitle = document.title;
        document.title = NOT_FOUND_TITLE;
        return () => {
            document.title = previousTitle;
        };
    }, []);

    return (
        <main className="notFound">
            <h1>404</h1>
            <p>お探しのページは見つかりませんでした</p>
            <Link to="/" className="notFoundLink">
                ホームに戻る
            </Link>
        </main>
    );
};
