/**
 * ==========================================================================
 * BLUEWELL VENTURES - THIRD-PARTY PAYMENT GATEWAY & SHIPROCKET MODULE
 * ==========================================================================
 * Security Architecture:
 * - Frontend stores ONLY public settings (publishable key ID, proxy URLs,
 *   pickup PIN 121002). Secret keys (Razorpay Key Secret, Cashfree Client
 *   Secret, Shiprocket API Token) MUST live on your backend proxy server.
 * - Supports both:
 *   1. LIVE PROXY MODE: Calls your configured backend endpoints.
 *   2. SANDBOX / PREPARATION MODE: Simulates gateway checkout & Shiprocket
 *      serviceability/order payloads cleanly until live endpoints are wired.
 * ==========================================================================
 */

(function (window) {
  'use strict';

  function getCfg() {
    if (typeof getStoreConfig === 'function') return getStoreConfig();
    if (typeof STORE_CONFIG !== 'undefined') return STORE_CONFIG;
    return {};
  }

  function parseWeightKg(weightLabel) {
    const str = String(weightLabel || '250g').trim().toLowerCase();
    const num = parseFloat(str) || 250;
    if (str.includes('kg')) return num;
    return num / 1000;
  }

  // ------------------------------------------------------------------------
  // 1. THIRD-PARTY PAYMENT GATEWAY ADAPTER (Razorpay / Cashfree / PhonePe)
  // ------------------------------------------------------------------------
  const payment = {
    scriptPromises: {},

    getProviderLabel(provider) {
      const map = {
        razorpay: 'Razorpay (Cards, UPI, NetBanking, Wallets)',
        cashfree: 'Cashfree Payments (UPI, Cards, NetBanking)',
        phonepe: 'PhonePe Payment Gateway (UPI & Cards)'
      };
      return map[String(provider || 'razorpay').toLowerCase()] || 'Online Payment Gateway';
    },

    loadScript(src) {
      if (this.scriptPromises[src]) return this.scriptPromises[src];
      this.scriptPromises[src] = new Promise((resolve, reject) => {
        const existing = document.querySelector(`script[src="${src}"]`);
        if (existing) {
          resolve();
          return;
        }
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error(`Failed to load payment SDK: ${src}`));
        document.head.appendChild(script);
      });
      return this.scriptPromises[src];
    },

    /**
     * Initiates checkout via live backend + gateway SDK, or sandbox prep simulation
     * when no backend create-order endpoint is configured yet.
     */
    async processCheckout({ orderPayload, customer }) {
      const cfg = getCfg();
      if (!cfg.onlineGatewayEnabled) {
        return Promise.reject(new Error('Online payment gateway is turned off. Please place your order via WhatsApp.'));
      }
      const provider = String(cfg.gatewayProvider || 'razorpay').toLowerCase();
      const hasLiveEndpoints = Boolean(
        cfg.gatewayCreateOrderEndpoint &&
        cfg.gatewayCreateOrderEndpoint.trim() &&
        cfg.gatewayVerifyEndpoint &&
        cfg.gatewayVerifyEndpoint.trim() &&
        cfg.gatewayPublicKey &&
        cfg.gatewayPublicKey.trim()
      );

      if (!hasLiveEndpoints) {
        throw new Error('Online payment gateway is not configured with live create-order and verify endpoints. Use WhatsApp ordering instead.');
      }

      // Live Backend Proxy Flow: 1) Create Gateway Order on Server
      const createRes = await fetch(cfg.gatewayCreateOrderEndpoint.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountInr: orderPayload.grandTotal,
          amountPaise: Math.round(Number(orderPayload.grandTotal) * 100),
          currency: 'INR',
          receipt: orderPayload.idempotencyKey,
          orderSignature: orderPayload.orderSignature,
          customer
        })
      });

      if (!createRes.ok) {
        throw new Error(`Payment server rejected order creation (${createRes.status}).`);
      }
      const gatewayOrder = await createRes.json();

      if (provider === 'razorpay') {
        await this.loadScript('https://checkout.razorpay.com/v1/checkout.js');
        if (typeof window.Razorpay !== 'function') {
          throw new Error('Razorpay Checkout SDK unavailable.');
        }

        return new Promise((resolve, reject) => {
          const rzp = new window.Razorpay({
            key: cfg.gatewayPublicKey.trim(),
            amount: gatewayOrder.amount || Math.round(Number(orderPayload.grandTotal) * 100),
            currency: gatewayOrder.currency || 'INR',
            name: cfg.name || 'Bluewell Ventures',
            description: `Order #${orderPayload.idempotencyKey}`,
            order_id: gatewayOrder.id || gatewayOrder.orderId,
            prefill: {
              name: customer.name,
              email: customer.email || cfg.supportEmail || '',
              contact: `91${customer.phone}`
            },
            theme: { color: '#1E3F2F' },
            handler: async (response) => {
              try {
                if (cfg.gatewayVerifyEndpoint && cfg.gatewayVerifyEndpoint.trim()) {
                  const verifyRes = await fetch(cfg.gatewayVerifyEndpoint.trim(), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      ...response,
                      receipt: orderPayload.idempotencyKey,
                      orderPayload
                    })
                  });
                  if (!verifyRes.ok) {
                    reject(new Error('Payment signature verification failed on server.'));
                    return;
                  }
                }
                resolve({
                  ok: true,
                  mode: 'live',
                  provider: 'razorpay',
                  gatewayOrderId: response.razorpay_order_id,
                  gatewayPaymentId: response.razorpay_payment_id,
                  gatewaySignature: response.razorpay_signature
                });
              } catch (err) {
                reject(err);
              }
            },
            modal: {
              ondismiss: () => reject(new Error('Payment modal closed before completion.'))
            }
          });
          rzp.open();
        });
      }

      // Generic redirect-based gateway (e.g., Cashfree / PhonePe hosted payment link)
      if (gatewayOrder.paymentSessionUrl || gatewayOrder.redirectUrl) {
        const rawRedirect = String(gatewayOrder.paymentSessionUrl || gatewayOrder.redirectUrl || '').trim();
        const allowedHosts = new Set([
          'api.razorpay.com',
          'checkout.razorpay.com',
          'payments.cashfree.com',
          'api.cashfree.com',
          'mercury-t2.phonepe.com',
          'api.phonepe.com',
          'www.phonepe.com'
        ]);
        let parsedUrl;
        try {
          parsedUrl = new URL(rawRedirect, window.location.origin);
        } catch (e) {
          throw new Error('Blocked invalid payment redirect URL.');
        }
        const isSameOrigin = parsedUrl.origin === window.location.origin;
        const isTrustedGateway = parsedUrl.protocol === 'https:' && allowedHosts.has(parsedUrl.hostname.toLowerCase());
        if (!isSameOrigin && !isTrustedGateway) {
          throw new Error(`Blocked untrusted payment redirect host: ${parsedUrl.hostname}`);
        }
        window.location.href = parsedUrl.toString();
        return {
          ok: true,
          mode: 'redirect',
          provider,
          gatewayOrderId: gatewayOrder.orderId || gatewayOrder.id
        };
      }

      throw new Error(`Unsupported or incomplete ${provider} gateway response from backend.`);
    }
  };

  // ------------------------------------------------------------------------
  // 2. SHIPROCKET DELIVERY & LOGISTICS MODULE
  // ------------------------------------------------------------------------
  const shiprocket = {
    estimateParcelMetrics(cart) {
      const items = Array.isArray(cart) ? cart : [];
      const netProductKg = items.reduce((sum, item) => {
        return sum + (parseWeightKg(item.weight) * (Number(item.quantity) || 1));
      }, 0);
      // Add packaging buffer (box + moisture-barrier pouch), minimum 0.25kg
      const totalWeightKg = Math.max(0.25, Number((netProductKg + 0.08).toFixed(2)));
      const totalQty = items.reduce((s, i) => s + (Number(i.quantity) || 1), 0);

      return {
        weightKg: totalWeightKg,
        lengthCm: totalQty > 3 ? 24 : 18,
        breadthCm: totalQty > 3 ? 18 : 14,
        heightCm: totalQty > 2 ? 14 : 10
      };
    },

    /**
     * Checks delivery serviceability & ETA from Faridabad (121002).
     * Uses live backend endpoint when configured, or deterministic zone estimation in prep mode.
     */
    async checkServiceability(deliveryPincode, cart, isCod = false) {
      const cfg = getCfg();
      const pin = String(deliveryPincode || '').trim();
      if (!/^[1-9]\d{5}$/.test(pin)) {
        return { ok: false, serviceable: false, error: 'Enter a valid 6-digit Indian PIN code.' };
      }

      const pickupPin = String(cfg.shiprocketPickupPincode || '121002').trim();
      const metrics = this.estimateParcelMetrics(cart);

      if (cfg.shiprocketServiceabilityEndpoint && cfg.shiprocketServiceabilityEndpoint.trim()) {
        try {
          const url = new URL(cfg.shiprocketServiceabilityEndpoint.trim(), window.location.origin);
          url.searchParams.set('pickup_postcode', pickupPin);
          url.searchParams.set('delivery_postcode', pin);
          url.searchParams.set('weight', String(metrics.weightKg));
          url.searchParams.set('cod', isCod ? '1' : '0');

          const res = await fetch(url.toString(), { method: 'GET' });
          if (res.ok) {
            const data = await res.json();
            return {
              ok: true,
              source: 'live_shiprocket',
              serviceable: Boolean(data.serviceable !== false),
              courierName: data.courierName || 'Shiprocket Courier Partner',
              etd: data.etd || '3–5 Business Days',
              estimatedDays: data.estimatedDays || null,
              codAvailable: data.codAvailable !== false,
              weightKg: metrics.weightKg,
              pickupPincode: pickupPin,
              deliveryPincode: pin
            };
          }
        } catch (err) {
          // Live endpoint unavailable; fall back silently to prep estimator
        }
      }

      // Deterministic zone ETA estimator from pickup 121002 (Faridabad, Haryana)
      const prefix2 = Number(pin.slice(0, 2));
      let zoneLabel = 'Pan-India Express Air/Surface';
      let etd = '3–5 Business Days';
      if (prefix2 === 11 || prefix2 === 12 || prefix2 === 20) {
        zoneLabel = 'Delhi NCR Local Dispatch';
        etd = '1–2 Business Days';
      } else if (prefix2 >= 13 && prefix2 <= 34) {
        zoneLabel = 'North India Regional';
        etd = '2–4 Business Days';
      } else if (prefix2 >= 78 && prefix2 <= 79 || prefix2 === 74) {
        zoneLabel = 'Northeast / Island Zone';
        etd = '5–7 Business Days';
      }

      return {
        ok: true,
        source: 'estimated_prep',
        serviceable: true,
        courierName: `Shiprocket (${zoneLabel})`,
        etd,
        codAvailable: Boolean(cfg.codEnabled),
        weightKg: metrics.weightKg,
        pickupPincode: pickupPin,
        deliveryPincode: pin
      };
    },

    /**
     * Formats an order into the exact Shiprocket /v1/external/orders/create/adhoc schema.
     */
    buildShiprocketOrderPayload(orderPayload) {
      const cfg = getCfg();
      const metrics = this.estimateParcelMetrics(orderPayload.items || []);
      const nameParts = String((orderPayload.customer && orderPayload.customer.name) || 'Customer').trim().split(/\s+/);
      const firstName = nameParts[0] || 'Customer';
      const lastName = nameParts.slice(1).join(' ') || '.';
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const orderDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

      return {
        order_id: orderPayload.idempotencyKey,
        order_date: orderDate,
        pickup_location: cfg.shiprocketPickupLocation || 'Primary',
        billing_customer_name: firstName,
        billing_last_name: lastName,
        billing_address: (orderPayload.customer && orderPayload.customer.address) || '',
        billing_city: (orderPayload.customer && orderPayload.customer.city) || '',
        billing_pincode: (orderPayload.customer && orderPayload.customer.pincode) || '',
        billing_state: (orderPayload.customer && orderPayload.customer.state) || 'India',
        billing_country: 'India',
        billing_email: (orderPayload.customer && orderPayload.customer.email) || cfg.supportEmail || 'support@bluewellventures.in',
        billing_phone: (orderPayload.customer && orderPayload.customer.phone) || '',
        shipping_is_billing: true,
        order_items: (orderPayload.items || []).map(item => ({
          name: `${item.nameSnapshot} (${item.weightSnapshot}${item.grindSnapshot ? ' - ' + item.grindSnapshot : ''})`,
          sku: item.sku || `BWV-${item.productId}`,
          units: Number(item.quantity) || 1,
          selling_price: Number(item.unitPrice) || 0
        })),
        payment_method: orderPayload.paymentCode === 'COD_OTP' ? 'COD' : 'Prepaid',
        shipping_charges: Number(orderPayload.shippingFee) || 0,
        total_discount: Number(orderPayload.discountAmount) || 0,
        sub_total: Number(orderPayload.subtotal) || Number(orderPayload.grandTotal) || 0,
        length: metrics.lengthCm,
        breadth: metrics.breadthCm,
        height: metrics.heightCm,
        weight: metrics.weightKg
      };
    },

    async dispatchOrder(orderPayload) {
      const cfg = getCfg();
      const shiprocketPayload = this.buildShiprocketOrderPayload(orderPayload);

      if (!cfg.shiprocketEnabled) {
        return { ok: false, skipped: true, shiprocketPayload, reason: 'Shiprocket disabled in Store Settings.' };
      }

      if (cfg.shiprocketCreateOrderEndpoint && cfg.shiprocketCreateOrderEndpoint.trim()) {
        try {
          const res = await fetch(cfg.shiprocketCreateOrderEndpoint.trim(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderSignature: orderPayload.orderSignature,
              shiprocketPayload
            })
          });
          if (!res.ok) {
            return {
              ok: false,
              mode: 'live',
              shiprocketPayload,
              error: `Shiprocket proxy returned HTTP ${res.status}`
            };
          }
          const data = await res.json();
          return {
            ok: true,
            mode: 'live',
            shipmentId: data.shipment_id || data.shipmentId || null,
            awbCode: data.awb_code || data.awbCode || null,
            courierName: data.courier_name || data.courierName || null,
            shiprocketPayload
          };
        } catch (err) {
          return { ok: false, mode: 'live', shiprocketPayload, error: err.message };
        }
      }

      return {
        ok: true,
        mode: 'queued_prep',
        shiprocketPayload,
        message: 'Shiprocket order payload prepared and saved to Admin Dispatch Queue.'
      };
    },

    async trackShipment(awbOrOrderId) {
      const cfg = getCfg();
      const ref = String(awbOrOrderId || '').trim();
      if (!ref) return { ok: false, error: 'Enter an AWB code or Order ID.' };

      if (cfg.shiprocketTrackEndpoint && cfg.shiprocketTrackEndpoint.trim()) {
        const url = new URL(cfg.shiprocketTrackEndpoint.trim(), window.location.origin);
        url.searchParams.set('ref', ref);
        const res = await fetch(url.toString());
        if (!res.ok) return { ok: false, error: `Tracking lookup failed (${res.status}).` };
        const data = await res.json();
        return { ok: true, mode: 'live', data };
      }

      return {
        ok: true,
        mode: 'prep',
        message: `Tracking lookup for "${ref}" is ready once your Shiprocket tracking proxy URL is added in Admin Portal.`
      };
    }
  };

  window.BluewellIntegrations = {
    payment,
    shiprocket
  };
})(window);
