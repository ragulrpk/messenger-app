// Lets the app run in only one browser tab at a time. The tab that holds the lock
// is "active"; any other tab (a new tab, a duplicated tab, a link opened in a new
// tab) is "elsewhere" until the person chooses to move the app to it, which takes
// the lock and sends the old tab to "elsewhere".
const LOCK = "messenger.single-tab";
let state = "checking";
const listeners = new Set();

function set(next) {
  state = next;
  for (const listener of listeners) listener();
}

// Keep the lock until the page closes or another tab takes it over.
function hold(lock) {
  if (!lock) {
    set("elsewhere");
    return undefined;
  }
  set("active");
  return new Promise(() => {});
}

export function claimTab() {
  // Without Web Locks the app cannot tell tabs apart, so it simply runs.
  if (!globalThis.navigator?.locks) return set("active");
  navigator.locks
    .request(LOCK, { ifAvailable: true }, hold)
    .catch(() => set("elsewhere"));
}

export function takeOverTab() {
  if (!globalThis.navigator?.locks) return set("active");
  navigator.locks
    .request(LOCK, { steal: true }, hold)
    .catch(() => set("elsewhere"));
}

export function subscribeTab(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const tabState = () => state;
