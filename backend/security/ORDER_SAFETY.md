# Customer data and order safety

**Target: production safeguards. These controls are requirements, not a claim that they are active today.**

## Identity and access

- Require verified phone OTP for customer signup and access to order history/returns.
- Create one owner Admin account privately in Apper. Disable public Admin signup and do not place the owner's email or password in source code.
- Enforce permissions in Apper row-level policies; UI hiding is not a security boundary.
- Keep customer address/phone data visible only to the owner Admin and the matching customer.
- Store gateway and SMS credentials only as Apper secrets; never collect or store card numbers.

## Bot and fake-order controls

- Rate-limit OTP sends, OTP verification, signups, and order creation by account, phone, and IP; apply cooldowns and temporary lockouts.
- Add a bot challenge on signup/order flows when traffic is suspicious or exceeds normal thresholds.
- Require phone verification before an order can advance. Keep COD disabled until OTP and owner approval are active.
- Recalculate item prices and totals on the server from active catalog rows; reject unpublished, inactive, or out-of-stock items.
- Reserve stock atomically during order creation, expire abandoned reservations, and prevent inventory from going below zero.
- Use a unique idempotency key so retries do not create duplicate orders.
- Change prepaid payment status only after verifying the gateway webhook signature and amount server-side. A redirect, client event, or uploaded screenshot is never proof of payment.
- Validate all state transitions server-side and record an audit trail for order, stock, refund, and admin changes.

## Privacy and retention

- Collect only the customer information needed for delivery, account security, and customer support.
- Before collecting real details, show a standalone privacy notice that lists data and purpose, and capture separate, affirmative consent for each optional purpose such as marketing.
- Provide a clear route for access, correction, consent withdrawal, and deletion requests.
- Set and document a retention period before storing live records; restrict staff access and avoid logging phone numbers, addresses, OTPs, or tokens.
- The final notice and retention schedule need business review before launch. The applicable Indian DPDP rules have staggered commencement dates.

## Current blockers before production orders

Payment gateway and SMS/OTP provider are not selected; UPI ID/QR, support email, domain, approved real catalog, legal proprietor name, privacy notice, and return policy are not supplied. Keep payment, signup, COD, returns, and publishing gates off until their requirements are satisfied.
