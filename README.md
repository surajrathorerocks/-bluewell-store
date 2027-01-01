# Bluewell Ventures Storefront

Static e-commerce storefront for **Bluewell Ventures** (`bluewellventures.in`) — artisanal Indian coffee powders and single-estate whole-leaf teas.

## Current Setup
- **Design System:** Fizz-inspired aesthetic (`Bagel Fat One` display typography, `DM Sans` body copy, floating pill navbar, full-bleed color-shifting Blend Flip hero stage, rounded bento cards, and chunky dark footer).
- **Ordering Flow:** Online payment gateway is turned **OFF**. Customers build their tasting bag and submit a verified WhatsApp order message.
- **Catalog & Config:** Edit [js/products.js](js/products.js) for products, pack weights, `PROMO_CODES`, and `whatsappNumber`. Edit [js/media-config.js](js/media-config.js) for hero slides, reels, and story plant visuals.
- **Admin:** `admin.html` is unlinked from all public pages (including About Us) and only modifies the current browser's `localStorage`.

## Structure
- `index.html`, `shop.html`, `product.html`, `cart.html`, `about.html`, `contact.html`
- Policy pages: `terms-and-conditions.html`, `cancellation-policy.html`, `shipping-policy.html`, `refund-policy.html`, `privacy-policy.html`
- `css/style.css` — unified design system
- `js/` — `products.js`, `media-config.js`, `backend-client.js`, `integrations.js`, `main.js`
- `backend/` — planning docs & security checklist for future Apper backend integration
