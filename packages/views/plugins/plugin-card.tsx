"use client";

import type { ComponentType, MouseEvent } from "react";
import { Check, Download, ShieldCheck } from "../icons";
import { Button } from "@lynse/ui/components/ui/button";
import { Progress } from "@lynse/ui/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lynse/ui/components/ui/select";
import { Spinner } from "@lynse/ui/components/ui/spinner";
import { cn } from "@lynse/ui/lib/utils";

/**
 * The plugin-center card (magpie-style): icon tile, name, one stateful action
 * on the top row; a two-line clamped description; a meta strip of category and
 * capability chips. The card itself is clickable (opens the detail sheet) and
 * hosts a single primary action, so a card never offers two competing buttons —
 * destructive and secondary actions live in the detail sheet.
 *
 * A model family (same engine, several size tiers) folds its variants into one
 * card with a variant picker: the action, badges and detail all act on the
 * selected variant.
 */

export interface PluginCardBusy {
  label: string;
  percent: number | null;
  bytesLabel: string | null;
  phaseLabel?: string | null;
}

/** One option of a family card's variant picker. */
export interface PluginCardVariantOption {
  /** Picker value; identifies the variant to the card's owner. */
  value: string;
  label: string;
  /** Static size metadata, right-aligned in the dropdown. */
  sizeLabel?: string | null;
  /** Muted marker for variants already on disk. */
  installedLabel?: string | null;
}

export interface PluginCardVariantPicker {
  ariaLabel: string;
  options: PluginCardVariantOption[];
  value: string;
  /** Locked while a download in this family is in flight, so the progress
   *  bar always belongs to the variant the card is showing. */
  disabled?: boolean;
  onChange: (value: string) => void;
}

export interface PluginCardModel {
  id: string;
  /** Real brand logo component (official vector mark); highest precedence. */
  brandMark?: ComponentType<{ className?: string }> | null;
  /** Colorful monogram tile (magpie-style brand mark); overrides `icon`. */
  monogram?: { text: string; tileClassName: string } | null;
  /** Tinted tile for non-monogram icons (brand/category color); the icon
   *  inherits the tile's text color instead of muted grey. */
  iconTintClassName?: string | null;
  icon: ComponentType<{ className?: string }> | null;
  name: string;
  description: string;
  /** Variant picker for a family card. When set, `description` is the
   *  family's copy and the action, badges, size and detail all follow the
   *  selected variant. */
  variantPicker?: PluginCardVariantPicker | null;
  /** Copy of the selected variant, shown under the picker. */
  variantDescription?: string | null;
  /** Category chip text, e.g. 转写模型 / 设备 / 集成 / 内置能力. */
  categoryLabel: string | null;
  /** Tile-tint classes for the meta-row category chip (icon + tinted text). */
  categoryChipClassName?: string | null;
  /** Green provenance badge under the name (magpie's verified mark). */
  sourceLabel?: string | null;
  /** Pre-translated capability chips (推荐 / 分离说话人 / 声纹). */
  badges?: string[];
  /** Static size/version metadata, tabular-nums (≈1.2 GiB / v1.0.0). */
  sizeLabel?: string | null;
  /** Green-check settled state ("已安装" / "已启用"); suppresses the action. */
  statusLabel?: string | null;
  busy?: PluginCardBusy | null;
  /** Single primary action ("安装" / "下载" / "启用" / "去设置"). */
  action?: {
    label: string;
    variant?: "default" | "outline";
    disabled?: boolean;
    /** Renders the download arrow before the label (install/download verbs). */
    withDownloadIcon?: boolean;
    onAction: () => void;
  } | null;
  /** Open the detail sheet. Builtin cards may navigate instead. */
  onOpen: () => void;
}

/* magpie .pm-act geometry: 26px tall pill, min 64px, 12px/600 label — so every
   card's action reads at the same size regardless of label length. */
const ACTION_CLASS = "h-[26px] min-w-16 px-3 rounded-full text-xs font-semibold gap-1";

/**
 * The card is one big click target, so activation has to skip its nested
 * controls (action button, variant picker) and anything bubbling out of their
 * portaled popups — React routes those through this subtree even though they
 * live outside the card in the DOM.
 */
function isCardActivation(event: MouseEvent<HTMLDivElement>): boolean {
  const target = event.target as HTMLElement;
  return (
    event.currentTarget.contains(target) && !target.closest("button, [role='combobox']")
  );
}

function VariantPicker({ picker }: { picker: PluginCardVariantPicker }) {
  return (
    <Select
      value={picker.value}
      onValueChange={(value) => picker.onChange(String(value))}
      disabled={picker.disabled}
    >
      <SelectTrigger
        size="sm"
        className="w-full bg-background text-xs"
        aria-label={picker.ariaLabel}
      >
        <SelectValue>
          {(value: string | null) =>
            picker.options.find((option) => option.value === value)?.label ??
            picker.options[0]?.label
          }
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="start" className="w-auto min-w-(--anchor-width)">
        {picker.options.map((option) => (
          <SelectItem key={option.value} value={option.value} className="text-xs">
            <span>{option.label}</span>
            {(option.installedLabel || option.sizeLabel) && (
              <span className="ml-auto inline-flex items-center gap-1.5 pl-3 text-2xs tabular-nums text-muted-foreground">
                {option.installedLabel && (
                  <span className="text-success">{option.installedLabel}</span>
                )}
                {option.sizeLabel}
              </span>
            )}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function PluginCard({ model }: { model: PluginCardModel }) {
  const Icon = model.icon;
  const settled = !!model.statusLabel && !model.busy;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={model.name}
      onClick={(event) => {
        if (isCardActivation(event)) model.onOpen();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        // Only the card itself activates by key; nested controls own their keys.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        model.onOpen();
      }}
      className={cn(
        "flex cursor-pointer flex-col gap-2 rounded-lg border bg-card p-3 text-start transition-[border-color,box-shadow] duration-(--duration-quick) ease-out outline-none",
        "hover:border-foreground/16 hover:shadow-[0_4px_14px_rgba(20,22,30,0.07)]",
        "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
      )}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-[10px]",
            model.brandMark
              ? "bg-muted"
              : model.monogram?.tileClassName ?? model.iconTintClassName ?? "bg-muted",
          )}
        >
          {model.brandMark ? (
            <model.brandMark className="size-5" />
          ) : model.monogram ? (
            <span className="text-[15px] leading-none font-bold tracking-tight text-white select-none">
              {model.monogram.text}
            </span>
          ) : Icon ? (
            <Icon className={cn("size-5", !model.iconTintClassName && "text-muted-foreground")} />
          ) : null}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-13 leading-snug font-semibold">{model.name}</p>
          {model.sourceLabel && (
            <span className="mt-0.5 inline-flex items-center gap-1 text-2xs font-medium text-success">
              <ShieldCheck className="size-3" />
              {model.sourceLabel}
            </span>
          )}
        </div>
        {model.busy ? (
          <Button size="xs" variant="outline" disabled tabIndex={-1} className={ACTION_CLASS} onClick={(event) => event.stopPropagation()}>
            <Spinner className="size-3" />
            {model.busy.label}
          </Button>
        ) : settled ? (
          <span
            role="status"
            className="inline-flex shrink-0 items-center gap-1 px-2 text-xs font-medium text-success"
          >
            <Check className="size-3.5" />
            {model.statusLabel}
          </span>
        ) : model.action ? (
          <Button
            size="xs"
            variant={model.action.variant ?? "outline"}
            disabled={model.action.disabled}
            className={ACTION_CLASS}
            onClick={(event) => {
              event.stopPropagation();
              model.action?.onAction();
            }}
          >
            {model.action.withDownloadIcon && <Download className="size-3" />}
            {model.action.label}
          </Button>
        ) : null}
      </div>

      <p className="line-clamp-2 min-h-[2.4em] text-xs leading-relaxed text-muted-foreground">
        {model.description}
      </p>

      {model.variantPicker && <VariantPicker picker={model.variantPicker} />}

      {model.variantPicker && model.variantDescription && (
        <p className="line-clamp-2 min-h-[2.4em] text-xs leading-relaxed text-muted-foreground">
          {model.variantDescription}
        </p>
      )}

      {model.busy && (
        <div>
          {/* Indeterminate (null percent) pulses until the first real progress
              tick from the download pipeline. */}
          <Progress
            value={model.busy.percent ?? 0}
            className={cn("h-1.5 progress-live", model.busy.percent === null && "animate-pulse")}
          />
          <p className="mt-1 text-2xs text-muted-foreground">
            {model.busy.label}
            {model.busy.percent !== null ? ` · ${Math.round(model.busy.percent)}%` : ""}
            {model.busy.bytesLabel ? ` · ${model.busy.bytesLabel}` : ""}
          </p>
          {model.busy.phaseLabel && (
            <p className="text-2xs text-muted-foreground">{model.busy.phaseLabel}</p>
          )}
        </div>
      )}

      {(model.categoryLabel && Icon) || model.badges?.length || model.sizeLabel ? (
        <div className="mt-auto flex flex-wrap items-center gap-1.5 text-2xs text-muted-foreground">
          {model.categoryLabel && Icon && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium",
                model.categoryChipClassName ?? "bg-primary/10 text-primary",
              )}
            >
              <Icon className="size-3" />
              {model.categoryLabel}
            </span>
          )}
          {model.badges?.map((badge) => (
            <span key={badge} className="rounded-full border border-border px-2 py-0.5 font-medium">
              {badge}
            </span>
          ))}
          {model.sizeLabel && <span className="tabular-nums">{model.sizeLabel}</span>}
        </div>
      ) : null}
    </div>
  );
}
