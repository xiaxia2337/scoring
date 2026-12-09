// 必须放在最前面：让 Draco 解码器走自托管路径（详见 dracoSetup.js）
import "./dracoSetup.js";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
