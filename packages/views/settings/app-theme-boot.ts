/**
 * Pre-paint boot snippet for the appearance customization — colors and fonts
 * only, so a customized theme never flashes the stock look before the bundle.
 *
 * Pure string module (no "use client"): the Next.js root layout inlines it
 * via dangerouslySetInnerHTML, and apps/tauri/index.html carries a verbatim
 * copy. The full preset surface pass happens later in initAppTheme().
 */

export const APP_THEME_BOOT_SNIPPET = `
(function () {
  try {
    var raw = JSON.parse(localStorage.getItem("lynse-theme-custom") || "{}");
    var mode = localStorage.getItem("theme");
    var dark = mode === "dark" || mode === "light"
      ? mode === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    // Pre-paint <html lang> so lang-scoped CSS (the zh 13.5px baseline) never
    // flashes the Latin default; i18n's syncDocumentLang takes over later.
    var savedLocale = null;
    for (var k = 0; k < ["lynse_locale", "lynse-lang", "lynse_lang"].length; k++) {
      var v = localStorage.getItem(["lynse_locale", "lynse-lang", "lynse_lang"][k]);
      if (v) { savedLocale = v; break; }
    }
    document.documentElement.lang = savedLocale
      || (navigator.languages && navigator.languages[0])
      || navigator.language
      || "en";
    var pairs = {
      lynse: ["#5f67d8", "#f4f4f6", "#0d253d", "#5f67d8", "#171721", "#ededf3"],
      chatgpt: ["#10a37f", "#ffffff", "#0d0d0d", "#19c37d", "#212121", "#ececec"],
      absolutely: ["#f97316", "#fff7ed", "#431407", "#cc7d5e", "#2d2d2b", "#f9f9f7"],
      ayu: ["#ff9940", "#faf8f5", "#575653", "#e6b673", "#0b0e14", "#bfbdb6"],
      catppuccin: ["#8839ef", "#eff1f5", "#4c4f69", "#f5bde6", "#1e2030", "#cad3f5"],
      dracula: ["#7c3aed", "#f8f8f2", "#282a36", "#bd93f9", "#282a36", "#f8f8f2"],
      everforest: ["#8da101", "#fdf6e3", "#47523d", "#a7c080", "#2f383e", "#d3c6aa"],
      github: ["#0969da", "#ffffff", "#1f2328", "#4493f8", "#0d1117", "#e6edf3"],
      gruvbox: ["#b16286", "#fbf1c7", "#3c3836", "#d3869b", "#282828", "#ebdbb2"],
      linear: ["#5e6ad2", "#fcfcfd", "#1b1b1b", "#5e6ad2", "#08090a", "#f7f8f8"],
      lobster: ["#e8425a", "#fff5f4", "#44121a", "#ff6b81", "#231014", "#ffe8ea"],
      notion: ["#2383e2", "#ffffff", "#37352f", "#2383e2", "#191919", "#d4d4d4"],
      oscurange: ["#ff8a3d", "#141210", "#f4ede7", "#ffa060", "#0e0d0b", "#f4ede7"]
    };
    var pair = pairs[raw.preset] || pairs.lynse;
    var accent = raw.accent || pair[dark ? 3 : 0];
    var background = raw.background || pair[dark ? 4 : 1];
    var foreground = raw.foreground || pair[dark ? 5 : 2];
    var style = document.documentElement.style;
    ["--primary", "--ring", "--brand", "--info", "--waveform-active", "--sidebar-primary", "--sidebar-ring", "--chart-1"].forEach(function (name) {
      style.setProperty(name, accent);
    });
    style.setProperty("--background", background);
    ["--foreground", "--card-foreground", "--popover-foreground", "--sidebar-foreground", "--secondary-foreground", "--accent-foreground"].forEach(function (name) {
      style.setProperty(name, foreground);
    });
    var linear = function (value) {
      value /= 255;
      return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
    };
    var hex = accent.slice(1);
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    var luminance = 0.2126 * linear(parseInt(hex.slice(0, 2), 16))
      + 0.7152 * linear(parseInt(hex.slice(2, 4), 16))
      + 0.0722 * linear(parseInt(hex.slice(4, 6), 16));
    style.setProperty("--primary-foreground", luminance > 0.45 ? "#15110a" : "#ffffff");
    var fonts = {
      sans: '"Inter", var(--font-system)',
      serif: '"Noto Serif SC Variable", "Songti SC", "SimSun", serif',
      mono: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
      geist: '"Geist Variable", "Inter", var(--font-system)'
    };
    if (fonts[raw.font]) style.setProperty("--font-sans", fonts[raw.font]);
  } catch (error) {}
})();
`;
