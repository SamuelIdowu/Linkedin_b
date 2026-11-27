(function () {
  "use strict";

  console.log("%c[LinkedIn Identity Bypass] v2.2.0 loaded", "color:#0f0;font-weight:bold");

  chrome.runtime.onInstalled.addListener(() => {
    chrome.storage.local.set({ "extension-version": "2.2.0" }, () => {
      console.log("Extension version recorded");
    });
  });

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === "getStatus") {
      sendResponse({ status: "active" });
    }
    return true;
  });
})();