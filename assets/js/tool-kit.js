// Small helpers shared by the tools in assets/js/. Bundled into each tool's
// script by js.Build, so there is no extra request.

// UTF-8 safe base64url, so a URL hash survives any text.
export function encode(str) {
  let bin = "";
  new TextEncoder().encode(str).forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function decode(str) {
  const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

// Destructive buttons need a second press within three seconds, instead of
// a confirm() dialog.
export function twice(btn, prompt, action) {
  const label = btn.dataset.label || (btn.dataset.label = btn.textContent);
  clearTimeout(btn._reset);
  if (btn.dataset.armed) {
    delete btn.dataset.armed;
    btn.textContent = label;
    action();
    return;
  }
  btn.dataset.armed = "1";
  btn.textContent = prompt;
  btn._reset = setTimeout(() => {
    delete btn.dataset.armed;
    btn.textContent = label;
  }, 3000);
}

// Swap a button's label for a moment ("Copied").
export function flash(btn, text) {
  const label = btn.dataset.label || (btn.dataset.label = btn.textContent);
  btn.textContent = text;
  clearTimeout(btn._reset);
  btn._reset = setTimeout(() => (btn.textContent = label), 2000);
}
