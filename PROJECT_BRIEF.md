# Bluewell Ventures — Project Brief

## Goal

Review and correct the existing ecommerce store, then prepare it for launch. Use the Apper plugin as the backend platform. Keep storefront, admin, and backend modules separate and clearly documented. The approved Apper database is connected. Storefront integration and production commerce workflows remain to be implemented.

## Brand and audience

- **Store name:** Bluewell Ventures
- **Products:** Indian tea and coffee
- **Target customers:** Urban shoppers
- **Personality:** Playful and youthful
- **Visual direction:** Warm tea-house palette with saffron accents, deep green, cream surfaces, subtle natural-paper texture, Lora headings, and DM Sans body text. Center the supplied Bluewell emblem with a ™ mark at the top in a compact sticky brand row, with navigation in a separate row beneath it.

## Catalog

- The four current catalog entries are examples, not approved products. Keep all unpublished until the owner supplies real names, variants, prices, photos, and stock.
- Keep the product catalog easy to expand as new products are added.
- Keep product prices within **₹400–₹4,000**.
- Use sample photos until the user supplies real product photos.

## Storefront pages and features

- Home
- Shop / product listing
- Product details
- About
- Contact
- Cart and checkout
- Offers banner
- Shipping information
- FAQs

The existing project combines cart and checkout on the Cart page; keep that arrangement unless implementation calls for a change.

### Storefront implementation requirements

- Design mobile-first for shoppers using phones; check each page at **375px** width.
- Use a hamburger menu on mobile and keep interactive buttons at least **44px** tall.
- The cart must add items, change quantities, remove items, calculate totals, and persist across refreshes with `localStorage`.
- Checkout should collect the customer's name, phone, and delivery address, then open a prefilled WhatsApp order message to the configured store number.
- Show a clearly labelled UPI ID and QR placeholder until the real payment details are provided. Never present a placeholder QR as scannable.
- Give every page a unique title, meta description, and Open Graph metadata. Give every product image descriptive alt text.
- Use Google Fonts, smooth transitions, subtle hover effects, and Indian Rupee formatting with `₹`.
- Show a floating WhatsApp button on every page, connected to the owner's number **+91 81303 50101**.
- Keep the code formatted and commented so a beginner can maintain it.
- Provide exact local preview instructions after implementation.

## Ordering, payment, and contact

- The owner wants prepaid and cash-on-delivery orders. Both payment flows remain unavailable until providers and verification are configured.
- Prepaid orders must remain pending until a verified payment-gateway webhook confirms payment. Never trust a browser redirect, client-supplied price, or screenshot as proof of payment.
- COD must stay disabled until verified phone OTP is configured, then require OTP verification and owner approval before fulfillment.
- Support WhatsApp enquiries.
- Show WhatsApp and email as customer contact options.
- Require customer accounts with phone OTP before viewing orders or requesting returns. Do not enable customer signup until the OTP provider is configured.
- The store owner is the only Admin. Their personal email will be entered privately in Apper; never put it in source files or chat. Public Admin signup stays off.
- Collect only customer details needed to fulfill and support an order. Do not collect or store payment-card data.
- Do not use placeholder phone numbers, email addresses, UPI IDs, payment QR codes, or unverified payment claims.
- The support email, UPI ID, domain, gateway, and OTP provider have not yet been provided. Keep payment/account features disabled until configured.
- Inventory starts at zero. Keep catalog items unpublished until approved real product data arrives.
- Keep returns disabled until the owner approves a return/refund policy.
- Shipping: **₹70 below ₹999; free from ₹999 and above**.

## Backend and admin portal

Use the **Apper plugin** for backend integration, persistent storage, and customer login. Connect the existing storefront to the Apper backend. Keep backend, security policies, and admin screens in clearly named production modules.

Provide a secure admin portal with tools to manage:

- Products and product details
- Inventory and stock
- Orders and order status
- Returns
- Customer details
- Discounts and offers
- Shipping settings
- Store settings

Protect customer data so customers can access only their own account and order information, while authorized store administrators can manage store records. Do not expose backend secrets in the storefront.

Organize the new admin interface, backend integration, and related files into separate, clearly named folders or modules, and connect them to the existing app.

## Launch readiness

- Review the existing code before making corrections.
- Confirm product, shipping, payment, and business claims before presenting them as facts.
- The existing static storefront is not yet connected to the new Apper project.
- The Apper database and owner-only admin console are deployed. The local static storefront is still separate and does not create Apper orders.
- Legal structure: sole proprietorship. Use Bluewell Ventures as the public store name; add the legal proprietor name before launch.
- Add a standalone privacy notice and explicit, purpose-limited consent before collecting customer data. Explain access, correction, and deletion requests; set a retention schedule before storing live records. Review the final notice for the business before launch.
- Add server-side validation and rate limits to signup, OTP, and order routes; challenge suspicious/repeated requests; use OTP verification, idempotency keys, server-side price/stock checks, inventory reservation, and verified payment webhooks. Never expose secrets or trust browser-supplied totals.
- No real inventory or customer records exist. Do not seed fake products, customer records, or orders into the live database.
- Configure the real domain, support email, UPI details, gateway, OTP provider, catalog, and business policies before accepting live orders.

## Apper implementation status

- Apper project created for Bluewell Ventures Store: `8efbc7f7c39d4691a9049722765864f1`.
- **Live Apper database connected** with data store ID `5797`. The connected schema was verified after setup.
- The nine approved business tables are present: Products, ProductVariants, Inventory, Customers, Orders, OrderItems, ReturnRequests, Discounts, and StoreSettings.
- Profiles present: Admin (owner-only provisioning), Customer (signup remains disabled), and PublicProfile. The Admin app identity and safe post-login redirect were also configured.
- No sample business records were seeded. Products, stock, customers, orders, and discounts remain empty. The live console has a first-run empty state.
- Apper created the tables and row-level access policies. An owner-only console is deployed at https://preview--pico-bluewell-ventures.apper.so. It manages products, pack variants, inventory, discounts and public store settings; it reads orders/customers and allows guarded fulfilment status changes. The local static storefront is still separate.
- The connected database remains editable in Apper. The earlier one-time mock-to-live connection has already happened; future schema and policy changes must use Apper's database edit tools.
- Browser verification: public home and sign-in loaded; unauthenticated `/admin` redirected to sign-in; the public signup route showed the closed-account message without a signup form; the 375px public landing layout rendered without horizontal overflow; no browser console errors were recorded. Admin CRUD and mobile admin views still require the owner account to be privately provisioned and signed in for end-to-end verification.

### Connected Apper data model

Tables:

1. `Products` — name, category, description, tasting notes, brew guide, image, and Draft/Published/Archived state. Start as Draft.
2. `ProductVariants` — product, pack size, SKU, price, and active state.
3. `Inventory` — variant, on-hand, reserved, and low-stock threshold. Start at zero; Admin only.
4. `Customers` — auth account link, name, verified phone, delivery details, and consent timestamps.
5. `Orders` — customer, idempotency reference, totals, address snapshot, payment state, and fulfillment state. Create and price server-side.
6. `OrderItems` — order, customer lookup (for one-hop own-customer row security), variant, quantity, and immutable name/price/pack snapshots.
7. `ReturnRequests` — customer, order/item, reason, status, and private admin resolution notes. Keep disabled until a return policy is approved.
8. `Discounts` — code, value, eligibility, time window, and active state. No active offers until approved.
9. `StoreSettings` — shipping rate/threshold, COD-enabled flag (false initially), and public contact/payment display. Provider credentials stay in Apper secrets.

Profiles and access:

- `Admin` — one privately provisioned owner account; public signup disabled; full store access.
- `Customer` — phone-OTP profile reserved; may read only their own records. Signup and direct client writes remain disabled until OTP and validated server-side workflows are configured.
- Anonymous visitors — read-only access to Published products/variants and explicitly public settings. No customer, inventory, order, address, discount-management, or return access.
- Customers cannot directly alter personal records, prices, totals, payment state, inventory, or order status. Customer/order writes need validated server-side workflows; payment-state changes must come only from verified gateway webhooks. COD stays disabled until OTP and owner approval are active.
- Inventory counts and customer personal details remain private to Admin and the customer who owns the record, respectively.

This model was explicitly approved before connection. It is now provisioned in Apper; tables, fields, inventory, policies, and permissions remain editable afterward.

### Discovery decisions recorded

- Order types: prepaid and COD desired; COD disabled until phone OTP and owner approval are active.
- Payment gateway and SMS/OTP provider: none yet.
- Customer access: phone OTP account required for order/return access.
- Admin access: owner only; personal email entered privately in Apper.
- Stock: zero until real quantities are added.
- Shipping: ₹70 below ₹999; free from ₹999.
- Legal structure: sole proprietorship; public name Bluewell Ventures; add proprietor's legal name before launch.
- Privacy and returns: review requirements; no policy approved yet; returns disabled.
- Product data: existing four entries are examples and remain unpublished.

India data-protection reference: [Digital Personal Data Protection Rules, 2025 (MeitY Gazette)](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf). Confirm business-specific launch obligations before going live.
