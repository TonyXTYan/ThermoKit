// The page's own colours in a link: ?colours=dark. The menu behind the circle keeps them in the browser, for all pages of the kits, so without this a link loses them. The page's style is in a
// link already: the panel writes `look=academic`, and dressed() in tools/pages/parts.mjs reads it. `colours` is read here in the same way: for this page alone, and nothing that the visitor chose is written over.

/** What a link says of the colours: only a choice of the visitor's, so that somebody with a taste of their own keeps it wherever the link has none. */
export const worn = ({ colours }) => (colours === "dark" || colours === "light" ? { colours } : {});

/** For the head of the page, right after dressed(), as text: it stands on its own. */
export function wear() {
  const root = document.documentElement;
  let asked = /[?&]colours=(dark|light)(?=&|$)/.exec(location.search)?.[1];
  const put = () => {
    if (!asked) return;
    root.dataset.colours = asked;
    if (root.dataset.theme === asked) return;
    root.dataset.theme = asked;
    document.querySelector('meta[name="theme-color"]').content = asked === "light" ? "#ffffff" : "#000000";
    dispatchEvent(new CustomEvent("qmkit-theme", { detail: asked }));
  };
  put();
  // A choice in the menu counts from then on, and the address no longer says another. A link that was copied to the address bar may have put one there since.
  document.addEventListener("change", ({ target: { name } }) => {
    if (name !== "colours" && name !== "look") return;
    if (name === "colours") asked = null;
    const url = new URL(location.href);
    if (!url.searchParams.has(name)) return;
    url.searchParams.delete(name);
    history.replaceState(history.state, "", url);
  });
  // The shared script puts the visitor's own colours back on these, and it hears of them first.
  matchMedia("(prefers-color-scheme: light)").addEventListener("change", put);
  addEventListener("storage", put);
  addEventListener("pageshow", put);
}
