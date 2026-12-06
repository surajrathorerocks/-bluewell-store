# Backend launch checklist

## Connected backend status

- [x] Owner approved `schema/APPROVAL.md` tables, profiles, and access summary.
- [x] Connected the Apper database and verified the nine business tables and profiles.
- [x] Added row-level policies and separate owner console screens.
- [x] Kept the live business tables empty; no sample customers, orders, products, or stock were seeded.
- [ ] Owner privately provisions and verifies the Admin account.
- [ ] Complete authenticated admin acceptance checks after provisioning.

## Before accepting real orders

- [ ] Select and configure a payment gateway; add secrets through Apper's secret manager.
- [ ] Verify signed payment webhooks, amount, currency, idempotency, and replay behavior.
- [ ] Select an SMS/OTP provider; test resend limits, expiry, lockout, and successful verification.
- [ ] Keep COD disabled until verified phone OTP and owner approval are active.
- [ ] Enter the owner's email privately in Apper and verify the single Admin account.
- [ ] Add and approve real products, variants, prices, photos, and stock. Start stock at zero.
- [ ] Add UPI ID/QR, support email, domain, legal proprietor name, and the approved shipping settings.
- [ ] Publish reviewed privacy, terms, payment, shipping, cancellation, and return/refund policies.
- [ ] Confirm consent, retention, access, correction, deletion, audit, backups, and incident handling.
- [ ] Verify anonymous requests cannot read customer, order, stock, or private settings data.
- [ ] Verify customer accounts cannot access another customer's records or mutate prices, payment, stock, or order state.
