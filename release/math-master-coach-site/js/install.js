// "Put the app on the home screen". A website can't add its own icon: Chrome always asks the person first.
// So the app offers it automatically: when it is opened in the browser (not from its icon), a banner pops up,
// and one tap on "Add" opens Chrome's install box. Where Chrome has no install box, the banner shows the steps.
// Nothing here is sent anywhere; "Not now" is remembered on this tablet only, for a week.

let deferred = null; // Chrome's install prompt, kept until "Add" is tapped
let offer = null;    // { app, key } once autoOffer() has been called
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); // our banner explains it better than Chrome's small bar
  deferred = e;
  if (offer) showBanner();
});
window.addEventListener("appinstalled", () => {
  deferred = null;
  document.querySelectorAll(".install-card, .install-banner").forEach((c) => { c.innerHTML = DONE; });
  setTimeout(() => document.querySelector(".install-banner")?.remove(), 6000);
});

const DONE = `<p><b>✅ Done!</b> Look for the new icon on the home screen and open the app from there.</p>`;
const WEEK = 7 * 864e5;

/** True when the app is already running from its home-screen icon. */
export const installed = () => matchMedia("(display-mode: standalone)").matches
  || matchMedia("(display-mode: fullscreen)").matches || navigator.standalone === true;

function steps() {
  const ua = navigator.userAgent;
  if (/SamsungBrowser/i.test(ua)) return `In Samsung Internet: tap <b>☰</b> (bottom right), then <b>Add page to</b>, then <b>Home screen</b>.`;
  if (/iPad|iPhone/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1))
    return `In Safari: tap <b>Share</b> (the square with an arrow), then <b>Add to Home Screen</b>, then <b>Add</b>.`;
  return `In Chrome: tap <b>⋮</b> (top right), then <b>Add to home screen</b> (or <b>Install app</b>), then <b>Install</b>.`;
}

const body = (app, canHide) => `
  <div class="install-row"><img src="icons/icon-192.png" alt="" class="install-icon">
    <div><b>\u{1F4F2} Put ${app} on the home screen</b>
    <p class="muted small">Then it opens from its own icon, full screen, and works without the internet.</p></div></div>
  <div class="row wrap"><button class="btn primary" data-install>Add to home screen</button>
    ${canHide ? `<button class="btn ghost" data-install-hide>Not now</button>` : ""}</div>
  <div class="install-steps" hidden>
    <p>${steps()}</p>
    <p class="muted small">Already have a home-screen shortcut that shows a letter or a plain page instead of the ${app} picture?
      Press and hold it, remove it, then add it again this way.</p>
  </div>`;

/** A card for the Grown-ups area, or "" when the app is already installed. */
export function installCard(app) {
  return installed() ? "" : `<div class="card install-card">${body(app, false)}</div>`;
}

/**
 * Offer the home screen automatically. key: a name for this app (both apps share one web address, so each
 * remembers "Not now" separately). Shows straight away where Chrome is ready, or as soon as Chrome says it is.
 */
export function autoOffer(app, key) {
  offer = { app, key: `${key}.installHidden` };
  if (installed()) return;
  // Safari and Samsung Internet never send Chrome's signal: offer the steps after a moment instead.
  if (!("onbeforeinstallprompt" in window)) setTimeout(showBanner, 1500);
  else if (deferred) showBanner();
}

function showBanner() {
  if (!offer || installed() || document.querySelector(".install-banner")) return;
  try { if (Date.now() - Number(localStorage.getItem(offer.key) || 0) < WEEK) return; } catch { /* private mode: show it */ }
  document.body.insertAdjacentHTML("beforeend",
    `<div class="install-banner card" role="dialog" aria-label="Put ${offer.app} on the home screen">${body(offer.app, true)}</div>`);
}

document.addEventListener("click", async (e) => {
  const add = e.target.closest("[data-install]"), hide = e.target.closest("[data-install-hide]");
  const box = (add || hide)?.closest(".install-card, .install-banner");
  if (!box) return;
  if (hide) {
    try { localStorage.setItem(offer.key, String(Date.now())); } catch { /* ignore */ }
    box.remove();
    return;
  }
  if (deferred) {
    const p = deferred; deferred = null;
    p.prompt();
    const { outcome } = await p.userChoice;
    if (outcome === "accepted") { box.innerHTML = DONE; return; }
  }
  box.querySelector(".install-steps").hidden = false; // no install box from Chrome (or it was closed): show the steps
});
