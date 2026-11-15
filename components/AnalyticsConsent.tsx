import { createPortal } from "react-dom";
import React, { useEffect, useState } from "react";
import { USAGE_CONSENT_VERSION } from "./api/useAnonymousUsage";
const readChoice = () => {
  try {
    return localStorage.getItem("radar_usage_consent");
  } catch {
    return null;
  }
};
export function AnalyticsConsent() {
  const [choice, setChoice] = useState(readChoice),
    [open, setOpen] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [policy, setPolicy] = useState<{
    consentVersion: string;
    retentionDays: number;
  } | null>(null);
  const known = (() => {
    try {
      return Boolean(
        localStorage.getItem("mozaic_token") ||
        localStorage.getItem("radar_known_browser"),
      );
    } catch {
      return true;
    }
  })();
  const dnt = navigator.doNotTrack === "1";
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/anonymous-usage/policy", { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (
          data.consentVersion === USAGE_CONSENT_VERSION &&
          Number.isInteger(data.retentionDays)
        )
          setPolicy(data);
      })
      .catch(() => {});
    const update = () => setChoice(readChoice());
    window.addEventListener("storage", update);
    return () => {
      controller.abort();
      window.removeEventListener("storage", update);
    };
  }, []);
  const save = (value: string) => {
    try {
      localStorage.setItem("radar_usage_consent", value);
      setChoice(value);
      window.dispatchEvent(new Event("radar:usage-consent"));
      return true;
    } catch {
      setError(
        "Your browser blocked saving this preference. Optional analytics remains off.",
      );
      return false;
    }
  };
  const accept = () => {
    if (!policy || known || dnt || error.startsWith("Tracking is off,")) return;
    setError("");
    if (save(USAGE_CONSENT_VERSION)) setOpen(false);
  };
  const withdraw = async () => {
    if (!save("declined")) return;
    setBusy(true);
    setError("");
    try {
      const visitorId = localStorage.getItem("radar_guest_browser"),
        sessionId = sessionStorage.getItem("radar_guest_session");
      if (visitorId && sessionId) {
        const response = await fetch("/api/anonymous-usage/withdraw", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ visitorId, sessionId }),
        });
        if (!response.ok) throw Error();
      }
      localStorage.removeItem("radar_guest_browser");
      sessionStorage.removeItem("radar_guest_session");
      sessionStorage.removeItem("radar_guest_seen");
      setOpen(false);
    } catch {
      setError(
        "Tracking is off, but record deletion could not be confirmed. Retry withdrawal.",
      );
      setOpen(true);
    } finally {
      setBusy(false);
    }
  };
  const download = async () => {
    setBusy(true);
    setError("");
    try {
      const visitorId = localStorage.getItem("radar_guest_browser"),
        sessionId = sessionStorage.getItem("radar_guest_session");
      if (!visitorId || !sessionId) {
        setError("No analytics records are linked to this browser.");
        return;
      }
      const response = await fetch("/api/anonymous-usage/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitorId, sessionId }),
      });
      if (!response.ok) throw Error();
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(await response.json(), null, 2)], {
          type: "application/json",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "radar-my-analytics.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Unable to download analytics records. Retry later.");
    } finally {
      setBusy(false);
    }
  };
  const prompt = !choice && !known && !dnt && policy;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm font-semibold text-slate-300 hover:text-sky-300"
      >
        Analytics preferences
      </button>
      {createPortal(
        <div
          className={`mozaic-app-theme ${document.querySelector(".mozaic-app-theme")?.classList.contains("dark") ? "dark" : "light"}`}
        >
          {prompt && !open && (
            <aside
              aria-label="Optional analytics consent"
              className="fixed bottom-3 left-3 right-3 z-[70] mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <h2 className="text-sm font-semibold">
                Optional visitor analytics
              </h2>
              <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-300">
                Allow Radar to measure the pages and homes you explore using
                random browser IDs? No names, emails, raw IP addresses or search
                text are recorded. Usage is retained for {policy.retentionDays}{" "}
                days. You can continue without allowing analytics.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={accept}
                  className="rounded-full bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  Allow analytics
                </button>
                <button
                  type="button"
                  onClick={() => void withdraw()}
                  disabled={busy}
                  className="rounded-full bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                >
                  No thanks
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  className="px-3 py-2 text-xs font-semibold underline"
                >
                  Details
                </button>
              </div>
              {error && (
                <p role="alert" className="mt-2 text-xs text-rose-600">
                  {error}
                </p>
              )}
            </aside>
          )}
          {open && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Analytics preferences"
              className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4"
            >
              <section className="w-full max-w-lg rounded-2xl bg-white p-6 text-slate-900 shadow-xl dark:bg-slate-900 dark:text-white">
                <h2 className="text-xl font-bold">Analytics preferences</h2>
                <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  Optional analytics records page, community, model and property
                  views, search-use counts, visible-tab time, device category
                  and referring site domain. It uses random browser/session IDs.
                  It does not record names, emails, raw IP addresses or search
                  text.
                </p>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                  Retention:{" "}
                  {policy
                    ? `${policy.retentionDays} days`
                    : "policy unavailable"}
                  . This is Radar's configured retention policy, not a
                  government-mandated period. Records are restricted to
                  SuperAdmins. Withdrawing consent stops collection and deletes
                  usage records linked to this browser.
                </p>
                <p className="mt-3 text-xs font-semibold">
                  {known
                    ? "This browser is excluded because it is linked to an account."
                    : dnt
                      ? "Do Not Track is enabled. Analytics remains off."
                      : choice === USAGE_CONSENT_VERSION
                        ? "Analytics is allowed."
                        : "Analytics is off."}
                </p>
                {error && (
                  <p role="alert" className="mt-3 text-sm text-rose-600">
                    {error}
                  </p>
                )}
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={accept}
                    disabled={
                      busy ||
                      !policy ||
                      known ||
                      dnt ||
                      error.startsWith("Tracking is off,")
                    }
                    className="rounded-full bg-emerald-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
                  >
                    Allow analytics
                  </button>
                  <button
                    type="button"
                    onClick={() => void withdraw()}
                    disabled={busy}
                    className="rounded-full bg-slate-100 px-4 py-2 text-xs font-semibold dark:bg-slate-800"
                  >
                    Withdraw & delete records
                  </button>
                  <button
                    type="button"
                    onClick={() => void download()}
                    disabled={busy}
                    className="px-3 py-2 text-xs font-semibold underline"
                  >
                    Download my records
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="px-3 py-2 text-xs font-semibold"
                  >
                    Close
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
