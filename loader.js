const base = "https://marcusshih.github.io/src-square-custom/";

const cssFiles = [
  "css/global.css",
  "css/product.css",
  "css/checkout.css",
  "css/mobile.css",
];

const jsFiles = ["js/sold-out.js", "js/product.js", "js/navigation.js"];

cssFiles.forEach((file) => {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = base + file;
  document.head.appendChild(link);
});

jsFiles.forEach((file) => {
  const script = document.createElement("script");
  script.src = base + file;
  script.async = false;
  document.head.appendChild(script);
});
