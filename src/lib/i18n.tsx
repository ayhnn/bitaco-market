import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { DEMO_PRODUCT_TRANSLATIONS, DEMO_UNIT_TRANSLATIONS } from "@/data/demo-products";
import {
  CHIPS_SNACKS_CATEGORY_TRANSLATIONS,
  CHOCOLATE_BARS_CATEGORY_TRANSLATIONS,
  PDF_PRODUCT_TRANSLATIONS,
  PDF_UNIT_TRANSLATIONS,
  SNACKS_SWEETS_CATEGORY_TRANSLATIONS,
} from "@/data/pdf-products";
import { PDF2_PRODUCT_TRANSLATIONS, PDF2_UNIT_TRANSLATIONS } from "@/data/pdf2-products";
import {
  PRODUCE_CATEGORY_TRANSLATIONS,
  PRODUCE_PRODUCT_TRANSLATIONS,
  PRODUCE_UNIT_TRANSLATIONS,
} from "@/data/produce-products";
import { EXPANDED_CATEGORY_TRANSLATIONS } from "@/data/expanded-categories";
import { LEZZOO_CATEGORY_TRANSLATIONS } from "@/data/lezzoo-products";

export type Locale = "en" | "ku" | "ar";

const translations = {
  en: {
    market: "Bitaco Market",
    home: "Home",
    shop: "Shop",
    categories: "Categories",
    favoritesPage: "Favorites",
    delivery: "Delivery",
    about: "About",
    contact: "Contact",
    cart: "Cart",
    openCart: "Open shopping cart",
    menu: "Open menu",
    mainNavigation: "Main navigation",
    moreNavigation: "More navigation",
    mobileNavigation: "Mobile navigation",
    footerNavigation: "Footer navigation",
    footerTagline: "Fresh · Healthy · Local",
    footerCopyright: "Bitaco Market · Duhok, Iraq · Cash on delivery",
    all: "All",
    products: "products",
    productCategories: "Product categories",
    search: "Search products...",
    searchButton: "Search",
    clearSearch: "Clear search",
    addFavorite: "Add to favorites",
    removeFavorite: "Remove from favorites",
    emptyFavorites: "No favorites yet",
    emptyFavoritesDescription: "Save products you love and find them here anytime.",
    noProducts: "No products found",
    trySearch: "Try another search or clear the category filter.",
    clearFilters: "Clear filters",
    add: "Add",
    unavailable: "Unavailable",
    addToCart: "Add to cart",
    viewDetailsFor: "View details for",
    addItemToCart: "Add to cart",
    removeItem: "Remove",
    decreaseQuantity: "Decrease quantity",
    increaseQuantity: "Increase quantity",
    relatedProducts: "Related products",
    quantity: "Quantity",
    yourCart: "Your Cart",
    emptyCart: "Your cart is empty",
    emptyCartDescription: "Add fresh groceries and daily essentials to get started.",
    browse: "Browse products",
    subtotal: "Subtotal",
    checkout: "Proceed to checkout",
    checkoutTitle: "Checkout",
    fullName: "Full name",
    fullNamePlaceholder: "Your first and last name",
    phone: "Mobile phone number",
    phonePlaceholder: "0750 123 4567",
    address: "Delivery address in Duhok",
    addressPlaceholder: "Neighborhood, street, building and nearest landmark",
    cashOnDelivery: "Cash on delivery",
    prepareOrder: "Prepare WhatsApp order",
    language: "Language",
    orderSummary: "Order summary",
    deliveryFee: "Delivery fee",
    paymentMethod: "Payment method",
    payWhenArrives: "Pay when your groceries arrive.",
    total: "Estimated total",
    confirmWhatsapp:
      "Your order message will be prepared for WhatsApp. The order is submitted only when you press Send in WhatsApp.",
    noOnlinePayment: "Cash on delivery only. No card or online payment is required.",
    homeTagline: "DUHOK · CASH ON DELIVERY · WHATSAPP ORDERING",
    freshPicks: "Fresh picks",
    marketFavorite: "Market favorite",
    shopNow: "Shop now",
    fastDelivery: "Fast delivery",
    securePayment: "Cash on delivery",
    support247: "24/7 WhatsApp support",
    freshPromise: "Always fresh",
    homeTitle: "Everyday shopping, made easy.",
    homeDescription: "Groceries and home essentials, delivered to your door in Duhok.",
    heroImageAlt: "Fresh vegetables and fruits in a woven basket",
    heroHighlights: "Hero highlights",
    heroSlideLabel: "Slide",
    previousSlide: "Previous slide",
    nextSlide: "Next slide",
    heroSlide1Top: "Fresh Products",
    heroSlide1Accent: "Better Life",
    heroSlide1Lead: "Good Food. Good Mood.",
    heroSlide2Top: "Duhok Market",
    heroSlide2Accent: "Daily Harvest",
    heroSlide2Lead: "Picked fresh every morning.",
    heroSlide3Top: "Pantry & Home",
    heroSlide3Accent: "Delivered Fast",
    heroSlide3Lead: "Cash on delivery across Duhok.",
    shopByCategory: "Shop by category",
    allProducts: "All products",
    popularProducts: "Popular products",
    favorites: "Customer favorites",
    viewAll: "View all",
    categoriesAvailable: "Categories will appear here when available.",
    deliveryInfo: "Delivery information",
    shopProducts: "Shop products",
    orderPrepared: "Order request prepared",
    orderReference: "Order reference",
    submittedNotice:
      "This order has not reached the market yet. Press Send in WhatsApp to submit it.",
    customer: "Customer",
    openWhatsapp: "Open WhatsApp",
    copyOrder: "Copy order details",
    clearCart: "Clear cart",
    continueShopping: "Continue shopping",
    sendOrderTitle: "Send your order with WhatsApp",
    sendOrderNotice: "Review the prepared message in WhatsApp, then press Send.",
    minimumOrder: "Minimum order",
    deliveryToConfirm: "To be confirmed by the market",
    toBeConfirmed: "To be confirmed",
    deliveryNotIncluded: "(delivery fee not included)",
    orderCopied: "Order details copied.",
    orderCopyFailed: "Could not copy automatically. Please select and copy the order text.",
    whatsappOpenedNotice: "WhatsApp was opened. Return here after pressing Send there.",
    storeWhatsappNotConfigured:
      "The store WhatsApp number is not configured. Copy the order details and contact the market directly.",
    addItemsBeforeCheckout: "Add at least one item to your cart before checkout.",
    checkingProducts: "Checking products...",
    cartUpdatedReview:
      "Your cart was updated because product availability, stock, or prices changed. Review it and submit again.",
    noAvailableProducts: "Your cart no longer contains available products.",
    checkoutCheckFailed: "Current product details could not be checked. Please try again.",
    validationName: "Please enter your full name.",
    validationPhone: "Enter a valid Iraqi mobile number.",
    validationAddress: "Please include your neighborhood, street, or nearby landmark in Duhok.",
    deliveryEyebrow: "Duhok Delivery",
    deliveryTitle: "Simple cash-on-delivery ordering.",
    deliverySubtitle:
      "Send your order request through WhatsApp and pay cash when your items arrive.",
    deliveryZones: "Delivery zones",
    deliveryZonesFallback: "Ask the market to confirm delivery to your Duhok neighborhood.",
    deliveryFeeConfirmFallback: "Confirm any delivery fee with the market before sending.",
    deliveryWindow: "Delivery window",
    deliveryWindowFallback: "The market will confirm the delivery timeframe.",
    deliveryZonesDuhokValue: "Duhok city neighborhoods",
    deliveryWindowSameDayValue: "Same-day local delivery",
    minimumOrderBeforeFees: "Minimum order before delivery fees:",
    howOrderingWorks: "How ordering works",
    deliveryStep1: "Browse the catalog and add groceries or household items to your cart.",
    deliveryStep2: "Adjust quantities and review your subtotal.",
    deliveryStep3: "Enter your full name, Iraqi mobile number, and Duhok delivery address.",
    deliveryStep4:
      "Open the prepared WhatsApp message and press Send inside WhatsApp. Your order is not sent until you do.",
    deliveryStep5: "Pay cash when your order arrives.",
    startShopping: "Start shopping",
    aboutEyebrow: "About Bitaco Market",
    aboutTitle: "A neighborhood market experience designed for Duhok.",
    aboutSubtitle:
      "Bitaco Market brings fresh produce, pantry staples, bakery items, beverages, and household essentials into a mobile-friendly catalog with clear, simple pricing.",
    easyLocalOrdering: "Easy local ordering",
    easyLocalOrderingBody:
      "Choose your items, enter your Duhok delivery details, and send the order request through WhatsApp. Payment is cash on delivery.",
    currentMarketCatalog: "Current market catalog",
    currentMarketCatalogProducts: "products across",
    currentMarketCatalogCategories:
      "categories, with prices and availability managed by the market.",
    storeDetails: "Store details",
    cityLabel: "City",
    cityDuhok: "Duhok, Iraq",
    streetAddress: "Street address",
    openingHours: "Opening hours",
    openingHoursDailyValue: "Daily, 8:00 AM - 11:00 PM",
    contactPhone: "Contact phone",
    exploreCatalog: "Explore the catalog",
    contactEyebrow: "Contact & Store Info",
    contactTitle: "Reach Bitaco Market in Duhok.",
    contactSubtitle: "Use the details below for order and delivery questions.",
    contactPhoneLabel: "Phone",
    contactWhatsappLabel: "WhatsApp",
    contactAddressLabel: "Store address",
    contactHoursLabel: "Business hours",
    contactUpdatingTitle: "Contact details are being updated",
    contactUpdatingBody: "Please check back shortly for the market's current contact information.",
    returnToCatalog: "Return to catalog",
    notFoundTitle: "Page not found",
    notFoundDescription: "The page you are looking for does not exist or has been moved.",
    goHome: "Go home",
    pageErrorTitle: "This page could not load",
    pageErrorDescription: "Something went wrong on our end. Try again or return to the home page.",
    tryAgain: "Try again",
    currencyIqd: "IQD",
    sortLabel: "Sort",
    sortFeatured: "Featured",
    sortPriceLow: "Price: Low to high",
    sortPriceHigh: "Price: High to low",
    inStock: "In stock",
    leftInStock: "left in stock",
    savedItems: "Saved items",
    contactOpenWhatsapp: "Message on WhatsApp",
    contactCallNow: "Call store",
    newArrivals: "New arrivals",
    selectPackSize: "Pack size",
    seeAllResults: "See all results",
    quickAdd: "Quick add",
    askWhatsappStock: "Ask on WhatsApp about stock",
    similarAvailable: "Similar available products",
    minOrderProgressRemaining: "Add {amount} IQD more to reach minimum order",
    minOrderReached: "Minimum order reached",
    freeDeliveryRemaining: "Add {amount} IQD more for free delivery",
    freeDeliveryUnlocked: "Free local delivery unlocked!",
    free: "Free",
    deliveryOpenNow: "Delivery is open now",
    deliveryOpenSub: "Orders placed now qualify for {window}.",
    deliveryClosedNow: "Delivery is currently paused",
    deliveryClosedDefaultNote:
      "You can still prepare your order on WhatsApp and the market will confirm the next delivery time.",
    rememberDeliveryDetails: "Save my details on this device for next time",
    clearSavedDetails: "Clear saved details",
    savedDetailsApplied: "Saved delivery details filled in",
    recentOrders: "Recent orders",
    recentOrdersSubtitle: "Reorder your previous WhatsApp baskets in one tap.",
    reorder: "Reorder",
    reorderSuccess: "Added available items from your previous order to cart.",
    reorderPartialWarning: "Some items were out of stock or changed price and were adjusted.",
    clearHistory: "Clear history",
    itemsLabel: "items",
    installApp: "Install App",
    installAppTitle: "Install Bitaco Market",
    installAppDescription: "Add to your home screen for faster browsing in Duhok.",
    iosInstallTitle: "Add to iPhone Home Screen",
    iosInstallSteps: "Tap the Share icon in Safari, then choose 'Add to Home Screen'.",
    offlineTitle: "You are offline",
    offlineDescription: "Showing cached products. Reconnect to send orders via WhatsApp.",
    backOnline: "Back online",
    close: "Close",
    showMoreProducts: "Show more products",
    showAllCategories: "Show all categories ({count})",
    showFewerCategories: "Show fewer categories",
    browseCategoriesEyebrow: "Browse Aisles",
    categoriesSubtitle: "Pick a category to explore fresh groceries and everyday essentials.",
    searchCategories: "Search categories...",
    categoriesCountLabel: "categories",
    noCategoriesMatch: "No categories match your search",
    exploreCategory: "Browse",
    browseFullCatalogTitle: "Looking for something specific?",
    browseFullCatalogBody: "Explore all products across our full market catalog.",
  },
  ku: {
    market: "بازاڕی بیتاکۆ",
    home: "ماڵەوە",
    shop: "کڕین",
    categories: "پۆلەکان",
    favoritesPage: "دڵخوازەکان",
    delivery: "گەیاندن",
    about: "دەربارە",
    contact: "پەیوەندی",
    cart: "سەبەتە",
    openCart: "کردنەوەی سەبەتەی کڕین",
    menu: "کردنەوەی لیست",
    mainNavigation: "لیستی سەرەکی",
    moreNavigation: "پەڕەکانی تر",
    mobileNavigation: "لیستی مۆبایل",
    footerNavigation: "لیستی خوارەوە",
    footerTagline: "تازە · تەندروست · خۆماڵی",
    footerCopyright: "بازاڕی بیتاکۆ · دھۆک، عێراق · پارەدان لە کاتی گەیاندن",
    all: "هەموو",
    products: "بەرهەم",
    productCategories: "پۆلەکانی بەرهەم",
    search: "گەڕان بۆ بەرهەم...",
    searchButton: "گەڕان",
    clearSearch: "پاککردنەوەی گەڕان",
    addFavorite: "زیادکردن بۆ دڵخوازەکان",
    removeFavorite: "لابردن لە دڵخوازەکان",
    emptyFavorites: "هێشتا هیچ دڵخوازێک نییە",
    emptyFavoritesDescription: "بەرهەمە دڵخوازەکانت پاشەکەوت بکە و هەر کاتێک بیبینەوە.",
    noProducts: "هیچ بەرهەمێک نەدۆزرایەوە",
    trySearch: "گەڕانێکی تر بکە یان پۆلێنەکە پاک بکەرەوە.",
    clearFilters: "پاککردنەوەی پاڵاوتن",
    add: "زیاد بکە",
    unavailable: "بەردەست نییە",
    addToCart: "زیادکردن بۆ سەبەتە",
    viewDetailsFor: "بینینی وردەکارییەکانی",
    addItemToCart: "زیادکردن بۆ سەبەتە",
    removeItem: "لابردن",
    decreaseQuantity: "کەمکردنەوەی بڕ",
    increaseQuantity: "زیادکردنی بڕ",
    relatedProducts: "بەرهەمە هاوشێوەکان",
    quantity: "ژمارە",
    yourCart: "سەبەتەکەت",
    emptyCart: "سەبەتەکەت بەتاڵە",
    emptyCartDescription: "خواردەمەنی تازە و پێداویستی ڕۆژانە زیاد بکە بۆ دەستپێکردن.",
    browse: "بینینی بەرهەمەکان",
    subtotal: "کۆی بەشەکان",
    checkout: "تەواوکردنی کڕین",
    checkoutTitle: "تەواوکردنی کڕین",
    fullName: "ناوی تەواو",
    fullNamePlaceholder: "ناوی یەکەم و باوکت",
    phone: "ژمارەی مۆبایل",
    phonePlaceholder: "0750 123 4567",
    address: "ناونیشانی گەیاندن لە دھۆک",
    addressPlaceholder: "گەڕەک، شەقام، باڵەخانە و نزیکترین نیشانە",
    cashOnDelivery: "پارەدان لە کاتی گەیاندن",
    prepareOrder: "ئامادەکردنی داواکاری واتساپ",
    language: "زمان",
    orderSummary: "پوختەی داواکاری",
    deliveryFee: "کرێی گەیاندن",
    paymentMethod: "شێوازی پارەدان",
    payWhenArrives: "کاتێک داواکارییەکەت گەیشت پارە بدە.",
    total: "کۆی گشتی",
    confirmWhatsapp:
      "نامەی داواکارییەکەت بۆ واتساپ ئامادە دەکرێت. داواکاری تەنها کاتێک دەنێردرێت کە لە واتساپ کرتەی ناردن بکەیت.",
    noOnlinePayment:
      "تەنها پارەدان لە کاتی گەیاندن. پێویست بە کارتی بانکی یان پارەدانی ئۆنلاین نییە.",
    homeTagline: "دھۆک · پارەدان لە کاتی گەیاندن · داواکاری واتساپ",
    freshPicks: "هەڵبژاردەی تازە",
    marketFavorite: "دڵخوازی بازاڕ",
    shopNow: "ئێستا بکڕە",
    fastDelivery: "گەیاندنی خێرا",
    securePayment: "پارەدان لە کاتی گەیاندن",
    support247: "پشتگیری ٢٤/٧ لە واتساپ",
    freshPromise: "هەمیشە تازە",
    homeTitle: "کڕینی ڕۆژانە، بە ئاسانی.",
    homeDescription: "خواردەمەنی و پێداویستی ماڵ، لە دھۆک بۆ دەرگای ماڵت.",
    heroImageAlt: "میوە و سەوزەی تازە لە سەبەتەیەکدا",
    heroHighlights: "نمایشی سەرەکی",
    heroSlideLabel: "سلاید",
    previousSlide: "سلایدی پێشوو",
    nextSlide: "سلایدی دواتر",
    heroSlide1Top: "بەرهەمی تازە",
    heroSlide1Accent: "ژیانی باشتر",
    heroSlide1Lead: "خواردنی باش. کەیفی باش.",
    heroSlide2Top: "بازاڕی دھۆک",
    heroSlide2Accent: "بەرهەمی ڕۆژانە",
    heroSlide2Lead: "هەموو بەیانییەک بە تازەیی دەهێنرێت.",
    heroSlide3Top: "خۆراک و ماڵ",
    heroSlide3Accent: "گەیاندنی خێرا",
    heroSlide3Lead: "پارەدان لە کاتی گەیاندن لە سەرتاسەری دھۆک.",
    shopByCategory: "کڕین بەپێی پۆل",
    allProducts: "هەموو بەرهەمەکان",
    popularProducts: "بەرهەمە بەناوبانگەکان",
    favorites: "هەڵبژاردەی کڕیاران",
    viewAll: "بینینی هەمووی",
    categoriesAvailable: "پۆلەکان لێرە دەردەکەون کاتێک بەردەست بن.",
    deliveryInfo: "زانیاری گەیاندن",
    shopProducts: "کڕینی بەرهەمەکان",
    orderPrepared: "داواکاری ئامادەیە",
    orderReference: "ژمارەی داواکاری",
    submittedNotice: "داواکارییەکە هێشتا بۆ بازاڕ نەگەیشتووە. لە واتساپ کرتەی ناردن بکە بۆ ناردنی.",
    customer: "کڕیار",
    openWhatsapp: "کردنەوەی واتساپ",
    copyOrder: "کۆپیکردنی وردەکاری داواکاری",
    clearCart: "بەتاڵکردنەوەی سەبەتە",
    continueShopping: "بەردەوامبوون لە کڕین",
    sendOrderTitle: "ناردنی داواکاری بە واتساپ",
    sendOrderNotice: "نامەی ئامادەکراو لە واتساپ بپشکنە و پاشان کرتەی ناردن بکە.",
    minimumOrder: "کەمترین داواکاری",
    deliveryToConfirm: "لە لایەن بازاڕەوە پشتڕاست دەکرێتەوە",
    toBeConfirmed: "پشتڕاست دەکرێتەوە",
    deliveryNotIncluded: "(کرێی گەیاندن لەبەرچاو نەگیراوە)",
    orderCopied: "وردەکاری داواکاری کۆپی کرا.",
    orderCopyFailed: "کۆپیکردنی خۆکار سەرکەوتوو نەبوو. تکایە دەقی داواکاری هەڵبژێرە و کۆپی بکە.",
    whatsappOpenedNotice: "واتساپ کرایەوە. دوای ناردنی نامەکە بگەڕێوە بۆ ئێرە.",
    storeWhatsappNotConfigured:
      "ژمارەی واتساپی بازاڕ دیاری نەکراوە. وردەکاری داواکاری کۆپی بکە و ڕاستەوخۆ پەیوەندی بە بازاڕەوە بکە.",
    addItemsBeforeCheckout: "پێش تەواوکردنی کڕین لانیکەم یەک بەرهەم زیاد بکە بۆ سەبەتە.",
    checkingProducts: "پشکنینی بەرهەمەکان...",
    cartUpdatedReview:
      "سەبەتەکەت نوێکرایەوە چونکە بەردەستبوون، بڕی کۆگا یان نرخی بەرهەمەکان گۆڕدراوە. تکایە پێداچوونەوەی بۆ بکە و دووبارە بینێرە.",
    noAvailableProducts: "چیتر هیچ بەرهەمێکی بەردەست لە سەبەتەکەتدا نەماوە.",
    checkoutCheckFailed: "نەتوانرا زانیاری ئێستای بەرهەمەکان بپشکنرێت. تکایە دووبارە هەوڵبدە.",
    validationName: "تکایە ناوی تەواوت بنووسە.",
    validationPhone: "ژمارەی مۆبایلی عێراقی دروست بنووسە.",
    validationAddress: "ناوی گەڕەک، شەقام یان شوێنێکی نزیک لە دھۆک بنووسە.",
    deliveryEyebrow: "گەیاندنی دھۆک",
    deliveryTitle: "داواکاری ئاسان بە پارەدان لە کاتی گەیاندن.",
    deliverySubtitle: "داواکارییەکەت لە ڕێگەی واتساپ بنێرە و کاتێک گەیشت پارە بدە.",
    deliveryZones: "ناوچەکانی گەیاندن",
    deliveryZonesFallback: "بۆ دڵنیابوون لە گەیاندن بۆ گەڕەکەکەت لە دھۆک لەگەڵ بازاڕ بدوێ.",
    deliveryFeeConfirmFallback: "پێش ناردن کرێی گەیاندن لەگەڵ بازاڕ پشتڕاست بکەرەوە.",
    deliveryWindow: "کاتی گەیاندن",
    deliveryWindowFallback: "بازاڕ کاتی گەیاندن پشتڕاست دەکاتەوە.",
    deliveryZonesDuhokValue: "گەڕەکەکانی شاری دھۆک",
    deliveryWindowSameDayValue: "گەیاندنی ناوخۆیی لە هەمان ڕۆژدا",
    minimumOrderBeforeFees: "کەمترین بڕی داواکاری پێش کرێی گەیاندن:",
    howOrderingWorks: "چۆنیەتی داواکاری",
    deliveryStep1: "بەرهەمەکان ببینە و خواردەمەنی یان پێداویستی ماڵ زیاد بکە بۆ سەبەتە.",
    deliveryStep2: "ژمارەکان ڕێکبخە و پوختەی نرخەکان بپشکنە.",
    deliveryStep3: "ناوی تەواو، ژمارەی مۆبایلی عێراقی و ناونیشانی گەیاندن لە دھۆک بنووسە.",
    deliveryStep4:
      "نامە ئامادەکراوەکەی واتساپ بکەرەوە و لە ناو واتساپدا کرتەی ناردن بکە. داواکاری پێش ناردنی تۆ ناگات.",
    deliveryStep5: "کاتێک داواکارییەکەت دەگات پارەی نەقد بدە.",
    startShopping: "دەست بە کڕین بکە",
    aboutEyebrow: "دەربارەی بازاڕی بیتاکۆ",
    aboutTitle: "ئەزموونێکی بازاڕی گەڕەک، تایبەت بە دھۆک.",
    aboutSubtitle:
      "بازاڕی بیتاکۆ میوە و سەوزەی تازە، خواردنی وشک، نانەواخانە، خواردنەوە و پێداویستییەکانی ماڵ لە لیستێکی ئاساندا بە نرخی ڕوون پێشکەش دەکات.",
    easyLocalOrdering: "داواکاری ناوخۆیی ئاسان",
    easyLocalOrderingBody:
      "بەرهەمەکانت هەڵبژێرە، ناونیشانی گەیاندن لە دھۆک بنووسە و داواکارییەکەت بە واتساپ بنێرە. پارەدان لە کاتی گەیاندندایە.",
    currentMarketCatalog: "لیستی ئێستای بازاڕ",
    currentMarketCatalogProducts: "بەرهەم لە",
    currentMarketCatalogCategories:
      "پۆلدا، کە نرخ و بەردەستبوونیان لە لایەن بازاڕەوە نوێ دەکرێتەوە.",
    storeDetails: "زانیاری بازاڕ",
    cityLabel: "شار",
    cityDuhok: "دھۆک، عێراق",
    streetAddress: "ناونیشانی بازاڕ",
    openingHours: "کاتی کارکردن",
    openingHoursDailyValue: "ڕۆژانە، ٨:٠٠ بەیانی - ١١:٠٠ شەو",
    contactPhone: "تەلەفۆنی پەیوەندی",
    exploreCatalog: "گەڕان لە بەرهەمەکان",
    contactEyebrow: "پەیوەندی و زانیاری",
    contactTitle: "پەیوەندی بە بازاڕی بیتاکۆوە بکە لە دھۆک.",
    contactSubtitle: "بۆ پرسیاری داواکاری و گەیاندن زانیارییەکانی خوارەوە بەکاربهێنە.",
    contactPhoneLabel: "تەلەفۆن",
    contactWhatsappLabel: "واتساپ",
    contactAddressLabel: "ناونیشانی بازاڕ",
    contactHoursLabel: "کاتی کارکردن",
    contactUpdatingTitle: "زانیاری پەیوەندی نوێ دەکرێتەوە",
    contactUpdatingBody: "تکایە کەمێکی تر سەردان بکەرەوە بۆ زانیاری نوێی بازاڕ.",
    returnToCatalog: "گەڕانەوە بۆ بەرهەمەکان",
    notFoundTitle: "پەڕە نەدۆزرایەوە",
    notFoundDescription: "ئەو پەڕەیەی بەدوایدا دەگەڕێیت بوونی نییە یان گواستراوەتەوە.",
    goHome: "بچۆ بۆ ماڵەوە",
    pageErrorTitle: "ئەم پەڕەیە نەتوانرا بکرێتەوە",
    pageErrorDescription: "کێشەیەک ڕوویدا. هەوڵبدەرەوە یان بگەڕێوە بۆ پەڕەی سەرەکی.",
    tryAgain: "دووبارە هەوڵبدە",
    currencyIqd: "د.ع",
    sortLabel: "ڕیزکردن",
    sortFeatured: "هەڵبژاردەکان",
    sortPriceLow: "نرخ: کەم بۆ زۆر",
    sortPriceHigh: "نرخ: زۆر بۆ کەم",
    inStock: "بەردەستە لە کۆگا",
    leftInStock: "دانە ماوە لە کۆگا",
    savedItems: "بەرهەمە پاشەکەوتکراوەکان",
    contactOpenWhatsapp: "نامە بنێرە لە واتساپ",
    contactCallNow: "پەیوەندی بکە",
    newArrivals: "تازە هاتووەکان",
    selectPackSize: "قەبارەی پاکەت",
    seeAllResults: "بینینی هەموو ئەنجامەکان",
    quickAdd: "زیادکردنی خێرا",
    askWhatsappStock: "پرسیار لە بەردەستبوون لە واتساپ",
    similarAvailable: "بەرهەمی هاوشێوەی بەردەست",
    minOrderProgressRemaining: "{amount} د.ع زیاتر زیاد بکە بۆ گەیشتن بە کەمترین داواکاری",
    minOrderReached: "کەمترین بڕی داواکاری تەواوبوو",
    freeDeliveryRemaining: "{amount} د.ع زیاتر زیاد بکە بۆ گەیاندنی خۆڕایی",
    freeDeliveryUnlocked: "گەیاندنی ناوخۆیی بێبەرامبەر چالاک بوو!",
    free: "بێبەرامبەر",
    deliveryOpenNow: "گەیاندن ئێستا کراوەیە",
    deliveryOpenSub: "داواکارییەکانی ئێستا دەکەونە ناو کاتی {window}.",
    deliveryClosedNow: "گەیاندن ئێستا ڕاگیراوە",
    deliveryClosedDefaultNote:
      "هێشتا دەتوانیت داواکارییەکەت لە واتساپ ئامادە بکەیت و بازاڕ کاتی گەیاندنی داهاتوو دیاری دەکات.",
    rememberDeliveryDetails: "زانیارییەکانم لەم ئامێرەدا پاشەکەوت بکە بۆ جاری داهاتوو",
    clearSavedDetails: "سڕینەوەی زانیاری پاشەکەوتکراو",
    savedDetailsApplied: "زانیاری پاشەکەوتکراوی گەیاندن پڕکرایەوە",
    recentOrders: "داواکارییەکانی پێشوو",
    recentOrdersSubtitle: "سەبەتەکانی پێشووت لە واتساپ بە یەک کرتە دووبارە بکڕەوە.",
    reorder: "دووبارە داواکاری بکە",
    reorderSuccess: "بەرهەمە بەردەستەکانی داواکاری پێشووت زیادکرانە سەبەتە.",
    reorderPartialWarning: "هەندێک بەرهەم نەمابوون یان نرخەکەیان گۆڕابوو و ڕێکخران.",
    clearHistory: "سڕینەوەی مێژوو",
    itemsLabel: "بەرهەم",
    installApp: "دامەزراندنی ئەپ",
    installAppTitle: "بازاڕی بیتاکۆ دابمەزرێنە",
    installAppDescription: "بیخە سەر شاشەی سەرەکی بۆ کردنەوەی خێراتر لە دھۆک.",
    iosInstallTitle: "زیادکردن بۆ شاشەی ئایفۆن",
    iosInstallSteps: "لە سافاری کرتە لە ئایکۆنی Share بکە، پاشان 'Add to Home Screen' هەڵبژێرە.",
    offlineTitle: "ئینتەرنێتت نییە",
    offlineDescription:
      "بەرهەمە پاشەکەوتکراوەکان پیشان دەدرێن. بۆ ناردنی داواکاری بە واتساپ پەیوەست ببەرەوە.",
    backOnline: "پەیوەندی گەڕایەوە",
    close: "داخستن",
    showMoreProducts: "بینینی بەرهەمی زیاتر",
    showAllCategories: "بینینی هەموو پۆلەکان ({count})",
    showFewerCategories: "کەمتر پیشان بدە",
    browseCategoriesEyebrow: "گەڕان لە بەشەکان",
    categoriesSubtitle: "پۆلێک هەڵبژێرە بۆ بینینی خواردنە تازەکان و پێداویستییەکانی ڕۆژانە.",
    searchCategories: "گەڕان لە پۆلەکان...",
    categoriesCountLabel: "پۆل",
    noCategoriesMatch: "هیچ پۆلێک لەگەڵ گەڕانەکەت ناگونجێت",
    exploreCategory: "کردنەوە",
    browseFullCatalogTitle: "بەدوای شتێکی دیاریکراودا دەگەڕێیت؟",
    browseFullCatalogBody: "لە ناو هەموو بەرهەمەکانی بازاڕەکەماندا بگەڕێ.",
  },
  ar: {
    market: "سوق بيتاكو",
    home: "الرئيسية",
    shop: "تسوق",
    categories: "الفئات",
    favoritesPage: "المفضلة",
    delivery: "التوصيل",
    about: "من نحن",
    contact: "اتصل بنا",
    cart: "السلة",
    openCart: "افتح سلة التسوق",
    menu: "افتح القائمة",
    mainNavigation: "التنقل الرئيسي",
    moreNavigation: "صفحات أخرى",
    mobileNavigation: "تنقل الجوال",
    footerNavigation: "روابط التذييل",
    footerTagline: "طازج · صحي · محلي",
    footerCopyright: "سوق بيتاكو · دهوك، العراق · الدفع عند الاستلام",
    all: "الكل",
    products: "منتجات",
    productCategories: "فئات المنتجات",
    search: "ابحث عن المنتجات...",
    searchButton: "بحث",
    clearSearch: "مسح البحث",
    addFavorite: "أضف إلى المفضلة",
    removeFavorite: "أزل من المفضلة",
    emptyFavorites: "لا توجد منتجات مفضلة بعد",
    emptyFavoritesDescription: "احفظ المنتجات التي تعجبك للعثور عليها هنا في أي وقت.",
    noProducts: "لم يتم العثور على منتجات",
    trySearch: "جرّب بحثًا آخر أو أزل تصفية الفئة.",
    clearFilters: "مسح عوامل التصفية",
    add: "أضف",
    unavailable: "غير متوفر",
    addToCart: "أضف إلى السلة",
    viewDetailsFor: "عرض تفاصيل",
    addItemToCart: "أضف إلى السلة",
    removeItem: "إزالة",
    decreaseQuantity: "إنقاص الكمية",
    increaseQuantity: "زيادة الكمية",
    relatedProducts: "منتجات ذات صلة",
    quantity: "الكمية",
    yourCart: "سلتك",
    emptyCart: "سلتك فارغة",
    emptyCartDescription: "أضف المواد الغذائية الطازجة والاحتياجات اليومية للبدء.",
    browse: "تصفح المنتجات",
    subtotal: "المجموع الفرعي",
    checkout: "متابعة الدفع",
    checkoutTitle: "إتمام الطلب",
    fullName: "الاسم الكامل",
    fullNamePlaceholder: "الاسم الأول واسم العائلة",
    phone: "رقم الهاتف المحمول",
    phonePlaceholder: "0750 123 4567",
    address: "عنوان التوصيل في دهوك",
    addressPlaceholder: "الحي، الشارع، المبنى وأقرب معلم بارز",
    cashOnDelivery: "الدفع نقدًا عند الاستلام",
    prepareOrder: "جهّز طلب واتساب",
    language: "اللغة",
    orderSummary: "ملخص الطلب",
    deliveryFee: "رسوم التوصيل",
    paymentMethod: "طريقة الدفع",
    payWhenArrives: "ادفع عند وصول مشترياتك.",
    total: "الإجمالي التقديري",
    confirmWhatsapp:
      "سيتم تجهيز رسالة طلبك في واتساب. لا يُرسل الطلب إلا بعد الضغط على إرسال في واتساب.",
    noOnlinePayment: "الدفع نقدًا عند الاستلام فقط. لا حاجة إلى بطاقة أو دفع إلكتروني.",
    homeTagline: "دهوك · الدفع عند الاستلام · طلب عبر واتساب",
    freshPicks: "اختيارات طازجة",
    marketFavorite: "المفضل في السوق",
    shopNow: "تسوق الآن",
    fastDelivery: "توصيل سريع",
    securePayment: "الدفع عند الاستلام",
    support247: "دعم واتساب 24/7",
    freshPromise: "طازج دائمًا",
    homeTitle: "تسوق احتياجاتك اليومية بسهولة.",
    homeDescription: "مواد غذائية واحتياجات منزلية تصلك إلى باب منزلك في دهوك.",
    heroImageAlt: "فواكه وخضروات طازجة في سلة منسوجة",
    heroHighlights: "العروض الرئيسية",
    heroSlideLabel: "الشريحة",
    previousSlide: "الشريحة السابقة",
    nextSlide: "الشريحة التالية",
    heroSlide1Top: "منتجات طازجة",
    heroSlide1Accent: "حياة أفضل",
    heroSlide1Lead: "طعام جيد. مزاج جيد.",
    heroSlide2Top: "سوق دهوك",
    heroSlide2Accent: "حصاد يومي",
    heroSlide2Lead: "يُقطف طازجًا كل صباح.",
    heroSlide3Top: "المؤونة والمنزل",
    heroSlide3Accent: "توصيل سريع",
    heroSlide3Lead: "الدفع عند الاستلام في جميع أحياء دهوك.",
    shopByCategory: "تسوق حسب الفئة",
    allProducts: "كل المنتجات",
    popularProducts: "منتجات شائعة",
    favorites: "اختيارات العملاء",
    viewAll: "عرض الكل",
    categoriesAvailable: "ستظهر الفئات هنا عند توفرها.",
    deliveryInfo: "معلومات التوصيل",
    shopProducts: "تسوق المنتجات",
    orderPrepared: "تم تجهيز الطلب",
    orderReference: "رقم الطلب",
    submittedNotice: "لم يصل هذا الطلب إلى المتجر بعد. اضغط إرسال في واتساب لإرساله.",
    customer: "العميل",
    openWhatsapp: "افتح واتساب",
    copyOrder: "انسخ تفاصيل الطلب",
    clearCart: "إفراغ السلة",
    continueShopping: "متابعة التسوق",
    sendOrderTitle: "أرسل طلبك عبر واتساب",
    sendOrderNotice: "راجع الرسالة المجهزة في واتساب ثم اضغط إرسال.",
    minimumOrder: "الحد الأدنى للطلب",
    deliveryToConfirm: "يؤكده المتجر",
    toBeConfirmed: "يُحدد لاحقًا",
    deliveryNotIncluded: "(رسوم التوصيل غير مشمولة)",
    orderCopied: "تم نسخ تفاصيل الطلب.",
    orderCopyFailed: "تعذّر النسخ التلقائي. يرجى تحديد نص الطلب ونسخه يدويًا.",
    whatsappOpenedNotice: "تم فتح واتساب. عُد إلى هنا بعد الضغط على إرسال هناك.",
    storeWhatsappNotConfigured:
      "رقم واتساب المتجر غير مُعد. انسخ تفاصيل الطلب وتواصل مع السوق مباشرة.",
    addItemsBeforeCheckout: "أضف منتجًا واحدًا على الأقل إلى السلة قبل إتمام الطلب.",
    checkingProducts: "جاري التحقق من المنتجات...",
    cartUpdatedReview:
      "تم تحديث سلتك لأن توفر المنتجات أو المخزون أو الأسعار قد تغيّر. راجعها ثم أرسل الطلب مرة أخرى.",
    noAvailableProducts: "لم تعد سلتك تحتوي على منتجات متوفرة.",
    checkoutCheckFailed: "تعذّر التحقق من بيانات المنتجات الحالية. يرجى المحاولة مرة أخرى.",
    validationName: "يرجى إدخال اسمك الكامل.",
    validationPhone: "أدخل رقم هاتف عراقي صالح.",
    validationAddress: "يرجى كتابة الحي أو الشارع أو أقرب علامة مميزة في دهوك.",
    deliveryEyebrow: "التوصيل في دهوك",
    deliveryTitle: "طلب بسيط والدفع نقدًا عند الاستلام.",
    deliverySubtitle: "أرسل طلبك عبر واتساب وادفع نقدًا عند وصول مشترياتك.",
    deliveryZones: "مناطق التوصيل",
    deliveryZonesFallback: "اسأل المتجر لتأكيد التوصيل إلى حيك في دهوك.",
    deliveryFeeConfirmFallback: "تأكد من رسوم التوصيل مع المتجر قبل الإرسال.",
    deliveryWindow: "وقت التوصيل",
    deliveryWindowFallback: "سيؤكد المتجر موعد التوصيل المناسب.",
    deliveryZonesDuhokValue: "أحياء مدينة دهوك",
    deliveryWindowSameDayValue: "توصيل محلي في نفس اليوم",
    minimumOrderBeforeFees: "الحد الأدنى للطلب قبل رسوم التوصيل:",
    howOrderingWorks: "كيف يعمل الطلب",
    deliveryStep1: "تصفح المنتجات وأضف المواد الغذائية أو مستلزمات المنزل إلى سلتك.",
    deliveryStep2: "عدّل الكميات وراجع المجموع الفرعي.",
    deliveryStep3: "أدخل اسمك الكامل ورقم هاتفك العراقي وعنوان التوصيل في دهوك.",
    deliveryStep4: "افتح رسالة واتساب المجهزة واضغط إرسال داخل التطبيق. لن يصل الطلب قبل إرساله.",
    deliveryStep5: "ادفع نقدًا عند وصول طلبك.",
    startShopping: "ابدأ التسوق",
    aboutEyebrow: "عن سوق بيتاكو",
    aboutTitle: "تجربة سوق محلي مصممة لأهالي دهوك.",
    aboutSubtitle:
      "يجمع سوق بيتاكو بين الخضار والفواكه الطازجة، المواد التموينية، المخبوزات، المشروبات ومستلزمات المنزل في كتالوج سهل التصفح بأسعار واضحة.",
    easyLocalOrdering: "طلب محلي سهل",
    easyLocalOrderingBody:
      "اختر منتجاتك، أدخل عنوان التوصيل في دهوك، وأرسل الطلب عبر واتساب. الدفع نقدًا عند الاستلام.",
    currentMarketCatalog: "الكتالوج الحالي للسوق",
    currentMarketCatalogProducts: "منتجًا ضمن",
    currentMarketCatalogCategories: "فئات، مع تحديث الأسعار والتوفر من قبل السوق.",
    storeDetails: "تفاصيل المتجر",
    cityLabel: "المدينة",
    cityDuhok: "دهوك، العراق",
    streetAddress: "عنوان المتجر",
    openingHours: "ساعات العمل",
    openingHoursDailyValue: "يوميًا، 8:00 صباحًا - 11:00 مساءً",
    contactPhone: "هاتف التواصل",
    exploreCatalog: "تصفح الكتالوج",
    contactEyebrow: "التواصل ومعلومات المتجر",
    contactTitle: "تواصل مع سوق بيتاكو في دهوك.",
    contactSubtitle: "استخدم البيانات التالية للاستفسار عن الطلبات والتوصيل.",
    contactPhoneLabel: "الهاتف",
    contactWhatsappLabel: "واتساب",
    contactAddressLabel: "عنوان المتجر",
    contactHoursLabel: "ساعات العمل",
    contactUpdatingTitle: "جاري تحديث بيانات التواصل",
    contactUpdatingBody: "يرجى العودة قريبًا للاطلاع على بيانات التواصل الحالية للمتجر.",
    returnToCatalog: "العودة إلى الكتالوج",
    notFoundTitle: "الصفحة غير موجودة",
    notFoundDescription: "الصفحة التي تبحث عنها غير موجودة أو تم نقلها.",
    goHome: "العودة للرئيسية",
    pageErrorTitle: "تعذّر تحميل هذه الصفحة",
    pageErrorDescription: "حدث خطأ غير متوقع. حاول مرة أخرى أو عد إلى الصفحة الرئيسية.",
    tryAgain: "حاول مرة أخرى",
    currencyIqd: "د.ع",
    sortLabel: "الترتيب",
    sortFeatured: "المميزة",
    sortPriceLow: "السعر: من الأقل للأعلى",
    sortPriceHigh: "السعر: من الأعلى للأقل",
    inStock: "متوفر في المخزون",
    leftInStock: "متبقٍ في المخزون",
    savedItems: "المنتجات المحفوظة",
    contactOpenWhatsapp: "راسلنا عبر واتساب",
    contactCallNow: "اتصل بالمتجر",
    newArrivals: "وصل حديثًا",
    selectPackSize: "حجم العبوة",
    seeAllResults: "عرض كل النتائج",
    quickAdd: "إضافة سريعة",
    askWhatsappStock: "اسأل عن التوفر عبر واتساب",
    similarAvailable: "منتجات مشابهة متوفرة",
    minOrderProgressRemaining: "أضف {amount} د.ع للوصول إلى الحد الأدنى للطلب",
    minOrderReached: "تم بلوغ الحد الأدنى للطلب",
    freeDeliveryRemaining: "أضف {amount} د.ع للحصول على توصيل مجاني",
    freeDeliveryUnlocked: "تم تفعيل التوصيل المحلي المجاني!",
    free: "مجاني",
    deliveryOpenNow: "خدمة التوصيل مفتوحة الآن",
    deliveryOpenSub: "الطلبات المرسلة الآن تشمل خدمة {window}.",
    deliveryClosedNow: "خدمة التوصيل متوقفة حاليًا",
    deliveryClosedDefaultNote:
      "لا يزال بإمكانك تجهيز طلبك عبر واتساب وسيؤكد المتجر موعد التوصيل القادم.",
    rememberDeliveryDetails: "احفظ بيانات التوصيل على هذا الجهاز للمرة القادمة",
    clearSavedDetails: "مسح البيانات المحفوظة",
    savedDetailsApplied: "تم ملء بيانات التوصيل المحفوظة",
    recentOrders: "الطلبات الأخيرة",
    recentOrdersSubtitle: "أعد طلب سلال واتساب السابقة بلمسة واحدة.",
    reorder: "إعادة الطلب",
    reorderSuccess: "تمت إضافة المنتجات المتوفرة من طلبك السابق إلى السلة.",
    reorderPartialWarning: "بعض المنتجات غير متوفرة أو تغير سعرها وتم تعديل السلة.",
    clearHistory: "مسح السجل",
    itemsLabel: "منتجات",
    installApp: "تثبيت التطبيق",
    installAppTitle: "ثبّت تطبيق سوق بيتاكو",
    installAppDescription: "أضفه إلى شاشتك الرئيسية لتصفح أسرع في دهوك.",
    iosInstallTitle: "الإضافة إلى شاشة الآيفون",
    iosInstallSteps: "اضغط على أيقونة المشاركة في سفاري ثم اختر 'إضافة إلى الشاشة الرئيسية'.",
    offlineTitle: "أنت غير متصل بالإنترنت",
    offlineDescription: "يتم عرض المنتجات المخزنة مؤقتًا. أعد الاتصال لإرسال الطلبات عبر واتساب.",
    backOnline: "تمت استعادة الاتصال",
    close: "إغلاق",
    showMoreProducts: "عرض المزيد من المنتجات",
    showAllCategories: "عرض جميع الفئات ({count})",
    showFewerCategories: "عرض فئات أقل",
    browseCategoriesEyebrow: "تصفح الأقسام",
    categoriesSubtitle: "اختر فئة لاستكشاف المنتجات الطازجة والمستلزمات اليومية.",
    searchCategories: "ابحث في الفئات...",
    categoriesCountLabel: "فئات",
    noCategoriesMatch: "لا توجد فئات تطابق بحثك",
    exploreCategory: "تصفح",
    browseFullCatalogTitle: "تبحث عن منتج محدد؟",
    browseFullCatalogBody: "استكشف جميع المنتجات في كتالوج المتجر الكامل.",
  },
} as const;

type TranslationKey = keyof typeof translations.en;
const STORAGE_KEY = "bitaco-market-language";

const CATEGORY_TEXT: Record<
  string,
  Partial<Record<Locale, { name: string; description: string }>>
> = {
  "pantry-grains": {
    ku: {
      name: "برنج، پاستا و دانەوێڵە",
      description: "برنجی بەسمەتی، نیسک، نۆک، مەعکەرۆنی و ئاردی بێگەرد",
    },
    ar: {
      name: "الأرز والمعكرونة والحبوب",
      description: "أرز بسمتي، عدس، حمص، معكرونة ونودلز وأساسيات الطبخ",
    },
  },
  "dairy-bakery": {
    ku: {
      name: "شیرەمەنی، پەنیر و هێلکە",
      description: "لەبنە، هێلکەی تازە، پەنیر، ماست، شیر و کەرە",
    },
    ar: {
      name: "الألبان والأجبان والبيض",
      description: "لبنة، بيض طازج، أجبان متنوعة، زبادي، حليب وزبدة",
    },
  },
  beverages: {
    ku: {
      name: "خواردنەوە گازی و شەربەتەکان",
      description: "خواردنەوە گازی سارد، شەربەتی میوە و مەڵتی فرێش",
    },
    ar: {
      name: "المشروبات الغازية والعصائر",
      description: "مشروبات غازية باردة، عصائر طبيعية ومشروبات منعشة",
    },
  },
  household: {
    ku: {
      name: "پاککەرەوە و جلشۆرین",
      description: "شامپۆی جلشۆرین، سابوونی قاپشۆرین، قاسیر و پاککەرەوەکان",
    },
    ar: {
      name: "المنظفات والغسيل",
      description: "منظفات الغسيل، سائل الجلي، مبيضات ومنظفات الأسطح",
    },
  },
  "chips-snacks": CHIPS_SNACKS_CATEGORY_TRANSLATIONS,
  "chocolate-bars": CHOCOLATE_BARS_CATEGORY_TRANSLATIONS,
  "snacks-sweets": SNACKS_SWEETS_CATEGORY_TRANSLATIONS,
  ...PRODUCE_CATEGORY_TRANSLATIONS,
  ...EXPANDED_CATEGORY_TRANSLATIONS,
  ...LEZZOO_CATEGORY_TRANSLATIONS,
};

const PRODUCT_TEXT: Record<
  string,
  Partial<Record<Locale, { name: string; description: string }>>
> = {
  "fresh-salad-veggie-box": {
    ku: {
      name: "سەبەتەی سەوزەی زەڵاتە",
      description: "بیبەری سوور و زەرد، خەیار، تەماتە و سەوزەی تازە.",
    },
    ar: { name: "صندوق خضار السلطة", description: "فلفل ملون، خيار، طماطم وخضروات طازجة مشكلة." },
  },
  "long-grain-basmati-rice": {
    ku: {
      name: "برنجی بەسمەتی دەنک درێژ (٥ کگم)",
      description: "برنجی بۆنداری دەنک درێژ کە بە خۆشی و جوانی دەکوڵێت.",
    },
    ar: {
      name: "أرز بسمتي حبة طويلة (5 كغم)",
      description: "حبات أرز بسمتي عطرية طويلة تنضج خفيفة ومتماسكة.",
    },
  },
  "long-grain-basmati-rice-1kg": {
    ku: {
      name: "برنجی بەسمەتی دەنک درێژ (١ کگم)",
      description: "پاکەتی ١ کگم برنجی بەسمەتی بۆندار بۆ خواردنی ڕۆژانەی خێزان.",
    },
    ar: {
      name: "أرز بسمتي حبة طويلة (1 كغم)",
      description: "عبوة 1 كغم من أرز البسمتي العطري للوجبات اليومية.",
    },
  },
  "cold-pressed-olive-oil": {
    ku: {
      name: "زەیتی زەیتوونی سروشتی (١ لیتر)",
      description: "زەیتی زەیتوونی ئەسڵی بۆ زەڵاتە و چێشتلێنانی ڕۆژانە.",
    },
    ar: {
      name: "زيت زيتون بكر ممتاز (1 لتر)",
      description: "زيت زيتون معصور على البارد للسلطات والطبخ اليومي.",
    },
  },
  "cold-pressed-olive-oil-500ml": {
    ku: {
      name: "زەیتی زەیتوونی سروشتی (٥٠٠ مل)",
      description: "شووشەی ٥٠٠ مل زەیتی زەیتوونی ئەسڵی بۆ زەڵاتە و خواردنی ڕۆژانە.",
    },
    ar: {
      name: "زيت زيتون بكر ممتاز (500 مل)",
      description: "زجاجة 500 مل من زيت الزيتون البكر للسلطات والطبخ.",
    },
  },
  "red-split-lentils": {
    ku: {
      name: "نیسکی سووری پاککراو",
      description: "نیسکی سووری خاوێن و خێرا کوڵاو بۆ شۆربای نیسک.",
    },
    ar: { name: "عدس أحمر مجروش", description: "عدس أحمر نظيف وسريع الطهي لتحضير شوربة العدس." },
  },
  "dried-white-chickpeas": {
    ku: { name: "نۆکی سپی وشک", description: "نۆکی سپی نایاب بۆ حوموس، شۆربا و خواردنی ماڵەوە." },
    ar: { name: "حمص أبيض مجفف", description: "حبوب حمص كاملة ممتازة لتحضير الحمص واليخنات." },
  },
  "mountain-wildflower-honey": {
    ku: {
      name: "هەنگوینی چیای سروشتی (٣٤٠ گم)",
      description: "هەنگوینی سروشتی زێڕینی گوڵە کێوییەکانی کوێستان.",
    },
    ar: {
      name: "عسل أزهار الجبل الطبيعي (340 غ)",
      description: "عسل طبيعي نقي محصود من مراعي الجبال الشمالية.",
    },
  },
  "mountain-wildflower-honey-700g": {
    ku: {
      name: "هەنگوینی چیای سروشتی (٧٠٠ گم)",
      description: "قووتوی گەورەی ٧٠٠ گم هەنگوینی سروشتی گوڵە کێوییەکانی کوێستان.",
    },
    ar: {
      name: "عسل أزهار الجبل الطبيعي (700 غ)",
      description: "عبوة عائلية 700 غرام من عسل أزهار الجبال النقي.",
    },
  },
  "thick-natural-labneh": {
    ku: {
      name: "لەبنەی سروشتی خەست",
      description: "ماستی پاڵفتەکراوی خەست، ئامادەیە لەگەڵ زەیتی زەیتوون.",
    },
    ar: {
      name: "لبنة طبيعية كريمية",
      description: "لبنة مصفّاة غنية جاهزة للتقديم مع زيت الزيتون والزعتر.",
    },
  },
  "fresh-samoon-bread": {
    ku: {
      name: "سەموونی گەرم و تازە",
      description: "سەموونی زێڕینی عێراقی هەموو بەیانییەک بە گەرمی دەبرژێنرێت.",
    },
    ar: { name: "صمون عراقي طازج", description: "خبز صمون ذهبي طازج يُخبز كل صباح." },
  },
  "farm-fresh-brown-eggs": {
    ku: {
      name: "هێلکەی قاوەیی کێڵگە",
      description: "هێلکەی تازەی هەڵبژێردراوی ڕۆژانە بۆ بەیانی و شیرینی.",
    },
    ar: { name: "بيض مزارع بني طازج", description: "بيض طازج مختار يوميًا للفطور والخبز." },
  },
  "fresh-halloumi-cheese": {
    ku: {
      name: "پەنیری سپی حەلوومی",
      description: "پەنیری سپی توند و بێسوێری زۆر، گونجاوە بۆ برژاندن و بەیانیان.",
    },
    ar: {
      name: "جبنة حلوم بيضاء طازجة",
      description: "جبنة بيضاء متماسكة قليلة الملوحة مثالية للشوي والفطور.",
    },
  },
  "full-cream-fresh-milk": {
    ku: {
      name: "شیری تازەی چەور",
      description: "شیری مانگای تازە و تەندروست بۆ چا، قاوە و نانی بەیانی.",
    },
    ar: {
      name: "حليب طازج كامل الدسم",
      description: "حليب بقري طازج مثالي للشاي والقهوة والإفطار.",
    },
  },
  "ceylon-black-tea": {
    ku: {
      name: "چای ڕەشی سیلانی",
      description: "گەڵای چای ڕەشی بۆندار و ڕەنگدار بۆ چای ئێستیکان.",
    },
    ar: {
      name: "شاي أسود سيلاني فاخر",
      description: "أوراق شاي سيلاني غنية وعطرة لإعداد شاي الاستكان.",
    },
  },
  "cardamom-arabic-coffee": {
    ku: {
      name: "قاوەی عەرەبی بە هێل",
      description: "قاوەی برژاوی وردکراو تێکەڵکراو لەگەڵ هێلی بۆندار.",
    },
    ar: {
      name: "قهوة عربية بالهيل",
      description: "قهوة محمصة داكنة مطحونة ناعمًا وممزوجة بالهيل العطري.",
    },
  },
  "lemon-dishwashing-liquid": {
    ku: { name: "شۆرەتی قاپ بە لیمۆ", description: "پاککەرەوەی چەوری‌بڕ بە بۆنی لیمۆی تازە." },
    ar: {
      name: "سائل جلي بالليمون",
      description: "سائل مركز لإزالة الدهون برائحة الليمون المنعشة.",
    },
  },
  "kitchen-paper-towels": {
    ku: {
      name: "کلینێکسی چێشتخانەی دوو چین",
      description: "ڕۆڵی بەهێز و هەڵمژەر بۆ خاوێنکردنەوەی چێشتخانە.",
    },
    ar: {
      name: "مناشف مطبخ ورقية طبقتين",
      description: "لفائف متينة عالية الامتصاص لتنظيف المطبخ اليومي.",
    },
  },
  ...DEMO_PRODUCT_TRANSLATIONS,
  ...PDF_PRODUCT_TRANSLATIONS,
  ...PDF2_PRODUCT_TRANSLATIONS,
  ...PRODUCE_PRODUCT_TRANSLATIONS,
};

const UNIT_TEXT: Record<string, Partial<Record<Locale, string>>> = {
  "1 kg": { ku: "١ کگم", ar: "1 كغم" },
  "1.5 kg": { ku: "١.٥ کگم", ar: "1.5 كغم" },
  "5 kg": { ku: "٥ کگم", ar: "5 كغم" },
  "1 L": { ku: "١ لیتر", ar: "1 لتر" },
  "500 ml": { ku: "٥٠٠ مل", ar: "500 مل" },
  "700 g": { ku: "٧٠٠ گم", ar: "700 غ" },
  "500 g": { ku: "٥٠٠ گم", ar: "500 غ" },
  "400 g": { ku: "٤٠٠ گم", ar: "400 غ" },
  "340 g": { ku: "٣٤٠ گم", ar: "340 غ" },
  "250 g": { ku: "٢٥٠ گم", ar: "250 غ" },
  "1 head": { ku: "١ دانە", ar: "1 حبة" },
  "6 pcs": { ku: "٦ دانە", ar: "6 قطع" },
  "12 pcs": { ku: "١٢ دانە", ar: "12 حبة" },
  "6 rolls": { ku: "٦ ڕۆڵ", ar: "6 لفات" },
  "1 pcs": { ku: "١ دانە", ar: "1 قطعة" },
  ...DEMO_UNIT_TRANSLATIONS,
  ...PDF_UNIT_TRANSLATIONS,
  ...PDF2_UNIT_TRANSLATIONS,
  ...PRODUCE_UNIT_TRANSLATIONS,
};

export function localizeCategoryName(id: string, fallback: string, locale: Locale): string {
  if (locale === "en") return fallback;
  return CATEGORY_TEXT[id]?.[locale]?.name ?? fallback;
}

export function localizeCategoryDescription(id: string, fallback: string, locale: Locale): string {
  if (locale === "en") return fallback;
  return CATEGORY_TEXT[id]?.[locale]?.description ?? fallback;
}

export function localizeProductName(id: string, fallback: string, locale: Locale): string {
  if (locale === "en") return fallback;
  return PRODUCT_TEXT[id]?.[locale]?.name ?? fallback;
}

export function localizeProductDescription(id: string, fallback: string, locale: Locale): string {
  if (locale === "en") return fallback;
  return PRODUCT_TEXT[id]?.[locale]?.description ?? fallback;
}

const KURDISH_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

function toKurdishDigits(value: string): string {
  return value.replace(/\d/g, (digit) => KURDISH_DIGITS[Number(digit)] ?? digit);
}

const DYNAMIC_UNIT_LABELS: Record<string, { ku: string; arSingular: string; arPlural: string }> = {
  kg: { ku: "کگم", arSingular: "كغم", arPlural: "كغم" },
  g: { ku: "گم", arSingular: "غ", arPlural: "غ" },
  mg: { ku: "مگم", arSingular: "ملغ", arPlural: "ملغ" },
  ml: { ku: "مل", arSingular: "مل", arPlural: "مل" },
  l: { ku: "لیتر", arSingular: "لتر", arPlural: "لتر" },
  pcs: { ku: "دانە", arSingular: "قطعة", arPlural: "قطع" },
  pack: { ku: "پاکەت", arSingular: "عبوة", arPlural: "عبوات" },
  rolls: { ku: "ڕۆڵ", arSingular: "لفة", arPlural: "لفات" },
  cm: { ku: "سم", arSingular: "سم", arPlural: "سم" },
  m: { ku: "م", arSingular: "م", arPlural: "م" },
};

function localizeSingleUnitToken(token: string, locale: Locale): string {
  const exact = UNIT_TEXT[token]?.[locale];
  if (exact) return exact;
  const match = /^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)$/.exec(token.trim());
  if (!match) return token;
  const amount = match[1]!;
  const suffix = match[2]!.toLowerCase();
  const labels = DYNAMIC_UNIT_LABELS[suffix];
  if (!labels) return token;
  if (locale === "ku") {
    return `${toKurdishDigits(amount)} ${labels.ku}`;
  }
  const numericAmount = Number(amount);
  const arLabel = numericAmount >= 3 && numericAmount <= 10 ? labels.arPlural : labels.arSingular;
  return `${amount} ${arLabel}`;
}

export function localizeUnit(unit: string, locale: Locale): string {
  if (locale === "en") return unit;
  const exact = UNIT_TEXT[unit]?.[locale];
  if (exact) return exact;
  if (unit.includes("·")) {
    return unit
      .split("·")
      .map((part) => localizeSingleUnitToken(part.trim(), locale))
      .join(" · ");
  }
  return localizeSingleUnitToken(unit, locale);
}

interface I18nContextValue {
  locale: Locale;
  direction: "ltr" | "rtl";
  setLocale: (locale: Locale) => void;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function isLocale(value: string | null): value is Locale {
  return value === "en" || value === "ku" || value === "ar";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  const setLocale = useCallback((nextLocale: Locale) => {
    setLocaleState(nextLocale);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextLocale);
    } catch {
      // Language selection remains available for the current page.
    }
    document.documentElement.lang = nextLocale === "ku" ? "ku-Arab" : nextLocale;
    document.documentElement.dir = nextLocale === "en" ? "ltr" : "rtl";
  }, []);

  useEffect(() => {
    let savedLocale: string | null = null;
    try {
      savedLocale = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      // Use English when browser storage is unavailable.
    }
    if (isLocale(savedLocale)) setLocale(savedLocale);
    else {
      document.documentElement.lang = "en";
      document.documentElement.dir = "ltr";
    }
  }, [setLocale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      direction: locale === "en" ? "ltr" : "rtl",
      setLocale,
      t: (key) => translations[locale][key],
    }),
    [locale, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used within an I18nProvider");
  return context;
}
