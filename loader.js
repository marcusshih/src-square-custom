(() => {
  "use strict";

  // Prevent duplicate initialization.
  if (window.__srcCustomizationLoading) return;

  const source = document.currentScript?.src;
  if (!source) return;

  // Resolve paths relative to loader.js, not the Square page.
  const loaderURL = new URL(source);
  const baseURL = new URL("./", loaderURL);
  const version = loaderURL.searchParams.get("v") || "1";

  function assetURL(path) {
    const url = new URL(path, baseURL);
    url.searchParams.set("v", version);
    return url.href;
  }

  function loadCSS() {
    return new Promise((resolve, reject) => {
      const link = document.createElement("link");

      link.rel = "stylesheet";
      link.href = assetURL("css/product.css");
      link.onload = resolve;
      link.onerror = () => reject(new Error(`Cannot load ${link.href}`));

      document.head.append(link);
    });
  }

  function loadJS() {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");

      script.src = assetURL("js/product.js");
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Cannot load ${script.src}`));

      document.head.append(script);
    });
  }

  // Apply the layout only after its stylesheet has loaded.
  window.__srcCustomizationLoading = loadCSS()
    .then(loadJS)
    .catch((error) => {
      console.error("SRC customization failed:", error);
      delete window.__srcCustomizationLoading;
    });
})();
