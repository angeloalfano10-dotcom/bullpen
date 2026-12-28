"use client";

// Links from Google sign-in and from account emails land here with a token after the "#".
import * as React from "react";

export function AuthCallback() {
  React.useEffect(() => {
    if (!/(access|confirmation|recovery|email_change)_token=/.test(window.location.hash)) return;
    void import("@netlify/identity").then(async ({ handleAuthCallback }) => {
      try {
        const result = await handleAuthCallback();
        if (!result) return;
        if (result.type === "recovery") return window.location.replace("/login?new=1");
        let handoff = "";
        try {
          handoff = localStorage.getItem("bullpen-handoff") || "";
        } catch {}
        window.location.replace(handoff ? `/app?handoff=${encodeURIComponent(handoff)}` : "/app");
      } catch {
        window.location.replace("/login?expired=1");
      }
    });
  }, []);
  return null;
}
