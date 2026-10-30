import { useEffect, useRef, useState } from "react";
export const USAGE_CONSENT_VERSION = "usage-v1";
export function useGuestSearch(query: string) {
  useEffect(() => {
    if (!query.trim()) return;
    const timer = setTimeout(
      () => window.dispatchEvent(new Event("radar:guest-search")),
      700,
    );
    return () => clearTimeout(timer);
  }, [query]);
}
type View = {
  page: string;
  community?: string;
  model?: string;
  propertyId?: string;
  searchText?: string;
};
const safe = (value?: string) =>
  value && !value.includes("@") && !value.includes("://")
    ? value.slice(0, 120)
    : undefined;
export function useAnonymousUsage({
  ready,
  user,
  view,
}: {
  ready: boolean;
  user: { id: string } | null;
  view: View;
}) {
  const last = useRef(""),
    lastSearch = useRef(0);
  const [consentRevision, setConsentRevision] = useState(0);
  useEffect(() => {
    const update = () => {
      try {
        if (
          localStorage.getItem("radar_usage_consent") !== USAGE_CONSENT_VERSION
        )
          last.current = "";
      } catch {
        last.current = "";
      }
      setConsentRevision((n) => n + 1);
    };
    window.addEventListener("radar:usage-consent", update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener("radar:usage-consent", update);
      window.removeEventListener("storage", update);
    };
  }, []);
  const key = JSON.stringify([
    view.page,
    safe(view.community),
    safe(view.model),
    safe(view.propertyId),
    Boolean(view.searchText),
  ]);
  useEffect(() => {
    if (!ready) return;
    try {
      const token = localStorage.getItem("mozaic_token");
      if (user || token) {
        localStorage.setItem("radar_known_browser", "1");
        last.current = "known";
        const visitorId = localStorage.getItem("radar_guest_browser");
        if (visitorId && user && token)
          void fetch("/api/anonymous-usage/identify", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ visitorId }),
            keepalive: true,
          }).catch(() => {});
        return;
      }
      if (
        localStorage.getItem("radar_usage_consent") !== USAGE_CONSENT_VERSION ||
        localStorage.getItem("radar_known_browser") ||
        navigator.doNotTrack === "1" ||
        /bot|spider|crawler|headless/i.test(navigator.userAgent)
      )
        return;
      if (
        ![
          "LANDING",
          "DASHBOARD",
          "SEARCH",
          "QUICK_POSSESSION",
          "PRICE_DROPS",
          "HOTLIST",
          "MODELS",
          "ACTIVE_HOMES",
          "SOLD_HOMES",
          "NOT_FOUND",
          "FAVORITES",
        ].includes(view.page)
      )
        return;
      const visitorId =
        localStorage.getItem("radar_guest_browser") || crypto.randomUUID();
      localStorage.setItem("radar_guest_browser", visitorId);
      const session = () => {
        const now = Date.now();
        let id = sessionStorage.getItem("radar_guest_session");
        const seen = Number(sessionStorage.getItem("radar_guest_seen") || 0);
        if (!id || now - seen > 1800000) {
          id = crypto.randomUUID();
          sessionStorage.setItem("radar_guest_session", id);
        }
        sessionStorage.setItem("radar_guest_seen", String(now));
        return id;
      };
      let referrerHost: string | undefined;
      try {
        const url = new URL(document.referrer);
        if (url.hostname !== location.hostname) referrerHost = url.hostname;
      } catch {}
      const device = matchMedia("(pointer: coarse)").matches
        ? innerWidth < 768
          ? "Mobile"
          : "Tablet"
        : "Desktop";
      const send = (kind: string, context = false) => {
        if (
          document.visibilityState === "hidden" ||
          localStorage.getItem("mozaic_token") ||
          localStorage.getItem("radar_known_browser") ||
          localStorage.getItem("radar_usage_consent") !== USAGE_CONSENT_VERSION
        )
          return;
        void fetch("/api/anonymous-usage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            visitorId,
            sessionId: session(),
            eventId: crypto.randomUUID(),
            consentVersion: USAGE_CONSENT_VERSION,
            kind,
            page: view.page,
            device,
            referrerHost,
            ...(context
              ? {
                  community: safe(view.community),
                  model: safe(view.model),
                  propertyId: safe(view.propertyId),
                }
              : {}),
          }),
          keepalive: true,
        }).catch(() => {});
      };
      const search = () => {
        if (Date.now() - lastSearch.current < 3000) return;
        send("SEARCH");
        lastSearch.current = Date.now();
      };
      window.addEventListener("radar:guest-search", search);
      if (view.searchText) search();
      if (last.current !== key && document.visibilityState !== "hidden") {
        send("PAGE_VIEW");
        if (view.propertyId) send("PROPERTY_VIEW", true);
        else if (view.model) send("MODEL_VIEW", true);
        else if (view.community) send("COMMUNITY_VIEW", true);
        last.current = key;
      }
      const timer = setInterval(() => send("HEARTBEAT"), 30000);
      const resume = () => {
        if (document.visibilityState !== "hidden") send("HEARTBEAT");
      };
      document.addEventListener("visibilitychange", resume);
      return () => {
        clearInterval(timer);
        window.removeEventListener("radar:guest-search", search);
        document.removeEventListener("visibilitychange", resume);
      };
    } catch {
      /* Optional analytics must not interrupt browsing or authentication. */
    }
  }, [ready, user?.id, key, consentRevision, view.searchText]);
}
