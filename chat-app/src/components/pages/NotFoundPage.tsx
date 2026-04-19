import { useEffect } from "react";
import { Link } from "react-router-dom";
import "./NotFoundPage.scss";

const NotFoundPage = () => {
    useEffect(() => {
        const previousTitle = document.title;
        document.title = "404 ページが見つかりません";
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

export default NotFoundPage;
