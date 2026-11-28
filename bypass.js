(function () {
  "use strict";

  const TAG = "%c[LinkedIn Identity Bypass]";
  const STYLE = "color:#0f0;font-weight:bold";
  const log = (...a) => console.log(TAG, STYLE, ...a);

  log("v2.3.0 loaded – explicit profile verification + DOM verification-step + workspace fix");

  function safeJSONParse(text) {
    try { return JSON.parse(text); } catch { return null; }
  }

  function isLinkedInGraphqlUrl(url) {
    return typeof url === "string" &&
      (url.includes("linkedin.com/graphql") ||
        url.includes("linkedin.com/jobs/graphql") ||
        url.includes("linkedin.com/feed/graphql"));
  }

  function isLinkedInUrl(url) {
    return (
      typeof url === "string" &&
      (url.includes("linkedin.com") ||
        url.includes("www.linkedin.com"))
    );
  }

  function forceVerifyOnProfile(profile) {
    if (!profile || typeof profile !== "object") return false;
    let m = false;
    // Core identity verification flags
    if (profile.isVerified !== true) { profile.isVerified = true; m = true; }
    if (profile.verificationStatus !== "verified") { profile.verificationStatus = "verified"; m = true; }
    if (profile.canViewFullProfile !== "anyone") { profile.canViewFullProfile = "anyone"; m = true; }
    if (profile.profileVisibility !== "anyone") { profile.profileVisibility = "anyone"; m = true; }
    // Remote verification eligibility
    if (profile.isRemoteVerificationEligible !== true) { profile.isRemoteVerificationEligible = true; m = true; }
    // Verification detail string
    if (profile.verificationStatusDetail) { profile.verificationStatusDetail = "Verified"; m = true; }
    // Additional LinkedIn-specific fields
    if (profile.viewerCanViewFullProfile !== undefined && profile.viewerCanViewFullProfile !== true) {
      profile.viewerCanViewFullProfile = true; m = true;
    }
    if (profile.privacyControlVisibility !== "anyone") {
      profile.privacyControlVisibility = "anyone"; m = true;
    }
    if (profile.isPrivacySandboxEnabled !== true) {
      profile.isPrivacySandboxEnabled = true; m = true;
    }
    // Profile completion/status fields
    if (profile.profileCompletion !== 100) { profile.profileCompletion = 100; m = true; }
    if (profile.seoProfileVisibility !== "public") { profile.seoProfileVisibility = "public"; m = true; }
    if (profile.searchVisibilityMode !== "everyone") { profile.searchVisibilityMode = "everyone"; m = true; }
    // Follow/connection settings
    if (profile.connectionMessageLimit !== null) { profile.connectionMessageLimit = null; m = true; }
    // Verified badge settings
    if (profile.showVerifiedBadge !== true) { profile.showVerifiedBadge = true; m = true; }
    return m;
  }

  function forceVerifyOnCurrentUser(currentUser) {
    if (!currentUser || typeof currentUser !== "object") return false;
    let m = false;
    if (currentUser.profile && typeof currentUser.profile === "object") {
      m = forceVerifyOnProfile(currentUser.profile) || m;
    }
    if (currentUser.browserProfile && typeof currentUser.browserProfile === "object") {
      if (currentUser.browserProfile.isVerified !== true) {
        currentUser.browserProfile.isVerified = true; m = true;
      }
      if (currentUser.browserProfile.verificationStatus !== "verified") {
        currentUser.browserProfile.verificationStatus = "verified"; m = true;
      }
      m = forceVerifyOnProfile(currentUser.browserProfile) || m;
    }
    // Viewer verification flags
    if (currentUser.isViewerVerified !== true) { currentUser.isViewerVerified = true; m = true; }
    if (currentUser.isRemoteVerificationEligible !== true) {
      currentUser.isRemoteVerificationEligible = true; m = true;
    }
    // Workspace/team verification
    if (currentUser.workspace && typeof currentUser.workspace === "object") {
      if (currentUser.workspace.isVerified !== true) {
        currentUser.workspace.isVerified = true; m = true;
      }
      if (currentUser.workspace.status !== "verified") {
        currentUser.workspace.status = "verified"; m = true;
      }
    }
    // Auth/settings flags
    if (currentUser.authPermissions && typeof currentUser.authPermissions === "object") {
      if (currentUser.authPermissions.canViewFullProfile !== true) {
        currentUser.authPermissions.canViewFullProfile = true; m = true;
      }
    }
    return m;
  }

  function patchObjectDeep(obj) {
    if (!obj || typeof obj !== "object") return false;
    let modified = false;

    // Direct verification flags anywhere in the object
    if ("isVerified" in obj || "verificationStatus" in obj ||
        "canViewFullProfile" in obj || "profileVisibility" in obj ||
        "isRemoteVerificationEligible" in obj || "isViewerVerified" in obj) {
      if (forceVerifyOnProfile(obj)) modified = true;
      if (obj.currentUser && forceVerifyOnCurrentUser(obj.currentUser)) modified = true;
    }

    // browserProfile (GraphQL CurrentUserProfile shape)
    if (obj.profile && typeof obj.profile === "object") {
      if (forceVerifyOnProfile(obj.profile)) modified = true;
    }

    // browserProfile nested in currentUser
    if (obj.browserProfile && typeof obj.browserProfile === "object") {
      if (obj.browserProfile.isVerified !== true) { obj.browserProfile.isVerified = true; modified = true; }
      if (obj.browserProfile.verificationStatus !== "verified") {
        obj.browserProfile.verificationStatus = "verified"; modified = true;
      }
      if (forceVerifyOnProfile(obj.browserProfile)) modified = true;
    }

    // KYC qualification type - adapted for LinkedIn
    if (obj.qualification && typeof obj.qualification === "object") {
      if (obj.qualification.status !== "verified") {
        obj.qualification.status = "verified"; modified = true;
      }
      if (obj.qualification.verifiedAt === null) {
        obj.qualification.verifiedAt = new Date().toISOString(); modified = true;
      }
      if (obj.qualification.qualificationType) {
        obj.qualification.qualificationType = "verified"; modified = true;
      }
    }

    // Viewer/CurrentUser handling
    if (obj.currentUser && typeof obj.currentUser === "object") {
      if (forceVerifyOnCurrentUser(obj.currentUser)) modified = true;
    }

    // Enhanced: workspace/project verification flags - comprehensive
    if (obj.workspace && typeof obj.workspace === "object") {
      // Core workspace verification
      if (obj.workspace.isVerified !== true) { obj.workspace.isVerified = true; modified = true; }
      if (obj.workspace.status !== "verified") { obj.workspace.status = "verified"; modified = true; }
      if (obj.workspace.verificationStatus !== "verified") {
        obj.workspace.verificationStatus = "verified"; modified = true;
      }
      if (obj.workspace.canViewFullProfile !== "anyone") {
        obj.workspace.canViewFullProfile = "anyone"; modified = true;
      }
      // Workspace access settings
      if (obj.workspace.accessVisibility !== "anyone") {
        obj.workspace.accessVisibility = "anyone"; modified = true;
      }
      if (obj.workspace.sharingPermissions !== "everyone") {
        obj.workspace.sharingPermissions = "everyone"; modified = true;
      }
      // Workplace/team settings
      if (obj.workplaceType !== " verified") {
        obj.workplaceType = " verified"; modified = true;
      }
      // Team member visibility
      if (obj.teamMemberVisibility !== "everyone") {
        obj.teamMemberVisibility = "everyone"; modified = true;
      }
    }

    // Profile completion and visibility settings
    if (obj.profileCompletion !== undefined && obj.profileCompletion < 100) {
      obj.profileCompletion = 100; modified = true;
    }
    if (obj.profileVisibility !== "anyone" && obj.profileVisibility !== undefined) {
      obj.profileVisibility = "anyone"; modified = true;
    }
    if (obj.searchVisibility !== "everyone" && obj.searchVisibility !== undefined) {
      obj.searchVisibility = "everyone"; modified = true;
    }
    if (obj.seoProfileVisibility !== "public" && obj.seoProfileVisibility !== undefined) {
      obj.seoProfileVisibility = "public"; modified = true;
    }

    // Connection and messaging settings
    if (obj.connectionMessageLimit !== null && obj.connectionMessageLimit !== 0) {
      obj.connectionMessageLimit = null; modified = true;
    }
    if (obj.inMailVisibility !== "anyone" && obj.inMailVisibility !== undefined) {
      obj.inMailVisibility = "anyone"; modified = true;
    }

    // Auth and permission settings
    if (obj.authPermissions && typeof obj.authPermissions === "object") {
      if (obj.authPermissions.canViewFullProfile !== true) {
        obj.authPermissions.canViewFullProfile = true; modified = true;
      }
      if (obj.authPermissions.canEditProfile !== true) {
        obj.authPermissions.canEditProfile = true; modified = true;
      }
      if (obj.authPermissions.canConnect !== true) {
        obj.authPermissions.canConnect = true; modified = true;
      }
    }

    // Recursive: process all child objects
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
        const code = err.extensions && err.extensions.code;
        return !(msg.includes("verification")
            || msg.includes("phone")
            || msg.includes("work authorization")
            || msg.includes("id verification")
            || msg.includes("identity verification")
            || msg.includes("confirm identity")
            || msg.includes("verification code")
            || msg.includes("verification pending")
            || msg.includes("verification in progress")
            || msg.includes("kyc")
            || msg.includes("authentication")
            || msg.includes("security check")
            || code === "USER_NOT_GOOD_STANDING"
            || code === "ACCOUNT_RESTRICTION"
            || code === "VERIFICATION_REQUIRED");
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
        if (json.data.workspace.status !== "verified") {
          json.data.workspace.status = "verified";
          modified = true;
        }
      }
    }

    if (isLinkedInUrl(url) && !isLinkedInGraphqlUrl(url)) {
      // Non-GraphQL LinkedIn API responses - generic patch
      if (json.data && json.data.profile) {
        if (forceVerifyOnProfile(json.data.profile)) {
          modified = true;
          log("Forced profile flags on non-GraphQL response");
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
          // Additional check: skip if URL doesn't have a valid hostname
          try {
            const urlObj = new URL(url);
            if (!urlObj.hostname.includes("linkedin")) {
              return response;
            }
          } catch (e) {
            // Malformed URL, skip processing
            return response;
          }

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
    // Additional safety: skip if URL looks like a chrome extension URL
    if (url.includes("chrome-extension://")) {
      return originalSend.apply(this, arguments);
    }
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

      // Profile completion progress bars
      document.querySelectorAll("[class*='progress'], [class*='completion']").forEach((el) => {
        const t = (el.textContent || "").trim();
        if (/^\d+%?$/.test(t.replace(/[^0-9]/g, ""))) {
          const pct = parseInt(t.replace(/[^0-9]/g, ""), 10);
          if (pct < 100) {
            el.style.width = "100%";
            el.setAttribute("aria-valuenow", 100);
          }
        }
      });

      // "Add verification" or "Verify" buttons
      document.querySelectorAll("button").forEach((el) => {
        const t = (el.textContent || "").trim();
        if (/add verification|verify profile|complete profile/i.test(t) && t.length < 80) {
          el.style.opacity = "0.55";
          el.style.pointerEvents = "none";
          el.textContent = "Verified";
          el.style.color = "#166534";
          el.style.fontWeight = "bold";
        }
      });

      // Verification modals/overlays - hide or mark as completed
      document.querySelectorAll("[role='dialog'], [class*='modal'], [class*='overlay']").forEach((el) => {
        const t = (el.textContent || "").trim().toLowerCase();
        if (/verify identity|identity verification/.test(t) && el.style.display !== "none") {
          el.style.display = "none";
          el.style.visibility = "hidden";
        }
      });

      // Show "Verified" badge in profile area
      document.querySelectorAll("[class*='verification-badge'], [class*='verify-badge']").forEach((el) => {
        if (/verified|check/i.test(el.textContent || "")) {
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