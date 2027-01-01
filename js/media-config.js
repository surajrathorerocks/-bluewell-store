/**
 * ==========================================================================
 * BLUEWELL VENTURES - EASY MEDIA, HERO SLIDES, REELS & STORY PLANT CONFIG
 * ==========================================================================
 * HOW TO CHANGE PHOTOS OR VIDEOS IN THE FUTURE:
 * 1. Put your new image (.jpg, .png, .webp) or video (.mp4, .webm) inside
 *    the `images/` or `assets/` folder (or paste any https:// URL).
 * 2. In any slide below, set:
 *      type: "image"   (or change to "video" for MP4/WebM clips!)
 *      src:  "images/your-photo.jpg"   (or "assets/your-video.mp4")
 *      poster: "images/fallback-thumb.jpg"  (optional preview image for videos)
 * 3. Save this file — Hero Slider, Estate Reels, and Our Story plant visuals
 *    update automatically across the entire storefront!
 * ==========================================================================
 */

const STORE_MEDIA_CONFIG = {
  // Auto-advance speed in milliseconds (set to 0 to disable auto-sliding)
  heroAutoSlideMs: 2800,
  storyAutoSlideMs: 4200,

  // ------------------------------------------------------------------------
  // 1. HERO SECTION SLIDES — TRUE 3D BOTTLE FLIP STAGE (4 FINAL FLAVORS)
  //    Set bottlePhoto: "images/bottles/<name>.webp" later to swap in real photos!
  // ------------------------------------------------------------------------
  heroSlides: [
    {
      id: "hero-pure-classic",
      productId: 1,
      type: "image",
      src: "images/labels/pure-classic.jpg",
      labelImage: "images/labels/pure-classic.jpg",
      bottlePhoto: "",
      poster: "images/labels/pure-classic.jpg",
      alt: "Pure Classic Freeze Dried Instant Coffee Glass Bottle",
      watermark: "PURE CLASSIC",
      splitLeft: "PURE",
      splitRight: "CLASSIC",
      accentLabel: "3D FLAVOR SPIN",
      kicker: "100% Pure Arabica • Unflavoured Signature",
      title: "Pure Classic",
      subtitle: "Rich roasted aroma, clean bold body, and silky golden crema in every instant spoonful.",
      offerBadge: "From ₹249 • 50g to 500g",
      primaryCtaText: "See the lineup",
      primaryCtaHref: "#lineup",
      secondaryCtaText: "View bottle",
      secondaryCtaHref: "product.html?id=1",
      bgColor: "#f7cf97",
      bgGradient: "radial-gradient(circle at 50% 42%, #fff3d6 0%, #f8c67f 44%, #e58e40 100%)",
      cardBg: "#fff3e2",
      labelPrimary: "#754024",
      labelAccent: "#d36e2c",
      siteAccent: "#e06d22",
      inkColor: "#2c1608",
      darkHero: false,
      granuleDark: "#2a160c",
      granuleMid: "#522d19",
      granuleLight: "#824c2b"
    },
    {
      id: "hero-nutty-hazelnut",
      productId: 2,
      type: "image",
      src: "images/labels/nutty-hazelnut.jpg",
      labelImage: "images/labels/nutty-hazelnut.jpg",
      bottlePhoto: "",
      poster: "images/labels/nutty-hazelnut.jpg",
      alt: "Nutty Hazelnut Flavoured Freeze Dried Instant Coffee Glass Bottle",
      watermark: "NUTTY HAZELNUT",
      splitLeft: "NUTTY",
      splitRight: "HAZELNUT",
      accentLabel: "3D FLAVOR SPIN",
      kicker: "Flavoured Freeze Dried • 100% Arabica",
      title: "Nutty Hazelnut",
      subtitle: "Toasted praline hazelnut aroma folded into smooth, full-bodied Arabica coffee crystals.",
      offerBadge: "From ₹269 • 50g to 500g",
      primaryCtaText: "See the lineup",
      primaryCtaHref: "#lineup",
      secondaryCtaText: "View bottle",
      secondaryCtaHref: "product.html?id=2",
      bgColor: "#dfc0d4",
      bgGradient: "radial-gradient(circle at 50% 42%, #fbeaf5 0%, #dfb2cf 45%, #a96995 100%)",
      cardBg: "#f8edf4",
      labelPrimary: "#3d2539",
      labelAccent: "#a57091",
      siteAccent: "#a95f8e",
      inkColor: "#241321",
      darkHero: false,
      granuleDark: "#24151e",
      granuleMid: "#482838",
      granuleLight: "#6d4057"
    },
    {
      id: "hero-french-vanilla",
      productId: 3,
      type: "image",
      src: "images/labels/french-vanilla.jpg",
      labelImage: "images/labels/french-vanilla.jpg",
      bottlePhoto: "",
      poster: "images/labels/french-vanilla.jpg",
      alt: "French Vanilla Flavoured Freeze Dried Instant Coffee Glass Bottle",
      watermark: "FRENCH VANILLA",
      splitLeft: "FRENCH",
      splitRight: "VANILLA",
      accentLabel: "3D FLAVOR SPIN",
      kicker: "Flavoured Freeze Dried • 100% Arabica",
      title: "French Vanilla",
      subtitle: "Creamy custard-vanilla perfume meeting crisp, bright freeze-dried Arabica — sublime hot or iced.",
      offerBadge: "From ₹269 • 50g to 500g",
      primaryCtaText: "See the lineup",
      primaryCtaHref: "#lineup",
      secondaryCtaText: "View bottle",
      secondaryCtaHref: "product.html?id=3",
      bgColor: "#c4dee8",
      bgGradient: "radial-gradient(circle at 50% 42%, #eef9fd 0%, #b7d7e6 46%, #5f94b0 100%)",
      cardBg: "#ebf4f8",
      labelPrimary: "#29445a",
      labelAccent: "#91aeb9",
      siteAccent: "#3a7396",
      inkColor: "#142634",
      darkHero: false,
      granuleDark: "#251a13",
      granuleMid: "#4c3526",
      granuleLight: "#6f4e37"
    },
    {
      id: "hero-rich-chocolate",
      productId: 4,
      type: "image",
      src: "images/labels/rich-chocolate.jpg",
      labelImage: "images/labels/rich-chocolate.jpg",
      bottlePhoto: "",
      poster: "images/labels/rich-chocolate.jpg",
      alt: "Rich Chocolate Flavoured Freeze Dried Instant Coffee Glass Bottle",
      watermark: "RICH CHOCOLATE",
      splitLeft: "RICH",
      splitRight: "CHOCOLATE",
      accentLabel: "3D FLAVOR SPIN",
      kicker: "Flavoured Freeze Dried • 100% Arabica",
      title: "Rich Chocolate",
      subtitle: "Deep roasted cocoa luxury blended with rich Arabica beans for an effortless café-style mocha.",
      offerBadge: "From ₹269 • 50g to 500g",
      primaryCtaText: "See the lineup",
      primaryCtaHref: "#lineup",
      secondaryCtaText: "View bottle",
      secondaryCtaHref: "product.html?id=4",
      bgColor: "#7b4833",
      bgGradient: "radial-gradient(circle at 50% 42%, #b06e4b 0%, #6e3b28 50%, #3d1d12 100%)",
      cardBg: "#f2e5dc",
      labelPrimary: "#633320",
      labelAccent: "#b47642",
      siteAccent: "#c97b38",
      inkColor: "#fff6ea",
      darkHero: true,
      granuleDark: "#1f0e07",
      granuleMid: "#452112",
      granuleLight: "#6e3820"
    }
  ],

  // ------------------------------------------------------------------------
  // 2. ESTATE REELS / PHOTO & VIDEO SLIDER (Inspired by #RageRecipes)
  //    Swap any `type: "image"` to `type: "video"` with your .mp4 path!
  // ------------------------------------------------------------------------
  estateReels: [
    {
      id: "reel-classic",
      type: "image",
      src: "images/labels/pure-classic.jpg",
      poster: "images/labels/pure-classic.jpg",
      badge: "Hot Classic",
      title: "Pure Classic Golden Crema",
      caption: "1 tsp Pure Classic in 180ml hot water (85–90°C). Stir 5 seconds for bold roasted aroma.",
      ctaText: "View Pure Classic",
      ctaHref: "product.html?id=1"
    },
    {
      id: "reel-hazelnut",
      type: "image",
      src: "images/labels/nutty-hazelnut.jpg",
      poster: "images/labels/nutty-hazelnut.jpg",
      badge: "Iced Recipe",
      title: "Iced Hazelnut Latte",
      caption: "Dissolve 1 tsp Nutty Hazelnut in 2 tbsp warm water, pour over ice and chilled milk.",
      ctaText: "View Nutty Hazelnut",
      ctaHref: "product.html?id=2"
    },
    {
      id: "reel-vanilla",
      type: "image",
      src: "images/labels/french-vanilla.jpg",
      poster: "images/labels/french-vanilla.jpg",
      badge: "Cold Coffee",
      title: "Frothy French Vanilla",
      caption: "Froth 1–2 tsp French Vanilla with cold milk and ice for a silky café-style cup.",
      ctaText: "View French Vanilla",
      ctaHref: "product.html?id=3"
    },
    {
      id: "reel-chocolate",
      type: "image",
      src: "images/labels/rich-chocolate.jpg",
      poster: "images/labels/rich-chocolate.jpg",
      badge: "Hot Mocha",
      title: "Rich Chocolate Café Mocha",
      caption: "Stir 1–2 tsp Rich Chocolate into hot milk for instant dark-cocoa indulgence.",
      ctaText: "View Rich Chocolate",
      ctaHref: "product.html?id=4"
    }
  ],

  // ------------------------------------------------------------------------
  // 3. OUR STORY — FREEZE-DRIED COFFEE SHOWCASE
  //    Shown in both Home ("Our Story") & About ("Our Story" page)!
  // ------------------------------------------------------------------------
  storyPlantSlides: [
    {
      id: "story-pure-classic",
      type: "image",
      src: "images/labels/pure-classic.jpg",
      poster: "images/labels/pure-classic.jpg",
      locationBadge: "Bluewell Promise • 100% Pure Arabica",
      title: "Calm Mornings. Bold Flavor.",
      caption: "Freeze-dried instant coffee in reusable glass jars — clean origins, careful mornings, zero shortcuts."
    },
    {
      id: "story-hazelnut-vanilla",
      type: "image",
      src: "images/labels/french-vanilla.jpg",
      poster: "images/labels/french-vanilla.jpg",
      locationBadge: "4 Signature Launch Flavors",
      title: "Flavors That Stay With You",
      caption: "Pure Classic, Nutty Hazelnut, French Vanilla, and Rich Chocolate — hot or iced in seconds."
    },
    {
      id: "story-chocolate-jars",
      type: "image",
      src: "images/labels/rich-chocolate.jpg",
      poster: "images/labels/rich-chocolate.jpg",
      locationBadge: "Reusable Transparent Glass",
      title: "50g, 100g, 250g & 500g Jars",
      caption: "Store cool, dry & hygienic. Always use a dry spoon and tighten the lid right after use."
    }
  ]
};
