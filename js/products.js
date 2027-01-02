/**
 * BLUEWELL VENTURES - MASTER CATALOG & DYNAMIC STORE CONFIGURATION
 * Supports:
 * 1. Adding, editing, or deleting products & changing product images anytime
 *    (via this file OR interactively in admin.html with localStorage persistence & JS export).
 * 2. Standard pack weights (250g, 500g, 1kg, 2.5kg for coffee; 100g-1kg for tea).
 * 3. Custom Coffee Powder Grind options.
 * 4. WhatsApp OTP Verification, Direct Merchant UPI (`Krishnaraj35353@ibl`) + QR (`assets/bluewell-upi-qr.svg`), & Admin COD Toggle (`codEnabled`).
 */

const LEGACY_CATALOG_STORAGE_KEYS = ['bluewell_custom_catalog_v1', 'bluewell_custom_catalog_v2'];
const LEGACY_CATALOG_STORAGE_KEY = 'bluewell_custom_catalog_v1';
const CATALOG_STORAGE_KEY = 'bluewell_custom_catalog_v3';
const CONFIG_STORAGE_KEY = 'bluewell_store_config_v1';

const COFFEE_GRIND_OPTIONS = [
  { id: "filter-fine", label: "South Indian Filter Powder (Fine)", default: true },
  { id: "espresso-fine", label: "Espresso / Moka Pot Powder (Extra Fine)" },
  { id: "pourover-medium", label: "Pour-Over / Drip Coffee Powder (Medium)" },
  { id: "frenchpress-coarse", label: "French Press / Cold Brew (Coarse Powder)" },
  { id: "whole-bean", label: "Whole Roasted Beans (Unmilled)" }
];

const BOTTLE_PACK_OPTIONS = [
  { id: "glass-bottle", label: "Transparent Glass Bottle (Airtight Seal)", default: true }
];

const DEFAULT_PRODUCTS = [
  {
    id: 1,
    sku: "BWV-PC-001",
    name: "Pure Classic",
    category: "coffee",
    categoryLabel: "Freeze Dried Instant Coffee",
    roastOrGrade: "Medium-Dark Roast • 100% Pure Arabica",
    origin: "100% Pure Arabica Beans • India",
    tagline: "Rich roasted aroma, clean bold body, and silky golden crema in every instant spoonful.",
    description: "Pure Classic is 100% pure Arabica freeze-dried instant coffee sealed airtight in transparent glass to lock in bold aroma, smooth crema, and clean roasted depth.",
    tastingNotes: ["Roasted Arabica", "Caramel Crema", "Bold Finish"],
    imageIsPlaceholder: false,
    image: "images/labels/pure-classic.jpg",
    labelImage: "images/labels/pure-classic.jpg",
    bottlePhoto: "", // Drop real transparent bottle photo path here (e.g. "images/bottles/pure-classic.webp")
    heroBg: "#f7cf97",
    cardBg: "#fff3e2",
    labelPrimary: "#754024",
    labelAccent: "#d36e2c",
    siteAccent: "#e06d22",
    inkColor: "#2c1608",
    darkHero: false,
    granuleDark: "#2a160c",
    granuleMid: "#522d19",
    granuleLight: "#824c2b",
    grindOptions: BOTTLE_PACK_OPTIONS,
    brewGuide: {
      equipment: "Hot Mug / Frother / Iced Glass",
      ratio: "1 tsp (2g) per 150–180ml hot water or milk",
      temp: "80°C – 90°C (or cold milk for iced)",
      time: "Stir 5 seconds — dissolves instantly"
    },
    variants: [
      { label: "50g Glass Bottle", weight: "50g", price: 249, inStock: false },
      { label: "100g Glass Bottle", weight: "100g", price: 449, default: true, inStock: true },
      { label: "250g Glass Bottle", weight: "250g", price: 999, inStock: false },
      { label: "500g Glass Bottle", weight: "500g", price: 1849, inStock: false }
    ]
  },
  {
    id: 2,
    sku: "BWV-NH-002",
    name: "Nutty Hazelnut",
    category: "coffee",
    categoryLabel: "Flavoured Freeze Dried Coffee",
    roastOrGrade: "Smooth Aromatic Roast • 100% Pure Arabica",
    origin: "100% Pure Arabica Beans • India",
    tagline: "Toasted praline hazelnut aroma folded into smooth, full-bodied Arabica coffee crystals.",
    description: "Warm toasted hazelnut meets bold freeze-dried 100% Arabica crystals inside a reusable transparent glass bottle. Smooth, nutty, and rich whether poured hot or shaken iced.",
    tastingNotes: ["Toasted Hazelnut", "Warm Praline", "Velvety Sip"],
    imageIsPlaceholder: false,
    image: "images/labels/nutty-hazelnut.jpg",
    labelImage: "images/labels/nutty-hazelnut.jpg",
    bottlePhoto: "", // Drop real transparent bottle photo path here
    heroBg: "#dfc0d4",
    cardBg: "#f8edf4",
    labelPrimary: "#3d2539",
    labelAccent: "#a57091",
    siteAccent: "#a95f8e",
    inkColor: "#241321",
    darkHero: false,
    granuleDark: "#24151e",
    granuleMid: "#482838",
    granuleLight: "#6d4057",
    grindOptions: BOTTLE_PACK_OPTIONS,
    brewGuide: {
      equipment: "Hot Mug / Frother / Cold Shaker",
      ratio: "1 tsp (2g) per 150–180ml milk or water",
      temp: "80°C – 90°C (or chilled milk)",
      time: "Stir 5 seconds — smooth crema"
    },
    variants: [
      { label: "50g Glass Bottle", weight: "50g", price: 269, inStock: false },
      { label: "100g Glass Bottle", weight: "100g", price: 479, default: true, inStock: true },
      { label: "250g Glass Bottle", weight: "250g", price: 1049, inStock: false },
      { label: "500g Glass Bottle", weight: "500g", price: 1949, inStock: false }
    ]
  },
  {
    id: 3,
    sku: "BWV-FV-003",
    name: "French Vanilla",
    category: "coffee",
    categoryLabel: "Flavoured Freeze Dried Coffee",
    roastOrGrade: "Balanced Medium Roast • 100% Pure Arabica",
    origin: "100% Pure Arabica Beans • India",
    tagline: "Creamy custard-vanilla perfume meeting crisp, bright freeze-dried Arabica — sublime hot or iced.",
    description: "Balanced medium-roast 100% Arabica crystals infused with silky French vanilla notes, sealed in clear glass so every scoop bursts with café-grade aroma.",
    tastingNotes: ["Vanilla Bean", "Silky Cream", "Sweet Aroma"],
    imageIsPlaceholder: false,
    image: "images/labels/french-vanilla.jpg",
    labelImage: "images/labels/french-vanilla.jpg",
    bottlePhoto: "", // Drop real transparent bottle photo path here
    heroBg: "#c4dee8",
    cardBg: "#ebf4f8",
    labelPrimary: "#29445a",
    labelAccent: "#91aeb9",
    siteAccent: "#3a7396",
    inkColor: "#142634",
    darkHero: false,
    granuleDark: "#251a13",
    granuleMid: "#4c3526",
    granuleLight: "#6f4e37",
    grindOptions: BOTTLE_PACK_OPTIONS,
    brewGuide: {
      equipment: "Hot Mug / Iced Latte Glass",
      ratio: "1 tsp (2g) per 150–180ml milk or water",
      temp: "80°C – 88°C (or over ice)",
      time: "Stir 5 seconds — velvety finish"
    },
    variants: [
      { label: "50g Glass Bottle", weight: "50g", price: 269, inStock: false },
      { label: "100g Glass Bottle", weight: "100g", price: 479, default: true, inStock: true },
      { label: "250g Glass Bottle", weight: "250g", price: 1049, inStock: false },
      { label: "500g Glass Bottle", weight: "500g", price: 1949, inStock: false }
    ]
  },
  {
    id: 4,
    sku: "BWV-RC-004",
    name: "Rich Chocolate",
    category: "coffee",
    categoryLabel: "Flavoured Freeze Dried Coffee",
    roastOrGrade: "Indulgent Dark Roast • 100% Pure Arabica",
    origin: "100% Pure Arabica Beans • India",
    tagline: "Deep roasted cocoa luxury blended with rich Arabica beans for an effortless café-style mocha.",
    description: "Deep dark cocoa character layered over robust freeze-dried 100% Arabica instant coffee. Crafted for rich hot mochas and frosty café-style cold coffees.",
    tastingNotes: ["Dark Cocoa", "Mocha Depth", "Lingering Finish"],
    imageIsPlaceholder: false,
    image: "images/labels/rich-chocolate.jpg",
    labelImage: "images/labels/rich-chocolate.jpg",
    bottlePhoto: "", // Drop real transparent bottle photo path here
    heroBg: "#7b4833",
    cardBg: "#f2e5dc",
    labelPrimary: "#633320",
    labelAccent: "#b47642",
    siteAccent: "#c97b38",
    inkColor: "#fff6ea",
    darkHero: true,
    granuleDark: "#1f0e07",
    granuleMid: "#452112",
    granuleLight: "#6e3820",
    grindOptions: BOTTLE_PACK_OPTIONS,
    brewGuide: {
      equipment: "Hot Mug / Frother / Cold Mocha Glass",
      ratio: "1 tsp (2g) per 150–180ml milk or water",
      temp: "82°C – 92°C (or chilled milk)",
      time: "Stir 5 seconds — instant café mocha"
    },
    variants: [
      { label: "50g Glass Bottle", weight: "50g", price: 269, inStock: false },
      { label: "100g Glass Bottle", weight: "100g", price: 479, default: true, inStock: true },
      { label: "250g Glass Bottle", weight: "250g", price: 1049, inStock: false },
      { label: "500g Glass Bottle", weight: "500g", price: 1949, inStock: false }
    ]
  }
];

// Immutable official business identity & payment destinations.
// To change WhatsApp number, UPI ID, or QR code, edit ONLY this block in source code (never via localStorage).
const OFFICIAL_STORE_IDENTITY = Object.freeze({
  whatsappNumber: "919625715724",
  whatsappDisplay: "+91 96257 15724",
  supportEmail: "support@bluewellventures.in",
  customDomain: "bluewellventures.in",
  upiId: "Krishnaraj35353@ibl",
  upiQrImage: "assets/bluewell-upi-qr.svg"
});

const DEFAULT_STORE_CONFIG = Object.freeze({
  name: "Bluewell Ventures",
  legalBusinessName: "Bluewell Ventures",
  whatsappNumber: OFFICIAL_STORE_IDENTITY.whatsappNumber,
  whatsappDisplay: OFFICIAL_STORE_IDENTITY.whatsappDisplay,
  supportEmail: OFFICIAL_STORE_IDENTITY.supportEmail,
  customDomain: OFFICIAL_STORE_IDENTITY.customDomain,
  upiId: OFFICIAL_STORE_IDENTITY.upiId,
  upiQrImage: OFFICIAL_STORE_IDENTITY.upiQrImage,
  freeShippingThreshold: 999,
  flatShippingFee: 70,
  // Payment & Verification Toggles (WhatsApp ordering active; online payment gateway turned OFF)
  codEnabled: false,
  whatsappOtpEnabled: true,
  whatsappPaymentEnabled: true,
  onlineGatewayEnabled: false,
  gatewayProvider: "razorpay", // Disabled — using WhatsApp order method
  gatewayMode: "disabled",     // "disabled" | "sandbox" | "live"
  gatewayPublicKey: "",        // Publishable Key ID only (never put secret keys in frontend)
  gatewayCreateOrderEndpoint: "",
  gatewayVerifyEndpoint: "",
  // Shiprocket Delivery Integration Config
  shiprocketEnabled: false,
  shiprocketPickupPincode: "121002",
  shiprocketPickupLocation: "Primary",
  shiprocketServiceabilityEndpoint: "",
  shiprocketCreateOrderEndpoint: "",
  shiprocketTrackEndpoint: "",
  // Optional future backend placeholders (left empty for static WhatsApp-only launch)
  apperProjectId: "",
  apperDataStoreId: "",
  apperConsoleUrl: ""
});

// Hard manual ceiling for any single promo code discount (₹1,000 max per order)
const MAX_PROMO_DISCOUNT = 1000;

const PROMO_CODES = Object.freeze({
  WELCOME10: Object.freeze({type: 'percent', value: 10, desc: '10% off on first brew (max ₹1,000)'}),
  BREWFREE: Object.freeze({type: 'flat', value: 100, desc: '₹100 off on orders above ₹500'})
});

function getCatalogProducts() {
  try {
    // Auto-clear legacy v1/v2 catalog caches so stock status (100g in stock; 50g/250g/500g out of stock) applies cleanly
    LEGACY_CATALOG_STORAGE_KEYS.forEach((k) => {
      if (localStorage.getItem(k) !== null) localStorage.removeItem(k);
    });
    const raw = localStorage.getItem(CATALOG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0 && parsed.every(p => p && typeof p === 'object' && Array.isArray(p.variants) && p.variants.length > 0 && p.variants.every(v => v && typeof v.weight === 'string' && Number.isFinite(Number(v.price)) && Number(v.price) > 0))) {
        return parsed;
      }
      // Malformed or tampered v3 cache: drop it and fall back cleanly
      localStorage.removeItem(CATALOG_STORAGE_KEY);
    }
  } catch (e) {
    try { localStorage.removeItem(CATALOG_STORAGE_KEY); } catch (_) {}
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
  let stored = {};
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        stored = parsed;
      }
    }
  } catch (e) {
    try { localStorage.removeItem(CONFIG_STORAGE_KEY); } catch (_) {}
  }
  // Never allow localStorage to override official payment destination, WhatsApp number, domain, email, or disabled gateway flags.
  return {
    ...DEFAULT_STORE_CONFIG,
    ...stored,
    ...OFFICIAL_STORE_IDENTITY,
    onlineGatewayEnabled: false,
    codEnabled: false,
    whatsappPaymentEnabled: true,
    whatsappOtpEnabled: true,
    shiprocketEnabled: false,
    gatewayMode: "disabled"
  };
}

function saveStoreConfig(newConfig) {
  const safeInput = (newConfig && typeof newConfig === 'object') ? newConfig : {};
  const merged = {
    ...getStoreConfig(),
    ...safeInput,
    ...OFFICIAL_STORE_IDENTITY,
    onlineGatewayEnabled: false,
    codEnabled: false,
    whatsappPaymentEnabled: true,
    whatsappOtpEnabled: true,
    shiprocketEnabled: false,
    gatewayMode: "disabled"
  };
  localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(merged));
  Object.assign(STORE_CONFIG, merged);
  return merged;
}

let PRODUCTS = getCatalogProducts();
let STORE_CONFIG = getStoreConfig();
