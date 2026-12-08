import i18next from "i18next";
import { API_PROXY_PREFIX } from "../config";
import { currentLynclawLanguage } from "../i18n/lynclaw-language";

type ClientOptions = {
  onUnauthorized?: () => void;
  onBaseUrlChange?: (baseUrl: string) => void;
  identity?: { platform?: string; version?: string; os?: string };
};

/** Per-call request additions beyond the standard fetch init. */
type RequestOptions = RequestInit & {
  /** Alternate backend origin for this one call. The AI-assistant chat
   *  transport uses it to target the dedicated agent server (route B direct
   *  CloudBase connection) while session credentials stay unchanged. */
  baseUrl?: string;
  /** Auxiliary services cannot expire the main login; only integrations use Bearer tokens. */
  authScope?: "session" | "integration" | "assistant";
  /** Context APIs require a current login token and never send deployment/API keys. */
  tokenOnly?: boolean;
  /** Bind a request to the session which started it; reject account changes. */
  sessionToken?: string;
  responseType?: "json" | "blob";
};

// All requests go through the app's proxy route to avoid CORS issues.
// The proxy reads x-lynse-api-url to know where to forward. The prefix is
// basePath-aware so subpath deployments (see config.API_PROXY_PREFIX) keep
// hitting the Next route handler instead of leaking to the origin's /api/.
const PROXY_PREFIX = API_PROXY_PREFIX;
let apiTransportMode: "proxy" | "direct" = "proxy";

/** Gateway envelope code for missing/expired credentials ("Please provide
 *  authentication token") — arrives as HTTP 200, not a real 401. */
const GATEWAY_AUTH_ERROR_CODE = 2013;
/** Same gateway family reports an existing-but-dead session as 2000 ("User
 *  is not logged in or session has expired"). Left unhandled the UI silently
 *  keeps showing stale authenticated data: queries retain their last
 *  successful payload while every refetch fails. */
const GATEWAY_SESSION_EXPIRED_CODE = 2000;

/**
 * Desktop shells that provide a native fetch implementation can bypass the
 * browser-only development proxy while the web app keeps its existing route.
 */
export function setApiTransportMode(mode: "proxy" | "direct") {
  apiTransportMode = mode;
}

function apiRequestUrl(backendUrl: string, path: string): string {
  return apiTransportMode === "direct" ? `${backendUrl}${path}` : `${PROXY_PREFIX}${path}`;
}

/** Bound waits even when a native fetch adapter does not settle on abort. */
function withAbort<T>(promise: Promise<T>, signal?: AbortSignal | null): Promise<T> {
  if (!signal) return promise;
  return new Promise<T>((resolve, reject) => {
    const abort = () => {
      signal.removeEventListener("abort", abort);
      reject(new DOMException("Request aborted", "AbortError"));
    };
    signal.addEventListener("abort", abort, { once: true });
    promise.then((value) => {
      signal.removeEventListener("abort", abort);
      resolve(value);
    }, (error: unknown) => {
      signal.removeEventListener("abort", abort);
      reject(error);
    });
    if (signal.aborted) abort();
  });
}

/**
 * Pull the human-readable message out of an error body. Order follows the
 * shared contract: FastAPI `detail` string, FastAPI 422 `detail[0].msg`,
 * Lynclaw `error`, then the gateway `{ code, msg | message, data }` envelope.
 * Returns an empty object for bodies that are not JSON or carry none of these.
 */
export function parseErrorBody(body: string): { message?: string; data?: unknown } {
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return {};
  }
  if (!json || typeof json !== "object" || Array.isArray(json)) return {};
  const record = json as Record<string, unknown>;
  if (typeof record.detail === "string" && record.detail.trim()) return { message: record.detail };
  if (Array.isArray(record.detail)) {
    const first: unknown = record.detail[0];
    if (first && typeof first === "object" && typeof (first as { msg?: unknown }).msg === "string") {
      const msg = (first as { msg: string }).msg;
      if (msg.trim()) return { message: msg };
    }
  }
  if (typeof record.error === "string" && record.error.trim()) {
    const errText = record.error.trim();
    const fallbackMessage =
      typeof record.msg === "string" && record.msg.trim()
        ? record.msg
        : typeof record.message === "string" && record.message.trim()
          ? record.message
          : null;
    if (fallbackMessage && (GENERIC_ERROR_TEXT.has(errText.toLowerCase()) || /^[a-z0-9_]+$/i.test(errText))) {
      return { message: fallbackMessage, data: record.data };
    }
    return { message: record.error };
  }
  if (record.error && typeof record.error === "object" && !Array.isArray(record.error)) {
    const nested = (record.error as { message?: unknown }).message;
    if (typeof nested === "string" && nested.trim()) return { message: nested };
  }
  if (typeof record.msg === "string" && record.msg) return { message: record.msg, data: record.data };
  if (typeof record.message === "string" && record.message) return { message: record.message, data: record.data };
  return {};
}

/** Lynclaw routes bound to the login token's gateway via `/api/session/backend`. */
const AGENT_SESSION_PATH = /^\/api\/(?:chat|summarize|chapters|notes|attachments|feedback)(?:[/?]|$)/;

/** Generic transport phrases that say nothing a user can act on. */
const GENERIC_ERROR_TEXT = new Set(["unauthorized", "forbidden", "bad request", "not found", "method not allowed"]);

/** A server message worth showing as-is: localized prose, not a code or a raw body. */
function readableServerMessage(message: string): string | null {
  const text = message.trim();
  if (!text || text.length > 300 || /^[{[<]/.test(text)) return null;
  if (GENERIC_ERROR_TEXT.has(text.toLowerCase())) return null;
  if (/^[a-z0-9_-]+(\.[a-z0-9_-]+)+$/i.test(text)) return null;
  return text;
}

/** Localized assistant-session copy; core cannot import the views locale bundles directly. */
function agentSessionText(key: string, fallback: string): string {
  if (!i18next.isInitialized) return fallback;
  const translate = i18next.t.bind(i18next) as (key: string, options: { defaultValue: string }) => unknown;
  const text = translate(`chat.${key}`, { defaultValue: fallback });
  return typeof text === "string" && text.trim() ? text : fallback;
}

/**
 * Accept-Language tag for localized business content (ops-configured chat
 * recommendations key their language off this header). Follows the active
 * interface language; falls back to en-US before i18n boots or for codes
 * the mapping does not cover.
 */
export function currentAcceptLanguageTag(): string {
  switch (currentLynclawLanguage()) {
    case "zh": return "zh-CN";
    case "zh-hant": return "zh-TW";
    case "ja": return "ja-JP";
    case "ko": return "ko-KR";
    default: return "en-US";
  }
}

export class ApiClient {
  // The actual Lynse backend URL — the address the user entered on the
  // login/API-config page (persisted as lynse_api_url). No default here.
  private backendUrl: string;
  // Optional dedicated origin for the AI assistant (lynse_agent_api_url).
  // Stored here only as the value the chat transport reads; it never changes
  // where regular business requests go.
  private agentBaseUrl: string | null = null;
  // Optional dedicated origin for the Connections BFF (lynse_integrations_api_url).
  // Same story: integrations calls override per-request; business calls don't move.
  private integrationsBaseUrl: string | null = null;
  private token: string | null = null;
  private apiKey: string | null = null;
  private agentSession: { controller: AbortController; promise: Promise<void> } | null = null;
  private sessionRevision = 0;
  private onUnauthorized?: () => void;
  private onBaseUrlChange?: ClientOptions["onBaseUrlChange"];
  private identity?: ClientOptions["identity"];

  constructor(backendUrl: string, opts: ClientOptions = {}) {
    this.backendUrl = backendUrl.replace(/\/+$/, "");
    this.onUnauthorized = opts.onUnauthorized;
    this.onBaseUrlChange = opts.onBaseUrlChange;
    this.identity = opts.identity;
  }

  setToken(token: string | null) {
    this.clearAgentSession();
    this.token = token;
  }

  /** Current session's access token, or null when logged out. */
  getToken(): string | null {
    return this.token;
  }

  setApiKey(apiKey: string | null) {
    if (apiKey !== this.apiKey) this.clearAgentSession();
    this.apiKey = apiKey;
  }

  setBaseUrl(url: string) {
    const normalized = url.replace(/\/+$/, "");
    if (normalized === this.backendUrl) return;
    this.clearAgentSession();
    this.backendUrl = normalized;
    this.onBaseUrlChange?.(normalized);
  }

  /** The configured backend origin (no trailing slash), e.g. `https://api.lynse.cn`. */
  getBaseUrl(): string {
    return this.backendUrl;
  }

  /** Point the AI assistant at a dedicated backend origin (null = follow the
   *  main backend). Persisted separately (lynse_agent_api_url); see core/config. */
  setAgentBaseUrl(url: string | null) {
    const normalized = url ? url.replace(/\/+$/, "") : null;
    if (normalized !== this.agentBaseUrl) this.clearAgentSession();
    this.agentBaseUrl = normalized;
  }

  /** The dedicated AI-assistant origin, or null when unset. */
  getAgentBaseUrl(): string | null {
    return this.agentBaseUrl;
  }

  /** Point the Connections BFF at a dedicated origin (null = follow the main
   *  backend). Persisted separately (lynse_integrations_api_url); see core/config. */
  setIntegrationsBaseUrl(url: string | null) {
    // Trim before stripping trailing slashes: a pasted value with stray
    // whitespace/newlines would otherwise produce an unparseable fetch URL
    // (WKWebView: "The string did not match the expected pattern.").
    const trimmed = url?.trim() || null;
    this.integrationsBaseUrl = trimmed ? trimmed.replace(/\/+$/, "") : null;
  }

  /** The dedicated Connections-BFF origin, or null when unset. */
  getIntegrationsBaseUrl(): string | null {
    return this.integrationsBaseUrl;
  }

  private clearAgentSession() {
    this.sessionRevision += 1;
    this.agentSession?.controller.abort();
    this.agentSession = null;
  }

  /** Share login registration with chat preflight; failures can be retried by the next turn. */
  ensureAgentSession(): Promise<void> {
    const host = this.backendUrl;
    const agentUrl = this.agentBaseUrl;
    const token = this.token;
    if (!agentUrl || !host) return Promise.resolve();
    if (!token) return Promise.reject(new ApiError(401, "Session changed or unavailable"));
    if (this.agentSession) return this.agentSession.promise;
    const state = { controller: new AbortController(), promise: Promise.resolve() };
    this.agentSession = state;
    state.promise = this.registerAgentSession(host, agentUrl, token, state.controller.signal).catch((error: unknown) => {
      if (this.agentSession === state) this.agentSession = null;
      throw error;
    });
    return state.promise;
  }

  private async registerAgentSession(host: string, agentUrl: string, token: string, signal: AbortSignal): Promise<void> {
    // Lets the agent localize a binding failure; omitted when the UI language is unknown.
    const language = currentLynclawLanguage();
    const body = JSON.stringify(language ? { host, language } : { host });
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const abort = () => controller.abort();
      signal.addEventListener("abort", abort, { once: true });
      if (signal.aborted) abort();
      const timeout = setTimeout(abort, 8_000);
      let retry = false;
      try {
        if (controller.signal.aborted) throw new DOMException("Request aborted", "AbortError");
        const result = await withAbort(this.request<{ host: string; user_id: string }>("/api/session/backend", {
          method: "POST", body, baseUrl: agentUrl,
          tokenOnly: true, sessionToken: token, authScope: "assistant", signal: controller.signal,
        }), controller.signal);
        if (result?.host?.replace(/\/+$/, "") !== host || !result?.user_id?.trim()) {
          throw new ApiError(412, agentSessionText("agent_session_unconfirmed", "The assistant couldn't confirm this server. Try again shortly."));
        }
        return;
      } catch (error) {
        if (signal.aborted) throw new DOMException("Request aborted", "AbortError");
        retry = attempt < 2 && (!(error instanceof ApiError) || error.status === 429 || (error.status >= 500 && error.status < 600));
        if (!retry) {
          const status = error instanceof ApiError ? error.status : 0;
          // Lynclaw localizes whitelist (400) and expired-session (401/403)
          // details into the requested language; keep those verbatim.
          const serverMessage = error instanceof ApiError && [400, 401, 403, 412].includes(status)
            ? readableServerMessage(error.message)
            : null;
          const message = serverMessage
            ?? (status === 400
              ? agentSessionText("agent_session_server_rejected", "The assistant can't connect to this server. Check the assistant's server settings.")
              : [404, 405].includes(status)
                ? agentSessionText("agent_session_update_required", "The assistant service needs an update. Update and try again.")
                : [401, 403, 2000, 2013].includes(status)
                  ? agentSessionText("agent_session_auth_failed", "The assistant couldn't verify your sign-in. Sign in again and retry.")
                  : agentSessionText("agent_session_pending", "The assistant isn't connected yet. Try again shortly."));
          // A terminal preflight error must not trigger stream-to-poll resubmission.
          throw new ApiError(412, message);
        }
      } finally {
        clearTimeout(timeout);
        signal.removeEventListener("abort", abort);
      }
      if (retry) {
        await new Promise<void>((resolve, reject) => {
          const abortWait = () => {
            clearTimeout(timer);
            signal.removeEventListener("abort", abortWait);
            reject(new DOMException("Request aborted", "AbortError"));
          };
          const timer = setTimeout(() => {
            signal.removeEventListener("abort", abortWait);
            resolve();
          }, 1_000 * 2 ** attempt);
          signal.addEventListener("abort", abortWait, { once: true });
          if (signal.aborted) abortWait();
        });
      }
    }
  }

  /** Identity-bound agent routes wait for the login's gateway binding; the binding call itself never does. */
  private isAgentChat(path: string, baseUrl: string) {
    return !!this.agentBaseUrl && baseUrl === this.agentBaseUrl && AGENT_SESSION_PATH.test(path);
  }

  private async waitForAgentSession(revision: number, signal?: AbortSignal | null) {
    try {
      await withAbort(this.ensureAgentSession(), signal);
    } catch (error) {
      if (!signal?.aborted && revision !== this.sessionRevision) {
        throw new ApiError(401, "Session changed or unavailable");
      }
      throw error;
    }
  }

  private requireCurrentRequest(revision: number, signal?: AbortSignal | null) {
    if (signal?.aborted) throw new DOMException("Request aborted", "AbortError");
    if (revision !== this.sessionRevision) throw new ApiError(401, "Session changed or unavailable");
  }

  private handleUnauthorized(baseUrl: string, path: string, status: number) {
    if (baseUrl !== this.backendUrl) return;
    console.warn(`[auth] Session rejected (${status}) at ${path.split("?", 1)[0]}`);
    this.onUnauthorized?.();
  }

  private async request<T>(
    path: string,
    options: RequestOptions = {},
  ): Promise<T> {
    const { baseUrl: overrideBase, authScope = "session", tokenOnly, sessionToken, responseType, ...init } = options;
    const integrationAuth = authScope === "integration";
    const requestToken = this.token;
    const revision = this.sessionRevision;
    const baseUrl = overrideBase ?? this.backendUrl;
    const agentChat = this.isAgentChat(path, baseUrl);
    const requireToken = tokenOnly || agentChat;
    if ((requireToken && !requestToken) || (sessionToken !== undefined && sessionToken !== requestToken)) {
      throw new ApiError(401, "Session changed or unavailable");
    }
    this.requireCurrentRequest(revision, init.signal);
    if (agentChat) await this.waitForAgentSession(revision, init.signal);
    this.requireCurrentRequest(revision, init.signal);
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      // Tell the proxy where to forward
      "X-Lynse-Api-Url": baseUrl,
      ...(init.headers as Record<string, string>),
    };
    if (requestToken) {
      headers["Authorization"] = integrationAuth ? `Bearer ${requestToken}` : requestToken;
    }
    if (this.apiKey && !requireToken && !integrationAuth) {
      headers["X-API-Key"] = this.apiKey;
    }
    if (this.identity?.platform) {
      headers["X-Client-Platform"] = this.identity.platform;
    }
    // Localized business content (ops-configured recommendations) keys off
    // the app language; callers may still override via init.headers.
    if (!headers["Accept-Language"]) {
      headers["Accept-Language"] = currentAcceptLanguageTag();
    }

    // Route through local proxy
    const url = apiRequestUrl(baseUrl, path);

    const res = await fetch(url, {
      ...init,
      headers,
    });
    this.requireCurrentRequest(revision, init.signal);

    if (res.status === 401 && authScope === "session") {
      this.handleUnauthorized(baseUrl, path, res.status);
      throw new ApiError(res.status, "Unauthorized");
    }
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      this.requireCurrentRequest(revision, init.signal);
      // Lynclaw answers with FastAPI `detail`; gateways wrap failures in the
      // { code, msg } envelope even with a non-200 status. Surface the text,
      // never the raw JSON.
      const parsed = parseErrorBody(body);
      throw new ApiError(res.status, parsed.message ?? (body || res.statusText), parsed.data);
    }
    if (res.status === 204) return undefined as T;
    const json = responseType === "blob" ? await res.blob() : await res.json();
    this.requireCurrentRequest(revision, init.signal);
    if (responseType === "blob") return json as T;

    if (json && typeof json === "object" && "code" in json && "data" in json) {
      if (json.code !== 200) {
        // The gateway reports missing/expired credentials as HTTP-200
        // envelopes (2013 "Please provide authentication token", 2000 "User
        // is not logged in or session has expired") instead of a real 401 —
        // treat both as unauthorized so the session drops and the app falls
        // back to the launch page. The message check is a safety net for
        // sibling gateways that phrase the same condition under other codes.
        const envelopeMessage =
          typeof json.msg === "string" ? json.msg : typeof json.message === "string" ? json.message : "";
        if (authScope === "session" && (
          json.code === GATEWAY_AUTH_ERROR_CODE ||
          json.code === GATEWAY_SESSION_EXPIRED_CODE ||
          /not logged in|session has expired/i.test(envelopeMessage)
        )) {
          this.handleUnauthorized(baseUrl, path, json.code);
        }
        // `data` may carry useful fields even on failure (e.g. `cooldown`
        // alongside error.operation.too.frequent).
        throw new ApiError(
          json.code,
          json.msg || json.message || "API error",
          json.data,
        );
      }
      return json.data as T;
    }

    return json as T;
  }

  get<T>(path: string, options?: RequestOptions) {
    return this.request<T>(path, { method: "GET", ...options });
  }

  getBlob(path: string, options?: RequestOptions) {
    return this.request<Blob>(path, { method: "GET", ...options, responseType: "blob" });
  }

  getWithParams<T>(
    path: string,
    params: Record<string, string | number | boolean | undefined>,
    options?: RequestOptions,
  ) {
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== "") {
        searchParams.set(key, String(value));
      }
    }
    const query = searchParams.toString();
    return this.request<T>(query ? `${path}?${query}` : path, { method: "GET", ...options });
  }

  post<T>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>(path, {
      method: "POST",
      body: body ? JSON.stringify(body) : undefined,
      ...options,
    });
  }

  put<T>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>(path, {
      method: "PUT",
      body: body ? JSON.stringify(body) : undefined,
      ...options,
    });
  }

  patch<T>(path: string, body?: unknown) {
    return this.request<T>(path, {
      method: "PATCH",
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  delete<T>(path: string, options?: RequestOptions) {
    return this.request<T>(path, { method: "DELETE", ...options });
  }

  /**
   * Stream SSE responses. Calls `onChunk` for each `data:` line received.
   * Returns an AbortController so the caller can cancel the stream. `onComplete`
   * runs after the response closes or is aborted. `options.baseUrl` targets a
   * different backend origin for this stream (AI-assistant direct connection).
   */
  stream(
    path: string,
    body: unknown,
    onChunk: (data: string) => void,
    onError?: (err: Error) => void,
    onComplete?: () => void,
    options?: { baseUrl?: string; sessionToken?: string },
  ): AbortController {
    const controller = new AbortController();
    const baseUrl = options?.baseUrl ?? this.backendUrl;
    const requestToken = this.token;
    const revision = this.sessionRevision;
    const agentChat = this.isAgentChat(path, baseUrl);

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
      "X-Lynse-Api-Url": baseUrl,
    };
    if (requestToken) headers["Authorization"] = requestToken;
    if (this.apiKey && !agentChat) headers["X-API-Key"] = this.apiKey;
    if (this.identity?.platform) headers["X-Client-Platform"] = this.identity.platform;
    if (!headers["Accept-Language"]) headers["Accept-Language"] = currentAcceptLanguageTag();

    const url = apiRequestUrl(baseUrl, path);

    void (async () => {
      let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
      try {
        if ((agentChat && !requestToken) || (options?.sessionToken !== undefined && options.sessionToken !== requestToken)) {
          throw new ApiError(401, "Session changed or unavailable");
        }
        if (agentChat) await this.waitForAgentSession(revision, controller.signal);
        this.requireCurrentRequest(revision, controller.signal);
        const res = await fetch(url, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        this.requireCurrentRequest(revision, controller.signal);

        if (res.status === 401) {
          this.handleUnauthorized(baseUrl, path, res.status);
          throw new ApiError(res.status, "Unauthorized");
        }
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          this.requireCurrentRequest(revision, controller.signal);
          const parsed = parseErrorBody(text);
          throw new ApiError(res.status, parsed.message ?? (text || res.statusText), parsed.data);
        }

        reader = res.body?.getReader();
        if (!reader) throw new Error("No response body");

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          this.requireCurrentRequest(revision, controller.signal);
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith("data:")) {
              const payload = trimmed.slice(5).trim();
              if (payload === "[DONE]") continue;
              onChunk(payload);
            }
          }
        }

        // Flush remaining buffer
        if (buffer.trim()) {
          const trimmed = buffer.trim();
          if (trimmed.startsWith("data:")) {
            const payload = trimmed.slice(5).trim();
            if (payload !== "[DONE]") onChunk(payload);
          }
        }
      } catch (err) {
        controller.abort();
        if ((err as Error).name === "AbortError") {
          onComplete?.();
          return;
        }
        onError?.(err as Error);
        return;
      } finally {
        if (reader) {
          if (controller.signal.aborted) void reader.cancel().catch(() => {});
          reader.releaseLock();
        }
      }

      onComplete?.();
    })();

    return controller;
  }
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public data?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

let apiInstance: ApiClient | null = null;

export function setApiInstance(api: ApiClient) {
  apiInstance = api;
}

export function api(): ApiClient {
  if (!apiInstance) throw new Error("API client not initialized");
  return apiInstance;
}
