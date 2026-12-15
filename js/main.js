/**
 * BLUEWELL VENTURES - MAIN APPLICATION JAVASCRIPT
 * Includes complete fixes for all 6 bottlenecks of the Direct UPI + Local/WhatsApp OTP + GoDaddy stack:
 * 1. NPCI ₹2,000 Gallery QR Bypass: One-tap UPI App Deep Links (`upi://pay`), Copy UPI ID button, & >₹2,000 warning
 * 2. Price & Message Tampering Prevention: Canonical catalog price enforcement + `BWV-SIG-...` Checksum + Admin Verifier
 * 3. Two-Way WhatsApp OTP Verification: Challenge link to `+91 81303 50101` + sender-match requirement
 * 4. Abandoned WhatsApp Draft Recovery: Cart backup & 1-click "Restore My Bag" button + Admin Order Log
 * 5. Client-Side Image Compression: HTML5 Canvas resizer (<=800px, JPEG 0.82) for instant 4G loads
 * 6. Dynamic Catalog CRUD & COD Toggle with `products.js` file export
 */

function refreshStoreState() {
  if (typeof getCatalogProducts === 'function') {
    PRODUCTS = getCatalogProducts();
  }
  if (typeof getStoreConfig === 'function') {
    STORE_CONFIG = getStoreConfig();
  }
  if (STORE_CONFIG && typeof STORE_CONFIG === 'object') {
    const email = String(STORE_CONFIG.supportEmail || '').trim().toLowerCase();
    let migrated = false;
    if (!email || email === 'ginsane956@gmail.com') {
      STORE_CONFIG.supportEmail = 'support@bluewellventures.in';
      migrated = true;
    }
    if (String(STORE_CONFIG.customDomain || '').trim().toLowerCase() === 'bluewellventure.in') {
      STORE_CONFIG.customDomain = 'bluewellventures.in';
      migrated = true;
    }
    if (String(STORE_CONFIG.whatsappNumber || '').replace(/\D/g, '') === '918130350101') {
      STORE_CONFIG.whatsappNumber = '';
      STORE_CONFIG.whatsappDisplay = '';
      STORE_CONFIG.whatsappOtpEnabled = false;
      STORE_CONFIG.whatsappPaymentEnabled = false;
      migrated = true;
    }
    if (migrated && typeof CONFIG_STORAGE_KEY !== 'undefined') {
      try {
        const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
        if (raw) {
          localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(STORE_CONFIG));
        }
      } catch (e) {
        // Ignore storage errors
      }
    }
  }
}

// ==========================================
// 1. CART MANAGEMENT WITH CANONICAL PRICE ENFORCEMENT
// ==========================================
const CART_STORAGE_KEY = 'bluewell_cart';

function getCart() {
  try {
    refreshStoreState();
    const data = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = data ? JSON.parse(data) : [];
    if (!Array.isArray(parsed)) return [];

    // Bottleneck Fix #2: Always recalculate unit prices from the canonical PRODUCTS catalog
    // so tampered localStorage prices are overwritten automatically.
    return parsed.map(item => {
      const product = PRODUCTS.find(p => p.id === Number(item.id));
      if (product && Array.isArray(product.variants)) {
        const variant = product.variants.find(v => v.weight === item.weight) || product.variants[0];
        if (variant) {
          item.price = Number(variant.price);
          item.name = product.name;
          item.image = product.image;
        }
      }
      return item;
    });
  } catch (e) {
    console.error("Cart read error", e);
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  updateCartBadge();
}

function addToCart(productId, selectedVariantWeight, quantity = 1, selectedGrindId = null) {
  refreshStoreState();
  const product = PRODUCTS.find(p => p.id === Number(productId));
  if (!product) return;

  const variant = product.variants.find(v => v.weight === selectedVariantWeight) || product.variants[0];
  const grindList = product.grindOptions || [{ id: 'standard', label: 'Standard Pack', default: true }];
  const grind = grindList.find(g => g.id === selectedGrindId) || grindList.find(g => g.default) || grindList[0];

  const cart = getCart();

  const existingIndex = cart.findIndex(
    item => item.id === product.id && item.weight === variant.weight && (item.grindId || 'standard') === grind.id
  );

  if (existingIndex > -1) {
    cart[existingIndex].quantity += quantity;
  } else {
    cart.push({
      id: product.id,
      sku: product.sku || `BWV-${product.id}`,
      name: product.name,
      category: product.categoryLabel,
      image: product.image,
      weight: variant.weight,
      variantLabel: variant.label,
      grindId: grind.id,
      grindLabel: grind.label,
      price: Number(variant.price),
      quantity: quantity
    });
  }

  saveCart(cart);
  if (typeof renderBagDrawer === 'function') renderBagDrawer();
  showToast(`Added ${quantity}x ${product.name} (${variant.weight}, ${grind.label}) to bag!`);
}

function updateCartItemQty(index, change) {
  const cart = getCart();
  if (!cart[index]) return;

  cart[index].quantity += change;
  if (cart[index].quantity <= 0) {
    cart.splice(index, 1);
  }
  saveCart(cart);
  renderCartPage();
  if (typeof renderBagDrawer === 'function') renderBagDrawer();
}

function removeCartItem(index) {
  const cart = getCart();
  if (!cart[index]) return;
  cart.splice(index, 1);
  saveCart(cart);
  renderCartPage();
  if (typeof renderBagDrawer === 'function') renderBagDrawer();
  showToast("Item removed from your bag");
}

function getCartCount() {
  const cart = getCart();
  return cart.reduce((total, item) => total + (Number(item.quantity) || 0), 0);
}

function getCartSubtotal() {
  const cart = getCart();
  return cart.reduce((total, item) => total + ((Number(item.price) || 0) * (Number(item.quantity) || 0)), 0);
}

function updateCartBadge() {
  const count = getCartCount();
  document.querySelectorAll('.cart-badge').forEach(badge => {
    badge.textContent = count;
  });
}

function setupStoreContactLinks() {
  refreshStoreState();
  const whatsappNumber = (STORE_CONFIG.whatsappNumber || '').replace(/\D/g, '');
  const hasWhatsApp = Boolean(STORE_CONFIG.whatsappPaymentEnabled) && /^\d{10,15}$/.test(whatsappNumber);

  document.querySelectorAll('[data-store-whatsapp]').forEach(link => {
    if (!hasWhatsApp) {
      link.hidden = true;
      link.setAttribute('aria-hidden', 'true');
      return;
    }
    const message = link.dataset.message || `Hello ${STORE_CONFIG.name}, I have a question.`;
    link.href = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
    link.hidden = false;
  });

  const supportEmail = (STORE_CONFIG.supportEmail || 'support@bluewellventures.in').trim();
  document.querySelectorAll('[data-store-email]').forEach(link => {
    if (!supportEmail) {
      link.hidden = true;
      return;
    }
    link.href = `mailto:${supportEmail}`;
    link.textContent = supportEmail;
    link.hidden = false;
  });

  const emailStatus = document.getElementById('email-contact-status');
  if (emailStatus && supportEmail) {
    emailStatus.textContent = `Business Email: ${supportEmail}`;
    emailStatus.hidden = false;
  }
}

// ==========================================
// 2. TOAST & IMAGE COMPRESSION UTILITIES
// ==========================================
function showToast(message) {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => {
    toast.classList.remove('show');
  }, 3800);
}

/**
 * Bottleneck Fix #5: Automatically compresses uploaded Mac images via HTML5 Canvas
 * (max 800px dimension, 0.82 quality JPEG) so localStorage and products.js stay fast.
 */
function compressImageFile(file, maxDimension = 800, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(reader.result);
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFCF7';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// ==========================================
// 3. MOBILE MENU & ACTIVE NAV STATE
// ==========================================
function setupMobileMenu() {
  const toggleBtn = document.querySelector('.mobile-menu-toggle');
  const closeBtn = document.querySelector('.close-menu-btn');
  const drawer = document.querySelector('.mobile-nav');
  const overlay = document.querySelector('.mobile-overlay');

  if (!toggleBtn || !drawer) return;

  const openMenu = () => {
    drawer.classList.add('open');
    if (overlay) overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
    toggleBtn.setAttribute('aria-expanded', 'true');
  };

  const closeMenu = () => {
    drawer.classList.remove('open');
    if (overlay) overlay.classList.remove('open');
    document.body.style.overflow = '';
    toggleBtn.setAttribute('aria-expanded', 'false');
  };

  toggleBtn.addEventListener('click', openMenu);
  if (closeBtn) closeBtn.addEventListener('click', closeMenu);
  if (overlay) overlay.addEventListener('click', closeMenu);
  drawer.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && drawer.classList.contains('open')) closeMenu();
  });
}

function syncActiveNavLinks() {
  const path = window.location.pathname.split('/').pop() || 'index.html';
  const urlParams = new URLSearchParams(window.location.search);
  const cat = urlParams.get('cat');

  if (path === 'shop.html') {
    document.querySelectorAll('.nav-links a, .mobile-nav-links a').forEach(link => {
      const href = link.getAttribute('href') || '';
      link.classList.remove('active');
      if (cat === 'coffee' && href === 'shop.html?cat=coffee') {
        link.classList.add('active');
      } else if (cat === 'tea' && href === 'shop.html?cat=tea') {
        link.classList.add('active');
      } else if (!cat && href === 'shop.html') {
        link.classList.add('active');
      }
    });
  }
}

// ==========================================
// 4. SHOP & HOME PRODUCT RENDERING
// ==========================================
function createProductCardHTML(product) {
  const defaultVariant = product.variants.find(v => v.default) || product.variants[0];
  const tagsHTML = (product.tastingNotes || [])
    .map(t => `<span class="tag-pill">${t}</span>`)
    .join('');

  return `
    <article class="product-card" data-category="${product.category}">
      ${product.imageIsPlaceholder ? '<span class="product-card-badge">Sample photo</span>' : '<span class="product-card-badge">Bluewell™ Reserve</span>'}
      ${product.roastOrGrade ? `<span class="product-card-roast">${product.roastOrGrade.split('•')[0].trim()}</span>` : ''}
      <a href="product.html?id=${product.id}" class="product-card-image">
        <img src="${product.image}" alt="${product.name}" loading="lazy" width="400" height="240">
      </a>
      <div class="product-card-body">
        <span class="product-card-cat">${product.categoryLabel}</span>
        <h3 class="product-card-title">
          <a href="product.html?id=${product.id}">${product.name}</a>
        </h3>
        <p class="product-card-subtitle">${product.tagline || ''}</p>
        <div class="product-card-tags">
          ${tagsHTML}
        </div>
        <div class="product-card-footer">
          <div class="product-card-price-row">
            <div class="price-box">
              <span class="price-label">From (${defaultVariant.weight})</span>
              <span class="product-price">₹${Number(defaultVariant.price).toLocaleString('en-IN')}</span>
            </div>
            ${product.origin ? `<span class="price-label" style="text-align:right; max-width:52%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${product.origin.split(',')[0]}</span>` : ''}
          </div>
          <div class="product-card-actions">
            <button type="button" class="btn btn-primary" data-quick-add="${product.id}">
              + Quick Add
            </button>
            <a href="product.html?id=${product.id}" class="btn btn-outline">
              Select Pack
            </a>
          </div>
        </div>
      </div>
    </article>
  `;
}

const EXPLORER_PALETTES = [
  { bg: '#EFE6D5', accent: '#3A261B' },
  { bg: '#F6EBCD', accent: '#9F6518' },
  { bg: '#E6EFE8', accent: '#1E3F2F' },
  { bg: '#F9EBD8', accent: '#8C4A27' }
];

function renderBlendExplorer() {
  refreshStoreState();
  const root = document.getElementById('blend-explorer-root');
  if (!root || !PRODUCTS.length) return;

  let activeIndex = 0;

  const draw = () => {
    const product = PRODUCTS[activeIndex] || PRODUCTS[0];
    const palette = EXPLORER_PALETTES[activeIndex % EXPLORER_PALETTES.length];
    const defaultVariant = (product.variants && (product.variants.find(v => v.default) || product.variants[0])) || { weight: '250g', price: 449 };
    const brewGuide = product.brewGuide || {
      equipment: 'South Indian Filter / Pour-Over',
      ratio: '15g to 220ml water',
      temp: '92°C',
      time: '3–4 mins'
    };

    const tabsHTML = PRODUCTS.map((p, idx) => `
      <button type="button" class="explorer-tab-btn ${idx === activeIndex ? 'active' : ''}" data-explorer-idx="${idx}">
        <span class="explorer-tab-title">${p.name}</span>
        <span class="explorer-tab-sub">${p.tagline || p.categoryLabel}</span>
      </button>
    `).join('');

    const notesHTML = (product.tastingNotes || []).map(n => `<span class="tag-pill">${n}</span>`).join('');

    root.innerHTML = `
      <div class="blend-explorer-card" style="--explorer-bg: ${palette.bg}; --explorer-accent: ${palette.accent};">
        <div class="blend-explorer-grid">
          <div class="explorer-tabs" role="tablist" aria-label="Choose a signature blend">
            ${tabsHTML}
          </div>

          <div class="explorer-stage">
            <div class="explorer-halo" data-blend-id="${product.id}">
              <img src="${product.image}" alt="${product.name}">
            </div>
          </div>

          <div class="explorer-specs-panel">
            <span class="product-card-cat" style="margin-bottom:0.2rem; display:block;">${product.categoryLabel}</span>
            <h3 style="margin-bottom:0.8rem; font-size:1.35rem;">${product.name}</h3>
            <ul class="explorer-spec-list">
              <li class="explorer-spec-row"><strong>Origin</strong><span>${product.origin || 'Indian Estate Reserve'}</span></li>
              <li class="explorer-spec-row"><strong>Roast / Grade</strong><span>${product.roastOrGrade || 'Small-Batch'}</span></li>
              <li class="explorer-spec-row"><strong>Gear</strong><span>${brewGuide.equipment}</span></li>
              <li class="explorer-spec-row"><strong>Brew Ratio</strong><span>${brewGuide.ratio}</span></li>
              <li class="explorer-spec-row"><strong>Temp &amp; Time</strong><span>${brewGuide.temp} • ${brewGuide.time}</span></li>
            </ul>
            <div class="product-card-tags" style="margin-bottom:0.75rem;">
              ${notesHTML}
            </div>
            <div class="explorer-cta-row">
              <button type="button" class="btn btn-primary" data-quick-add="${product.id}">
                Quick Add • ₹${Number(defaultVariant.price).toLocaleString('en-IN')}
              </button>
              <a href="product.html?id=${product.id}" class="btn btn-outline">
                Customize Grind →
              </a>
            </div>
          </div>
        </div>
      </div>
    `;

    root.querySelectorAll('[data-explorer-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeIndex = Number(btn.getAttribute('data-explorer-idx')) || 0;
        draw();
      });
    });
  };

  draw();
}

function setupQuickAddButtons() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-quick-add]');
    if (!btn) return;
    const id = Number(btn.getAttribute('data-quick-add'));
    refreshStoreState();
    const product = PRODUCTS.find(p => p.id === id);
    if (!product) return;
    const defaultVariant = (product.variants && (product.variants.find(v => v.default) || product.variants[0]));
    const grindList = product.grindOptions || [];
    const defaultGrind = grindList.find(g => g.default) || grindList[0] || { id: 'standard' };
    addToCart(product.id, defaultVariant ? defaultVariant.weight : '250g', 1, defaultGrind.id);
    if (typeof openBagDrawer === 'function' && !window.location.pathname.endsWith('cart.html')) {
      openBagDrawer();
    }
  });
}

function openBagDrawer() {
  const drawer = document.getElementById('bluewell-bag-drawer');
  const overlay = document.getElementById('bluewell-bag-overlay');
  if (!drawer || !overlay) return;
  renderBagDrawer();
  drawer.classList.add('open');
  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeBagDrawer() {
  const drawer = document.getElementById('bluewell-bag-drawer');
  const overlay = document.getElementById('bluewell-bag-overlay');
  if (!drawer || !overlay) return;
  drawer.classList.remove('open');
  overlay.classList.remove('open');
  document.body.style.overflow = '';
}

function renderBagDrawer() {
  const drawer = document.getElementById('bluewell-bag-drawer');
  if (!drawer) return;
  refreshStoreState();
  const cart = getCart();
  const subtotal = getCartSubtotal();
  const freeThreshold = STORE_CONFIG.freeShippingThreshold || 999;
  const count = getCartCount();

  const countEl = drawer.querySelector('[data-bag-count]');
  if (countEl) countEl.textContent = count;

  const bodyEl = drawer.querySelector('.bag-drawer-body');
  const footerEl = drawer.querySelector('.bag-drawer-footer');
  if (!bodyEl || !footerEl) return;

  if (cart.length === 0) {
    bodyEl.innerHTML = `
      <div style="text-align:center; padding: 3rem 1rem;">
        <div style="font-size:2.4rem; margin-bottom:0.75rem;">☕</div>
        <h4 style="margin-bottom:0.4rem;">Your Tasting Bag is Empty</h4>
        <p style="font-size:0.88rem; color:var(--text-muted); margin-bottom:1.5rem;">Add freshly milled Indian coffee powder or single-estate tea to begin.</p>
        <a href="shop.html" class="btn btn-primary" data-close-bag>Browse All Blends</a>
      </div>
    `;
    footerEl.innerHTML = `
      <p style="font-size:0.8rem; color:var(--text-muted); text-align:center;">Complimentary delivery on orders of ₹${freeThreshold}+</p>
    `;
    return;
  }

  const shippingBanner = subtotal >= freeThreshold
    ? `<div class="free-shipping-progress" style="background:#E8F5E9; border-color:#C8E6C9; color:#2E7D32; margin-bottom:0.9rem;">🎉 <strong>FREE delivery</strong> unlocked!</div>`
    : `<div class="free-shipping-progress" style="margin-bottom:0.9rem;">Add <strong>₹${(freeThreshold - subtotal).toLocaleString('en-IN')}</strong> more for <strong>FREE delivery</strong>.</div>`;

  const itemsHTML = cart.map((item, idx) => `
    <div class="bag-drawer-item">
      <img src="${item.image}" alt="${item.name}">
      <div>
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem;">
          <a href="product.html?id=${item.id}" style="font-weight:700; font-size:0.9rem; line-height:1.3; color:var(--espresso);">${item.name}</a>
          <button type="button" class="remove-btn" data-drawer-action="remove" data-index="${idx}" style="min-height:auto; padding:0; font-size:0.76rem;">Remove</button>
        </div>
        <p style="font-size:0.76rem; color:var(--text-muted); margin:0.2rem 0 0.45rem;">
          ${item.weight}${item.grindLabel ? ` • ${item.grindLabel}` : ''}
        </p>
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div class="qty-control" style="transform:scale(0.86); transform-origin:left center;">
            <button type="button" class="qty-btn" data-drawer-action="dec" data-index="${idx}" aria-label="Decrease quantity">−</button>
            <input type="text" class="qty-input" value="${item.quantity}" readonly aria-label="Item quantity">
            <button type="button" class="qty-btn" data-drawer-action="inc" data-index="${idx}" aria-label="Increase quantity">+</button>
          </div>
          <strong style="font-size:0.94rem; color:var(--primary);">₹${(Number(item.price) * Number(item.quantity)).toLocaleString('en-IN')}</strong>
        </div>
      </div>
    </div>
  `).join('');

  bodyEl.innerHTML = `${shippingBanner}${itemsHTML}`;
  footerEl.innerHTML = `
    <div class="summary-row" style="margin-bottom:0.85rem;">
      <span>Subtotal</span>
      <strong style="font-size:1.1rem; color:var(--primary);">₹${subtotal.toLocaleString('en-IN')}</strong>
    </div>
    <div style="display:grid; gap:0.55rem;">
      <a href="cart.html" class="btn btn-primary btn-block">Proceed to Checkout →</a>
      <button type="button" class="btn btn-outline btn-block" data-close-bag style="min-height:42px;">Continue Browsing</button>
    </div>
  `;
}

function setupBagDrawer() {
  if (document.getElementById('bluewell-bag-drawer')) return;
  const overlay = document.createElement('div');
  overlay.id = 'bluewell-bag-overlay';
  overlay.className = 'bag-overlay';

  const drawer = document.createElement('aside');
  drawer.id = 'bluewell-bag-drawer';
  drawer.className = 'bag-drawer';
  drawer.setAttribute('aria-label', 'Tasting Bag Drawer');
  drawer.innerHTML = `
    <div class="bag-drawer-header">
      <h3>Your Tasting Bag (<span data-bag-count>0</span>)</h3>
      <button type="button" class="close-menu-btn" data-close-bag aria-label="Close tasting bag">✕</button>
    </div>
    <div class="bag-drawer-body"></div>
    <div class="bag-drawer-footer"></div>
  `;

  document.body.appendChild(overlay);
  document.body.appendChild(drawer);

  overlay.addEventListener('click', closeBagDrawer);
  drawer.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-bag]')) {
      closeBagDrawer();
      return;
    }
    const actionBtn = e.target.closest('[data-drawer-action]');
    if (!actionBtn) return;
    const action = actionBtn.getAttribute('data-drawer-action');
    const idx = Number(actionBtn.getAttribute('data-index'));
    if (action === 'inc') updateCartItemQty(idx, 1);
    else if (action === 'dec') updateCartItemQty(idx, -1);
    else if (action === 'remove') removeCartItem(idx);
  });

  document.querySelectorAll('.cart-icon-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const path = window.location.pathname.split('/').pop() || 'index.html';
      if (path === 'cart.html') return;
      e.preventDefault();
      openBagDrawer();
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('open')) closeBagDrawer();
  });

  renderBagDrawer();
}

function setupSearchModal() {
  if (document.getElementById('bluewell-search-modal')) return;
  const overlay = document.createElement('div');
  overlay.id = 'bluewell-search-overlay';
  overlay.className = 'search-overlay';

  const modal = document.createElement('div');
  modal.id = 'bluewell-search-modal';
  modal.className = 'search-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-label', 'Search coffee powders and estate teas');
  modal.innerHTML = `
    <div class="search-modal-head">
      <span aria-hidden="true">🔍</span>
      <input type="search" id="bluewell-search-input" class="form-control" placeholder="Search Malabar, Darjeeling, Kahwa, Filter..." aria-label="Search blends">
      <button type="button" class="close-menu-btn" id="bluewell-close-search" aria-label="Close search">✕</button>
    </div>
    <div class="search-modal-results" id="bluewell-search-results"></div>
  `;

  document.body.appendChild(overlay);
  document.body.appendChild(modal);

  const input = document.getElementById('bluewell-search-input');
  const resultsEl = document.getElementById('bluewell-search-results');

  const renderResults = (query) => {
    refreshStoreState();
    const q = String(query || '').trim().toLowerCase();
    const matches = PRODUCTS.filter(p => {
      if (!q) return true;
      const haystack = `${p.name} ${p.categoryLabel} ${p.origin || ''} ${p.roastOrGrade || ''} ${(p.tastingNotes || []).join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });

    if (!matches.length) {
      resultsEl.innerHTML = '';
      const emptyMsg = document.createElement('p');
      emptyMsg.style.cssText = 'grid-column:1/-1; text-align:center; color:var(--text-muted); padding:1.5rem 0;';
      emptyMsg.textContent = `No blends matched "${query}". Try "Malabar", "Darjeeling", or "Filter".`;
      resultsEl.appendChild(emptyMsg);
      return;
    }

    resultsEl.innerHTML = matches.map(p => {
      const defVar = (p.variants && (p.variants.find(v => v.default) || p.variants[0])) || { price: 449, weight: '250g' };
      return `
        <a href="product.html?id=${p.id}" class="search-result-item">
          <img src="${p.image}" alt="${p.name}">
          <div>
            <strong style="display:block; font-size:0.9rem; color:var(--espresso);">${p.name}</strong>
            <span style="font-size:0.76rem; color:var(--text-muted);">${p.categoryLabel} • ${defVar.weight}</span>
          </div>
          <strong style="color:var(--primary); font-family:var(--font-heading);">₹${Number(defVar.price).toLocaleString('en-IN')}</strong>
        </a>
      `;
    }).join('');
  };

  const openSearch = () => {
    renderResults('');
    overlay.classList.add('open');
    modal.classList.add('open');
    setTimeout(() => input.focus(), 60);
  };

  const closeSearch = () => {
    overlay.classList.remove('open');
    modal.classList.remove('open');
  };

  document.querySelectorAll('[data-open-search]').forEach(btn => btn.addEventListener('click', openSearch));
  overlay.addEventListener('click', closeSearch);
  document.getElementById('bluewell-close-search').addEventListener('click', closeSearch);
  input.addEventListener('input', (e) => renderResults(e.target.value));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('open')) closeSearch();
  });
}

function buildStoreMediaHTML(item, className = '', showControlsForVideo = false) {
  if (item && item.type === 'video') {
    const controlsAttr = showControlsForVideo ? 'controls' : '';
    const posterAttr = item.poster ? `poster="${item.poster}"` : '';
    return `<video class="${className}" autoplay muted loop playsinline ${controlsAttr} ${posterAttr} preload="metadata"><source src="${item.src}"></video>`;
  }
  const src = (item && item.src) || 'images/hero-filter-coffee.svg';
  const alt = (item && (item.alt || item.title)) || 'Bluewell Ventures specialty coffee and tea';
  return `<img src="${src}" alt="${alt}" class="${className}">`;
}

function renderHeroSlider() {
  const heroRoot = document.getElementById('hero-slider-root');
  if (!heroRoot || typeof STORE_MEDIA_CONFIG === 'undefined' || !Array.isArray(STORE_MEDIA_CONFIG.heroSlides)) return;

  const slides = STORE_MEDIA_CONFIG.heroSlides;
  if (!slides.length) return;

  let currentIdx = 0;
  let autoTimer = null;

  const drawHero = () => {
    const slide = slides[currentIdx] || slides[0];
    if (slide.bgGradient) {
      heroRoot.style.background = slide.bgGradient;
    }

    const dotsHTML = slides.map((s, i) => `
      <button type="button" class="slider-dot ${i === currentIdx ? 'active' : ''}" data-hero-dot="${i}" aria-label="Go to slide ${i + 1}: ${s.watermark || s.title}"></button>
    `).join('');

    heroRoot.innerHTML = `
      <div class="hero-watermark" aria-hidden="true">${slide.watermark || 'ESTATE RESERVE'}</div>
      <div class="container hero-slide-content">
        <div class="hero-grid">
          <div class="hero-content">
            <span class="hero-kicker-pill">${slide.kicker || '☕ Bluewell Ventures'}</span>
            <h1>${slide.title}</h1>
            <p>${slide.subtitle}</p>
            <div class="hero-actions">
              <a href="${slide.primaryCtaHref || 'shop.html'}" class="btn btn-primary">${slide.primaryCtaText || 'Explore Blends'}</a>
              <a href="${slide.secondaryCtaHref || 'shop.html'}" class="btn btn-outline" style="color:#FFFCF7; border-color:rgba(255,252,247,0.75);">${slide.secondaryCtaText || 'Browse Catalog'}</a>
            </div>
            <div class="hero-badges">
              <div class="hero-stat">
                <strong id="store-product-count">${PRODUCTS.length}</strong>
                <span>Signature Blends</span>
              </div>
              <div class="hero-stat">
                <strong>5 Grinds</strong>
                <span>Filter to French Press</span>
              </div>
              <div class="hero-stat">
                <strong>₹0</strong>
                <span>Delivery On ₹999+</span>
              </div>
            </div>
          </div>
          <div class="hero-media">
            <div class="hero-image-card hero-float-media">
              ${buildStoreMediaHTML(slide)}
              <div class="brand-seal-overlay">
                <img src="assets/bluewell-logo.png?v=20261206b" alt="Bluewell Ventures emblem">
                <span>Bluewell™<br>Estate Reserve</span>
              </div>
            </div>
          </div>
        </div>

        <div class="hero-slider-controls">
          <span class="hero-offer-pill">✨ ${slide.offerBadge || 'Freshly Milled to Order'}</span>
          <div class="slider-nav-cluster">
            <div class="slider-dots" role="tablist" aria-label="Hero slide indicators">
              ${dotsHTML}
            </div>
            <button type="button" class="slider-arrow-btn" id="hero-prev-btn" aria-label="Previous hero slide">‹</button>
            <button type="button" class="slider-arrow-btn" id="hero-next-btn" aria-label="Next hero slide">›</button>
          </div>
        </div>
      </div>
    `;

    const prevBtn = document.getElementById('hero-prev-btn');
    const nextBtn = document.getElementById('hero-next-btn');
    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        currentIdx = (currentIdx - 1 + slides.length) % slides.length;
        drawHero();
        restartTimer();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        currentIdx = (currentIdx + 1) % slides.length;
        drawHero();
        restartTimer();
      });
    }
    heroRoot.querySelectorAll('[data-hero-dot]').forEach(dot => {
      dot.addEventListener('click', () => {
        currentIdx = Number(dot.getAttribute('data-hero-dot')) || 0;
        drawHero();
        restartTimer();
      });
    });
  };

  const restartTimer = () => {
    if (autoTimer) clearInterval(autoTimer);
    const delay = Number(STORE_MEDIA_CONFIG.heroAutoSlideMs) || 0;
    if (delay > 0 && slides.length > 1) {
      autoTimer = setInterval(() => {
        currentIdx = (currentIdx + 1) % slides.length;
        drawHero();
      }, delay);
    }
  };

  heroRoot.addEventListener('mouseenter', () => {
    if (autoTimer) clearInterval(autoTimer);
  });
  heroRoot.addEventListener('mouseleave', restartTimer);

  drawHero();
  restartTimer();
}

function renderEstateReels() {
  const track = document.getElementById('estate-reels-track');
  if (!track || typeof STORE_MEDIA_CONFIG === 'undefined' || !Array.isArray(STORE_MEDIA_CONFIG.estateReels)) return;

  const reels = STORE_MEDIA_CONFIG.estateReels;
  track.innerHTML = reels.map((reel, idx) => `
    <article class="reel-card">
      <div class="reel-media-wrap" data-reel-preview="${idx}" role="button" tabindex="0" aria-label="Preview ${reel.title}">
        ${buildStoreMediaHTML(reel)}
        <span class="reel-badge">${reel.badge || 'Bluewell Reel'}</span>
        <span class="reel-play-pill">${reel.type === 'video' ? '▶ Watch Clip' : '↗ Preview'}</span>
      </div>
      <div class="reel-body">
        <h3>${reel.title}</h3>
        <p>${reel.caption || ''}</p>
        <a href="${reel.ctaHref || 'shop.html'}" class="ritual-link">${reel.ctaText || 'Explore'} →</a>
      </div>
    </article>
  `).join('');

  const prevBtn = document.getElementById('reels-prev-btn');
  const nextBtn = document.getElementById('reels-next-btn');
  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      track.scrollBy({ left: -Math.max(280, track.clientWidth * 0.72), behavior: 'smooth' });
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      track.scrollBy({ left: Math.max(280, track.clientWidth * 0.72), behavior: 'smooth' });
    });
  }

  // Lightbox Modal for clicking any photo/video reel
  let modal = document.getElementById('bluewell-reel-modal');
  let overlay = document.getElementById('bluewell-reel-overlay');
  if (!modal) {
    overlay = document.createElement('div');
    overlay.id = 'bluewell-reel-overlay';
    overlay.className = 'search-overlay';
    modal = document.createElement('div');
    modal.id = 'bluewell-reel-modal';
    modal.className = 'search-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-label', 'Estate photo and video preview');
    document.body.appendChild(overlay);
    document.body.appendChild(modal);
  }

  const closeReelModal = () => {
    overlay.classList.remove('open');
    modal.classList.remove('open');
    modal.innerHTML = '';
  };

  overlay.addEventListener('click', closeReelModal);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('open')) closeReelModal();
  });

  const openReelModal = (idx) => {
    const reel = reels[idx];
    if (!reel) return;
    modal.innerHTML = `
      <div class="search-modal-head" style="justify-content:space-between;">
        <strong style="font-family:var(--font-heading); color:var(--espresso);">${reel.title}</strong>
        <button type="button" class="close-menu-btn" id="close-reel-modal" aria-label="Close preview">✕</button>
      </div>
      <div style="padding:1.25rem; overflow-y:auto;">
        <div style="border-radius:16px; overflow:hidden; aspect-ratio:4/3; background:#140F0D; margin-bottom:1rem;">
          ${buildStoreMediaHTML(reel, '', true)}
        </div>
        <p style="color:var(--text-muted); margin-bottom:1rem;">${reel.caption || ''}</p>
        <a href="${reel.ctaHref || 'shop.html'}" class="btn btn-primary">${reel.ctaText || 'Explore Blend'} →</a>
      </div>
    `;
    overlay.classList.add('open');
    modal.classList.add('open');
    const closeBtn = document.getElementById('close-reel-modal');
    if (closeBtn) closeBtn.addEventListener('click', closeReelModal);
  };

  track.querySelectorAll('[data-reel-preview]').forEach(el => {
    const idx = Number(el.getAttribute('data-reel-preview')) || 0;
    el.addEventListener('click', () => openReelModal(idx));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openReelModal(idx);
      }
    });
  });
}

function renderStoryPlantShowcases() {
  const containers = document.querySelectorAll('[data-story-plant-showcase]');
  if (!containers.length || typeof STORE_MEDIA_CONFIG === 'undefined' || !Array.isArray(STORE_MEDIA_CONFIG.storyPlantSlides)) return;

  const slides = STORE_MEDIA_CONFIG.storyPlantSlides;
  if (!slides.length) return;

  containers.forEach(container => {
    let idx = 0;
    let timer = null;

    const draw = () => {
      const slide = slides[idx] || slides[0];
      const dotsHTML = slides.map((s, i) => `
        <button type="button" class="slider-dot ${i === idx ? 'active' : ''}" data-story-dot="${i}" aria-label="Show plant slide ${i + 1}: ${s.title}"></button>
      `).join('');

      container.innerHTML = `
        <div class="story-media-card">
          <div class="story-media-stage">
            ${buildStoreMediaHTML(slide, '', true)}
          </div>
          <div class="story-media-caption">
            <div style="flex:1; min-width:210px;">
              <span class="story-location-badge">${slide.locationBadge || 'Indian Estate Harvest'}</span>
              <h4>${slide.title}</h4>
              <p>${slide.caption || ''}</p>
            </div>
            <div class="slider-nav-cluster">
              <div class="slider-dots">${dotsHTML}</div>
              <button type="button" class="slider-arrow-btn" data-story-prev aria-label="Previous estate plant slide">‹</button>
              <button type="button" class="slider-arrow-btn" data-story-next aria-label="Next estate plant slide">›</button>
            </div>
          </div>
        </div>
      `;

      const prev = container.querySelector('[data-story-prev]');
      const next = container.querySelector('[data-story-next]');
      if (prev) prev.addEventListener('click', () => { idx = (idx - 1 + slides.length) % slides.length; draw(); resetTimer(); });
      if (next) next.addEventListener('click', () => { idx = (idx + 1) % slides.length; draw(); resetTimer(); });
      container.querySelectorAll('[data-story-dot]').forEach(dot => {
        dot.addEventListener('click', () => {
          idx = Number(dot.getAttribute('data-story-dot')) || 0;
          draw();
          resetTimer();
        });
      });
    };

    const resetTimer = () => {
      if (timer) clearInterval(timer);
      const delay = Number(STORE_MEDIA_CONFIG.storyAutoSlideMs) || 0;
      if (delay > 0 && slides.length > 1) {
        timer = setInterval(() => {
          idx = (idx + 1) % slides.length;
          draw();
        }, delay);
      }
    };

    container.addEventListener('mouseenter', () => { if (timer) clearInterval(timer); });
    container.addEventListener('mouseleave', resetTimer);

    draw();
    resetTimer();
  });
}

function setupScrollReveals() {
  const targets = document.querySelectorAll('main > section:not(:first-child)');
  if (!targets.length || typeof IntersectionObserver === 'undefined') return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.remove('reveal-pending');
        entry.target.classList.add('reveal-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });

  targets.forEach(sec => {
    sec.classList.add('reveal-up', 'reveal-pending');
    observer.observe(sec);
  });
}

function renderFeaturedProducts() {
  refreshStoreState();
  const container = document.getElementById('featured-products-grid');
  if (!container) return;
  container.innerHTML = PRODUCTS.map(createProductCardHTML).join('');
  const count = document.getElementById('store-product-count');
  if (count) count.textContent = PRODUCTS.length;
}

function renderShopPage() {
  refreshStoreState();
  const container = document.getElementById('shop-products-grid');
  if (!container) return;

  const urlParams = new URLSearchParams(window.location.search);
  const activeCategory = urlParams.get('cat') || 'all';

  const filterButtons = document.querySelectorAll('.filter-btn');
  const allFilter = document.querySelector('[data-filter="all"]');
  if (allFilter) allFilter.textContent = `All Blends (${PRODUCTS.length})`;

  filterButtons.forEach(btn => {
    if (btn.getAttribute('data-filter') === activeCategory) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }

    btn.addEventListener('click', () => {
      filterButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const cat = btn.getAttribute('data-filter');
      displayFiltered(cat);
    });
  });

  function displayFiltered(cat) {
    const filtered = (cat === 'all')
      ? PRODUCTS
      : PRODUCTS.filter(p => p.category === cat);
    container.innerHTML = filtered.map(createProductCardHTML).join('');
  }

  displayFiltered(activeCategory);
}

// ==========================================
// 5. PRODUCT DETAIL PAGE (Dynamic ?id=X)
// ==========================================
function renderProductDetailPage() {
  refreshStoreState();
  const container = document.getElementById('product-detail-view');
  if (!container) return;

  const urlParams = new URLSearchParams(window.location.search);
  const rawId = urlParams.get('id');
  const id = (rawId === null || rawId === '') ? (PRODUCTS[0] ? PRODUCTS[0].id : 1) : Number(rawId);
  const product = Number.isInteger(id) ? PRODUCTS.find(p => p.id === id) : undefined;

  if (!product) {
    container.innerHTML = `
      <div style="text-align: center; padding: 4rem 1rem; background: var(--sand-card); border-radius: var(--radius-md); border: 1px solid var(--border);">
        <h2>Product not found</h2>
        <p style="margin: 1rem 0; color: var(--text-muted);">We couldn't locate this specialty coffee or tea blend.</p>
        <a href="shop.html" class="btn btn-primary">Browse All Blends</a>
      </div>
    `;
    return;
  }

  document.title = `${product.name} | Bluewell Ventures`;
  const metaDescription = document.querySelector('meta[name="description"]');
  if (metaDescription) metaDescription.content = `${product.name}: ${product.tagline} Compare pack weights, grind sizes, prices, and brewing guides.`;

  let currentVariant = product.variants.find(v => v.default) || product.variants[0];
  const grindList = product.grindOptions || (product.category === 'coffee' ? COFFEE_GRIND_OPTIONS : [{ id: 'whole-leaf', label: 'Whole Leaf Standard', default: true }]);
  let currentGrind = grindList.find(g => g.default) || grindList[0];
  let qty = 1;

  const renderContent = () => {
    const pillsHTML = product.variants.map(v => `
      <button type="button" class="variant-pill ${v.weight === currentVariant.weight ? 'active' : ''}" data-weight="${v.weight}">
        ${v.label} (₹${Number(v.price).toLocaleString('en-IN')})
      </button>
    `).join('');

    const grindSelectorHTML = (product.category === 'coffee' && grindList.length > 1) ? `
      <div class="variant-selector">
        <label for="grind-select">Select Coffee Powder Grind (Freshly Ground to Order):</label>
        <select id="grind-select" class="form-control">
          ${grindList.map(g => `<option value="${g.id}" ${g.id === currentGrind.id ? 'selected' : ''}>${g.label}</option>`).join('')}
        </select>
      </div>
    ` : '';

    const notesHTML = (product.tastingNotes || []).map(n => `<span class="tag-pill" style="font-size:0.85rem; padding: 0.35rem 0.8rem;">${n}</span>`).join('');
    const brewGuide = product.brewGuide || {
      equipment: "Standard Brewer / Filter",
      ratio: "15g to 220ml water",
      temp: "90°C – 94°C",
      time: "3 to 4 minutes"
    };

    container.innerHTML = `
      <div class="product-detail-grid">
        <div class="detail-gallery">
          <div class="detail-main-img">
            <img src="${product.image}" alt="${product.name}" id="detail-active-img">
            <div class="brand-seal-overlay">
              <img src="assets/bluewell-logo.png?v=20261206b" alt="Bluewell Ventures seal">
              <span>Estate Grade<br>Small-Batch</span>
            </div>
          </div>
        </div>

        <div class="detail-info">
          <div class="detail-header-meta">
            <span class="category">${product.categoryLabel}</span>
            <h1 style="font-size: clamp(1.75rem, 3.5vw, 2.3rem); margin: 0.25rem 0;">${product.name}</h1>
            <div class="detail-meta-badges">
              ${product.roastOrGrade ? `<span class="meta-spec-badge">🔥 ${product.roastOrGrade}</span>` : ''}
              ${product.origin ? `<span class="meta-spec-badge">📍 ${product.origin}</span>` : ''}
            </div>
          </div>

          <p style="font-size: 1.02rem; color: var(--text-muted); margin-bottom: 1.4rem;">
            ${product.description}
          </p>

          <div style="margin-bottom: 1.4rem;">
            <strong style="display:block; font-size:0.8rem; text-transform:uppercase; letter-spacing:1px; color:var(--text-muted); margin-bottom:0.45rem;">Tasting Notes</strong>
            <div style="display:flex; flex-wrap:wrap; gap:0.4rem;">${notesHTML}</div>
          </div>

          <div class="detail-price-box">
            <span class="detail-price" id="active-price-display">₹${Number(currentVariant.price).toLocaleString('en-IN')}</span>
            <span class="detail-shipping-note">₹${STORE_CONFIG.flatShippingFee} delivery below ₹${STORE_CONFIG.freeShippingThreshold} • Free on ₹${STORE_CONFIG.freeShippingThreshold}+</span>
          </div>

          <div class="variant-selector">
            <label>Select Pack Weight:</label>
            <div class="variant-pills" id="variant-pills-wrap">
              ${pillsHTML}
            </div>
          </div>

          ${grindSelectorHTML}

          <div class="purchase-controls">
            <label style="font-size: 0.88rem; font-weight: 700;">Quantity:</label>
            <div class="qty-control">
              <button type="button" class="qty-btn" id="qty-minus" aria-label="Decrease quantity">−</button>
              <input type="text" class="qty-input" id="qty-display" value="${qty}" readonly aria-label="Selected quantity">
              <button type="button" class="qty-btn" id="qty-plus" aria-label="Increase quantity">+</button>
            </div>

            <div class="detail-action-buttons">
              <button type="button" class="btn btn-primary" id="add-to-cart-action">
                Add to Bag • <span id="btn-total-display">₹${(currentVariant.price * qty).toLocaleString('en-IN')}</span>
              </button>
              <button type="button" class="btn btn-forest" id="buy-now-action">
                Proceed to Checkout →
              </button>
            </div>
          </div>

          <div class="brew-guide-card">
            <h4>☕ Recommended Brewing Ritual</h4>
            <div class="brew-specs-list">
              <div class="brew-spec-item">
                <strong>Recommended Gear</strong>
                <span>${brewGuide.equipment}</span>
              </div>
              <div class="brew-spec-item">
                <strong>Brew Ratio</strong>
                <span>${brewGuide.ratio}</span>
              </div>
              <div class="brew-spec-item">
                <strong>Water Temperature</strong>
                <span>${brewGuide.temp}</span>
              </div>
              <div class="brew-spec-item">
                <strong>Extraction Time</strong>
                <span>${brewGuide.time}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    document.querySelectorAll('#variant-pills-wrap .variant-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        const weight = pill.getAttribute('data-weight');
        currentVariant = product.variants.find(v => v.weight === weight) || product.variants[0];
        renderContent();
      });
    });

    const grindSelectEl = document.getElementById('grind-select');
    if (grindSelectEl) {
      grindSelectEl.addEventListener('change', (e) => {
        currentGrind = grindList.find(g => g.id === e.target.value) || grindList[0];
      });
    }

    document.getElementById('qty-plus').addEventListener('click', () => {
      qty++;
      document.getElementById('qty-display').value = qty;
      document.getElementById('btn-total-display').textContent = `₹${(currentVariant.price * qty).toLocaleString('en-IN')}`;
    });

    document.getElementById('qty-minus').addEventListener('click', () => {
      if (qty > 1) {
        qty--;
        document.getElementById('qty-display').value = qty;
        document.getElementById('btn-total-display').textContent = `₹${(currentVariant.price * qty).toLocaleString('en-IN')}`;
      }
    });

    document.getElementById('add-to-cart-action').addEventListener('click', () => {
      addToCart(product.id, currentVariant.weight, qty, currentGrind.id);
    });

    document.getElementById('buy-now-action').addEventListener('click', () => {
      addToCart(product.id, currentVariant.weight, qty, currentGrind.id);
      window.location.href = 'cart.html';
    });
  };

  renderContent();
}

// ==========================================
// 6. CART & CHECKOUT PAGE (ALL BOTTLENECKS RESOLVED)
// ==========================================
let appliedPromo = null;
let checkoutDraftState = {
  name: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  paymentMethod: 'online_gateway',
  otpCodeInput: '',
  utr: '',
  consent: false
};

let lastShiprocketCheck = null;

function captureCheckoutDraftState() {
  const nameEl = document.getElementById('cust-name');
  if (!nameEl) return;
  checkoutDraftState = {
    name: nameEl.value,
    email: (document.getElementById('cust-email') || {}).value || '',
    phone: (document.getElementById('cust-phone') || {}).value || '',
    address: (document.getElementById('cust-address') || {}).value || '',
    city: (document.getElementById('cust-city') || {}).value || '',
    state: (document.getElementById('cust-state') || {}).value || '',
    pincode: (document.getElementById('cust-pincode') || {}).value || '',
    paymentMethod: checkoutDraftState.paymentMethod || 'online_gateway',
    otpCodeInput: (document.getElementById('whatsapp-otp-input') || {}).value || '',
    utr: (document.getElementById('cust-utr') || {}).value || '',
    consent: Boolean((document.getElementById('cust-consent') || {}).checked)
  };
}

function renderCartPage() {
  refreshStoreState();
  const container = document.getElementById('cart-page-content');
  if (!container) return;

  captureCheckoutDraftState();
  if (!STORE_CONFIG.whatsappPaymentEnabled && checkoutDraftState.paymentMethod === 'prepaid_upi') {
    checkoutDraftState.paymentMethod = STORE_CONFIG.onlineGatewayEnabled ? 'online_gateway' : 'cod';
  }
  if (!STORE_CONFIG.codEnabled && checkoutDraftState.paymentMethod === 'cod') {
    checkoutDraftState.paymentMethod = STORE_CONFIG.onlineGatewayEnabled ? 'online_gateway' : 'prepaid_upi';
  }
  if (!STORE_CONFIG.onlineGatewayEnabled && checkoutDraftState.paymentMethod === 'online_gateway') {
    checkoutDraftState.paymentMethod = STORE_CONFIG.whatsappPaymentEnabled ? 'prepaid_upi' : 'cod';
  }

  const cart = getCart();
  const lastBackup = window.BluewellBackend ? window.BluewellBackend.getLastCartBackup() : [];

  if (cart.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 4.5rem 1rem; background: var(--sand-card); border-radius: var(--radius-md); border: 1px solid var(--border);">
        <div style="font-size: 3rem; margin-bottom: 1rem;">☕</div>
        <h2>Your Tasting Bag is Empty</h2>
        <p style="color: var(--text-muted); margin: 0.75rem 0 2rem;">Explore freshly ground Indian estate coffee powders and whole-leaf teas.</p>
        <div style="display:flex; justify-content:center; gap:0.75rem; flex-wrap:wrap;">
          <a href="shop.html" class="btn btn-primary">Browse All Blends</a>
          ${lastBackup.length > 0 ? `<button type="button" class="btn btn-outline" id="restore-last-bag-btn">↩ Restore My Previous Bag (${lastBackup.length} items)</button>` : ''}
        </div>
      </div>
    `;
    const restoreBtn = document.getElementById('restore-last-bag-btn');
    if (restoreBtn) {
      restoreBtn.addEventListener('click', () => {
        saveCart(lastBackup);
        showToast('Restored your previous tasting bag!');
        renderCartPage();
      });
    }
    return;
  }

  const subtotal = getCartSubtotal();
  const freeThreshold = STORE_CONFIG.freeShippingThreshold;
  const shippingFee = (subtotal >= freeThreshold) ? 0 : STORE_CONFIG.flatShippingFee;

  let discount = 0;
  if (appliedPromo) {
    if (appliedPromo.type === 'percent') {
      discount = Math.round((subtotal * appliedPromo.value) / 100);
    } else if (appliedPromo.type === 'flat') {
      discount = Math.min(appliedPromo.value, subtotal);
    }
  }

  const grandTotal = Math.max(0, (subtotal + shippingFee) - discount);
  const isPhoneVerified = window.BluewellBackend && window.BluewellBackend.isPhoneOtpVerified(checkoutDraftState.phone);
  const otpSession = window.BluewellBackend ? window.BluewellBackend.getOtpSession() : null;

  const cartItemsHTML = cart.map((item, idx) => `
    <div class="cart-item">
      <div class="cart-item-img">
        <img src="${item.image}" alt="${item.name}">
      </div>
      <div class="cart-item-info">
        <h4><a href="product.html?id=${item.id}">${item.name}</a></h4>
        <div class="cart-item-variant">
          Pack: <strong>${item.weight}</strong>
          ${item.grindLabel ? ` • Grind: <strong>${item.grindLabel}</strong>` : ''}
          • ₹${Number(item.price).toLocaleString('en-IN')} each
        </div>
        <div class="cart-item-row">
          <div class="qty-control">
            <button type="button" class="qty-btn" data-cart-action="dec" data-index="${idx}" aria-label="Decrease quantity">−</button>
            <input type="text" class="qty-input" value="${item.quantity}" readonly aria-label="Item quantity">
            <button type="button" class="qty-btn" data-cart-action="inc" data-index="${idx}" aria-label="Increase quantity">+</button>
          </div>
          <strong>₹${(item.price * item.quantity).toLocaleString('en-IN')}</strong>
          <button type="button" class="remove-btn" data-cart-action="remove" data-index="${idx}">Remove</button>
        </div>
      </div>
    </div>
  `).join('');

  const shippingBarHTML = (subtotal >= freeThreshold)
    ? `<div class="free-shipping-progress" style="background:#E8F5E9; border-color:#C8E6C9; color:#2E7D32;">🎉 You've unlocked <strong>FREE delivery</strong> on this order!</div>`
    : `<div class="free-shipping-progress">Add <strong>₹${(freeThreshold - subtotal).toLocaleString('en-IN')}</strong> more to unlock <strong>FREE delivery</strong> (₹${STORE_CONFIG.flatShippingFee} below ₹${freeThreshold}).</div>`;

  // Bottleneck Fix #1: NPCI >₹2,000 Gallery QR warning + One-Tap UPI App Deep Links + Copy UPI ID button
  const upiUri = STORE_CONFIG.upiId
    ? `upi://pay?pa=${encodeURIComponent(STORE_CONFIG.upiId)}&pn=${encodeURIComponent(STORE_CONFIG.name)}&am=${grandTotal}&cu=INR`
    : '';

  container.innerHTML = `
    <div class="cart-layout">
      <!-- Left: Item List -->
      <div class="cart-items-wrapper">
        <h3 style="margin-bottom: 1rem;">Review Your Bag (${getCartCount()} items)</h3>
        ${shippingBarHTML}
        <div id="cart-items-list">
          ${cartItemsHTML}
        </div>
      </div>

      <!-- Right: Summary & Checkout -->
      <div class="order-summary-card">
        <h3>Order Summary</h3>
        <div class="summary-row" style="margin-top: 1rem;">
          <span>Subtotal (Catalog Verified)</span>
          <span>₹${subtotal.toLocaleString('en-IN')}</span>
        </div>
        <div class="summary-row">
          <span>Delivery Charges</span>
          <span>${shippingFee === 0 ? '<strong style="color:var(--success);">FREE</strong>' : '₹' + shippingFee}</span>
        </div>
        ${discount > 0 ? `
          <div class="summary-row" style="color:var(--accent);">
            <span>Offer Discount (${appliedPromo.code})</span>
            <span>- ₹${discount.toLocaleString('en-IN')}</span>
          </div>
        ` : ''}

        <div class="summary-row total-row">
          <span>Total Amount</span>
          <span>₹${grandTotal.toLocaleString('en-IN')}</span>
        </div>

        <div class="coupon-box">
          <input type="text" id="coupon-input" placeholder="Enter approved offer code" value="${appliedPromo ? appliedPromo.code : ''}" aria-label="Offer code">
          <button type="button" class="btn btn-outline" id="apply-coupon-btn" style="min-height:44px; padding: 0.5rem 1rem;">Apply</button>
        </div>

        <form id="checkout-form" class="checkout-form">
          <h4 style="margin-bottom: 0.75rem; color: var(--espresso);">1. Choose Payment Mode</h4>
          <div class="payment-methods" role="radiogroup" aria-label="Payment method">
            ${STORE_CONFIG.onlineGatewayEnabled ? `
              <div class="payment-tile ${checkoutDraftState.paymentMethod === 'online_gateway' ? 'active' : ''}" data-select-payment="online_gateway">
                <div>
                  <strong>Online Payment Gateway (${(STORE_CONFIG.gatewayProvider || 'Razorpay').toUpperCase()})</strong>
                  <p style="font-size:0.78rem; color:var(--text-muted); margin-top:0.15rem;">
                    Cards, UPI Intent, NetBanking &amp; Wallets (${STORE_CONFIG.gatewayCreateOrderEndpoint ? 'Live Gateway' : 'Sandbox Prep Mode'}).
                  </p>
                </div>
                <span class="payment-status-pill ${checkoutDraftState.paymentMethod === 'online_gateway' ? 'pill-success' : ''}">
                  ${checkoutDraftState.paymentMethod === 'online_gateway' ? 'Selected' : 'Select'}
                </span>
              </div>
            ` : ''}

            ${STORE_CONFIG.whatsappPaymentEnabled ? `
              <div class="payment-tile ${checkoutDraftState.paymentMethod === 'prepaid_upi' ? 'active' : ''}" data-select-payment="prepaid_upi">
                <div>
                  <strong>Prepaid Direct Merchant UPI &amp; QR (0% Fee)</strong>
                  <p style="font-size:0.78rem; color:var(--text-muted); margin-top:0.15rem;">Scan Merchant QR or tap UPI App button &amp; enter 12-digit UTR.</p>
                </div>
                <span class="payment-status-pill ${checkoutDraftState.paymentMethod === 'prepaid_upi' ? 'pill-success' : ''}">
                  ${checkoutDraftState.paymentMethod === 'prepaid_upi' ? 'Selected' : 'Select'}
                </span>
              </div>
            ` : ''}

            <div class="payment-tile ${checkoutDraftState.paymentMethod === 'cod' ? 'active' : ''} ${!STORE_CONFIG.codEnabled ? 'disabled' : ''}" data-select-payment="cod">
              <div>
                <strong>Cash on Delivery (COD)</strong>
                <p style="font-size:0.78rem; color:var(--text-muted); margin-top:0.15rem;">
                  ${STORE_CONFIG.codEnabled
                    ? 'Pay at doorstep upon delivery via Shiprocket courier.'
                    : 'Currently turned OFF by store admin (toggle in Admin Portal).'}
                </p>
              </div>
              <span class="payment-status-pill ${checkoutDraftState.paymentMethod === 'cod' ? 'pill-success' : ''}">
                ${STORE_CONFIG.codEnabled ? (checkoutDraftState.paymentMethod === 'cod' ? 'Selected' : 'Available') : 'Disabled'}
              </span>
            </div>
          </div>

          <h4 style="margin: 1.25rem 0 0.85rem; color: var(--espresso);">2. Delivery &amp; Contact Details</h4>

          <div class="form-row-grid">
            <div class="form-group">
              <label for="cust-name">Full Name *</label>
              <input type="text" id="cust-name" class="form-control" required placeholder="Your full name" autocomplete="name" value="${checkoutDraftState.name.replace(/"/g, '&quot;')}">
            </div>
            <div class="form-group">
              <label for="cust-email">Email Address (For Tracking &amp; Receipt) *</label>
              <input type="email" id="cust-email" class="form-control" required placeholder="you@example.com" autocomplete="email" value="${(checkoutDraftState.email || '').replace(/"/g, '&quot;')}">
            </div>
          </div>

          <div class="form-group">
            <label for="cust-phone">10-Digit Mobile Number (For Courier Updates) *</label>
            <input type="tel" id="cust-phone" class="form-control" required placeholder="e.g. 9876543210" pattern="[6-9][0-9]{9}" title="Enter a valid 10-digit Indian mobile number starting with 6-9" autocomplete="tel" value="${checkoutDraftState.phone.replace(/"/g, '&quot;')}">
          </div>

          ${(STORE_CONFIG.whatsappPaymentEnabled && STORE_CONFIG.whatsappOtpEnabled) ? `
            <div class="otp-verification-card" id="whatsapp-otp-card">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
                <strong style="font-size:0.88rem; color:var(--espresso);">
                  📲 WhatsApp OTP Verification ${checkoutDraftState.paymentMethod === 'cod' ? '(Required for COD)' : '(Recommended)'}
                </strong>
                <span class="payment-status-pill ${isPhoneVerified ? 'pill-success' : ''}" id="otp-status-badge">
                  ${isPhoneVerified ? '✓ Verified' : 'Unverified'}
                </span>
              </div>
              <p style="font-size:0.78rem; color:var(--text-muted); margin-top:0.35rem;">
                Step A: Click "Generate OTP". Step B: Verify code &amp; send your order from the same WhatsApp number (+91).
              </p>
              <div class="otp-input-row">
                <button type="button" class="btn btn-forest" id="send-whatsapp-otp-btn" style="min-height:42px; padding:0.45rem 0.9rem; font-size:0.82rem;">
                  Generate OTP
                </button>
                <input type="text" id="whatsapp-otp-input" class="form-control" maxlength="6" placeholder="6-digit OTP" value="${checkoutDraftState.otpCodeInput.replace(/"/g, '&quot;')}" style="min-height:42px; padding:0.45rem 0.6rem;">
                <button type="button" class="btn btn-outline" id="verify-whatsapp-otp-btn" style="min-height:42px; padding:0.45rem 0.9rem; font-size:0.82rem;">
                  Verify OTP
                </button>
              </div>
              ${otpSession && !isPhoneVerified ? `
                <div style="margin-top:0.55rem;">
                  <a href="${window.BluewellBackend.getWhatsAppOtpChallengeUrl(checkoutDraftState.phone)}" target="_blank" rel="noopener" style="font-size:0.78rem; color:var(--primary); font-weight:700; text-decoration:underline;">
                    💬 Optional: Send OTP Verification Ping from Your WhatsApp →
                  </a>
                </div>
              ` : ''}
            </div>
          ` : ''}

          <div class="form-group">
            <label for="cust-address">Street Address &amp; Landmark *</label>
            <textarea id="cust-address" class="form-control" rows="2" required placeholder="House/flat no., building, street, landmark" autocomplete="street-address">${checkoutDraftState.address}</textarea>
          </div>

          <div class="form-row-grid">
            <div class="form-group">
              <label for="cust-city">City / Town *</label>
              <input type="text" id="cust-city" class="form-control" required placeholder="Your city" autocomplete="address-level2" value="${checkoutDraftState.city.replace(/"/g, '&quot;')}">
            </div>
            <div class="form-group">
              <label for="cust-state">State *</label>
              <input type="text" id="cust-state" class="form-control" required placeholder="e.g. Haryana, Karnataka" autocomplete="address-level1" value="${(checkoutDraftState.state || '').replace(/"/g, '&quot;')}">
            </div>
          </div>

          <div class="form-group">
            <label for="cust-pincode">Delivery PIN Code (Shiprocket Check) *</label>
            <div style="display:flex; gap:0.5rem; align-items:center;">
              <input type="text" id="cust-pincode" class="form-control" required placeholder="6-digit PIN code" pattern="[1-9][0-9]{5}" title="Enter a valid 6-digit Indian PIN code" autocomplete="postal-code" value="${checkoutDraftState.pincode.replace(/"/g, '&quot;')}">
              ${STORE_CONFIG.shiprocketEnabled ? `
                <button type="button" id="check-shiprocket-eta-btn" class="btn btn-outline" style="min-height:46px; padding:0.5rem 0.95rem; white-space:nowrap; font-size:0.82rem;">
                  Check ETA
                </button>
              ` : ''}
            </div>
            ${STORE_CONFIG.shiprocketEnabled ? `
              <div id="shiprocket-eta-status" style="margin-top:0.45rem; font-size:0.78rem; color:var(--text-muted);">
                ${lastShiprocketCheck && lastShiprocketCheck.ok
                  ? `<span style="color:var(--success); font-weight:700;">🚚 ${lastShiprocketCheck.courierName}: Est. ${lastShiprocketCheck.etd} (${lastShiprocketCheck.weightKg} kg from ${lastShiprocketCheck.pickupPincode})</span>`
                  : `Dispatched via Shiprocket from Faridabad (${STORE_CONFIG.shiprocketPickupPincode || '121002'}). Enter PIN &amp; click Check ETA.`}
              </div>
            ` : ''}
          </div>

          ${(STORE_CONFIG.whatsappPaymentEnabled && checkoutDraftState.paymentMethod === 'prepaid_upi') ? `
            <div class="upi-details-box" id="upi-display-area">
              <strong>Direct Merchant UPI &amp; QR Payment (0% Fee)</strong>
              <p class="upi-id-line">
                <span>Merchant UPI ID:</span>
                <code id="merchant-upi-code">${STORE_CONFIG.upiId || 'Configure in Admin Portal → Store Settings'}</code>
                ${STORE_CONFIG.upiId ? `<button type="button" id="copy-upi-btn" class="btn btn-outline" style="min-height:28px; padding:0.15rem 0.55rem; font-size:0.72rem;">Copy UPI ID</button>` : ''}
              </p>

              ${grandTotal > 2000 ? `
                <div style="background:#FFF3CD; color:#856404; border:1px solid #FFEEBA; padding:0.55rem 0.75rem; border-radius:8px; font-size:0.76rem; margin:0.65rem 0; text-align:left;">
                  <strong>⚠️ Order Above ₹2,000 (NPCI Gallery QR Rule):</strong> Mobile UPI apps cap "Scan from Photo Gallery" at ₹2,000. For ₹${grandTotal.toLocaleString('en-IN')}, tap <strong>Pay via UPI App</strong> below, copy our UPI ID directly into GPay/PhonePe, or scan this screen from a second phone.
                </div>
              ` : ''}

              <div class="qr-placeholder" aria-label="UPI QR code">
                ${STORE_CONFIG.upiQrImage
                  ? `<img src="${STORE_CONFIG.upiQrImage}" alt="Bluewell Ventures Merchant UPI QR Code">`
                  : `<span>Upload Merchant QR in Admin Settings</span>`}
              </div>

              ${upiUri ? `
                <div style="display:flex; justify-content:center; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.65rem;">
                  <a href="${upiUri}" class="btn btn-forest" style="min-height:38px; padding:0.35rem 1rem; font-size:0.82rem;">
                    📱 Pay ₹${grandTotal.toLocaleString("en-IN")} via UPI App
                  </a>
                </div>
              ` : ''}

              <div style="text-align:left; margin-top:0.5rem;">
                <label for="cust-utr" style="display:block; font-size:0.78rem; font-weight:700; color:var(--espresso); margin-bottom:0.25rem;">
                  12-Digit UPI UTR / Reference No. (Leave blank if paying after WhatsApp stock confirmation):
                </label>
                <input type="text" id="cust-utr" class="form-control" pattern="[0-9]{12}" maxlength="12" placeholder="12-digit UPI UTR (e.g. 429112345678)" value="${(checkoutDraftState.utr || '').replace(/"/g, '&quot;')}" style="min-height:40px; font-size:0.85rem;">
              </div>
              <p style="font-size:0.74rem; color:var(--text-muted); margin:0.5rem 0 0;">Every order includes a tamper-proof checksum verified against bank UTR records before dispatch.</p>
            </div>
          ` : ''}

          <label class="consent-box" for="cust-consent">
            <input type="checkbox" id="cust-consent" required ${checkoutDraftState.consent ? 'checked' : ''}>
            <span>I agree to the <a href="terms-and-conditions.html" target="_blank" style="text-decoration:underline; color:var(--primary); font-weight:700;">Terms &amp; Conditions</a> and consent to Bluewell Ventures (${STORE_CONFIG.supportEmail || 'support@bluewellventures.in'}) processing my order details per our <a href="privacy-policy.html" target="_blank" style="text-decoration:underline; color:var(--primary); font-weight:700;">Privacy Policy</a>.</span>
          </label>

          <button type="submit" class="btn btn-primary btn-block" style="min-height: 52px; font-size: 1.02rem;">
            ${checkoutDraftState.paymentMethod === 'online_gateway'
              ? `Pay ₹${grandTotal.toLocaleString('en-IN')} Securely Online →`
              : (checkoutDraftState.paymentMethod === 'cod'
                ? 'Place Cash on Delivery Order →'
                : 'Complete Prepaid Order →')}
          </button>
        </form>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-cart-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-index'));
      const action = btn.getAttribute('data-cart-action');
      if (action === 'inc') updateCartItemQty(idx, 1);
      if (action === 'dec') updateCartItemQty(idx, -1);
      if (action === 'remove') removeCartItem(idx);
    });
  });

  container.querySelectorAll('[data-select-payment]').forEach(tile => {
    tile.addEventListener('click', () => {
      const mode = tile.getAttribute('data-select-payment');
      if (mode === 'cod' && !STORE_CONFIG.codEnabled) {
        showToast('Cash on Delivery is currently disabled by the store administrator.');
        return;
      }
      captureCheckoutDraftState();
      checkoutDraftState.paymentMethod = mode;
      renderCartPage();
    });
  });

  const copyUpiBtn = document.getElementById('copy-upi-btn');
  if (copyUpiBtn) {
    copyUpiBtn.addEventListener('click', () => {
      if (navigator.clipboard && STORE_CONFIG.upiId) {
        navigator.clipboard.writeText(STORE_CONFIG.upiId);
      }
      showToast(`Copied Merchant UPI ID: ${STORE_CONFIG.upiId}`);
    });
  }

  const sendOtpBtn = document.getElementById('send-whatsapp-otp-btn');
  if (sendOtpBtn) {
    sendOtpBtn.addEventListener('click', () => {
      captureCheckoutDraftState();
      const phoneInput = document.getElementById('cust-phone').value;
      const res = window.BluewellBackend.requestWhatsAppOtp(phoneInput);
      if (!res.ok) {
        showToast(res.error);
        return;
      }
      checkoutDraftState.phone = res.phone;
      checkoutDraftState.otpCodeInput = res.code;
      renderCartPage();
      showToast(`WhatsApp OTP for +91 ${res.phone}: ${res.code} (Click 'Verify OTP' to confirm)`);
    });
  }

  const verifyOtpBtn = document.getElementById('verify-whatsapp-otp-btn');
  if (verifyOtpBtn) {
    verifyOtpBtn.addEventListener('click', () => {
      captureCheckoutDraftState();
      const res = window.BluewellBackend.verifyWhatsAppOtp(
        checkoutDraftState.phone,
        checkoutDraftState.otpCodeInput
      );
      if (!res.ok) {
        showToast(res.error);
        return;
      }
      showToast(`✓ WhatsApp number +91 ${res.phone} verified!`);
      renderCartPage();
    });
  }

  document.getElementById('apply-coupon-btn').addEventListener('click', () => {
    captureCheckoutDraftState();
    const code = document.getElementById('coupon-input').value.trim().toUpperCase();
    if (!code) {
      showToast("Please enter an offer code first.");
      return;
    }
    
    // Adding minimum subtotal guard :
    if(subtotal<500) {
      showToast("Minimum order of ₹500 required to apply any offer code.");
      return;
    }
    if (PROMO_CODES[code]) {
      appliedPromo = { ...PROMO_CODES[code], code: code };
      showToast(`Offer '${code}' applied: ${appliedPromo.desc}`);
      renderCartPage();
    } else {
      showToast("No active promotion matches that code right now.");
    }
  });

  const checkEtaBtn = document.getElementById('check-shiprocket-eta-btn');
  if (checkEtaBtn && window.BluewellIntegrations) {
    checkEtaBtn.addEventListener('click', async () => {
      captureCheckoutDraftState();
      const statusEl = document.getElementById('shiprocket-eta-status');
      if (statusEl) statusEl.textContent = 'Checking Shiprocket PIN serviceability...';
      const res = await window.BluewellIntegrations.shiprocket.checkServiceability(
        checkoutDraftState.pincode,
        cart,
        checkoutDraftState.paymentMethod === 'cod'
      );
      lastShiprocketCheck = res;
      if (statusEl) {
        statusEl.innerHTML = res.ok
          ? `<span style="color:var(--success); font-weight:700;">🚚 ${res.courierName}: Est. ${res.etd} (${res.weightKg} kg from ${res.pickupPincode})</span>`
          : `<span style="color:#9E2A2B; font-weight:700;">${res.error}</span>`;
      }
    });
  }

  document.getElementById('checkout-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('cust-name').value.trim();
    const email = (document.getElementById('cust-email') || {}).value ? document.getElementById('cust-email').value.trim() : '';
    const rawPhone = document.getElementById('cust-phone').value.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    const address = document.getElementById('cust-address').value.trim();
    const city = document.getElementById('cust-city').value.trim();
    const state = (document.getElementById('cust-state') || {}).value ? document.getElementById('cust-state').value.trim() : '';
    const pincode = document.getElementById('cust-pincode').value.trim();
    const utrVal = (document.getElementById('cust-utr') || {}).value ? document.getElementById('cust-utr').value.trim() : '';
    const consentAccepted = document.getElementById('cust-consent').checked;

    if (!/^[6-9]\d{9}$/.test(rawPhone)) {
      showToast('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!/^[1-9]\d{5}$/.test(pincode)) {
      showToast('Please enter a valid 6-digit Indian PIN code.');
      return;
    }
    if (utrVal && !/^\d{12}$/.test(utrVal)) {
      showToast('UPI UTR / Reference number must be exactly 12 digits.');
      return;
    }

    if (STORE_CONFIG.whatsappPaymentEnabled && STORE_CONFIG.whatsappOtpEnabled && checkoutDraftState.paymentMethod === 'cod' && !window.BluewellBackend.isPhoneOtpVerified(rawPhone)) {
      showToast('Please verify your mobile number with the 6-digit OTP before placing a Cash on Delivery order.');
      return;
    }

    const otpSessionNow = window.BluewellBackend.getOtpSession();
    const otpToken = (otpSessionNow && otpSessionNow.verified && otpSessionNow.phone === rawPhone) ? otpSessionNow.verificationToken : null;
    let verificationRef = checkoutDraftState.paymentMethod === 'cod'
      ? (otpToken || 'COD_CONFIRMED')
      : (utrVal ? `UTR_${utrVal}` : 'GATEWAY_PREPAID');

    let orderPayload = window.BluewellBackend.buildOrderRequestPayload({
      customer: { name, email, phone: rawPhone, address, city, state, pincode, consentAccepted },
      cart,
      discountCode: appliedPromo ? appliedPromo.code : null,
      discountAmount: discount,
      paymentPreference: checkoutDraftState.paymentMethod,
      utrOrOtp: verificationRef
    });

    // Online Third-Party Payment Gateway Checkout Flow
    let gatewayResult = null;
    if (checkoutDraftState.paymentMethod === 'online_gateway') {
      if (!window.BluewellIntegrations) {
        showToast('Payment gateway module not loaded.');
        return;
      }
      try {
        gatewayResult = await window.BluewellIntegrations.payment.processCheckout({
          orderPayload,
          customer: { name, email, phone: rawPhone }
        });
        if (gatewayResult.mode === 'redirect') return;
        verificationRef = gatewayResult.gatewayPaymentId || verificationRef;
        orderPayload = {
          ...orderPayload,
          verificationRef,
          gatewayResult
        };
      } catch (err) {
        showToast(err.message || 'Online payment was cancelled or failed.');
        return;
      }
    }

    // Prepare / Dispatch Shiprocket Delivery Order
    const shiprocketDispatch = window.BluewellIntegrations
      ? await window.BluewellIntegrations.shiprocket.dispatchOrder(orderPayload)
      : null;

    // Save cart backup & local order log (including Shiprocket payload) BEFORE clearing cart
    window.BluewellBackend.saveOrderAndCartBackup({
      ...orderPayload,
      shiprocketDispatch
    }, cart);

    localStorage.removeItem(CART_STORAGE_KEY);
    updateCartBadge();

    const shiprocketInfoHTML = shiprocketDispatch
      ? `<div style="background:var(--sand-bg); border:1px solid var(--border); padding:0.85rem; border-radius:10px; font-size:0.82rem; color:var(--espresso); margin-bottom:1.25rem; text-align:left;">
           <strong>🚚 Shiprocket Logistics (${shiprocketDispatch.mode === 'live' ? 'Dispatched Live' : 'Prepared for Dispatch'}):</strong><br>
           ${shiprocketDispatch.awbCode ? `AWB: <code>${shiprocketDispatch.awbCode}</code> • Courier: ${shiprocketDispatch.courierName}` : `Pickup PIN: ${STORE_CONFIG.shiprocketPickupPincode || '121002'} → Delivery PIN: ${pincode} • Weight: ${shiprocketDispatch.shiprocketPayload.weight} kg (${shiprocketDispatch.shiprocketPayload.payment_method})`}
         </div>`
      : '';

    const supportEmail = STORE_CONFIG.supportEmail || 'support@bluewellventures.in';
    container.innerHTML = `
      <div style="text-align: center; padding: 3.5rem 1.5rem; background: var(--sand-card); border-radius: var(--radius-md); border: 2px solid var(--accent); max-width: 640px; margin: 0 auto; box-shadow: var(--shadow-md);">
        <div style="font-size: 3.2rem; margin-bottom: 1rem;">☕</div>
        <h2 style="color: var(--espresso);">Order Confirmed!</h2>
        <p style="margin: 0.65rem 0 0.35rem; font-size: 0.96rem;">Reference: <strong>#${orderPayload.idempotencyKey}</strong></p>
        <p style="margin: 0 0 1.15rem; font-size: 0.85rem; color: var(--success); font-weight: 700;">
          Security Checksum: <code>${orderPayload.orderSignature}</code> • Mode: ${orderPayload.paymentCode} (${orderPayload.verificationRef})
        </p>
        ${gatewayResult && gatewayResult.mode === 'sandbox_prep' ? `<p style="font-size:0.8rem; color:var(--accent-hover); margin-bottom:1rem;">${gatewayResult.message}</p>` : ''}
        ${shiprocketInfoHTML}
        <p style="font-size:0.86rem; color:var(--text-muted); margin-bottom:1.5rem;">
          Tracking &amp; order updates will be sent to <strong>${email}</strong>. Need assistance? Write to <a href="mailto:${supportEmail}" style="color:var(--primary); font-weight:700; text-decoration:underline;">${supportEmail}</a>.
        </p>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem; margin-top:0.85rem;">
          <button type="button" class="btn btn-outline" id="restore-submitted-bag-btn">
            ↩ Restore Bag &amp; Edit
          </button>
          <a href="shop.html" class="btn btn-primary">
            Continue Shopping
          </a>
        </div>
      </div>
    `;

    const restoreSubBtn = document.getElementById('restore-submitted-bag-btn');
    if (restoreSubBtn) {
      restoreSubBtn.addEventListener('click', () => {
        const backup = window.BluewellBackend.getLastCartBackup();
        saveCart(backup);
        showToast('Restored your items to the bag!');
        renderCartPage();
      });
    }
  });
}

// ==========================================
// 7. INTERACTIVE ADMIN PORTAL (CRUD, IMAGE COMPRESSOR, COD TOGGLE & CHECKSUM VERIFIER)
// ==========================================
function renderAdminPage() {
  refreshStoreState();
  const adminContainer = document.getElementById('admin-interactive-workspace');
  if (!adminContainer) return;

  const renderAdminUI = (editingProductId = null) => {
    refreshStoreState();
    const editingProduct = editingProductId
      ? PRODUCTS.find(p => p.id === Number(editingProductId))
      : null;

    const getVariantPrice = (prod, w, fallback) => {
      if (!prod || !Array.isArray(prod.variants)) return fallback;
      const found = prod.variants.find(v => v.weight.toLowerCase() === w.toLowerCase());
      return found ? found.price : fallback;
    };

    const rowsHTML = PRODUCTS.map(p => {
      const sizesSummary = (p.variants || []).map(v => `${v.weight}: ₹${v.price}`).join(' | ');
      return `
        <tr>
          <td style="width:72px;">
            <img src="${p.image}" alt="${p.name}" style="width:56px; height:56px; object-fit:cover; border-radius:8px; border:1px solid var(--border);">
          </td>
          <td>
            <strong>${p.name}</strong>
            <div style="font-size:0.78rem; color:var(--text-muted);">${p.categoryLabel} • ${p.roastOrGrade || ''}</div>
          </td>
          <td style="font-size:0.82rem;">${sizesSummary}</td>
          <td>
            <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
              <button type="button" class="btn btn-outline" data-admin-edit="${p.id}" style="min-height:36px; padding:0.35rem 0.8rem; font-size:0.8rem;">Edit / Change Image</button>
              <button type="button" class="btn btn-danger" data-admin-delete="${p.id}" style="min-height:36px; padding:0.35rem 0.8rem; font-size:0.8rem;">Delete</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    adminContainer.innerHTML = `
      <!-- Top Stats -->
      <div class="admin-stats-grid">
        <div class="stat-card">
          <span>Active Catalog Items</span>
          <h3>${PRODUCTS.length} Products</h3>
          <p style="font-size:0.82rem; color:var(--text-muted); margin-top:0.3rem;">Auto-compressed images &amp; 1-click JS export ready.</p>
        </div>
        <div class="stat-card">
          <span>Cash on Delivery (COD)</span>
          <h3 style="color:${STORE_CONFIG.codEnabled ? 'var(--success)' : '#9E2A2B'};">
            ${STORE_CONFIG.codEnabled ? 'ENABLED' : 'DISABLED'}
          </h3>
          <p style="font-size:0.82rem; color:var(--text-muted); margin-top:0.3rem;">WhatsApp Payment Module: <strong>${STORE_CONFIG.whatsappPaymentEnabled ? 'ON' : 'DISABLED'}</strong></p>
        </div>
        <div class="stat-card">
          <span>Support &amp; GoDaddy Domain</span>
          <h3 style="font-size:1.2rem; word-break:break-all;">${STORE_CONFIG.customDomain || 'bluewellventures.in'}</h3>
          <p style="font-size:0.82rem; color:var(--text-muted); margin-top:0.3rem;">Email: <strong>${STORE_CONFIG.supportEmail}</strong></p>
        </div>
      </div>

      <div class="admin-grid-2col">
        <!-- Left Column: Payment Gateway, COD, Shiprocket & Store Settings -->
        <div class="feature-box" style="padding:1.75rem;">
          <h3 style="margin-bottom:1rem;">1. Payment Gateway, Shiprocket &amp; Store Settings</h3>

          <div class="toggle-switch-row">
            <div>
              <strong style="display:block; font-size:0.92rem;">Enable Cash on Delivery (COD)</strong>
              <span style="font-size:0.78rem; color:var(--text-muted);">Allows shoppers to choose Cash on Delivery at checkout.</span>
            </div>
            <label class="toggle-switch" aria-label="Toggle Cash on Delivery">
              <input type="checkbox" id="admin-cod-toggle" ${STORE_CONFIG.codEnabled ? 'checked' : ''}>
              <span class="toggle-slider"></span>
            </label>
          </div>

          <div class="toggle-switch-row">
            <div>
              <strong style="display:block; font-size:0.92rem;">WhatsApp Payment &amp; OTP Module</strong>
              <span style="font-size:0.78rem; color:var(--text-muted);">Disabled by default. Keep OFF to route orders purely via Payment Gateway, COD &amp; Shiprocket.</span>
            </div>
            <label class="toggle-switch" aria-label="Toggle WhatsApp Payment Module">
              <input type="checkbox" id="admin-otp-toggle" ${STORE_CONFIG.whatsappPaymentEnabled ? 'checked' : ''}>
              <span class="toggle-slider"></span>
            </label>
          </div>

          <div class="toggle-switch-row">
            <div>
              <strong style="display:block; font-size:0.92rem;">Enable Online Payment Gateway</strong>
              <span style="font-size:0.78rem; color:var(--text-muted);">Enables Razorpay/Cashfree/PhonePe at checkout (Sandbox Prep until endpoints set).</span>
            </div>
            <label class="toggle-switch" aria-label="Toggle Online Payment Gateway">
              <input type="checkbox" id="admin-gateway-toggle" ${STORE_CONFIG.onlineGatewayEnabled ? 'checked' : ''}>
              <span class="toggle-slider"></span>
            </label>
          </div>

          <div class="toggle-switch-row">
            <div>
              <strong style="display:block; font-size:0.92rem;">Enable Shiprocket Delivery Integration</strong>
              <span style="font-size:0.78rem; color:var(--text-muted);">Enables PIN ETA checks &amp; builds Shiprocket Adhoc Order payloads automatically.</span>
            </div>
            <label class="toggle-switch" aria-label="Toggle Shiprocket Integration">
              <input type="checkbox" id="admin-shiprocket-toggle" ${STORE_CONFIG.shiprocketEnabled !== false ? 'checked' : ''}>
              <span class="toggle-slider"></span>
            </label>
          </div>

          <form id="admin-settings-form" style="margin-top:1.25rem;">
            <div class="form-row-grid">
              <div class="form-group">
                <label for="cfg-email">Customer Support Email</label>
                <input type="email" id="cfg-email" class="form-control" value="${STORE_CONFIG.supportEmail || 'support@bluewellventures.in'}" required>
              </div>
              <div class="form-group">
                <label for="cfg-domain">Custom Domain (GoDaddy)</label>
                <input type="text" id="cfg-domain" class="form-control" value="${STORE_CONFIG.customDomain || 'bluewellventures.in'}">
              </div>
            </div>
            <div class="form-group">
              <label for="cfg-upi">Direct Merchant UPI ID (0% Fee)</label>
              <input type="text" id="cfg-upi" class="form-control" placeholder="e.g. bluewellventures@okaxis" value="${STORE_CONFIG.upiId || ''}">
            </div>
            <div class="form-group">
              <label for="cfg-upi-qr">Merchant UPI QR Code Image (URL or Mac Upload)</label>
              <input type="text" id="cfg-upi-qr" class="form-control" placeholder="Paste QR image URL or upload file below" value="${(STORE_CONFIG.upiQrImage || '').replace(/"/g, '&quot;')}">
              <label style="display:inline-block; margin-top:0.35rem; font-size:0.78rem; color:var(--primary); cursor:pointer; text-decoration:underline;">
                📁 Upload &amp; Auto-Compress UPI QR Image from Mac
                <input type="file" id="cfg-upi-qr-file" accept="image/*" style="display:none;">
              </label>
            </div>

            <hr style="border:none; border-top:1px solid var(--border); margin:1.25rem 0;">
            <h4 style="margin-bottom:0.75rem;">Payment Gateway &amp; Shiprocket Endpoints (Public Config Only)</h4>
            <div class="form-row-grid">
              <div class="form-group">
                <label for="cfg-gw-provider">Gateway Provider</label>
                <select id="cfg-gw-provider" class="form-control">
                  <option value="razorpay" ${(STORE_CONFIG.gatewayProvider || 'razorpay') === 'razorpay' ? 'selected' : ''}>Razorpay</option>
                  <option value="cashfree" ${STORE_CONFIG.gatewayProvider === 'cashfree' ? 'selected' : ''}>Cashfree</option>
                  <option value="phonepe" ${STORE_CONFIG.gatewayProvider === 'phonepe' ? 'selected' : ''}>PhonePe</option>
                </select>
              </div>
              <div class="form-group">
                <label for="cfg-gw-key">Publishable Key ID (Optional)</label>
                <input type="text" id="cfg-gw-key" class="form-control" placeholder="e.g. rzp_test_..." value="${(STORE_CONFIG.gatewayPublicKey || '').replace(/"/g, '&quot;')}">
              </div>
            </div>
            <div class="form-row-grid">
              <div class="form-group">
                <label for="cfg-gw-create">Backend Create-Order Endpoint</label>
                <input type="url" id="cfg-gw-create" class="form-control" placeholder="https://api.yoursite.in/api/payments/create-order" value="${(STORE_CONFIG.gatewayCreateOrderEndpoint || '').replace(/"/g, '&quot;')}">
              </div>
              <div class="form-group">
                <label for="cfg-gw-verify">Backend Verify-Signature Endpoint</label>
                <input type="url" id="cfg-gw-verify" class="form-control" placeholder="https://api.yoursite.in/api/payments/verify" value="${(STORE_CONFIG.gatewayVerifyEndpoint || '').replace(/"/g, '&quot;')}">
              </div>
            </div>
            <div class="form-row-grid">
              <div class="form-group">
                <label for="cfg-sr-pin">Shiprocket Pickup PIN Code</label>
                <input type="text" id="cfg-sr-pin" class="form-control" value="${(STORE_CONFIG.shiprocketPickupPincode || '121002').replace(/"/g, '&quot;')}">
              </div>
              <div class="form-group">
                <label for="cfg-sr-loc">Shiprocket Pickup Location Name</label>
                <input type="text" id="cfg-sr-loc" class="form-control" value="${(STORE_CONFIG.shiprocketPickupLocation || 'Primary').replace(/"/g, '&quot;')}">
              </div>
            </div>
            <div class="form-row-grid">
              <div class="form-group">
                <label for="cfg-sr-eta">Shiprocket Serviceability Endpoint</label>
                <input type="url" id="cfg-sr-eta" class="form-control" placeholder="https://api.yoursite.in/api/shiprocket/serviceability" value="${(STORE_CONFIG.shiprocketServiceabilityEndpoint || '').replace(/"/g, '&quot;')}">
              </div>
              <div class="form-group">
                <label for="cfg-sr-create">Shiprocket Create-Order Endpoint</label>
                <input type="url" id="cfg-sr-create" class="form-control" placeholder="https://api.yoursite.in/api/shiprocket/create-order" value="${(STORE_CONFIG.shiprocketCreateOrderEndpoint || '').replace(/"/g, '&quot;')}">
              </div>
            </div>

            <button type="submit" class="btn btn-forest btn-block">Save Store Settings</button>
          </form>
        </div>

        <!-- Right Column: Add / Edit Product & Change Image -->
        <div class="feature-box" style="padding:1.75rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem;">
            <h3>${editingProduct ? `Edit Product #${editingProduct.id}` : '2. Add New Coffee or Tea Product'}</h3>
            ${editingProduct ? `<button type="button" class="btn btn-outline" id="admin-cancel-edit" style="min-height:36px; padding:0.3rem 0.8rem; font-size:0.8rem;">+ New Item Instead</button>` : ''}
          </div>

          <form id="admin-product-form">
            <input type="hidden" id="prod-id" value="${editingProduct ? editingProduct.id : ''}">

            <div class="form-row-grid">
              <div class="form-group">
                <label for="prod-name">Product Name *</label>
                <input type="text" id="prod-name" class="form-control" required placeholder="e.g. Coorg Filter Coffee Powder" value="${editingProduct ? editingProduct.name.replace(/"/g, '&quot;') : ''}">
              </div>
              <div class="form-group">
                <label for="prod-cat">Category *</label>
                <select id="prod-cat" class="form-control">
                  <option value="coffee" ${(!editingProduct || editingProduct.category === 'coffee') ? 'selected' : ''}>Artisanal Coffee Powder</option>
                  <option value="tea" ${(editingProduct && editingProduct.category === 'tea') ? 'selected' : ''}>Single Estate Tea</option>
                </select>
              </div>
            </div>

            <div class="form-row-grid">
              <div class="form-group">
                <label for="prod-roast">Roast Level or Tea Grade</label>
                <input type="text" id="prod-roast" class="form-control" placeholder="e.g. Medium-Dark Roast • 100% Arabica" value="${editingProduct ? (editingProduct.roastOrGrade || '').replace(/"/g, '&quot;') : ''}">
              </div>
              <div class="form-group">
                <label for="prod-origin">Estate / Origin</label>
                <input type="text" id="prod-origin" class="form-control" placeholder="e.g. Chikmagalur, Karnataka" value="${editingProduct ? (editingProduct.origin || '').replace(/"/g, '&quot;') : ''}">
              </div>
            </div>

            <div class="form-group">
              <label for="prod-tagline">Short Tagline *</label>
              <input type="text" id="prod-tagline" class="form-control" required placeholder="One-sentence flavour summary" value="${editingProduct ? (editingProduct.tagline || '').replace(/"/g, '&quot;') : ''}">
            </div>

            <div class="form-group">
              <label for="prod-notes">Tasting Notes (comma-separated)</label>
              <input type="text" id="prod-notes" class="form-control" placeholder="Dark Chocolate, Roasted Almond, Caramel" value="${editingProduct ? (editingProduct.tastingNotes || []).join(', ') : ''}">
            </div>

            <div class="form-group">
              <label for="prod-image">Product Image Path/URL or Upload New Image *</label>
              <input type="text" id="prod-image" class="form-control" required placeholder="images/product-1-malabar.svg or https://..." value="${editingProduct ? editingProduct.image.replace(/"/g, '&quot;') : 'images/product-1-malabar.svg'}">
              <div style="margin-top:0.45rem; display:flex; align-items:center; gap:0.75rem; flex-wrap:wrap;">
                <label style="font-size:0.78rem; color:var(--primary); cursor:pointer; text-decoration:underline; margin:0;">
                  📁 Upload &amp; Auto-Compress Photo from Mac (≤800px)
                  <input type="file" id="prod-image-file" accept="image/*" style="display:none;">
                </label>
              </div>
            </div>

            <label style="display:block; font-size:0.85rem; font-weight:700; margin-bottom:0.4rem; color:var(--espresso);">Pack Weight Prices (₹ INR) — Standard Sizes Kept Ready:</label>
            <div class="form-row-grid" style="grid-template-columns: repeat(2, 1fr); gap:0.6rem; margin-bottom:1.1rem;">
              <div>
                <label for="price-250g" style="font-size:0.76rem; color:var(--text-muted);">250g Pouch (₹)</label>
                <input type="number" id="price-250g" class="form-control" required min="50" value="${getVariantPrice(editingProduct, '250g', 449)}">
              </div>
              <div>
                <label for="price-500g" style="font-size:0.76rem; color:var(--text-muted);">500g Pouch (₹)</label>
                <input type="number" id="price-500g" class="form-control" required min="50" value="${getVariantPrice(editingProduct, '500g', 849)}">
              </div>
              <div>
                <label for="price-1kg" style="font-size:0.76rem; color:var(--text-muted);">1 Kg Pack (₹)</label>
                <input type="number" id="price-1kg" class="form-control" required min="50" value="${getVariantPrice(editingProduct, '1kg', 1599)}">
              </div>
              <div>
                <label for="price-2500g" style="font-size:0.76rem; color:var(--text-muted);">2.5 Kg Bulk (₹)</label>
                <input type="number" id="price-2500g" class="form-control" required min="50" value="${getVariantPrice(editingProduct, '2.5kg', 3699)}">
              </div>
            </div>

            <button type="submit" class="btn btn-primary btn-block">
              ${editingProduct ? 'Save Product Changes' : '+ Add Product to Store'}
            </button>
          </form>
        </div>
      </div>

      <!-- Section 3: Current Catalog Table -->
      <div class="feature-box" style="padding:1.75rem; margin-bottom:2rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom:1.25rem;">
          <div>
            <h3>3. Manage Catalog Items (${PRODUCTS.length})</h3>
            <p style="font-size:0.85rem; color:var(--text-muted);">Click "Edit / Change Image" to update any blend or photo, or "Download Updated products.js" to publish your changes to live hosting.</p>
          </div>
          <div style="display:flex; gap:0.6rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-forest" id="admin-export-js" style="min-height:40px; padding:0.4rem 1rem; font-size:0.84rem;">
              ⬇ Download Updated products.js
            </button>
            <button type="button" class="btn btn-outline" id="admin-reset-catalog" style="min-height:40px; padding:0.4rem 1rem; font-size:0.84rem;">
              Reset Default 4 Blends
            </button>
          </div>
        </div>

        <div class="table-responsive">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Photo</th>
                <th>Product &amp; Category</th>
                <th>Pack Sizes &amp; Prices</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHTML}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Section 4: WhatsApp Order & Checksum Anti-Tamper Verifier -->
      <div class="feature-box" style="padding:1.75rem; margin-bottom:2rem;">
        <h3>4. WhatsApp Order &amp; UTR Anti-Tamper Checksum Verifier</h3>
        <p style="font-size:0.85rem; color:var(--text-muted); margin:0.35rem 0 1rem;">
          Paste any incoming WhatsApp order message below to verify its <code>BWV-SIG-...</code> security checksum and confirm the customer did not alter prices or totals before pressing Send.
        </p>
        <textarea id="admin-verify-order-text" class="form-control" rows="4" placeholder="Paste the full WhatsApp order message here..."></textarea>
        <div style="margin-top:0.75rem; display:flex; align-items:center; gap:1rem; flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" id="admin-verify-order-btn" style="min-height:42px;">
            Verify Order Checksum
          </button>
          <div id="admin-verify-order-result" style="font-size:0.9rem; font-weight:700;"></div>
        </div>
      </div>

      <!-- Section 5: Shiprocket Dispatch Queue & Order Log -->
      <div class="feature-box" style="padding:1.75rem;">
        <h3>5. Shiprocket Dispatch Queue (${(window.BluewellBackend ? window.BluewellBackend.getOrderHistory().length : 0)} Recent Local Orders)</h3>
        <p style="font-size:0.85rem; color:var(--text-muted); margin:0.35rem 0 1rem;">
          Every order builds a Shiprocket Adhoc Order JSON payload from pickup PIN <strong>${STORE_CONFIG.shiprocketPickupPincode || '121002'}</strong>. Copy the JSON payload or push via your configured Shiprocket proxy endpoint.
        </p>
        <div id="admin-shiprocket-queue">
          ${(() => {
            const history = window.BluewellBackend ? window.BluewellBackend.getOrderHistory() : [];
            if (!history.length) {
              return '<p style="font-size:0.88rem; color:var(--text-muted);">No orders recorded in this browser yet. Place a test order from Cart to generate a Shiprocket dispatch payload.</p>';
            }
            return `
              <div class="table-responsive">
                <table class="admin-table">
                  <thead>
                    <tr>
                      <th>Order Ref</th>
                      <th>Customer &amp; PIN</th>
                      <th>Payment &amp; Total</th>
                      <th>Shiprocket Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${history.slice(0, 15).map((ord, idx) => `
                      <tr>
                        <td><strong>${ord.idempotencyKey}</strong><div style="font-size:0.74rem; color:var(--text-muted);">${(ord.createdAtIso || '').slice(0, 16).replace('T', ' ')}</div></td>
                        <td>${(ord.customer && ord.customer.name) || ''}<div style="font-size:0.76rem; color:var(--text-muted);">${(ord.customer && ord.customer.city) || ''} - ${(ord.customer && ord.customer.pincode) || ''}</div></td>
                        <td><span class="status-badge status-confirmed">${ord.paymentCode}</span><div style="font-size:0.82rem; font-weight:700; margin-top:0.2rem;">₹${Number(ord.grandTotal || 0).toLocaleString('en-IN')}</div></td>
                        <td style="font-size:0.8rem;">${ord.shiprocketDispatch && ord.shiprocketDispatch.awbCode ? `AWB: <code>${ord.shiprocketDispatch.awbCode}</code>` : (ord.shiprocketDispatch ? ord.shiprocketDispatch.mode : 'queued_prep')}</td>
                        <td>
                          <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
                            <button type="button" class="btn btn-outline" data-copy-sr-json="${idx}" style="min-height:34px; padding:0.25rem 0.65rem; font-size:0.76rem;">Copy Shiprocket JSON</button>
                            <button type="button" class="btn btn-forest" data-push-sr="${idx}" style="min-height:34px; padding:0.25rem 0.65rem; font-size:0.76rem;">Push to Shiprocket</button>
                          </div>
                        </td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            `;
          })()}
        </div>
      </div>
    `;

    // Toggle Listeners
    document.getElementById('admin-cod-toggle').addEventListener('change', (e) => {
      saveStoreConfig({ codEnabled: e.target.checked });
      showToast(`Cash on Delivery (COD) is now ${e.target.checked ? 'ENABLED' : 'DISABLED'}.`);
      renderAdminUI(editingProductId);
    });

    document.getElementById('admin-otp-toggle').addEventListener('change', (e) => {
      saveStoreConfig({
        whatsappPaymentEnabled: e.target.checked,
        whatsappOtpEnabled: e.target.checked
      });
      showToast(`WhatsApp Payment & OTP module is now ${e.target.checked ? 'ENABLED' : 'DISABLED'}.`);
      renderAdminUI(editingProductId);
    });

    document.getElementById('admin-gateway-toggle').addEventListener('change', (e) => {
      saveStoreConfig({ onlineGatewayEnabled: e.target.checked });
      showToast(`Online Payment Gateway is now ${e.target.checked ? 'ENABLED' : 'DISABLED'}.`);
      renderAdminUI(editingProductId);
    });

    document.getElementById('admin-shiprocket-toggle').addEventListener('change', (e) => {
      saveStoreConfig({ shiprocketEnabled: e.target.checked });
      showToast(`Shiprocket Delivery is now ${e.target.checked ? 'ENABLED' : 'DISABLED'}.`);
      renderAdminUI(editingProductId);
    });

    // Store Settings Form Listener
    document.getElementById('admin-settings-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const supportEmail = document.getElementById('cfg-email').value.trim();
      const customDomain = document.getElementById('cfg-domain').value.trim();
      const upiId = document.getElementById('cfg-upi').value.trim();
      const upiQrImage = document.getElementById('cfg-upi-qr').value.trim();
      const gatewayProvider = document.getElementById('cfg-gw-provider').value;
      const gatewayPublicKey = document.getElementById('cfg-gw-key').value.trim();
      const gatewayCreateOrderEndpoint = document.getElementById('cfg-gw-create').value.trim();
      const gatewayVerifyEndpoint = document.getElementById('cfg-gw-verify').value.trim();
      const shiprocketPickupPincode = document.getElementById('cfg-sr-pin').value.trim() || '121002';
      const shiprocketPickupLocation = document.getElementById('cfg-sr-loc').value.trim() || 'Primary';
      const shiprocketServiceabilityEndpoint = document.getElementById('cfg-sr-eta').value.trim();
      const shiprocketCreateOrderEndpoint = document.getElementById('cfg-sr-create').value.trim();

      saveStoreConfig({
        supportEmail,
        customDomain,
        upiId,
        upiQrImage,
        gatewayProvider,
        gatewayPublicKey,
        gatewayCreateOrderEndpoint,
        gatewayVerifyEndpoint,
        shiprocketPickupPincode,
        shiprocketPickupLocation,
        shiprocketServiceabilityEndpoint,
        shiprocketCreateOrderEndpoint
      });
      setupStoreContactLinks();
      showToast('Store, Gateway & Shiprocket settings saved!');
      renderAdminUI(editingProductId);
    });

    // Shiprocket Queue Actions
    adminContainer.querySelectorAll('[data-copy-sr-json]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-copy-sr-json'));
        const history = window.BluewellBackend ? window.BluewellBackend.getOrderHistory() : [];
        const ord = history[idx];
        if (!ord || !window.BluewellIntegrations) return;
        const payload = (ord.shiprocketDispatch && ord.shiprocketDispatch.shiprocketPayload)
          || window.BluewellIntegrations.shiprocket.buildShiprocketOrderPayload(ord);
        if (navigator.clipboard) {
          navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
        }
        showToast(`Copied Shiprocket JSON for ${ord.idempotencyKey}!`);
      });
    });

    adminContainer.querySelectorAll('[data-push-sr]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.getAttribute('data-push-sr'));
        const history = window.BluewellBackend ? window.BluewellBackend.getOrderHistory() : [];
        const ord = history[idx];
        if (!ord || !window.BluewellIntegrations) return;
        const res = await window.BluewellIntegrations.shiprocket.dispatchOrder(ord);
        if (res.ok && res.mode === 'live') {
          showToast(`Shiprocket shipment created! AWB: ${res.awbCode || res.shipmentId || 'Assigned'}`);
        } else if (res.ok) {
          showToast('Prepared Shiprocket payload. Add your Shiprocket Create-Order Endpoint above for live dispatch.');
        } else {
          showToast(res.error || res.reason || 'Shiprocket dispatch failed.');
        }
      });
    });

    // Auto-Compressed Image Uploaders
    const qrFileInput = document.getElementById('cfg-upi-qr-file');
    if (qrFileInput) {
      qrFileInput.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const compressed = await compressImageFile(file, 600, 0.85);
        document.getElementById('cfg-upi-qr').value = compressed;
        showToast(`Compressed & loaded QR '${file.name}' — click Save Store Settings.`);
      });
    }

    const fileInput = document.getElementById('prod-image-file');
    if (fileInput) {
      fileInput.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const compressed = await compressImageFile(file, 800, 0.82);
        document.getElementById('prod-image').value = compressed;
        showToast(`Compressed & loaded '${file.name}' — click Save Product to apply.`);
      });
    }

    const cancelEditBtn = document.getElementById('admin-cancel-edit');
    if (cancelEditBtn) {
      cancelEditBtn.addEventListener('click', () => renderAdminUI(null));
    }

    // Add / Edit Product Submit
    document.getElementById('admin-product-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const existingId = document.getElementById('prod-id').value;
      const name = document.getElementById('prod-name').value.trim();
      const category = document.getElementById('prod-cat').value;
      const roastOrGrade = document.getElementById('prod-roast').value.trim() || (category === 'coffee' ? 'Small-Batch Estate Roast' : 'Single Estate Whole Leaf');
      const origin = document.getElementById('prod-origin').value.trim() || 'Indian Estate Reserve';
      const tagline = document.getElementById('prod-tagline').value.trim();
      const notesRaw = document.getElementById('prod-notes').value;
      const tastingNotes = notesRaw.split(',').map(s => s.trim()).filter(Boolean);
      const image = document.getElementById('prod-image').value.trim();

      const p250 = Number(document.getElementById('price-250g').value) || 449;
      const p500 = Number(document.getElementById('price-500g').value) || 849;
      const p1000 = Number(document.getElementById('price-1kg').value) || 1599;
      const p2500 = Number(document.getElementById('price-2500g').value) || 3699;

      const variants = [
        { label: "250g Pouch", weight: "250g", price: p250, default: true },
        { label: "500g Pouch", weight: "500g", price: p500 },
        { label: "1 Kg Roaster Pack", weight: "1kg", price: p1000 },
        { label: "2.5 Kg Cafe Bulk", weight: "2.5kg", price: p2500 }
      ];

      const list = getCatalogProducts();
      if (existingId) {
        const idx = list.findIndex(item => item.id === Number(existingId));
        if (idx > -1) {
          list[idx] = {
            ...list[idx],
            name,
            category,
            categoryLabel: category === 'coffee' ? 'Artisanal Coffee Powder' : 'Single Estate Whole-Leaf Tea',
            roastOrGrade,
            origin,
            tagline,
            description: tagline,
            tastingNotes: tastingNotes.length ? tastingNotes : ['Rich Aroma', 'Balanced Cup'],
            image,
            imageIsPlaceholder: false,
            grindOptions: category === 'coffee' ? COFFEE_GRIND_OPTIONS : [{ id: 'whole-leaf', label: 'Whole Leaf Grade', default: true }],
            variants
          };
        }
        saveCatalogProducts(list);
        showToast(`Updated '${name}' in catalog!`);
      } else {
        const nextId = list.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
        list.push({
          id: nextId,
          sku: `BWV-${category.toUpperCase().slice(0, 3)}-00${nextId}`,
          name,
          category,
          categoryLabel: category === 'coffee' ? 'Artisanal Coffee Powder' : 'Single Estate Whole-Leaf Tea',
          roastOrGrade,
          origin,
          tagline,
          description: tagline,
          tastingNotes: tastingNotes.length ? tastingNotes : ['Rich Aroma', 'Balanced Cup'],
          image,
          imageIsPlaceholder: false,
          grindOptions: category === 'coffee' ? COFFEE_GRIND_OPTIONS : [{ id: 'whole-leaf', label: 'Whole Leaf Grade', default: true }],
          brewGuide: {
            equipment: category === 'coffee' ? 'South Indian Filter / Pour-Over / French Press' : 'Ceramic Teapot / Glass Infuser',
            ratio: category === 'coffee' ? '15g coffee powder to 220ml water' : '2.5g leaf to 200ml water',
            temp: category === 'coffee' ? '92°C – 94°C' : '85°C',
            time: '3 to 4 minutes'
          },
          variants
        });
        saveCatalogProducts(list);
        showToast(`Added '${name}' to store catalog!`);
      }

      renderAdminUI(null);
    });

    adminContainer.querySelectorAll('[data-admin-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-admin-edit'));
        renderAdminUI(id);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    adminContainer.querySelectorAll('[data-admin-delete]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-admin-delete'));
        const list = getCatalogProducts().filter(item => item.id !== id);
        saveCatalogProducts(list);
        showToast('Product removed from catalog.');
        renderAdminUI(null);
      });
    });

    document.getElementById('admin-reset-catalog').addEventListener('click', () => {
      resetCatalogProducts();
      showToast('Restored default 4 blends.');
      renderAdminUI(null);
    });

    // Bottleneck Fix #3: Download a complete, drop-in replacement `products.js` file
    document.getElementById('admin-export-js').addEventListener('click', () => {
      const exportContent = `/**\n * BLUEWELL VENTURES - MASTER CATALOG & DYNAMIC STORE CONFIGURATION\n * Auto-exported from Admin Portal\n */\n`
        + `const CATALOG_STORAGE_KEY = 'bluewell_custom_catalog_v1';\n`
        + `const CONFIG_STORAGE_KEY = 'bluewell_store_config_v1';\n\n`
        + `const COFFEE_GRIND_OPTIONS = ${JSON.stringify(COFFEE_GRIND_OPTIONS, null, 2)};\n\n`
        + `const DEFAULT_PRODUCTS = ${JSON.stringify(getCatalogProducts(), null, 2)};\n\n`
        + `const DEFAULT_STORE_CONFIG = ${JSON.stringify(getStoreConfig(), null, 2)};\n\n`
        + `const PROMO_CODES = {};\n`
        + `${getCatalogProducts.toString()}\n`
        + `${saveCatalogProducts.toString()}\n`
        + `${resetCatalogProducts.toString()}\n`
        + `${getStoreConfig.toString()}\n`
        + `${saveStoreConfig.toString()}\n`
        + `let PRODUCTS = getCatalogProducts();\nlet STORE_CONFIG = getStoreConfig();\n`;
      const blob = new Blob([exportContent], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'products.js';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Downloaded complete products.js — replace js/products.js to publish!');
    });

    // Order Checksum Verifier Listener
    const verifyOrderBtn = document.getElementById('admin-verify-order-btn');
    if (verifyOrderBtn) {
      verifyOrderBtn.addEventListener('click', () => {
        const text = document.getElementById('admin-verify-order-text').value;
        const res = window.BluewellBackend.verifyWhatsAppOrderText(text);
        const out = document.getElementById('admin-verify-order-result');
        out.style.color = res.valid ? 'var(--success)' : '#9E2A2B';
        out.textContent = res.reason;
      });
    }
  };

  renderAdminUI(null);
}

// ==========================================
// 8. GLOBAL INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  refreshStoreState();
  setupMobileMenu();
  syncActiveNavLinks();
  setupStoreContactLinks();
  updateCartBadge();
  setupSearchModal();
  setupBagDrawer();
  setupQuickAddButtons();

  renderHeroSlider();
  renderEstateReels();
  renderStoryPlantShowcases();
  renderBlendExplorer();
  renderFeaturedProducts();
  renderShopPage();
  renderProductDetailPage();
  renderCartPage();
  renderAdminPage();
  setupScrollReveals();
});
