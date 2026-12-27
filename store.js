// --- store.js (الجزء 1/2: الإعدادات، الإيداع، الأقسام، قفل الحظر، والتسعير من المورد) ---[span_1](start_span)[span_1](end_span)

let currentDepositCurrency = "USD";[span_2](start_span)[span_2](end_span)
let activeDepositMethod = null;[span_3](start_span)[span_3](end_span)
let depositReceiptBase64 = "";[span_4](start_span)[span_4](end_span)
let displayCurrency = (typeof getDB === "function") ? getDB("display_currency", "USD") : "USD";[span_5](start_span)[span_5](end_span)
const STORE_EXCHANGE_RATE = 155;[span_6](start_span)[span_6](end_span)
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;[span_7](start_span)[span_7](end_span)
let currentParentCategory = null;[span_8](start_span)[span_8](end_span)
let lastNotifCount = -1;[span_9](start_span)[span_9](end_span)

const SUPPLIER_WORKER_URL = "https://rapid-dew-4b71.fhdsd686.workers.dev";[span_10](start_span)[span_10](end_span)
const DEFAULT_SUPPLIER_BASE = "https://api.shams4store.com";[span_11](start_span)[span_11](end_span)
const DEFAULT_SUPPLIER_TOKEN = "";[span_12](start_span)[span_12](end_span)
const STORE_DB_PREFIX = (typeof DB_PREFIX !== "undefined") ? DB_PREFIX : "mk_v2_";[span_13](start_span)[span_13](end_span)
const STORE_BAN_MESSAGE = "تم تقييد حسابك من الإدارة";[span_14](start_span)[span_14](end_span)

const MTN_BALANCE_TIERS = [
  10, 12, 15, 20, 25, 30, 35, 40, 50, 60, 70, 85, 90, 100, 110,
  150, 170, 190, 200, 230, 260, 280, 300, 320, 340, 360, 400, 420,
  440, 460, 480, 500, 550, 600, 650, 700, 750, 1000, 1500, 2000,
  2500, 3000, 3500, 3600, 4500, 4800, 5000, 5500, 6000, 7200
];[span_15](start_span)[span_15](end_span)

const SYRIATEL_BALANCE_TIERS = [
  1.92, 2.88, 3.84, 4.8, 5.76, 9.61, 20.19, 23.07, 24.03, 25.96,
  30.76, 40.38, 45.19, 48.07, 52.88, 62.5, 68.26, 72.11, 77.88, 81.73,
  86.53, 96.15, 100.96, 105.76, 115.38, 130.76, 144.23, 160.57, 163.46,
  173.07, 183.65, 192.3, 211.53, 240.38, 288.46, 317.3, 370.19, 432.69,
  480.76, 576.92, 721.15, 769.23, 951.92
];[span_16](start_span)[span_16](end_span)

function isBalanceSection(categoryName = "") {
  const lower = String(categoryName || "").toLowerCase();[span_17](start_span)[span_17](end_span)
  return (
    lower.includes("رصيد") ||
    lower.includes("mtn") ||
    lower.includes("syriatel") ||
    lower.includes("سيرياتيل") ||
    lower.includes("سيرتيل") ||
    lower.includes("وحدات")
  );[span_18](start_span)[span_18](end_span)
}

function getBalanceTiersForCategory(categoryName = "") {
  const lower = String(categoryName || "").toLowerCase();[span_19](start_span)[span_19](end_span)
  if (lower.includes("mtn")) return MTN_BALANCE_TIERS;[span_20](start_span)[span_20](end_span)
  if (lower.includes("syriatel") || lower.includes("سيرياتيل") || lower.includes("سيرتيل")) {
    return SYRIATEL_BALANCE_TIERS;[span_21](start_span)[span_21](end_span)
  }
  return [];[span_22](start_span)[span_22](end_span)
}

function safeGetDB(key, fallback) {
  try {
    if (typeof getDB === "function") {
      const val = getDB(key, fallback);[span_23](start_span)[span_23](end_span)
      return val !== undefined && val !== null ? val : fallback;[span_24](start_span)[span_24](end_span)
    }
    const raw = localStorage.getItem(STORE_DB_PREFIX + key);[span_25](start_span)[span_25](end_span)
    return raw ? JSON.parse(raw) : fallback;[span_26](start_span)[span_26](end_span)
  } catch (e) {
    return fallback;[span_27](start_span)[span_27](end_span)
  }
}

function safeSetDB(key, val) {
  try {
    if (typeof setDB === "function") {
      setDB(key, val);[span_28](start_span)[span_28](end_span)
      return;[span_29](start_span)[span_29](end_span)
    }
    localStorage.setItem(STORE_DB_PREFIX + key, JSON.stringify(val));[span_30](start_span)[span_30](end_span)
  } catch (e) {}
}

function getActiveExchangeRate() {
  const r = Number(safeGetDB("global_deposit_rate", STORE_EXCHANGE_RATE));[span_31](start_span)[span_31](end_span)
  return (!Number.isNaN(r) && r > 0) ? r : STORE_EXCHANGE_RATE;[span_32](start_span)[span_32](end_span)
}

function getAdminWhatsAppNumber() {
  const s = safeGetDB("site_settings", {}) || {};[span_33](start_span)[span_33](end_span)
  const raw = (s.whatsapp || safeGetDB("admin_whatsapp", "0957455972")).toString().replace(/\D/g, "");[span_34](start_span)[span_34](end_span)
  if (!raw) return "963957455972";[span_35](start_span)[span_35](end_span)
  return raw.startsWith("09") ? "963" + raw.slice(1) : raw;[span_36](start_span)[span_36](end_span)
}

function isCurrentUserAdmin(u) {
  if (!u || typeof u !== "object") return false;[span_37](start_span)[span_37](end_span)
  const e = String(u.email || "").toLowerCase().trim();[span_38](start_span)[span_38](end_span)
  return Boolean(e === "fhdsd686@gmail.com" && u.isAdmin === true);[span_39](start_span)[span_39](end_span)
}

function isSessionUserBanned(u) {
  if (!u || typeof u !== "object") return false;[span_40](start_span)[span_40](end_span)
  if (u.banned === true || u.isBanned === true || u.status === "banned") return true;[span_41](start_span)[span_41](end_span)
  const regObj = safeGetDB("cloud_users_registry", {}) || {};[span_42](start_span)[span_42](end_span)
  const e = String(u.email || "").toLowerCase().trim();[span_43](start_span)[span_43](end_span)
  const n = String(u.name || "").toLowerCase().trim();[span_44](start_span)[span_44](end_span)
  const found = Object.values(regObj).find(item => {
    if (!item) return false;[span_45](start_span)[span_45](end_span)
    const ie = String(item.email || "").toLowerCase().trim();[span_46](start_span)[span_46](end_span)
    const iname = String(item.name || "").toLowerCase().trim();[span_47](start_span)[span_47](end_span)
    return (e && ie && e === ie) || (n && iname && n === iname);[span_48](start_span)[span_48](end_span)
  });[span_49](start_span)[span_49](end_span)
  return Boolean(found && (found.banned === true || found.isBanned === true || found.status === "banned"));[span_50](start_span)[span_50](end_span)
}

function promptChangeUserWhatsApp() {
  const users = safeGetDB("users", []);[span_51](start_span)[span_51](end_span)
  if (!users[0] || !users[0].name || users[0].name === "زائر") {
    if (typeof openAuthModal === "function") openAuthModal();[span_52](start_span)[span_52](end_span)
    return;[span_53](start_span)[span_53](end_span)
  }
  const currentPhone = users[0].phone || users[0].whatsapp || "";[span_54](start_span)[span_54](end_span)
  const entered = prompt("أدخل رقم الواتساب الخاص بك:", currentPhone);[span_55](start_span)[span_55](end_span)
  if (entered === null) return;[span_56](start_span)[span_56](end_span)
  const cleanPhone = entered.trim();[span_57](start_span)[span_57](end_span)
  users[0].phone = cleanPhone;[span_58](start_span)[span_58](end_span)
  users[0].whatsapp = cleanPhone;[span_59](start_span)[span_59](end_span)
  safeSetDB("users", users);[span_60](start_span)[span_60](end_span)

  const registry = safeGetDB("cloud_users_registry", {});[span_61](start_span)[span_61](end_span)
  const regKey = (users[0].email || users[0].name || "").toLowerCase().trim();[span_62](start_span)[span_62](end_span)
  if (registry[regKey]) {
    registry[regKey].phone = cleanPhone;[span_63](start_span)[span_63](end_span)
    registry[regKey].whatsapp = cleanPhone;[span_64](start_span)[span_64](end_span)
    safeSetDB("cloud_users_registry", registry);[span_65](start_span)[span_65](end_span)
  }
  updateUserUI();[span_66](start_span)[span_66](end_span)
  alert(cleanPhone ? `✅ تم حفظ رقم الواتساب: ${cleanPhone}` : "تم مسح رقم الواتساب.");[span_67](start_span)[span_67](end_span)
}

function generateUUIDv4() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();[span_68](start_span)[span_68](end_span)
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;[span_69](start_span)[span_69](end_span)
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);[span_70](start_span)[span_70](end_span)
  });[span_71](start_span)[span_71](end_span)
}

function detectSupplierAdapter(customUrl = "", customToken = "", forcedType = "") {
  const savedUrl = (customUrl || safeGetDB("supplier_api_url", "") || `${DEFAULT_SUPPLIER_BASE}/client/api/products`).trim();[span_72](start_span)[span_72](end_span)
  const savedToken = (customToken || safeGetDB("supplier_api_key", "") || DEFAULT_SUPPLIER_TOKEN).trim();[span_73](start_span)[span_73](end_span)
  let baseUrl = DEFAULT_SUPPLIER_BASE;[span_74](start_span)[span_74](end_span)
  try { baseUrl = new URL(savedUrl).origin; } catch (e) {}
  const lower = savedUrl.toLowerCase();[span_75](start_span)[span_75](end_span)

  let type = forcedType;[span_76](start_span)[span_76](end_span)
  if (!type) {
    if (lower.includes("/client/api")) {
      type = "shams_style";[span_77](start_span)[span_77](end_span)
    } else if (lower.includes("parabyte") || lower.includes("/api/v2/products") || lower.includes("/api/v2/order")) {
      type = "parabyte_v2";[span_78](start_span)[span_78](end_span)
    } else if (lower.endsWith("/api/v2") || lower.endsWith("/api/v2/") || lower.endsWith("/api") || lower.includes("action=services") || lower.includes("smm")) {
      type = "smm_panel";[span_79](start_span)[span_79](end_span)
    } else {
      type = "rest_generic";[span_80](start_span)[span_80](end_span)
    }
  }

  if (type === "shams_style") {
    return {
      type,
      productsUrl: savedUrl,
      baseUrl,
      orderUrl: `${baseUrl}/client/api/newOrder`,
      checkUrl: `${baseUrl}/client/api/check`,
      token: savedToken
    };[span_81](start_span)[span_81](end_span)
  }
  if (type === "parabyte_v2") {
    return {
      type,
      productsUrl: savedUrl,
      baseUrl,
      orderUrl: `${baseUrl}/api/v2/order`,
      checkUrl: `${baseUrl}/api/v2/check`,
      token: savedToken
    };[span_82](start_span)[span_82](end_span)
  }
  if (type === "smm_panel") {
    const cleanEndpoint = savedUrl.split("?")[0];[span_83](start_span)[span_83](end_span)
    return {
      type,
      productsUrl: cleanEndpoint,
      baseUrl,
      orderUrl: cleanEndpoint,
      checkUrl: cleanEndpoint,
      token: savedToken
    };[span_84](start_span)[span_84](end_span)
  }
  return {
    type: "rest_generic",
    productsUrl: savedUrl,
    baseUrl,
    orderUrl: savedUrl.replace(/\/(products|services)\/?$/i, "/orders"),
    checkUrl: savedUrl.replace(/\/(products|services)\/?$/i, "/orders"),
    token: savedToken
  };[span_85](start_span)[span_85](end_span)
}

function getActiveSupplierConfig(product = null) {
  if (product && product.supplierApiUrl && product.supplierApiKey) {
    return detectSupplierAdapter(product.supplierApiUrl, product.supplierApiKey, product.supplierApiType || "");[span_86](start_span)[span_86](end_span)
  }
  return detectSupplierAdapter();[span_87](start_span)[span_87](end_span)
}

function cleanupExpiredOrders24h() {
  const orders = safeGetDB("orders", []);[span_88](start_span)[span_88](end_span)
  if (!Array.isArray(orders) || orders.length === 0) return [];[span_89](start_span)[span_89](end_span)
  const now = Date.now();[span_90](start_span)[span_90](end_span)
  const freshOrders = orders.filter(o => {
    const createdTime = Number(o.timestamp || (String(o.id || "").startsWith("ord_") ? String(o.id).split("_")[1] : 0));[span_91](start_span)[span_91](end_span)
    if (!createdTime || isNaN(createdTime)) return true;[span_92](start_span)[span_92](end_span)
    return (now - createdTime) < TWENTY_FOUR_HOURS_MS;[span_93](start_span)[span_93](end_span)
  });[span_94](start_span)[span_94](end_span)
  if (freshOrders.length !== orders.length) {
    safeSetDB("orders", freshOrders);[span_95](start_span)[span_95](end_span)
  }
  return freshOrders;[span_96](start_span)[span_96](end_span)
}

function getUserDailyOrdersStats(user) {
  const freshOrders = cleanupExpiredOrders24h();[span_97](start_span)[span_97](end_span)
  if (!user || !user.name || user.name === "زائر") {
    return { count: 0, totalUSD: 0, userOrders: [] };[span_98](start_span)[span_98](end_span)
  }
  const uName = (user.name || "").toLowerCase().trim();[span_99](start_span)[span_99](end_span)
  const uEmail = (user.email || "").toLowerCase().trim();[span_100](start_span)[span_100](end_span)

  const userOrders = freshOrders.filter(o => {
    if (!o.userName && !o.userEmail) return true;[span_101](start_span)[span_101](end_span)
    const oName = (o.userName || "").toLowerCase().trim();[span_102](start_span)[span_102](end_span)
    const oEmail = (o.userEmail || "").toLowerCase().trim();[span_103](start_span)[span_103](end_span)
    return (uName && oName === uName) || (uEmail && oEmail === uEmail);[span_104](start_span)[span_104](end_span)
  });[span_105](start_span)[span_105](end_span)

  const totalUSD = userOrders.reduce((sum, o) => sum + Number(o.price || 0), 0);[span_106](start_span)[span_106](end_span)
  return { count: userOrders.length, totalUSD, userOrders };[span_107](start_span)[span_107](end_span)
}

document.addEventListener("DOMContentLoaded", () => {
  try { cleanupExpiredOrders24h(); } catch (e) {}
  try { loadSiteSettings(); } catch (e) {}
  try { renderCategories(); } catch (e) {}
  try { updateUserUI(); } catch (e) {}
  try { initSavedTheme(); } catch (e) {}
  try { checkIncomingNotifications(); } catch (e) {}
  if (typeof checkMaintenanceGate === "function") checkMaintenanceGate();[span_108](start_span)[span_108](end_span)
  if (typeof checkAuthGate === "function") checkAuthGate();[span_109](start_span)[span_109](end_span)
});[span_110](start_span)[span_110](end_span)

function isNotificationForUser(notif, user) {
  if (!notif || !user) return false;[span_111](start_span)[span_111](end_span)
  if (notif.targetAll === true) return true;[span_112](start_span)[span_112](end_span)
  const uName = (user.name || "").toLowerCase().trim();[span_113](start_span)[span_113](end_span)
  const uFull = (user.fullname || "").toLowerCase().trim();[span_114](start_span)[span_114](end_span)
  const uEmail = (user.email || "").toLowerCase().trim();[span_115](start_span)[span_115](end_span)
  const nName = (notif.userName || "").toLowerCase().trim();[span_116](start_span)[span_116](end_span)
  const nEmail = (notif.userEmail || "").toLowerCase().trim();[span_117](start_span)[span_117](end_span)
  return (
    (nEmail && uEmail && nEmail === uEmail) ||
    (nName && (nName === uName || nName === uFull || nName === uEmail))
  );[span_118](start_span)[span_118](end_span)
}

function checkIncomingNotifications() {
  const users = safeGetDB("users", []);[span_119](start_span)[span_119](end_span)
  const currentUser = (Array.isArray(users) && users.length > 0 && users[0].name !== "زائر") ? users[0] : null;[span_120](start_span)[span_120](end_span)
  if (!currentUser) return;[span_121](start_span)[span_121](end_span)
  const notifications = safeGetDB("user_notifications", []);[span_122](start_span)[span_122](end_span)
  const myUnread = notifications.filter(n => isNotificationForUser(n, currentUser) && !n.read);[span_123](start_span)[span_123](end_span)
  if (lastNotifCount !== -1 && myUnread.length > lastNotifCount) {
    const newest = myUnread[0];[span_124](start_span)[span_124](end_span)
    if (newest) alert(`🔔 إشعار جديد:\n${newest.title}\n${newest.message}`);[span_125](start_span)[span_125](end_span)
  }
  lastNotifCount = myUnread.length;[span_126](start_span)[span_126](end_span)
}

function getCurrentUserWholesaleDiscountPercent() {
  const globalDisc = Number(safeGetDB("global_wholesale_discount_percent", 0) || 0);[span_127](start_span)[span_127](end_span)
  const users = safeGetDB("users", []);[span_128](start_span)[span_128](end_span)
  const cur = (Array.isArray(users) && users[0] && users[0].name !== "زائر") ? users[0] : null;[span_129](start_span)[span_129](end_span)
  if (!cur) return globalDisc;[span_130](start_span)[span_130](end_span)

  if (cur.wholesaleDiscountPercent !== undefined && cur.wholesaleDiscountPercent !== null && cur.wholesaleDiscountPercent !== "") {
    return Number(cur.wholesaleDiscountPercent) || 0;[span_131](start_span)[span_131](end_span)
  }

  const regObj = safeGetDB("cloud_users_registry", {}) || {};[span_132](start_span)[span_132](end_span)
  const curEmail = String(cur.email || "").toLowerCase().trim();[span_133](start_span)[span_133](end_span)
  const curName = String(cur.name || "").toLowerCase().trim();[span_134](start_span)[span_134](end_span)
  const found = Object.values(regObj).find(u => {
    if (!u) return false;[span_135](start_span)[span_135](end_span)
    const e = String(u.email || "").toLowerCase().trim();[span_136](start_span)[span_136](end_span)
    const n = String(u.name || "").toLowerCase().trim();[span_137](start_span)[span_137](end_span)
    return (curEmail && e && e === curEmail) || (curName && n && n === curName);[span_138](start_span)[span_138](end_span)
  });[span_139](start_span)[span_139](end_span)

  if (found && found.wholesaleDiscountPercent !== undefined && found.wholesaleDiscountPercent !== null && found.wholesaleDiscountPercent !== "") {
    return Number(found.wholesaleDiscountPercent) || 0;[span_140](start_span)[span_140](end_span)
  }

  return globalDisc;[span_141](start_span)[span_141](end_span)
}

function calculateProductFinalPrice(product) {
  if (!product || typeof product !== "object") return 0;[span_142](start_span)[span_142](end_span)

  const rawSupplierPrice =
    product.supplierPriceUSD !== undefined && product.supplierPriceUSD !== "" && product.supplierPriceUSD !== null
      ? product.supplierPriceUSD
      : (product.priceUSD !== undefined && product.priceUSD !== "" && product.priceUSD !== null
          ? product.priceUSD
          : product.price);[span_143](start_span)[span_143](end_span)

  const supplierPrice = Number(rawSupplierPrice);[span_144](start_span)[span_144](end_span)
  if (Number.isNaN(supplierPrice) || supplierPrice <= 0) return 0;[span_145](start_span)[span_145](end_span)

  const globalPercent = Number(safeGetDB("global_profit_percent", 0) || 0);[span_146](start_span)[span_146](end_span)
  const categoryOffers = safeGetDB("category_profit_percents", {}) || {};[span_147](start_span)[span_147](end_span)
  const allCats = safeGetDB("categories", []) || [];[span_148](start_span)[span_148](end_span)

  let appliedPercent = Number.isNaN(globalPercent) ? 0 : globalPercent;[span_149](start_span)[span_149](end_span)

  const prodCat = product.categoryId
    ? allCats.find(c => String(c.id) === String(product.categoryId))
    : null;[span_150](start_span)[span_150](end_span)

  if (
    product.categoryId &&
    categoryOffers[product.categoryId] !== undefined &&
    categoryOffers[product.categoryId] !== "" &&
    categoryOffers[product.categoryId] !== null
  ) {
    const catVal = Number(categoryOffers[product.categoryId]);[span_151](start_span)[span_151](end_span)
    if (!Number.isNaN(catVal)) appliedPercent = catVal;[span_152](start_span)[span_152](end_span)
  } else if (
    prodCat &&
    prodCat.parentId &&
    categoryOffers[prodCat.parentId] !== undefined &&
    categoryOffers[prodCat.parentId] !== "" &&
    categoryOffers[prodCat.parentId] !== null
  ) {
    const parentVal = Number(categoryOffers[prodCat.parentId]);[span_153](start_span)[span_153](end_span)
    if (!Number.isNaN(parentVal)) appliedPercent = parentVal;[span_154](start_span)[span_154](end_span)
  } else if (prodCat && typeof isBalanceSection === "function" && isBalanceSection(prodCat.name)) {
    const balCat = allCats.find(
      c =>
        c &&
        isBalanceSection(c.name) &&
        categoryOffers[c.id] !== undefined &&
        categoryOffers[c.id] !== "" &&
        categoryOffers[c.id] !== null
    );[span_155](start_span)[span_155](end_span)
    if (balCat) {
      const balVal = Number(categoryOffers[balCat.id]);[span_156](start_span)[span_156](end_span)
      if (!Number.isNaN(balVal)) appliedPercent = balVal;[span_157](start_span)[span_157](end_span)
    }
  }

  if (
    product.customPercent !== undefined &&
    product.customPercent !== "" &&
    product.customPercent !== null
  ) {
    const customVal = Number(product.customPercent);[span_158](start_span)[span_158](end_span)
    if (!Number.isNaN(customVal)) appliedPercent = customVal;[span_159](start_span)[span_159](end_span)
  }

  const priceAfterProfit = Math.max(0, supplierPrice + (supplierPrice * (appliedPercent / 100)));[span_160](start_span)[span_160](end_span)
  const wholesaleDisc = Math.min(100, Math.max(0, Number(getCurrentUserWholesaleDiscountPercent() || 0) || 0));[span_161](start_span)[span_161](end_span)
  const finalWithWholesale = priceAfterProfit * (1 - (wholesaleDisc / 100));[span_162](start_span)[span_162](end_span)

  return Number(finalWithWholesale.toFixed(5));[span_163](start_span)[span_163](end_span)
}

function toggleDisplayCurrency(e) {
  if (e) e.stopPropagation();[span_164](start_span)[span_164](end_span)
  displayCurrency = (displayCurrency === "USD") ? "SYP" : "USD";[span_165](start_span)[span_165](end_span)
  safeSetDB("display_currency", displayCurrency);[span_166](start_span)[span_166](end_span)
  updateUserUI();[span_167](start_span)[span_167](end_span)
  if (typeof onPackageSelectChange === "function") onPackageSelectChange(true);[span_168](start_span)[span_168](end_span)
}

function formatStoreAmount(usdAmount) {
  const val = Number(usdAmount || 0);[span_169](start_span)[span_169](end_span)
  const activeRate = getActiveExchangeRate();[span_170](start_span)[span_170](end_span)
  return displayCurrency === "SYP" ? `${(val * activeRate).toFixed(2)} ل.س` : `${val.toFixed(3)} $`;[span_171](start_span)[span_171](end_span)
}

function initSavedTheme() {
  const savedTheme = safeGetDB("site_theme", "dark");[span_172](start_span)[span_172](end_span)
  const icon = document.getElementById("theme-icon");[span_173](start_span)[span_173](end_span)
  const label = document.getElementById("theme-status-label");[span_174](start_span)[span_174](end_span)
  const isLight = savedTheme === "light";[span_175](start_span)[span_175](end_span)
  document.body.classList.toggle("dark-drawer", !isLight);[span_176](start_span)[span_176](end_span)
  document.body.classList.toggle("light-mode", isLight);[span_177](start_span)[span_177](end_span)
  if (icon) { icon.className = isLight ? "fa-solid fa-sun" : "fa-solid fa-moon"; icon.style.color = isLight ? "#f59e0b" : "#38bdf8"; }[span_178](start_span)[span_178](end_span)
  if (label) label.innerText = isLight ? "الوضع المظلم: معطل (نهاري)" : "الوضع المظلم: مفعل";[span_179](start_span)[span_179](end_span)
}

function toggleTheme() {
  safeSetDB("site_theme", document.body.classList.contains("dark-drawer") ? "light" : "dark");[span_180](start_span)[span_180](end_span)
  initSavedTheme();[span_181](start_span)[span_181](end_span)
}

function showOrderDetailsModal(orderId) {
  const order = cleanupExpiredOrders24h().find(o => String(o.id) === String(orderId));[span_182](start_span)[span_182](end_span)
  if (!order) return;[span_183](start_span)[span_183](end_span)
  const modal = document.getElementById("feature-modal"), titleEl = document.getElementById("feature-modal-title"), bodyEl = document.getElementById("feature-modal-body");[span_184](start_span)[span_184](end_span)
  if (!modal || !titleEl || !bodyEl) return;[span_185](start_span)[span_185](end_span)
  const createdMs = Number(order.timestamp || Date.now());[span_186](start_span)[span_186](end_span)
  const remainingHrs = Math.max(0, Math.ceil((TWENTY_FOUR_HOURS_MS - (Date.now() - createdMs)) / (1000 * 60 * 60)));[span_187](start_span)[span_187](end_span)

  titleEl.innerText = "تفاصيل الطلب";[span_188](start_span)[span_188](end_span)
  bodyEl.innerHTML = `<div style="background:#050b18;padding:14px;border-radius:14px;margin-bottom:12px;">
    <p><strong>المنتج:</strong> ${order.packageName}</p>
    ${order.tier ? `<p><strong>الفئة / الباقة:</strong> ${order.tier}</p>` : ""}
    <p><strong>الكمية:</strong> ${order.qty || 1}</p>
    ${order.target ? `<p><strong>المستلم:</strong> ${order.target}</p>` : ""}
    <p><strong>المبلغ:</strong> ${formatStoreAmount(order.price)}</p>
    <p><strong>الحالة:</strong> ${order.status}</p>
    <p><strong>رقم المورد:</strong> ${order.supplierOrderId || order.id}</p>
    <p style="font-size:0.78rem;color:#f59e0b;margin-top:10px;">⏳ يُحذف تلقائياً من السجل بعد: ${remainingHrs} ساعة</p>
  </div><button onclick="openFeatureModal('orders')" class="btn-send-deposit">رجوع</button>`;[span_189](start_span)[span_189](end_span)
  modal.classList.remove("hidden");[span_190](start_span)[span_190](end_span)
  modal.style.setProperty("display", "flex", "important");[span_191](start_span)[span_191](end_span)
  modal.style.setProperty("visibility", "visible", "important");[span_192](start_span)[span_192](end_span)
  modal.style.setProperty("opacity", "1", "important");[span_193](start_span)[span_193](end_span)
  modal.style.setProperty("pointer-events", "auto", "important");[span_194](start_span)[span_194](end_span)
  modal.style.setProperty("z-index", "999999", "important");[span_195](start_span)[span_195](end_span)
}

function openFeatureModal(type) {
  toggleSidebar(false);[span_196](start_span)[span_196](end_span)
  const users = safeGetDB("users", []);[span_197](start_span)[span_197](end_span)
  const currentUser = (Array.isArray(users) && users.length > 0 && users[0].name !== "زائر") ? users[0] : null;[span_198](start_span)[span_198](end_span)
  if (currentUser && isSessionUserBanned(currentUser)) {
    alert(STORE_BAN_MESSAGE);[span_199](start_span)[span_199](end_span)
    return;[span_200](start_span)[span_200](end_span)
  }

  const modal = document.getElementById("feature-modal"), titleEl = document.getElementById("feature-modal-title"), bodyEl = document.getElementById("feature-modal-body");[span_201](start_span)[span_201](end_span)
  if (!modal || !titleEl || !bodyEl) return;[span_202](start_span)[span_202](end_span)

  if (type === "orders") {
    titleEl.innerText = "سجل الطلبات اليومية (24 ساعة)";[span_203](start_span)[span_203](end_span)
    const stats = getUserDailyOrdersStats(currentUser);[span_204](start_span)[span_204](end_span)
    const orders = stats.userOrders;[span_205](start_span)[span_205](end_span)
    bodyEl.innerHTML = `
      <div style="background:#0c1527;border:1px solid rgba(56,189,248,0.3);padding:12px;border-radius:14px;margin-bottom:12px;display:flex;justify-content:space-around;text-align:center;">
        <div><div style="font-size:0.75rem;color:#94a3b8;">طلباتك اليوم</div><strong style="font-size:1.15rem;color:#38bdf8;">${stats.count} طلب</strong></div>
        <div><div style="font-size:0.75rem;color:#94a3b8;">إجمالي اليوم</div><strong style="font-size:1.05rem;color:#10b981;">${formatStoreAmount(stats.totalUSD)}</strong></div>
      </div>
    ` + (orders.length ? orders.map(o => `
      <div style="background:#0f172a;padding:12px;border-radius:12px;margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;"><strong>${o.packageName} (×${o.qty || 1})</strong><span style="color:#38bdf8;">${formatStoreAmount(o.price)}</span></div>
        <div style="font-size:0.78rem;color:#94a3b8;margin-top:4px;">${o.target ? `المستلم: ${o.target} | ` : ""}${o.status}</div>
        <button onclick="showOrderDetailsModal('${o.id}')" style="margin-top:6px;background:#0284c7;border:none;color:#fff;padding:4px 10px;border-radius:6px;font-size:0.76rem;cursor:pointer;">التفاصيل</button>
      </div>
    `).join("") : `<p style="text-align:center;color:#94a3b8;padding:16px;">لا توجد طلبات حالياً.</p>`);[span_206](start_span)[span_206](end_span)
  } else if (type === "notifications") {
    titleEl.innerText = "الإشعارات";[span_207](start_span)[span_207](end_span)
    const allNotifs = safeGetDB("user_notifications", []);[span_208](start_span)[span_208](end_span)
    const myNotifs = currentUser ? allNotifs.filter(n => isNotificationForUser(n, currentUser)) : [];[span_209](start_span)[span_209](end_span)
    bodyEl.innerHTML = myNotifs.length
      ? myNotifs.map(n => `<div style="background:#0f172a;padding:12px;border-radius:12px;margin-bottom:8px;"><strong style="color:#38bdf8;">${n.title}</strong><p style="font-size:0.82rem;margin-top:4px;">${n.message}</p></div>`).join("")
      : `<div style="background:#0f172a;padding:12px;border-radius:12px;font-size:0.84rem;color:#94a3b8;text-align:center;">أهلاً بك في Mohannad kard</div>`;[span_210](start_span)[span_210](end_span)
  } else {
    titleEl.innerText = "معلومات الحساب";[span_211](start_span)[span_211](end_span)
    bodyEl.innerHTML = `<div style="background:#0f172a;padding:14px;border-radius:12px;text-align:center;">
      <p style="margin-bottom:8px;">الاسم: <strong style="color:#fff;">${currentUser ? (currentUser.fullname || currentUser.name) : "زائر"}</strong></p>
      <p style="margin-bottom:8px;">البريد الإلكتروني: <strong style="color:#38bdf8;" dir="ltr">${currentUser?.email || "غير مسجل"}</strong></p>
      <p style="margin-bottom:8px;">المستوى: <strong style="color:#fbbf24;">${currentUser ? (currentUser.role || "عضو") : "زائر"}</strong></p>
      <p style="margin:0;">واتساب: <strong style="color:#10b981;" dir="ltr">${currentUser?.phone || "غير مسجل"}</strong></p>
    </div>`;[span_212](start_span)[span_212](end_span)
  }
  modal.classList.remove("hidden");[span_213](start_span)[span_213](end_span)
  modal.style.setProperty("display", "flex", "important");[span_214](start_span)[span_214](end_span)
  modal.style.setProperty("visibility", "visible", "important");[span_215](start_span)[span_215](end_span)
  modal.style.setProperty("opacity", "1", "important");[span_216](start_span)[span_216](end_span)
  modal.style.setProperty("pointer-events", "auto", "important");[span_217](start_span)[span_217](end_span)
  modal.style.setProperty("z-index", "999999", "important");[span_218](start_span)[span_218](end_span)
}

function closeFeatureModal() {
  const modal = document.getElementById("feature-modal");[span_219](start_span)[span_219](end_span)
  if (!modal) return;[span_220](start_span)[span_220](end_span)
  modal.classList.add("hidden");[span_221](start_span)[span_221](end_span)
  modal.style.setProperty("display", "none", "important");[span_222](start_span)[span_222](end_span)
}

function checkMaintenanceGate() {
  const modal = document.getElementById("maintenance-modal");[span_223](start_span)[span_223](end_span)
  const users = safeGetDB("users", []);[span_224](start_span)[span_224](end_span)
  if (modal) modal.classList.toggle("hidden", !(safeGetDB("maintenance_mode", false) && !isCurrentUserAdmin(users[0])));[span_225](start_span)[span_225](end_span)
}

function loadSiteSettings() {
  const def = ["https://images.unsplash.com/photo-1614680376593-902f749f7ffc?auto=format&fit=crop&w=600&q=80"];[span_226](start_span)[span_226](end_span)
  const s = safeGetDB("site_settings", { name: "Mohannad kard", logo: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=100&q=80", banners: def, whatsapp: "0957455972" }) || {};[span_227](start_span)[span_227](end_span)
  if (document.getElementById("site-logo") && s.logo) document.getElementById("site-logo").src = s.logo;[span_228](start_span)[span_228](end_span)
  if (document.getElementById("site-title")) document.getElementById("site-title").innerText = s.name || s.siteName || "Mohannad kard";[span_229](start_span)[span_229](end_span)
  const banners = (Array.isArray(s.banners) && s.banners.filter(Boolean).length) ? s.banners.filter(Boolean) : def;[span_230](start_span)[span_230](end_span)
  const imgEl = document.getElementById("main-banner-img");[span_231](start_span)[span_231](end_span)
  if (imgEl) imgEl.src = banners[0];[span_232](start_span)[span_232](end_span)

  const waNum = getAdminWhatsAppNumber();[span_233](start_span)[span_233](end_span)
  const drawerWa = document.getElementById("drawer-whatsapp-link");[span_234](start_span)[span_234](end_span)
  if (drawerWa) drawerWa.href = `https://wa.me/${waNum}`;[span_235](start_span)[span_235](end_span)
  const maintWa = document.getElementById("maintenance-whatsapp-link");[span_236](start_span)[span_236](end_span)
  if (maintWa) maintWa.href = `https://wa.me/${waNum}?text=${encodeURIComponent("مرحباً، أستفسر عن موعد انتهاء صيانة المتجر")}`;[span_237](start_span)[span_237](end_span)
}

function handleBannerClick() {
  const channelUrl = safeGetDB("whatsapp_channel_link", "") || (safeGetDB("site_settings", {})?.whatsappChannel || "");[span_238](start_span)[span_238](end_span)
  if (channelUrl && channelUrl.startsWith("http")) window.open(channelUrl, "_blank");[span_239](start_span)[span_239](end_span)
}

function promptChangeUserAvatar() {
  const users = safeGetDB("users", []);[span_240](start_span)[span_240](end_span)
  const url = prompt("ضع رابط صورتك الشخصية:");[span_241](start_span)[span_241](end_span)
  if (url && users[0]) { users[0].avatar = url.trim(); safeSetDB("users", users); updateUserUI(); }[span_242](start_span)[span_242](end_span)
}
// --- store.js (الجزء 2/2: الإيداع، الأقسام، الطلبات، المزامنة، والبانر المتحرك) ---[span_243](start_span)[span_243](end_span)

function openDepositModal() {
  toggleSidebar(false);[span_244](start_span)[span_244](end_span)
  const users = safeGetDB("users", []);[span_245](start_span)[span_245](end_span)
  if (!users[0] || !users[0].name || users[0].name === "زائر") { if (typeof openAuthModal === "function") openAuthModal(); return; }[span_246](start_span)[span_246](end_span)
  if (isSessionUserBanned(users[0])) { alert(STORE_BAN_MESSAGE); return; }[span_247](start_span)[span_247](end_span)

  const fallback = typeof initialDepositMethods !== "undefined" ? initialDepositMethods : [];[span_248](start_span)[span_248](end_span)
  let methods = safeGetDB("depositMethods", fallback);[span_249](start_span)[span_249](end_span)
  if (!Array.isArray(methods) || !methods.length) methods = fallback;[span_250](start_span)[span_250](end_span)
  if (methods.length) {
    if (!activeDepositMethod) activeDepositMethod = methods[0];[span_251](start_span)[span_251](end_span)
    const sel = document.getElementById("deposit-methods-selector");[span_252](start_span)[span_252](end_span)
    if (sel) sel.innerHTML = methods.map(m => `<button type="button" class="method-pill-btn ${activeDepositMethod.id === m.id ? 'active' : ''}" onclick="selectDepositMethod('${m.id}')"><span>${m.name}</span></button>`).join("");[span_253](start_span)[span_253](end_span)
    if (document.getElementById("deposit-active-name")) document.getElementById("deposit-active-name").innerText = activeDepositMethod.name;[span_254](start_span)[span_254](end_span)
    if (document.getElementById("deposit-display-account")) document.getElementById("deposit-display-account").innerText = activeDepositMethod.account;[span_255](start_span)[span_255](end_span)
    if (document.getElementById("deposit-active-qr")) document.getElementById("deposit-active-qr").src = activeDepositMethod.qrImage || `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(activeDepositMethod.account)}`;[span_256](start_span)[span_256](end_span)
  }
  document.getElementById("deposit-modal")?.classList.remove("hidden");[span_257](start_span)[span_257](end_span)
}

function selectDepositMethod(id) {
  const fallback = typeof initialDepositMethods !== "undefined" ? initialDepositMethods : [];[span_258](start_span)[span_258](end_span)
  const found = safeGetDB("depositMethods", fallback).find(m => m.id === id);[span_259](start_span)[span_259](end_span)
  if (found) { activeDepositMethod = found; openDepositModal(); }[span_260](start_span)[span_260](end_span)
}

function closeDepositModal() { document.getElementById("deposit-modal")?.classList.add("hidden"); }[span_261](start_span)[span_261](end_span)
function copyDepositNumber() { if (activeDepositMethod) navigator.clipboard.writeText(activeDepositMethod.account).then(() => alert("تم النسخ")); }[span_262](start_span)[span_262](end_span)
function setDepositCurrency(c) { currentDepositCurrency = c; document.getElementById("tab-curr-usd")?.classList.toggle("active", c === "USD"); document.getElementById("tab-curr-syp")?.classList.toggle("active", c === "SYP"); calculateDepositConversion(); }[span_263](start_span)[span_263](end_span)
function calculateDepositConversion() {
  const v = parseFloat(document.getElementById("deposit-input-val")?.value) || 0;[span_264](start_span)[span_264](end_span)
  const rate = (activeDepositMethod && Number(activeDepositMethod.rate) > 1) ? Number(activeDepositMethod.rate) : getActiveExchangeRate();[span_265](start_span)[span_265](end_span)
  const el = document.getElementById("deposit-converted-val");[span_266](start_span)[span_266](end_span)
  if (el) el.innerText = currentDepositCurrency === "USD" ? `${v.toFixed(2)} $` : `${(v / rate).toFixed(3)} $`;[span_267](start_span)[span_267](end_span)
}
function onDepositFileChosen(e) {
  const f = e.target.files[0]; if (!f) return;[span_268](start_span)[span_268](end_span)
  const r = new FileReader(); r.onload = ev => { depositReceiptBase64 = ev.target.result; }; r.readAsDataURL(f);[span_269](start_span)[span_269](end_span)
}

async function handleDepositSubmit(e) {
  e.preventDefault();[span_270](start_span)[span_270](end_span)
  const users = safeGetDB("users", []);[span_271](start_span)[span_271](end_span)
  const currentUser = users[0] || {};[span_272](start_span)[span_272](end_span)
  if (!currentUser.name || currentUser.name === "زائر") { if (typeof openAuthModal === "function") openAuthModal(); return; }[span_273](start_span)[span_273](end_span)
  if (isSessionUserBanned(currentUser)) { alert(STORE_BAN_MESSAGE); return; }[span_274](start_span)[span_274](end_span)

  const v = parseFloat(document.getElementById("deposit-input-val").value) || 0;[span_275](start_span)[span_275](end_span)
  const sender = document.getElementById("deposit-sender-info").value.trim();[span_276](start_span)[span_276](end_span)
  const note = (document.getElementById("deposit-note")?.value || "").trim();[span_277](start_span)[span_277](end_span)
  const rate = (activeDepositMethod && Number(activeDepositMethod.rate) > 1) ? Number(activeDepositMethod.rate) : getActiveExchangeRate();[span_278](start_span)[span_278](end_span)
  const amountUSD = currentDepositCurrency === "USD" ? v : Number((v / rate).toFixed(3));[span_279](start_span)[span_279](end_span)
  const methodName = activeDepositMethod?.name || "شام كاش";[span_280](start_span)[span_280](end_span)

  const newDepositItem = {
    id: "dep_" + Date.now(),
    userName: currentUser.name || "زائر",
    userEmail: currentUser.email || "",
    methodName,
    amountUSD,
    amount: amountUSD,
    sender,
    note,
    receipt: depositReceiptBase64,
    date: new Date().toLocaleString("ar-SY"),
    status: "معلق"
  };[span_281](start_span)[span_281](end_span)

  const reqs = safeGetDB("deposit_requests", []);[span_282](start_span)[span_282](end_span)
  reqs.unshift(newDepositItem);[span_283](start_span)[span_283](end_span)
  safeSetDB("deposit_requests", reqs);[span_284](start_span)[span_284](end_span)

  try {
    await fetch(SUPPLIER_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "deposit_request",
        request: newDepositItem
      })
    });[span_285](start_span)[span_285](end_span)
  } catch (err) {}

  if (typeof renderDepositRequests === "function") {
    renderDepositRequests();[span_286](start_span)[span_286](end_span)
  }

  closeDepositModal();[span_287](start_span)[span_287](end_span)
  const adminWa = getAdminWhatsAppNumber();[span_288](start_span)[span_288](end_span)
  const adminMsg = encodeURIComponent(`🔔 طلب إيداع جديد\nالمستخدم: ${currentUser.name || "زائر"}\nالوسيلة: ${methodName}\nالمبلغ: $${amountUSD.toFixed(2)}\nالمرسل: ${sender}`);[span_289](start_span)[span_289](end_span)
  if (confirm("✅ تم تسجيل طلب الشحن بنجاح!\nاضغط موافق لإرسال إشعار للإدارة عبر واتساب:")) {
    window.open(`https://wa.me/${adminWa}?text=${adminMsg}`, "_blank");[span_290](start_span)[span_290](end_span)
  }
}

function renderCategories(filterText = "") {
  const container = document.getElementById("categories-container");[span_291](start_span)[span_291](end_span)
  if (!container) return;[span_292](start_span)[span_292](end_span)
  const cats = safeGetDB("categories", []);[span_293](start_span)[span_293](end_span)
  const q = (filterText || "").trim().toLowerCase();[span_294](start_span)[span_294](end_span)
  const mainCats = (Array.isArray(cats) ? cats : []).filter(c => c && !c.parentId && c.name && c.name.toLowerCase().includes(q));[span_295](start_span)[span_295](end_span)
  container.innerHTML = "";[span_296](start_span)[span_296](end_span)
  const defImg = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=300&q=80";[span_297](start_span)[span_297](end_span)
  mainCats.forEach(cat => {
    const item = document.createElement("div");[span_298](start_span)[span_298](end_span)
    item.className = "cat-app-item";[span_299](start_span)[span_299](end_span)
    item.onclick = () => openCategory(cat.id, cat.name, cat.image, null);[span_300](start_span)[span_300](end_span)
    const imgSrc = (cat.image && cat.image.trim().length > 10) ? cat.image : defImg;[span_301](start_span)[span_301](end_span)
    item.innerHTML = `<div class="cat-app-avatar"><img src="${imgSrc}" alt="${cat.name}" onerror="this.src='${defImg}'"></div><span class="cat-app-label">${cat.name}</span>`;[span_302](start_span)[span_302](end_span)
    container.appendChild(item);[span_303](start_span)[span_303](end_span)
  });[span_304](start_span)[span_304](end_span)
}

function filterCategories() { renderCategories(document.getElementById("category-search")?.value.trim() || ""); }[span_305](start_span)[span_305](end_span)

function openCategory(catId, catName, catImage, parentInfo = null) {
  const users = safeGetDB("users", []);[span_306](start_span)[span_306](end_span)
  if (!users[0] || !users[0].name || users[0].name === "زائر") { if (typeof openAuthModal === "function") openAuthModal(); return; }[span_307](start_span)[span_307](end_span)
  if (isSessionUserBanned(users[0])) { alert(STORE_BAN_MESSAGE); return; }[span_308](start_span)[span_308](end_span)

  currentParentCategory = parentInfo;[span_309](start_span)[span_309](end_span)
  document.getElementById("categories-container")?.classList.add("hidden");[span_310](start_span)[span_310](end_span)
  document.querySelector(".search-pill-box")?.classList.add("hidden");[span_311](start_span)[span_311](end_span)
  document.getElementById("products-view")?.classList.remove("hidden");[span_312](start_span)[span_312](end_span)
  document.getElementById("current-category-title").innerText = catName;[span_313](start_span)[span_313](end_span)
  const container = document.getElementById("products-container");[span_314](start_span)[span_314](end_span)
  const defImg = (catImage && catImage.trim().length > 10) ? catImage : "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=300&q=80";[span_315](start_span)[span_315](end_span)

  const allCats = safeGetDB("categories", []);[span_316](start_span)[span_316](end_span)
  const subs = (Array.isArray(allCats) ? allCats : []).filter(c => c.parentId === catId);[span_317](start_span)[span_317](end_span)
  if (subs.length > 0) {
    container.className = "categories-app-grid";[span_318](start_span)[span_318](end_span)
    container.innerHTML = subs.map(s => `<div class="cat-app-item" onclick="openCategory('${s.id}','${s.name.replace(/'/g, "\\'")}','${s.image || defImg}',{id:'${catId}',name:'${catName.replace(/'/g, "\\'")}',image:'${defImg}'})"><div class="cat-app-avatar"><img src="${s.image || defImg}"></div><span class="cat-app-label">${s.name}</span></div>`).join("");[span_319](start_span)[span_319](end_span)
    return;[span_320](start_span)[span_320](end_span)
  }

  const catProducts = (safeGetDB("products", []) || []).filter(p => p.categoryId === catId);[span_321](start_span)[span_321](end_span)
  if (!catProducts.length) {
    container.className = "service-order-wrapper";[span_322](start_span)[span_322](end_span)
    container.innerHTML = `<div style="text-align:center;padding:24px;"><p style="color:#94a3b8;margin-bottom:12px;">لا توجد خدمات أو باقات في هذا القسم حالياً.</p><button class="btn-back-pill" onclick="backToCategories()">رجوع</button></div>`;[span_323](start_span)[span_323](end_span)
    return;[span_324](start_span)[span_324](end_span)
  }

  const isBal = isBalanceSection(catName);[span_325](start_span)[span_325](end_span)
  const tiers = getBalanceTiersForCategory(catName);[span_326](start_span)[span_326](end_span)
  const hasTiers = tiers.length > 0;[span_327](start_span)[span_327](end_span)

  let opts = `<option value="" disabled selected>اختر الباقة أو الخدمة</option>`;[span_328](start_span)[span_328](end_span)
  catProducts.forEach((p, idx) => {
    const unitUSD = calculateProductFinalPrice(p);[span_329](start_span)[span_329](end_span)
    const selectedAttr = (isBal && idx === 0) ? "selected" : "";[span_330](start_span)[span_330](end_span)
    opts += `<option value="${p.id}" data-price="${unitUSD}" ${selectedAttr}>${p.name} (${formatStoreAmount(unitUSD)})</option>`;[span_331](start_span)[span_331](end_span)
  });[span_332](start_span)[span_332](end_span)

  if (!isBal) {
    container.className = "service-order-wrapper";[span_333](start_span)[span_333](end_span)
    container.innerHTML = `<div class="service-top-card"><div class="service-logo-box"><img src="${defImg}"></div><h2 class="service-title-text">${catName}</h2></div>
      <form class="service-order-form" onsubmit="handleServiceOrder(event,'${catId}','${catName.replace(/'/g, "\\'")}')">
        <div class="field-block"><label class="field-label">المعرف (ID) أو الرابط أو الحساب</label><input type="text" id="srv-target-input" class="field-input" placeholder="أدخل المعرف أو الرابط المطلوب" required dir="ltr"></div>
        <div class="field-block"><label class="field-label">اختر الباقة / الخدمة</label><select id="srv-package-select" class="field-select" required onchange="onPackageSelectChange()">${opts}</select></div>
        <div class="field-block"><label class="field-label">الكمية</label><input type="number" id="srv-qty-input" class="field-input" min="1" step="1" value="1" oninput="onPackageSelectChange()" dir="ltr"></div>
        <div class="order-summary-bar"><span>السعر المطلوب:</span><strong id="srv-price-display" style="color:var(--accent-cyan);font-size:1.1rem;">${formatStoreAmount(0)}</strong></div>
        <button type="submit" id="btn-submit-service-order" class="btn-confirm-order"><i class="fa-solid fa-paper-plane"></i> تأكيد الطلب والشحن الفوري</button>
      </form>`;[span_334](start_span)[span_334](end_span)
    onPackageSelectChange();[span_335](start_span)[span_335](end_span)
    return;[span_336](start_span)[span_336](end_span)
  }

  const tierSelectHTML = hasTiers ? `
    <div class="field-block">
      <label class="field-label">اختر باقة الرصيد</label>
      <select id="srv-balance-tier-select" class="field-select" onchange="onPackageSelectChange()">
        ${tiers.map((t, idx) => `<option value="${t}" ${idx === 0 ? "selected" : ""}>${t}</option>`).join("")}
      </select>
    </div>
  ` : "";[span_337](start_span)[span_337](end_span)

  container.className = "service-order-wrapper";[span_338](start_span)[span_338](end_span)
  container.innerHTML = `<div class="service-top-card"><div class="service-logo-box"><img src="${defImg}"></div><h2 class="service-title-text">${catName}</h2></div>
    <form class="service-order-form" onsubmit="handleServiceOrder(event,'${catId}','${catName.replace(/'/g, "\\'")}')">
      <div style="display:flex;justify-content:center;gap:12px;align-items:center;margin-bottom:14px;background:#0c1527;padding:10px;border-radius:14px;border:1px solid rgba(56,189,248,0.28);">
        <span id="srv-price-usd-pill" style="background:#0284c7;color:#fff;font-weight:800;padding:4px 12px;border-radius:999px;font-size:0.9rem;" dir="ltr">$ 0.000</span>
        <span id="srv-price-syp-pill" style="color:#38bdf8;font-weight:700;font-size:0.95rem;" dir="ltr">0.00 SYP</span>
      </div>
      <div class="field-block"><label class="field-label">ادخل رقم هاتفك</label><input type="tel" inputmode="numeric" id="srv-target-input" class="field-input" placeholder="09xxxxxxxx" required dir="ltr"></div>
      <select id="srv-package-select" style="display:none;" onchange="onPackageSelectChange()">${opts}</select>
      ${tierSelectHTML}
      <input type="hidden" id="srv-qty-input" value="1">
      <div class="order-summary-bar"><span>السعر المطلوب:</span><strong id="srv-price-display" style="color:var(--accent-cyan);font-size:1.1rem;">${formatStoreAmount(0)}</strong></div>
      <div style="display:flex;gap:10px;margin-top:8px;">
        <button type="submit" id="btn-submit-service-order" class="btn-confirm-order" style="flex:1;margin:0;"><i class="fa-solid fa-paper-plane"></i> شراء</button>
        <button type="button" onclick="backToCategories()" style="background:transparent;border:1px solid #38bdf8;color:#38bdf8;padding:12px 20px;border-radius:14px;font-weight:700;cursor:pointer;">إلغاء</button>
      </div>
      <div style="margin-top:14px;background:#0c1527;border:1px solid rgba(56,189,248,0.22);border-radius:12px;padding:12px;font-size:0.82rem;line-height:1.8;color:#cbd5e1;">
        <div style="color:#38bdf8;font-weight:700;margin-bottom:4px;">الخدمة: ${catName}</div>
        <div>التحويل يعمل تلقائياً وبسرعة.</div>
        <div style="color:#ef4444;margin-top:4px;"><strong>ملاحظة:</strong> عدم وضع رمز النداء +963</div>
        <div style="color:#94a3b8;">أرقام MTN تبدأ بـ 094، 095، 096 | سيرياتيل تبدأ بـ 093، 098، 099.</div>
      </div>
    </form>`;[span_339](start_span)[span_339](end_span)

  onPackageSelectChange();[span_340](start_span)[span_340](end_span)
}

function onPackageSelectChange() {
  const select = document.getElementById("srv-package-select");[span_341](start_span)[span_341](end_span)
  const display = document.getElementById("srv-price-display");[span_342](start_span)[span_342](end_span)
  const usdPill = document.getElementById("srv-price-usd-pill");[span_343](start_span)[span_343](end_span)
  const sypPill = document.getElementById("srv-price-syp-pill");[span_344](start_span)[span_344](end_span)
  const qtyInput = document.getElementById("srv-qty-input");[span_345](start_span)[span_345](end_span)
  const qty = qtyInput ? Math.max(1, parseFloat(qtyInput.value || "1") || 1) : 1;[span_346](start_span)[span_346](end_span)
  const tierEl = document.getElementById("srv-balance-tier-select");[span_347](start_span)[span_347](end_span)
  const tierVal = tierEl ? Math.max(0.01, parseFloat(tierEl.value || "1") || 1) : 1;[span_348](start_span)[span_348](end_span)

  if (!select) return;[span_349](start_span)[span_349](end_span)
  const opt = select.options[select.selectedIndex];[span_350](start_span)[span_350](end_span)
  const allProducts = safeGetDB("products", []) || [];[span_351](start_span)[span_351](end_span)
  const matchedProduct = opt && opt.value ? allProducts.find(p => String(p.id) === String(opt.value)) : null;[span_352](start_span)[span_352](end_span)
  const baseUnitUSD = matchedProduct
    ? calculateProductFinalPrice(matchedProduct)
    : (opt && opt.dataset.price ? parseFloat(opt.dataset.price) : 0);[span_353](start_span)[span_353](end_span)

  const totalUSD = tierEl ? (baseUnitUSD * tierVal * qty) : (baseUnitUSD * qty);[span_354](start_span)[span_354](end_span)
  const activeRate = getActiveExchangeRate();[span_355](start_span)[span_355](end_span)

  if (display) display.innerText = formatStoreAmount(totalUSD);[span_356](start_span)[span_356](end_span)
  if (usdPill) usdPill.innerText = `$ ${totalUSD.toFixed(3)}`;[span_357](start_span)[span_357](end_span)
  if (sypPill) sypPill.innerText = `${(totalUSD * activeRate).toFixed(2)} SYP`;[span_358](start_span)[span_358](end_span)
}

async function handleServiceOrder(e, catId, catName) {
  e.preventDefault();[span_359](start_span)[span_359](end_span)
  const users = safeGetDB("users", []);[span_360](start_span)[span_360](end_span)
  if (!users[0] || !users[0].name || users[0].name === "زائر") { if (typeof openAuthModal === "function") openAuthModal(); return; }[span_361](start_span)[span_361](end_span)

  let bannedNow = isSessionUserBanned(users[0]);[span_362](start_span)[span_362](end_span)
  if (!bannedNow && typeof window.checkRemoteBanStatus === "function") {
    bannedNow = await window.checkRemoteBanStatus(users[0]);[span_363](start_span)[span_363](end_span)
  }
  if (bannedNow) {
    alert(STORE_BAN_MESSAGE);[span_364](start_span)[span_364](end_span)
    return;[span_365](start_span)[span_365](end_span)
  }

  const isBal = isBalanceSection(catName);[span_366](start_span)[span_366](end_span)
  const prodId = document.getElementById("srv-package-select")?.value;[span_367](start_span)[span_367](end_span)
  const allProducts = safeGetDB("products", []) || [];[span_368](start_span)[span_368](end_span)
  const product = allProducts.find(p => p.id === prodId) || (isBal ? allProducts.find(p => p.categoryId === catId) : null);[span_369](start_span)[span_369](end_span)
  if (!product) return;[span_370](start_span)[span_370](end_span)

  const rawTarget = (document.getElementById("srv-target-input")?.value || "").trim();[span_371](start_span)[span_371](end_span)
  const qtyInput = document.getElementById("srv-qty-input");[span_372](start_span)[span_372](end_span)
  const orderQty = isBal ? 1 : Math.max(1, parseFloat(qtyInput?.value || "1") || 1);[span_373](start_span)[span_373](end_span)
  const tierEl = document.getElementById("srv-balance-tier-select");[span_374](start_span)[span_374](end_span)
  const tierVal = tierEl ? Math.max(0.01, parseFloat(tierEl.value || "1") || 1) : 1;[span_375](start_span)[span_375](end_span)
  const totalPrice = Number((calculateProductFinalPrice(product) * (tierEl ? tierVal : 1) * orderQty).toFixed(3));[span_376](start_span)[span_376](end_span)

  if ((users[0].balanceUSD || 0) < totalPrice) {
    alert("⚠️ رصيدك لا يكفي لإتمام الطلب.");[span_377](start_span)[span_377](end_span)
    return;[span_378](start_span)[span_378](end_span)
  }

  const btn = document.getElementById("btn-submit-service-order");[span_379](start_span)[span_379](end_span)
  if (btn) { btn.disabled = true; btn.innerText = "جاري الإرسال..."; }[span_380](start_span)[span_380](end_span)

  const supCfg = getActiveSupplierConfig(product);[span_381](start_span)[span_381](end_span)
  const supId = (product.supplierId || "").trim();[span_382](start_span)[span_382](end_span)
  const uuid = generateUUIDv4();[span_383](start_span)[span_383](end_span)
  let supOrderId = uuid;[span_384](start_span)[span_384](end_span)
  let orderStatus = "تم الإرسال ✓";[span_385](start_span)[span_385](end_span)
  const apiQty = tierEl ? Number((tierVal * orderQty).toFixed(2)) : orderQty;[span_386](start_span)[span_386](end_span)

  if (supId && supCfg.token) {
    try {
      let res;[span_387](start_span)[span_387](end_span)
      if (supCfg.type === "smm_panel") {
        const u = `${supCfg.orderUrl}?key=${encodeURIComponent(supCfg.token)}&action=add&service=${encodeURIComponent(supId)}&quantity=${encodeURIComponent(apiQty)}&link=${encodeURIComponent(rawTarget)}`;[span_388](start_span)[span_388](end_span)
        res = await fetch(`${SUPPLIER_WORKER_URL}?url=${encodeURIComponent(u)}&token=${encodeURIComponent(supCfg.token)}`);[span_389](start_span)[span_389](end_span)
      } else {
        const u = `${supCfg.orderUrl}/${encodeURIComponent(supId)}/params?qty=${encodeURIComponent(apiQty)}&playerId=${encodeURIComponent(rawTarget)}&order_uuid=${encodeURIComponent(uuid)}`;[span_390](start_span)[span_390](end_span)
        res = await fetch(`${SUPPLIER_WORKER_URL}?url=${encodeURIComponent(u)}&token=${encodeURIComponent(supCfg.token)}`);[span_391](start_span)[span_391](end_span)
      }
      const raw = await res.text();[span_392](start_span)[span_392](end_span)
      let result = {};[span_393](start_span)[span_393](end_span)
      try { result = JSON.parse(raw); } catch (err) {}
      if (result.order_id || result.id || result.order || result.data?.order_id) {
        supOrderId = result.data?.order_id || result.order_id || result.order || result.id || uuid;[span_394](start_span)[span_394](end_span)
        orderStatus = "تم الإرسال للمورد ✓";[span_395](start_span)[span_395](end_span)
      }
    } catch (err) {}
  }

  users[0].balanceUSD = Number(((users[0].balanceUSD || 0) - totalPrice).toFixed(3));[span_396](start_span)[span_396](end_span)
  users[0].balance = users[0].balanceUSD;[span_397](start_span)[span_397](end_span)
  safeSetDB("users", users);[span_398](start_span)[span_398](end_span)

  try {
    fetch(SUPPLIER_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "set_user_balance",
        identifier: users[0].email || users[0].name,
        balanceUSD: users[0].balanceUSD
      })
    }).catch(() => {});[span_399](start_span)[span_399](end_span)
  } catch (e) {}

  const nowTs = Date.now();[span_400](start_span)[span_400](end_span)
  const orders = cleanupExpiredOrders24h();[span_401](start_span)[span_401](end_span)
  orders.unshift({
    id: "ord_" + nowTs,
    timestamp: nowTs,
    userName: users[0].name,
    userEmail: users[0].email || "",
    supplierOrderId: supOrderId,
    categoryName: catName,
    packageName: product.name,
    tier: tierEl ? tierEl.value : "",
    qty: orderQty,
    target: rawTarget,
    price: totalPrice,
    date: new Date(nowTs).toLocaleString("ar-SY"),
    status: orderStatus
  });[span_402](start_span)[span_402](end_span)
  safeSetDB("orders", orders);[span_403](start_span)[span_403](end_span)

  if (btn) { btn.disabled = false; btn.innerText = isBal ? "شراء" : "تأكيد الطلب والشحن الفوري"; }[span_404](start_span)[span_404](end_span)
  updateUserUI();[span_405](start_span)[span_405](end_span)
  alert("✅ تم إرسال الطلب بنجاح!");[span_406](start_span)[span_406](end_span)
  backToCategories();[span_407](start_span)[span_407](end_span)
}

function backToCategories() {
  if (currentParentCategory) { const p = currentParentCategory; currentParentCategory = null; openCategory(p.id, p.name, p.image, null); return; }[span_408](start_span)[span_408](end_span)
  document.getElementById("products-view")?.classList.add("hidden");[span_409](start_span)[span_409](end_span)
  document.getElementById("categories-container")?.classList.remove("hidden");[span_410](start_span)[span_410](end_span)
  document.querySelector(".search-pill-box")?.classList.remove("hidden");[span_411](start_span)[span_411](end_span)
}

function updateUserUI() {
  const users = safeGetDB("users", []);[span_412](start_span)[span_412](end_span)
  const user = (Array.isArray(users) && users[0] && users[0].name !== "زائر")
    ? users[0]
    : { name: "زائر", email: "", balanceUSD: 0, role: "عضو", avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80" };[span_413](start_span)[span_413](end_span)
  const balUSD = Number(user.balanceUSD ?? user.balance ?? 0);[span_414](start_span)[span_414](end_span)
  const activeRate = getActiveExchangeRate();[span_415](start_span)[span_415](end_span)
  const balSYP = (balUSD * activeRate).toFixed(2);[span_416](start_span)[span_416](end_span)
  const hBal = document.getElementById("header-balance-usd");[span_417](start_span)[span_417](end_span)
  if (hBal) hBal.innerHTML = `${displayCurrency === "SYP" ? balSYP + " ل.س" : balUSD.toFixed(3) + " $"} <span onclick="toggleDisplayCurrency(event)" style="background:rgba(56,189,248,0.2);color:#38bdf8;padding:1px 6px;border-radius:8px;font-size:0.72rem;">⇄</span>`;[span_418](start_span)[span_418](end_span)
  const dBal = document.getElementById("drawer-balance-text");[span_419](start_span)[span_419](end_span)
  if (dBal) dBal.innerText = displayCurrency === "SYP" ? `${balSYP} ل.س` : `$ ${balUSD.toFixed(3)}`;[span_420](start_span)[span_420](end_span)
  if (document.getElementById("side-user-name")) document.getElementById("side-user-name").innerText = user.fullname || user.name || "زائر";[span_421](start_span)[span_421](end_span)
  if (document.getElementById("side-user-email")) document.getElementById("side-user-email").innerText = user.email || "";[span_422](start_span)[span_422](end_span)
  if (document.getElementById("side-user-rank")) document.getElementById("side-user-rank").innerText = user.role || "عضو";[span_423](start_span)[span_423](end_span)
  if (document.getElementById("header-user-rank")) document.getElementById("header-user-rank").innerText = user.role || "عضو";[span_424](start_span)[span_424](end_span)
  if (document.getElementById("drawer-avatar")) document.getElementById("drawer-avatar").src = user.avatar || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80";[span_425](start_span)[span_425](end_span)
  const waLabel = document.getElementById("user-whatsapp-label");[span_426](start_span)[span_426](end_span)
  if (waLabel) waLabel.innerText = user.phone ? `واتساب: ${user.phone}` : "إضافة / تغيير رقم واتساب";[span_427](start_span)[span_427](end_span)
  const adminLink = document.getElementById("admin-panel-link");[span_428](start_span)[span_428](end_span)
  if (adminLink) adminLink.style.display = isCurrentUserAdmin(user) ? "flex" : "none";[span_429](start_span)[span_429](end_span)
}

function showStore() { currentParentCategory = null; backToCategories(); toggleSidebar(false); }[span_430](start_span)[span_430](end_span)
function toggleSidebar(force) {
  const drawer = document.getElementById("sidebar-drawer"), backdrop = document.getElementById("drawer-backdrop");[span_431](start_span)[span_431](end_span)
  if (!drawer || !backdrop) return;[span_432](start_span)[span_432](end_span)
  const isOpen = (typeof force === "boolean") ? !force : drawer.classList.contains("open");[span_433](start_span)[span_433](end_span)
  drawer.classList.toggle("open", !isOpen);[span_434](start_span)[span_434](end_span)
  backdrop.classList.toggle("hidden", isOpen);[span_435](start_span)[span_435](end_span)
}

(function syncStoreCatalogWithPrefix() {
  const WORKER_URL = SUPPLIER_WORKER_URL;[span_436](start_span)[span_436](end_span)
  const PREFIX = STORE_DB_PREFIX;[span_437](start_span)[span_437](end_span)
  let lastCatalogPush = 0;[span_438](start_span)[span_438](end_span)

  function writePrefixed(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));[span_439](start_span)[span_439](end_span)
    } catch (e) {}
  }

  async function sendCatalogToWorker(categories, products) {
    try {
      lastCatalogPush = Date.now();[span_440](start_span)[span_440](end_span)
      await fetch(WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "sync_catalog",
          categories: Array.isArray(categories) ? categories : [],
          products: Array.isArray(products) ? products : []
        })
      });[span_441](start_span)[span_441](end_span)
    } catch (e) {}
  }

  async function sendSettingsToWorker(settingsObj) {
    if (!settingsObj || typeof settingsObj !== "object") return;[span_442](start_span)[span_442](end_span)
    try {
      await fetch(WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "sync_settings",
          settings: settingsObj
        })
      });[span_443](start_span)[span_443](end_span)
    } catch (e) {}
  }

  if (typeof window.setDB === "function" && !window.__mkCatalogSetDB) {
    const origSetDB = window.setDB;[span_444](start_span)[span_444](end_span)
    window.__mkCatalogSetDB = true;[span_445](start_span)[span_445](end_span)
    window.setDB = function (key, val) {
      origSetDB.apply(this, arguments);[span_446](start_span)[span_446](end_span)
      if (key === "categories") {
        const prods = safeGetDB("products", []);[span_447](start_span)[span_447](end_span)
        sendCatalogToWorker(Array.isArray(val) ? val : [], Array.isArray(prods) ? prods : []);[span_448](start_span)[span_448](end_span)
      } else if (key === "products") {
        const cats = safeGetDB("categories", []);[span_449](start_span)[span_449](end_span)
        sendCatalogToWorker(Array.isArray(cats) ? cats : [], Array.isArray(val) ? val : []);[span_450](start_span)[span_450](end_span)
      } else if (key === "site_settings" && val && typeof val === "object") {
        sendSettingsToWorker(val);[span_451](start_span)[span_451](end_span)
      }
    };[span_452](start_span)[span_452](end_span)
  }

  window.pullCatalogAndSettingsFromWorker = async function () {
    if (Date.now() - lastCatalogPush < 1500) return;[span_453](start_span)[span_453](end_span)
    try {
      const res = await fetch(`${WORKER_URL}/?action=catalog&_t=${Date.now()}`, {
        method: "GET",
        cache: "no-store"
      });[span_454](start_span)[span_454](end_span)
      if (!res.ok) return;[span_455](start_span)[span_455](end_span)
      const data = await res.json();[span_456](start_span)[span_456](end_span)

      if (Array.isArray(data?.categories)) {
        writePrefixed("categories", data.categories);[span_457](start_span)[span_457](end_span)
      }
      if (Array.isArray(data?.products)) {
        writePrefixed("products", data.products);[span_458](start_span)[span_458](end_span)
      }

      const srcSettings = (data?.settings && typeof data.settings === "object") ? data.settings : data;[span_459](start_span)[span_459](end_span)
      if (srcSettings && typeof srcSettings === "object") {
        const curSettings = safeGetDB("site_settings", {}) || {};[span_460](start_span)[span_460](end_span)
        const nextSettings = { ...curSettings, ...srcSettings };[span_461](start_span)[span_461](end_span)
        if (Array.isArray(srcSettings.banners) && srcSettings.banners.length > 0) {
          nextSettings.banners = srcSettings.banners;[span_462](start_span)[span_462](end_span)
        }
        writePrefixed("site_settings", nextSettings);[span_463](start_span)[span_463](end_span)

        if (srcSettings.global_profit_percent !== undefined) {
          writePrefixed("global_profit_percent", Number(srcSettings.global_profit_percent) || 0);[span_464](start_span)[span_464](end_span)
        }
        if (srcSettings.category_profit_percents && typeof srcSettings.category_profit_percents === "object") {
          writePrefixed("category_profit_percents", srcSettings.category_profit_percents);[span_465](start_span)[span_465](end_span)
        }
        if (srcSettings.global_wholesale_discount_percent !== undefined) {
          writePrefixed("global_wholesale_discount_percent", Number(srcSettings.global_wholesale_discount_percent) || 0);[span_466](start_span)[span_466](end_span)
        }
        if (srcSettings.global_deposit_rate !== undefined && Number(srcSettings.global_deposit_rate) > 0) {
          writePrefixed("global_deposit_rate", Number(srcSettings.global_deposit_rate));[span_467](start_span)[span_467](end_span)
        }

        if (typeof loadSiteSettings === "function") loadSiteSettings();[span_468](start_span)[span_468](end_span)
        if (typeof updateUserUI === "function") updateUserUI();[span_469](start_span)[span_469](end_span)
      }

      try {
        const uRes = await fetch(`${WORKER_URL}/?action=users&_t=${Date.now()}`, {
          method: "GET",
          cache: "no-store"
        });[span_470](start_span)[span_470](end_span)
        if (uRes.ok) {
          const uData = await uRes.json();[span_471](start_span)[span_471](end_span)
          if (Array.isArray(uData?.users) && uData.users.length) {
            const regObj = safeGetDB("cloud_users_registry", {}) || {};[span_472](start_span)[span_472](end_span)
            uData.users.forEach(ru => {
              if (!ru) return;[span_473](start_span)[span_473](end_span)
              const k = String(ru.email || ru.name || ru.id || "").toLowerCase().trim();[span_474](start_span)[span_474](end_span)
              if (k) regObj[k] = { ...(regObj[k] || {}), ...ru };[span_475](start_span)[span_475](end_span)
            });[span_476](start_span)[span_476](end_span)
            writePrefixed("cloud_users_registry", regObj);[span_477](start_span)[span_477](end_span)

            const localUsers = safeGetDB("users", []);[span_478](start_span)[span_478](end_span)
            if (Array.isArray(localUsers) && localUsers[0]) {
              const au = localUsers[0];[span_479](start_span)[span_479](end_span)
              const match = uData.users.find(ru =>
                (au.email && ru.email && String(ru.email).toLowerCase().trim() === String(au.email).toLowerCase().trim()) ||
                (au.name && ru.name && String(ru.name).toLowerCase().trim() === String(au.name).toLowerCase().trim())
              );[span_480](start_span)[span_480](end_span)
              if (match) {
                const bal = Number(match.balanceUSD ?? match.balance ?? au.balanceUSD ?? 0) || 0;[span_481](start_span)[span_481](end_span)
                localUsers[0] = { ...au, ...match, balanceUSD: bal, balance: bal };[span_482](start_span)[span_482](end_span)
                writePrefixed("users", localUsers);[span_483](start_span)[span_483](end_span)
                if (typeof updateUserUI === "function") updateUserUI();[span_484](start_span)[span_484](end_span)
              }
            }
          }
        }
      } catch (e) {}

      if (typeof onPackageSelectChange === "function") onPackageSelectChange();[span_485](start_span)[span_485](end_span)

      if (typeof renderCategories === "function") {
        const prodView = document.getElementById("products-view");[span_486](start_span)[span_486](end_span)
        if (!prodView || prodView.classList.contains("hidden")) {
          renderCategories(document.getElementById("category-search")?.value?.trim() || "");[span_487](start_span)[span_487](end_span)
        }
      }
    } catch (e) {}
  };[span_488](start_span)[span_488](end_span)

  window.resetCategoriesClean = async function () {
    try {
      localStorage.removeItem("categories");[span_489](start_span)[span_489](end_span)
      localStorage.removeItem(PREFIX + "categories");[span_490](start_span)[span_490](end_span)
    } catch (e) {}
    writePrefixed("categories", []);[span_491](start_span)[span_491](end_span)
    if (typeof renderCategories === "function") renderCategories("");[span_492](start_span)[span_492](end_span)
    await sendCatalogToWorker([], safeGetDB("products", []));[span_493](start_span)[span_493](end_span)
  };[span_494](start_span)[span_494](end_span)

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(window.pullCatalogAndSettingsFromWorker, 200));[span_495](start_span)[span_495](end_span)
  } else {
    setTimeout(window.pullCatalogAndSettingsFromWorker, 200);[span_496](start_span)[span_496](end_span)
  }
})();

(function initDynamicBannerSlider() {
  let bannerTimer = null;[span_497](start_span)[span_497](end_span)
  let currentBannerIndex = 0;[span_498](start_span)[span_498](end_span)

  const DEFAULT_BANNERS = [
    "https://images.unsplash.com/photo-1614680376593-902f749f7ffc?auto=format&fit=crop&w=600&q=80"
  ];[span_499](start_span)[span_499](end_span)

  function getActiveBannersList() {
    try {
      const s = (typeof safeGetDB === "function")
        ? safeGetDB("site_settings", {})
        : JSON.parse(localStorage.getItem("mk_v2_site_settings") || localStorage.getItem("site_settings") || "{}");[span_500](start_span)[span_500](end_span)

      if (s && Array.isArray(s.banners)) {
        const clean = s.banners.map(x => String(x || "").trim()).filter(Boolean);[span_501](start_span)[span_501](end_span)
        if (clean.length > 0) return clean;[span_502](start_span)[span_502](end_span)
      }
    } catch (e) {}
    return DEFAULT_BANNERS;[span_503](start_span)[span_503](end_span)
  }

  function renderBannerDots(banners, activeIdx) {
    const dotsWrap = document.getElementById("main-banner-dots");[span_504](start_span)[span_504](end_span)
    if (!dotsWrap) return;[span_505](start_span)[span_505](end_span)

    if (banners.length <= 1) {
      dotsWrap.innerHTML = `<span class="b-dot active"></span>`;[span_506](start_span)[span_506](end_span)
      return;[span_507](start_span)[span_507](end_span)
    }

    dotsWrap.innerHTML = banners.map((_, i) => `
      <span class="b-dot ${i === activeIdx ? "active" : ""}" onclick="window.setBannerSlide(${i}, event)" style="cursor:pointer;"></span>
    `).join("");[span_508](start_span)[span_508](end_span)
  }

  function showBannerAt(index, animate = true) {
    const banners = getActiveBannersList();[span_509](start_span)[span_509](end_span)
    if (!banners.length) return;[span_510](start_span)[span_510](end_span)

    currentBannerIndex = ((index % banners.length) + banners.length) % banners.length;[span_511](start_span)[span_511](end_span)
    const imgEl = document.getElementById("main-banner-img");[span_512](start_span)[span_512](end_span)
    if (!imgEl) return;[span_513](start_span)[span_513](end_span)

    const nextSrc = banners[currentBannerIndex];[span_514](start_span)[span_514](end_span)
    renderBannerDots(banners, currentBannerIndex);[span_515](start_span)[span_515](end_span)

    if (!animate || imgEl.src === nextSrc) {
      imgEl.src = nextSrc;[span_516](start_span)[span_516](end_span)
      imgEl.style.opacity = "1";[span_517](start_span)[span_517](end_span)
      return;[span_518](start_span)[span_518](end_span)
    }

    imgEl.style.opacity = "0.25";[span_519](start_span)[span_519](end_span)
    setTimeout(() => {
      imgEl.src = nextSrc;[span_520](start_span)[span_520](end_span)
      imgEl.style.opacity = "1";[span_521](start_span)[span_521](end_span)
    }, 180);[span_522](start_span)[span_522](end_span)
  }

  window.setBannerSlide = function (index, ev = null) {
    if (ev) ev.stopPropagation();[span_523](start_span)[span_523](end_span)
    showBannerAt(index, true);[span_524](start_span)[span_524](end_span)
    restartBannerAutoplay();[span_525](start_span)[span_525](end_span)
  };[span_526](start_span)[span_526](end_span)

  function restartBannerAutoplay() {
    if (bannerTimer) {
      clearInterval(bannerTimer);[span_527](start_span)[span_527](end_span)
      bannerTimer = null;[span_528](start_span)[span_528](end_span)
    }
    const banners = getActiveBannersList();[span_529](start_span)[span_529](end_span)
    if (banners.length <= 1) return;[span_530](start_span)[span_530](end_span)

    bannerTimer = setInterval(() => {
      const latestBanners = getActiveBannersList();[span_531](start_span)[span_531](end_span)
      if (latestBanners.length <= 1) return;[span_532](start_span)[span_532](end_span)
      showBannerAt(currentBannerIndex + 1, true);[span_533](start_span)[span_533](end_span)
    }, 3500);[span_534](start_span)[span_534](end_span)
  }

  window.startBannerSlider = function () {
    currentBannerIndex = 0;[span_535](start_span)[span_535](end_span)
    showBannerAt(0, false);[span_536](start_span)[span_536](end_span)
    restartBannerAutoplay();[span_537](start_span)[span_537](end_span)
  };[span_538](start_span)[span_538](end_span)

  if (typeof window.loadSiteSettings === "function" && !window.__mkBannerWrapped) {
    const origLoadSettings = window.loadSiteSettings;[span_539](start_span)[span_539](end_span)
    window.__mkBannerWrapped = true;[span_540](start_span)[span_540](end_span)
    window.loadSiteSettings = function (...args) {
      const res = origLoadSettings.apply(this, args);[span_541](start_span)[span_541](end_span)
      window.startBannerSlider();[span_542](start_span)[span_542](end_span)
      return res;[span_543](start_span)[span_543](end_span)
    };[span_544](start_span)[span_544](end_span)
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(window.startBannerSlider, 200));[span_545](start_span)[span_545](end_span)
  } else {
    setTimeout(window.startBannerSlider, 200);[span_546](start_span)[span_546](end_span)
  }
})();

(function syncPricingChangesInStore() {
  const WORKER_URL = SUPPLIER_WORKER_URL;[span_547](start_span)[span_547](end_span)
  const pricingKeys = [
    "global_profit_percent",
    "category_profit_percents",
    "global_wholesale_discount_percent"
  ];[span_548](start_span)[span_548](end_span)

  if (typeof window.setDB === "function" && !window.__mkPricingSetDB) {
    const origSetDB = window.setDB;[span_549](start_span)[span_549](end_span)
    window.__mkPricingSetDB = true;[span_550](start_span)[span_550](end_span)
    window.setDB = function (key, val) {
      origSetDB.apply(this, arguments);[span_551](start_span)[span_551](end_span)
      if (pricingKeys.includes(key)) {
        if (typeof onPackageSelectChange === "function") {
          try { onPackageSelectChange(); } catch (e) {}
        }
        if (typeof renderAdminProductsTable === "function") {
          try { renderAdminProductsTable(); } catch (e) {}
        }
        try {
          fetch(WORKER_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "sync_settings",
              settings: {
                global_profit_percent: Number(safeGetDB("global_profit_percent", 0) || 0),
                category_profit_percents: safeGetDB("category_profit_percents", {}) || {},
                global_wholesale_discount_percent: Number(safeGetDB("global_wholesale_discount_percent", 0) || 0)
              }
            })
          }).catch(() => {});[span_552](start_span)[span_552](end_span)
        } catch (e) {}
      }
    };[span_553](start_span)[span_553](end_span)
  }
})();
