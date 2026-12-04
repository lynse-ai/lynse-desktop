"use client";

import type { ComponentType } from "react";
import { Check } from "../icons";
import { Badge } from "@lynse/ui/components/ui/badge";
import { Button } from "@lynse/ui/components/ui/button";
import { Progress } from "@lynse/ui/components/ui/progress";
import { Spinner } from "@lynse/ui/components/ui/spinner";
import { cn } from "@lynse/ui/lib/utils";

/**
 * The plugin-center card (magpie-style): icon tile, name, one stateful action
 * on the top row; a two-line clamped description; a meta strip of category and
 * capability chips. The card itself is clickable (opens the detail sheet) and
 * hosts a single primary action, so a card never offers two competing buttons —
 * destructive and secondary actions live in the detail sheet.
 */

export interface PluginCardBusy {
  label: string;
  percent: number | null;
  bytesLabel: string | null;
  phaseLabel?: string | null;
}

export interface PluginCardModel {
  id: string;
  icon: ComponentType<{ className?: string }> | null;
  name: string;
  description: string;
  /** Category chip text, e.g. 转写模型 / 设备 / 集成 / 内置能力. */
  categoryLabel: string | null;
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
    onAction: () => void;
  } | null;
  /** Open the detail sheet. Builtin cards may navigate instead. */
  onOpen: () => void;
}

export function PluginCard({ model }: { model: PluginCardModel }) {
  const Icon = model.icon;
  const settled = !!model.statusLabel && !model.busy;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={model.name}
      onClick={model.onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          model.onOpen();
        }
      }}
      className={cn(
        "flex cursor-pointer flex-col gap-2 rounded-lg border bg-card p-3 text-start transition-[border-color,box-shadow] duration-(--duration-quick) ease-out outline-none",
        "hover:border-foreground/16 hover:shadow-[0_4px_14px_rgba(20,22,30,0.07)]",
        "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
      )}
    >
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-muted">
          {Icon ? <Icon className="size-5 text-muted-foreground" /> : null}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-13 leading-snug font-semibold">{model.name}</p>
          <Badge variant="outline" className="mt-0.5 h-4 px-1.5 text-[10px] font-normal text-muted-foreground">
            {model.categoryLabel}
          </Badge>
        </div>
        {model.busy ? (
          <Button size="xs" variant="outline" disabled tabIndex={-1} onClick={(event) => event.stopPropagation()}>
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
            onClick={(event) => {
              event.stopPropagation();
              model.action?.onAction();
            }}
          >
            {model.action.label}
          </Button>
        ) : null}
      </div>

      <p className="line-clamp-2 min-h-[2.4em] text-xs leading-relaxed text-muted-foreground">
        {model.description}
      </p>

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

      {(model.badges?.length || model.sizeLabel) && (
        <div className="mt-auto flex flex-wrap items-center gap-1.5 text-2xs text-muted-foreground">
          {model.badges?.map((badge) => (
            <span key={badge} className="rounded-full bg-muted px-2 py-0.5 font-medium">
              {badge}
            </span>
          ))}
          {model.sizeLabel && <span className="tabular-nums">{model.sizeLabel}</span>}
        </div>
      )}
    </div>
  );
}
