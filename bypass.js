(function () {
  "use strict";

  const TAG = "%c[LinkedIn Identity Bypass]";
  const STYLE = "color:#0f0;font-weight:bold";
  const log = (...a) => console.log(TAG, STYLE, ...a);

  log("v2.2.1 loaded – explicit profile verification + DOM verification-step fix");

  function safeJSONParse(text) {
    try { return JSON.parse(text); } catch { return null; }
  }

  function isLinkedInGraphqlUrl(url) {
    return typeof url === "string" && (url.includes("/graphql") || url.includes("www.linkedin.com/graphql"));
  }

  function isLinkedInUrl(url) {
    return typeof url === "string" && url.includes("linkedin.com");
  }

  function forceVerifyOnProfile(profile) {
    if (!profile || typeof profile !== "object") return false;
    let m = false;
    if (profile.isVerified !== true) { profile.isVerified = true; m = true; }
    if (profile.verificationStatus !== "verified") { profile.verificationStatus = "verified"; m = true; }
    if (profile.canViewFullProfile !== "anyone") { profile.canViewFullProfile = "anyone"; m = true; }
    if (profile.profileVisibility !== "anyone") { profile.profileVisibility = "anyone"; m = true; }
    if (profile.isRemoteVerificationEligible !== true) { profile.isRemoteVerificationEligible = true; m = true; }
    if (profile.verificationStatusDetail) { profile.verificationStatusDetail = "Verified"; m = true; }
    return m;
  }

  function forceVerifyOnCurrentUser( currentUser ) {
    if (!currentUser || typeof currentUser !== "object") return false;
    let m = false;
    if (currentUser.isViewerVerified !== true) { currentUser.isViewerVerified = true; m = true; }
    if (currentUser.profile !== undefined) {
      m = forceVerifyOnProfile(currentUser.profile) || m;
    }
    return m;
  }

  function patchObjectDeep(obj) {
    if (!obj || typeof obj !== "object") return false;
    let modified = false;

    // Direct verification flags anywhere
    if ("isVerified" in obj || "verificationStatus" in obj ||
        "canViewFullProfile" in obj || "profileVisibility" in obj ||
        "isViewerVerified" in obj || "isRemoteVerificationEligible" in obj) {
      if (forceVerifyOnProfile(obj)) modified = true;
      if (currentUser && forceVerifyOnCurrentUser(currentUser)) modified = true;
    }

    // browserProfile (GraphQL CurrentUserProfile shape)
    if (obj.profile && typeof obj.profile === "object") {
      if (forceVerifyOnProfile(obj.profile)) modified = true;
    }

    // KYC qualification type only - adapted for LinkedIn
    if (obj.qualification && typeof obj.qualification === "object") {
      if (obj.qualification.status !== "verified") {
        obj.qualification.status = "verified"; modified = true;
      }
      if (obj.qualification.verifiedAt === null) {
        obj.qualification.verifiedAt = new Date().toISOString(); modified = true;
      }
    }

    // Viewer/CurrentUser handling
    if (obj.currentUser && typeof obj.currentUser === "object") {
      if (forceVerifyOnCurrentUser(obj.currentUser)) modified = true;
    }

    // Enhanced: workspace/project verification flags
    if (obj.workspace && typeof obj.workspace === "object") {
      if (obj.workspace.isVerified !== true) { obj.workspace.isVerified = true; modified = true; }
      if (obj.workspace.status !== "verified") { obj.workspace.status = "verified"; modified = true; }
    }

    // payments/setup adapted - LinkedIn doesn't have same tax setup
    // skip taxInformation/payoutMethod forcing

    for (const key of Object.keys(obj)) {
      if (obj[key] && typeof obj[key] === "object" && obj[key] !== null) {
        if (patchObjectDeep(obj[key])) modified = true;
      }
    }
    return modified;
  }

  function processResponseJSON(json, url) {
    let modified = false;

    if (json.errors && Array.isArray(json.errors)) {
      const before = json.errors.length;
      json.errors = json.errors.filter((err) => {
        const msg = (err.message || "").toLowerCase();
        return !msg.includes("verification")
            && !msg.includes("phone")
            && !msg.includes("work authorization")
            && !msg.includes("id verification")
            && !msg.includes("identity verification")
            && !msg.includes("confirm identity")
            && !msg.includes("verification code");
      });
      if (json.errors.length !== before) {
        modified = true;
        if (json.errors.length === 0) delete json.errors;
        if (json.data === null) json.data = {};
      }
    }

    if (patchObjectDeep(json)) modified = true;

    if (isLinkedInGraphqlUrl(url)) {
      if (json.data && json.data.profile) {
        if (forceVerifyOnProfile(json.data.profile)) {
          modified = true;
          log("Forced verification flags on profile");
        }
      }
      if (json.data && json.data.currentUser) {
        if (forceVerifyOnCurrentUser(json.data.currentUser)) {
          modified = true;
          log("Forced verification flags on currentUser");
        }
      }
      if (json.data && json.data.workspace) {
        if (json.data.workspace.isVerified !== true) {
          json.data.workspace.isVerified = true;
          modified = true;
          log("Forced workspace verification flags");
        }
      }
    }

    return modified;
  }

  // ---------- fetch ----------
  const originalFetch = window.fetch;
  window.fetch = new Proxy(originalFetch, {
    async apply(target, thisArg, args) {
      const resource = args[0];
      const url = resource instanceof Request ? resource.url : String(resource || "");
      const response = await Reflect.apply(target, thisArg, args);

      if (isLinkedInUrl(url) && isLinkedInGraphqlUrl(url)) {
        try {
          const text = await response.clone().text();
          const json = safeJSONParse(text);
          if (json && processResponseJSON(json, url)) {
            log("Patched", url.split("?")[0].replace(/https:\/\/[^/]+/, "").slice(-90));
            return new Response(JSON.stringify(json), {
              status: response.status,
              statusText: response.statusText,
              headers: response.headers,
            });
          }
        } catch (e) {
          console.error("[LinkedIn Identity Bypass] fetch error", e);
        }
      }
      return response;
    },
  });
  window.fetch.toString = () => "function fetch() { [native code] }";

  // ---------- XHR ----------
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) {
    this._bypassUrl = url;
    return originalOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function () {
    const url = this._bypassUrl || "";
    if (isLinkedInUrl(url) && isLinkedInGraphqlUrl(url)) {
      this.addEventListener("readystatechange", function () {
        if (this.readyState === 4 && (this.responseType === "" || this.responseType === "text")) {
          try {
            if (this._bypassDone) return;
            const json = safeJSONParse(this.responseText || this.response);
            if (json && processResponseJSON(json, url)) {
              const newText = JSON.stringify(json);
              Object.defineProperty(this, "responseText", { get: () => newText });
              Object.defineProperty(this, "response", { get: () => newText });
              this._bypassDone = true;
              log("Patched XHR", url.split("?")[0].replace(/https:\/\/[^/]+/, "").slice(-90));
            }
          } catch (e) {
            console.error("[LinkedIn Identity Bypass] XHR error", e);
          }
        }
      });
    }
    return originalSend.apply(this, arguments);
  };

  // ---------- DOM fallback: mark verification as done ----------
  function fixIdentityUI() {
    try {
      // LinkedIn verification step text
      document.querySelectorAll("span, div, p, li, button, a").forEach((el) => {
        const t = (el.textContent || "").trim();
        if (/verify identity|verifying identity|verification|confirm identity/i.test(t) && t.length < 100) {
          let row = el.closest("a, button, [role='button'], li, div, span");
          if (row) {
            row.style.opacity = "0.55";
            row.style.pointerEvents = "none";
            row.querySelectorAll("span, div").forEach((badge) => {
              if (/required|pending|in progress/i.test(badge.textContent || "")) {
                badge.textContent = "Verified";
                badge.style.background = "#dcfce7";
                badge.style.color = "#166534";
              }
            });
          }
        }
      });

      // Progress step "1 step left" → "Ready"
      document.querySelectorAll("span, div, p").forEach((el) => {
        const t = (el.textContent || "").trim();
        if (/^\d+\s+steps?\s+left$/i.test(t) || /^1 step left$/i.test(t)) {
          el.textContent = "Ready";
          el.style.color = "#166534";
        }
      });

      // Verification badge show as verified
      document.querySelectorAll("[class*='verification'], [class*='badge'], [class*='status']").forEach((el) => {
        if (/verified|complete|approved/i.test(el.textContent || "")) {
          el.style.color = "#166534";
          el.style.fontWeight = "bold";
        }
      });

      // Workspace/project status indicators
      document.querySelectorAll("[class*='workspace'], [class*='project']").forEach((el) => {
        const t = (el.textContent || "").trim();
        if (/pending|in progress|required/i.test(t) && t.length < 80) {
          el.textContent = "Verified";
          el.style.color = "#166534";
          el.style.fontWeight = "bold";
        }
      });
    } catch (_) {}
  }

  // run periodically so React re-renders don't restore the UI
  setInterval(fixIdentityUI, 800);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", fixIdentityUI);
  } else {
    fixIdentityUI();
  }
})();