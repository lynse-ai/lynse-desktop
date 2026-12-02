import type { DesktopWorkbenchApi } from "@lynse/views/workbench";
import type { DesktopLynclawNotesApi } from "@lynse/views/notes";
import { Channel, convertFileSrc, invoke } from "@tauri-apps/api/core";
import { emit } from "@tauri-apps/api/event";
import { open, save } from "@tauri-apps/plugin-dialog";
import { isPermissionGranted, requestPermission, sendNotification } from "@tauri-apps/plugin-notification";
import { openUrl, openPath, revealItemInDir } from "@tauri-apps/plugin-opener";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow, LogicalSize } from "@tauri-apps/api/window";

/** Window frame to restore when the permission onboarding closes. Captured
 * at enter time so a user-resized (or maximized — untouched) frame comes
 * back exactly as it was. */
let savedOnboardingFrame: { width: number; height: number } | null = null;
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { setApiTransportMode } from "@lynse/core/api/client";
import { normalizeReleaseNotesLocales, type ReleaseNotesLocales } from "@lynse/core/i18n";
import { installWorkBuddyBridge } from "./workbuddy-bridge";
import { desktopMcpApi, installDesktopMcpBridge, type DesktopMcpApi } from "./mcp-bridge";
import { hydrateSecrets, refreshSecret, registerSecretKeys, removeSecret, secureStorage, setSecret } from "./secure-storage";
import {
  collectLegacyLiveTranslationSnapshot,
  LEGACY_VOLC_APP_KEY,
  migrateLegacyProviderSettings,
  parsePersistedSettings,
} from "@lynse/views/live-translation/provider-migration";
import { getProvider, listProviders, listSecretVaultKeys, secretVaultKey } from "@lynse/views/live-translation/providers";
import type { PersistedLiveTranslationSettings } from "@lynse/views/live-translation";
import type {
  SttDownloadProgress,
  SttModelInfo,
  SttProviderConfig,
  LocalTranscriptionUpdate,
  TranscribeConfig,
  DesktopCloudSyncApi,
  DesktopVaultApi,
  VaultSyncProgress,
} from "@lynse/views/workspace";
import type {
  AudioDevicesSnapshot,
  CompletedLiveSession,
  DesktopLiveTranslationApi,
  LivePermissionStatus,
  LiveRecoverySummary,
  LiveResumeRequest,
  LiveSetModeRequest,
  LiveStartRequest,
  LiveTranslationEvent,
  LiveTranslationProviderConfig,
  LiveTranslationSnapshot,
  LiveTranslationTrayAction,
  VaultAccessReport,
} from "@lynse/views/live-translation";
import type {
  DesktopMeetingDetectorApi,
  DetectorConfigPayload,
  DetectorStatus,
  MeetingDetectorEvent,
} from "@lynse/views/live-translation";
import type {
  DesktopInspirationApi,
  InspirationVoiceEvent,
} from "@lynse/views/inspiration";import type {
  DesktopWebdavSyncApi,
  DesktopStorageApi,
  WebdavSyncProgress,
} from "@lynse/views/settings";
import type {
  DesktopFeishuApi,
  FeishuChatSummary,
  FeishuConfig,
  FeishuRegistrationPoll,
  FeishuRegistrationStart,
  FeishuStatus,
} from "@lynse/views/feishu";
import type {
  BotChannelConfig,
  BotIncomingMessage,
  BotOutboundApi,
  DesktopBotsApi,
} from "@lynse/views/bots";
import type {
  AudioEditorProgress,
  CloudAudioProgress,
  DesktopAudioEditorApi,
} from "@lynse/views/audio-editor";
import type { DesktopCustomModelsApi } from "@lynse/views/custom-models";

export type AppUpdateInfo = {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseUrl: string;
  releaseNotes?: string | null;
  releaseNotesByLocale?: ReleaseNotesLocales;
  publishedAt?: string | null;
};

/** Serializable download/install progress handed to the UI. */
export type UpdateDownloadProgress = {
  event: "started" | "progress" | "finished";
  downloaded: number;
  total: number;
};

export type DesktopApi = {
  mcp: DesktopMcpApi;
  openExternal: (url: string) => Promise<void>;
  // Asks where to save with a native dialog, then Rust fetches the remote
  // attachment (the webview can't — no CORS for the app origin) and writes
  // it to the picked path. Resolves null when the user cancels the dialog.
  attachment: {
    save: (url: string, fileName: string) => Promise<{ path: string } | null>;
    saveBytes: (bytes: number[], fileName: string) => Promise<{ path: string } | null>;
    // Fetch an attachment's body for the in-app preview, over the same Rust
    // route as `save` — the renderer cannot reach the signed hosts itself.
    text: (url: string) => Promise<string>;
  };
  // In-app HTML report preview: `open` hands the report body to the host and
  // pops (or refocuses) the sandboxed preview window; `payload` is what the
  // preview window itself reads back.
  htmlPreview: {
    open: (title: string, html: string) => Promise<void>;
    payload: () => Promise<{ title: string; html: string } | null>;
  };
  // Stages the payload to a temp file and opens the OS share sheet for it
  // (macOS NSSharingServicePicker). Rejects with "share_sheet_unsupported"
  // where the platform has none — callers fall back to saving.
  share: {
    shareFile: (name: string, bytes: Uint8Array) => Promise<boolean>;
  };
  localTranscription: Record<string, (...args: any[]) => Promise<unknown>>;
  lynclawNotes: DesktopLynclawNotesApi;
  customModels: DesktopCustomModelsApi;
  cloudSync: DesktopCloudSyncApi;
  liveTranslation: DesktopLiveTranslationApi;
  workbench: DesktopWorkbenchApi;
  memory: DesktopWorkbenchApi;
  meetingDetector: DesktopMeetingDetectorApi;
  vault: DesktopVaultApi;
  todo: Record<string, (...args: any[]) => Promise<unknown>>;
  // OS notifications (tauri-plugin-notification) — todo due reminders. The
  // renderer never touches the plugin directly; views feature-detects this
  // object and degrades to in-app toasts on the web.
  notifications: {
    /** Current OS permission without prompting: "granted" or "default"/"denied"
     *  collapsed — distinguishing them would require asking. */
    status: () => Promise<"granted" | "not-granted">;
    /** Shows the OS authorization prompt when needed; resolves the result. */
    request: () => Promise<"granted" | "denied" | "default">;
    /** Fire-and-forget; silently no-ops when permission is missing. */
    send: (title: string, body?: string) => Promise<void>;
  };
  inspiration: DesktopInspirationApi;
  webdavSync: DesktopWebdavSyncApi;
  storage: DesktopStorageApi;
  audioEditor: DesktopAudioEditorApi;
  feishu: DesktopFeishuApi;
  bots: DesktopBotsApi;
  appInfo: {
    version: string;
    build?: string | null;
    gitSha?: string | null;
    platform: string;
    /** macOS App Sandbox (TestFlight/App Store) build — updater must not install in place. */
    sandboxed: boolean;
  };
  app: {
    enterOnboardingWindowSize?: () => Promise<void>;
    exitOnboardingWindowSize?: () => Promise<void>;
    getInfo: () => Promise<{
      version: string;
      build: string | null;
      gitSha: string | null;
      platform: string;
      sandboxed: boolean;
    }>;
    openAboutWindow: (title?: string) => Promise<void>;
    // Opens (or focuses) the standalone feature-request window hosting the
    // FeedLog widget (macOS; other platforms open the public board in a
    // browser tab).
    openFeedbackWindow: (title?: string) => Promise<void>;
    // Opens (or focuses) the standalone problem-report window (macOS; other
    // platforms use the in-app dialog).
    openReportWindow: (title?: string) => Promise<void>;
    // Capture the main window as JPEG, with a platform-compatible preview
    // URL. `background` is the theme color the snapshot's transparent
    // vibrancy pixels are flattened onto (JPEG has no alpha; missing →
    // white, the legacy behavior).
    captureScreenshot: (background?: string | null) => Promise<{ path: string; url: string }>;
    // Composite the annotation overlay (a transparent PNG data URL) into the
    // staged capture; returns the fresh staged file that replaces it.
    saveAnnotatedScreenshot: (path: string, overlayDataUrl: string) =>
      Promise<{ path: string; url: string }>;
    // Stage a clipboard-ready PNG copy of the capture (annotations burned in
    // when the overlay is non-empty). Missing on older host builds.
    composeScreenshotCopy: (path: string, overlayDataUrl: string) =>
      Promise<{ path: string; url: string }>;
    // File the report through the CloudBase cnb-report function (which owns
    // the CNB token server-side); returns the created issue number.
    submitCnbIssue: (req: {
      endpoint: string;
      title: string;
      body: string;
      screenshotPath?: string | null;
    }) => Promise<{ number: number }>;
    // Upload a staged screenshot to the report channel's object storage;
    // returns its public download URL for the feedback ticket.
    uploadScreenshot: (req: { endpoint: string; path: string }) =>
      Promise<{ downloadUrl: string }>;
    // Native-HTTP transport for the self-hosted FeedLog suggestion board.
    // The webview cannot call FeedLog directly (better-auth origin check +
    // no CORS on /api/posts), so requests ride through the Rust command.
    feedlogRequest: (req: {
      baseUrl: string;
      method: string;
      path: string;
      body?: unknown;
      bearer?: string | null;
    }) => Promise<{ status: number; body: unknown }>;
    // Open an image file dialog and stage the picked file as a report
    // attachment (copied into the report staging dir). Null on cancel.
    pickReportAttachment: () => Promise<{ path: string; url: string } | null>;
    openLogsFolder: () => Promise<void>;
    // Tail of the app log files for the bug report dialog. `truncated` marks
    // that older rotated archives were left out of the tail.
    readLogs: (maxBytes?: number) =>
      Promise<{ dir: string; tail: string; truncated: boolean; files: number }>;
    // Assemble the on-disk report bundle (markdown + screenshots + log copies)
    // and return its folder for reveal in the system file manager.
    prepareReport: (report: {
      markdown: string;
      attachments: string[];
      includeLogs: boolean;
    }) => Promise<{ dir: string }>;
    revealReportFolder: (path: string) => Promise<void>;
    checkForUpdate: () => Promise<AppUpdateInfo>;
    downloadAndInstallUpdate: (onProgress: (progress: UpdateDownloadProgress) => void) => Promise<void>;
    relaunchApp: () => Promise<void>;
    setCompactWindowSize: (active: boolean) => Promise<void>;
    // WeChat OAuth sign-in window: the authorize page opens in an embedded
    // window and the code+state redirect is relayed back as a URL event.
    wechat: {
      openAuthWindow: (url: string) => Promise<void>;
      closeAuthWindow: () => Promise<void>;
      onAuthCallback: (
        callback: (callbackUrl: string) => void,
      ) => Promise<() => void>;
    };
    // Account-center SSO window (generic OAuth): authorize URL, registered
    // callback and expected state are caller-supplied; the callback redirect
    // never actually loads.
    oauth: {
      openAuthWindow: (url: string, callback: string, state: string) => Promise<void>;
      closeAuthWindow: () => Promise<void>;
      onAuthCallback: (
        callback: (callbackUrl: string) => void,
      ) => Promise<() => void>;
    };
    // Apple sign-in window: the backend-mediated form-post contract 302s to
    // its web landing pages; the landing navigation on the expected web
    // origin is relayed back as a URL event.
    apple: {
      openAuthWindow: (url: string, landingOrigin: string) => Promise<void>;
      closeAuthWindow: () => Promise<void>;
      onAuthCallback: (
        callback: (callbackUrl: string) => void,
      ) => Promise<() => void>;
    };
    // Google sign-in window: the web app's /auth/google-desktop relay page
    // runs the Firebase redirect round trip inside the standalone window;
    // the done-marker navigation (identityToken fragment + nonce) is
    // relayed back as a URL event.
    google: {
      openAuthWindow: (url: string, landingOrigin: string, nonce: string) => Promise<void>;
      closeAuthWindow: () => Promise<void>;
      onAuthCallback: (
        callback: (callbackUrl: string) => void,
      ) => Promise<() => void>;
    };
    // Google native sign-in (RFC 8252): the system browser posts the
    // authorization code to a one-shot loopback listener; both token
    // exchanges (Google code → ID token, Google → Firebase ID token) run in
    // Rust and yield only the tokens the renderer needs.
    googleNative: {
      openListener: () => Promise<number>;
      stopListener: () => Promise<void>;
      onCallback: (callback: (callbackUrl: string) => void) => Promise<() => void>;
      exchangeCode: (
        code: string,
        verifier: string,
        redirectUri: string,
        clientId: string,
        clientSecret?: string,
      ) => Promise<{ id_token: string }>;
      firebaseSignIn: (googleIdToken: string, apiKey: string) => Promise<{ id_token: string }>;
    };
  };
}

/** Human-facing link for "view release" affordances — the website download
 * page (keep in sync with packages/views/about/links.ts DOWNLOAD_URL). */
const RELEASES_PAGE_URL = "https://www.lynse.cn/download";

// The Update object carries the download/install methods, so it can't cross
// into the UI as a plain value. Keep it here; the UI only ever sees the
// serializable AppUpdateInfo snapshot.
let pendingUpdate: Update | null = null;

function command<T>(name: string, payload?: Record<string, unknown>): Promise<T> {
  return invoke<T>(name, payload);
}

/**
 * Rewrite a staged image's `local-media://localhost/<id>` preview link for
 * the running webview. WebView2 serves custom protocols through
 * http(s)://<scheme>.localhost, so the decoded asset ID (not the on-disk
 * path or an encoded URL) goes through convertFileSrc.
 */
function toStagedPreviewUrl(url: string): string {
  const prefix = "local-media://localhost/";
  return url.startsWith(prefix)
    ? convertFileSrc(decodeURIComponent(url.slice(prefix.length)), "local-media")
    : url;
}

/**
 * Live-translation provider settings v2 — registry-driven storage.
 *
 * Non-secret field values persist as one JSON blob in localStorage; secrets
 * go to the OS-keychain vault under `lynse_live_translation_<provider>_<field>`
 * (the same keys the pre-registry layout used, so existing credentials keep
 * resolving). Which fields exist and which of them are secrets is derived
 * from the provider plugin registry — adding a provider adds storage paths
 * without touching this file.
 */
const LIVE_TRANSLATION_SETTINGS_V2_KEY = "lynse_live_translation_settings_v2";

// Register the providers' vault key paths before any read/write so a plugin
// secret is never silently downgraded to localStorage by secure-storage.
registerSecretKeys(listSecretVaultKeys());

/** Read the v2 blob, migrating the legacy per-field localStorage keys into it
 * on the first launch after this refactor. Legacy keys stay on disk for one
 * version as a rollback path; the blob is authoritative from here on. */
function loadPersistedLiveTranslationSettings(): PersistedLiveTranslationSettings {
  const parsed = parsePersistedSettings(
    window.localStorage.getItem(LIVE_TRANSLATION_SETTINGS_V2_KEY),
  );
  if (parsed) return parsed;
  const migrated = migrateLegacyProviderSettings(
    collectLegacyLiveTranslationSnapshot((key) => window.localStorage.getItem(key)),
  );
  window.localStorage.setItem(LIVE_TRANSLATION_SETTINGS_V2_KEY, JSON.stringify(migrated));
  return migrated;
}

/** Merge the persisted blob with the vault's secret values into the flat
 * value map the UI edits and the connection builders consume. */
function toProviderConfig(settings: PersistedLiveTranslationSettings): LiveTranslationProviderConfig {
  const values: Record<string, Record<string, string>> = {};
  for (const plugin of listProviders()) {
    const entry: Record<string, string> = {};
    for (const field of plugin.fields) {
      entry[field.key] = field.secret
        ? secureStorage.getItem(secretVaultKey(plugin, field)) ?? ""
        : settings.fields[plugin.id]?.[field.key] ?? "";
    }
    values[plugin.id] = entry;
  }
  return {
    activeProvider: getProvider(settings.activeProvider)
      ? settings.activeProvider
      : "lynse_backend",
    audioSource: settings.audioSource,
    sourceLanguage: settings.sourceLanguage,
    targetLanguage: settings.targetLanguage,
    values,
  };
}

/** Local-first default: on macOS 26+ a user who never explicitly chose a
 *  provider gets Apple on-device ASR (free, private, no relay cost). Everyone
 *  who has ever saved a provider choice keeps theirs. */
async function localFirstActiveProvider(settings: PersistedLiveTranslationSettings): Promise<string> {
  if (settings.providerChosen) return settings.activeProvider;
  try {
    const version = await command<number | null>("macos_major_version");
    if (typeof version === "number" && version >= 26 && getProvider("apple")) {
      return "apple";
    }
  } catch {
    // Older desktop build without the command — keep the stored default.
  }
  return settings.activeProvider;
}

async function getLiveTranslationProviderConfig(): Promise<LiveTranslationProviderConfig> {
  // Re-read secrets from the OS keychain on every fetch so a key changed
  // outside the app (or after startup) takes effect without a restart.
  await Promise.all(listSecretVaultKeys().map((key) => refreshSecret(key)));
  const settings = loadPersistedLiveTranslationSettings();
  const provider = await localFirstActiveProvider(settings);
  return toProviderConfig({ ...settings, activeProvider: provider });
}

async function saveLiveTranslationProviderConfig(
  config: LiveTranslationProviderConfig,
): Promise<LiveTranslationProviderConfig> {
  const fields: PersistedLiveTranslationSettings["fields"] = {};
  for (const plugin of listProviders()) {
    const stored: Record<string, string> = {};
    for (const field of plugin.fields) {
      const value = config.values[plugin.id]?.[field.key]?.trim() ?? "";
      if (field.secret) {
        // An emptied secret field removes the vault entry — clearing a key
        // in the form really unsets it.
        if (value) {
          await setSecret(secretVaultKey(plugin, field), value);
        } else {
          await removeSecret(secretVaultKey(plugin, field));
        }
      } else {
        stored[field.key] = value;
      }
    }
    fields[plugin.id] = stored;
  }
  const normalized: PersistedLiveTranslationSettings = {
    version: 2,
    activeProvider: getProvider(config.activeProvider)
      ? config.activeProvider
      : "lynse_backend",
    audioSource:
      config.audioSource === "mic" || config.audioSource === "system"
        ? config.audioSource
        : "both",
    sourceLanguage: config.sourceLanguage?.trim() || undefined,
    targetLanguage: config.targetLanguage?.trim() || undefined,
    fields,
    // Any explicit save is a user choice — the local-first default no longer
    // applies to this blob afterwards.
    providerChosen: true,
  };
  window.localStorage.setItem(LIVE_TRANSLATION_SETTINGS_V2_KEY, JSON.stringify(normalized));
  // The legacy console is no longer supported; drop any App Key left behind.
  window.localStorage.removeItem(LEGACY_VOLC_APP_KEY);
  return toProviderConfig(normalized);
}

const LIVE_TRANSLATION_TRAY_EVENT = "live-translation-tray-action";
const LIVE_TRANSLATION_TRAY_NAVIGATE_EVENT = "lynse:live-translation-tray-action";
const pendingLiveTranslationTrayActions: LiveTranslationTrayAction[] = [];
const liveTranslationTrayListeners = new Set<
  (action: LiveTranslationTrayAction) => void
>();

export async function installTauriBridge(windowKind: string | null = null): Promise<void> {
  // Load credentials from the OS keychain into the in-memory cache before the
  // app renders, so the auth store can read them synchronously.
  const secrets = windowKind === "about" || windowKind === "live-subtitles"
    ? Promise.resolve()
    : hydrateSecrets();

  // Keep WKWebView's fetch implementation. Routing every fetch through the
  // Tauri HTTP IPC bridge can monopolize the renderer on macOS.
  setApiTransportMode("direct");

  // WorkBuddy OpenAPI calls must leave the WebView: the WorkBuddy API serves
  // no CORS headers for the tauri origin, so renderer fetch dies as "Load
  // failed". Relay them through the reqwest-backed Rust command; the token
  // and its refresh flow stay in core.
  installWorkBuddyBridge();

  const tray = windowKind ? Promise.resolve() : getCurrentWebview().listen<LiveTranslationTrayAction>(
    LIVE_TRANSLATION_TRAY_EVENT,
    (event) => {
      if (event.payload !== "start" && event.payload !== "pause" && event.payload !== "stop") return;
      if (liveTranslationTrayListeners.size === 0) {
        pendingLiveTranslationTrayActions.push(event.payload);
      } else {
        liveTranslationTrayListeners.forEach((listener) => listener(event.payload));
      }
      window.dispatchEvent(
        new CustomEvent(LIVE_TRANSLATION_TRAY_NAVIGATE_EVENT, {
          detail: event.payload,
        }),
      );
    },
  );

  const workbenchApi: DesktopWorkbenchApi = {
    bind: (request) => command("workbench_bind", { request }),
    setTextModel: (modelOverride) => command("workbench_set_text_model", { modelOverride }),
    unbind: () => command("workbench_unbind"),
    status: () => command("workbench_status"),
    wiki: (request) => command("workbench_wiki", { request }),
    configure: (enabled, allowAi, automation) => command("workbench_configure", { enabled, allowAi, ...(automation ? { automation } : {}) }),
    sync: (retryFailed, refreshExisting) => command("workbench_sync", { retryFailed, refreshExisting }),
    search: (query, aiOnly) => command("workbench_search", { query, aiOnly }),
    read: (id) => command("workbench_read", { id }),
    review: (query) => command("workbench_review", { query }),
    exclude: (id, excluded) => command("workbench_exclude", { id, excluded }),
    editMemory: (id, text, pinned, excluded) => command("workbench_memory_edit", { id, text, pinned, excluded }),
    knowledgePolicy: (request) => command("workbench_knowledge_policy", { request }),
    memoryFiles: (scope) => command("workbench_memory_files", { scope, request: { action: "list" } }),
    readMemoryFile: (scope, path) => command("workbench_memory_files", { scope, request: { action: "read", path } }),
    reloadMemoryFile: (scope, path) => command("workbench_memory_files", { scope, request: { action: "reload", path } }),
    saveMemoryFile: (scope, path, markdown, revision) => command("workbench_memory_files", { scope, request: { action: "save", path, markdown, revision } }),
    createMemoryFile: (scope, title) => command("workbench_memory_files", { scope, request: { action: "create", title } }),
    clear: () => command("workbench_clear"),
    confirmTodos: (id, suggestions) => command("workbench_confirm_todos", { id, suggestions }),
    syncMemorySource: (id) => command("workbench_sync_memory_source", { id }),
    readForAi: (id) => command("workbench_read_for_ai", { id }),
    sourceFragment: (id, chunkId, segmentId) => command("workbench_source_fragment", { id, ...(chunkId !== undefined ? { chunkId } : {}), ...(segmentId ? { segmentId } : {}) }),
    context: (query) => command("workbench_context", { query }),
    saveSummary: (id, summaryId, markdown) => command("workbench_summary_save", { id, summaryId, markdown }),
    regenerate: (id) => command("workbench_regenerate", { id }),
    removeSource: (id) => command("workbench_remove_source", { id }),
    resolveConflict: (id, keepLocal) => command("workbench_resolve_conflict", { id, keepLocal }),
    onUpdate: async (callback) => getCurrentWebview().listen("workbench-updated", (event) => callback(event.payload as Parameters<typeof callback>[0])),
  };
  const desktopAPI: DesktopApi = {
    workbench: workbenchApi,
    memory: workbenchApi,
    mcp: desktopMcpApi,
    openExternal: async (url) => {
      await openUrl(url);
    },
    notifications: {
      status: async () => ((await isPermissionGranted()) ? "granted" : "not-granted"),
      request: async () => await requestPermission(),
      send: async (title, body) => {
        if (!(await isPermissionGranted())) return;
        await sendNotification({ title, body: body ?? "" });
      },
    },
    lynclawNotes: {
      list: (scope) => command("lynclaw_notes_list", { scope }),
      create: (scope, note) => command("lynclaw_note_create", { scope, note }),
      read: (scope, id) => command("lynclaw_note_read", { scope, id }),
      update: (scope, id, body) => command("lynclaw_note_update", { scope, id, body }),
      delete: (scope, id) => command("lynclaw_note_delete", { scope, id }),
    },
    customModels: {
      // Keys live in the OS keychain only; the UI never receives one back.
      setKey: (profileId, apiKey) => command("custom_model_set_key", { profileId, apiKey }),
      hasKey: (profileId) => command<boolean>("custom_model_has_key", { profileId }),
      testConnection: (endpoint) => command("custom_model_test_connection", { endpoint }),
      complete: (request) => command("custom_model_complete", { request }),
    },
    localTranscription: {
      pickAudioFile: async () => {
        const selected = await open({
          multiple: false,
          directory: false,
          filters: [{ name: "Audio and video", extensions: ["mp3", "wav", "m4a", "mp4", "flac", "aac", "ogg", "webm", "mov"] }],
        });
        return typeof selected === "string" ? selected : null;
      },
      transcribe: (audioPath: string, options?: unknown) => command("local_transcription_transcribe", { audioPath, options }),
      start: (audioPath: string, options?: unknown) => command("local_transcription_start", { audioPath, options }),
      list: () => command("local_transcription_list"),
      get: (id: string) => command("local_transcription_get", { id }),
      saveSummary: (id: string, title: string | null, markdown: string) =>
        command("local_transcription_save_summary", { id, title, markdown }),
      saveChapters: (id: string, document: unknown, status: string, error?: string | null) =>
        command("local_transcription_save_chapters", { id, document, status, error: error ?? null }),
      saveNotes: (id: string, notes: unknown) =>
        command("local_transcription_save_notes", { id, notes: notes ?? null }),
      retry: (id: string, options?: { track?: "mic" | "system" }) =>
        command("local_transcription_retry", { id, options }),
      getTrackAudioUrl: (id: string, file: string) =>
        command<string>("local_transcription_track_audio_url", { id, file }),
      delete: (id: string) => command("local_transcription_delete", { id }),
      getAudioUrl: (id: string) => command("local_transcription_audio_url", { id }),
      listSttModels: () => command<{ models: SttModelInfo[] }>("local_stt_model_status"),
      downloadSttModel: (provider: string, modelId: string) =>
        command<{ models: SttModelInfo[] }>("local_stt_download_model", { provider, modelId }),
      deleteSttModel: (provider: string, modelId: string) =>
        command<{ models: SttModelInfo[] }>("local_stt_delete_model", { provider, modelId }),
      onSttDownloadProgress: (callback: (progress: SttDownloadProgress) => void) =>
        getCurrentWebview().listen<SttDownloadProgress>("stt-download-progress", (event) =>
          callback(event.payload),
        ),
      onTranscriptionUpdate: (callback: (update: LocalTranscriptionUpdate) => void) =>
        getCurrentWebview().listen<LocalTranscriptionUpdate>("local-transcription-updated", (event) =>
          callback(event.payload),
        ),
      listHotwordPackages: () => command("local_transcription_list_hotword_packages"),
      saveHotwordPackage: (pkg: unknown) => command("local_transcription_save_hotword_package", { pkg }),
      deleteHotwordPackage: (id: string) => command("local_transcription_delete_hotword_package", { id }),
      listVoiceprints: () => command("local_transcription_list_voiceprints"),
      createVoiceprint: (input: unknown) => command("local_transcription_create_voiceprint", { input }),
      updateVoiceprint: (voiceprint: unknown) => command("local_transcription_update_voiceprint", { voiceprint }),
      deleteVoiceprint: (id: string) => command("local_transcription_delete_voiceprint", { id }),
      getVoiceprintBackendStatus: () =>
        command<{ backend: string | null; modelInstalled: boolean }>(
          "local_voiceprint_backend_status",
        ),
      getSttConfig: () => command<TranscribeConfig>("local_stt_config_get"),
      saveSttConfig: (config: TranscribeConfig) => command<TranscribeConfig>("local_stt_config_save", { config }),
      setSttLocale: (locale: string) => command<TranscribeConfig>("local_stt_set_locale", { locale }),
      getDefaultSttProvider: (locale: string | null) =>
        command<SttProviderConfig>("local_stt_default_provider", { locale }),
    },
    cloudSync: {
      audioSize: (recordId) => command<number>("sync_upload_audio_size", { recordId }),
      putSignedFile: (put) =>
        command<{ sizeBytes: number }>("sync_upload_put_signed_file", { put }),
    },
    audioEditor: {
      status: () => command<{ ffmpegAvailable: boolean }>("audio_editor_status"),
      ensureRuntime: () => command<{ ffmpegAvailable: boolean }>("audio_editor_ensure_runtime"),
      trim: (source: string, startSec: number, endSec: number, outName?: string, overwrite?: boolean) =>
        command("audio_editor_trim", { source, startSec, endSec, outName, overwrite }),
      merge: (sources: string[], outName?: string) =>
        command("audio_editor_merge", { sources, outName }),
      getCloudAudio: async (key) => {
        const id = await command<string | null>("cloud_audio_get", { key });
        return id ? { id, url: convertFileSrc(id, "local-media") } : null;
      },
      downloadCloudAudio: async (key, url, callback) => {
        const onProgress = new Channel<CloudAudioProgress>();
        onProgress.onmessage = callback;
        const id = await command<string>("cloud_audio_download", { key, url, onProgress });
        return { id, url: convertFileSrc(id, "local-media") };
      },
      analyzeCloudAudio: (id) => command("cloud_audio_analyze", { id }),
      removeSilence: (
        source: string,
        options?: { thresholdDb?: number; minSilenceSec?: number; paddingSec?: number },
        outName?: string,
        overwrite?: boolean,
      ) => command("audio_editor_remove_silence", { source, ...options, outName, overwrite }),
      enhanceVoice: (source: string, outName?: string, overwrite?: boolean) =>
        command("audio_editor_enhance_voice", { source, outName, overwrite }),
      cancel: () => command<void>("audio_editor_cancel"),
      onProgress: (callback: (progress: AudioEditorProgress) => void) =>
        getCurrentWebview().listen<AudioEditorProgress>("audio-editor-progress", (event) =>
          callback(event.payload),
        ),
    },
    liveTranslation: {
      getProviderConfig: async () => getLiveTranslationProviderConfig(),
      saveProviderConfig: async (config) => saveLiveTranslationProviderConfig(config),
      permissions: () => command<LivePermissionStatus>("live_translation_permissions"),
      requestPermission: (kind) => command<LivePermissionStatus>("live_translation_request_permission", { kind }),
      openPrivacyPane: (kind) => command<void>("live_translation_open_privacy_pane", { kind }),
      vaultAccessCheck: () => command<VaultAccessReport>("vault_access_check"),
      vaultRepairConsent: () => command<boolean>("vault_repair_folder_consent"),
      audioDevices: () => command<AudioDevicesSnapshot>("live_translation_audio_devices"),
      start: (request: LiveStartRequest) => command<LiveTranslationSnapshot>("live_translation_start", { request }),
      pause: () => command<LiveTranslationSnapshot>("live_translation_pause"),
      resume: (request: LiveResumeRequest) => command<LiveTranslationSnapshot>("live_translation_resume", { request }),
      setMode: (request: LiveSetModeRequest) => command<LiveTranslationSnapshot>("live_translation_set_mode", { request }),
      setSources: (request) => command<LiveTranslationSnapshot>("live_translation_set_sources", { request }),
      waveformPeaks: (src, recordId) => command<{ peaks: number[]; durationMs: number }>("local_audio_waveform", { src, recordId }),
      marker: (kind, note, id, remove) => command<LiveTranslationSnapshot>("live_translation_marker", { kind, note, id, remove }),
      saveNotes: (sessionId: string, notes: unknown) =>
        command<void>("live_notes_save", { sessionId, notes: notes ?? null }),
      macosMajorVersion: () => command<number | null>("macos_major_version"),
      translate: (args: { text: string; source: string; target: string; kind: "draft" | "sentence" | "speak"; providers: string[]; lingKey?: string | null; qwenKey?: string | null; qwenEndpoint?: string | null }) =>
        command<{ text: string; provider: string; attempts: unknown[] }>("translation_translate", args),
      checkLingKey: (key: string) => command<{ ok: boolean; ms: number }>("translation_check_key", { key }),
      patchTranslation: (args: { sessionId: string; segmentId: string; translatedText: string }) =>
        command<void>("live_translation_patch_translation", args),
      stop: () => command<void>("live_translation_stop"),
      getState: () => command<LiveTranslationSnapshot>("live_translation_state"),
      finalizeLocal: (sessionId, synced) => command<void>("live_translation_finalize_local", { sessionId, synced }),
      setCloudFileId: (sessionId, cloudFileId) =>
        command<void>("live_translation_set_cloud_file_id", { sessionId, cloudFileId }),
      discard: (sessionId) => command<void>("live_translation_discard", { sessionId }),
      listRecoveries: () => command<LiveRecoverySummary[]>("live_translation_recoveries"),
      recover: (sessionId) => command<CompletedLiveSession>("live_translation_recover", { sessionId }),
      discardRecovery: (sessionId) => command<void>("live_translation_discard_recovery", { sessionId }),
      reprocess: (sessionId: string) =>
        command<Record<string, unknown>>("live_translation_reprocess", { sessionId }),
      showSubtitles: (show, preset, position) =>
        command<void>("live_translation_show_subtitles", { show, preset, position }),
      toggleSubtitles: (preset, position) =>
        command<boolean>("live_translation_toggle_subtitles", { preset, position }),
      setSubtitleWindowPreset: (preset, position) =>
        command<void>("live_translation_set_subtitle_preset", { preset, position }),
      setSubtitleWindowPosition: (position) =>
        command<void>("live_translation_set_subtitle_position", { position }),
      moveSubtitleToCursorScreen: (position) =>
        command<void>("live_translation_move_subtitles_to_cursor_screen", { position }),
      showMainWindow: () => command<void>("live_translation_show_main"),
      // Hide the main window (close-to-tray). Rust shows the recording island
      // when a session is running, so the session stays reachable without the
      // main window.
      hideMainWindow: () => command<void>("live_translation_hide_main"),
      // Focus the main window, then broadcast a plain Tauri event that the
      // desktop navigation provider listens for — the island's "expand" must
      // land the user on the recording page, not just un-minimize the window.
      openRecordingPage: async () => {
        await command<void>("live_translation_show_main");
        await emit("lynse:open-recording-page");
      },
      hideIsland: () => command<void>("live_translation_hide_island"),
      // Payload keys must match the Rust command's `expand`/`mode` parameters
      // exactly; a mismatch makes the invoke reject and the island silently
      // never grows.
      setIslandExpanded: (expanded, mode) =>
        command<void>("live_translation_expand_island", { expand: expanded, mode: mode ?? "drawer" }),
      collapseIsland: () => command<void>("live_translation_collapse_island"),
      setNotchIsland: (enabled) => command<void>("live_translation_set_notch_island", { enabled }),
      updateTray: (payload) => command<void>("live_translation_update_tray", { payload }),
      minimizeToTray: () => getCurrentWindow().hide(),
      onTrayAction: async (callback) => {
        liveTranslationTrayListeners.add(callback);
        const pending = pendingLiveTranslationTrayActions.splice(0);
        pending.forEach(callback);
        return () => liveTranslationTrayListeners.delete(callback);
      },
      onEvent: (callback: (event: LiveTranslationEvent) => void) =>
        getCurrentWebview().listen<LiveTranslationEvent>("live-translation-event", (event) => callback(event.payload)),
    },
    meetingDetector: {
      setConfig: (config: DetectorConfigPayload) =>
        command<DetectorStatus>("meeting_detector_set_config", { config }),
      getState: () => command<DetectorStatus>("meeting_detector_get_state"),
      onEvent: (callback: (event: MeetingDetectorEvent) => void) =>
        getCurrentWebview().listen<MeetingDetectorEvent>("meeting-detector-event", (event) =>
          callback(event.payload),
        ),
    },
    appInfo: { version: "0.1.0", build: null, gitSha: null, platform: "darwin", sandboxed: false },
    app: {
      // The permission onboarding carries one more row than the dashboard
      // face was sized for, so it opens with the window enlarged and hands
      // the exact previous frame back on exit. A maximized/fullscreen window
      // is left alone; an already-roomy frame is not shrunk either.
      enterOnboardingWindowSize: async () => {
        const win = getCurrentWindow();
        try {
          if (await win.isMaximized().catch(() => false)) return;
          if (await win.isFullscreen().catch(() => false)) return;
          const scale = await win.scaleFactor();
          const outer = await win.outerSize();
          const frame = { width: outer.width / scale, height: outer.height / scale };
          if (frame.width >= 1100 && frame.height >= 800) return;
          savedOnboardingFrame = frame;
          await win.setSize(new LogicalSize(1100, 800));
          await win.center();
        } catch {
          savedOnboardingFrame = null;
        }
      },
      exitOnboardingWindowSize: async () => {
        const saved = savedOnboardingFrame;
        savedOnboardingFrame = null;
        if (!saved) return;
        const win = getCurrentWindow();
        try {
          await win.setSize(new LogicalSize(saved.width, saved.height));
          await win.center();
        } catch {
          // Window gone (quit mid-onboarding) — nothing to restore.
        }
      },
      getInfo: () =>
        command<{
          version: string;
          build: string | null;
          gitSha: string | null;
          platform: string;
          sandboxed: boolean;
        }>("get_app_info"),
      // Opens (or focuses) the standalone About window. The localized title
      // is passed in because only the frontend knows the active locale.
      openAboutWindow: (title?: string) =>
        command<void>("open_about_window", { title: title ?? null }),
      // Opens (or focuses) the standalone feature-request window hosting the
      // FeedLog widget. Same localized-title convention as openAboutWindow.
      openFeedbackWindow: (title?: string) =>
        command<void>("open_feedback_window", { title: title ?? null }),
      openReportWindow: (title?: string) =>
        command<void>("open_report_window", { title: title ?? null }),
      captureScreenshot: async (background?: string | null) => {
        const screenshot = await command<{ path: string; url: string }>(
          "report_capture_main_screenshot",
          { background: background ?? null },
        );
        return { ...screenshot, url: toStagedPreviewUrl(screenshot.url) };
      },
      // Burns the annotation overlay (a transparent PNG data URL drawn by the
      // report surface) into the staged capture; the host returns the fresh
      // staged file so the preview and the eventual upload stay one path.
      saveAnnotatedScreenshot: async (path: string, overlayDataUrl: string) => {
        const screenshot = await command<{ path: string; url: string }>(
          "report_save_annotated_screenshot",
          { path, overlay: overlayDataUrl.slice(overlayDataUrl.indexOf(",") + 1) },
        );
        return { ...screenshot, url: toStagedPreviewUrl(screenshot.url) };
      },
      // Stages a clipboard-ready PNG copy of the capture (annotations burned
      // in when the overlay is non-empty). The annotator's copy button fetches
      // this file back over local-media and writes the bytes to the clipboard.
      // Missing on older host builds — the copy button stays disabled there.
      composeScreenshotCopy: async (path: string, overlayDataUrl: string) => {
        const screenshot = await command<{ path: string; url: string }>(
          "report_stage_screenshot_copy",
          {
            path,
            overlay: overlayDataUrl ? overlayDataUrl.slice(overlayDataUrl.indexOf(",") + 1) : "",
          },
        );
        return { ...screenshot, url: toStagedPreviewUrl(screenshot.url) };
      },
      submitCnbIssue: (req: {
        endpoint: string;
        title: string;
        body: string;
        screenshotPath?: string | null;
      }) =>
        command<{ number: number }>("report_submit_cnb_issue", {
          req: {
            endpoint: req.endpoint,
            title: req.title,
            body: req.body,
            screenshotPath: req.screenshotPath ?? null,
          },
        }),
      uploadScreenshot: (req: { endpoint: string; path: string }) =>
        command<{ downloadUrl: string }>("report_upload_screenshot", {
          req: { endpoint: req.endpoint, path: req.path },
        }),
      // Native-HTTP transport for the FeedLog suggestion board (see the
      // interface comment): never fails on HTTP status — {status, body} comes
      // back either way so the caller interprets guest gating itself.
      feedlogRequest: (req: {
        baseUrl: string;
        method: string;
        path: string;
        body?: unknown;
        bearer?: string | null;
      }) =>
        command<{ status: number; body: unknown }>("feedlog_api_request", {
          baseUrl: req.baseUrl,
          method: req.method,
          path: req.path,
          body: req.body ?? null,
          bearer: req.bearer ?? null,
        }),
      // Pick one image from disk and stage it as a report attachment; the
      // host copies it into the report staging dir and hands back the same
      // {path, url} shape as a captured screenshot, so the composer, the
      // annotator and the eventual upload all treat it identically.
      pickReportAttachment: async () => {
        const selected = await open({
          multiple: false,
          directory: false,
          filters: [{ name: "Images", extensions: ["jpg", "jpeg", "png", "webp", "gif", "bmp"] }],
        });
        if (typeof selected !== "string") return null;
        const screenshot = await command<{ path: string; url: string }>(
          "report_stage_attachment",
          { path: selected },
        );
        return { ...screenshot, url: toStagedPreviewUrl(screenshot.url) };
      },
      openLogsFolder: () => command<void>("open_logs_folder"),
      readLogs: (maxBytes?: number) =>
        command<{ dir: string; tail: string; truncated: boolean; files: number }>(
          "diagnostics_read_logs",
          { maxBytes },
        ),
      // Assemble the on-disk report bundle (markdown + screenshots + log copies)
      // and return its folder for reveal in the system file manager.
      prepareReport: (report: {
        markdown: string;
        attachments: string[];
        includeLogs: boolean;
      }) =>
        command<{ dir: string }>("diagnostics_prepare_report", {
          markdown: report.markdown,
          attachments: report.attachments,
          includeLogs: report.includeLogs,
        }),
      revealReportFolder: (path: string) => openPath(path),
      // Talks to the tauri-plugin-updater, whose endpoints/pubkey live in
      // tauri.conf.json; releases are published to CloudBase by
      // scripts/publish-cloudbase.sh. `check()`
      // returns null when the running version is the latest.
      checkForUpdate: async () => {
        const update = await check();
        pendingUpdate = update;
        if (!update) {
          return {
            currentVersion: desktopAPI.appInfo.version,
            latestVersion: desktopAPI.appInfo.version,
            hasUpdate: false,
            releaseUrl: RELEASES_PAGE_URL,
            releaseNotes: null,
            publishedAt: null,
          };
        }
        return {
          currentVersion: update.currentVersion,
          latestVersion: update.version,
          hasUpdate: true,
          releaseUrl: RELEASES_PAGE_URL,
          releaseNotes: update.body ?? null,
          releaseNotesByLocale: normalizeReleaseNotesLocales(update.rawJson.notes_i18n),
          publishedAt: update.date ?? null,
        };
      },
      // Downloads, verifies the minisign signature, and installs the update.
      // On macOS the bundle is replaced in place; on Windows the installer
      // runs (passive mode) — the app then relaunches into the new version.
      downloadAndInstallUpdate: async (onProgress) => {
        const update = pendingUpdate ?? (await check().then((next) => (pendingUpdate = next)));
        if (!update) throw new Error("no update available");
        let downloaded = 0;
        let total = 0;
        await update.downloadAndInstall((event) => {
          if (event.event === "Started") {
            total = event.data.contentLength ?? 0;
            onProgress({ event: "started", downloaded: 0, total });
          } else if (event.event === "Progress") {
            downloaded += event.data.chunkLength;
            onProgress({ event: "progress", downloaded, total });
          } else {
            onProgress({ event: "finished", downloaded, total });
          }
        });
      },
    relaunchApp: () => relaunch(),
    // Pre-auth compact welcome window (690×450) vs dashboard size — see
    // the Rust command for the shape table.
    setCompactWindowSize: (active: boolean) =>
      command<void>("set_compact_window_mode", { active }),
    // WeChat OAuth sign-in window: the authorize page opens in an embedded
    // window and the code+state redirect is relayed back as a URL event.
    wechat: {
      openAuthWindow: (url: string) => command<void>("wechat_auth_window", { url }),
      closeAuthWindow: () => command<void>("wechat_auth_window_close"),
      onAuthCallback: (callback: (callbackUrl: string) => void) =>
        getCurrentWebview().listen<string>("wechat-auth-callback", (event) =>
          callback(event.payload),
        ),
    },
    // Account-center SSO window (generic OAuth): same interception pattern,
    // but the authorize URL, registered callback and expected state are all
    // caller-supplied (the callback page never actually loads).
    oauth: {
      openAuthWindow: (url: string, callback: string, state: string) =>
        command<void>("oauth_auth_window", { url, callback, state }),
      closeAuthWindow: () => command<void>("oauth_auth_window_close"),
      onAuthCallback: (callback: (callbackUrl: string) => void) =>
        getCurrentWebview().listen<string>("oauth-auth-callback", (event) =>
          callback(event.payload),
        ),
    },
    // Apple sign-in window: appleid.apple.com form-posts the code to the
    // backend, which 302s to its web landing pages; the landing navigation
    // (session fragment / bind+error query on the expected web origin) is
    // relayed back as a URL event.
    apple: {
      openAuthWindow: (url: string, landingOrigin: string) =>
        command<void>("apple_auth_window", { url, landingOrigin }),
      closeAuthWindow: () => command<void>("apple_auth_window_close"),
      onAuthCallback: (callback: (callbackUrl: string) => void) =>
        getCurrentWebview().listen<string>("apple-auth-callback", (event) =>
          callback(event.payload),
        ),
    },
    // Google sign-in window: the web app's /auth/google-desktop relay page
    // runs the Firebase redirect round trip inside the standalone window and
    // navigates to the done marker (identityToken fragment + nonce); the
    // marker navigation is relayed back as a URL event before it loads.
    google: {
      openAuthWindow: (url: string, landingOrigin: string, nonce: string) =>
        command<void>("google_auth_window", { url, landingOrigin, nonce }),
      closeAuthWindow: () => command<void>("google_auth_window_close"),
      onAuthCallback: (callback: (callbackUrl: string) => void) =>
        getCurrentWebview().listen<string>("google-auth-callback", (event) =>
          callback(event.payload),
        ),
    },
    // Google native sign-in (RFC 8252): a one-shot loopback listener catches
    // the system browser's code redirect; both token exchanges run in Rust
    // (outside the WebView's CORS regime) and yield only the needed tokens.
    googleNative: {
      openListener: () => command<number>("google_oauth_start"),
      stopListener: () => command<void>("google_oauth_stop"),
      onCallback: (callback: (callbackUrl: string) => void) =>
        getCurrentWebview().listen<string>("google-oauth-callback", (event) =>
          callback(event.payload),
        ),
      exchangeCode: (
        code: string,
        verifier: string,
        redirectUri: string,
        clientId: string,
        clientSecret?: string,
      ) =>
        command<{ id_token: string }>("google_oauth_exchange", {
          input: {
            code,
            verifier,
            redirect_uri: redirectUri,
            client_id: clientId,
            ...(clientSecret ? { client_secret: clientSecret } : {}),
          },
        }),
      firebaseSignIn: (googleIdToken: string, apiKey: string) =>
        command<{ id_token: string }>("google_oauth_firebase_signin", {
          googleIdToken,
          apiKey,
        }),
    },
  },
    attachment: {
      saveBytes: async (bytes, fileName) => {
        const target = await save({ defaultPath: fileName });
        if (!target) return null;
        await command("workbuddy_cloud_save_bytes", { bytes, path: target });
        await revealItemInDir(target);
        return { path: target };
      },
      // Native "where to save" dialog first; the picked path goes to Rust
      // for the fetch + write, then the file is revealed in the manager.
      save: async (url, fileName) => {
        const target = await save({ defaultPath: fileName });
        if (!target) return null;
        const { path } = await command<{ path: string }>("attachment_save", {
          url,
          path: target,
        });
        await revealItemInDir(path);
        return { path };
      },
      text: (url) => command<string>("attachment_text", { url }),
    },
    htmlPreview: {
      open: (title, html) => command<void>("open_html_preview_window", { title, html }),
      payload: () => command<{ title: string; html: string } | null>("html_preview_payload"),
    },
    share: {
      // Base64 instead of a JSON number array: a multi-megabyte PNG balloons
      // ~5x as [137,80,…] but only ~1.35x as a base64 string.
      shareFile: (name, bytes) => {
        let binary = "";
        const chunkSize = 0x8000;
        for (let i = 0; i < bytes.length; i += chunkSize) {
          binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
        }
        return command<boolean>("share_file", { name, dataBase64: btoa(binary) });
      },
    },
    vault: {
      getConfig: () => command("vault_config_get"),
      saveConfig: (config) => command("vault_config_save", { config }),
      getDefaultPath: () => command("vault_default_path"),
      pickDirectory: async () => {
        const selected = await open({ multiple: false, directory: true });
        return typeof selected === "string" ? selected : null;
      },
      writeNote: (note) => command("vault_write_note", { note }),
      writeNotes: (notes) => command("vault_write_notes", { notes }),
      readNote: (fileId) => command("vault_read_note", { fileId }),
      removeNote: (fileId) => command("vault_remove_note", { fileId }),
      openVaultFolder: () => command("vault_open_folder"),
      onSyncProgress: (callback) =>
        getCurrentWebview().listen<VaultSyncProgress>("vault-sync-progress", (event) =>
          callback(event.payload),
        ),
    },
    todo: {
      list: () => command("todo_list"),
      capabilities: () => command("todo_capabilities"),
      statusAction: (id: string, request: unknown) => command("todo_status_action", { id, request }),
      save: (todo: unknown) => command("todo_save", { todo }),
      delete: (id: string) => command("todo_delete", { id }),
      addToCalendar: (id: string, title: string, sourceTitle: string | null, startAt: string, endAt: string, confirmed: boolean) =>
        command("todo_add_to_calendar", { todoId: id, title, sourceTitle, startAt, endAt, confirmed }),
    },
    inspiration: {
      list: () => command("inspiration_list"),
      read: (id: string) => command("inspiration_private_read", { id }),
      pickFiles: async () => { const selected = await open({ multiple: true, directory: false }); return Array.isArray(selected) ? selected : selected ? [selected] : []; },
      stageFile: (path: string) => command("inspiration_stage_file", { path }),
      exportFile: async (id: string, file: string, name: string) => {
        const destination = await save({ defaultPath: name });
        if (!destination) return false;
        await command("inspiration_export_file", { id, file, destination });
        return true;
      },
      privacy: {
        status: () => command("inspiration_vault_status"),
        confirmRecovery: () => command<void>("inspiration_vault_confirm_recovery"),
        initialize: (password: string) => command("inspiration_vault_initialize", { password }),
        unlock: async (password: string) => {
          const result = await command("inspiration_vault_unlock", { password });
          try { await command("inspiration_vault_refresh", { password }); }
          catch (error) { if (String(error) !== "cloud_offline") { await command("inspiration_vault_lock"); throw error; } }
          return result;
        },
        lock: () => command<void>("inspiration_vault_lock"),
        touch: () => command<void>("inspiration_vault_touch"),
        changePassword: (password: string) => command<void>("inspiration_vault_change_password", { password }),
        recover: (password: string, recoveryCode: string) => command("inspiration_vault_recover", { password, recoveryCode }),
        toggle: (id: string) => command("inspiration_toggle_protection", { id }),
        requestDevice: (password: string) => command("inspiration_vault_pair_request", { password }),
        approveDevice: (requestId: string, expectedFingerprint: string) => command("inspiration_vault_pair_approve", { requestId, expectedFingerprint }),
        finishDevice: (requestId: string, password: string) => command("inspiration_vault_pair_finish", { requestId, password }),
        devices: () => command("inspiration_vault_devices"),
        rotate: (revoke: string[], password: string, fullReencrypt: boolean) => command("inspiration_vault_rotate", { revoke, password, fullReencrypt }),
        legacy: () => command("inspiration_legacy_status"),
        claimLegacy: () => command("inspiration_claim_legacy", { acknowledge: true }),
        onLocked: (callback: () => void) => getCurrentWebview().listen("inspiration-vault-locked", () => callback()),
      },
      save: (inspiration: unknown) => command("inspiration_save", { inspiration }),
      delete: (id: string) => command("inspiration_delete", { id }),
      transcribe: (id: string) => command("inspiration_transcribe", { id }),
      getAudioUrl: (id: string) => command("inspiration_audio_url", { id }),
      getImageUrl: (id: string, file: string) => command("inspiration_image_url", { id, file }),
      pickImages: async () => {
        const selected = await open({
          multiple: true,
          directory: false,
          filters: [{ name: "Images", extensions: ["jpg", "jpeg", "png", "heic", "webp", "gif", "bmp", "tiff", "tif"] }],
        });
        return Array.isArray(selected) ? selected : [];
      },
      // Raw IPC: the Uint8Array is sent as the invoke body, not JSON.
      stageImage: (data: Uint8Array) => invoke<{ path: string; url: string }>("inspiration_stage_image", data),
      stageImageFromClipboard: () =>
        command<{ path: string; url: string }>("inspiration_stage_image_from_clipboard"),
      stageImageFromPath: (path: string) =>
        command<{ path: string; url: string }>("inspiration_stage_image_from_path", { path }),
      captureFromIPhone: () => command<void>("inspiration_capture_from_iphone"),
      voiceStart: () => command("inspiration_voice_start"),
      voiceStop: () => command("inspiration_voice_stop"),
      voiceCancel: () => command("inspiration_voice_cancel"),
      voiceState: () => command("inspiration_voice_state"),
      openLocalStore: (userId: string | null, token: string | null, backendHost: string) =>
        command("inspiration_open_local_store", { userId, token, backendHost }),
      cloudBind: (userId: string, apiBase: string, token: string, backendHost: string) =>
        command("inspiration_cloud_bind", { userId, apiBase, token, backendHost }),
      cloudUnbind: () => command<void>("inspiration_cloud_unbind"),
      cloudStatus: () => command("inspiration_cloud_status"),
      cloudSync: (token: string) => command("inspiration_cloud_sync", { token }),
      onVoiceEvent: (callback: (event: InspirationVoiceEvent) => void) =>
        getCurrentWebview().listen<InspirationVoiceEvent>("inspiration-voice-event", (event) =>
          callback(event.payload),
        ),
    },
    webdavSync: {
      getConfig: () => command("webdav_config_get"),
      saveConfig: (config) => command("webdav_config_save", { config }),
      setPassword: (password: string) => command("webdav_set_password", { password }),
      testConnection: (config, password) =>
        command("webdav_test_connection", { config, password: password ?? null }),
      syncNow: (settingsBundle) => command("webdav_sync_now", { settingsBundle }),
      putNotes: (notes) => command("webdav_put_notes", { notes }),
      onSyncProgress: (callback) =>
        getCurrentWebview().listen<WebdavSyncProgress>("webdav-sync-progress", (event) =>
          callback(event.payload),
        ),
    },
    storage: {
      usage: () => command("storage_usage"),
      reveal: (category: string) => command("storage_reveal", { category }),
      clear: (category: string) => command("storage_clear", { category }),
    },
    feishu: {
      getConfig: () => command<FeishuConfig>("feishu_config_get"),
      saveConfig: (config: FeishuConfig, secret?: string | null) =>
        command<FeishuConfig>("feishu_config_save", { config, secret: secret ?? null }),
      start: () => command<FeishuStatus>("feishu_bot_start"),
      stop: () => command<FeishuStatus>("feishu_bot_stop"),
      state: () => command<FeishuStatus>("feishu_state"),
      testConnection: () =>
        command<{ ok: boolean; botName: string; openId: string }>("feishu_test_connection"),
      listChats: () => command<FeishuChatSummary[]>("feishu_list_chats"),
      sendText: (text: string, chatId?: string) =>
        command("feishu_send_text", { text, chatId: chatId ?? null }),
      sendSummaryCard: (payload: { title: string; summary: string; fileId?: string }) =>
        command("feishu_send_summary_card", {
          title: payload.title,
          summary: payload.summary,
          fileId: payload.fileId ?? null,
        }),
      registerBegin: (options?: { name?: string; desc?: string }) =>
        command<FeishuRegistrationStart>("feishu_register_begin", {
          name: options?.name ?? null,
          desc: options?.desc ?? null,
        }),
      registerPoll: () => command<FeishuRegistrationPoll>("feishu_register_poll"),
      registerCancel: () => command("feishu_register_cancel"),
      onState: (callback: (status: FeishuStatus) => void) =>
        getCurrentWebview().listen<FeishuStatus>("feishu-state", (event) =>
          callback(event.payload),
        ),
    },
    bots: {
      config: (channel: string) => command("bot_config_get", { channel }),
      save: (channel: string, config: BotChannelConfig, secret?: string | null) =>
        command("bot_config_save", { channel, config, secret: secret ?? null }),
      reset: (channel: string) => command("bot_reset", { channel }),
      start: (channel: string) => command("bot_start", { channel }),
      stop: (channel: string, reason?: string) =>
        command("bot_stop", { channel, reason: reason ?? null }),
      state: (channel: string) => command("bot_state", { channel }),
      outbound: (channel: string): BotOutboundApi | null =>
        channel === "feishu"
          ? {
              replyText: (messageId: string, text: string) =>
                command("feishu_reply_text", { messageId, text }),
              replyMarkdown: (messageId: string, markdown: string) =>
                command("feishu_reply_markdown", { messageId, markdown }),
              updateMarkdownCard: (messageId: string, markdown: string) =>
                command("feishu_update_markdown_card", { messageId, markdown }),
              streamStart: (replyTo: string, markdown: string) =>
                command<{ cardId: string; messageId: string }>("feishu_stream_start", {
                  replyTo,
                  markdown,
                }),
              streamPush: (cardId: string, markdown: string, sequence: number) =>
                command("feishu_stream_push", { cardId, markdown, sequence }),
              streamFinish: (cardId: string, markdown: string, sequence: number) =>
                command("feishu_stream_finish", { cardId, markdown, sequence }),
            }
          : null,
      onEvent: (callback: (event: BotIncomingMessage) => void) =>
        getCurrentWebview().listen<BotIncomingMessage>("bot-event", (event) =>
          callback(event.payload),
        ),
    },
  };

  (window as Window & { desktopAPI?: DesktopApi }).desktopAPI = desktopAPI;
  await Promise.all([
    secrets,
    tray,
    windowKind ? Promise.resolve() : installDesktopMcpBridge(),
    desktopAPI.app.getInfo().then(
      (info) => { desktopAPI.appInfo = info; },
      () => { /* Keep the fallback version when package info is unavailable. */ },
    ),
  ]);
}
