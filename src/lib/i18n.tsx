import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Locale = "en" | "ku" | "ar";

const translations = {
  en: {
    market: "Bitaco Market",
    home: "Home",
    shop: "Shop",
    categories: "Categories",
    favoritesPage: "Favorites",
    account: "Account",
    delivery: "Delivery",
    about: "About",
    contact: "Contact",
    cart: "Cart",
    openCart: "Open shopping cart",
    menu: "Open menu",
    all: "All",
    products: "products",
    search: "Search products...",
    searchButton: "Search",
    clearSearch: "Clear search",
    addFavorite: "Add to favorites",
    removeFavorite: "Remove from favorites",
    emptyFavorites: "No favorites yet",
    emptyFavoritesDescription: "Save products you love and find them here anytime.",
    savedDetails: "Your details are saved on this device.",
    lastOrder: "Your last order",
    repeatLastOrderDescription: "Add the items from your previous order back to your cart.",
    saveDetails: "Save details",
    detailsSaved: "Your details have been saved.",
    noProducts: "No products found",
    trySearch: "Try another search or clear the category filter.",
    clearFilters: "Clear filters",
    add: "Add",
    unavailable: "Unavailable",
    addToCart: "Add to cart",
    quantity: "Quantity",
    yourCart: "Your Cart",
    emptyCart: "Your cart is empty",
    browse: "Browse products",
    subtotal: "Subtotal",
    checkout: "Proceed to checkout",
    repeatOrder: "Repeat previous order",
    checkoutTitle: "Checkout",
    fullName: "Full name",
    phone: "Mobile phone number",
    address: "Delivery address in Duhok",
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
    customerDetailsSaved: "Your details are saved on this device for your next visit.",
    homeTagline: "DUHOK · CASH ON DELIVERY · WHATSAPP ORDERING",
    freshPicks: "Fresh picks",
    marketFavorite: "Market favorite",
    shopNow: "Shop now",
    fastDelivery: "Fast delivery",
    securePayment: "Secure payment",
    support247: "24/7 support",
    freshPromise: "Always fresh",
    homeTitle: "Everyday shopping, made easy.",
    homeDescription: "Groceries and home essentials, delivered to your door in Duhok.",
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
    deliveryNotIncluded: "(delivery fee not included)",
    validationName: "Please enter your full name.",
    validationPhone: "Enter a valid Iraqi mobile number.",
    validationAddress: "Please include your neighborhood, street, or nearby landmark in Duhok.",
  },
  ku: {
    market: "بازاڕی بیتاکۆ",
    home: "ماڵەوە",
    shop: "کڕین",
    categories: "پۆلەکان",
    favoritesPage: "دڵخوازەکان",
    account: "هەژمار",
    delivery: "گەیاندن",
    about: "دەربارە",
    contact: "پەیوەندی",
    cart: "سەبەتە",
    openCart: "کردنەوەی سەبەتەی کڕین",
    menu: "کردنەوەی لیست",
    all: "هەموو",
    products: "بەرهەم",
    search: "گەڕان بۆ بەرهەم...",
    searchButton: "گەڕان",
    clearSearch: "پاککردنەوەی گەڕان",
    addFavorite: "زیادکردن بۆ دڵخوازەکان",
    removeFavorite: "لابردن لە دڵخوازەکان",
    emptyFavorites: "هێشتا هیچ دڵخوازێک نییە",
    emptyFavoritesDescription: "بەرهەمە دڵخوازەکانت پاشەکەوت بکە و هەر کاتێک بیبینەوە.",
    savedDetails: "زانیارییەکانت لەم ئامێرەدا پاشەکەوت کراون.",
    lastOrder: "داواکاری پێشووت",
    repeatLastOrderDescription: "بەرهەمەکانی داواکاری پێشووت دووبارە زیاد بکە بۆ سەبەتە.",
    saveDetails: "پاشەکەوتکردنی زانیاری",
    detailsSaved: "زانیارییەکانت پاشەکەوت کران.",
    noProducts: "هیچ بەرهەمێک نەدۆزرایەوە",
    trySearch: "گەڕانێکی تر بکە یان پۆلێنەکە پاک بکەرەوە.",
    clearFilters: "پاککردنەوەی پاڵاوتن",
    add: "زیاد بکە",
    unavailable: "بەردەست نییە",
    addToCart: "زیادکردن بۆ سەبەتە",
    quantity: "ژمارە",
    yourCart: "سەبەتەکەت",
    emptyCart: "سەبەتەکەت بەتاڵە",
    browse: "بینینی بەرهەمەکان",
    subtotal: "کۆی بەشەکان",
    checkout: "تەواوکردنی کڕین",
    repeatOrder: "دووبارەکردنەوەی داواکاری پێشوو",
    checkoutTitle: "تەواوکردنی کڕین",
    fullName: "ناوی تەواو",
    phone: "ژمارەی مۆبایل",
    address: "ناونیشانی گەیاندن لە دھۆک",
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
    customerDetailsSaved: "زانیارییەکانت لەم ئامێرەدا بۆ جارێکی دیکە پاشەکەوت دەکرێن.",
    homeTagline: "دھۆک · پارەدان لە کاتی گەیاندن · داواکاری واتساپ",
    freshPicks: "هەڵبژاردەی تازە",
    marketFavorite: "دڵخوازی بازاڕ",
    shopNow: "ئێستا بکڕە",
    fastDelivery: "گەیاندنی خێرا",
    securePayment: "پارەدانی پارێزراو",
    support247: "پشتگیری ٢٤/٧",
    freshPromise: "هەمیشە تازە",
    homeTitle: "کڕینی ڕۆژانە، بە ئاسانی.",
    homeDescription: "خواردەمەنی و پێداویستی ماڵ، لە دھۆک بۆ دەرگای ماڵت.",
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
    deliveryNotIncluded: "(کرێی گەیاندن لەبەرچاو نەگیراوە)",
    validationName: "تکایە ناوی تەواوت بنووسە.",
    validationPhone: "ژمارەی مۆبایلی عێراقی دروست بنووسە.",
    validationAddress: "ناوی گەڕەک، شەقام یان شوێنێکی نزیک لە دھۆک بنووسە.",
  },
  ar: {
    market: "سوق بيتاكو",
    home: "الرئيسية",
    shop: "تسوق",
    categories: "الفئات",
    favoritesPage: "المفضلة",
    account: "الحساب",
    delivery: "التوصيل",
    about: "من نحن",
    contact: "اتصل بنا",
    cart: "السلة",
    openCart: "افتح سلة التسوق",
    menu: "افتح القائمة",
    all: "الكل",
    products: "منتجات",
    search: "ابحث عن المنتجات...",
    searchButton: "بحث",
    clearSearch: "مسح البحث",
    addFavorite: "أضف إلى المفضلة",
    removeFavorite: "أزل من المفضلة",
    emptyFavorites: "لا توجد منتجات مفضلة بعد",
    emptyFavoritesDescription: "احفظ المنتجات التي تعجبك للعثور عليها هنا في أي وقت.",
    savedDetails: "تم حفظ بياناتك على هذا الجهاز.",
    lastOrder: "طلبك الأخير",
    repeatLastOrderDescription: "أضف منتجات طلبك السابق إلى سلتك مرة أخرى.",
    saveDetails: "حفظ البيانات",
    detailsSaved: "تم حفظ بياناتك.",
    noProducts: "لم يتم العثور على منتجات",
    trySearch: "جرّب بحثًا آخر أو أزل تصفية الفئة.",
    clearFilters: "مسح عوامل التصفية",
    add: "أضف",
    unavailable: "غير متوفر",
    addToCart: "أضف إلى السلة",
    quantity: "الكمية",
    yourCart: "سلتك",
    emptyCart: "سلتك فارغة",
    browse: "تصفح المنتجات",
    subtotal: "المجموع الفرعي",
    checkout: "متابعة الدفع",
    repeatOrder: "كرر الطلب السابق",
    checkoutTitle: "إتمام الطلب",
    fullName: "الاسم الكامل",
    phone: "رقم الهاتف المحمول",
    address: "عنوان التوصيل في دهوك",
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
    customerDetailsSaved: "تم حفظ بياناتك على هذا الجهاز لزيارتك القادمة.",
    homeTagline: "دهوك · الدفع عند الاستلام · طلب عبر واتساب",
    freshPicks: "اختيارات طازجة",
    marketFavorite: "المفضل في السوق",
    shopNow: "تسوق الآن",
    fastDelivery: "توصيل سريع",
    securePayment: "دفع آمن",
    support247: "دعم على مدار الساعة",
    freshPromise: "طازج دائمًا",
    homeTitle: "تسوق احتياجاتك اليومية بسهولة.",
    homeDescription: "مواد غذائية واحتياجات منزلية تصلك إلى باب منزلك في دهوك.",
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
    deliveryNotIncluded: "(رسوم التوصيل غير مشمولة)",
    validationName: "يرجى إدخال اسمك الكامل.",
    validationPhone: "أدخل رقم هاتف عراقي صالح.",
    validationAddress: "يرجى كتابة الحي أو الشارع أو أقرب علامة مميزة في دهوك.",
  },
} as const;

type TranslationKey = keyof typeof translations.en;
const STORAGE_KEY = "bitaco-market-language";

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
