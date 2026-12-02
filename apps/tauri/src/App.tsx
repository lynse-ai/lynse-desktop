import { lazy, Suspense } from "react";
import { CoreProvider } from "@lynse/core/platform";
import { configureLynseSso } from "@lynse/core/auth/lynse-sso";
import { configureGoogleNativeLogin } from "@lynse/core/auth/google-native";
import { ThemeProvider } from "@lynse/ui/components/common/theme-provider";
import { Toaster } from "@lynse/ui/components/ui/sonner";
import { AuthGate } from "@lynse/views/auth/auth-gate";
import { featureFlags, configureBuildChannel, type BuildChannel } from "@lynse/views/feature-flags";
import { useNavigation } from "@lynse/views/navigation";
import { WorkbenchSupervisor } from "@lynse/views/workbench/supervisor";
import { useWorkbench } from "@lynse/views/workbench/api";
import { InspirationPrivacySupervisor } from "@lynse/views/inspiration/privacy-supervisor";
import { ContextInboxNotifier } from "@lynse/views/notifications/context-inbox";
import { useWebdavAutoSync } from "@lynse/views/settings/webdav-sync";
import { BotAuthSupervisor } from "@lynse/views/bots/auth-supervisor";
import { RESOURCES } from "@lynse/views/locales";
import { DesktopNavigationProvider } from "./platform/navigation";
import { NativeThemeSync } from "./platform/native-theme";
import { AppThemeSync } from "@lynse/views/settings/app-theme";
import { useMaximized } from "@lynse/views/layout/use-maximized";
import { secureStorage } from "./secure-storage";
import { setReportChannel } from "@lynse/views/diagnostics";
import type { DesktopApi } from "./tauri-bridge";
import { Loading } from "./Loading";
import { withPrivatePluginLocales } from "./private-plugins";

const resources = withPrivatePluginLocales(RESOURCES);

// Account-center SSO (public OAuth client, PKCE only — no secret in the app).
// Both vars must be set for the "Sign in with Lynse" entry to appear on the
// login page; the callback page is intercepted by the embedded auth window,
// so it never needs to resolve.
configureLynseSso(
  import.meta.env.VITE_LYNSE_SSO_URL && import.meta.env.VITE_LYNSE_SSO_CLIENT_ID
    ? {
        origin: import.meta.env.VITE_LYNSE_SSO_URL,
        clientId: import.meta.env.VITE_LYNSE_SSO_CLIENT_ID,
        redirectUri:
          import.meta.env.VITE_LYNSE_SSO_REDIRECT_URI ||
          `${import.meta.env.VITE_LYNSE_SSO_URL}/oauth/desktop-callback`,
      }
    : null,
);

// Google native sign-in for the desktop (RFC 8252 loopback): both values are
// PUBLIC config — a "Desktop app" OAuth client id (PKCE only, no secret) and
// the Firebase Web API key for accounts:signInWithIdp. Unset → the login
// page falls back to the embedded auth-window relay flow.
configureGoogleNativeLogin(
  import.meta.env.VITE_GOOGLE_DESKTOP_CLIENT_ID && import.meta.env.VITE_FIREBASE_WEB_API_KEY
    ? {
        clientId: import.meta.env.VITE_GOOGLE_DESKTOP_CLIENT_ID,
        clientSecret: import.meta.env.VITE_GOOGLE_DESKTOP_CLIENT_SECRET || undefined,
        firebaseApiKey: import.meta.env.VITE_FIREBASE_WEB_API_KEY,
      }
    : null,
);

// Legacy feature-exposure overrides do not select login methods or servers.
// Development and packaged apps share the standard default.
configureBuildChannel(
  (import.meta.env.VITE_BUILD_CHANNEL as BuildChannel | undefined) ??
    "official",
);
// Problem-report channel: submitted reports are filed as CNB issues by the
// CloudBase `cnb-report` function (the CNB token lives in the function's env
// config, never in the client). The deployed function URL is the default;
// VITE_CNB_REPORT_URL overrides it for dev/staging.
const DEFAULT_REPORT_ENDPOINT =
  "https://lynse-d8g49o1i956741f9e.service.tcloudbase.com/cnb-report";
setReportChannel({
  endpoint: import.meta.env.VITE_CNB_REPORT_URL || DEFAULT_REPORT_ENDPOINT,
});

const Dashboard = lazy(() => import("./Dashboard"));
const ApiConfigPage = lazy(() => import("@lynse/views/auth/api-config-page").then(({ ApiConfigPage }) => ({ default: ApiConfigPage })));
const WorkbenchDialog = lazy(() => import("@lynse/views/workbench/components").then(({ WorkbenchDialog }) => ({ default: WorkbenchDialog })));
const RecordingIslandWindow = lazy(() => import("@lynse/views/live-translation/recording-island-window").then(({ RecordingIslandWindow }) => ({ default: RecordingIslandWindow })));
const LiveSubtitleOverlay = lazy(() => import("@lynse/views/live-translation/subtitle-overlay").then(({ LiveSubtitleOverlay }) => ({ default: LiveSubtitleOverlay })));
const AboutWindow = lazy(() => import("@lynse/views/about/about-window").then(({ AboutWindow }) => ({ default: AboutWindow })));
const FeedbackWindow = lazy(() => import("@lynse/views/feedback/feedback-window").then(({ FeedbackWindow }) => ({ default: FeedbackWindow })));
const ReportProblemWindow = lazy(() => import("@lynse/views/report-problem-dialog").then(({ ReportProblemWindow }) => ({ default: ReportProblemWindow })));
const HtmlPreviewWindow = lazy(() => import("@lynse/views/chat/html-preview-window").then(({ HtmlPreviewWindow }) => ({ default: HtmlPreviewWindow })));

function AppShell() {
  const { pathname } = useNavigation();
  if (pathname.startsWith("/api-config")) {
    return <Suspense fallback={<Loading />}><ApiConfigPage /></Suspense>;
  }
  return (
    <AuthGate>
      <Suspense fallback={<Loading />}><Dashboard /></Suspense>
    </AuthGate>
  );
}

function WorkbenchPanel() {
  const open = useWorkbench((state) => state.open);
  return open ? <Suspense><WorkbenchDialog /></Suspense> : null;
}

function MainWindow() {
  useWebdavAutoSync();
  useMaximized();
  return (
    <DesktopNavigationProvider>
      {/* Supervisors also handle logout, after the dashboard has unmounted. */}
      <BotAuthSupervisor />
      <WorkbenchSupervisor />
      {featureFlags.inspiration && <InspirationPrivacySupervisor />}
      <WorkbenchPanel />
      <ContextInboxNotifier />
      <AppShell />
    </DesktopNavigationProvider>
  );
}

function renderWindow(kind: string | null) {
  switch (kind) {
    case "recording-island": return <RecordingIslandWindow />;
    case "live-subtitles": return <LiveSubtitleOverlay />;
    case "about": return <AboutWindow />;
    case "feedback": return <FeedbackWindow getStoredValue={secureStorage.getItem} />;
    case "report": return <ReportProblemWindow />;
    case "html-preview": return <HtmlPreviewWindow />;
    default: {
      const desktop = (window as Window & { desktopAPI?: DesktopApi }).desktopAPI;
      const appVersion = desktop?.appInfo?.version ?? "1.2.20";
      const isMac = /Macintosh|Mac OS/i.test(navigator.userAgent);
      const isWin = /Windows/i.test(navigator.userAgent);
      const os = isMac ? "macos" : isWin ? "windows" : "other";

      return (
        <CoreProvider
          apiBaseUrl={import.meta.env.VITE_API_URL}
          wsUrl={import.meta.env.VITE_WS_URL}
          storage={secureStorage}
          identity={{ platform: "desktop", version: appVersion }}
          resources={resources}
          analyticsConfig={{
            apiKey: import.meta.env.VITE_POSTHOG_PROJECT_TOKEN || import.meta.env.VITE_POSTHOG_KEY,
            apiHost: import.meta.env.VITE_POSTHOG_HOST,
            platform: "desktop",
            appVersion,
            os,
            enabled: Boolean(import.meta.env.VITE_POSTHOG_PROJECT_TOKEN || import.meta.env.VITE_POSTHOG_KEY),
            debug: import.meta.env.DEV,
          }}
          telemetryConfig={{
            dsn: import.meta.env.VITE_SENTRY_DSN,
            release: `lynse-desktop@${appVersion}`,
            environment: import.meta.env.MODE,
            enabled: Boolean(import.meta.env.VITE_SENTRY_DSN),
            debug: import.meta.env.DEV,
          }}
        >
          <MainWindow />
        </CoreProvider>
      );
    }
  }
}

export default function App() {
  const kind = new URLSearchParams(window.location.search).get("window");
  return (
    <ThemeProvider>
      <NativeThemeSync />
      <AppThemeSync />
      <Suspense>{renderWindow(kind)}</Suspense>
      {kind !== "recording-island" && kind !== "live-subtitles" && <Toaster />}
    </ThemeProvider>
  );
}
