(() => {
  const base = "https://marcusshih.github.io/src-square-custom/";

  // prevent duplicate loading
  if (window.__srcCustomLoaded) return;
  window.__srcCustomLoaded = true;

  // css files
  const cssFiles = [
    "custom.css",
    // "css/product.css",
    // "css/mobile.css",
  ];

  // js files
  const jsFiles = [
    "custom.js",
    // "js/sold-out.js",
    // "js/navigation.js",
  ];

  // load css immediately
  function loadCSS() {
    cssFiles.forEach((file) => {
      const link = document.createElement("link");

      link.rel = "stylesheet";
      link.href = base + file;

      link.onerror = () => {
        console.error("[SRC] CSS failed:", file);
      };

      document.head.appendChild(link);
    });
  }

  // load js in order
  async function loadJS() {
    for (const file of jsFiles) {
      await new Promise((resolve) => {
        const script = document.createElement("script");

        script.src = base + file;
        script.async = false;

        script.onload = () => {
          console.log("[SRC] Loaded:", file);
          resolve();
        };

        script.onerror = () => {
          console.error("[SRC] JS failed:", file);
          resolve();
        };

        document.head.appendChild(script);
      });
    }
  }

  // initialize
  loadCSS();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadJS, {
      once: true,
    });
  } else {
    loadJS();
  }

  console.log("[SRC] Loader initialized");
})();
