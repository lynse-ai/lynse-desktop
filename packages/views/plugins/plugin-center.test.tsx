/* @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type {
  SttDownloadProgress,
  SttEngine,
  SttModelInfo,
} from "../workspace/local-transcription";
import { OpenAIMark, QwenMark } from "./brand-marks";
import { PluginCenterPage } from "./plugin-center";
import {
  TRANSCRIPTION_MODEL_CATALOG,
  displayedVariant,
  visibleModelFamilies,
  type TranscriptionModelEntry,
} from "./transcription-models";
import en from "../locales/en";
import ja from "../locales/ja";
import ko from "../locales/ko";
import zh from "../locales/zh";
import zhHant from "../locales/zh-Hant";

/**
 * The plugin center lists offline transcription models one card per family
 * (same engine, several size tiers), with a variant picker inside the card.
 * These tests pin the grouping and the rules the picker follows: the card's
 * action always targets the variant on display, a tab lists a family when any
 * of its variants fits, and an in-flight download owns the card it belongs to.
 */

vi.mock("@lynse/core/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock("@lynse/core/platform", () => ({
  defaultStorage: {
    getItem: () => null,
    setItem: () => undefined,
    removeItem: () => undefined,
  },
}));

vi.mock("../navigation", () => ({
  useNavigation: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

// The full lineup renders only on macOS; off macOS just the shared-runtime
// engines survive (visibleModelCatalog). Hence a getter, not a constant.
const sttPlatform = vi.hoisted(() => ({ mac: true }));
vi.mock("../layout/use-maximized", () => ({
  isTauri: true,
  useMaximized: () => false,
  get isMacDesktop() {
    return sttPlatform.mac;
  },
}));

const localApi = {
  listSttModels: vi.fn(),
  downloadSttModel: vi.fn(),
  deleteSttModel: vi.fn(),
  getSttConfig: vi.fn(),
  onSttDownloadProgress: vi.fn(),
};

let emitProgress: ((progress: SttDownloadProgress) => void) | undefined;

const CATALOG_IDS: Array<[SttEngine, string]> = TRANSCRIPTION_MODEL_CATALOG.map((entry) => [
  entry.engine,
  entry.modelId,
]);

/** Seed the on-disk model list; every catalog model is "not installed" unless
 *  its id is keyed true in `installed`. */
function mockModels(installed: Record<string, boolean> = {}) {
  const models: SttModelInfo[] = CATALOG_IDS.map(([provider, id]) => ({
    provider,
    id,
    label: id,
    modelDir: `/models/${id}`,
    sizeBytes: 1024,
    status: installed[id] ? "installed" : "not_installed",
  }));
  localApi.listSttModels.mockResolvedValue({ models });
  localApi.downloadSttModel.mockResolvedValue({ models });
  localApi.deleteSttModel.mockResolvedValue({ models });
  localApi.getSttConfig.mockResolvedValue({ default: null, per_language: {} });
  localApi.onSttDownloadProgress.mockImplementation(async (callback) => {
    emitProgress = callback;
    return () => undefined;
  });
  (window as unknown as { desktopAPI?: unknown }).desktopAPI = { localTranscription: localApi };
}

/** The card is one big role="button" named after what it shows. */
const familyCard = (nameKey: string) => screen.getByRole("button", { name: nameKey });

function pickerOf(card: HTMLElement): HTMLElement {
  return within(card).getByRole("combobox");
}

/** jsdom cannot drive Base UI's pointer path, so the picker is exercised the
 *  way a keyboard user would: ArrowDown on the trigger opens it, ArrowDown on
 *  the list moves the highlight, Enter on the highlighted option commits. The
 *  popup lives in a portal, so its options are looked up on the whole document. */
function openPicker(card: HTMLElement): HTMLElement[] {
  fireEvent.keyDown(pickerOf(card), { key: "ArrowDown" });
  return screen.getAllByRole("option");
}

function pickVariant(card: HTMLElement, optionLabel: string) {
  const options = openPicker(card);
  const index = options.findIndex((option) => option.textContent?.includes(optionLabel));
  if (index < 0) throw new Error(`no picker option matching ${optionLabel}`);
  const list = document.querySelector("[role=listbox]");
  if (!list) throw new Error("expected the picker list to be open");
  for (let step = 0; step < index; step += 1) {
    fireEvent.keyDown(list, { key: "ArrowDown" });
  }
  const highlighted = document.querySelector("[data-highlighted]");
  if (!highlighted) throw new Error("expected a highlighted picker option");
  fireEvent.keyDown(highlighted, { key: "Enter" });
}

beforeEach(() => {
  vi.clearAllMocks();
  sttPlatform.mac = true;
  emitProgress = undefined;
  mockModels();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new Error("offline");
    }),
  );
});

afterEach(() => {
  cleanup();
  delete (window as unknown as { desktopAPI?: unknown }).desktopAPI;
  vi.unstubAllGlobals();
});

describe("model family cards", () => {
  it("lists one card per family instead of one per variant", async () => {
    render(<PluginCenterPage />);
    await screen.findAllByRole("button", { name: /plugins\.models\.families\./ });

    expect(screen.getByRole("button", { name: "plugins.models.families.funasr.name" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "plugins.models.families.whisper.name" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "plugins.models.families.qwen3.name" })).toBeTruthy();
    // Five model cards in total: the three families with tiers are named
    // after the family, WhisperX and VibeVoice after their lone variant.
    expect(screen.getAllByText("plugins.center.kind_model")).toHaveLength(5);
    expect(screen.getByRole("button", { name: "plugins.models.whisperx.name" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "plugins.models.vibevoice.name" })).toBeTruthy();

    // Variant full names no longer surface as cards of their own.
    expect(screen.queryByRole("button", { name: "plugins.models.whisperMedium.name" })).toBeNull();
    expect(screen.queryByRole("button", { name: "plugins.models.funasrNano.name" })).toBeNull();
  });

  it("lines the cards that carry a picker up front, catalog order within each group", async () => {
    render(<PluginCenterPage />);
    await screen.findAllByRole("button", { name: /plugins\.models\.families\./ });

    // getAllBy* follows document order.
    const order = screen
      .getAllByRole("button", { name: /^plugins\.models\./ })
      .map((card) => card.getAttribute("aria-label"));
    expect(order).toEqual([
      "plugins.models.families.funasr.name",
      "plugins.models.families.qwen3.name",
      "plugins.models.families.whisper.name",
      "plugins.models.whisperx.name",
      "plugins.models.vibevoice.name",
    ]);
  });

  it("gives a multi-variant family a picker and leaves a lone variant as a plain card", async () => {
    render(<PluginCenterPage />);
    await screen.findAllByRole("combobox");

    // FunASR, Qwen3-ASR and Whisper have tiers; WhisperX and VibeVoice do not.
    expect(screen.getAllByRole("combobox")).toHaveLength(3);
    const whisperx = familyCard("plugins.models.whisperx.name");
    expect(within(whisperx).queryByRole("combobox")).toBeNull();
    expect(within(whisperx).getByText("plugins.models.whisperx.name")).toBeTruthy();
  });

  it("Whisper carries the OpenAI mark and FunASR the Qwen mark", () => {
    const marks = Object.fromEntries(
      visibleModelFamilies().map((family) => [family.id, family.brandMark]),
    );
    expect(marks.whisper).toBe(OpenAIMark);
    expect(marks.funasr).toBe(QwenMark);
    expect(marks.qwen3).toBe(QwenMark);
  });

  it("hides the Apple-only families off macOS", async () => {
    sttPlatform.mac = false;
    render(<PluginCenterPage />);

    expect(await screen.findByRole("button", { name: "plugins.models.families.whisper.name" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "plugins.models.families.funasr.name" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "plugins.models.families.qwen3.name" })).toBeNull();
    expect(screen.queryByRole("button", { name: "plugins.models.families.whisperx.name" })).toBeNull();
  });
});

describe("variant picker", () => {
  it("lands on the first variant that fits the tab", async () => {
    render(<PluginCenterPage />);
    const whisper = await screen.findByRole("button", { name: "plugins.models.families.whisper.name" });

    // Discover: nothing installed, so the card opens on the first tier.
    expect(pickerOf(whisper).textContent).toContain("plugins.models.whisperTurbo.short_name");
    expect(within(whisper).getByText("plugins.models.whisperTurbo.description")).toBeTruthy();
  });

  it("retargets the card's action at the picked variant without opening the detail", async () => {
    render(<PluginCenterPage />);
    const whisper = await screen.findByRole("button", { name: "plugins.models.families.whisper.name" });

    pickVariant(whisper, "plugins.models.whisperSmall.short_name");

    expect(pickerOf(whisper).textContent).toContain("plugins.models.whisperSmall.short_name");
    expect(within(whisper).queryByText("plugins.models.whisperTurbo.description")).toBeNull();
    expect(within(whisper).getByText("plugins.models.whisperSmall.description")).toBeTruthy();
    // Choosing a tier is a control interaction, not a card activation.
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText("settings.stt_download_model")).toBeNull();

    fireEvent.click(within(whisper).getByRole("button", { name: "plugins.center.action_download" }));
    await waitFor(() =>
      expect(localApi.downloadSttModel).toHaveBeenCalledWith("whisper", "small-q5_1"),
    );
  });

  it("shows every tier's size and installed state in the dropdown", async () => {
    mockModels({ "small-q5_1": true });
    render(<PluginCenterPage />);
    const whisper = await screen.findByRole("button", { name: "plugins.models.families.whisper.name" });

    const options = openPicker(whisper);
    const small = options.find((option) => option.textContent?.includes("plugins.models.whisperSmall.short_name"));
    if (!small) throw new Error("expected the small tier in the picker");
    expect(small.textContent).toContain("settings.stt_status_installed");
    expect(small.textContent).toContain("1 KB");
    const medium = options.find((option) => option.textContent?.includes("plugins.models.whisperMedium.short_name"));
    if (!medium) throw new Error("expected the medium tier in the picker");
    expect(medium.textContent).not.toContain("settings.stt_status_installed");
  });

  it("lands on the variant a search hit inside a family", async () => {
    render(<PluginCenterPage />);
    await screen.findAllByRole("button", { name: /plugins\.models\.families\./ });

    fireEvent.change(screen.getByPlaceholderText("plugins.center.search"), {
      target: { value: "nano" },
    });

    const funasr = familyCard("plugins.models.families.funasr.name");
    expect(screen.getAllByText("plugins.center.kind_model")).toHaveLength(1);
    expect(pickerOf(funasr).textContent).toContain("plugins.models.funasrNano.short_name");
    expect(
      within(funasr).queryByText("plugins.models.funasr.description"),
    ).toBeNull();
  });
});

describe("installed tab", () => {
  function openInstalledTab() {
    const tab = screen.getByRole("tab", { name: "plugins.center.tab_installed" });
    fireEvent.mouseDown(tab);
    fireEvent.click(tab);
  }

  it("lists a family when any variant is installed and opens on an installed one", async () => {
    mockModels({ "small-q5_1": true });
    render(<PluginCenterPage />);
    await screen.findAllByRole("button", { name: /plugins\.models\.families\./ });

    openInstalledTab();

    const installed = await screen.findAllByRole("button", { name: /plugins\.models\.families\./ });
    expect(installed).toHaveLength(1);
    const whisper = familyCard("plugins.models.families.whisper.name");
    expect(pickerOf(whisper).textContent).toContain("plugins.models.whisperSmall.short_name");
    expect(within(whisper).getByText("settings.stt_status_installed")).toBeTruthy();
    expect(within(whisper).queryByRole("button", { name: "plugins.center.action_download" })).toBeNull();
  });

  it("keeps the family on Discover while a tier is still missing", async () => {
    mockModels({ "large-v3-turbo-q5_0": true });
    render(<PluginCenterPage />);
    const whisper = await screen.findByRole("button", { name: "plugins.models.families.whisper.name" });

    // Discover skips the installed tier and offers the next one.
    expect(pickerOf(whisper).textContent).toContain("plugins.models.whisperMedium.short_name");
    expect(
      within(whisper).getByRole("button", { name: "plugins.center.action_download" }),
    ).toBeTruthy();
  });

  it("empties Discover once every variant of every family is installed", async () => {
    mockModels(Object.fromEntries(CATALOG_IDS.map(([, id]) => [id, true])));
    render(<PluginCenterPage />);

    expect(await screen.findByText("plugins.center.empty_discover")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /plugins\.models\.families\./ })).toBeNull();
  });
});

describe("in-flight download", () => {
  it("owns the family card: shows the downloading tier, locks the picker", async () => {
    render(<PluginCenterPage />);
    const whisper = await screen.findByRole("button", { name: "plugins.models.families.whisper.name" });
    const funasr = familyCard("plugins.models.families.funasr.name");

    act(() => {
      emitProgress?.({
        provider: "whisper",
        modelId: "small-q5_1",
        phase: "downloading",
        percent: 40,
        receivedBytes: 409,
        totalBytes: 1024,
      });
    });

    // The card jumps to the tier being fetched even though nobody picked it.
    expect(pickerOf(whisper).textContent).toContain("plugins.models.whisperSmall.short_name");
    expect(pickerOf(whisper).hasAttribute("disabled")).toBe(true);
    expect(within(whisper).getByText("settings.stt_status_downloading")).toBeTruthy();
    expect(within(whisper).queryByRole("button", { name: "plugins.center.action_download" })).toBeNull();
    // Other families are untouched.
    expect(pickerOf(funasr).hasAttribute("disabled")).toBe(false);
  });

  it("releases the picker and returns to the tab default once the download settles", async () => {
    render(<PluginCenterPage />);
    const whisper = await screen.findByRole("button", { name: "plugins.models.families.whisper.name" });

    const progress = (phase: SttDownloadProgress["phase"]) =>
      act(() => {
        emitProgress?.({
          provider: "whisper",
          modelId: "small-q5_1",
          phase,
          percent: 100,
          receivedBytes: 1024,
          totalBytes: 1024,
        });
      });

    progress("downloading");
    expect(pickerOf(whisper).hasAttribute("disabled")).toBe(true);

    progress("done");
    expect(pickerOf(whisper).hasAttribute("disabled")).toBe(false);
    expect(pickerOf(whisper).textContent).toContain("plugins.models.whisperTurbo.short_name");
  });
});

describe("displayedVariant", () => {
  const whisper = visibleModelFamilies().find((family) => family.id === "whisper");
  if (!whisper) throw new Error("expected the Whisper family");
  // Catalog order is turbo, medium, small.
  const [turbo, medium, small] = whisper.variants;
  if (!turbo || !medium || !small) throw new Error("expected the three Whisper tiers");
  const none = () => false;

  it("prefers an in-flight download over the user's pick", () => {
    expect(
      displayedVariant(whisper, {
        isInstalled: none,
        downloading: small,
        pickedModelId: medium.modelId,
        preferInstalled: false,
      }),
    ).toBe(small);
  });

  it("keeps the user's pick over the tab default", () => {
    expect(
      displayedVariant(whisper, {
        isInstalled: (entry) => entry === turbo,
        downloading: null,
        pickedModelId: medium.modelId,
        preferInstalled: true,
      }),
    ).toBe(medium);
  });

  it("narrows search hits to the variants that fit the tab first", () => {
    const hits = (entry: TranscriptionModelEntry) => entry !== turbo;
    const installedFirst = displayedVariant(whisper, {
      isInstalled: (entry) => entry === small,
      downloading: null,
      pickedModelId: null,
      preferInstalled: true,
      matchesQuery: hits,
    });
    expect(installedFirst).toBe(small);

    const anyHit = displayedVariant(whisper, {
      isInstalled: none,
      downloading: null,
      pickedModelId: null,
      preferInstalled: true,
      matchesQuery: hits,
    });
    expect(anyHit).toBe(medium);
  });

  it("ignores a pick or a download that belongs to another family", () => {
    const base = { isInstalled: none, preferInstalled: false };
    expect(
      displayedVariant(whisper, { ...base, downloading: null, pickedModelId: "funasr-nano-q8" }),
    ).toBe(turbo);
    expect(
      displayedVariant(whisper, {
        ...base,
        downloading: { ...small, modelId: "funasr-nano-q8" },
        pickedModelId: null,
      }),
    ).toBe(turbo);
  });

  it("falls back to the first variant when nothing fits the tab", () => {
    // Installed tab, but nothing of this family is on disk.
    expect(
      displayedVariant(whisper, { isInstalled: none, downloading: null, pickedModelId: null, preferInstalled: true }),
    ).toBe(turbo);
  });
});

describe("locale coverage", () => {
  const locales = { en, ja, ko, "zh-Hans": zh, "zh-Hant": zhHant };

  function resolve(source: Record<string, unknown>, key: string): unknown {
    return key.split(".").reduce<unknown>((node, part) => {
      if (!node || typeof node !== "object") return undefined;
      return (node as Record<string, unknown>)[part];
    }, source);
  }

  it("translates every family, variant and picker key in all five locales", () => {
    const keys = [
      "plugins.center.variant_picker",
      ...visibleModelFamilies().flatMap((family) => [
        family.nameKey,
        family.descriptionKey,
        ...family.variants.flatMap((variant) => [
          variant.nameKey,
          variant.shortNameKey,
          variant.descriptionKey,
        ]),
      ]),
    ];
    for (const [locale, messages] of Object.entries(locales)) {
      for (const key of keys) {
        expect(resolve(messages, key), `${locale} ${key}`).toEqual(expect.any(String));
      }
    }
  });
});
