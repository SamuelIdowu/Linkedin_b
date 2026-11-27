(function () {
  "use strict";

  console.log("%c[LinkedIn Identity Bypass] v2.2.1 loaded", "color:#0f0;font-weight:bold");

  chrome.runtime.onInstalled.addListener(() => {
    chrome.storage.local.set({ "extension-version": "2.2.1" }, () => {
      console.log("Extension version recorded");
    });
  });

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === "getStatus") {
      sendResponse({ status: "active", version: "2.2.1" });
    }
    if (request.type === "refresh") {
      // Send message to content script to re-apply patches
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0] && tabs[0].id) {
          chrome.tabs.sendMessage(tabs[0].id, { type: "reapply" }, (response) => {
            // async
          });
        }
      });
    }
    return true;
  });
})();