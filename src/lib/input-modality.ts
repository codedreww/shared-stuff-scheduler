// Tracks whether the person is moving around with the keyboard or a pointer.

/**
 * Sets `data-input="keyboard"` on <html> after a Tab press and
 * `data-input="pointer"` once the mouse or a finger is used again. The
 * `keyboard:` variant in index.css reads it, so controls that are hidden
 * until hover can also show for keyboard focus, without staying on screen
 * when a dialog hands focus back after a mouse click.
 */
export function trackInputModality(): void {
  const root = document.documentElement;
  const set = (value: "keyboard" | "pointer") => {
    if (root.dataset.input !== value) root.dataset.input = value;
  };
  set("pointer");
  window.addEventListener("keydown", (event) => event.key === "Tab" && set("keyboard"), true);
  window.addEventListener("pointerdown", () => set("pointer"), true);
  window.addEventListener("pointermove", () => set("pointer"), true);
}
