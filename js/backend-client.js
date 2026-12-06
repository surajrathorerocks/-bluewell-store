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
    projectId: (typeof STORE_CONFIG !== 'undefined' && STORE_CONFIG.apperProjectId) || '8efbc7f7c39d4691a9049722765864f1',
    dataStoreId: (typeof STORE_CONFIG !== 'undefined' && STORE_CONFIG.apperDataStoreId) || '5797',
    consoleUrl: (typeof STORE_CONFIG !== 'undefined' && STORE_CONFIG.apperConsoleUrl) || 'https://preview--pico-bluewell-ventures.apper.so'
  },

  /**
   * Computes a deterministic 32-bit FNV-1a style signature over critical order fields
   * so the store owner can detect if a customer edited prices or totals inside WhatsApp.
   */
  computeOrderSignature({ orderId, phone, grandTotal, itemCount, paymentMode, utrOrOtp }) {
    const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
    const canonical = `BWV2026|${orderId}|${cleanPhone}|INR:${Number(grandTotal)}|ITEMS:${Number(itemCount)}|MODE:${paymentMode}|REF:${utrOrOtp || 'NONE'}`;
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
   * price, total, phone number, or UTR was altered by the sender before sending.
   */
  verifyWhatsAppOrderText(rawText) {
    const text = String(rawText || '');
    const idMatch = text.match(/\*Idempotency Ref:\*\s*([A-Z0-9-]+)/i);
    const totalMatch = text.match(/\*Total Amount:\*\s*₹([\d,]+)/i);
    const phoneMatch = text.match(/WhatsApp:\s*\+91\s*(\d{10})/i);
    const itemsMatch = text.match(/\*Item Count:\*\s*(\d+)/i);
    const modeMatch = text.match(/\*Payment Code:\*\s*([A-Z_]+)/i);
    const refMatch = text.match(/\*Verification Ref:\*\s*([A-Z0-9_-]+)/i);
    const sigMatch = text.match(/\*Security Checksum:\*\s*(BWV-SIG-[A-F0-9]{8})/i);

    if (!idMatch || !totalMatch || !phoneMatch || !itemsMatch || !modeMatch || !sigMatch) {
      return {
        valid: false,
        reason: 'Missing one or more required order security fields in the pasted text.'
      };
    }

    const orderId = idMatch[1].trim();
    const grandTotal = Number(totalMatch[1].replace(/,/g, ''));
    const phone = phoneMatch[1].trim();
    const itemCount = Number(itemsMatch[1]);
    const paymentMode = modeMatch[1].trim();
    const utrOrOtp = refMatch ? refMatch[1].trim() : 'NONE';
    const providedSig = sigMatch[1].trim();

    const expectedSig = this.computeOrderSignature({
      orderId,
      phone,
      grandTotal,
      itemCount,
      paymentMode,
      utrOrOtp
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
    if (existing && existing.phone === cleanPhone && existing.cooldownUntil && now < existing.cooldownUntil) {
      const waitSec = Math.ceil((existing.cooldownUntil - now) / 1000);
      return { ok: false, error: `Please wait ${waitSec}s before requesting another WhatsApp OTP.` };
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const session = {
      phone: cleanPhone,
      code: code,
      createdAt: now,
      expiresAt: now + (5 * 60 * 1000),
      cooldownUntil: now + (30 * 1000),
      attempts: 0,
      verified: false,
      verificationToken: null
    };

    sessionStorage.setItem(OTP_SESSION_KEY, JSON.stringify(session));
    return {
      ok: true,
      phone: cleanPhone,
      code: code,
      expiresInSeconds: 300
    };
  },

  getWhatsAppOtpChallengeUrl(rawPhone) {
    const session = this.getOtpSession();
    const storeNumber = ((typeof STORE_CONFIG !== 'undefined' && STORE_CONFIG.whatsappNumber) || '918130350101').replace(/\D/g, '');
    if (!session) return '#';
    const msg = `*BLUEWELL WHATSAPP OTP VERIFICATION*\nMobile: +91 ${session.phone}\nVerification Code: *${session.code}*\nPlease verify my number for my Bluewell Ventures order.`;
    return `https://wa.me/${storeNumber}?text=${encodeURIComponent(msg)}`;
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
      console.error("Order backup save error", e);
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
    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const shippingFee = subtotal >= cfg.freeShippingThreshold ? 0 : cfg.flatShippingFee;
    const grandTotal = Math.max(0, (subtotal + shippingFee) - (Number(discountAmount) || 0));
    const itemCount = cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    const idempotencyKey = this.generateIdempotencyKey(cart, customer.phone);
    const paymentCode = paymentPreference === 'cod'
      ? 'COD_OTP'
      : (paymentPreference === 'online_gateway' ? 'ONLINE_GATEWAY' : 'PREPAID_UPI');
    const refValue = utrOrOtp || 'PENDING_TRANSFER';

    const orderSignature = this.computeOrderSignature({
      orderId: idempotencyKey,
      phone: customer.phone,
      grandTotal,
      itemCount,
      paymentMode: paymentCode,
      utrOrOtp: refValue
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
      items: cart.map(item => ({
        productId: item.id,
        sku: item.sku || `BWV-${item.id}`,
        nameSnapshot: item.name,
        weightSnapshot: item.weight,
        grindSnapshot: item.grindLabel || 'Standard Pack',
        unitPrice: item.price,
        quantity: item.quantity
      })),
      itemCount,
      discountCode: discountCode || null,
      discountAmount: Number(discountAmount) || 0,
      subtotal,
      shippingFee,
      grandTotal,
      paymentCode,
      verificationRef: refValue
    };
  }
};

window.BluewellBackend = BluewellBackend;
