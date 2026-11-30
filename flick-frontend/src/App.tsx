import { useEffect } from "react";
import { ThemeProvider } from "./context/ThemeContext";
import AppRouter from "./app/router";
import AuthRecoveryPrompt from "./components/AuthRecoveryPrompt";
import PwaInstallPrompt from "./components/PwaInstallPrompt";
import { initAuthSyncListener } from "./lib/auth";
import {
  captureFirstTouchAttribution,
  syncAcquisitionAttributionIfAuthenticated,
} from "./lib/attribution";

export default function App() {
  useEffect(() => {
    captureFirstTouchAttribution();
    void syncAcquisitionAttributionIfAuthenticated();
    const cleanup = initAuthSyncListener();
    return () => cleanup();
  }, []);

  return (
    <ThemeProvider>
      <div className="min-h-screen bg-background text-foreground">
        <AppRouter />
        <AuthRecoveryPrompt />
        <PwaInstallPrompt />
      </div>
    </ThemeProvider>
  );
}
