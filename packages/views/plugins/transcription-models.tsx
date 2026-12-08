"use client";

import { useState, type ComponentType } from "react";
import { toast } from "sonner";
import { Button } from "@lynse/ui/components/ui/button";
import { Card, CardContent, CardHeader } from "@lynse/ui/components/ui/card";
import { Collapsible } from "@lynse/ui/components/ui/collapsible";
import { Progress } from "@lynse/ui/components/ui/progress";
import { cn } from "@lynse/ui/lib/utils";
import { useTranslation } from "@lynse/core/i18n/react";
import {
  type SttDownloadProgress,
  type SttEngine,
  type TranscribeConfig,
  FUNASR_MODEL_ID,
  FUNASR_NANO_MODEL_ID,
  WHISPERX_MODEL_ID,
  VIBEVOICE_MODEL_ID,
  getDesktopLocalTranscriptionApi,
  providerEngine,
  providerModelId,
  NON_MAC_ENGINES,
} from "../workspace/local-transcription";
import { isMacDesktop } from "../layout/use-maximized";
import { ChevronRight } from "../icons";
import { MicrosoftMark, OpenAIMark, QwenMark } from "./brand-marks";
import { definePlugin, registerPlugin } from "./registry";
import { useSttModels } from "./use-stt-models";
import type { PluginManifest } from "./types";

/**
 * Offline-transcription model plugins (PRD §5.3②): `kind: "model"` entries
 * mapped onto the Rust `STT_MODELS` catalog. Install = download, uninstall =
 * delete; the engine's runtime (venv/pip/shared binaries) is prepared by the
 * existing download pipeline on first use and is not user-visible.
 *
 * Community lineup (PRD v0.5): FunASR latest + WhisperX latest first, Qwen3
 * both tiers retained, plus the whisper.cpp tiers and VibeVoice-ASR-BitNet.
 * The sidecar engines (whisper on Metal/Vulkan, vibeasr on CPU) ship on both
 * desktop platforms; MOSS waits until quantization/adaptation lands; the
 * vibeasr/mlx tiers stay functional for existing installs but are not listed.
 *
 * Off macOS the catalog is filtered by `NON_MAC_ENGINES`: the three sidecar
 * engines (whisper + vibeasr + funasr), all statically-linked binaries in the
 * shared runtime. FunASR stopped being a Python engine when it moved to the
 * llama.cpp/GGUF runtime, so it now belongs in that set for the same reason
 * whisper does. The MLX-bound engines (Qwen3, MOSS, MLX-Whisper) stay hidden
 * because their backend does not exist off Apple Silicon; WhisperX is hidden
 * until its venv bootstrap learns the Windows interpreter layout.
 */

/** One size tier of a model family. Variants differ only in parameter count
 *  or quantization, so the plugin center lists them together in one card with
 *  a variant dropdown instead of one card each. */
interface TranscriptionModelVariant {
  pluginId: string;
  modelId: string;
  /** Full name, e.g. "FunASR SenseVoice-Small". */
  nameKey: string;
  /** Short label inside the family's variant dropdown, e.g. "SenseVoice-Small". */
  shortNameKey: string;
  descriptionKey: string;
  badges: Array<"recommended" | "diarization" | "voiceprint">;
}

/** A model family: the variants of one engine that share a brand and runtime. */
interface TranscriptionModelFamilyDefinition {
  id: string;
  engine: SttEngine;
  /** Read for families with more than one variant; a single-variant card shows
   *  the variant's own full name and description instead. */
  nameKey: string;
  descriptionKey: string;
  /** Brand-monogram tile shown on plugin-center cards (magpie-style mark):
   *  a short letter mark on a distinct gradient, for engines without an
   *  official vector logo. */
  mark?: { text: string; tileClassName: string };
  /** Real brand logo when the model line has an official vector mark (Qwen,
   *  Microsoft, OpenAI); takes precedence over `mark`. */
  brandMark?: ComponentType<{ className?: string }>;
  variants: TranscriptionModelVariant[];
}

/** A catalog entry: one variant resolved against its family. The family's name
 *  and tile are read from the family, never copied onto each variant. */
export interface TranscriptionModelEntry extends TranscriptionModelVariant {
  familyId: string;
  engine: SttEngine;
}

const MODEL_FAMILIES: TranscriptionModelFamilyDefinition[] = [
  {
    id: "funasr",
    engine: "funasr",
    nameKey: "plugins.models.families.funasr.name",
    descriptionKey: "plugins.models.families.funasr.description",
    // FunASR is an Alibaba model line, so it carries the same house mark as Qwen.
    brandMark: QwenMark,
    variants: [
      {
        pluginId: "lynse.model.funasr-sensevoice",
        modelId: FUNASR_MODEL_ID,
        nameKey: "plugins.models.funasr.name",
        shortNameKey: "plugins.models.funasr.short_name",
        descriptionKey: "plugins.models.funasr.description",
        badges: ["recommended"],
      },
      {
        pluginId: "lynse.model.funasr-nano",
        modelId: FUNASR_NANO_MODEL_ID,
        nameKey: "plugins.models.funasrNano.name",
        shortNameKey: "plugins.models.funasrNano.short_name",
        descriptionKey: "plugins.models.funasrNano.description",
        badges: [],
      },
    ],
  },
  {
    id: "whisperx",
    engine: "whisperx",
    nameKey: "plugins.models.families.whisperx.name",
    descriptionKey: "plugins.models.families.whisperx.description",
    mark: { text: "WX", tileClassName: "bg-gradient-to-br from-sky-400 to-indigo-500" },
    variants: [
      {
        pluginId: "lynse.model.whisperx-latest",
        modelId: WHISPERX_MODEL_ID,
        nameKey: "plugins.models.whisperx.name",
        shortNameKey: "plugins.models.whisperx.short_name",
        descriptionKey: "plugins.models.whisperx.description",
        badges: ["recommended", "diarization"],
      },
    ],
  },
  {
    id: "qwen3",
    engine: "qwen3",
    nameKey: "plugins.models.families.qwen3.name",
    descriptionKey: "plugins.models.families.qwen3.description",
    brandMark: QwenMark,
    variants: [
      {
        pluginId: "lynse.model.qwen3-asr-1.7b-8bit",
        modelId: "qwen3-asr-1.7b-8bit",
        nameKey: "plugins.models.qwen3Large.name",
        shortNameKey: "plugins.models.qwen3Large.short_name",
        descriptionKey: "plugins.models.qwen3Large.description",
        badges: [],
      },
      {
        pluginId: "lynse.model.qwen3-asr-0.6b-4bit",
        modelId: "qwen3-asr-0.6b-4bit",
        nameKey: "plugins.models.qwen3Small.name",
        shortNameKey: "plugins.models.qwen3Small.short_name",
        descriptionKey: "plugins.models.qwen3Small.description",
        badges: [],
      },
    ],
  },
  {
    id: "vibeasr",
    engine: "vibeasr",
    nameKey: "plugins.models.families.vibeasr.name",
    descriptionKey: "plugins.models.families.vibeasr.description",
    brandMark: MicrosoftMark,
    variants: [
      {
        pluginId: "lynse.model.vibevoice-bitnet-1.5b",
        modelId: VIBEVOICE_MODEL_ID,
        nameKey: "plugins.models.vibevoice.name",
        shortNameKey: "plugins.models.vibevoice.short_name",
        descriptionKey: "plugins.models.vibevoice.description",
        badges: ["recommended"],
      },
    ],
  },
  {
    id: "whisper",
    engine: "whisper",
    nameKey: "plugins.models.families.whisper.name",
    descriptionKey: "plugins.models.families.whisper.description",
    brandMark: OpenAIMark,
    variants: [
      {
        pluginId: "lynse.model.whisper-large-v3-turbo-q5_0",
        modelId: "large-v3-turbo-q5_0",
        nameKey: "plugins.models.whisperTurbo.name",
        shortNameKey: "plugins.models.whisperTurbo.short_name",
        descriptionKey: "plugins.models.whisperTurbo.description",
        badges: ["recommended"],
      },
      {
        pluginId: "lynse.model.whisper-medium-q5_0",
        modelId: "medium-q5_0",
        nameKey: "plugins.models.whisperMedium.name",
        shortNameKey: "plugins.models.whisperMedium.short_name",
        descriptionKey: "plugins.models.whisperMedium.description",
        badges: [],
      },
      {
        pluginId: "lynse.model.whisper-small-q5_1",
        modelId: "small-q5_1",
        nameKey: "plugins.models.whisperSmall.name",
        shortNameKey: "plugins.models.whisperSmall.short_name",
        descriptionKey: "plugins.models.whisperSmall.description",
        badges: [],
      },
    ],
  },
];

export const TRANSCRIPTION_MODEL_CATALOG: TranscriptionModelEntry[] = MODEL_FAMILIES.flatMap(
  (family) =>
    family.variants.map((variant) => ({
      ...variant,
      familyId: family.id,
      engine: family.engine,
    })),
);

const FAMILY_BY_ID: Record<string, TranscriptionModelFamilyDefinition> = Object.fromEntries(
  MODEL_FAMILIES.map((family) => [family.id, family]),
);

/** A family as the plugin center lists it. */
export interface TranscriptionModelFamily {
  id: string;
  nameKey: string;
  descriptionKey: string;
  mark?: { text: string; tileClassName: string };
  brandMark?: ComponentType<{ className?: string }>;
  /** Non-empty by construction: a family appears with its first visible variant. */
  variants: [TranscriptionModelEntry, ...TranscriptionModelEntry[]];
}

/** The shared-runtime phases that precede a model download, keyed to the label
 *  each one shows. Rust reports them under the card the user clicked so the
 *  runtime and the model read as one flow — without these, verify + install
 *  look like a download stuck at 100%. */
export const RUNTIME_PHASE_LABELS: Partial<Record<SttDownloadProgress["phase"], string>> = {
  runtime_downloading: "settings.stt_status_runtime_downloading",
  runtime_verifying: "settings.stt_status_runtime_verifying",
  runtime_installing: "settings.stt_status_runtime_installing",
};

/** Model cards listed on this desktop, filtered by the shared `NON_MAC_ENGINES`
 *  set so the engine list in settings and the cards here can no longer drift
 *  apart. Resolved at render time (not module scope) so tests can flip the
 *  platform. */
export function visibleModelCatalog(): TranscriptionModelEntry[] {
  return isMacDesktop
    ? TRANSCRIPTION_MODEL_CATALOG
    : TRANSCRIPTION_MODEL_CATALOG.filter((entry) => NON_MAC_ENGINES.has(entry.engine));
}

/** The visible catalog grouped by family, in catalog order. Each family keeps
 *  only the variants this desktop can run, so an Apple-only family simply
 *  disappears elsewhere instead of showing an empty card. */
export function visibleModelFamilies(): TranscriptionModelFamily[] {
  const families = new Map<string, TranscriptionModelFamily>();
  for (const entry of visibleModelCatalog()) {
    const family = families.get(entry.familyId);
    if (family) {
      family.variants.push(entry);
      continue;
    }
    const definition = FAMILY_BY_ID[entry.familyId];
    if (!definition) continue;
    families.set(entry.familyId, {
      id: definition.id,
      nameKey: definition.nameKey,
      descriptionKey: definition.descriptionKey,
      mark: definition.mark,
      brandMark: definition.brandMark,
      variants: [entry],
    });
  }
  return [...families.values()];
}

/** Which variant a family card shows. An in-flight download in the family wins
 *  so its progress is never hidden behind the picker; then the user's own
 *  pick; then what fits the current tab — not installed on Discover, installed
 *  on Installed — narrowed to the search hits while a search is active. The
 *  fallbacks keep the card pointing at a real variant in every case. */
export function displayedVariant(
  family: TranscriptionModelFamily,
  context: {
    isInstalled: (entry: TranscriptionModelEntry) => boolean;
    downloading: TranscriptionModelEntry | null;
    pickedModelId: string | null;
    preferInstalled: boolean;
    matchesQuery?: (entry: TranscriptionModelEntry) => boolean;
  },
): TranscriptionModelEntry {
  const { variants } = family;
  if (context.downloading && variants.includes(context.downloading)) {
    return context.downloading;
  }
  const picked = variants.find((entry) => entry.modelId === context.pickedModelId);
  if (picked) return picked;
  const fitting = variants.filter(
    (entry) => context.isInstalled(entry) === context.preferInstalled,
  );
  const hit = context.matchesQuery && [...fitting, ...variants].find(context.matchesQuery);
  return hit ?? fitting[0] ?? variants[0];
}

function modelManifest(entry: TranscriptionModelEntry): PluginManifest {
  return definePlugin({
    id: entry.pluginId,
    kind: "model",
    version: "1.0.0",
    minAppVersion: "1.0.4",
    nameKey: entry.nameKey,
    descriptionKey: entry.descriptionKey,
    icon: (() => null) as unknown as PluginManifest["icon"],
    category: "transcription",
    platforms: ["desktop"],
    permissions: ["storage:plugin-scope"],
    availability: () => !!getDesktopLocalTranscriptionApi(),
    // A model counts as installed when its files are on disk — the download
    // pipeline owns everything else (runtime, verification).
    migrate: async () => {
      const api = getDesktopLocalTranscriptionApi();
      if (!api) return false;
      try {
        const { models } = await api.listSttModels();
        return models.some(
          (model) =>
            model.provider === entry.engine &&
            model.id === entry.modelId &&
            model.status === "installed",
        );
      } catch {
        return false;
      }
    },
  });
}

/** Register the catalog as community-listable model plugins. */
export function registerTranscriptionModelPlugins(): void {
  for (const entry of TRANSCRIPTION_MODEL_CATALOG) {
    registerPlugin(modelManifest(entry));
  }
}

/** Whether a saved TranscribeConfig still routes to this model (default or
 *  any per-language override) — the uninstall-protection check. */
export function isModelReferenced(
  config: TranscribeConfig,
  engine: SttEngine,
  modelId: string,
): boolean {
  const references = [config.default, ...Object.values(config.per_language ?? {})];
  return references.some(
    (providerConfig) =>
      !!providerConfig &&
      providerEngine(providerConfig) === engine &&
      providerModelId(providerConfig) === modelId,
  );
}

const BADGE_LABEL_KEYS: Record<TranscriptionModelEntry["badges"][number], string> = {
  recommended: "plugins.models.badge_recommended",
  diarization: "plugins.models.badge_diarization",
  voiceprint: "plugins.models.badge_voiceprint",
};

/** Human-readable download byte counts: GiB for model-scale artifacts,
 * MB for the smaller whisper tiers. */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GiB`;
  if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

/**
 * The 转写模型 category of the plugin community: download / delete offline
 * models with live progress and the two-reference uninstall guard (default
 * engine + per_language routing, PRD §5.3②).
 */
export function TranscriptionModelsSection({
  onOpenSettings,
}: {
  onOpenSettings?: () => void;
}) {
  const { t } = useTranslation();
  const { api, models, progress, busy, download, remove, error } = useSttModels();
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  if (!api) return null;

  // Directory-row summary: how many of the visible models are installed, so
  // the collapsed entry still says something about its contents.
  const visibleModels = visibleModelCatalog();
  const installedCount = visibleModels.filter((entry) =>
    models.some(
      (candidate) =>
        candidate.provider === entry.engine &&
        candidate.id === entry.modelId &&
        candidate.status === "installed",
    ),
  ).length;

  // Arrow consts (not hoisted declarations) so the `api` narrowing above
  // holds inside the closures.
  const handleDownload = async (entry: TranscriptionModelEntry) => {
    await download(entry.engine, entry.modelId);
  }

  const handleDelete = async (entry: TranscriptionModelEntry) => {
    if (confirmingId !== entry.pluginId) {
      setConfirmingId(entry.pluginId);
      return;
    }
    setConfirmingId(null);
    // Uninstall protection (PRD §5.3②): block while the default engine or a
    // per-language routing rule still points at this model.
    try {
      const config = await api.getSttConfig();
      if (isModelReferenced(config, entry.engine, entry.modelId)) {
        toast.error(t("plugins.models.uninstall_blocked"));
        return;
      }
    } catch {
      // Config unavailable — fall through to the plain delete path.
    }
    await remove(entry.engine, entry.modelId);
  }

  return (
    <Card>
      <Collapsible open={open} onOpenChange={setOpen}>
        <CardHeader className="pb-2">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            className="flex w-full items-center gap-1.5 text-left"
          >
            <ChevronRight
              className={cn(
                "size-3.5 shrink-0 text-muted-foreground transition-transform",
                open && "rotate-90",
              )}
            />
            <span className="font-heading text-xs leading-snug font-medium">
              {t("plugins.models.title")}
            </span>
            <span className="ml-auto text-2xs tabular-nums text-muted-foreground">
              {installedCount}/{visibleModels.length}
            </span>
          </button>
        </CardHeader>
        {open && (
          <CardContent className="space-y-2">
            <p className="text-2xs leading-relaxed text-muted-foreground">
              {t("plugins.models.hint")}
            </p>
            {visibleModels.map((entry) => {
              const model = models.find(
                (candidate) => candidate.provider === entry.engine && candidate.id === entry.modelId,
              );
              const installed = model?.status === "installed";
              const isThisDownloading =
                !!progress &&
                progress.provider === entry.engine &&
                progress.modelId === entry.modelId &&
                progress.phase !== "error" &&
                progress.phase !== "done";
              const busyHere = busy || isThisDownloading;
              const percent = isThisDownloading && progress ? progress.percent : null;
              const bytesLabel =
                isThisDownloading && progress && progress.totalBytes > 0
                  ? `${formatBytes(progress.receivedBytes)} / ${formatBytes(progress.totalBytes)}`
                  : null;
              return (
                <div key={entry.pluginId} className="flex items-start gap-3 rounded-md border bg-background p-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-xs font-medium">{t(entry.nameKey)}</span>
                      {entry.badges.map((badge) => (
                        <span
                          key={badge}
                          className="rounded-full bg-muted px-2 py-0.5 text-2xs font-medium text-muted-foreground"
                        >
                          {t(BADGE_LABEL_KEYS[badge])}
                        </span>
                      ))}
                      <span
                        className={
                          installed
                            ? "rounded-full bg-primary/10 px-2 py-0.5 text-2xs font-medium text-primary"
                            : "rounded-full bg-muted px-2 py-0.5 text-2xs font-medium text-muted-foreground"
                        }
                      >
                        {installed
                          ? t("settings.stt_status_installed")
                          : t("settings.stt_status_not_installed")}
                      </span>
                    </div>
                    <p className="mt-0.5 text-2xs leading-relaxed text-muted-foreground">
                      {t(entry.descriptionKey)}
                    </p>
                    {isThisDownloading && (
                      <div className="mt-1.5">
                        {/* Indeterminate (null percent) pulses until the first
                            real progress tick from the download pipeline. */}
                        <Progress
                          value={percent ?? 0}
                          className={cn("h-1.5 progress-live", percent === null && "animate-pulse")}
                        />
                        <p className="mt-1 text-2xs text-muted-foreground">
                          {t("settings.stt_status_downloading")}
                          {percent !== null ? ` · ${Math.round(percent)}%` : ""}
                          {bytesLabel ? ` · ${bytesLabel}` : ""}
                        </p>
                      </div>
                    )}
                    {isThisDownloading && RUNTIME_PHASE_LABELS[progress.phase] && (
                      <p className="text-2xs text-muted-foreground">
                        {t(RUNTIME_PHASE_LABELS[progress.phase]!)}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        className="h-7 text-xs"
                        disabled={busyHere || installed}
                        onClick={() => void handleDownload(entry)}
                      >
                        {t("settings.stt_download_model")}
                      </Button>
                      <Button
                        size="sm"
                        variant={confirmingId === entry.pluginId ? "destructive" : "ghost"}
                        className="h-7 text-xs"
                        disabled={busyHere || !installed}
                        onBlur={() => setConfirmingId((current) => (current === entry.pluginId ? null : current))}
                        onClick={() => void handleDelete(entry)}
                      >
                        {confirmingId === entry.pluginId
                          ? t("plugins.action.uninstall_confirm")
                          : t("settings.stt_delete_model")}
                      </Button>
                      {onOpenSettings && installed && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs"
                          onClick={onOpenSettings}
                        >
                          {t("plugins.action.settings")}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            {error && <p className="text-2xs text-destructive">{error}</p>}
          </CardContent>
        )}
      </Collapsible>
    </Card>
  );
}
