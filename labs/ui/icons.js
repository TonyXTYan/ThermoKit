// The line icons of the page. Each is one path in a box of 24.
const shapes = {
  grid: "M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z",
  repeat: "M4 11V9a3 3 0 0 1 3-3h13m-4-4 4 4-4 4M20 13v2a3 3 0 0 1-3 3H4m4 4-4-4 4-4",
  play: "M6 4l13 8-13 8Z", pause: "M8 5v14M16 5v14",
  previous: "M6 5v14M19 5L9 12l10 7Z", next: "M18 5v14M5 5l10 7-10 7Z",
  adjust: "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  panel: "M3 4h18v16H3ZM10 4v16M6 8h1M6 12h1",
  close: "M5 5l14 14M19 5 5 19",
  guide: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  share: "M12 15V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2",
  download: "M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5",
};
export function icon(name) {
  if (!Object.hasOwn(shapes,name)) throw new RangeError("No icon called "+name);
  return `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${name === "pause" ? 3 : 1.8}"><path d="${shapes[name]}"/></svg>`;
}
// The page names its icons with data-icon, so that page.html holds no drawings.
export function fillIcons(root) {
  for (const place of root.querySelectorAll("[data-icon]")) place.outerHTML = icon(place.dataset.icon);
}
