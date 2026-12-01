import React from "react";
import ReactDOM from "react-dom/client";
import "material-symbols/outlined.css";
import App from "./App";
import "./index.css";
import posthog from "posthog-js";
import { isAnalyticsOptedOut, sanitizeAnalyticsProperties } from "./lib/analyticsPrivacy";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

const posthogKey = import.meta.env.VITE_POSTHOG_KEY;
const posthogHost = import.meta.env.PROD
  ? "/ingest"
  : import.meta.env.VITE_POSTHOG_HOST || "https://us.i.posthog.com";

if (posthogKey && posthogKey !== "your_posthog_project_key") {
  posthog.init(posthogKey, {
    api_host: posthogHost,
    ui_host: "https://us.posthog.com",
    autocapture: false,
    capture_pageview: false,
    disable_session_recording: true,
    respect_dnt: true,
    opt_out_capturing_by_default: isAnalyticsOptedOut(),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    sanitize_properties: (properties) => sanitizeAnalyticsProperties(properties) as Record<string, any>,
  });
}
