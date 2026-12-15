(() => {
  "use strict";

  // Prevent duplicate lifecycle managers.
  if (window.__srcProductLifecycle) return;
  window.__srcProductLifecycle = true;

  let active = null;
  let layoutTimer = null;
  let lastPath = location.pathname;
  let pausedPath = null;

  const normalize = (value) =>
    (value || "")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  function isProductPage() {
    return /^\/product\//.test(location.pathname);
  }

  // --------------------------------------------------
  // Read Square's current product DOM
  // --------------------------------------------------

  function readProduct() {
    const root = document.querySelector(".product__wrapper");
    const form = root?.querySelector("form.product-meta");
    const description = form?.querySelector(".w-product-description");
    const header = form?.querySelector(".product__header");
    const cart = form?.querySelector(".add-to-cart__wrapper");
    const quantity = form?.querySelector(".quantity__wrapper");
    const inventory = form?.querySelector(".product-inventory__wrapper");
    const descSection = description?.closest("section");
    const content = description?.querySelector(":scope > span") || description;

    if (!root || !form || !description || !header || !cart || !descSection) {
      return null;
    }

    return {
      root,
      form,
      description,
      header,
      cart,
      quantity,
      inventory,
      descSection,
      content,
    };
  }

  // --------------------------------------------------
  // Read current inventory status
  // --------------------------------------------------

  function readStock(product) {
    const stockText = product.inventory?.textContent || "";

    const isSoldOut =
      /out of stock|sold out/i.test(stockText) ||
      Array.from(product.cart.querySelectorAll("button[disabled]")).some(
        (button) => /out of stock|sold out/i.test(button.textContent),
      );

    const isLowStock = /low stock|only\s+\d+\s+(?:left|remaining)/i.test(
      stockText,
    );

    return {
      text: normalize(stockText),
      isSoldOut,
      isLowStock,
    };
  }

  // --------------------------------------------------
  // Detect product content changes
  // --------------------------------------------------

  function getSnapshot(product, details) {
    return {
      children: Array.from(product.content.children),
      description: normalize(product.content.textContent),
      details: normalize(details?.textContent),
      title: normalize(product.header.querySelector("h1")?.textContent),
      stock: JSON.stringify(readStock(product)),
    };
  }

  // Check whether Square has invalidated our layout.
  function isLayoutValid(product) {
    if (!active || !product) return false;

    if (active.path !== location.pathname) return false;

    const keys = [
      "root",
      "form",
      "description",
      "header",
      "cart",
      "quantity",
      "inventory",
      "descSection",
      "content",
    ];

    // Detect replaced native Square elements.
    if (keys.some((key) => active.product[key] !== product[key])) {
      return false;
    }

    // Detect removed customization classes.
    if (
      active.classes.some(
        ([el, name]) => !el.isConnected || !el.classList.contains(name),
      )
    ) {
      return false;
    }

    // Detect removed custom containers.
    if (
      active.added.some(
        ({ el, parent }) => !el.isConnected || el.parentNode !== parent,
      )
    ) {
      return false;
    }

    // Detect native elements moved or replaced by Square.
    if (
      active.moves.some(
        ({ el, anchor, parent, into }) =>
          anchor.parentNode !== parent || el.parentNode !== into,
      )
    ) {
      return false;
    }

    // Detect content changes inside reused DOM elements.
    const snapshot = getSnapshot(product, active.details);
    const previous = active.snapshot;

    return (
      snapshot.description === previous.description &&
      snapshot.details === previous.details &&
      snapshot.title === previous.title &&
      snapshot.stock === previous.stock &&
      snapshot.children.length === previous.children.length &&
      snapshot.children.every((child, i) => child === previous.children[i])
    );
  }

  // --------------------------------------------------
  // Remove previous customization
  // --------------------------------------------------

  function removeSRCProductLayout() {
    if (!active) return;

    const previous = active;
    active = null;

    previous.cleanup();

    delete window.SRCProductTest;

    console.info("[SRC] Previous layout removed.");
  }

  // --------------------------------------------------
  // Apply product customization
  // --------------------------------------------------

  function applySRCProductLayout(product) {
    if (!isProductPage() || active || !product) return;

    const {
      root,
      form,
      description,
      header,
      cart,
      quantity,
      inventory,
      descSection,
      content,
    } = product;

    const moves = [];
    const added = [];
    const classes = [];

    let details = null;

    function mark(el, name) {
      if (el && !el.classList.contains(name)) {
        el.classList.add(name);
        classes.push([el, name]);
      }
    }

    function move(el, into) {
      if (!el || !el.parentNode) return;

      const parent = el.parentNode;
      const anchor = document.createComment("SRC original position");

      el.before(anchor);

      moves.push({
        el,
        anchor,
        parent,
        into,
      });

      into.append(el);
    }

    function add(el, into) {
      into.append(el);

      added.push({
        el,
        parent: into,
      });

      return el;
    }

    const make = (tag, cls) =>
      Object.assign(document.createElement(tag), {
        className: cls,
      });

    // --------------------------------------------------
    // Mobile alignment
    // --------------------------------------------------

    const previousInset = root.style.getPropertyValue("--src-mobile-inset");

    function alignMobileInset() {
      if (window.innerWidth > 1023) return;

      const logo = document.querySelector(
        'header a[href="/"], [role="banner"] a[href="/"]',
      );

      const inset = logo?.getBoundingClientRect().left;

      root.style.setProperty(
        "--src-mobile-inset",
        `${inset > 0 && inset < 80 ? inset : 16}px`,
      );
    }

    // --------------------------------------------------
    // Cleanup function
    // --------------------------------------------------

    function cleanup() {
      window.removeEventListener("resize", alignMobileInset);

      if (previousInset) {
        root.style.setProperty("--src-mobile-inset", previousInset);
      } else {
        root.style.removeProperty("--src-mobile-inset");
      }

      // Restore moved elements only when their original
      // anchors still belong to the same product.
      [...moves].reverse().forEach(({ el, anchor, parent, into }) => {
        if (
          anchor.parentNode === parent &&
          el.parentNode === into &&
          root.contains(anchor) &&
          root.contains(el)
        ) {
          anchor.replaceWith(el);
        } else {
          anchor.remove();
        }
      });

      // Remove generated elements.
      [...added].reverse().forEach(({ el }) => {
        el.remove();
      });

      // Remove our custom classes.
      classes.forEach(([el, name]) => {
        el.classList.remove(name);
      });
    }

    try {
      // --------------------------------------------------
      // Main layout classes
      // --------------------------------------------------

      mark(root, "src-product-test");

      for (
        let ancestor = root.parentElement;
        ancestor && ancestor !== document.body;
        ancestor = ancestor.parentElement
      ) {
        mark(ancestor, "src-flow-ancestor");
      }

      alignMobileInset();

      window.addEventListener("resize", alignMobileInset);

      // --------------------------------------------------
      // Description
      // --------------------------------------------------

      mark(descSection, "src-description-section");

      const accordion = descSection.querySelector("button[aria-controls]");

      if (accordion?.getAttribute("aria-expanded") === "false") {
        accordion.click();
      }

      const blocks = Array.from(content.children);

      const explicitMarker = /^(?:\[details\]|item details\s*:?)$/i;

      const explicitSplit = blocks.findIndex((el) =>
        explicitMarker.test(normalize(el.textContent)),
      );

      // Determine whether a paragraph is a specification.
      function isSpecification(el) {
        const text = normalize(el.textContent);

        if (!text) return true;

        if (el.matches("ol, ul")) {
          return Array.from(el.querySelectorAll("li")).every(
            (li) => normalize(li.textContent).length <= 120,
          );
        }

        if (text.length > 140) return false;

        return (
          /^(?:paperback|hardback|hardcover|softcover|binding|limited edition|printed in)\b/i.test(
            text,
          ) ||
          /^[^:]{1,40}:\s*\S/.test(text) ||
          /^\d+(?:\.\d+)?\s*(?:x|×)\s*\d/i.test(text) ||
          /^\d+\s*(?:pages|pp\.?|prints|sheets|copies)\b/i.test(text) ||
          /^(?:\d+(?:st|nd|rd|th)\s+edition|edition of)/i.test(text) ||
          /^(?:19|20)\d{2}$/.test(text) ||
          /^\d+(?:\.\d+)?%\s+\S/.test(text)
        );
      }

      // Infer only a trailing run of two or more
      // specification blocks.
      let inferredSplit = blocks.length;
      let specifications = 0;

      for (let i = blocks.length - 1; i >= 0; i--) {
        if (!isSpecification(blocks[i])) break;

        inferredSplit = i;

        if (normalize(blocks[i].textContent)) {
          specifications++;
        }
      }

      const split =
        explicitSplit >= 0
          ? explicitSplit
          : specifications >= 2
            ? inferredSplit
            : -1;

      // --------------------------------------------------
      // Item details
      // --------------------------------------------------

      if (split >= 0) {
        details = make("div", "src-item-details");

        details.setAttribute("aria-label", "Item details");

        add(details, form);

        blocks.slice(split).forEach((el) => {
          move(el, details);
        });

        if (explicitSplit >= 0) {
          mark(blocks[split], "src-concealed");
        }

        // Separate fused edition/year fields.
        Array.from(details.querySelectorAll("p")).forEach((paragraph) => {
          const text = normalize(paragraph.textContent);

          const fields = text.match(
            /^(\d+(?:st|nd|rd|th) Edition)\s*(Edition of \d+?)\s*((?:19|20)\d{2})$/i,
          );

          if (!fields) return;

          const formatted = make("p", "src-edition-lines");

          fields.slice(1).forEach((field, index) => {
            if (index) {
              formatted.append(document.createElement("br"));
            }

            formatted.append(document.createTextNode(field));
          });

          add(formatted, details);

          mark(paragraph, "src-concealed");
        });
      }

      // --------------------------------------------------
      // Purchase controls
      // --------------------------------------------------

      const purchase = add(make("div", "src-purchase"), form);

      move(cart, purchase);

      if (quantity) {
        move(quantity, purchase);
      }

      mark(form.firstElementChild, "src-heading-section");

      // --------------------------------------------------
      // Stock and inventory
      // --------------------------------------------------

      const { isSoldOut, isLowStock } = readStock(product);

      if (isSoldOut || isLowStock) {
        const badge = make("span", "src-stock-badge");

        badge.textContent = isSoldOut ? "SOLD OUT" : "LOW STOCK";

        add(badge, header);

        if (inventory) {
          mark(inventory, "src-concealed");
        }
      } else if (inventory) {
        mark(inventory, "src-stock-note");

        move(inventory, purchase);
      }

      const descriptionHeading =
        accordion || descSection.querySelector(":scope > header");

      mark(descriptionHeading, "src-description-heading");

      // --------------------------------------------------
      // Store the current layout state
      // --------------------------------------------------

      active = {
        path: location.pathname,
        product,
        purchase,
        details,
        moves,
        added,
        classes,
        snapshot: getSnapshot(product, details),
        cleanup,
      };

      // Preserve the original manual undo API.
      window.SRCProductTest = {
        path: active.path,
        root,
        form,

        undo() {
          pausedPath = location.pathname;

          removeSRCProductLayout();

          console.info("[SRC] Layout manually removed.");
        },
      };

      console.info("[SRC] Layout applied:", location.pathname);
    } catch (error) {
      active = null;

      cleanup();

      delete window.SRCProductTest;

      console.error("[SRC] Layout application failed:", error);

      // Avoid repeatedly retrying our own failed mutations.
      observer.takeRecords();
    }
  }

  // --------------------------------------------------
  // SPA navigation detection
  // --------------------------------------------------

  function syncRoute() {
    const path = location.pathname;

    if (path === lastPath) return false;

    console.info("[SRC] Navigation:", lastPath, "→", path);

    lastPath = path;
    pausedPath = null;

    removeSRCProductLayout();

    return true;
  }

  // --------------------------------------------------
  // Reconcile customization with Square's current DOM
  // --------------------------------------------------

  function reconcileSRCLayout() {
    syncRoute();

    // Leaving a product page.
    if (!isProductPage()) {
      removeSRCProductLayout();
      return;
    }

    if (pausedPath === location.pathname) return;

    const product = readProduct();

    // Everything is already correct.
    if (isLayoutValid(product)) return;

    // Square has replaced or updated part of the layout.
    if (active) {
      console.info("[SRC] Product DOM changed. Repairing layout.");

      removeSRCProductLayout();
    }

    // Read the DOM again after restoring old elements.
    const currentProduct = readProduct();

    // Square may still be loading the product.
    if (!currentProduct) return;

    applySRCProductLayout(currentProduct);
  }

  function queueSRCLayout() {
    if (!isProductPage() && !active) return;

    if (layoutTimer !== null) return;

    // Batch DOM mutations without continuously
    // postponing the customization.
    layoutTimer = setTimeout(() => {
      layoutTimer = null;

      reconcileSRCLayout();
    }, 100);
  }

  function handleNavigation() {
    const changed = syncRoute();

    if (changed && layoutTimer !== null) {
      clearTimeout(layoutTimer);
      layoutTimer = null;
    }

    queueSRCLayout();
  }

  // --------------------------------------------------
  // Hook into the History API
  // --------------------------------------------------

  for (const method of ["pushState", "replaceState"]) {
    const original = history[method];

    history[method] = function (...args) {
      const result = original.apply(this, args);

      handleNavigation();

      return result;
    };
  }

  // Browser back and forward.
  window.addEventListener("popstate", handleNavigation);

  // Browser page restoration.
  window.addEventListener("pageshow", handleNavigation);

  // --------------------------------------------------
  // Observe asynchronous Square DOM updates
  // --------------------------------------------------

  const observer = new MutationObserver(queueSRCLayout);

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["class", "disabled", "aria-disabled"],
  });

  // --------------------------------------------------
  // Manual debugging API
  // --------------------------------------------------

  window.SRCProductLayout = {
    refresh() {
      pausedPath = null;

      removeSRCProductLayout();

      queueSRCLayout();
    },

    status() {
      const product = readProduct();

      console.table({
        LifecycleInstalled: true,
        CurrentProduct: location.pathname,
        CustomizedProduct: active?.path,
        LayoutValid: isLayoutValid(product),

        CSSLoaded: !!document.querySelector('link[href*="css/product.css"]'),

        WrapperCustomized: !!document.querySelector(
          ".product__wrapper.src-product-test",
        ),

        DescriptionCustomized: !!document.querySelector(
          ".src-description-section",
        ),

        CartInsidePurchase: !!document.querySelector(
          ".src-purchase .add-to-cart__wrapper",
        ),

        QuantityInsidePurchase: !!document.querySelector(
          ".src-purchase .quantity__wrapper",
        ),

        PurchaseCount: document.querySelectorAll(".src-purchase").length,
      });
    },
  };

  // Initial page load.
  console.info("[SRC] SPA lifecycle manager initialized.");

  queueSRCLayout();
})();
