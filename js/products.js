/**
 * BLUEWELL VENTURES - MASTER CATALOG & DYNAMIC STORE CONFIGURATION
 * Supports:
 * 1. Adding, editing, or deleting products & changing product images anytime
 *    (via this file OR interactively in admin.html with localStorage persistence & JS export).
 * 2. Standard pack weights (250g, 500g, 1kg, 2.5kg for coffee; 100g-1kg for tea).
 * 3. Custom Coffee Powder Grind options.
 * 4. WhatsApp OTP Verification, Direct Merchant UPI (`Krishnaraj35353@ibl`) + QR (`assets/bluewell-upi-qr.svg`), & Admin COD Toggle (`codEnabled`).
 */

const CATALOG_STORAGE_KEY = 'bluewell_custom_catalog_v1';
const CONFIG_STORAGE_KEY = 'bluewell_store_config_v1';

const COFFEE_GRIND_OPTIONS = [
  { id: "filter-fine", label: "South Indian Filter Powder (Fine)", default: true },
  { id: "espresso-fine", label: "Espresso / Moka Pot Powder (Extra Fine)" },
  { id: "pourover-medium", label: "Pour-Over / Drip Coffee Powder (Medium)" },
  { id: "frenchpress-coarse", label: "French Press / Cold Brew (Coarse Powder)" },
  { id: "whole-bean", label: "Whole Roasted Beans (Unmilled)" }
];

const DEFAULT_PRODUCTS = [
  {
    id: 1,
    sku: "BWV-COF-001",
    name: "Monsoon Malabar Dark Roast Coffee Powder",
    category: "coffee",
    categoryLabel: "Artisanal Coffee Powder",
    roastOrGrade: "Dark Estate Roast • 100% Arabica",
    origin: "Malabar Coast & Chikmagalur, Karnataka",
    tagline: "Bold, low-acid dark roast ground fresh for rich South Indian filter & espresso cups.",
    description: "Exposed to warm Arabian Sea monsoon winds and slow-roasted in small batches, this full-bodied coffee powder delivers velvety crema with deep notes of dark cocoa, smoky clove, and roasted hazelnut.",
    tastingNotes: ["Dark Chocolate", "Smoky Spice", "Roasted Hazelnut"],
    imageIsPlaceholder: false,
    image: "images/product-1-malabar.svg",
    grindOptions: COFFEE_GRIND_OPTIONS,
    brewGuide: {
      equipment: "Brass South Indian Filter / Moka Pot / French Press",
      ratio: "15g coffee powder to 220ml water",
      temp: "92°C – 94°C",
      time: "4 minutes steep / decoction time"
    },
    variants: [
      { label: "250g Pouch", weight: "250g", price: 449, default: true },
      { label: "500g Pouch", weight: "500g", price: 849 },
      { label: "1 Kg Roaster Pack", weight: "1kg", price: 1599 },
      { label: "2.5 Kg Cafe Bulk", weight: "2.5kg", price: 3799 }
    ]
  },
  {
    id: 2,
    sku: "BWV-TEA-002",
    name: "Darjeeling First Flush Royal Black Tea",
    category: "tea",
    categoryLabel: "Single Estate Whole-Leaf Tea",
    roastOrGrade: "FTGFOP1 First Flush • Spring Harvest",
    origin: "High-Elevation Gardens, Darjeeling",
    tagline: "Crisp Himalayan spring leaves with signature muscatel and orchard blossom aromatics.",
    description: "Plucked during the mist-cooled spring harvest in Darjeeling, this whole-leaf black tea brews into a luminous champagne-gold liquor layered with muscatel grape, wildflower honey, and summer peach.",
    tastingNotes: ["Muscatel Grape", "Spring Blossom", "Summer Peach"],
    imageIsPlaceholder: false,
    image: "images/product-2-darjeeling.svg",
    grindOptions: [
      { id: "whole-leaf", label: "Whole Leaf (FTGFOP1 Grade)", default: true }
    ],
    brewGuide: {
      equipment: "Porcelain Teapot / Glass Infuser",
      ratio: "2.5g whole leaf to 200ml spring water",
      temp: "85°C (never boiling water)",
      time: "3 to 4 minutes"
    },
    variants: [
      { label: "100g Tin Caddy", weight: "100g", price: 499, default: true },
      { label: "250g Pouch", weight: "250g", price: 1099 },
      { label: "500g Pouch", weight: "500g", price: 1999 },
      { label: "1 Kg Estate Caddy", weight: "1kg", price: 3699 }
    ]
  },
  {
    id: 3,
    sku: "BWV-COF-003",
    name: "Chikmagalur Estate Medium Roast Coffee Powder",
    category: "coffee",
    categoryLabel: "Artisanal Coffee Powder",
    roastOrGrade: "Medium Omni-Roast • Shade-Grown Arabica",
    origin: "Baba Budangiri Hills, Chikmagalur",
    tagline: "Silky salted-caramel sweetness balanced by bright orchard citrus and toasted almond.",
    description: "Grown under native silver-oak shade in the birthplace of Indian coffee and precision-ground to order, this medium roast coffee powder shines in pour-overs, drip makers, and morning filter brews.",
    tastingNotes: ["Salted Caramel", "Citrus Zest", "Toasted Almond"],
    imageIsPlaceholder: false,
    image: "images/product-3-chikmagalur.svg",
    grindOptions: COFFEE_GRIND_OPTIONS,
    brewGuide: {
      equipment: "Pour-Over (V60) / Aeropress / South Indian Filter",
      ratio: "1:15 ratio (16g coffee powder to 240ml water)",
      temp: "90°C – 92°C",
      time: "2 minutes 45 seconds"
    },
    variants: [
      { label: "250g Pouch", weight: "250g", price: 429, default: true },
      { label: "500g Pouch", weight: "500g", price: 799 },
      { label: "1 Kg Roaster Pack", weight: "1kg", price: 1499 },
      { label: "2.5 Kg Cafe Bulk", weight: "2.5kg", price: 3499 }
    ]
  },
  {
    id: 4,
    sku: "BWV-TEA-004",
    name: "Kashmiri Saffron Kahwa Green Tea",
    category: "tea",
    categoryLabel: "Specialty Botanical Tea",
    roastOrGrade: "Pampore Mongra Saffron • Whole Spice Blend",
    origin: "Kashmir Valley & Kangra Gardens",
    tagline: "Fragrant Himalayan green tea infused with pure saffron strands and crushed green cardamom.",
    description: "An heirloom warming infusion blending tender Himalayan green tea leaves with crimson Pampore saffron stigmas, Malabar green cardamom pods, and sweet Ceylon cinnamon bark.",
    tastingNotes: ["Pure Saffron", "Green Cardamom", "Sweet Cinnamon Bark"],
    imageIsPlaceholder: false,
    image: "images/product-4-kahwa.svg",
    grindOptions: [
      { id: "whole-spice-leaf", label: "Whole Leaf & Crushed Spice Blend", default: true }
    ],
    brewGuide: {
      equipment: "Traditional Brass Samovar or Saucepan",
      ratio: "2g blend to 180ml water",
      temp: "80°C – 85°C",
      time: "2 to 3 minutes gentle steep (garnish with sliced almonds)"
    },
    variants: [
      { label: "150g Glass Jar", weight: "150g", price: 549, default: true },
      { label: "300g Pouch", weight: "300g", price: 999 },
      { label: "500g Pouch", weight: "500g", price: 1599 },
      { label: "1 Kg Estate Caddy", weight: "1kg", price: 2899 }
    ]
  }
];

const DEFAULT_STORE_CONFIG = {
  name: "Bluewell Ventures",
  legalBusinessName: "Bluewell Ventures",
  whatsappNumber: "",
  whatsappDisplay: "",
  supportEmail: "support@bluewellventures.in",
  customDomain: "bluewellventures.in",
  upiId: "Krishnaraj35353@ibl",
  upiQrImage: "assets/bluewell-upi-qr.svg",
  freeShippingThreshold: 999,
  flatShippingFee: 70,
  // Payment & Verification Toggles (Controllable via Admin Portal)
  codEnabled: true,
  whatsappOtpEnabled: false,
  whatsappPaymentEnabled: false,
  onlineGatewayEnabled: true,
  gatewayProvider: "razorpay", // "razorpay" | "cashfree" | "phonepe"
  gatewayMode: "sandbox",      // "sandbox" | "live"
  gatewayPublicKey: "",        // Publishable Key ID only (never put secret keys in frontend)
  gatewayCreateOrderEndpoint: "",
  gatewayVerifyEndpoint: "",
  // Shiprocket Delivery Integration Config
  shiprocketEnabled: true,
  shiprocketPickupPincode: "121002",
  shiprocketPickupLocation: "Primary",
  shiprocketServiceabilityEndpoint: "",
  shiprocketCreateOrderEndpoint: "",
  shiprocketTrackEndpoint: "",
  // Connected Apper Backend Info
  apperProjectId: "8efbc7f7c39d4691a9049722765864f1",
  apperDataStoreId: "5797",
  apperConsoleUrl: "https://preview--pico-bluewell-ventures.apper.so"
};

const PROMO_CODES = {
  WELCOME10: {type: 'percent',value: 10, desc: '10% off on first brew'},
  BREWFREE: {type: 'flat', value: 100, desc: '₹100 off on orders above ₹500'}
};

function getCatalogProducts() {
  try {
    const raw = localStorage.getItem(CATALOG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error("Catalog load error", e);
  }
  return DEFAULT_PRODUCTS.map(p => JSON.parse(JSON.stringify(p)));
}

function saveCatalogProducts(productsList) {
  localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(productsList));
  window.PRODUCTS = productsList;
}

function resetCatalogProducts() {
  localStorage.removeItem(CATALOG_STORAGE_KEY);
  window.PRODUCTS = DEFAULT_PRODUCTS.map(p => JSON.parse(JSON.stringify(p)));
  return window.PRODUCTS;
}

function getStoreConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const cleanEmail = (!parsed.supportEmail || parsed.supportEmail === 'ginsane956@gmail.com')
          ? DEFAULT_STORE_CONFIG.supportEmail
          : parsed.supportEmail;
        const cleanWa = parsed.whatsappNumber === '918130350101' ? '' : (parsed.whatsappNumber || '');
        const cleanDomain = (!parsed.customDomain || parsed.customDomain === 'bluewellventure.in')
          ? DEFAULT_STORE_CONFIG.customDomain
          : parsed.customDomain;
        return {
          ...DEFAULT_STORE_CONFIG,
          ...parsed,
          supportEmail: cleanEmail,
          customDomain: cleanDomain,
          whatsappNumber: cleanWa,
          whatsappDisplay: cleanWa ? (parsed.whatsappDisplay || '') : '',
          upiId: parsed.upiId || DEFAULT_STORE_CONFIG.upiId,
          upiQrImage: parsed.upiQrImage || DEFAULT_STORE_CONFIG.upiQrImage
        };
      }
    }
  } catch (e) {
    console.error("Config load error", e);
  }
  return { ...DEFAULT_STORE_CONFIG };
}

function saveStoreConfig(newConfig) {
  const merged = { ...getStoreConfig(), ...newConfig };
  localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(merged));
  Object.assign(STORE_CONFIG, merged);
  return merged;
}

let PRODUCTS = getCatalogProducts();
let STORE_CONFIG = getStoreConfig();
