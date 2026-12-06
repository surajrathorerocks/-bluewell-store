# Integration guide — available now and next

## Deployed now

- Apper project: `8efbc7f7c39d4691a9049722765864f1`; data store: `5797`.
- Owner console preview: https://preview--pico-bluewell-ventures.apper.so
- `/admin` is gated to `Admin_c`; backend row policies remain the data-access boundary.
- The console creates and edits products, pack variants, inventory, discounts, and public store settings. Products can be archived to preserve history.
- Orders and customer records are read-only in the console. Order fulfilment status changes follow the allowed transition map; totals and payment state are not editable in the browser.
- Return intake, customer signup, COD, and checkout payment are visibly disabled. No sample or test business records were created.

## Still to integrate

The separate static storefront in this repository still uses `js/products.js` and browser `localStorage` for its cart. Its WhatsApp checkout does not create an Apper order. Do not treat a WhatsApp message, client price, or payment screenshot as an accepted order or payment.

Keep future code grouped by purpose in the Apper project:

```text
src/
  services/commerce/       # catalog queries, server-validated cart/order workflow
  pages/account/           # customer OTP access, orders, and returns
  pages/admin/             # owner console pages/components
  functions/               # checkout, OTP, gateway webhook and notifications
```

Integration sequence:

1. Provision the owner account privately in Apper. Never put its email/password in this repository or chat.
2. Choose an India-ready gateway and SMS/OTP provider; store credentials in Apper secrets.
3. Implement authenticated server functions for phone verification and idempotent order creation. Re-read product/variant prices and stock server-side, calculate shipping/discounts, reserve stock atomically, and rate-limit/challenge suspicious traffic.
4. Add signed gateway webhooks; only a verified webhook may mark prepaid orders paid. Do not enable COD before OTP and manual review controls are live.
5. Connect the public catalog to published Apper products and active variants; verify stock availability server-side at checkout.
6. Approve and publish privacy, retention, shipping, cancellation, and return/refund policies before collecting customer data or requests.
7. Run the owner's authenticated acceptance checks in the preview, then configure the business domain and production go-live settings.

The browser was checked for public landing, sign-in, closed signup, and anonymous `/admin` redirection. No authenticated CRUD flow was run because the private owner account has not been provisioned in this workspace.
