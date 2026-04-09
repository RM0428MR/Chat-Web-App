import { Link } from "react-router-dom";
import "./NotFoundPage.scss";

const NotFoundPage = () => {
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
