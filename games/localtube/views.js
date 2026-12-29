"use strict";
/* The 26 layouts and the picker that shows what each one looks like. Produced by Jack Orville Rose Jr */

const PAGE_VIEW_PRESETS = [
  { id: "classic", label: "Original Cable", mode: "guide", layout: "classic", density: "normal", preview: "normal" },
  { id: "guide-compact", label: "Compact Guide", mode: "guide", layout: "classic", density: "compact", preview: "mini" },
  { id: "guide-roomy", label: "Comfortable Guide", mode: "guide", layout: "classic", density: "roomy", preview: "normal" },
  { id: "guide-full", label: "Full-Screen Guide", mode: "guide", layout: "classic", density: "normal", preview: "hidden" },
  { id: "guide-wide", label: "Wide Channel Guide", mode: "guide", layout: "wide", density: "normal", preview: "mini" },
  { id: "guide-split", label: "Split-Screen Guide", mode: "guide", layout: "split", density: "normal", preview: "normal" },
  { id: "guide-left", label: "Left Preview Guide", mode: "guide", layout: "left-preview", density: "normal", preview: "normal" },
  { id: "guide-mini", label: "Mini Preview Guide", mode: "guide", layout: "classic", density: "normal", preview: "mini" },
  { id: "guide-cinema", label: "Cinema Guide", mode: "guide", layout: "cinema", density: "normal", preview: "normal" },
  { id: "guide-quiet", label: "Quiet Guide", mode: "guide", layout: "quiet", density: "compact", preview: "hidden" },
  { id: "guide-large", label: "Large-Type Guide", mode: "guide", layout: "classic", density: "large", preview: "mini" },
  { id: "list-compact", label: "Compact On Demand", mode: "demand", layout: "list", density: "compact", preview: "hidden" },
  { id: "list-roomy", label: "Comfortable On Demand", mode: "demand", layout: "list", density: "roomy", preview: "normal" },
  { id: "list-two", label: "Two-Column Library", mode: "demand", layout: "two-columns", density: "normal", preview: "mini" },
  { id: "list-three", label: "Three-Column Library", mode: "demand", layout: "three-columns", density: "normal", preview: "hidden" },
  { id: "list-cards", label: "Video Card Wall", mode: "demand", layout: "cards", density: "normal", preview: "mini" },
  { id: "list-posters", label: "Poster Library", mode: "demand", layout: "posters", density: "roomy", preview: "hidden" },
  { id: "list-shelves", label: "Channel Shelves", mode: "demand", layout: "shelves", density: "normal", preview: "mini" },
  { id: "list-columns", label: "Channel Columns", mode: "demand", layout: "channel-columns", density: "compact", preview: "hidden" },
  { id: "list-text", label: "Text-Only Library", mode: "demand", layout: "text", density: "compact", preview: "hidden" },
  { id: "list-large", label: "Large-Type Library", mode: "demand", layout: "list", density: "large", preview: "hidden" },
  { id: "favorites-compact", label: "Compact Favorites", mode: "favorites", layout: "list", density: "compact", preview: "hidden" },
  { id: "favorites-folders", label: "Favorites Folder Desk", mode: "favorites", layout: "folder-desk", density: "normal", preview: "hidden" },
  { id: "favorites-cards", label: "Favorites Card Wall", mode: "favorites", layout: "cards", density: "normal", preview: "hidden" },
  { id: "favorites-split", label: "Split-Screen Favorites", mode: "favorites", layout: "split", density: "normal", preview: "normal" },
  { id: "favorites-large", label: "Large-Type Favorites", mode: "favorites", layout: "list", density: "large", preview: "hidden" }
];

function applyPageView(id) {
  const preset = PAGE_VIEW_PRESETS.find((item) => item.id === id) || PAGE_VIEW_PRESETS[0];
  document.body.dataset.pageView = preset.id;
  document.body.dataset.layout = preset.layout;
  document.body.dataset.density = preset.density;
  document.body.dataset.preview = preset.preview;
  $("layout-name").textContent = preset.label;
  document.querySelectorAll("#layout-choices button").forEach((button) => button.setAttribute("aria-pressed", String(button.value === preset.id)));
  try { localStorage.setItem("airwave:page-view", preset.id); } catch (error) { /* Layout selection still works for this session. */ }
  setView(preset.mode);
}

/* A small drawing of a layout: the picture in yellow, the words and rows in blue. */
function layoutSketch({ mode, layout, density, preview }) {
  const shapes = [];
  const box = (x, y, w, h, kind) => shapes.push(`<rect class="${kind}" x="${x}" y="${y}" width="${w}" height="${h}"/>`);
  let x = 4, y = 4, w = 112, h = 68;
  if (preview !== "hidden") {
    if (layout === "split") { box(4, 4, 34, 20, "screen"); box(4, 27, 26, 3, "line"); box(4, 33, 18, 3, "line"); x = 42; w = 74; }
    else if (layout === "cinema") { box(28, 4, 64, 34, "screen"); y = 42; h = 30; }
    else {
      const tall = preview === "mini" ? 14 : 26, wide = Math.round(tall * 1.75), left = layout === "left-preview";
      box(left ? 4 : 116 - wide, 4, wide, tall, "screen");
      box(left ? 8 + wide : 4, 6, 34, 4, "line");
      if (tall > 20) box(left ? 8 + wide : 4, 14, 22, 3, "line");
      y = 8 + tall; h = 72 - y;
    }
  }
  const step = { compact: 6, normal: 9, roomy: 13, large: 14 }[density];
  if (mode === "guide") {
    const names = layout === "wide" ? 34 : 18;
    for (let at = y, n = 0; at + step - 2 <= y + h; at += step, n++) {
      box(x, at, names, step - 2, "name");
      const cut = [0.34, 0.6, 0.22, 0.48][n % 4], room = w - names - 2;
      box(x + names + 1, at, room * cut - 1, step - 2, "row"); box(x + names + 1 + room * cut, at, room * (1 - cut), step - 2, "row");
    }
  } else if (["cards", "posters", "shelves", "folder-desk"].includes(layout)) {
    const high = layout === "posters" ? 30 : 17, wide = layout === "posters" ? 20 : 26;
    for (let at = y; at + high <= y + h + 1; at += high + 3) for (let across = x; across + wide <= x + w + 1; across += wide + 2.6) box(across, at, wide, high, "row");
  } else {
    const columns = { "two-columns": 2, "three-columns": 3, "channel-columns": 3 }[layout] || 1, wide = (w - (columns - 1) * 4) / columns;
    const side = mode === "favorites" && columns === 1 ? 24 : 0;
    if (side) for (let at = y; at + 6 <= y + 30; at += 8) box(x, at, side - 3, 6, "name");
    for (let c = 0; c < columns; c++) for (let at = y; at + step - 2 <= y + h; at += step) box(x + side + c * (wide + 4), at, (wide - side) * (layout === "text" ? [0.5, 0.7, 0.4][Math.round(at) % 3] : 1), layout === "text" ? 2.5 : step - 2, "row");
  }
  return `<svg viewBox="0 0 120 76" aria-hidden="true">${shapes.join("")}</svg>`;
}

function initializeViews() {
  const root = $("layout-choices");
  for (const [mode, name] of [["guide", "Guide"], ["demand", "On Demand"], ["favorites", "Favorites"]]) {
    const group = document.createElement("section");
    group.innerHTML = `<h3>${name}</h3><div class="layout-group">${PAGE_VIEW_PRESETS.filter((preset) => preset.mode === mode).map((preset) => `<button type="button" value="${preset.id}" aria-pressed="false">${layoutSketch(preset)}<span>${preset.label}</span></button>`).join("")}</div>`;
    root.append(group);
  }
  root.onclick = (event) => { const button = event.target.closest("button"); if (button) { applyPageView(button.value); $("layout-dialog").close(); } };
  $("layout-open").onclick = () => { $("layout-dialog").showModal(); root.querySelector('[aria-pressed="true"]')?.focus(); };
  let id = "classic";
  try { id = localStorage.getItem("airwave:page-view") || id; } catch (error) { /* Use the original cable layout without storage. */ }
  applyPageView(id);
}
