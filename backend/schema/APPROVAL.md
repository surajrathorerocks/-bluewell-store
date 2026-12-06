# Apper schema and access proposal

**Approved and connected.** This file records the model approved by the owner before provisioning. Apper data store ID: `5797`. The connected schema was verified, and no sample business records were created.

## Tables

| Table | Purpose and key data | Initial state |
|---|---|---|
| `Products` | Name, category, description, tasting notes, brew guide, image, publication status | Draft / unpublished |
| `ProductVariants` | Product, pack size, SKU, price, active status | Inactive until catalog approval |
| `Inventory` | Variant, on-hand quantity, reserved quantity, low-stock threshold | Zero stock; Admin only |
| `Customers` | Auth account link, name, verified phone, delivery details, consent timestamps | No records; signup off |
| `Orders` | Customer, idempotency key, totals, address snapshot, payment and fulfillment states | Created server-side only |
| `OrderItems` | Order, customer, variant, quantity, immutable product/pack/price snapshot | Created with validated order; customer lookup supports one-hop owner-only row security |
| `ReturnRequests` | Customer, order/item, reason, status, private admin notes | Disabled until policy approval |
| `Discounts` | Code, discount value, eligibility, validity window, active state | No active discounts |
| `StoreSettings` | ₹70 shipping below ₹999, free from ₹999, COD flag, safe public contact/payment display | COD off; no private credentials |

## Profiles and access

- **Admin:** one privately provisioned owner account; no public Admin signup; full access to store records and settings.
- **Customer:** signup requires phone OTP. May access only their own customer record, orders, and returns. Signup remains off until an OTP provider is configured.
- **Anonymous:** read-only access to published products/variants and explicitly public store settings. No access to customer data, inventory, addresses, orders, returns, or private settings.
- Customers cannot set prices, totals, inventory, payment status, or fulfillment status. Order creation, pricing, stock reservation, and payment state changes are server-controlled.

## Relationships

`Products → ProductVariants → Inventory`; `Customers → Orders → OrderItems`; `Orders → ReturnRequests`. `Discounts` are checked server-side. `StoreSettings` contains only public display settings and non-secret shipping configuration.

The live schema, fields, inventory, policies, and permissions remain editable after the one-time mock-to-live connection. The schema is now provisioned. Future schema and policy edits must use Apper database edit tools and be reflected in the frontend code.
