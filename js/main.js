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

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function refreshStoreState() {
  if (typeof getCatalogProducts === 'function') {
    PRODUCTS = getCatalogProducts();
  }
  if (typeof getStoreConfig === 'function') {
    STORE_CONFIG = getStoreConfig();
  }
  if (STORE_CONFIG && typeof STORE_CONFIG === 'object') {
    const locked = (typeof OFFICIAL_STORE_IDENTITY !== 'undefined' && OFFICIAL_STORE_IDENTITY)
      ? OFFICIAL_STORE_IDENTITY
      : {
          whatsappNumber: '919625715724',
          whatsappDisplay: '+91 96257 15724',
          supportEmail: 'support@bluewellventures.in',
          customDomain: 'bluewellventures.in',
          upiId: 'Krishnaraj35353@ibl',
          upiQrImage: 'assets/bluewell-upi-qr.svg'
        };
    let migrated = false;
    Object.keys(locked).forEach((key) => {
      if (STORE_CONFIG[key] !== locked[key]) {
        STORE_CONFIG[key] = locked[key];
        migrated = true;
      }
    });
    // Keep payment gateway integration turned OFF; route orders via WhatsApp
    if (STORE_CONFIG.onlineGatewayEnabled !== false || STORE_CONFIG.codEnabled !== false || STORE_CONFIG.whatsappPaymentEnabled !== true || STORE_CONFIG.whatsappOtpEnabled !== true || STORE_CONFIG.shiprocketEnabled !== false) {
      STORE_CONFIG.onlineGatewayEnabled = false;
      STORE_CONFIG.codEnabled = false;
      STORE_CONFIG.whatsappPaymentEnabled = true;
      STORE_CONFIG.whatsappOtpEnabled = true;
      STORE_CONFIG.shiprocketEnabled = false;
      STORE_CONFIG.gatewayMode = 'disabled';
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

function normalizeIndianPhone(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('0091')) digits = digits.slice(4);
  else if (digits.length > 10 && digits.startsWith('91')) digits = digits.slice(digits.length - 10);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 10);
}

function getCart() {
  try {
    refreshStoreState();
    const data = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = data ? JSON.parse(data) : [];
    if (!Array.isArray(parsed)) return [];

    // Bottleneck Fix #2: Always recalculate unit prices from the canonical PRODUCTS catalog,
    // drop unknown product IDs and out-of-stock variants, and enforce positive integer quantities (1..999).
    return parsed
      .filter(item => item && typeof item === 'object')
      .map(item => {
        const product = PRODUCTS.find(p => p.id === Number(item.id));
        if (!product || !Array.isArray(product.variants) || !product.variants.length) return null;
        const variant = product.variants.find(v => v.weight === item.weight) || product.variants[0];
        if (!variant || variant.inStock === false) return null;
        const rawQty = Math.floor(Number(item.quantity));
        if (!Number.isFinite(rawQty) || rawQty <= 0) return null;
        return {
          ...item,
          id: product.id,
          weight: variant.weight,
          price: Number(variant.price),
          quantity: Math.min(999, rawQty),
          name: product.name,
          image: product.image
        };
      })
      .filter(Boolean);
  } catch (e) {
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
  if (!variant || variant.inStock === false) {
    showToast(`${variant ? variant.weight : selectedVariantWeight} is currently out of stock. Please choose 100g.`);
    return;
  }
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
  const lockedWa = (typeof OFFICIAL_STORE_IDENTITY !== 'undefined' && OFFICIAL_STORE_IDENTITY.whatsappNumber)
    ? OFFICIAL_STORE_IDENTITY.whatsappNumber
    : (STORE_CONFIG.whatsappNumber || '');
  const whatsappNumber = String(lockedWa).replace(/\D/g, '');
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
let _toastHideTimer = null;
function showToast(message, durationMs = 4500) {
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
  if (_toastHideTimer) clearTimeout(_toastHideTimer);
  _toastHideTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, durationMs);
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
function buildCylinderRing({ count, radius, height, top, bgFn }) {
  const angleStep = 360 / count;
  const faceW = (2 * radius * Math.tan(Math.PI / count)) + 0.9;
  let html = `<div class="cyl-layer" style="top:${top}px;height:${height}px;">`;
  for (let i = 0; i < count; i++) {
    const deg = i * angleStep;
    const faceStyle = bgFn(i, deg, faceW, height);
    html += `<div class="cyl-face" style="width:${faceW.toFixed(2)}px;height:${height}px;margin-left:${(-faceW / 2).toFixed(2)}px;transform:rotateY(${deg.toFixed(2)}deg) translateZ(${radius.toFixed(2)}px);${faceStyle}"></div>`;
  }
  return html + `</div>`;
}

function resolveSafeImageUrl(rawUrl, fallback = 'images/labels/pure-classic.jpg') {
  const s = String(rawUrl || '').trim();
  if (!s) return fallback;
  if (/^(images|assets)\/[A-Za-z0-9._\-\/]+$/.test(s)) return s;
  if (/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,/i.test(s)) return s;
  if (/^https:\/\//i.test(s)) return s;
  return fallback;
}

function setupImageFallbackListener() {
  if (typeof document === 'undefined') return;
  document.addEventListener('error', (event) => {
    const target = event.target;
    if (!target || target.tagName !== 'IMG') return;
    const rawFallback = target.getAttribute('data-fallback-src');
    if (!rawFallback) return;
    target.removeAttribute('data-fallback-src');
    const safeFallback = resolveSafeImageUrl(rawFallback, '');
    if (safeFallback && target.getAttribute('src') !== safeFallback) {
      target.setAttribute('src', safeFallback);
    }
  }, true);
}

function build3DGlassBottleHTML(f) {
  const fallbackLbl = resolveSafeImageUrl(f.labelImage || f.src || f.image);
  if (f.bottlePhoto) {
    const safePhoto = resolveSafeImageUrl(f.bottlePhoto, '');
    if (safePhoto) {
      return `<div class="real-bottle-3d"><img src="${escapeHtml(safePhoto)}" alt="${escapeHtml(f.title || f.name)} bottle" data-fallback-src="${escapeHtml(fallbackLbl)}"></div>`;
    }
  }
  const N = 16, capR = 40, neckR = 34, shoulderR = 54, bodyR = 64;
  const gDark = f.granuleDark || '#2a160c';
  const gMid = f.granuleMid || '#522d19';
  const gLight = f.granuleLight || '#824c2b';
  const lblImg = escapeHtml(fallbackLbl);
  const lblPri = f.labelPrimary || '#754024';
  const lblAcc = f.labelAccent || '#d36e2c';

  const capRing = buildCylinderRing({
    count: 14, radius: capR, height: 32, top: 0,
    bgFn: (i) => `background:linear-gradient(180deg,#3d3d3d 0%,${i % 2 === 0 ? '#262626' : '#141414'} 22%,#0f0f0f 86%,#c79f48 86%,#f0cf7b 94%,#8a6721 100%);`
  });
  const capTop = `<div class="cyl-disc" style="width:${capR * 2}px;height:${capR * 2}px;top:${-capR}px;background:radial-gradient(circle at 35% 32%,#525252,#1a1a1a 68%,#090909);border:1px solid #454545;"></div>`;
  const neckRing = buildCylinderRing({
    count: 12, radius: neckR, height: 18, top: 32,
    bgFn: () => `background:linear-gradient(180deg,rgba(255,255,255,0.52),rgba(235,244,248,0.18) 50%,rgba(255,255,255,0.44));border-left:0.5px solid rgba(255,255,255,0.22);`
  });
  const shoulderRing = buildCylinderRing({
    count: N, radius: shoulderR, height: 22, top: 48,
    bgFn: () => `background:linear-gradient(180deg,rgba(255,255,255,0.62) 0%,rgba(255,255,255,0.24) 24%,rgba(62,38,24,0.34) 68%,rgba(255,255,255,0.22) 100%);`
  });
  const coffeeTopDisc = `<div class="cyl-disc" style="width:${bodyR * 1.9}px;height:${bodyR * 1.9}px;top:${66 - bodyR * 0.95}px;background:radial-gradient(circle at 35% 35%,${gLight},${gMid} 48%,${gDark} 90%);"></div>`;
  const coffeeRing = buildCylinderRing({
    count: N, radius: bodyR - 4, height: 204, top: 68,
    bgFn: (i) => {
      const c = (i % 3 === 0) ? gLight : ((i % 2 === 0) ? gMid : gDark);
      return `background:radial-gradient(circle at 35% 25%,${gLight} 0 3px,transparent 4px),radial-gradient(circle at 70% 72%,${gDark} 0 4px,transparent 5px),linear-gradient(180deg,${c},${gDark});background-size:18px 18px,22px 22px,100% 100%;`;
    }
  });
  const labelRing = buildCylinderRing({
    count: N, radius: bodyR + 0.6, height: 146, top: 96,
    bgFn: (i, _deg, faceW) => {
      let s = i;
      if (s > N / 2) s -= N;
      if (s >= -4 && s <= 4) {
        const u = ((s + 4) / 8) * 100;
        const light = (s === -1 || s === -2) ? 'rgba(255,255,255,0.16)' : (Math.abs(s) >= 3 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.03)');
        return `background-image:linear-gradient(180deg,${light},${light}),url('${lblImg}');background-size:100% 100%,${(9 * faceW).toFixed(2)}px 146px;background-position:0 0,${u.toFixed(2)}% 0;background-repeat:no-repeat;`;
      }
      return `background:linear-gradient(180deg,${lblPri} 0%,${lblPri} 88%,${lblAcc} 88%,${lblAcc} 100%);border-left:1px solid rgba(255,255,255,0.06);`;
    }
  });
  const glassShell = buildCylinderRing({
    count: N, radius: bodyR + 2.2, height: 204, top: 68,
    bgFn: (i) => {
      const alpha = (i === 1 || i === 14) ? 0.34 : (i === 2 || i === 13 ? 0.14 : 0.04);
      return `background:linear-gradient(180deg,rgba(255,255,255,0.44) 0%,rgba(255,255,255,${alpha}) 14%,rgba(255,255,255,${alpha * 0.6}) 82%,rgba(255,255,255,0.64) 100%);pointer-events:none;`;
    }
  });
  const baseDisc = `<div class="cyl-disc" style="width:${bodyR * 2.04}px;height:${bodyR * 2.04}px;top:${270 - bodyR * 1.02}px;background:radial-gradient(circle,rgba(255,255,255,0.72),rgba(215,228,234,0.85) 70%,rgba(120,115,110,0.45));"></div>`;
  return capRing + capTop + neckRing + shoulderRing + coffeeTopDisc + coffeeRing + labelRing + glassShell + baseDisc;
}

function buildMiniGlassBottleHTML(product, weight = '100g', scale = 1) {
  const fallbackLbl = resolveSafeImageUrl(product.labelImage || product.image);
  if (product.bottlePhoto) {
    const safePhoto = resolveSafeImageUrl(product.bottlePhoto, '');
    if (safePhoto) {
      return `<img src="${escapeHtml(safePhoto)}" alt="${escapeHtml(product.name)}" data-fallback-src="${escapeHtml(fallbackLbl)}" style="height:175px;object-fit:contain;margin:0 auto;display:block;transform:scale(${scale});">`;
    }
  }
  const gDark = product.granuleDark || '#2a160c';
  const gMid = product.granuleMid || '#522d19';
  const gLight = product.granuleLight || '#824c2b';
  const lbl = escapeHtml(fallbackLbl);
  return `
    <div class="mini-bottle" style="--b-scale:${scale};--g-dark:${gDark};--g-mid:${gMid};--g-light:${gLight};">
      <div class="mb-cap"></div>
      <div class="mb-neck"></div>
      <div class="mb-body">
        <div class="mb-granules"></div>
        <div class="mb-label"><img src="${lbl}" alt="${escapeHtml(product.name)} label" loading="lazy"><span class="mb-wt">${escapeHtml(weight)}</span></div>
        <div class="mb-glass"></div>
        <div class="mb-base"></div>
      </div>
    </div>`;
}

function launchFlyToBag(sourceEl, imgSrc) {
  const bagBtn = document.querySelector('.cart-icon-btn');
  if (!sourceEl || !bagBtn) return;
  const from = sourceEl.getBoundingClientRect();
  const to = bagBtn.getBoundingClientRect();
  const startX = from.left + from.width / 2 - 34;
  const startY = from.top + from.height / 2 - 54;
  const endX = to.left + to.width / 2 - 34;
  const endY = to.top + to.height / 2 - 54;

  const clone = document.createElement('div');
  clone.className = 'flying-bottle';
  clone.style.left = startX + 'px';
  clone.style.top = startY + 'px';
  clone.innerHTML = `<img src="${escapeHtml(imgSrc)}" alt="">`;
  document.body.appendChild(clone);

  const t0 = performance.now();
  const dur = 640;
  function step(now) {
    const p = Math.min(1, (now - t0) / dur);
    const ease = 1 - Math.pow(1 - p, 3);
    const ctrlX = (startX + endX) / 2;
    const ctrlY = Math.min(startY, endY) - 130;
    const x = (1 - ease) * (1 - ease) * startX + 2 * (1 - ease) * ease * ctrlX + ease * ease * endX;
    const y = (1 - ease) * (1 - ease) * startY + 2 * (1 - ease) * ease * ctrlY + ease * ease * endY;
    clone.style.transform = `translate(${x - startX}px, ${y - startY}px) rotate(${ease * 320}deg) scale(${1 - ease * 0.72})`;
    clone.style.opacity = p > 0.78 ? String(1 - (p - 0.78) / 0.22) : '1';
    if (p < 1) requestAnimationFrame(step);
    else {
      clone.remove();
      bagBtn.classList.remove('bag-pop');
      void bagBtn.offsetWidth;
      bagBtn.classList.add('bag-pop');
    }
  }
  requestAnimationFrame(step);
}

function createProductCardHTML(product) {
  const defaultVariant = product.variants.find(v => v.default) || product.variants[0];
  const tagsHTML = (product.tastingNotes || [])
    .map(t => `<span class="tag-pill">${escapeHtml(t)}</span>`)
    .join('');

  return `
    <article class="product-card" data-category="${escapeHtml(product.category)}" style="background:${escapeHtml(product.cardBg || '#fbf0df')};">
      ${product.imageIsPlaceholder ? '<span class="product-card-badge">Sample photo</span>' : '<span class="product-card-badge">Clear Glass Bottle</span>'}
      ${product.roastOrGrade ? `<span class="product-card-roast" style="background:${escapeHtml(product.labelPrimary || '#754024')}; color:#fff;">${escapeHtml(product.roastOrGrade.split('•')[0].trim())}</span>` : ''}
      <a href="product.html?id=${encodeURIComponent(product.id)}" class="product-card-image" style="background:transparent; display:flex; align-items:center; justify-content:center; padding:1.25rem 0.5rem;">
        ${buildMiniGlassBottleHTML(product, defaultVariant.weight, 0.96)}
      </a>
      <div class="product-card-body">
        <span class="product-card-cat">${escapeHtml(product.categoryLabel)}</span>
        <h3 class="product-card-title">
          <a href="product.html?id=${encodeURIComponent(product.id)}">${escapeHtml(product.name)}</a>
        </h3>
        <p class="product-card-subtitle">${escapeHtml(product.tagline || '')}</p>
        <div class="product-card-tags">
          ${tagsHTML}
        </div>
        <div class="product-card-footer">
          <div class="product-card-price-row">
            <div class="price-box">
              <span class="price-label">From (${defaultVariant.weight})</span>
              <span class="product-price">₹${Number(defaultVariant.price).toLocaleString('en-IN')}</span>
            </div>
            <span class="price-label" style="text-align:right;">50g–500g</span>
          </div>
          <div class="product-card-actions">
            <button type="button" class="btn btn-primary" data-quick-add="${product.id}">
              + Quick Add
            </button>
            <a href="product.html?id=${product.id}" class="btn btn-outline">
              Select Size
            </a>
          </div>
        </div>
      </div>
    </article>
  `;
}

function renderHomeSizesStrip() {
  const grid = document.getElementById('home-sizes-grid');
  if (!grid || !PRODUCTS.length) return;
  const meta = [
    { size: '50g', role: 'Tasting & Travel', cups: '~25 cups', scale: 0.70 },
    { size: '100g', role: 'Signature Daily', cups: '~50 cups', scale: 0.82 },
    { size: '250g', role: 'Everyday Home', cups: '~125 cups', scale: 0.95 },
    { size: '500g', role: 'Reserve & Café', cups: '~250 cups', scale: 1.07 }
  ];
  grid.innerHTML = meta.map((m, i) => {
    const prod = PRODUCTS[i % PRODUCTS.length];
    const variant = prod.variants.find(v => v.weight === m.size);
    const inStock = !variant || variant.inStock !== false;
    return `
    <a href="product.html?id=${encodeURIComponent(prod.id)}" class="bw-size-card ${inStock ? '' : 'oos'}" aria-label="${escapeHtml(prod.name)} ${m.size} — ${inStock ? 'In Stock' : 'Out of Stock'}">
      <div class="bw-size-box">${buildMiniGlassBottleHTML(prod, m.size, m.scale)}</div>
      <h3 class="font-display">${m.size}</h3>
      <p><strong>${m.role}</strong></p>
      <p style="font-size:0.78rem; color:#d8cfc3;">${m.cups}</p>
      <span class="bw-stock-pill ${inStock ? 'in' : 'out'}">${inStock ? 'In Stock' : 'Out of Stock'}</span>
    </a>`;
  }).join('');
}

const EXPLORER_PALETTES = [
  { bg: '#cddd7d', accent: '#1b1b1b' },
  { bg: '#bbddff', accent: '#1b1b1b' },
  { bg: '#f3e2b3', accent: '#1b1b1b' },
  { bg: '#f6cfa8', accent: '#1b1b1b' }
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
        <span class="explorer-tab-title">${escapeHtml(p.name)}</span>
        <span class="explorer-tab-sub">${escapeHtml(p.tagline || p.categoryLabel)}</span>
      </button>
    `).join('');

    const notesHTML = (product.tastingNotes || []).map(n => `<span class="tag-pill">${escapeHtml(n)}</span>`).join('');

    root.innerHTML = `
      <div class="blend-explorer-card" style="--explorer-bg: ${palette.bg}; --explorer-accent: ${palette.accent};">
        <div class="blend-explorer-grid">
          <div class="explorer-tabs" role="tablist" aria-label="Choose a signature blend">
            ${tabsHTML}
          </div>

          <div class="explorer-stage">
            <div class="explorer-halo" data-blend-id="${product.id}">
              <img src="${escapeHtml(resolveSafeImageUrl(product.image))}" alt="${escapeHtml(product.name)}">
            </div>
          </div>

          <div class="explorer-specs-panel">
            <span class="product-card-cat" style="margin-bottom:0.2rem; display:block;">${escapeHtml(product.categoryLabel)}</span>
            <h3 style="margin-bottom:0.8rem; font-size:1.35rem;">${escapeHtml(product.name)}</h3>
            <ul class="explorer-spec-list">
              <li class="explorer-spec-row"><strong>Origin</strong><span>${escapeHtml(product.origin || 'Indian Estate Reserve')}</span></li>
              <li class="explorer-spec-row"><strong>Roast / Grade</strong><span>${escapeHtml(product.roastOrGrade || 'Small-Batch')}</span></li>
              <li class="explorer-spec-row"><strong>Gear</strong><span>${escapeHtml(brewGuide.equipment)}</span></li>
              <li class="explorer-spec-row"><strong>Brew Ratio</strong><span>${escapeHtml(brewGuide.ratio)}</span></li>
              <li class="explorer-spec-row"><strong>Temp &amp; Time</strong><span>${escapeHtml(brewGuide.temp)} • ${escapeHtml(brewGuide.time)}</span></li>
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
    addToCart(product.id, defaultVariant ? defaultVariant.weight : '100g', 1, defaultGrind.id);
    if (typeof launchFlyToBag === 'function') {
      launchFlyToBag(btn, product.labelImage || product.image);
    }
    if (typeof openBagDrawer === 'function' && !window.location.pathname.endsWith('cart.html')) {
      setTimeout(() => openBagDrawer(), 480);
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
      <img src="${escapeHtml(resolveSafeImageUrl(item.image))}" alt="${escapeHtml(item.name)}">
      <div>
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem;">
          <a href="product.html?id=${encodeURIComponent(item.id)}" style="font-weight:700; font-size:0.9rem; line-height:1.3; color:var(--espresso);">${escapeHtml(item.name)}</a>
          <button type="button" class="remove-btn" data-drawer-action="remove" data-index="${idx}" style="min-height:auto; padding:0; font-size:0.76rem;">Remove</button>
        </div>
        <p style="font-size:0.76rem; color:var(--text-muted); margin:0.2rem 0 0.45rem;">
          ${escapeHtml(item.weight)}${item.grindLabel ? ` • ${escapeHtml(item.grindLabel)}` : ''}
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
        <a href="product.html?id=${encodeURIComponent(p.id)}" class="search-result-item">
          <img src="${escapeHtml(resolveSafeImageUrl(p.image))}" alt="${escapeHtml(p.name)}">
          <div>
            <strong style="display:block; font-size:0.9rem; color:var(--espresso);">${escapeHtml(p.name)}</strong>
            <span style="font-size:0.76rem; color:var(--text-muted);">${escapeHtml(p.categoryLabel)} • ${escapeHtml(defVar.weight)}</span>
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
    const posterAttr = item.poster ? `poster="${escapeHtml(resolveSafeImageUrl(item.poster))}"` : '';
    return `<video class="${escapeHtml(className)}" autoplay muted loop playsinline ${controlsAttr} ${posterAttr} preload="metadata"><source src="${escapeHtml(resolveSafeImageUrl(item.src, ''))}"></video>`;
  }
  const src = resolveSafeImageUrl(item && item.src, 'images/labels/pure-classic.jpg');
  const alt = (item && (item.alt || item.title)) || 'Bluewell Ventures freeze-dried instant coffee';
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" class="${escapeHtml(className)}">`;
}

function renderHeroSlider() {
  const heroRoot = document.getElementById('hero-slider-root');
  if (!heroRoot || typeof STORE_MEDIA_CONFIG === 'undefined' || !Array.isArray(STORE_MEDIA_CONFIG.heroSlides)) return;

  const slides = STORE_MEDIA_CONFIG.heroSlides;
  if (!slides.length) return;

  const SIZE_SCALE = { '50g': 0.84, '100g': 0.94, '250g': 1.02, '500g': 1.10 };
  let currentIdx = 0;
  let heroSize = '100g';
  let autoPlay = true;
  let hoverPaused = false;
  let autoTimer = null;
  let isTransitioning = false;
  let rotY = 0, rotX = -7, isDragging = false, dragSX = 0, dragSY = 0, baseRY = 0, baseRX = -7, floatPhase = 0;

  const pad2 = (n) => String(n).padStart(2, '0');
  const getVariantObj = (slide, wt) => {
    const prod = PRODUCTS.find(p => p.id === Number(slide.productId));
    return prod && Array.isArray(prod.variants) ? prod.variants.find(x => x.weight === wt) : null;
  };
  const getVariantPrice = (slide, wt) => {
    const v = getVariantObj(slide, wt);
    return v ? Number(v.price) : 449;
  };
  const isHeroSizeInStock = (slide, wt) => {
    const v = getVariantObj(slide, wt);
    return !v || v.inStock !== false;
  };
  const syncHeroStockUI = (slide) => {
    const inStock = isHeroSizeInStock(slide, heroSize);
    const lbl = document.getElementById('hero-price-lbl');
    if (lbl) lbl.textContent = `₹${getVariantPrice(slide, heroSize)} • ${heroSize}${inStock ? '' : ' • Out of Stock'}`;
    const addBtn = document.getElementById('hero-add-btn');
    if (addBtn) {
      addBtn.disabled = !inStock;
      addBtn.textContent = inStock ? '+ Add Bottle →' : 'Out of Stock';
      addBtn.style.opacity = inStock ? '1' : '0.55';
      addBtn.style.cursor = inStock ? 'pointer' : 'not-allowed';
    }
    heroRoot.querySelectorAll('[data-hero-size]').forEach(b => {
      const sz = b.getAttribute('data-hero-size');
      b.classList.toggle('out-of-stock', !isHeroSizeInStock(slide, sz));
    });
  };

  heroRoot.innerHTML = `
    <div class="container fizz-stage">
      <div class="fizz-topbar-meta">
        <span style="display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span>3D FLAVOR SPIN • <span id="store-product-count">${PRODUCTS.length}</span> FLAVORS</span>
          <button type="button" class="bw-autoplay-pill" id="hero-autoplay-btn"><span class="bw-dot-live"></span><span id="hero-autoplay-lbl">AUTO-SPIN ON</span></button>
          <span class="bw-drag-hint">↔ Drag bottle 360°</span>
        </span>
        <span class="fizz-counter" id="hero-counter">01 <span>/ ${pad2(slides.length)}</span></span>
      </div>

      <div class="fizz-center-stage">
        <div class="fizz-split-word fizz-split-left" id="hero-split-left" aria-hidden="true">PURE</div>
        <div class="scene-3d" id="hero-scene-3d">
          <div class="wt-orbit-pill" id="hero-wt-pill">100g</div>
          <div class="bottle-floor-shadow"></div>
          <div class="bottle-rig" id="hero-bottle-rig"></div>
        </div>
        <div class="fizz-split-word fizz-split-right" id="hero-split-right" aria-hidden="true">CLASSIC</div>
      </div>

      <div class="fizz-bottom-bar">
        <div class="fizz-caption-block">
          <span class="fizz-caption-kicker" id="hero-kicker"></span>
          <p id="hero-subtitle"></p>
          <div class="hero-size-row" id="hero-size-row">
            ${['50g', '100g', '250g', '500g'].map(s => `<button type="button" class="bw-size-chip ${s === '100g' ? 'active' : ''}" data-hero-size="${s}">${s}</button>`).join('')}
            <span class="bw-hero-price" id="hero-price-lbl">₹449 • 100g</span>
          </div>
        </div>

        <div class="fizz-controls-right">
          <div class="fizz-progress-bars" id="hero-bars" role="tablist">
            ${slides.map((s, i) => `<button type="button" class="fizz-bar-btn ${i === 0 ? 'active' : ''}" data-hero-dot="${i}" aria-label="Show ${escapeHtml(s.title)}"></button>`).join('')}
          </div>
          <div class="fizz-cta-row">
            <button type="button" class="slider-arrow-btn" id="hero-prev-btn" aria-label="Previous flavor">‹</button>
            <button type="button" class="slider-arrow-btn" id="hero-next-btn" aria-label="Next flavor">›</button>
            <button type="button" class="btn btn-primary" id="hero-add-btn">+ Add Bottle →</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const applyTransform = (extraY = 0, scaleMul = 1) => {
    const rig = document.getElementById('hero-bottle-rig');
    if (!rig) return;
    const sc = (SIZE_SCALE[heroSize] || 0.94) * scaleMul;
    rig.style.transform = `translateY(${extraY.toFixed(1)}px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
  };

  const paintSlide = (idx) => {
    const s = slides[idx] || slides[0];
    heroRoot.style.backgroundColor = s.bgColor || '#f7cf97';
    heroRoot.style.backgroundImage = s.bgGradient || 'none';
    heroRoot.style.setProperty('--hero-bg', s.bgColor || '#f7cf97');
    heroRoot.style.setProperty('--hero-ink', s.inkColor || '#1b1b1b');
    // Dynamic single site-wide accent color synced to active 3D hero bottle!
    document.documentElement.style.setProperty('--site-accent', s.siteAccent || s.labelAccent || '#e06d22');
    if (s.darkHero) {
      heroRoot.style.setProperty('--hero-bar-track', 'rgba(255,244,230,0.28)');
      heroRoot.style.setProperty('--hero-bar-fill', '#f5d39f');
      heroRoot.style.setProperty('--hero-chip-bg', 'rgba(255,244,230,0.16)');
      heroRoot.style.setProperty('--hero-chip-ink', '#fff4e6');
      heroRoot.style.setProperty('--hero-chip-border', 'rgba(255,244,230,0.34)');
    } else {
      heroRoot.style.setProperty('--hero-bar-track', 'rgba(27,27,27,0.22)');
      heroRoot.style.setProperty('--hero-bar-fill', '#1b1b1b');
      heroRoot.style.setProperty('--hero-chip-bg', 'rgba(255,255,255,0.62)');
      heroRoot.style.setProperty('--hero-chip-ink', '#1b1b1b');
      heroRoot.style.setProperty('--hero-chip-border', 'rgba(27,27,27,0.26)');
    }
    document.getElementById('hero-counter').innerHTML = `${pad2(idx + 1)} <span>/ ${pad2(slides.length)}</span>`;
    document.getElementById('hero-split-left').textContent = s.splitLeft || 'BLUE';
    document.getElementById('hero-split-right').textContent = s.splitRight || 'WELL';
    document.getElementById('hero-kicker').textContent = s.kicker || '';
    document.getElementById('hero-subtitle').textContent = s.subtitle || '';
    document.getElementById('hero-wt-pill').textContent = heroSize;
    syncHeroStockUI(s);
    const prod = PRODUCTS.find(p => p.id === Number(s.productId));
    const mergedSlide = (prod && prod.bottlePhoto)
      ? { ...s, bottlePhoto: prod.bottlePhoto }
      : (prod && prod.labelImage && !s.labelImage ? { ...s, labelImage: prod.labelImage } : s);
    document.getElementById('hero-bottle-rig').innerHTML = build3DGlassBottleHTML(mergedSlide);
    heroRoot.querySelectorAll('[data-hero-dot]').forEach((d, i) => d.classList.toggle('active', i === idx));
  };

  const goTo = (nextIdx) => {
    const target = (nextIdx + slides.length) % slides.length;
    if (isTransitioning || target === currentIdx) { restartTimer(); return; }
    isTransitioning = true;
    const dir = (nextIdx > currentIdx || (currentIdx === slides.length - 1 && nextIdx === 0)) ? 1 : -1;
    const sl = document.getElementById('hero-split-left');
    const sr = document.getElementById('hero-split-right');
    const scene = document.getElementById('hero-scene-3d');
    sl.classList.add('out-l');
    sr.classList.add('out-r');
    scene.classList.add('airborne');

    const t0 = performance.now(), dur = 800, startRY = rotY;
    let swapped = false;
    function frame(now) {
      const t = Math.min(1, (now - t0) / dur);
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      rotY = startRY + dir * 360 * ease;
      applyTransform(-Math.sin(t * Math.PI) * 24, 1 + Math.sin(t * Math.PI) * 0.08);
      if (!swapped && t >= 0.48) {
        swapped = true;
        currentIdx = target;
        paintSlide(currentIdx);
        sl.classList.remove('out-l');
        sr.classList.remove('out-r');
      }
      if (t < 1) requestAnimationFrame(frame);
      else { rotY = 0; rotX = -7; applyTransform(0, 1); scene.classList.remove('airborne'); isTransitioning = false; }
    }
    requestAnimationFrame(frame);
    restartTimer();
  };

  const restartTimer = () => {
    if (autoTimer) clearTimeout(autoTimer);
    const delay = Number(STORE_MEDIA_CONFIG.heroAutoSlideMs) || 2800;
    if (autoPlay && !hoverPaused && slides.length > 1) {
      autoTimer = setTimeout(() => goTo(currentIdx + 1), delay);
    }
  };

  const scene = document.getElementById('hero-scene-3d');
  scene.addEventListener('pointerdown', (e) => {
    isDragging = true; dragSX = e.clientX; dragSY = e.clientY; baseRY = rotY; baseRX = rotX;
    hoverPaused = true; clearTimeout(autoTimer); scene.setPointerCapture(e.pointerId);
  });
  scene.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    rotY = baseRY + (e.clientX - dragSX) * 0.75;
    rotX = Math.max(-24, Math.min(18, baseRX - (e.clientY - dragSY) * 0.25));
    applyTransform(0, 1);
  });
  scene.addEventListener('pointerup', () => { isDragging = false; });
  scene.addEventListener('mouseenter', () => { hoverPaused = true; clearTimeout(autoTimer); });
  scene.addEventListener('mouseleave', () => { if (!isDragging) { hoverPaused = false; restartTimer(); } });

  document.getElementById('hero-prev-btn').addEventListener('click', () => goTo(currentIdx - 1));
  document.getElementById('hero-next-btn').addEventListener('click', () => goTo(currentIdx + 1));
  heroRoot.querySelectorAll('[data-hero-dot]').forEach(dot => {
    dot.addEventListener('click', () => goTo(Number(dot.getAttribute('data-hero-dot')) || 0));
  });
  heroRoot.querySelectorAll('[data-hero-size]').forEach(btn => {
    btn.addEventListener('click', () => {
      heroSize = btn.getAttribute('data-hero-size');
      heroRoot.querySelectorAll('[data-hero-size]').forEach(b => b.classList.toggle('active', b === btn));
      const pill = document.getElementById('hero-wt-pill');
      pill.textContent = heroSize;
      pill.classList.add('bump'); setTimeout(() => pill.classList.remove('bump'), 280);
      syncHeroStockUI(slides[currentIdx]);
      applyTransform(0, 1);
    });
  });
  document.getElementById('hero-autoplay-btn').addEventListener('click', () => {
    autoPlay = !autoPlay;
    document.getElementById('hero-autoplay-btn').classList.toggle('paused', !autoPlay);
    document.getElementById('hero-autoplay-lbl').textContent = autoPlay ? 'AUTO-SPIN ON' : 'PAUSED';
    restartTimer();
  });
  document.getElementById('hero-add-btn').addEventListener('click', () => {
    const s = slides[currentIdx];
    const prod = PRODUCTS.find(p => p.id === Number(s.productId));
    if (!prod) return;
    if (!isHeroSizeInStock(s, heroSize)) {
      showToast(`${heroSize} is currently out of stock. Please choose 100g.`);
      return;
    }
    const gr = (prod.grindOptions && prod.grindOptions[0]) ? prod.grindOptions[0].id : 'glass-bottle';
    addToCart(prod.id, heroSize, 1, gr);
    launchFlyToBag(scene, resolveSafeImageUrl(prod.bottlePhoto || s.labelImage || s.src));
  });

  function idleLoop() {
    if (!isDragging && !isTransitioning) {
      floatPhase += 0.022;
      const sway = (autoPlay && !hoverPaused) ? Math.sin(floatPhase * 0.7) * 8 : 0;
      const rig = document.getElementById('hero-bottle-rig');
      if (rig) rig.style.transform = `translateY(${(Math.sin(floatPhase) * 6).toFixed(1)}px) rotateX(${rotX.toFixed(2)}deg) rotateY(${(rotY + sway).toFixed(2)}deg) scale(${(SIZE_SCALE[heroSize] || 0.94).toFixed(3)})`;
    }
    requestAnimationFrame(idleLoop);
  }

  paintSlide(0);
  restartTimer();
  idleLoop();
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
      if (timer) { clearInterval(timer); timer = null; }
      const delay = Number(STORE_MEDIA_CONFIG.storyAutoSlideMs) || 0;
      if (delay > 0 && slides.length > 1 && !(typeof document !== 'undefined' && document.hidden)) {
        timer = setInterval(() => {
          if (typeof document !== 'undefined' && document.hidden) return;
          idx = (idx + 1) % slides.length;
          draw();
        }, delay);
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          if (timer) { clearInterval(timer); timer = null; }
        } else {
          resetTimer();
        }
      });
    }

    container.addEventListener('mouseenter', () => { if (timer) clearInterval(timer); });
    container.addEventListener('mouseleave', resetTimer);

    draw();
    resetTimer();
  });
}

function setupActiveNavSwitchMicroInteraction() {
  // Guarantees ONLY ONE link can ever be highlighted at a time in desktop nav & mobile drawer
  // and plays a smooth micro-interaction pill transition when clicked!
  const bindSingleActive = (selector) => {
    const links = Array.from(document.querySelectorAll(selector));
    if (!links.length) return;
    // De-duplicate any accidental double `.active` classes on initial page load
    let foundFirst = false;
    links.forEach(a => {
      if (a.classList.contains('active')) {
        if (foundFirst) a.classList.remove('active');
        else foundFirst = true;
      }
    });
    links.forEach(a => {
      a.addEventListener('click', () => {
        links.forEach(el => el.classList.remove('active'));
        a.classList.add('active');
      });
    });
  };
  bindSingleActive('.nav-links a');
  bindSingleActive('.mobile-nav-links a');
}

function setupScrollSpyNav() {
  const navLinks = Array.from(document.querySelectorAll('.nav-links a'));
  if (!navLinks.length) return;
  const sectionMap = [
    { id: 'hero-slider-root', href: 'index.html' },
    { id: 'lineup', href: '#lineup' },
    { id: 'sizes', href: '#lineup' },
    { id: 'craft', href: '#craft' },
    { id: 'our-story', href: '#our-story' },
    { id: 'faq', href: '#faq' }
  ].map(entry => ({ ...entry, el: document.getElementById(entry.id) })).filter(x => x.el);

  if (sectionMap.length < 2) return;

  const setActive = (targetHref) => {
    navLinks.forEach(a => {
      const h = a.getAttribute('href');
      a.classList.toggle('active', h === targetHref);
    });
  };

  let ticking = false;
  const update = () => {
    ticking = false;
    const scrollPos = window.scrollY + window.innerHeight * 0.34;
    let activeHref = 'index.html';
    for (const s of sectionMap) {
      if (s.el.offsetTop <= scrollPos) activeHref = s.href;
    }
    setActive(activeHref);
  };

  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });
  update();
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
    const vInStock = currentVariant.inStock !== false;
    const pillsHTML = product.variants.map(v => {
      const oos = v.inStock === false;
      return `
      <button type="button" class="variant-pill ${v.weight === currentVariant.weight ? 'active' : ''} ${oos ? 'out-of-stock' : ''}" data-weight="${v.weight}">
        ${escapeHtml(v.label)} (₹${Number(v.price).toLocaleString('en-IN')})${oos ? ' • Out of Stock' : ''}
      </button>`;
    }).join('');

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
          <div class="detail-main-img" style="background:${escapeHtml(product.cardBg || '#fbf0df')}; display:flex; align-items:center; justify-content:center; padding:2rem 1rem;">
            ${buildMiniGlassBottleHTML(product, currentVariant.weight, 1.45)}
          </div>
        </div>

        <div class="detail-info">
          <div class="detail-header-meta">
            <span class="category">${escapeHtml(product.categoryLabel)}</span>
            <h1 style="font-size: clamp(1.75rem, 3.5vw, 2.3rem); margin: 0.25rem 0;">${escapeHtml(product.name)}</h1>
            <div class="detail-meta-badges">
              ${product.roastOrGrade ? `<span class="meta-spec-badge">🔥 ${escapeHtml(product.roastOrGrade)}</span>` : ''}
              ${product.origin ? `<span class="meta-spec-badge">📍 ${escapeHtml(product.origin)}</span>` : ''}
            </div>
          </div>

          <p style="font-size: 1.02rem; color: var(--text-muted); margin-bottom: 1.4rem;">
            ${escapeHtml(product.description)}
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
              <button type="button" class="btn btn-primary" id="add-to-cart-action" ${vInStock ? '' : 'disabled style="opacity:0.55;cursor:not-allowed;"'}>
                ${vInStock ? `Add to Bag • <span id="btn-total-display">₹${(currentVariant.price * qty).toLocaleString('en-IN')}</span>` : 'Out of Stock'}
              </button>
              <button type="button" class="btn btn-forest" id="buy-now-action" ${vInStock ? '' : 'disabled style="opacity:0.55;cursor:not-allowed;"'}>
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
let _otpCountdownTimer = null;
let checkoutDraftState = {
  name: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  paymentMethod: 'whatsapp_order',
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
    paymentMethod: checkoutDraftState.paymentMethod || 'whatsapp_order',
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
  // Online payment gateway is turned OFF; always use WhatsApp ordering flow
  if (checkoutDraftState.paymentMethod !== 'whatsapp_order' && checkoutDraftState.paymentMethod !== 'prepaid_upi') {
    checkoutDraftState.paymentMethod = 'whatsapp_order';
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

  // Bug fix: re-validate promo minimum subtotal every render so removing items clears invalid promos
  let discount = 0;
  const maxPromoCap = (typeof MAX_PROMO_DISCOUNT !== 'undefined' && Number.isFinite(Number(MAX_PROMO_DISCOUNT)) && Number(MAX_PROMO_DISCOUNT) > 0)
    ? Number(MAX_PROMO_DISCOUNT)
    : 1000;
  if (appliedPromo) {
    const promoVal = Number(appliedPromo.value);
    const validType = appliedPromo.type === 'percent' || appliedPromo.type === 'flat';
    if (subtotal < 500) {
      showToast(`Offer '${appliedPromo.code}' removed — minimum order ₹500 required.`);
      appliedPromo = null;
    } else if (!validType || !Number.isFinite(promoVal) || promoVal <= 0) {
      showToast(`Offer '${appliedPromo.code}' is misconfigured and was removed.`);
      appliedPromo = null;
    } else if (appliedPromo.type === 'percent') {
      const safePct = Math.min(100, Math.max(0, promoVal));
      discount = Math.min(maxPromoCap, Math.round((subtotal * safePct) / 100));
    } else if (appliedPromo.type === 'flat') {
      discount = Math.min(maxPromoCap, promoVal, subtotal);
    }
  }

  const grandTotal = Math.max(0, (subtotal + shippingFee) - discount);

  // Remove dead online gateway check and keep checkout smooth for WhatsApp
  const cartItemsHTML = cart.map((item, idx) => `
    <div class="cart-item">
      <div class="cart-item-img">
        <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}">
      </div>
      <div class="cart-item-info">
        <h4><a href="product.html?id=${encodeURIComponent(item.id)}">${escapeHtml(item.name)}</a></h4>
        <div class="cart-item-variant">
          Pack: <strong>${escapeHtml(item.weight)}</strong>
          ${item.grindLabel ? ` • Grind: <strong>${escapeHtml(item.grindLabel)}</strong>` : ''}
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
  const lockedUpiId = (typeof OFFICIAL_STORE_IDENTITY !== 'undefined' && OFFICIAL_STORE_IDENTITY.upiId)
    ? OFFICIAL_STORE_IDENTITY.upiId
    : (STORE_CONFIG.upiId || '');
  const upiUri = lockedUpiId
    ? `upi://pay?pa=${encodeURIComponent(lockedUpiId)}&pn=${encodeURIComponent(STORE_CONFIG.name)}&am=${grandTotal}&cu=INR`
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
            <span>Offer Discount (${escapeHtml(appliedPromo.code)})</span>
            <span>- ₹${discount.toLocaleString('en-IN')}</span>
          </div>
        ` : ''}

        <div class="summary-row total-row">
          <span>Total Amount</span>
          <span>₹${grandTotal.toLocaleString('en-IN')}</span>
        </div>

        <div class="coupon-box">
          <input type="text" id="coupon-input" placeholder="Enter approved offer code" value="${appliedPromo ? escapeHtml(appliedPromo.code) : ''}" aria-label="Offer code">
          <button type="button" class="btn btn-outline" id="apply-coupon-btn" style="min-height:44px; padding: 0.5rem 1rem;">Apply</button>
        </div>

        <form id="checkout-form" class="checkout-form">
          <h4 style="margin-bottom: 0.75rem; color: var(--espresso);">1. Order via WhatsApp</h4>
          <div class="whatsapp-notice-banner">
            <span style="font-size:1.25rem;" aria-hidden="true">💬</span>
            <div>
              <strong>Direct WhatsApp Ordering Active</strong>
              <p style="margin-top:0.15rem;">Online payment gateway is turned off. Submit your details below to generate a verified order message and confirm fresh stock &amp; payment directly on WhatsApp.</p>
            </div>
          </div>

          <div class="payment-methods" role="radiogroup" aria-label="Order method">
            <div class="payment-tile ${checkoutDraftState.paymentMethod === 'whatsapp_order' ? 'active' : ''}" data-select-payment="whatsapp_order">
              <div>
                <strong>Order on WhatsApp (Confirm Stock First)</strong>
                <p style="font-size:0.78rem; color:var(--text-muted); margin-top:0.15rem;">Send your verified cart to Bluewell Ventures on WhatsApp and pay after stock confirmation.</p>
              </div>
              <span class="payment-status-pill ${checkoutDraftState.paymentMethod === 'whatsapp_order' ? 'pill-success' : ''}">
                ${checkoutDraftState.paymentMethod === 'whatsapp_order' ? 'Selected' : 'Select'}
              </span>
            </div>

            <div class="payment-tile ${checkoutDraftState.paymentMethod === 'prepaid_upi' ? 'active' : ''}" data-select-payment="prepaid_upi">
              <div>
                <strong>Direct UPI + WhatsApp Confirmation (Optional)</strong>
                <p style="font-size:0.78rem; color:var(--text-muted); margin-top:0.15rem;">View UPI ID / QR, optionally enter your 12-digit UTR, then send on WhatsApp.</p>
              </div>
              <span class="payment-status-pill ${checkoutDraftState.paymentMethod === 'prepaid_upi' ? 'pill-success' : ''}">
                ${checkoutDraftState.paymentMethod === 'prepaid_upi' ? 'Selected' : 'Select'}
              </span>
            </div>
          </div>

          <h4 style="margin: 1.25rem 0 0.85rem; color: var(--espresso);">2. Delivery &amp; Contact Details</h4>

          <div class="form-row-grid">
            <div class="form-group">
              <label for="cust-name">Full Name *</label>
              <input type="text" id="cust-name" class="form-control" required placeholder="Your full name" autocomplete="name" value="${escapeHtml(checkoutDraftState.name)}">
            </div>
            <div class="form-group">
              <label for="cust-email">Email Address (Optional)</label>
              <input type="email" id="cust-email" class="form-control" placeholder="you@example.com" autocomplete="email" value="${escapeHtml(checkoutDraftState.email || '')}">
            </div>
          </div>

          <div class="form-group">
            <label for="cust-phone">10-Digit WhatsApp Number *</label>
            <input type="tel" id="cust-phone" class="form-control" required inputmode="tel" placeholder="e.g. 9876543210 (+91 auto-removed)" title="Enter or paste your 10-digit Indian mobile number (+91 is removed automatically)" autocomplete="tel" value="${escapeHtml(normalizeIndianPhone(checkoutDraftState.phone))}">
          </div>

          ${(STORE_CONFIG.whatsappPaymentEnabled && typeof window.BluewellBackend !== 'undefined') ? (() => {
            const otpSess = window.BluewellBackend.getOtpSession ? window.BluewellBackend.getOtpSession() : null;
            const cleanDraftPhone = String(checkoutDraftState.phone || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
            const activeForPhone = otpSess && otpSess.phone === cleanDraftPhone && Date.now() <= otpSess.expiresAt;
            const remSec = activeForPhone ? Math.max(0, Math.ceil((otpSess.expiresAt - Date.now()) / 1000)) : 0;
            const isExpired = otpSess && otpSess.phone === cleanDraftPhone && Date.now() > otpSess.expiresAt;
            return `
              <div class="otp-onscreen-box" style="background:#FFF8E7; border:1.5px solid #E3C07B; border-radius:12px; padding:0.85rem 1rem; margin-bottom:1rem;">
                <p style="margin:0 0 0.45rem; font-size:0.8rem; color:#5C4018; font-weight:700;">
                  📌 Note: Your OTP will be generated directly on this screen below — please watch this box after clicking Generate On-Screen OTP. Valid for 1 minute (click Resend OTP if it expires).
                </p>
                <div style="display:flex; flex-wrap:wrap; gap:0.5rem; align-items:center;">
                  <button type="button" class="btn btn-outline" id="send-whatsapp-otp-btn" style="min-height:38px; padding:0.35rem 0.85rem; font-size:0.8rem;">
                    ${(activeForPhone || isExpired) ? '↻ Resend OTP' : 'Generate On-Screen OTP'}
                  </button>
                  <input type="text" id="whatsapp-otp-input" class="form-control" maxlength="6" placeholder="6-digit OTP" value="${escapeHtml(checkoutDraftState.otpCodeInput || '')}" style="max-width:130px; min-height:38px; font-size:0.88rem; letter-spacing:0.12em; font-weight:700; text-align:center; color:#1B1B1B; background:#FFFFFF;">
                  <button type="button" class="btn btn-primary" id="verify-whatsapp-otp-btn" style="min-height:38px; padding:0.35rem 0.9rem; font-size:0.8rem;">Verify OTP</button>
                </div>
                ${activeForPhone ? (otpSess.verified
                  ? `<div style="margin-top:0.55rem; font-size:0.82rem; font-weight:800; color:#1B7F44;">✓ WhatsApp number +91 ${escapeHtml(otpSess.phone)} verified!</div>`
                  : `<div id="onscreen-otp-readout" style="margin-top:0.55rem; background:#1B1B1B; color:#F5D39F; border-radius:8px; padding:0.5rem 0.75rem; font-size:0.88rem; font-weight:800; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.4rem;">
                       <span>Your On-Screen OTP: <code style="font-size:1.15rem; letter-spacing:0.18em; color:#FFFFFF;">${escapeHtml(otpSess.code)}</code></span>
                       <span id="onscreen-otp-timer" style="font-size:0.74rem; color:#D8C8AE;">Valid for ${remSec}s • Click Verify OTP</span>
                     </div>`) : (isExpired ? `<div style="margin-top:0.5rem; font-size:0.8rem; font-weight:700; color:#B42318;">OTP expired. Click <strong>Resend OTP</strong> to generate a new code.</div>` : '')}
              </div>
            `;
          })() : ''}

          <div class="form-group">
            <label for="cust-address">Street Address &amp; Landmark *</label>
            <textarea id="cust-address" class="form-control" rows="2" required placeholder="House/flat no., building, street, landmark" autocomplete="street-address">${escapeHtml(checkoutDraftState.address)}</textarea>
          </div>

          <div class="form-row-grid">
            <div class="form-group">
              <label for="cust-city">City / Town *</label>
              <input type="text" id="cust-city" class="form-control" required placeholder="Your city" autocomplete="address-level2" value="${escapeHtml(checkoutDraftState.city)}">
            </div>
            <div class="form-group">
              <label for="cust-state">State *</label>
              <input type="text" id="cust-state" class="form-control" required placeholder="e.g. Haryana, Karnataka" autocomplete="address-level1" value="${escapeHtml(checkoutDraftState.state || '')}">
            </div>
          </div>

          <div class="form-group">
            <label for="cust-pincode">Delivery PIN Code * (India Post Verified)</label>
            <div style="display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
              <input type="text" id="cust-pincode" class="form-control" required inputmode="numeric" maxlength="6" placeholder="6-digit PIN code" pattern="[1-9][0-9]{5}" title="Enter a valid 6-digit Indian PIN code" autocomplete="postal-code" value="${escapeHtml(checkoutDraftState.pincode)}" style="flex:1; min-width:150px;">
              <button type="button" class="btn btn-outline" id="verify-pincode-btn" style="min-height:44px; padding:0.4rem 0.95rem; font-size:0.82rem; white-space:nowrap;">Verify PIN</button>
            </div>
            <div id="pincode-verify-status" role="status" aria-live="polite" style="margin-top:0.45rem; font-size:0.82rem; font-weight:700; display:none;"></div>
          </div>

          ${checkoutDraftState.paymentMethod === 'prepaid_upi' ? `
            <div class="upi-details-box" id="upi-display-area">
              <strong>Direct Merchant UPI &amp; QR Payment (0% Fee)</strong>
              <p class="upi-id-line">
                <span>Merchant UPI ID:</span>
                <code id="merchant-upi-code">${escapeHtml(STORE_CONFIG.upiId || 'Share on WhatsApp')}</code>
                ${STORE_CONFIG.upiId ? `<button type="button" id="copy-upi-btn" class="btn btn-outline" style="min-height:28px; padding:0.15rem 0.55rem; font-size:0.72rem;">Copy UPI ID</button>` : ''}
              </p>

              ${grandTotal > 2000 ? `
                <div style="background:#FFF3CD; color:#856404; border:1px solid #FFEEBA; padding:0.55rem 0.75rem; border-radius:8px; font-size:0.76rem; margin:0.65rem 0; text-align:left;">
                  <strong>⚠️ Order Above ₹2,000 (NPCI Gallery QR Rule):</strong> Mobile UPI apps cap "Scan from Photo Gallery" at ₹2,000. For ₹${grandTotal.toLocaleString('en-IN')}, tap <strong>Pay via UPI App</strong> below or copy our UPI ID directly into GPay/PhonePe.
                </div>
              ` : ''}

              <div class="qr-placeholder" aria-label="UPI QR code">
                ${STORE_CONFIG.upiQrImage
                  ? `<img src="${escapeHtml(resolveSafeImageUrl(STORE_CONFIG.upiQrImage, 'assets/bluewell-upi-qr.svg'))}" alt="Bluewell Ventures Merchant UPI QR Code">`
                  : `<span>UPI QR not configured</span>`}
              </div>

              ${upiUri ? `
                <div style="display:flex; justify-content:center; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.65rem;">
                  <a href="${escapeHtml(upiUri)}" class="btn btn-forest" style="min-height:38px; padding:0.35rem 1rem; font-size:0.82rem;">
                    📱 Pay ₹${grandTotal.toLocaleString("en-IN")} via UPI App
                  </a>
                </div>
              ` : ''}

              <div style="text-align:left; margin-top:0.5rem;">
                <label for="cust-utr" style="display:block; font-size:0.78rem; font-weight:700; color:var(--espresso); margin-bottom:0.25rem;">
                  12-Digit UPI UTR / Reference No. (Optional — leave blank if paying after WhatsApp confirmation):
                </label>
                <input type="text" id="cust-utr" class="form-control" pattern="[0-9]{12}" maxlength="12" placeholder="12-digit UPI UTR (e.g. 429112345678)" value="${escapeHtml(checkoutDraftState.utr || '')}" style="min-height:40px; font-size:0.85rem;">
              </div>
              <p style="font-size:0.74rem; color:var(--text-muted); margin:0.5rem 0 0;">Every order includes a checksum verified against bank UTR records before dispatch.</p>
            </div>
          ` : ''}

          <label class="consent-box" for="cust-consent">
            <input type="checkbox" id="cust-consent" required ${checkoutDraftState.consent ? 'checked' : ''}>
            <span>I agree to the <a href="terms-and-conditions.html" target="_blank" rel="noopener noreferrer" style="text-decoration:underline; color:var(--accent); font-weight:700;">Terms &amp; Conditions</a> and consent to Bluewell Ventures (${escapeHtml(STORE_CONFIG.supportEmail || 'support@bluewellventures.in')}) processing my order details per our <a href="privacy-policy.html" target="_blank" rel="noopener noreferrer" style="text-decoration:underline; color:var(--accent); font-weight:700;">Privacy Policy</a>.</span>
          </label>

          <button type="submit" class="btn btn-whatsapp btn-block" style="min-height: 52px; font-size: 1.02rem;">
            💬 Prepare WhatsApp Order (₹${grandTotal.toLocaleString('en-IN')}) →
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

  const pinInputEl = document.getElementById('cust-pincode');
  const cityInputEl = document.getElementById('cust-city');
  const stateInputEl = document.getElementById('cust-state');
  const pinVerifyBtn = document.getElementById('verify-pincode-btn');
  const pinStatusEl = document.getElementById('pincode-verify-status');
  let _pinDebounceTimer = null;

  const renderPinStatus = (res) => {
    if (!pinStatusEl || !res) return;
    pinStatusEl.style.display = 'block';
    pinStatusEl.innerHTML = '';
    const msgSpan = document.createElement('span');
    msgSpan.textContent = res.message || '';
    if (res.ok && res.code === 'MATCH') {
      pinStatusEl.style.color = '#1B7F44';
    } else if (res.ok && res.code === 'OFFLINE_FALLBACK') {
      pinStatusEl.style.color = '#8A5A12';
    } else {
      pinStatusEl.style.color = '#B42318';
    }
    pinStatusEl.appendChild(msgSpan);

    // Safe 1-click "Use Official Match" autofix button (uses textContent & .value — zero XSS!)
    if (!res.ok && res.suggestion && res.suggestion.city && res.suggestion.state) {
      const fixBtn = document.createElement('button');
      fixBtn.type = 'button';
      fixBtn.className = 'btn btn-outline';
      fixBtn.style.cssText = 'margin-left:0.5rem; margin-top:0.35rem; min-height:28px; padding:0.15rem 0.6rem; font-size:0.74rem;';
      fixBtn.textContent = `Use ${res.suggestion.city}, ${res.suggestion.state}`;
      fixBtn.addEventListener('click', () => {
        if (cityInputEl) cityInputEl.value = res.suggestion.city;
        if (stateInputEl) stateInputEl.value = res.suggestion.state;
        captureCheckoutDraftState();
        runPinCheck();
      });
      pinStatusEl.appendChild(fixBtn);
    }
  };

  const runPinCheck = async () => {
    if (!pinInputEl || !window.BluewellPinVerifier) return null;
    const clean = window.BluewellPinVerifier.cleanPin(pinInputEl.value);
    if (pinInputEl.value !== clean) pinInputEl.value = clean;
    if (!clean) {
      if (pinStatusEl) pinStatusEl.style.display = 'none';
      return null;
    }
    if (pinStatusEl) {
      pinStatusEl.style.display = 'block';
      pinStatusEl.style.color = '#5A524A';
      pinStatusEl.textContent = 'Checking India Post PIN records...';
    }
    const res = await window.BluewellPinVerifier.verifyPinWithCityState(
      clean,
      cityInputEl ? cityInputEl.value : '',
      stateInputEl ? stateInputEl.value : ''
    );
    renderPinStatus(res);
    return res;
  };

  if (pinVerifyBtn) pinVerifyBtn.addEventListener('click', runPinCheck);
  if (pinInputEl) {
    pinInputEl.addEventListener('input', () => {
      const clean = window.BluewellPinVerifier ? window.BluewellPinVerifier.cleanPin(pinInputEl.value).slice(0, 6) : pinInputEl.value;
      if (pinInputEl.value !== clean) pinInputEl.value = clean;
      if (_pinDebounceTimer) clearTimeout(_pinDebounceTimer);
      if (clean.length === 6) {
        _pinDebounceTimer = setTimeout(runPinCheck, 450);
      } else if (pinStatusEl) {
        pinStatusEl.style.display = 'none';
      }
    });
  }
  [cityInputEl, stateInputEl].forEach((el) => {
    if (!el) return;
    el.addEventListener('change', () => {
      if (pinInputEl && pinInputEl.value.length === 6) runPinCheck();
    });
  });

  const phoneFieldEl = document.getElementById('cust-phone');
  if (phoneFieldEl) {
    const cleanPhoneField = () => {
      const normalized = normalizeIndianPhone(phoneFieldEl.value);
      if (phoneFieldEl.value !== normalized) phoneFieldEl.value = normalized;
      checkoutDraftState.phone = normalized;
    };
    phoneFieldEl.addEventListener('input', cleanPhoneField);
    phoneFieldEl.addEventListener('change', cleanPhoneField);
    phoneFieldEl.addEventListener('paste', () => setTimeout(cleanPhoneField, 0));
  }

  const sendOtpBtn = document.getElementById('send-whatsapp-otp-btn');
  if (sendOtpBtn) {
    sendOtpBtn.addEventListener('click', () => {
      captureCheckoutDraftState();
      const cleanedInput = normalizeIndianPhone(document.getElementById('cust-phone').value);
      document.getElementById('cust-phone').value = cleanedInput;
      const res = window.BluewellBackend.requestWhatsAppOtp(cleanedInput);
      if (!res.ok) {
        showToast(res.error);
        return;
      }
      checkoutDraftState.phone = res.phone;
      checkoutDraftState.otpCodeInput = '';
      renderCartPage();
      const otpInputEl = document.getElementById('whatsapp-otp-input');
      if (otpInputEl) { otpInputEl.value = ''; otpInputEl.focus(); }
      showToast(`WhatsApp OTP for +91 ${res.phone}: ${res.code} — Type it manually into the OTP box (valid 1 minute).`, 20000);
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
      if (_otpCountdownTimer) { clearInterval(_otpCountdownTimer); _otpCountdownTimer = null; }
      showToast(`✓ WhatsApp number +91 ${res.phone} verified!`);
      renderCartPage();
    });
  }

  // Live 1-second OTP countdown ticker (clears previous timer to prevent leaks)
  if (_otpCountdownTimer) { clearInterval(_otpCountdownTimer); _otpCountdownTimer = null; }
  const otpTimerEl = document.getElementById('onscreen-otp-timer');
  if (otpTimerEl && window.BluewellBackend && typeof window.BluewellBackend.getOtpSession === 'function') {
    const updateOtpClock = () => {
      const liveEl = document.getElementById('onscreen-otp-timer');
      const liveSess = window.BluewellBackend.getOtpSession();
      if (!liveEl || !liveSess || liveSess.verified) {
        if (_otpCountdownTimer) { clearInterval(_otpCountdownTimer); _otpCountdownTimer = null; }
        return;
      }
      const rem = Math.max(0, Math.ceil((liveSess.expiresAt - Date.now()) / 1000));
      if (rem <= 0) {
        const readout = document.getElementById('onscreen-otp-readout');
        if (readout) {
          readout.style.background = '#FDECEC';
          readout.style.color = '#7B1818';
          readout.textContent = 'OTP expired after 1 minute — click Resend OTP for a new code.';
        }
        if (_otpCountdownTimer) { clearInterval(_otpCountdownTimer); _otpCountdownTimer = null; }
      } else {
        liveEl.textContent = `Valid for ${rem}s • Click Verify OTP`;
      }
    };
    _otpCountdownTimer = setInterval(updateOtpClock, 1000);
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
    const hasPromo = typeof PROMO_CODES === 'object' && PROMO_CODES !== null && Object.prototype.hasOwnProperty.call(PROMO_CODES, code);
    const promoDef = hasPromo ? PROMO_CODES[code] : null;
    const validPromo = promoDef && (promoDef.type === 'percent' || promoDef.type === 'flat') && Number.isFinite(Number(promoDef.value)) && Number(promoDef.value) > 0;
    if (validPromo) {
      appliedPromo = { ...promoDef, value: Number(promoDef.value), code: code };
      showToast(`Offer '${code}' applied: ${appliedPromo.desc || 'Discount applied'}`);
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
          ? `<span style="color:var(--success); font-weight:700;">🚚 ${escapeHtml(res.courierName)}: Est. ${escapeHtml(res.etd)} (${escapeHtml(res.weightKg)} kg from ${escapeHtml(res.pickupPincode)})</span>`
          : `<span style="color:#9E2A2B; font-weight:700;">${escapeHtml(res.error)}</span>`;
      }
    });
  }

  document.getElementById('checkout-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('cust-name').value.trim();
    const email = (document.getElementById('cust-email') || {}).value ? document.getElementById('cust-email').value.trim() : '';
    const rawPhone = normalizeIndianPhone(document.getElementById('cust-phone').value);
    document.getElementById('cust-phone').value = rawPhone;
    const address = document.getElementById('cust-address').value.trim();
    const city = document.getElementById('cust-city').value.trim();
    const state = (document.getElementById('cust-state') || {}).value ? document.getElementById('cust-state').value.trim() : '';
    const pincode = document.getElementById('cust-pincode').value.trim();
    const utrVal = (document.getElementById('cust-utr') || {}).value ? document.getElementById('cust-utr').value.trim() : '';
    const consentAccepted = document.getElementById('cust-consent').checked;

    if (!/^[6-9]\d{9}$/.test(rawPhone)) {
      showToast('Please enter a valid 10-digit Indian WhatsApp number.');
      return;
    }
    if (!/^[1-9]\d{5}$/.test(pincode)) {
      showToast('Please enter a valid 6-digit Indian PIN code.');
      return;
    }
    // Live India Post PIN ↔ City ↔ State verification (with offline postal-circle fallback!)
    if (window.BluewellPinVerifier && typeof window.BluewellPinVerifier.verifyPinWithCityState === 'function') {
      const pinCheck = await window.BluewellPinVerifier.verifyPinWithCityState(pincode, city, state);
      renderPinStatus(pinCheck);
      if (!pinCheck.ok) {
        showToast(pinCheck.message || 'PIN code does not match the entered City/State.', 8000);
        if (pinInputEl) pinInputEl.focus();
        return;
      }
    }
    if (utrVal && !/^\d{12}$/.test(utrVal)) {
      showToast('UPI UTR / Reference number must be exactly 12 digits.');
      return;
    }

    if (STORE_CONFIG.whatsappPaymentEnabled && STORE_CONFIG.whatsappOtpEnabled && !window.BluewellBackend.isPhoneOtpVerified(rawPhone)) {
      showToast('Please generate and manually enter the 6-digit OTP to verify your WhatsApp number before preparing your order.', 8000);
      const otpInputEl = document.getElementById('whatsapp-otp-input');
      if (otpInputEl) otpInputEl.focus();
      return;
    }

    const otpSess = window.BluewellBackend.getOtpSession ? window.BluewellBackend.getOtpSession() : null;
    const verificationRef = utrVal
      ? `UTR_${utrVal}`
      : (otpSess && otpSess.verified && otpSess.verificationToken ? otpSess.verificationToken : 'CONFIRM_ON_WHATSAPP');

    const orderPayload = window.BluewellBackend.buildOrderRequestPayload({
      customer: { name, email, phone: rawPhone, address, city, state, pincode, consentAccepted },
      cart,
      discountCode: appliedPromo ? appliedPromo.code : null,
      discountAmount: discount,
      paymentPreference: checkoutDraftState.paymentMethod,
      utrOrOtp: verificationRef
    });

    if (!orderPayload.items.length || orderPayload.subtotal <= 0) {
      showToast('Your bag contains no valid items. Please add a bottle and try again.');
      renderCartPage();
      return;
    }

    const whatsappMessage = window.BluewellBackend.buildWhatsAppOrderMessage(orderPayload);
    const whatsappUrl = window.BluewellBackend.getWhatsAppOrderUrl(orderPayload);

    // Save cart backup & local order log BEFORE clearing cart
    window.BluewellBackend.saveOrderAndCartBackup({
      ...orderPayload,
      whatsappMessage
    }, cart);

    localStorage.removeItem(CART_STORAGE_KEY);
    appliedPromo = null;
    updateCartBadge();

    const supportEmail = STORE_CONFIG.supportEmail || 'support@bluewellventures.in';
    const hasConfiguredNumber = /^\d{10,15}$/.test(String(STORE_CONFIG.whatsappNumber || '').replace(/\D/g, ''));

    container.innerHTML = `
      <div style="text-align: center; padding: clamp(2rem, 4vw, 3.25rem) 1.5rem; background: var(--surface); border-radius: var(--radius-lg); border: 1.5px solid var(--border-strong); max-width: 680px; margin: 0 auto; box-shadow: var(--shadow-md);">
        <div style="font-size: 3.2rem; margin-bottom: 0.75rem;">💬</div>
        <h2 style="font-family:var(--font-display); font-weight:400; font-size:2rem; color: var(--ink);">Your WhatsApp Order is Ready!</h2>
        <p style="margin: 0.65rem 0 0.35rem; font-size: 0.96rem;">Order Ref: <strong>#${escapeHtml(orderPayload.idempotencyKey)}</strong></p>
        <p style="margin: 0 0 1.25rem; font-size: 0.84rem; color: var(--success); font-weight: 700;">
          Checksum: <code>${escapeHtml(orderPayload.orderSignature)}</code> • Total: ₹${Number(orderPayload.grandTotal).toLocaleString('en-IN')}
        </p>

        <div style="text-align:left; background:#E8F5E9; border:1.5px solid #2B9355; border-radius:14px; padding:0.9rem 1.05rem; margin-bottom:1.1rem; font-size:0.88rem; color:#134D2B; line-height:1.6;">
          <strong>How to complete your order (2 quick steps):</strong>
          <ol style="margin:0.35rem 0 0 1.2rem; padding:0;">
            <li>Click <strong>Send Order on WhatsApp</strong> below — WhatsApp will open with your message pre-filled to <strong>${escapeHtml(STORE_CONFIG.whatsappDisplay || '+91 96257 15724')}</strong>.</li>
            <li>Press <strong>Send</strong> inside WhatsApp to send this message to the owner. We will confirm fresh stock, payment details, and process your order directly in chat!</li>
          </ol>
        </div>

        <div style="display:flex; justify-content:center; gap:0.7rem; flex-wrap:wrap; margin-bottom:1.25rem;">
          <a href="${escapeHtml(whatsappUrl)}" target="_blank" rel="noopener" class="btn btn-whatsapp" style="min-height:50px; padding:0.75rem 1.5rem; font-size:0.98rem;">
            ${hasConfiguredNumber ? 'Send Order on WhatsApp →' : 'Open WhatsApp & Pick Contact →'}
          </a>
          <button type="button" class="btn btn-outline" id="copy-wa-order-btn" style="min-height:50px;">
            📋 Copy Order Message
          </button>
        </div>

        ${!hasConfiguredNumber ? `
          <p style="font-size:0.8rem; color:#856404; background:#FFF3CD; border:1px solid #FFEEBA; border-radius:10px; padding:0.6rem 0.85rem; margin-bottom:1rem;">
            Store WhatsApp number isn't configured yet — copy the message below or tap the button above to choose the recipient in WhatsApp. You can also email it to <strong>${escapeHtml(supportEmail)}</strong>.
          </p>
        ` : ''}

        <div style="text-align:left; font-size:0.78rem; font-weight:800; letter-spacing:0.06em; text-transform:uppercase; color:var(--text-muted); margin-bottom:0.35rem;">
          Your Order Message Preview (Send this on WhatsApp to the owner):
        </div>
        <pre id="wa-order-preview" style="text-align:left; white-space:pre-wrap; word-break:break-word; background:var(--bg); border:1px solid var(--border); border-radius:14px; padding:1rem; font-size:0.8rem; line-height:1.5; max-height:240px; overflow-y:auto; margin-bottom:1.25rem;">${escapeHtml(whatsappMessage)}</pre>

        <p style="font-size:0.84rem; color:var(--text-muted); margin-bottom:1.25rem;">
          Need help? Email <a href="mailto:${escapeHtml(supportEmail)}" style="color:var(--accent); font-weight:700; text-decoration:underline;">${escapeHtml(supportEmail)}</a>.
        </p>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem; margin-top:0.5rem;">
          <button type="button" class="btn btn-outline" id="restore-submitted-bag-btn">
            ↩ Restore Bag &amp; Edit
          </button>
          <a href="shop.html" class="btn btn-primary">
            Continue Shopping
          </a>
        </div>
      </div>
    `;

    // Jump straight to the top of the confirmation screen on mobile & desktop (prevents landing on About/footer!)
    if (typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    if (typeof container.scrollIntoView === 'function') {
      container.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    const copyOrderBtn = document.getElementById('copy-wa-order-btn');
    if (copyOrderBtn) {
      copyOrderBtn.addEventListener('click', async () => {
        try {
          if (navigator.clipboard) {
            await navigator.clipboard.writeText(whatsappMessage);
          }
          showToast('Order message copied! Paste it into WhatsApp.');
        } catch (err) {
          showToast('Select the message box to copy manually.');
        }
      });
    }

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
      const sizesSummary = (p.variants || []).map(v => `${escapeHtml(v.weight)}: ₹${Number(v.price) || 0}`).join(' | ');
      return `
        <tr>
          <td style="width:72px;">
            <img src="${escapeHtml(resolveSafeImageUrl(p.image))}" alt="${escapeHtml(p.name)}" style="width:56px; height:56px; object-fit:cover; border-radius:8px; border:1px solid var(--border);">
          </td>
          <td>
            <strong>${escapeHtml(p.name)}</strong>
            <div style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(p.categoryLabel)} • ${escapeHtml(p.roastOrGrade || '')}</div>
          </td>
          <td style="font-size:0.82rem;">${sizesSummary}</td>
          <td>
            <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
              <button type="button" class="btn btn-outline" data-admin-edit="${Number(p.id) || 0}" style="min-height:36px; padding:0.35rem 0.8rem; font-size:0.8rem;">Edit / Change Image</button>
              <button type="button" class="btn btn-danger" data-admin-delete="${Number(p.id) || 0}" style="min-height:36px; padding:0.35rem 0.8rem; font-size:0.8rem;">Delete</button>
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
          <h3 style="font-size:1.2rem; word-break:break-all;">${escapeHtml(STORE_CONFIG.customDomain || 'bluewellventures.in')}</h3>
          <p style="font-size:0.82rem; color:var(--text-muted); margin-top:0.3rem;">Email: <strong>${escapeHtml(STORE_CONFIG.supportEmail)}</strong></p>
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
                <label for="cfg-email">Customer Support Email (Locked in source)</label>
                <input type="email" id="cfg-email" class="form-control" value="${escapeHtml(STORE_CONFIG.supportEmail || 'support@bluewellventures.in')}" readonly required>
              </div>
              <div class="form-group">
                <label for="cfg-domain">Custom Domain (Locked in source)</label>
                <input type="text" id="cfg-domain" class="form-control" value="${escapeHtml(STORE_CONFIG.customDomain || 'bluewellventures.in')}" readonly>
              </div>
            </div>
            <div class="form-group">
              <label for="cfg-upi">Direct Merchant UPI ID (Locked in js/products.js)</label>
              <input type="text" id="cfg-upi" class="form-control" value="${escapeHtml(STORE_CONFIG.upiId || '')}" readonly>
            </div>
            <div class="form-group">
              <label for="cfg-upi-qr">Merchant UPI QR Code Image (Locked in js/products.js)</label>
              <input type="text" id="cfg-upi-qr" class="form-control" value="${escapeHtml(STORE_CONFIG.upiQrImage || '')}" readonly>
              <p style="margin-top:0.35rem; font-size:0.75rem; color:var(--text-muted);">
                🔒 For security, WhatsApp number, UPI ID, and QR code cannot be changed from the browser. Update <code>OFFICIAL_STORE_IDENTITY</code> in <code>js/products.js</code> and redeploy to change them.
              </p>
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
                <input type="text" id="cfg-gw-key" class="form-control" placeholder="e.g. rzp_test_..." value="${escapeHtml(STORE_CONFIG.gatewayPublicKey || '')}">
              </div>
            </div>
            <div class="form-row-grid">
              <div class="form-group">
                <label for="cfg-gw-create">Backend Create-Order Endpoint</label>
                <input type="url" id="cfg-gw-create" class="form-control" placeholder="https://api.yoursite.in/api/payments/create-order" value="${escapeHtml(STORE_CONFIG.gatewayCreateOrderEndpoint || '')}">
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
                <input type="text" id="prod-name" class="form-control" required placeholder="e.g. Pure Classic" value="${editingProduct ? escapeHtml(editingProduct.name) : ''}">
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
                <input type="text" id="prod-roast" class="form-control" placeholder="e.g. Medium-Dark Roast • 100% Arabica" value="${editingProduct ? escapeHtml(editingProduct.roastOrGrade || '') : ''}">
              </div>
              <div class="form-group">
                <label for="prod-origin">Estate / Origin</label>
                <input type="text" id="prod-origin" class="form-control" placeholder="e.g. Chikmagalur, Karnataka" value="${editingProduct ? escapeHtml(editingProduct.origin || '') : ''}">
              </div>
            </div>

            <div class="form-group">
              <label for="prod-tagline">Short Tagline *</label>
              <input type="text" id="prod-tagline" class="form-control" required placeholder="One-sentence flavour summary" value="${editingProduct ? escapeHtml(editingProduct.tagline || '') : ''}">
            </div>

            <div class="form-group">
              <label for="prod-notes">Tasting Notes (comma-separated)</label>
              <input type="text" id="prod-notes" class="form-control" placeholder="Dark Chocolate, Roasted Almond, Caramel" value="${editingProduct ? escapeHtml((editingProduct.tastingNotes || []).join(', ')) : ''}">
            </div>

            <div class="form-group">
              <label for="prod-image">Product Image Path/URL or Upload New Image *</label>
              <input type="text" id="prod-image" class="form-control" required placeholder="images/labels/pure-classic.jpg or https://..." value="${editingProduct ? escapeHtml(editingProduct.image || 'images/labels/pure-classic.jpg') : 'images/labels/pure-classic.jpg'}">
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
                        <td><strong>${escapeHtml(ord.idempotencyKey || '')}</strong><div style="font-size:0.74rem; color:var(--text-muted);">${escapeHtml((ord.createdAtIso || '').slice(0, 16).replace('T', ' '))}</div></td>
                        <td>${escapeHtml((ord.customer && ord.customer.name) || '')}<div style="font-size:0.76rem; color:var(--text-muted);">${escapeHtml((ord.customer && ord.customer.city) || '')} - ${escapeHtml((ord.customer && ord.customer.pincode) || '')}</div></td>
                        <td><span class="status-badge status-confirmed">${escapeHtml(ord.paymentCode || '')}</span><div style="font-size:0.82rem; font-weight:700; margin-top:0.2rem;">₹${Number(ord.grandTotal || 0).toLocaleString('en-IN')}</div></td>
                        <td style="font-size:0.8rem;">${ord.shiprocketDispatch && ord.shiprocketDispatch.awbCode ? `AWB: <code>${escapeHtml(ord.shiprocketDispatch.awbCode)}</code>` : escapeHtml((ord.shiprocketDispatch && ord.shiprocketDispatch.mode) || 'queued_prep')}</td>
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

    // Store Settings Form Listener (payment identity fields stay locked to OFFICIAL_STORE_IDENTITY in js/products.js)
    document.getElementById('admin-settings-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const gatewayProvider = document.getElementById('cfg-gw-provider').value;
      const gatewayPublicKey = document.getElementById('cfg-gw-key').value.trim();
      const gatewayCreateOrderEndpoint = document.getElementById('cfg-gw-create').value.trim();
      const gatewayVerifyEndpoint = document.getElementById('cfg-gw-verify').value.trim();
      const shiprocketPickupPincode = document.getElementById('cfg-sr-pin').value.trim() || '121002';
      const shiprocketPickupLocation = document.getElementById('cfg-sr-loc').value.trim() || 'Primary';
      const shiprocketServiceabilityEndpoint = document.getElementById('cfg-sr-eta').value.trim();
      const shiprocketCreateOrderEndpoint = document.getElementById('cfg-sr-create').value.trim();

      saveStoreConfig({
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
      showToast('Non-payment settings saved (WhatsApp, UPI & QR remain locked in js/products.js).');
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

    // Auto-Compressed Product Image Uploader (local-only in unexposed admin.html)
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
          const existing = list[idx];
          // Bug fix: preserve existing pack weights (e.g. tea 100g/150g/300g) & full description
          const updatedVariants = Array.isArray(existing.variants) && existing.variants.length
            ? existing.variants.map(v => {
                const w = String(v.weight || '').toLowerCase();
                if (w === '250g') return { ...v, price: p250 };
                if (w === '500g') return { ...v, price: p500 };
                if (w === '1kg') return { ...v, price: p1000 };
                if (w === '2.5kg') return { ...v, price: p2500 };
                return v;
              })
            : variants;
          list[idx] = {
            ...existing,
            name,
            category,
            categoryLabel: category === 'coffee' ? 'Artisanal Coffee Powder' : 'Single Estate Whole-Leaf Tea',
            roastOrGrade,
            origin,
            tagline,
            description: existing.description || tagline,
            tastingNotes: tastingNotes.length ? tastingNotes : ['Rich Aroma', 'Balanced Cup'],
            image,
            imageIsPlaceholder: false,
            grindOptions: category === 'coffee' ? COFFEE_GRIND_OPTIONS : (existing.grindOptions || [{ id: 'whole-leaf', label: 'Whole Leaf Grade', default: true }]),
            variants: updatedVariants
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
        + `const LEGACY_CATALOG_STORAGE_KEYS = ['bluewell_custom_catalog_v1', 'bluewell_custom_catalog_v2'];\n`
        + `const LEGACY_CATALOG_STORAGE_KEY = 'bluewell_custom_catalog_v1';\n`
        + `const CATALOG_STORAGE_KEY = 'bluewell_custom_catalog_v3';\n`
        + `const CONFIG_STORAGE_KEY = 'bluewell_store_config_v1';\n\n`
        + `const BOTTLE_PACK_OPTIONS = ${JSON.stringify(typeof BOTTLE_PACK_OPTIONS !== 'undefined' ? BOTTLE_PACK_OPTIONS : [], null, 2)};\n\n`
        + `const COFFEE_GRIND_OPTIONS = ${JSON.stringify(COFFEE_GRIND_OPTIONS, null, 2)};\n\n`
        + `const DEFAULT_PRODUCTS = ${JSON.stringify(getCatalogProducts(), null, 2)};\n\n`
        + `const OFFICIAL_STORE_IDENTITY = Object.freeze(${JSON.stringify(typeof OFFICIAL_STORE_IDENTITY !== 'undefined' ? OFFICIAL_STORE_IDENTITY : {}, null, 2)});\n\n`
        + `const DEFAULT_STORE_CONFIG = Object.freeze(${JSON.stringify(getStoreConfig(), null, 2)});\n\n`
        + `const MAX_PROMO_DISCOUNT = ${typeof MAX_PROMO_DISCOUNT !== 'undefined' ? Number(MAX_PROMO_DISCOUNT) : 1000};\n\n`
        + `const PROMO_CODES = Object.freeze(${JSON.stringify(typeof PROMO_CODES !== 'undefined' ? PROMO_CODES : {}, null, 2)});\n\n`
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
  setupImageFallbackListener();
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
  renderHomeSizesStrip();
  renderShopPage();
  renderProductDetailPage();
  renderCartPage();
  renderAdminPage();
  setupScrollReveals();
  setupActiveNavSwitchMicroInteraction();
  setupScrollSpyNav();
});
