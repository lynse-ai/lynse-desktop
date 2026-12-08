"use client";

import { useEffect, useMemo, useState, type ComponentType } from "react";
import { toast } from "sonner";
import { Badge } from "@lynse/ui/components/ui/badge";
import { Button } from "@lynse/ui/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@lynse/ui/components/ui/empty";
import { Input } from "@lynse/ui/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@lynse/ui/components/ui/sheet";
import { Spinner } from "@lynse/ui/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@lynse/ui/components/ui/tabs";
import { cn } from "@lynse/ui/lib/utils";
import { useTranslation } from "@lynse/core/i18n/react";
import { defaultStorage } from "@lynse/core/platform";
import { openExternalUrl } from "../app-update";
import { Captions, Download, Languages, Search, Sparkles, Speech, WorkBuddy } from "../icons";
import { GoogleMark } from "./brand-marks";
import { useNavigation } from "../navigation";
import { openSettingsAt } from "../settings/settings-bus";
import { getCustomModelsApi } from "../custom-models/types";
import {
  getDesktopLocalTranscriptionApi,
  type SttDownloadProgress,
} from "../workspace/local-transcription";
import {
  catalogComingSoonEntries,
  catalogOverrideFor,
  fetchRemoteCatalog,
  type CatalogPluginEntry,
  type RemoteCatalog,
} from "./catalog";
import { getAllPlugins, isPluginAvailable } from "./registry";
import { usePluginStore } from "./state";
import { PluginCard, type PluginCardModel } from "./plugin-card";
import {
  RUNTIME_PHASE_LABELS,
  displayedVariant,
  formatBytes,
  isModelReferenced,
  visibleModelFamilies,
  type TranscriptionModelEntry,
  type TranscriptionModelFamily,
} from "./transcription-models";
import { useSttModels } from "./use-stt-models";
import type { PluginCategory, PluginManifest, PluginStateEntry } from "./types";

/**
 * The plugin center (PRD §4.6, magpie-style): a standalone first-class page —
 * not a settings tab — with a Discover / Installed / Built-in split over a
 * card grid. Every card carries a single stateful action (magpie's action
 * priority); destructive and secondary actions live in the detail sheet.
 * The remote catalog stays display-only: it can override copy and add
 * "coming soon" placeholders, never installability.
 */

const TAB_STORAGE_KEY = "lynse_plugins_tab";

type CenterTab = "discover" | "installed" | "builtin";

interface BuiltinCapability {
  id: string;
  icon: ComponentType<{ className?: string }>;
  nameKey: string;
  descriptionKey: string;
  sectionId: string;
  available: () => boolean;
}

const BUILTIN_CAPABILITIES: BuiltinCapability[] = [
  {
    id: "builtin.custom-models",
    icon: Sparkles,
    nameKey: "plugins.builtin.custom_models.name",
    descriptionKey: "plugins.builtin.custom_models.description",
    sectionId: "custom_models",
    available: () => !!getCustomModelsApi(),
  },
  {
    id: "builtin.stt",
    icon: Captions,
    nameKey: "plugins.builtin.stt.name",
    descriptionKey: "plugins.builtin.stt.description",
    sectionId: "stt",
    available: () => !!getDesktopLocalTranscriptionApi(),
  },
  {
    id: "builtin.hotwords",
    icon: Languages,
    nameKey: "plugins.builtin.hotwords.name",
    descriptionKey: "plugins.builtin.hotwords.description",
    sectionId: "stt",
    // Hotwords are managed inside the STT settings, which only exists where
    // the local transcription bridge does.
    available: () => !!getDesktopLocalTranscriptionApi(),
  },
  {
    id: "builtin.voiceprints",
    icon: Speech,
    nameKey: "plugins.builtin.voiceprints.name",
    descriptionKey: "plugins.builtin.voiceprints.description",
    sectionId: "stt",
    available: () => !!getDesktopLocalTranscriptionApi(),
  },
];

type DetailTarget =
  | { type: "model"; entry: TranscriptionModelEntry }
  | { type: "app"; manifest: PluginManifest }
  | { type: "coming-soon"; entry: CatalogPluginEntry };

const APP_CATEGORY_KEYS: Record<PluginCategory, string> = {
  transcription: "plugins.center.kind_model",
  integration: "plugins.center.kind_integration",
  assistant: "plugins.center.kind_assistant",
  sync: "plugins.center.kind_sync",
  tool: "plugins.center.kind_tool",
};

/** Meta-row category chip tints, magpie-style per-kind coloring. */
const CATEGORY_CHIP_TINTS: Record<PluginCategory, string> = {
  transcription: "bg-primary/10 text-primary",
  integration: "bg-sky-500/10 text-sky-500 dark:text-sky-300",
  assistant: "bg-emerald-500/10 text-emerald-500 dark:text-emerald-300",
  sync: "bg-amber-500/10 text-amber-500 dark:text-amber-300",
  tool: "bg-violet-500/10 text-violet-500 dark:text-violet-300",
};
const SOURCE_OFFICIAL = "plugins.center.source_official";

/** Real brand logos per plugin id (official vector marks); plugins without one
 *  fall back to a category-tinted tile via PLUGIN_ICON_TINTS below. */
const PLUGIN_BRAND_MARKS: Record<string, ComponentType<{ className?: string }>> = {
  "lynse.gmail": GoogleMark,
  "lynse.workbuddy": WorkBuddy,
};
/** Brand-tinted icon tiles (magpie-style): per-plugin overrides first, then a
 *  category fallback so future plugins stay consistent without new code. */
const PLUGIN_ICON_TINTS: Record<string, string> = {
  "lynse.feishu-bot": "bg-sky-500/10 text-sky-500 dark:text-sky-300",
};
const CATEGORY_ICON_TINTS: Record<PluginCategory, string> = {
  transcription: "bg-primary/10 text-primary",
  integration: "bg-sky-500/10 text-sky-500 dark:text-sky-300",
  assistant: "bg-emerald-500/10 text-emerald-500 dark:text-emerald-300",
  sync: "bg-amber-500/10 text-amber-500 dark:text-amber-300",
  tool: "bg-violet-500/10 text-violet-500 dark:text-violet-300",
};

function modelStatusOf(
  entry: TranscriptionModelEntry,
  models: ReturnType<typeof useSttModels>["models"],
): { installed: boolean; sizeLabel: string | null } {
  const model = models.find(
    (candidate) => candidate.provider === entry.engine && candidate.id === entry.modelId,
  );
  return {
    installed: model?.status === "installed",
    sizeLabel: model?.sizeBytes ? `≈${formatBytes(model.sizeBytes)}` : null,
  };
}

/** Cards with a variant picker are taller than the rest. Listing those first
 *  keeps them on one row instead of stretching their shorter neighbours;
 *  catalog order is preserved within each group. */
function pickerFamiliesFirst(families: TranscriptionModelFamily[]): TranscriptionModelFamily[] {
  return [...families].sort(
    (a, b) => Number(b.variants.length > 1) - Number(a.variants.length > 1),
  );
}

/** The variant of this family with a download in flight, if any. */
function downloadingVariantOf(
  family: TranscriptionModelFamily,
  progress: SttDownloadProgress | null,
): TranscriptionModelEntry | null {
  if (!progress || progress.phase === "error" || progress.phase === "done") return null;
  return (
    family.variants.find(
      (entry) => entry.engine === progress.provider && entry.modelId === progress.modelId,
    ) ?? null
  );
}

function modelBusyOf(
  entry: TranscriptionModelEntry,
  progress: SttDownloadProgress | null,
  label: string,
): PluginCardModel["busy"] {
  if (
    !progress ||
    progress.provider !== entry.engine ||
    progress.modelId !== entry.modelId ||
    progress.phase === "error" ||
    progress.phase === "done"
  ) {
    return null;
  }
  return {
    label,
    percent: progress.percent ?? null,
    bytesLabel:
      progress.totalBytes > 0
        ? `${formatBytes(progress.receivedBytes)} / ${formatBytes(progress.totalBytes)}`
        : null,
    phaseLabel: RUNTIME_PHASE_LABELS[progress.phase] ?? null,
  };
}

export function PluginCenterPage() {
  const { t } = useTranslation();
  const { push } = useNavigation();
  const entries = usePluginStore((s) => s.entries);
  const store = usePluginStore;
  const { api: sttApi, models, progress, download, remove } = useSttModels();
  const downloadingLabel = t("settings.stt_status_downloading");
  const [tab, setTab] = useState<CenterTab>(() => {
    const saved = defaultStorage.getItem(TAB_STORAGE_KEY);
    return saved === "installed" || saved === "builtin" ? saved : "discover";
  });
  const [query, setQuery] = useState("");
  const [catalog, setCatalog] = useState<RemoteCatalog | null>(null);
  const [detail, setDetail] = useState<DetailTarget | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingUninstall, setConfirmingUninstall] = useState(false);
  // The variant the user picked on each family card, by family id. Unset
  // families fall back to displayedVariant's defaults (in-flight download,
  // search hit, then whatever fits the tab).
  const [pickedVariants, setPickedVariants] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    void fetchRemoteCatalog().then((remote) => {
      if (!cancelled && remote) setCatalog(remote);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    defaultStorage.setItem(TAB_STORAGE_KEY, tab);
  }, [tab]);

  const appPlugins = useMemo(
    () => getAllPlugins().filter((manifest) => manifest.kind === "app" && isPluginAvailable(manifest)),
    [],
  );
  const modelFamilies = useMemo(() => pickerFamiliesFirst(visibleModelFamilies()), []);
  const comingSoon = catalogComingSoonEntries(catalog);
  const builtin = BUILTIN_CAPABILITIES.filter((capability) => capability.available());

  const queryLower = query.trim().toLowerCase();
  const matches = (...text: string[]) =>
    !queryLower || text.some((value) => value.toLowerCase().includes(queryLower));

  // ── Card assembly ────────────────────────────────────────────────────────

  const modelCards = (opts: { installed: boolean }): PluginCardModel[] =>
    // Model cards need the desktop download bridge; on web the catalog is empty.
    sttApi
      ? modelFamilies
          // One card per family, listed when any of its variants fits the tab.
          .filter((family) =>
            family.variants.some(
              (entry) => modelStatusOf(entry, models).installed === opts.installed,
            ),
          )
          .filter((family) =>
            matches(
              t(family.nameKey),
              t(family.descriptionKey),
              ...family.variants.flatMap((entry) => [
                t(entry.nameKey),
                t(entry.shortNameKey),
                t(entry.descriptionKey),
              ]),
            ),
          )
          .map((family) => {
            const isInstalled = (entry: TranscriptionModelEntry) =>
              modelStatusOf(entry, models).installed;
            const downloading = downloadingVariantOf(family, progress);
            const entry = displayedVariant(family, {
              isInstalled,
              downloading,
              pickedModelId: pickedVariants[family.id] ?? null,
              preferInstalled: opts.installed,
              // While searching, land on the variant the query actually hit.
              matchesQuery: queryLower
                ? (candidate) =>
                    matches(
                      t(candidate.nameKey),
                      t(candidate.shortNameKey),
                      t(candidate.descriptionKey),
                    )
                : undefined,
            });
            const status = modelStatusOf(entry, models);
            const busy = modelBusyOf(entry, progress, downloadingLabel);
            // A lone variant reads as a plain card; only real tiers get a picker.
            const grouped = family.variants.length > 1;
            return {
              id: family.id,
              brandMark: family.brandMark ?? null,
              monogram: family.mark ?? null,
              icon: Captions,
              name: grouped ? t(family.nameKey) : t(entry.nameKey),
              description: grouped ? t(family.descriptionKey) : t(entry.descriptionKey),
              variantPicker: grouped
                ? {
                    ariaLabel: t("plugins.center.variant_picker"),
                    value: entry.modelId,
                    disabled: !!busy,
                    options: family.variants.map((variant) => {
                      const variantStatus = modelStatusOf(variant, models);
                      return {
                        value: variant.modelId,
                        label: t(variant.shortNameKey),
                        sizeLabel: variantStatus.sizeLabel,
                        installedLabel: variantStatus.installed
                          ? t("settings.stt_status_installed")
                          : null,
                      };
                    }),
                    onChange: (modelId) =>
                      setPickedVariants((current) => ({ ...current, [family.id]: modelId })),
                  }
                : null,
              variantDescription: grouped ? t(entry.descriptionKey) : null,
              categoryLabel: t("plugins.center.kind_model"),
              categoryChipClassName: CATEGORY_CHIP_TINTS.transcription,
              sourceLabel: t(SOURCE_OFFICIAL),
              badges: entry.badges.map((badge) => t(`plugins.models.badge_${badge}`)),
              sizeLabel: status.sizeLabel,
              statusLabel: status.installed && !busy ? t("settings.stt_status_installed") : null,
              busy,
              action: status.installed
                ? null
                : {
                    label: t("plugins.center.action_download"),
                    variant: "outline" as const,
                    withDownloadIcon: true,
                    onAction: () => void download(entry.engine, entry.modelId),
                  },
              onOpen: () => {
                setConfirmingDelete(false);
                setDetail({ type: "model", entry });
              },
            };
          })
      : [];

  const appCards = (opts: { installed: boolean }): PluginCardModel[] =>
    appPlugins
      .filter((manifest) => !!entries[manifest.id] === opts.installed)
      .filter((manifest) => {
        const override = catalogOverrideFor(catalog, manifest.id);
        return matches(
          override?.name ?? t(manifest.nameKey),
          override?.description ?? t(manifest.descriptionKey),
        );
      })
      .map((manifest) => {
        const entry: PluginStateEntry | undefined = entries[manifest.id];
        const enabled = !!entry?.enabled;
        const override = catalogOverrideFor(catalog, manifest.id);
        return {
          id: manifest.id,
          brandMark: PLUGIN_BRAND_MARKS[manifest.id] ?? null,
          iconTintClassName:
            PLUGIN_ICON_TINTS[manifest.id] ?? CATEGORY_ICON_TINTS[manifest.category],
          icon: manifest.icon,
          name: override?.name ?? t(manifest.nameKey),
          description: override?.description ?? t(manifest.descriptionKey),
          categoryLabel: t(APP_CATEGORY_KEYS[manifest.category]),
          categoryChipClassName: CATEGORY_CHIP_TINTS[manifest.category],
          sourceLabel: t(SOURCE_OFFICIAL),
          statusLabel: enabled ? t("plugins.status.enabled") : null,
          action: !entry
            ? {
                label: t("plugins.action.install"),
                variant: "outline" as const,
                withDownloadIcon: true,
                onAction: () => {
                  void manifest.lifecycle?.onInstall?.();
                  store.getState().install(manifest.id);
                },
              }
            : !enabled
              ? {
                  label: t("plugins.action.enable"),
                  variant: "outline" as const,
                  onAction: () => {
                    void manifest.lifecycle?.onEnable?.();
                    store.getState().enable(manifest.id);
                  },
                }
              : null,
          onOpen: () => {
            setConfirmingUninstall(false);
            setDetail({ type: "app", manifest });
          },
        };
      });

  const comingSoonCards = (): PluginCardModel[] =>
    comingSoon
      .filter((entry) => matches(entry.name ?? "", entry.description ?? ""))
      .map((entry) => ({
        id: entry.id,
        icon: null,
        name: entry.name ?? "",
        description: entry.description ?? "",
        categoryLabel: null,
        action: {
          label: t("plugins.community.coming_soon"),
          variant: "outline" as const,
          disabled: true,
          onAction: () => undefined,
        },
        onOpen: () => setDetail({ type: "coming-soon", entry }),
      }));

  const builtinCards = (): PluginCardModel[] =>
    builtin
      .filter((capability) => matches(t(capability.nameKey), t(capability.descriptionKey)))
      .map((capability) => ({
        id: capability.id,
        icon: capability.icon,
          name: t(capability.nameKey),
          description: t(capability.descriptionKey),
          categoryLabel: t("plugins.center.kind_builtin"),
          categoryChipClassName: "bg-muted text-muted-foreground",
          sourceLabel: t(SOURCE_OFFICIAL),
        action: {
          label: t("plugins.center.action_settings"),
          variant: "outline" as const,
          onAction: () => openSettingsAt(capability.sectionId),
        },
        onOpen: () => openSettingsAt(capability.sectionId),
      }));

  const cards: PluginCardModel[] =
    tab === "discover"
      ? [...modelCards({ installed: false }), ...appCards({ installed: false }), ...comingSoonCards()]
      : tab === "installed"
        ? [...modelCards({ installed: true }), ...appCards({ installed: true })]
        : builtinCards();

  const emptyHint =
    tab === "installed"
      ? t("plugins.center.empty_installed")
      : queryLower
        ? t("plugins.center.empty_search")
        : t("plugins.center.empty_discover");

  // ── Detail sheet actions ─────────────────────────────────────────────────

  const detailModel = detail?.type === "model" ? detail.entry : null;
  const detailModelStatus = detailModel ? modelStatusOf(detailModel, models) : null;
  const detailModelBusy = detailModel ? modelBusyOf(detailModel, progress, downloadingLabel) : null;

  const handleModelDelete = async (entry: TranscriptionModelEntry) => {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    setConfirmingDelete(false);
    // Uninstall protection (PRD §5.3②): block while the default engine or a
    // per-language routing rule still points at this model.
    const api = getDesktopLocalTranscriptionApi();
    try {
      const config = await api?.getSttConfig();
      if (config && isModelReferenced(config, entry.engine, entry.modelId)) {
        toast.error(t("plugins.models.uninstall_blocked"));
        return;
      }
    } catch {
      // Config unavailable — fall through to the plain delete path.
    }
    await remove(entry.engine, entry.modelId);
  };

  const detailApp = detail?.type === "app" ? detail.manifest : null;
  const detailAppEntry = detailApp ? entries[detailApp.id] : undefined;
  const detailAppEnabled = !!detailAppEntry?.enabled;

  return (
    <div className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl space-y-4 px-6 py-6">
      <div className="flex items-center gap-3">
        <h1 className="font-heading text-lg leading-snug font-semibold">{t("nav.plugins")}</h1>
        <div className="relative ml-auto">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("plugins.center.search")}
            className="h-8 w-52 bg-card pl-7 text-xs"
          />
        </div>
      </div>

      <Tabs value={tab} onValueChange={(value) => setTab(value as CenterTab)}>
        <TabsList>
          <TabsTrigger value="discover">{t("plugins.center.tab_discover")}</TabsTrigger>
          <TabsTrigger value="installed">{t("plugins.center.tab_installed")}</TabsTrigger>
          <TabsTrigger value="builtin">{t("plugins.center.tab_builtin")}</TabsTrigger>
        </TabsList>
      </Tabs>

      {cards.length > 0 ? (
        <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
          {cards.map((card) => (
            <PluginCard key={card.id} model={card} />
          ))}
        </div>
      ) : (
        <Empty className="border border-dashed py-10">
          <EmptyHeader>
            <EmptyTitle>{emptyHint}</EmptyTitle>
            <EmptyDescription>
              {tab === "builtin" ? t("plugins.center.empty_builtin_hint") : t("plugins.community.hint")}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      <Sheet open={detail !== null} onOpenChange={(open) => !open && setDetail(null)}>
        <SheetContent side="right" className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>
              {detailModel
                ? t(detailModel.nameKey)
                : detailApp
                  ? catalogOverrideFor(catalog, detailApp.id)?.name ?? t(detailApp.nameKey)
                  : detail?.type === "coming-soon"
                    ? detail.entry.name
                    : ""}
            </SheetTitle>
            <SheetDescription className="leading-relaxed">
              {detailModel
                ? t(detailModel.descriptionKey)
                : detailApp
                  ? catalogOverrideFor(catalog, detailApp.id)?.description ?? t(detailApp.descriptionKey)
                  : detail?.type === "coming-soon"
                    ? detail.entry.description
                    : ""}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-4 overflow-y-auto px-4 pb-4">
            {detailModel && detailModelStatus && (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline">{t("plugins.center.kind_model")}</Badge>
                  {detailModel.badges.map((badge) => (
                    <Badge key={badge} variant="secondary">
                      {t(`plugins.models.badge_${badge}`)}
                    </Badge>
                  ))}
                  {detailModelStatus.sizeLabel && (
                    <span className="text-2xs tabular-nums text-muted-foreground">
                      {detailModelStatus.sizeLabel}
                    </span>
                  )}
                </div>
                {detailModelBusy ? (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Spinner className="size-3.5" />
                    {t("settings.stt_status_downloading")}
                    {detailModelBusy.percent !== null ? ` · ${Math.round(detailModelBusy.percent)}%` : ""}
                    {detailModelBusy.bytesLabel ? ` · ${detailModelBusy.bytesLabel}` : ""}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {detailModelStatus.installed ? (
                      <>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                          {t("settings.stt_status_installed")}
                        </span>
                        <Button
                          size="sm"
                          variant={confirmingDelete ? "destructive" : "outline"}
                          className="h-7 text-xs"
                          disabled={false}
                          onBlur={() => setConfirmingDelete(false)}
                          onClick={() => void handleModelDelete(detailModel)}
                        >
                          {confirmingDelete
                            ? t("plugins.action.uninstall_confirm")
                            : t("settings.stt_delete_model")}
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => void download(detailModel.engine, detailModel.modelId)}
                      >
                        <Download className="size-3.5" />
                        {t("settings.stt_download_model")}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs"
                      onClick={() => openSettingsAt("stt")}
                    >
                      {t("plugins.action.settings")}
                    </Button>
                  </div>
                )}
              </>
            )}

            {detailApp && (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline">{t(APP_CATEGORY_KEYS[detailApp.category])}</Badge>
                  <Badge variant="secondary">{t("plugins.center.source_official")}</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {!detailAppEntry && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() => {
                        void detailApp.lifecycle?.onInstall?.();
                        store.getState().install(detailApp.id);
                      }}
                    >
                      {t("plugins.action.install")}
                    </Button>
                  )}
                  {detailAppEntry && !detailAppEnabled && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() => {
                        void detailApp.lifecycle?.onEnable?.();
                        store.getState().enable(detailApp.id);
                      }}
                    >
                      {t("plugins.action.enable")}
                    </Button>
                  )}
                  {detailAppEnabled && (
                    <>
                      {detailApp.contributions?.sidebarItem && (
                        <Button
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => {
                            setDetail(null);
                            push(detailApp.contributions!.sidebarItem!.path);
                          }}
                        >
                          {t("plugins.center.action_open")}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => {
                          const section = detailApp.contributions?.settingsSection;
                          if (section) openSettingsAt(section.id);
                          else if (detailApp.contributions?.connectionProvider) openSettingsAt("connections");
                        }}
                      >
                        {t("plugins.action.settings")}
                      </Button>
                      {detailApp.manageUrl && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs"
                          onClick={() => openExternalUrl(detailApp.manageUrl?.() ?? "")}
                        >
                          {t("plugins.action.manage")}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => {
                          void detailApp.lifecycle?.onDisable?.();
                          store.getState().disable(detailApp.id);
                        }}
                      >
                        {t("plugins.action.disable")}
                      </Button>
                    </>
                  )}
                  {detailAppEntry && (
                    <Button
                      size="sm"
                      variant={confirmingUninstall ? "destructive" : "ghost"}
                      className="h-7 text-xs"
                      onBlur={() => setConfirmingUninstall(false)}
                      onClick={() => {
                        if (!confirmingUninstall) {
                          setConfirmingUninstall(true);
                          return;
                        }
                        setConfirmingUninstall(false);
                        void (async () => {
                          if (detailAppEnabled) await detailApp.lifecycle?.onDisable?.();
                          await detailApp.lifecycle?.onUninstall?.();
                          store.getState().uninstall(detailApp.id);
                          setDetail(null);
                        })();
                      }}
                    >
                      {confirmingUninstall
                        ? t("plugins.action.uninstall_confirm")
                        : t("plugins.action.uninstall")}
                    </Button>
                  )}
                </div>
              </>
            )}

            {detail?.type === "coming-soon" && (
              <p className={cn("text-xs text-muted-foreground")}>{t("plugins.community.hint")}</p>
            )}
          </div>
        </SheetContent>
      </Sheet>
      </div>
    </div>
  );
}
