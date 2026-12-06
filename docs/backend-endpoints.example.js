/**
 * REFERENCE SERVERLESS / EXPRESS PROXY FOR BLUEWELL VENTURES
 * Deploy this on Vercel / Cloudflare Workers / Render / Node Express.
 * NEVER put RAZORPAY_KEY_SECRET or SHIPROCKET_TOKEN in frontend js/ files.
 *
 * Required Environment Variables:
 *   RAZORPAY_KEY_ID=rzp_live_...
 *   RAZORPAY_KEY_SECRET=...
 *   SHIPROCKET_EMAIL=...
 *   SHIPROCKET_PASSWORD=...
 */

// 1. POST /api/payments/create-order
// Receives { amountPaise, currency: 'INR', receipt, customer }
// Calls https://api.razorpay.com/v1/orders with Basic Auth (RAZORPAY_KEY_ID:RAZORPAY_KEY_SECRET)
// Returns { id, amount, currency } to js/integrations.js

// 2. POST /api/payments/verify
// Receives { razorpay_order_id, razorpay_payment_id, razorpay_signature, orderPayload }
// Computes HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)
// Verifies signature === razorpay_signature, then optionally dispatches to Shiprocket!

// 3. GET /api/shiprocket/serviceability?pickup_postcode=121002&delivery_postcode=...&weight=...&cod=0
// Authenticates via POST https://apiv2.shiprocket.in/v1/external/auth/login (cache token ~9 days)
// Calls GET https://apiv2.shiprocket.in/v1/external/courier/serviceability/
// Returns { serviceable, courierName, etd, codAvailable }

// 4. POST /api/shiprocket/create-order
// Receives { shiprocketPayload } (already formatted to Shiprocket Adhoc schema by js/integrations.js)
// Posts directly to https://apiv2.shiprocket.in/v1/external/orders/create/adhoc
// Returns { order_id, shipment_id, awb_code, courier_name }

// 5. GET /api/shiprocket/track?ref=AWB_OR_ORDER_ID
// Calls https://apiv2.shiprocket.in/v1/external/courier/track/awb/{awb}
// Returns live courier checkpoints to the storefront / Admin Portal.
