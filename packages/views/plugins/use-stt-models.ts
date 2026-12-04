"use client";

import { useEffect, useState } from "react";
import {
  type DesktopLocalTranscriptionApi,
  type SttDownloadProgress,
  type SttEngine,
  type SttModelInfo,
  getDesktopLocalTranscriptionApi,
} from "../workspace/local-transcription";

/**
 * Data layer for the offline transcription model catalog: the on-disk model
 * list plus the live download progress stream. Shared by the plugin center's
 * model cards and the settings-side transcription models section, so both
 * surfaces see the same statuses and the same in-flight download.
 */
export function useSttModels(): {
  api: DesktopLocalTranscriptionApi | null;
  models: SttModelInfo[];
  progress: SttDownloadProgress | null;
  busy: boolean;
  refresh: () => void;
  download: (engine: SttEngine, modelId: string) => Promise<void>;
  remove: (engine: SttEngine, modelId: string) => Promise<void>;
  /** Set by a failed download/delete; cleared on the next action. */
  error: string | null;
  clearError: () => void;
} {
  const api: DesktopLocalTranscriptionApi | null = getDesktopLocalTranscriptionApi();
  const [models, setModels] = useState<SttModelInfo[]>([]);
  const [progress, setProgress] = useState<SttDownloadProgress | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = () => {
    api
      ?.listSttModels()
      .then((loaded) => setModels(loaded.models))
      .catch(() => undefined);
  };

  useEffect(() => {
    if (!api) return;
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    api
      .listSttModels()
      .then((loaded) => {
        if (!cancelled) setModels(loaded.models);
      })
      .catch(() => undefined);
    api
      .onSttDownloadProgress((event) => {
        setProgress(event);
        // Snapshot the settled result into the list so statuses stay honest
        // between the command's own return and the next manual refresh.
        if (event.phase === "done" || event.phase === "error") {
          api
            .listSttModels()
            .then((loaded) => {
              if (!cancelled) setModels(loaded.models);
            })
            .catch(() => undefined);
        }
      })
      .then((dispose) => {
        if (cancelled) dispose();
        else unlisten = dispose;
      });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [api]);

  const download = async (engine: SttEngine, modelId: string) => {
    if (!api) return;
    setBusy(true);
    setError(null);
    setProgress(null);
    try {
      const loaded = await api.downloadSttModel(engine, modelId);
      setModels(loaded.models);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const remove = async (engine: SttEngine, modelId: string) => {
    if (!api) return;
    setBusy(true);
    setError(null);
    try {
      const loaded = await api.deleteSttModel(engine, modelId);
      setModels(loaded.models);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return { api, models, progress, busy, refresh, download, remove, error, clearError: () => setError(null) };
}
