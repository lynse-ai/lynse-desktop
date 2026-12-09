import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useTranslation } from "@lynse/core/i18n/react";
import { Fullscreen, X, ZoomIn, ZoomOut } from "./icons";
import { cn } from "@lynse/ui/lib/utils";

/** Zoom bounds relative to the fit-to-window size, plus one button step. */
const ZOOM_MIN = 0.25;
const ZOOM_MAX = 5;
const ZOOM_STEP = 1.25;

type ViewState = { scale: number; x: number; y: number };
/** Fit-to-window image rect in stage coordinates. */
type FitRect = { left: number; top: number; w: number; h: number };

/** Toolbar button style shared by the built-in zoom controls and host actions. */
export const imageLightboxButtonClass =
  "flex items-center justify-center rounded-full p-2 text-white transition-colors hover:bg-white/15 disabled:pointer-events-none disabled:opacity-40";

/**
 * Fullscreen zoomable image viewer (Windows Photos style): zoom with the
 * magnifier buttons, the mouse wheel, or Mac trackpad scroll / pinch, and
 * drag to pan once zoomed in. The fit / "还原默认大小" button returns to
 * the fit-to-window size. Esc / backdrop click closes. Hosts can add
 * feature-specific toolbar entries (download, forward, …) via `actions`.
 */
export function ImageLightbox({
  src,
  alt,
  onClose,
  actions,
}: {
  src: string;
  alt: string;
  onClose: () => void;
  actions?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const [view, setView] = useState<ViewState>({ scale: 1, x: 0, y: 0 });
  // Programmatic zooms (buttons, keyboard) ease; gestures stay 1:1.
  const [smooth, setSmooth] = useState(true);
  const [stageSize, setStageSize] = useState<{ w: number; h: number } | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const dragRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    baseX: number;
    baseY: number;
  } | null>(null);

  // Fit-to-window rect. The zoomed image is laid out at its real display
  // size (width/height below) instead of being blown up by a CSS transform
  // — a transform re-scales the fit-sized bitmap layer and the zoomed image
  // goes blurry, while a real layout size resamples at full resolution.
  const fit = useMemo<FitRect | null>(() => {
    if (!stageSize || !natural || !natural.w || !natural.h) return null;
    const pad = 48;
    const scale = Math.min(1, (stageSize.w - pad) / natural.w, (stageSize.h - pad) / natural.h);
    const w = natural.w * scale;
    const h = natural.h * scale;
    return { left: (stageSize.w - w) / 2, top: (stageSize.h - h) / 2, w, h };
  }, [stageSize, natural]);
  const fitRef = useRef(fit);
  fitRef.current = fit;

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => setStageSize({ w: stage.clientWidth, h: stage.clientHeight });
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // Keep the image covering the stage: centered whenever it is smaller
  // than the window, edges pinned to the window when it is larger.
  const clampOffset = useCallback(
    (scale: number, x: number, y: number): { x: number; y: number } => {
      const stage = stageRef.current;
      const fitNow = fitRef.current;
      if (!stage || !fitNow) return { x, y };
      const axis = (scaled: number, bound: number, base: number, value: number) => {
        if (scaled <= bound) return (bound - scaled) / 2 - base;
        return Math.min(-base, Math.max(bound - scaled - base, value));
      };
      return {
        x: axis(fitNow.w * scale, stage.clientWidth, fitNow.left, x),
        y: axis(fitNow.h * scale, stage.clientHeight, fitNow.top, y),
      };
    },
    [],
  );

  const stagePoint = (event: { clientX: number; clientY: number }) => {
    const rect = stageRef.current?.getBoundingClientRect();
    return rect ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : null;
  };

  /** Zoom to an absolute scale, keeping stage point (px, py) stationary. */
  const zoomTo = useCallback(
    (target: number, px: number | null, py: number | null) => {
      setView((prev) => {
        const stage = stageRef.current;
        const fitNow = fitRef.current;
        const scale = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, target));
        if (!stage || !fitNow) return { ...prev, scale };
        const sx = px ?? stage.clientWidth / 2;
        const sy = py ?? stage.clientHeight / 2;
        const ux = (sx - fitNow.left - prev.x) / prev.scale;
        const uy = (sy - fitNow.top - prev.y) / prev.scale;
        return {
          scale,
          ...clampOffset(scale, sx - fitNow.left - ux * scale, sy - fitNow.top - uy * scale),
        };
      });
    },
    [clampOffset],
  );

  const resetView = useCallback(() => {
    setSmooth(true);
    zoomTo(1, null, null);
  }, [zoomTo]);

  // Wheel = zoom, following the Windows Photos viewer: the mouse wheel on
  // Windows, two-finger scroll on the Mac trackpad, and pinch (delivered
  // as ctrl+wheel) on precision touchpads. React registers wheel passively,
  // so this listener is added manually to allow preventDefault.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setSmooth(false);
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      // Pinch deltas are tiny and need a coarser factor than wheel notches.
      const factor = Math.exp(-delta * (event.ctrlKey ? 0.01 : 0.0022));
      const point = stagePoint(event);
      setView((prev) => {
        const scale = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, prev.scale * factor));
        const fitNow = fitRef.current;
        if (!fitNow) return { ...prev, scale };
        const sx = point?.x ?? stage.clientWidth / 2;
        const sy = point?.y ?? stage.clientHeight / 2;
        const ux = (sx - fitNow.left - prev.x) / prev.scale;
        const uy = (sy - fitNow.top - prev.y) / prev.scale;
        return {
          scale,
          ...clampOffset(scale, sx - fitNow.left - ux * scale, sy - fitNow.top - uy * scale),
        };
      });
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [clampOffset]);

  // Mac trackpad pinch under WKWebView arrives as Safari gesture events,
  // not ctrl+wheel. `scale` is cumulative from gesturestart, so the base
  // view is captured there.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let base = 1;
    const start = (event: Event) => {
      event.preventDefault();
      base = viewRef.current.scale;
    };
    const change = (event: Event) => {
      const gesture = event as Event & { scale: number; clientX: number; clientY: number };
      event.preventDefault();
      setSmooth(false);
      const point = stagePoint(gesture);
      zoomTo(base * (gesture.scale || 1), point?.x ?? null, point?.y ?? null);
    };
    stage.addEventListener("gesturestart", start);
    stage.addEventListener("gesturechange", change);
    return () => {
      stage.removeEventListener("gesturestart", start);
      stage.removeEventListener("gesturechange", change);
    };
  }, [zoomTo]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "+" || (event.ctrlKey && event.key === "=")) {
        setSmooth(true);
        zoomTo(viewRef.current.scale * ZOOM_STEP, null, null);
      }
      if (event.key === "-" || (event.ctrlKey && event.key === "-")) {
        setSmooth(true);
        zoomTo(viewRef.current.scale / ZOOM_STEP, null, null);
      }
      if (event.key === "0") resetView();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, zoomTo, resetView]);

  // Sidebar backdrop filters contain fixed descendants; escape to the viewport.
  return createPortal(
    <AnimatePresence>
      <motion.div
        ref={stageRef}
        data-testid="image-lightbox-stage"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        className="fixed inset-0 z-[90] select-none overflow-hidden bg-black/85 backdrop-blur-sm"
        onClick={onClose}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          onLoad={(event) =>
            setNatural({
              w: event.currentTarget.naturalWidth,
              h: event.currentTarget.naturalHeight,
            })
          }
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            setSmooth(false);
            dragRef.current = {
              id: event.pointerId,
              startX: event.clientX,
              startY: event.clientY,
              baseX: view.x,
              baseY: view.y,
            };
          }}
          onPointerMove={(event) => {
            const drag = dragRef.current;
            if (!drag || drag.id !== event.pointerId) return;
            setView((prev) => ({
              ...prev,
              ...clampOffset(
                prev.scale,
                drag.baseX + event.clientX - drag.startX,
                drag.baseY + event.clientY - drag.startY,
              ),
            }));
          }}
          onPointerUp={() => {
            dragRef.current = null;
          }}
          onPointerCancel={() => {
            dragRef.current = null;
          }}
          onClick={(event) => event.stopPropagation()}
          style={{
            position: "absolute",
            left: fit ? fit.left + view.x : 0,
            top: fit ? fit.top + view.y : 0,
            width: fit ? fit.w * view.scale : undefined,
            height: fit ? fit.h * view.scale : undefined,
            visibility: fit ? "visible" : "hidden",
            transition: smooth
              ? "left 180ms ease-out, top 180ms ease-out, width 180ms ease-out, height 180ms ease-out"
              : "none",
          }}
          className={cn(
            "rounded-lg shadow-2xl outline outline-1 -outline-offset-1 outline-white/10",
            view.scale > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in",
          )}
        />

        <button
          type="button"
          title="Close"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full bg-neutral-900/90 p-2 text-white ring-1 ring-white/15 transition-colors hover:bg-neutral-800"
        >
          <X className="size-4" />
        </button>

        <div
          className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-neutral-900/90 p-1.5 text-white shadow-2xl ring-1 ring-white/15 backdrop-blur"
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            data-testid="image-zoom-out"
            title={t("chat.image_zoom_out")}
            disabled={view.scale <= ZOOM_MIN}
            onClick={() => {
              setSmooth(true);
              zoomTo(view.scale / ZOOM_STEP, null, null);
            }}
            className={imageLightboxButtonClass}
          >
            <ZoomOut className="size-4" />
          </button>
          <span
            data-testid="image-zoom-level"
            className="min-w-12 text-center text-sm tabular-nums text-white"
          >
            {Math.round(view.scale * 100)}%
          </span>
          <button
            type="button"
            data-testid="image-zoom-in"
            title={t("chat.image_zoom_in")}
            disabled={view.scale >= ZOOM_MAX}
            onClick={() => {
              setSmooth(true);
              zoomTo(view.scale * ZOOM_STEP, null, null);
            }}
            className={imageLightboxButtonClass}
          >
            <ZoomIn className="size-4" />
          </button>
          <button
            type="button"
            data-testid="image-zoom-reset"
            title={t("chat.image_zoom_fit")}
            onClick={resetView}
            className={imageLightboxButtonClass}
          >
            <Fullscreen className="size-4" />
          </button>
          {actions && (
            <>
              <span className="mx-1 h-4 w-px bg-white/20" />
              {actions}
            </>
          )}
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body,
  );
}
