(() => {
  "use strict";

  // Currently applies only to The End Papers.
  if (!/^\/product\/the-end-papers\/140\/?$/.test(location.pathname)) {
    return;
  }

  function applyLayout() {
    const root = document.querySelector(".product__wrapper");
    const form = root?.querySelector("form.product-meta");
    const description = form?.querySelector(".w-product-description");
    const header = form?.querySelector(".product__header");
    const cart = form?.querySelector(".add-to-cart__wrapper");
    const quantity = form?.querySelector(".quantity__wrapper");

    if (!root || !form || !description || !header || !cart || !quantity) {
      return false;
    }

    // Avoid applying the layout twice.
    if (root.classList.contains("src-product-test")) {
      return true;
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

    // The CSS uses these classes to remove Square's mobile scroll trap.
    for (
      let ancestor = root.parentElement;
      ancestor && ancestor !== document.body;
      ancestor = ancestor.parentElement
    ) {
      mark(ancestor, "src-flow-ancestor");
    }

    // Align mobile content with the header logo.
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

    // Keep the existing Square description accordion.
    const descriptionSection = description.closest("section");
    mark(descriptionSection, "src-description-section");

    const accordion = descriptionSection.querySelector("button[aria-controls]");

    const wasCollapsed = accordion?.getAttribute("aria-expanded") === "false";

    if (wasCollapsed) {
      accordion.click();
    }

    if (accordion) {
      mark(accordion, "src-description-heading");
    }

    // Separate the publication details from the main description.
    const content = description.querySelector(":scope > span") || description;

    const blocks = Array.from(content.children);

    const splitIndex = blocks.findIndex((element) =>
      /^Limited edition with stamped envelopes\./i.test(
        element.textContent.trim()
      )
    );

    if (splitIndex >= 0) {
      const details = make("div", "src-item-details");
      details.setAttribute("aria-label", "Publication details");

      add(details, form);

      blocks.slice(splitIndex).forEach((element) => {
        move(element, details);
      });

      // Square currently merges these fields into one paragraph:
      // "1st EditionEdition of 2502026"
      const edition = Array.from(details.querySelectorAll("p")).find(
        (element) =>
          /^1st EditionEdition of \d+20\d{2}$/.test(element.textContent.trim())
      );

      if (edition) {
        const match = edition.textContent
          .trim()
          .match(/^(1st Edition)(Edition of \d+?)(20\d{2})$/);

        if (match) {
          const formatted = make("p", "src-edition-lines");

          match.slice(1).forEach((line, index) => {
            if (index > 0) {
              formatted.append(document.createElement("br"));
            }

            formatted.append(document.createTextNode(line));
          });

          add(formatted, details);
          mark(edition, "src-concealed");
        }
      }
    } else {
      console.warn("SRC: Details marker not found. Description left intact.");
    }

    // Move the actual Square controls, preserving their handlers.
    const purchase = add(make("div", "src-purchase"), form);

    move(cart, purchase);
    move(quantity, purchase);

    // Preserve Square's inventory and disabled-button state.
    const inventory = form.querySelector(".product-inventory__wrapper");

    const soldOut =
      /out of stock|sold out/i.test(inventory?.textContent || "") ||
      Boolean(cart.querySelector("button[disabled]"));

    if (soldOut) {
      const badge = make("span", "src-sold-out");
      badge.textContent = "SOLD OUT";

      add(badge, header);

      if (inventory) {
        mark(inventory, "src-concealed");
      }
    }

    // Optional: remove the layout without refreshing.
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

        if (
          wasCollapsed &&
          accordion?.getAttribute("aria-expanded") === "true"
        ) {
          accordion.click();
        }

        delete window.SRCProductTest;
      },
    };

    return true;
  }

  // Square may render the product after this file loads.
  if (applyLayout()) return;

  const observer = new MutationObserver(() => {
    if (applyLayout()) {
      observer.disconnect();
      clearTimeout(timeout);
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });

  const timeout = setTimeout(() => {
    observer.disconnect();
  }, 30000);
})();
