(() => {
    "use strict";
    function applySRCProductLayout() {
      if (!/^\/product\//.test(location.pathname)) {
        return;
      }
      const existing = document.querySelector('.product__wrapper.src-product-test');
      if (existing) return;
      const root = document.querySelector('.product__wrapper');
      const form = root?.querySelector('form.product-meta');
      const description = form?.querySelector('.w-product-description');
      const header = form?.querySelector('.product__header');
      const cart = form?.querySelector('.add-to-cart__wrapper');
      const quantity = form?.querySelector('.quantity__wrapper');
      if (!root || !form || !description || !header || !cart || !quantity) {
        return;
      }
      const moves = [], added = [], classes = [];
      function mark(el, name) { if (!el.classList.contains(name)) { el.classList.add(name); classes.push([el, name]); } }
      function move(el, into) {
        const anchor = document.createComment('SRC original position');
        el.before(anchor); moves.push([el, anchor]); into.append(el);
      }
      function add(el, into) { into.append(el); added.push(el); return el; }
      const make = (tag, cls) => Object.assign(document.createElement(tag), {className: cls});
      mark(root, 'src-product-test');
      for (let ancestor = root.parentElement; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
        mark(ancestor, 'src-flow-ancestor');
      }
      const previousInset = root.style.getPropertyValue('--src-mobile-inset');
      function alignMobileInset() {
        if (window.innerWidth > 1023) return;
        const logo = document.querySelector('header a[href="/"], [role="banner"] a[href="/"]');
        const inset = logo?.getBoundingClientRect().left;
        root.style.setProperty('--src-mobile-inset', `${inset > 0 && inset < 80 ? inset : 16}px`);
      }
      alignMobileInset();
      window.addEventListener('resize', alignMobileInset);
    
      const descSection = description.closest('section');
      mark(descSection, 'src-description-section');
      const accordion = descSection.querySelector('button[aria-controls]');
      if (accordion?.getAttribute('aria-expanded') === 'false') accordion.click();
      const content = description.querySelector(':scope > span') || description;
      const blocks = Array.from(content.children);
      const normalize = value => value.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
      const explicitMarker = /^(?:\[details\]|item details\s*:?)$/i;
      const explicitSplit = blocks.findIndex(el => explicitMarker.test(normalize(el.textContent)));
      function isSpecification(el) {
        const text = normalize(el.textContent);
        if (!text) return true;
        if (el.matches('ol, ul')) {
          return Array.from(el.querySelectorAll('li')).every(li => normalize(li.textContent).length <= 120);
        }
        if (text.length > 140) return false;
        return /^(?:paperback|hardback|hardcover|softcover|binding|limited edition|printed in)\b/i.test(text)
          || /^[^:]{1,40}:\s*\S/.test(text)
          || /^\d+(?:\.\d+)?\s*(?:x|×)\s*\d/i.test(text)
          || /^\d+\s*(?:pages|pp\.?|prints|sheets|copies)\b/i.test(text)
          || /^(?:\d+(?:st|nd|rd|th)\s+edition|edition of)/i.test(text)
          || /^(?:19|20)\d{2}$/.test(text)
          || /^\d+(?:\.\d+)?%\s+\S/.test(text);
      }
      // Infer only a trailing run of two or more specification blocks.
      let inferredSplit = blocks.length;
      let specifications = 0;
      for (let i = blocks.length - 1; i >= 0; i--) {
        if (!isSpecification(blocks[i])) break;
        inferredSplit = i;
        if (normalize(blocks[i].textContent)) specifications++;
      }
      const split = explicitSplit >= 0 ? explicitSplit : specifications >= 2 ? inferredSplit : -1;
      const details = make('div', 'src-item-details');
      details.setAttribute('aria-label', 'Item details');
      if (split >= 0) {
        add(details, form);
        blocks.slice(split).forEach(el => move(el, details));
        if (explicitSplit >= 0) mark(blocks[split], 'src-concealed');
        // Separate fused edition/year fields using the same rule for every item.
        Array.from(details.querySelectorAll('p')).forEach(paragraph => {
          const text = normalize(paragraph.textContent);
          const fields = text.match(/^(\d+(?:st|nd|rd|th) Edition)\s*(Edition of \d+?)\s*((?:19|20)\d{2})$/i);
          if (!fields) return;
          const formatted = make('p', 'src-edition-lines');
          fields.slice(1).forEach((field, index) => {
            if (index) formatted.append(document.createElement('br'));
            formatted.append(document.createTextNode(field));
          });
          add(formatted, details);
          mark(paragraph, 'src-concealed');
        });
      }
      const purchase = add(make('div', 'src-purchase'), form);
      move(cart, purchase);
      move(quantity, purchase);
      // Put the complete description before the original buy controls.
      // CSS orders the existing sections; no controls are cloned.
      mark(form.firstElementChild, 'src-heading-section');
      const inventory = form.querySelector('.product-inventory__wrapper');
      const isSoldOut = /out of stock|sold out/i.test(inventory?.textContent || '') || Array.from(cart.querySelectorAll('button[disabled]')).some(button => /out of stock|sold out/i.test(button.textContent));
      if (isSoldOut) {
        const badge = make('span', 'src-sold-out'); badge.textContent = 'SOLD OUT'; add(badge, header);
      const stockText = inventory?.textContent || '';
      const isSoldOut = /out of stock|sold out/i.test(stockText)
        || Array.from(cart.querySelectorAll('button[disabled]')).some(button => /out of stock|sold out/i.test(button.textContent));
      const isLowStock = /low stock|only\s+\d+\s+(?:left|remaining)/i.test(stockText);
      if (isSoldOut || isLowStock) {
        const badge = make('span', 'src-stock-badge');
        badge.textContent = isSoldOut ? 'SOLD OUT' : 'LOW STOCK';
        add(badge, header);
        if (inventory) mark(inventory, 'src-concealed');
      } else if (inventory) {
        mark(inventory, 'src-stock-note');
        move(inventory, purchase);
      }
      const descriptionHeading = accordion || descSection.querySelector(':scope > header');
      if (descriptionHeading) mark(descriptionHeading, 'src-description-heading');
    
      window.SRCProductTest = {
        undo() {
          window.removeEventListener('resize', alignMobileInset);
          if (previousInset) root.style.setProperty('--src-mobile-inset', previousInset);
          else root.style.removeProperty('--src-mobile-inset');
          moves.reverse().forEach(([el, anchor]) => { if(anchor.parentNode) anchor.replaceWith(el); });
          added.reverse().forEach(el => el.remove());
          classes.forEach(([el, name]) => el.classList.remove(name));
          delete window.SRCProductTest;
          console.info('SRC layout test removed. Reload also restores the original page.');
        }
      };
      console.info('SRC layout applied. Undo: SRCProductTest.undo(). Reload before visiting another product.');
    }
    // Supports initial loading and new product roots inserted by Square navigation.
    let srcLayoutQueued = false;
    function queueSRCLayout() {
      if (srcLayoutQueued || !location.pathname.startsWith('/product/')) return;
      if (document.querySelector('.product__wrapper.src-product-test')) return;
      if (!document.querySelector('.product-meta .w-product-description')) return;
      srcLayoutQueued = true;
      requestAnimationFrame(() => {
        srcLayoutQueued = false;
        applySRCProductLayout();
      });
    }
    const srcObserver = new MutationObserver(queueSRCLayout);
    srcObserver.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('popstate', queueSRCLayout);
    queueSRCLayout();
    
    })();