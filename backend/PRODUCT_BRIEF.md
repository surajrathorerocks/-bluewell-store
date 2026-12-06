# Bluewell Ventures — Admin product brief

- The owner opens this workspace to add products, maintain variants and stock, review orders and customer records, manage discounts, and adjust public store settings.
- Products have variants; variants have inventory; customers own orders; orders contain immutable line snapshots; return requests refer to the order and items.
- Dashboard: show current catalog and operational status, with clear links to each job.
- Catalog: add and maintain unpublished products and pack variants. Publishing stays an explicit owner action.
- Inventory: enter on-hand counts and low-stock thresholds; no customer checkout can reserve stock until the server workflow exists.
- Orders: inspect submitted orders and update fulfilment status. Never edit totals or payment status in the browser.
- Customers: view customer contact and consent records for support; signup remains unavailable until phone OTP is configured.
- Offers: create and edit discounts; they remain informational until server-side checkout validation is connected.
- Settings: manage public contact, shipping threshold and fee. COD and returns remain off until their provider/policy gates are satisfied.
- Return requests: the route is reserved; the customer return flow remains disabled until the policy is approved.
- Empty database is a real first-run state: do not fabricate seed products, orders, customers, or inventory.

## Design decisions

- Mood: grounded, legible, operational.
- Use emerald for primary actions and crimson only for the signature alert; keep surrounding surfaces near-white and quiet.
- Use Barlow Condensed headings with Barlow body type.
- Keep the persistent labelled sidebar on desktop and a visible menu toggle on mobile; prioritize compact order and stock tables.
- On the dashboard, a right-hand "today" timeline calls out only real low-stock and order events; no hardcoded metrics or events.
