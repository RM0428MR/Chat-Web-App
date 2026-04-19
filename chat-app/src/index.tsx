import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Provider } from "react-redux";
import { store } from "./app/store";
import { App } from "./App";
import "./styles/_tokens.scss";
import "./index.scss";

const rootEl = document.getElementById("root");
if (!rootEl) {
    throw new Error("Root element #root not found in DOM");
}
const root = ReactDOM.createRoot(rootEl);
root.render(
    <React.StrictMode>
        <Provider store={store}>
            <BrowserRouter>
                <App />
            </BrowserRouter>
        </Provider>
    </React.StrictMode>
);
