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
  heroAutoSlideMs: 5500,
  storyAutoSlideMs: 4200,

  // ------------------------------------------------------------------------
  // 1. HERO SECTION SLIDES (Inspired by Rage Coffee's rotating hero banners)
  // ------------------------------------------------------------------------
  heroSlides: [
    {
      id: "hero-malabar",
      type: "image", // Change to "video" and point src to an .mp4 anytime
      src: "images/hero-filter-coffee.svg",
      poster: "images/hero-filter-coffee.svg",
      alt: "Traditional South Indian filter coffee with velvety crema and roasted Arabica beans",
      watermark: "MONSOON MALABAR",
      kicker: "☕ Freshly Ground Indian Coffee & Botanical Teas",
      title: "Crafted in the Hills. Ground for Your Cup.",
      subtitle: "Experience shade-grown Chikmagalur & Malabar coffee powders milled to your exact brewing style, alongside high-elevation Darjeeling and Kashmiri infusions.",
      offerBadge: "From ₹429 • Free Delivery on ₹999+",
      primaryCtaText: "Explore Coffee Powders",
      primaryCtaHref: "shop.html?cat=coffee",
      secondaryCtaText: "Browse Full Catalog",
      secondaryCtaHref: "shop.html",
      bgGradient: "radial-gradient(circle at 78% 25%, rgba(198, 134, 46, 0.34), transparent 44%), radial-gradient(circle at 18% 82%, rgba(30, 63, 47, 0.45), transparent 46%), linear-gradient(135deg, #1C1512 0%, #2B1D16 48%, #162E22 100%)"
    },
    {
      id: "hero-chikmagalur",
      type: "image",
      src: "images/estate-coffee-plants.svg",
      poster: "images/estate-coffee-plants.svg",
      alt: "Shade-grown Arabica coffee plants with ripe red cherries in Chikmagalur hills",
      watermark: "CHIKMAGALUR",
      kicker: "🌱 Shade-Grown Baba Budangiri Arabica",
      title: "Single-Estate Coffee Milled Fresh to Order.",
      subtitle: "Select from 5 custom grinds—South Indian Filter, Espresso, V60 Pour-Over, French Press, or Whole Beans—packed fresh for aromatic morning brews.",
      offerBadge: "5 Custom Grinds • 250g to 2.5kg",
      primaryCtaText: "Shop Chikmagalur Roast",
      primaryCtaHref: "product.html?id=3",
      secondaryCtaText: "Read Estate Story",
      secondaryCtaHref: "about.html",
      bgGradient: "radial-gradient(circle at 75% 28%, rgba(234, 182, 91, 0.28), transparent 42%), radial-gradient(circle at 20% 80%, rgba(46, 90, 68, 0.55), transparent 48%), linear-gradient(135deg, #15241B 0%, #24382A 52%, #2B1D16 100%)"
    },
    {
      id: "hero-darjeeling",
      type: "image",
      src: "images/estate-tea-garden.svg",
      poster: "images/estate-tea-garden.svg",
      alt: "Misty Himalayan Darjeeling tea garden terraced green tea bushes at sunrise",
      watermark: "FIRST FLUSH",
      kicker: "🍃 High-Elevation Darjeeling Spring Harvest",
      title: "Whole-Leaf Himalayan Teas, Steeped Pure.",
      subtitle: "Luminous champagne-gold First Flush black tea and fragrant Kashmiri Saffron Kahwa, complete with exact water temperature and steeping ratios.",
      offerBadge: "Whole-Leaf FTGFOP1 • From ₹499",
      primaryCtaText: "Explore Estate Teas",
      primaryCtaHref: "shop.html?cat=tea",
      secondaryCtaText: "View Brew Guides",
      secondaryCtaHref: "product.html?id=2",
      bgGradient: "radial-gradient(circle at 78% 24%, rgba(212, 162, 76, 0.28), transparent 45%), radial-gradient(circle at 18% 85%, rgba(19, 42, 31, 0.62), transparent 50%), linear-gradient(135deg, #11241B 0%, #1E3F2F 55%, #2D2418 100%)"
    },
    {
      id: "hero-kahwa",
      type: "image",
      src: "images/kahwa-botanical-brew.svg",
      poster: "images/kahwa-botanical-brew.svg",
      alt: "Golden Kashmiri Saffron Kahwa green tea with cardamom, saffron strands, and fresh leaves",
      watermark: "SAFFRON KAHWA",
      kicker: "✨ Pampore Mongra Saffron & Whole Spices",
      title: "Heirloom Kashmiri Kahwa for Quiet Evenings.",
      subtitle: "Tender Himalayan green tea layered with crimson saffron stigmas, Malabar green cardamom pods, and sweet Ceylon cinnamon bark.",
      offerBadge: "150g Glass Jar • Pure Whole Spices",
      primaryCtaText: "Shop Kashmiri Kahwa",
      primaryCtaHref: "product.html?id=4",
      secondaryCtaText: "Shop All Blends",
      secondaryCtaHref: "shop.html",
      bgGradient: "radial-gradient(circle at 76% 24%, rgba(217, 130, 43, 0.34), transparent 44%), radial-gradient(circle at 18% 82%, rgba(58, 38, 27, 0.55), transparent 46%), linear-gradient(135deg, #2A1810 0%, #4A2715 50%, #1E3F2F 100%)"
    }
  ],

  // ------------------------------------------------------------------------
  // 2. ESTATE REELS / PHOTO & VIDEO SLIDER (Inspired by #RageRecipes)
  //    Swap any `type: "image"` to `type: "video"` with your .mp4 path!
  // ------------------------------------------------------------------------
  estateReels: [
    {
      id: "reel-1",
      type: "image",
      src: "images/hero-filter-coffee.svg",
      poster: "images/hero-filter-coffee.svg",
      badge: "Brew Ritual",
      title: "Velvety Brass Filter Decoction",
      caption: "15g Monsoon Malabar (Fine) steeped slow for rich dark-cocoa crema.",
      ctaText: "Shop Malabar",
      ctaHref: "product.html?id=1"
    },
    {
      id: "reel-2",
      type: "image",
      src: "images/estate-coffee-plants.svg",
      poster: "images/estate-coffee-plants.svg",
      badge: "Origin Story",
      title: "Shade-Grown Coffee Cherries",
      caption: "Handpicked under native silver-oak canopy in Chikmagalur hills.",
      ctaText: "Shop Chikmagalur",
      ctaHref: "product.html?id=3"
    },
    {
      id: "reel-3",
      type: "image",
      src: "images/estate-tea-garden.svg",
      poster: "images/estate-tea-garden.svg",
      badge: "Spring Harvest",
      title: "Mist-Cooled Darjeeling Leaves",
      caption: "Plucked at dawn for crisp muscatel & summer peach aromatics.",
      ctaText: "Shop First Flush",
      ctaHref: "product.html?id=2"
    },
    {
      id: "reel-4",
      type: "image",
      src: "images/kahwa-botanical-brew.svg",
      poster: "images/kahwa-botanical-brew.svg",
      badge: "Botanical Steep",
      title: "Saffron & Cardamom Kahwa",
      caption: "2g blend in 85°C water finished with slivered Kashmiri almonds.",
      ctaText: "Shop Kahwa",
      ctaHref: "product.html?id=4"
    },
    {
      id: "reel-5",
      type: "image",
      src: "images/product-1-malabar.svg",
      poster: "images/product-1-malabar.svg",
      badge: "Roastery Pack",
      title: "Custom Milled 250g to 2.5kg",
      caption: "Choose fine filter, espresso, pour-over medium, or coarse grind.",
      ctaText: "Compare Packs",
      ctaHref: "shop.html"
    }
  ],

  // ------------------------------------------------------------------------
  // 3. OUR STORY — ESTATE PLANTS PHOTO & VIDEO SHOWCASE
  //    Shown in both Home ("Our Story") & About ("Our Story" page)!
  // ------------------------------------------------------------------------
  storyPlantSlides: [
    {
      id: "story-coffee-plants",
      type: "image", // Set to "video" + src: "assets/coffee-plants.mp4" anytime
      src: "images/estate-coffee-plants.svg",
      poster: "images/estate-coffee-plants.svg",
      locationBadge: "📍 Baba Budangiri Hills, Chikmagalur",
      title: "Shade-Grown Arabica Coffee Plants",
      caption: "Slow-ripening crimson cherries nurtured beneath native silver-oak and spice canopies."
    },
    {
      id: "story-tea-plants",
      type: "image",
      src: "images/estate-tea-garden.svg",
      poster: "images/estate-tea-garden.svg",
      locationBadge: "📍 High-Elevation Gardens, Darjeeling",
      title: "Mist-Nurtured Himalayan Tea Bushes",
      caption: "Two-leaves-and-a-bud plucked in crisp spring air for delicate muscatel clarity."
    },
    {
      id: "story-botanical-harvest",
      type: "image",
      src: "images/kahwa-botanical-brew.svg",
      poster: "images/kahwa-botanical-brew.svg",
      locationBadge: "📍 Kashmir Valley & Malabar Coast",
      title: "Botanical Spices & Small-Batch Roasting",
      caption: "Pampore saffron, crushed green cardamom, and fresh-milled coffee paired with exact brew ratios."
    }
  ]
};
