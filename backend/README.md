# Backend setup — Apper

**Status: Apper database and owner console are deployed; customer checkout and commerce workflows are not integrated yet.**

This folder documents the connected Apper backend contract for the Bluewell storefront. Apper owns the live schema and runtime; this local folder keeps the reviewed model and security decisions easy to find without putting credentials or customer data in the website repository.

## Planned production modules

```text
backend/
  README.md
  schema/
    APPROVAL.md          # Apper tables, fields, and relationships
  security/
    ORDER_SAFETY.md      # auth, permissions, bot controls, order workflow
  runbooks/
    LAUNCH_CHECKLIST.md  # providers, privacy notice, catalog, and go-live checks
```

In the Apper app, keep future application code grouped by purpose:

```text
src/
  pages/admin/           # deployed owner console and catalog record view
  pages/account/         # customer's own account, orders, and returns
  services/commerce/     # future catalog sync, checkout, and order workflows
  services/policies/     # row-level access rules; one policy per table
  services/mockData/     # empty/demo-only data; never real customer records
  functions/             # future provider calls; secrets stay in Apper
```

Deployed owner console: https://preview--pico-bluewell-ventures.apper.so

The connected Apper data store ID is `5797`. Do not copy private keys into this repository, the storefront, mock records, or browser storage. The static storefront is not yet connected. Before taking real orders, it must send order requests to server functions that reload prices and stock from Apper before calculating totals.

## Safe initial state

- Product records start as unpublished drafts; no sample product becomes sellable by default.
- Stock starts at zero. Inventory must be explicitly entered by the owner.
- COD is off until an SMS OTP provider and owner approval step are working.
- Prepaid orders remain pending until a signed, server-verified payment webhook succeeds.
- Customer signup stays off until phone OTP is configured.
- Returns stay off until the store owner approves a written policy.
- No customer, order, or inventory records are seeded.

See [the product brief](PRODUCT_BRIEF.md), [future integration guide](INTEGRATION_GUIDE.md), [the schema approval summary](schema/APPROVAL.md), [order safety controls](security/ORDER_SAFETY.md), and [the launch checklist](runbooks/LAUNCH_CHECKLIST.md).
