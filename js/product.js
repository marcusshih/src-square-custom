(() => {
  "use strict";

  function applySRCProductLayout() {
    if (!location.pathname.startsWith("/product/")) return;

    const root = document.querySelector(".product__wrapper");

    if (!root || root.classList.contains("src-product-test")) {
      return;
    }

    const form = root.querySelector("form.product-meta");
    const description = form?.querySelector(".w-product-description");
    const header = form?.querySelector(".product__header");
    const cart = form?.querySelector(".add-to-cart__wrapper");
    const quantity = form?.querySelector(".quantity__wrapper");

    if (!form || !description || !header || !cart || !quantity) {
      return;
    }

    const moves = [];
    const added = [];
    const classes = [];

    function mark(element, className) {
      if (!element.classList.contains(className)) {
        element.classList.add(className);
        classes.push([element, className]);
      }
    }

    function move(element, destination) {
      const anchor = document.createComment("SRC original position");
      element.before(anchor);
      moves.push([element, anchor]);
      destination.append(element);
    }

    function add(element, destination) {
      destination.append(element);
      added.push(element);
      return element;
    }

    function make(tag, className) {
      const element = document.createElement(tag);
      element.className = className;
      return element;
    }

    mark(root, "src-product-test");
    mark(form.firstElementChild, "src-heading-section");

    // Prevent Square's outer wrappers from trapping mobile scrolling.
    for (
      let ancestor = root.parentElement;
      ancestor && ancestor !== document.body;
      ancestor = ancestor.parentElement
    ) {
      mark(ancestor, "src-flow-ancestor");
    }

    // Match the mobile header's side inset.
    const previousInset = root.style.getPropertyValue("--src-mobile-inset");

    function alignMobileInset() {
      if (window.innerWidth > 1023) return;

      const logo = document.querySelector(
        'header a[href="/"], [role="banner"] a[href="/"]'
      );

      const left = logo?.getBoundingClientRect().left;
      const inset = left > 0 && left < 80 ? left : 16;

      root.style.setProperty("--src-mobile-inset", `${inset}px`);
    }

    alignMobileInset();
    window.addEventListener("resize", alignMobileInset);

    // Support both accordion and plain-header descriptions.
    const descriptionSection = description.closest("section");
    mark(descriptionSection, "src-description-section");

    const accordion = descriptionSection.querySelector("button[aria-controls]");

    if (accordion?.getAttribute("aria-expanded") === "false") {
      accordion.click();
    }

    const descriptionHeading =
      accordion || descriptionSection.querySelector(":scope > header");

    if (descriptionHeading) {
      mark(descriptionHeading, "src-description-heading");
    }

    // Universal detail marker: a standalone "Item details:" paragraph.
    // "[details]" is also accepted.
    const content = description.querySelector(":scope > span") || description;

    const blocks = Array.from(content.children);

    function normalize(value) {
      return value
        .replace(/\u00a0/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }

    const marker = /^(?:\[details\]|item details\s*:?)$/i;

    const splitIndex = blocks.findIndex((element) =>
      marker.test(normalize(element.textContent))
    );

    if (splitIndex >= 0) {
      const details = make("div", "src-item-details");
      details.setAttribute("aria-label", "Item details");

      add(details, form);

      blocks.slice(splitIndex).forEach((element) => {
        move(element, details);
      });

      mark(blocks[splitIndex], "src-concealed");
    }

    // Preserve the actual Square controls and their event handlers.
    const purchase = add(make("div", "src-purchase"), form);

    move(cart, purchase);
    move(quantity, purchase);

    // A disabled button alone does not necessarily mean sold out.
    const inventory = form.querySelector(".product-inventory__wrapper");

    const soldOut =
      /out of stock|sold out/i.test(inventory?.textContent || "") ||
      Array.from(cart.querySelectorAll("button[disabled]")).some((button) =>
        /out of stock|sold out/i.test(button.textContent)
      );

    if (soldOut) {
      const badge = make("span", "src-sold-out");
      badge.textContent = "SOLD OUT";

      add(badge, header);

      if (inventory) {
        mark(inventory, "src-concealed");
      }
    }

    window.SRCProductTest = {
      undo() {
        window.removeEventListener("resize", alignMobileInset);

        if (previousInset) {
          root.style.setProperty("--src-mobile-inset", previousInset);
        } else {
          root.style.removeProperty("--src-mobile-inset");
        }

        moves.reverse().forEach(([element, anchor]) => {
          if (anchor.parentNode) {
            anchor.replaceWith(element);
          }
        });

        added.reverse().forEach((element) => element.remove());

        classes.forEach(([element, className]) => {
          element.classList.remove(className);
        });

        delete window.SRCProductTest;
      },
    };
  }

  // Wait for Square's dynamically rendered product content.
  let queued = false;

  function queueLayout() {
    if (queued || !location.pathname.startsWith("/product/")) {
      return;
    }

    if (document.querySelector(".product__wrapper.src-product-test")) {
      return;
    }

    if (!document.querySelector(".product-meta .w-product-description")) {
      return;
    }

    queued = true;

    requestAnimationFrame(() => {
      queued = false;
      applySRCProductLayout();
    });
  }

  const observer = new MutationObserver(queueLayout);

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });

  window.addEventListener("popstate", queueLayout);
  queueLayout();
})();
