/**
 * BLUEWELL VENTURES - APPER BACKEND, WHATSAPP OTP, ORDER CHECKSUM & BACKUP CLIENT
 * Resolves bottlenecks in the Direct UPI + Local/WhatsApp OTP + Static Domain stack:
 * 1. Tamper-evident Order Checksum (`computeOrderSignature` & `verifyWhatsAppOrderText`)
 * 2. Two-Way WhatsApp OTP Verification (`requestWhatsAppOtp`, `verifyWhatsAppOtp`, `getWhatsAppOtpChallengeUrl`)
 * 3. Local Order Backup & Cart Recovery (`saveOrderBackup`, `getLastOrderBackup`, `getOrderHistory`)
 */

const OTP_SESSION_KEY = 'bluewell_whatsapp_otp_session_v1';
const ORDER_HISTORY_KEY = 'bluewell_order_history_v1';
const LAST_CART_BACKUP_KEY = 'bluewell_last_cart_backup_v1';

const BluewellBackend = {
  config: {
    projectId: (typeof STORE_CONFIG !== 'undefined' && STORE_CONFIG.apperProjectId) || '',
    dataStoreId: (typeof STORE_CONFIG !== 'undefined' && STORE_CONFIG.apperDataStoreId) || '',
    consoleUrl: (typeof STORE_CONFIG !== 'undefined' && STORE_CONFIG.apperConsoleUrl) || ''
  },

  /**
   * Builds canonical single-line item summary used by both the WhatsApp message
   * and the checksum digest so editing any item name, weight, qty, or price fails verification.
   */
  formatCanonicalItemsBlock(items) {
    return (Array.isArray(items) ? items : []).map((item, idx) => {
      const lineTotal = (Number(item.unitPrice) || 0) * (Number(item.quantity) || 1);
      return `${idx + 1}. *${item.nameSnapshot}* (${item.weightSnapshot}${item.grindSnapshot ? ' • ' + item.grindSnapshot : ''}) x ${item.quantity} = ₹${lineTotal.toLocaleString('en-IN')}`;
    }).join('\n');
  },

  /**
   * Computes a deterministic 32-bit FNV-1a style signature over critical order fields
   * including item lines, total, count, phone, payment mode, and verification ref.
   */
  computeOrderSignature({ orderId, phone, grandTotal, itemCount, paymentMode, utrOrOtp, itemsText = '', discountAmount = 0, address = '', cityStatePin = '' }) {
    const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
    const normItems = String(itemsText || '').replace(/\r\n/g, '\n').trim();
    const normAddr = String(address || '').replace(/\s+/g, ' ').trim();
    const normCsp = String(cityStatePin || '').replace(/\s+/g, ' ').trim();
    const canonical = `BWV2026|${orderId}|${cleanPhone}|INR:${Number(grandTotal)}|DISC:${Number(discountAmount) || 0}|ITEMS:${Number(itemCount)}|MODE:${paymentMode}|REF:${utrOrOtp || 'NONE'}|LINES:${normItems}|ADDR:${normAddr}|CSP:${normCsp}`;
    let h = 0x811c9dc5;
    for (let i = 0; i < canonical.length; i++) {
      h ^= canonical.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    const hex = (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
    return `BWV-SIG-${hex}`;
  },

  /**
   * Verifies a pasted WhatsApp order message in Admin Portal to detect if any
   * item name/weight, price, total, discount, address/PIN, phone number, or ref was altered.
   */
  verifyWhatsAppOrderText(rawText) {
    const text = String(rawText || '').replace(/\r\n/g, '\n');
    const idMatch = text.match(/\*(?:Idempotency|Order) Ref:\*\s*([A-Z0-9-]+)/i);
    const totalMatch = text.match(/\*Total Amount:\*\s*₹([\d,]+)/i);
    const discMatch = text.match(/\*Offer Discount[^:]*:\*\s*-₹([\d,]+)/i);
    const phoneMatch = text.match(/WhatsApp:\s*\+91\s*(\d{10})/i);
    const itemsMatch = text.match(/\*Item Count:\*\s*(\d+)/i);
    const modeMatch = text.match(/\*Payment Code:\*\s*([A-Z_]+)/i);
    const refMatch = text.match(/\*Verification Ref:\*\s*([^\n]+)/i);
    const addrMatch = text.match(/^Address:\s*(.*)$/im);
    const cspMatch = text.match(/^City \/ State \/ PIN:\s*(.*)$/im);
    const sigMatch = text.match(/\*Security Checksum:\*\s*(BWV-SIG-[A-F0-9]{8})/i);
    const itemsBlockMatch = text.match(/\*Items:\*\n([\s\S]*?)\n\s*\n\*Item Count:\*/i);

    if (!idMatch || !totalMatch || !phoneMatch || !itemsMatch || !modeMatch || !sigMatch) {
      return {
        valid: false,
        reason: 'Missing one or more required order security fields in the pasted text.'
      };
    }

    const orderId = idMatch[1].trim();
    const grandTotal = Number(totalMatch[1].replace(/,/g, ''));
    const discountAmount = discMatch ? Number(discMatch[1].replace(/,/g, '')) : 0;
    const phone = phoneMatch[1].trim();
    const itemCount = Number(itemsMatch[1]);
    const paymentMode = modeMatch[1].trim();
    const utrOrOtp = refMatch ? refMatch[1].trim() : 'NONE';
    const itemsText = itemsBlockMatch ? itemsBlockMatch[1].trim() : '';
    const address = addrMatch ? addrMatch[1].trim() : '';
    const cityStatePin = cspMatch ? cspMatch[1].trim() : '';
    const providedSig = sigMatch[1].trim();

    const expectedSig = this.computeOrderSignature({
      orderId,
      phone,
      grandTotal,
      itemCount,
      paymentMode,
      utrOrOtp,
      itemsText,
      discountAmount,
      address,
      cityStatePin
    });

    if (providedSig !== expectedSig) {
      return {
        valid: false,
        reason: `TAMPERING DETECTED! Expected checksum ${expectedSig}, but message had ${providedSig}. Do not fulfill without recalculating prices.`,
        orderId,
        grandTotal,
        phone
      };
    }

    return {
      valid: true,
      reason: `✓ Authentic Order Checksum (${expectedSig}) — Total ₹${grandTotal.toLocaleString('en-IN')} for +91 ${phone} is untampered.`,
      orderId,
      grandTotal,
      phone,
      paymentMode,
      utrOrOtp
    };
  },

  generateIdempotencyKey(cartItems, phone) {
    const fingerprint = cartItems
      .map(i => `${i.id}:${i.weight}:${i.grindId || 'default'}:${i.quantity}`)
      .join('|');
    const timeBucket = Math.floor(Date.now() / 60000);
    const raw = `${phone || 'anon'}-${fingerprint}-${timeBucket}`;
    let hash = 0;
    for (let i = 0; i < raw.length; i++) {
      hash = ((hash << 5) - hash) + raw.charCodeAt(i);
      hash |= 0;
    }
    return `BWV-IDEMP-${Math.abs(hash).toString(36).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
  },

  requestWhatsAppOtp(rawPhone) {
    const cleanPhone = String(rawPhone || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      return { ok: false, error: 'Enter a valid 10-digit Indian WhatsApp number starting with 6–9.' };
    }

    const now = Date.now();
    const existing = this.getOtpSession();
    if (existing && existing.phone === cleanPhone && Date.now() <= existing.expiresAt && existing.cooldownUntil && now < existing.cooldownUntil) {
      const waitSec = Math.ceil((existing.cooldownUntil - now) / 1000);
      return { ok: false, error: `Please wait ${waitSec}s before resending another WhatsApp OTP.` };
    }

    // Use Web Crypto API CSPRNG for 6-digit OTP when available (safe fallback for non-browser runners)
    let codeNum;
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      codeNum = 100000 + (buf[0] % 900000);
    } else {
      codeNum = Math.floor(100000 + Math.random() * 900000);
    }
    const code = String(codeNum);
    const session = {
      phone: cleanPhone,
      code: code,
      createdAt: now,
      expiresAt: now + (60 * 1000),
      cooldownUntil: now + (10 * 1000),
      attempts: 0,
      verified: false,
      verificationToken: null
    };

    sessionStorage.setItem(OTP_SESSION_KEY, JSON.stringify(session));
    return {
      ok: true,
      phone: cleanPhone,
      code: code,
      expiresInSeconds: 60
    };
  },

  getWhatsAppOtpChallengeUrl(rawPhone) {
    const session = this.getOtpSession();
    const lockedWa = (typeof OFFICIAL_STORE_IDENTITY !== 'undefined' && OFFICIAL_STORE_IDENTITY.whatsappNumber)
      ? OFFICIAL_STORE_IDENTITY.whatsappNumber
      : ((typeof STORE_CONFIG !== 'undefined' && STORE_CONFIG.whatsappNumber) || '');
    const storeNumber = String(lockedWa).replace(/\D/g, '');
    if (!session || !/^\d{10,15}$/.test(storeNumber)) return '#';
    const msg = `*BLUEWELL WHATSAPP OTP VERIFICATION*\nMobile: +91 ${session.phone}\nVerification Code: *${session.code}*\nPlease verify my number for my Bluewell Ventures order.`;
    return `https://wa.me/${storeNumber}?text=${encodeURIComponent(msg)}`;
  },

  /**
   * Builds a clean, complete WhatsApp order message and wa.me URL.
   * Falls back to wa.me/?text=... if store whatsappNumber isn't set yet.
   */
  buildWhatsAppOrderMessage(orderPayload) {
    const cfg = typeof getStoreConfig === 'function' ? getStoreConfig() : (typeof STORE_CONFIG !== 'undefined' ? STORE_CONFIG : {});
    const cust = orderPayload.customer || {};
    const itemsLines = this.formatCanonicalItemsBlock(orderPayload.items || []);

    const lines = [
      `*NEW ORDER — ${(cfg.name || 'BLUEWELL VENTURES').toUpperCase()}*`,
      `*Order Ref:* ${orderPayload.idempotencyKey}`,
      ``,
      `*Items:*`,
      itemsLines,
      ``,
      `*Item Count:* ${orderPayload.itemCount}`,
      `*Subtotal:* ₹${Number(orderPayload.subtotal || 0).toLocaleString('en-IN')}`,
      `*Delivery:* ${Number(orderPayload.shippingFee || 0) === 0 ? 'FREE' : '₹' + Number(orderPayload.shippingFee).toLocaleString('en-IN')}`,
      ...(orderPayload.discountAmount > 0 ? [`*Offer Discount${orderPayload.discountCode ? ' (' + orderPayload.discountCode + ')' : ''}:* -₹${Number(orderPayload.discountAmount).toLocaleString('en-IN')}`] : []),
      `*Total Amount:* ₹${Number(orderPayload.grandTotal || 0).toLocaleString('en-IN')}`,
      ``,
      `*Payment Code:* ${orderPayload.paymentCode}`,
      `*Verification Ref:* ${orderPayload.verificationRef || 'CONFIRM_ON_WHATSAPP'}`,
      `*Security Checksum:* ${orderPayload.orderSignature}`,
      ``,
      `*Delivery Details:*`,
      `Name: ${cust.name || ''}`,
      `WhatsApp: +91 ${cust.phone || ''}`,
      ...(cust.email ? [`Email: ${cust.email}`] : []),
      `Address: ${cust.address || ''}`,
      `City / State / PIN: ${cust.city || ''}, ${cust.state || ''} - ${cust.pincode || ''}`,
      ``,
      `Please confirm fresh stock availability and share payment/dispatch confirmation.`
    ];
    return lines.join('\n');
  },

  getWhatsAppOrderUrl(orderPayload) {
    const cfg = typeof getStoreConfig === 'function' ? getStoreConfig() : (typeof STORE_CONFIG !== 'undefined' ? STORE_CONFIG : {});
    const lockedWa = (typeof OFFICIAL_STORE_IDENTITY !== 'undefined' && OFFICIAL_STORE_IDENTITY.whatsappNumber)
      ? OFFICIAL_STORE_IDENTITY.whatsappNumber
      : (cfg.whatsappNumber || '');
    const storeNumber = String(lockedWa).replace(/\D/g, '');
    const text = this.buildWhatsAppOrderMessage(orderPayload);
    return /^\d{10,15}$/.test(storeNumber)
      ? `https://wa.me/${storeNumber}?text=${encodeURIComponent(text)}`
      : '#';
  },

  verifyWhatsAppOtp(rawPhone, enteredCode) {
    const cleanPhone = String(rawPhone || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    const code = String(enteredCode || '').trim();
    const session = this.getOtpSession();

    if (!session || session.phone !== cleanPhone) {
      return { ok: false, error: 'Please request a WhatsApp OTP for this mobile number first.' };
    }

    if (Date.now() > session.expiresAt) {
      return { ok: false, error: 'This WhatsApp OTP has expired. Please request a new code.' };
    }

    if (session.attempts >= 5) {
      return { ok: false, error: 'Too many incorrect attempts. Please request a fresh WhatsApp OTP.' };
    }

    session.attempts += 1;
    if (session.code !== code) {
      sessionStorage.setItem(OTP_SESSION_KEY, JSON.stringify(session));
      return { ok: false, error: `Invalid OTP code (${5 - session.attempts} attempts remaining).` };
    }

    session.verified = true;
    session.verifiedAtIso = new Date().toISOString();
    session.verificationToken = `WA-OTP-${cleanPhone.slice(-4)}-${code}`;
    sessionStorage.setItem(OTP_SESSION_KEY, JSON.stringify(session));

    return {
      ok: true,
      phone: cleanPhone,
      verificationToken: session.verificationToken,
      verifiedAtIso: session.verifiedAtIso
    };
  },

  getOtpSession() {
    try {
      const raw = sessionStorage.getItem(OTP_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  },

  isPhoneOtpVerified(rawPhone) {
    const cleanPhone = String(rawPhone || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    const session = this.getOtpSession();
    return Boolean(
      session &&
      session.verified &&
      session.phone === cleanPhone &&
      Date.now() <= session.expiresAt
    );
  },

  /**
   * Saves a backup of the cart and order record before clearing the cart on checkout,
   * preventing lost orders if WhatsApp fails to open or a pop-up blocker triggers.
   */
  saveOrderAndCartBackup(orderRecord, cartItems) {
    try {
      localStorage.setItem(LAST_CART_BACKUP_KEY, JSON.stringify(cartItems || []));
      const history = this.getOrderHistory();
      history.unshift(orderRecord);
      localStorage.setItem(ORDER_HISTORY_KEY, JSON.stringify(history.slice(0, 50)));
    } catch (e) {
      // Ignore storage quota/access errors in production
    }
  },

  getLastCartBackup() {
    try {
      const raw = localStorage.getItem(LAST_CART_BACKUP_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  },

  getOrderHistory() {
    try {
      const raw = localStorage.getItem(ORDER_HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  },

  buildOrderRequestPayload({ customer, cart, discountCode, discountAmount = 0, paymentPreference, utrOrOtp }) {
    const cfg = typeof getStoreConfig === 'function' ? getStoreConfig() : STORE_CONFIG;
    // Sanitize every cart item: drop non-positive/NaN prices or quantities, clamp quantity to positive integer <= 999
    const safeCart = (Array.isArray(cart) ? cart : [])
      .filter(item => item && typeof item === 'object')
      .map(item => {
        const rawPrice = Number(item.price);
        const rawQty = Number(item.quantity);
        if (!Number.isFinite(rawPrice) || rawPrice <= 0 || !Number.isFinite(rawQty) || Math.floor(rawQty) <= 0) {
          return null;
        }
        return {
          ...item,
          price: Math.round(rawPrice * 100) / 100,
          quantity: Math.min(999, Math.floor(rawQty))
        };
      })
      .filter(Boolean);

    const rawDiscount = Number(discountAmount);
    const safeDiscount = Number.isFinite(rawDiscount) && rawDiscount > 0 ? rawDiscount : 0;

    const rawMaxPromo = (typeof MAX_PROMO_DISCOUNT !== 'undefined' && Number.isFinite(Number(MAX_PROMO_DISCOUNT)) && Number(MAX_PROMO_DISCOUNT) > 0)
      ? Number(MAX_PROMO_DISCOUNT)
      : 1000;
    const subtotal = safeCart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const shippingFee = subtotal === 0 ? 0 : (subtotal >= cfg.freeShippingThreshold ? 0 : cfg.flatShippingFee);
    const cappedDiscount = Math.min(safeDiscount, rawMaxPromo, subtotal + shippingFee);
    const grandTotal = Math.max(0, (subtotal + shippingFee) - cappedDiscount);
    const itemCount = safeCart.reduce((sum, item) => sum + item.quantity, 0);
    const idempotencyKey = this.generateIdempotencyKey(safeCart, customer.phone);
    const paymentCode = paymentPreference === 'cod'
      ? 'COD_WHATSAPP'
      : (paymentPreference === 'prepaid_upi' ? 'PREPAID_UPI_WA' : 'WHATSAPP_ORDER');
    const refValue = utrOrOtp || 'CONFIRM_ON_WHATSAPP';

    const mappedItems = safeCart.map(item => ({
      productId: item.id,
      sku: item.sku || `BWV-${item.id}`,
      nameSnapshot: item.name,
      weightSnapshot: item.weight,
      grindSnapshot: item.grindLabel || 'Standard Pack',
      unitPrice: item.price,
      quantity: item.quantity
    }));
    const itemsText = this.formatCanonicalItemsBlock(mappedItems);
    const cityStatePin = `${customer.city || ''}, ${customer.state || ''} - ${customer.pincode || ''}`;

    const orderSignature = this.computeOrderSignature({
      orderId: idempotencyKey,
      phone: customer.phone,
      grandTotal,
      itemCount,
      paymentMode: paymentCode,
      utrOrOtp: refValue,
      itemsText,
      discountAmount: cappedDiscount,
      address: customer.address || '',
      cityStatePin
    });

    return {
      idempotencyKey,
      orderSignature,
      createdAtIso: new Date().toISOString(),
      customer: {
        name: customer.name,
        email: customer.email || '',
        phone: customer.phone,
        address: customer.address,
        city: customer.city,
        state: customer.state || '',
        pincode: customer.pincode,
        privacyConsentAccepted: Boolean(customer.consentAccepted)
      },
      items: mappedItems,
      itemCount,
      discountCode: discountCode || null,
      discountAmount: cappedDiscount,
      subtotal,
      shippingFee,
      grandTotal,
      paymentCode,
      verificationRef: refValue
    };
  }
};

window.BluewellBackend = BluewellBackend;
