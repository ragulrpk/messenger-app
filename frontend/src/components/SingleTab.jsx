import { useSyncExternalStore } from "react";
import { subscribeTab, tabState, takeOverTab } from "./tabLock";

/** Shows the app only in the tab that holds it; other tabs explain where it is open. */
export default function SingleTab({ children }) {
  const state = useSyncExternalStore(subscribeTab, tabState);
  if (state === "active") return children;
  if (state === "checking") return null;
  return (
    <main className="fatal-error" role="alert">
      <section className="fatal-error__card">
        <h1>Messenger is open in another tab</h1>
        <p>
          Messenger can be used in one tab at a time. Close this tab, or use
          Messenger here instead; the other tab will stop.
        </p>
        <button type="button" onClick={takeOverTab}>
          Use Messenger here
        </button>
      </section>
    </main>
  );
}
