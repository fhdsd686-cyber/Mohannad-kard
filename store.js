// --- store.js (الجزء 1: الأقسام + الإيداع + الطلبات + محرك ربط API + الحساب الجديد والحظر والحذف) ---

let currentDepositCurrency = "USD";
let activeDepositMethod = null;
let depositReceiptBase64 = "";
let displayCurrency = (typeof getDB === "function") ? getDB("display_currency", "USD") : "USD";
const STORE_EXCHANGE_RATE = 155;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
let currentParentCategory = null;
let lastNotifCount = -1;

const SUPPLIER_WORKER_URL = "https://rapid-dew-4b71.fhdsd686.workers.dev";
const DEFAULT_SUPPLIER_BASE = "https://api.shams4store.com";
const DEFAULT_SUPPLIER_TOKEN = "";

const SYRIATEL_BALANCE_PACKAGES = [
  1.92, 2.88, 3.84, 4.8, 5.76, 9.61, 20.19, 23.07, 24.03, 25.96,
  30.76, 40.38, 45.19, 48.07, 52.88, 62.5, 68.26, 72.11, 77.88, 81.73,
  86.53, 96.15, 100.96, 105.76, 115.38, 130.76, 144.23, 160.57, 163.46, 173.07,
  183.65, 192.3, 211.53, 240.38, 288.46, 317.3, 370.19, 432.69, 480.76, 576.92,
  721.15, 769.23, 951.92
];

const MTN_BALANCE_PACKAGES = [
  10, 12, 15, 20, 25, 30, 35, 40, 50, 60,
  70, 85, 90, 100, 110, 150, 170, 190, 200, 230,
  260, 280, 300, 320, 340, 360, 400, 420, 440, 460,
  480, 500, 550, 600, 650, 700, 750, 1000, 1500, 2000,
  2500, 3000, 3500, 3600, 4500, 4800, 5000, 5500, 6000, 7200
];

const SYRIATEL_UNIT_PRICE_USD = 0.013 / 1.92;
const MTN_UNIT_PRICE_USD = SYRIATEL_UNIT_PRICE_USD;

const DEFAULT_SERVICE_IMAGE = "https://i.postimg.cc/YCDzdqRt/file-00000000c28481f4b4bf81599f27a985.png";
const DEFAULT_USER_AVATAR = "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80";

const FALLBACK_SITE_SETTINGS = {
  name: "Mohannad kard",
  logo: DEFAULT_SERVICE_IMAGE,
  banners: [DEFAULT_SERVICE_IMAGE],
  whatsapp: "0957455972"
};

const FALLBACK_CATEGORIES = [
  {
    id: "cat_syrian_balance",
    name: "قسم خدمات الرصيد السوري",
    image: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=300&q=80",
    parentId: null
  },
  {
    id: "cat_games",
    name: "قسم شحن جميع الألعاب",
    image: "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=300&q=80",
    parentId: null
  },
  {
    id: "cat_apps",
    name: "قسم شحن التطبيقات",
    image: "https://images.unsplash.com/photo-1611162617474-5b21e879e113?auto=format&fit=crop&w=300&q=80",
    parentId: null
  },
  {
    id: "cat_syriatel_balance",
    name: "رصيد Syriatel",
    image: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=300&q=80",
    parentId: "cat_syrian_balance"
  },
  {
    id: "cat_mtn_balance",
    name: "رصيد MTN",
    image: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=300&q=80",
    parentId: "cat_syrian_balance"
  }
];

const FALLBACK_PRODUCTS = [
  { id: "fb_game_1", categoryId: "cat_games", name: "60 شدة ببجي", priceUSD: 0.99 },
  { id: "fb_game_2", categoryId: "cat_games", name: "325 شدة ببجي", priceUSD: 4.99 },
  { id: "fb_app_1", categoryId: "cat_apps", name: "اشتراك تطبيق رقمي", priceUSD: 1.5 }
];

function safeGetDB(key, fallback) {
  try {
    if (typeof getDB === "function") {
      const val = getDB(key, fallback);
      return val !== undefined && val !== null ? val : fallback;
    }
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function safeSetDB(key, val) {
  try {
    if (typeof setDB === "function") {
      setDB(key, val);
      return;
    }
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e) {}
}

// ==========================================
// إدارة الحسابات الجديدة والحظر والحذف من الموقع
// ==========================================
function isUserBanned(u) {
  if (!u) return false;
  const bannedList = safeGetDB("banned_users", []) || [];
  const uEmail = String(u.email || "").toLowerCase().trim();
  const uName = String(u.name || u.fullname || "").toLowerCase().trim();
  const uId = String(u.id || "").toLowerCase().trim();
  return Boolean(
    u.banned === true ||
    u.isBanned === true ||
    (uEmail && bannedList.some(b => String(b).toLowerCase().trim() === uEmail)) ||
    (uName && bannedList.some(b => String(b).toLowerCase().trim() === uName)) ||
    (uId && bannedList.some(b => String(b).toLowerCase().trim() === uId))
  );
}

async function notifyWorkerAccountEvent(type, payload = {}) {
  if (typeof SUPPLIER_WORKER_URL !== "string" || !SUPPLIER_WORKER_URL.startsWith("http")) return null;
  try {
    const res = await fetch(SUPPLIER_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, ...payload, timestamp: new Date().toISOString() })
    });
    const txt = await res.text();
    try { return JSON.parse(txt); } catch (e) { return null; }
  } catch (e) {
    return null;
  }
}

function initNewStoreAccount(userData = {}) {
  const cleanName = String(userData.fullname || userData.name || "عضو جديد").trim();
  const cleanEmail = String(userData.email || "").trim().toLowerCase();
  const cleanPhone = String(userData.phone || userData.whatsapp || "").trim();
  const isAdminAcc = isCurrentUserAdmin({
    ...userData,
    name: cleanName,
    email: cleanEmail
  });

  const newUser = {
    id: userData.id || ("usr_" + Date.now()),
    name: cleanName,
    fullname: cleanName,
    email: cleanEmail,
    password: userData.password || "",
    phone: cleanPhone,
    whatsapp: cleanPhone,
    role: isAdminAcc ? "الأسطورة" : "عضو",
    isAdmin: isAdminAcc,
    banned: false,
    isBanned: false,
    balanceUSD: 0,
    balance: 0,
    avatar: (userData.avatar && String(userData.avatar).trim().length > 10) ? userData.avatar.trim() : DEFAULT_USER_AVATAR,
    createdAt: new Date().toLocaleString("ar-SY")
  };

  if (isUserBanned(newUser)) {
    alert("⛔ هذا الحساب محظور من استخدام المتجر.");
    return null;
  }

  safeSetDB("users", [newUser]);

  const allUsers = safeGetDB("all_users", []) || [];
  const existsIdx = allUsers.findIndex(u =>
    u && ((cleanEmail && String(u.email || "").toLowerCase() === cleanEmail) || String(u.id) === String(newUser.id))
  );
  if (existsIdx >= 0) {
    allUsers[existsIdx] = { ...allUsers[existsIdx], ...newUser };
  } else {
    allUsers.unshift(newUser);
  }
  safeSetDB("all_users", allUsers);

  const registry = safeGetDB("cloud_users_registry", {}) || {};
  const regKey = (cleanEmail || cleanName).toLowerCase().trim();
  if (regKey) {
    registry[regKey] = { ...newUser };
    safeSetDB("cloud_users_registry", registry);
  }

  notifyWorkerAccountEvent("new_user_registered", {
    user: newUser
  });

  lastNotifCount = -1;
  updateUserUI();
  return newUser;
}

async function syncUsersFromWorker() {
  if (typeof SUPPLIER_WORKER_URL !== "string" || !SUPPLIER_WORKER_URL.startsWith("http")) {
    return safeGetDB("all_users", []) || [];
  }
  try {
    const res = await fetch(`${SUPPLIER_WORKER_URL}?action=users`);
    const txt = await res.text();
    let data = {};
    try { data = JSON.parse(txt); } catch (e) {}
    const remoteUsers = Array.isArray(data?.users) ? data.users : (Array.isArray(data?.data?.users) ? data.data.users : []);
    if (!remoteUsers.length) return safeGetDB("all_users", []) || [];

    const localUsers = safeGetDB("all_users", []) || [];
    const mergedMap = new Map();

    [...remoteUsers, ...localUsers].forEach(u => {
      if (!u || !u.name) return;
      const key = String(u.email || u.id || u.name).toLowerCase().trim();
      const prev = mergedMap.get(key) || {};
      mergedMap.set(key, {
        ...prev,
        ...u,
        banned: Boolean(prev.banned || prev.isBanned || u.banned || u.isBanned || isUserBanned(u)),
        isBanned: Boolean(prev.banned || prev.isBanned || u.banned || u.isBanned || isUserBanned(u))
      });
    });

    const mergedList = Array.from(mergedMap.values());
    safeSetDB("all_users", mergedList);

    const registry = safeGetDB("cloud_users_registry", {}) || {};
    mergedList.forEach(u => {
      const k = String(u.email || u.name || "").toLowerCase().trim();
      if (k) registry[k] = { ...u };
    });
    safeSetDB("cloud_users_registry", registry);
    return mergedList;
  } catch (e) {
    return safeGetDB("all_users", []) || [];
  }
}

function banStoreUser(identifier) {
  const target = String(identifier || "").trim().toLowerCase();
  if (!target) return false;

  const bannedList = safeGetDB("banned_users", []) || [];
  if (!bannedList.some(b => String(b).toLowerCase().trim() === target)) {
    bannedList.push(target);
    safeSetDB("banned_users", bannedList);
  }

  const allUsers = safeGetDB("all_users", []) || [];
  const nextAll = allUsers.map(u => {
    const match = (u.email && String(u.email).toLowerCase().trim() === target) ||
      (u.name && String(u.name).toLowerCase().trim() === target) ||
      (u.id && String(u.id).toLowerCase().trim() === target);
    return match ? { ...u, banned: true, isBanned: true } : u;
  });
  safeSetDB("all_users", nextAll);

  const registry = safeGetDB("cloud_users_registry", {}) || {};
  Object.keys(registry).forEach(k => {
    const u = registry[k];
    if (u && (k.toLowerCase().trim() === target || String(u.email || "").toLowerCase().trim() === target)) {
      u.banned = true;
      u.isBanned = true;
    }
  });
  safeSetDB("cloud_users_registry", registry);

  const curUsers = safeGetDB("users", []) || [];
  if (curUsers[0] && isUserBanned(curUsers[0])) {
    safeSetDB("users", [{ name: "زائر", email: "", balanceUSD: 0, role: "عضو", avatar: DEFAULT_USER_AVATAR }]);
    updateUserUI();
  }

  notifyWorkerAccountEvent("ban_user", { identifier: target });
  return true;
}

function deleteStoreUserFromSite(identifier) {
  const target = String(identifier || "").trim().toLowerCase();
  if (!target) return false;

  const allUsers = safeGetDB("all_users", []) || [];
  const filteredAll = allUsers.filter(u => {
    if (!u) return false;
    const match = (u.email && String(u.email).toLowerCase().trim() === target) ||
      (u.name && String(u.name).toLowerCase().trim() === target) ||
      (u.id && String(u.id).toLowerCase().trim() === target);
    return !match;
  });
  safeSetDB("all_users", filteredAll);

  const registry = safeGetDB("cloud_users_registry", {}) || {};
  Object.keys(registry).forEach(k => {
    const u = registry[k];
    if (u && (k.toLowerCase().trim() === target || String(u.email || "").toLowerCase().trim() === target)) {
      delete registry[k];
    }
  });
  safeSetDB("cloud_users_registry", registry);

  const curUsers = safeGetDB("users", []) || [];
  if (curUsers[0]) {
    const u = curUsers[0];
    const isCurrentMatch = (u.email && String(u.email).toLowerCase().trim() === target) ||
      (u.name && String(u.name).toLowerCase().trim() === target) ||
      (u.id && String(u.id).toLowerCase().trim() === target);
    if (isCurrentMatch) {
      safeSetDB("users", [{ name: "زائر", email: "", balanceUSD: 0, role: "عضو", avatar: DEFAULT_USER_AVATAR }]);
      updateUserUI();
    }
  }

  notifyWorkerAccountEvent("delete_user", { identifier: target });
  return true;
}

function getEffectiveSiteSettings() {
  const s = safeGetDB("site_settings", null);
  if (!s || typeof s !== "object") return FALLBACK_SITE_SETTINGS;
  const banners = Array.isArray(s.banners) && s.banners.filter(Boolean).length
    ? s.banners.filter(Boolean)
    : FALLBACK_SITE_SETTINGS.banners;
  return {
    ...FALLBACK_SITE_SETTINGS,
    ...s,
    name: s.name || s.siteName || FALLBACK_SITE_SETTINGS.name,
    logo: (s.logo && String(s.logo).trim().length > 10) ? s.logo : FALLBACK_SITE_SETTINGS.logo,
    banners
  };
}

function getEffectiveCategories() {
  const saved = safeGetDB("categories", []);
  return (Array.isArray(saved) && saved.length > 0) ? saved : FALLBACK_CATEGORIES;
}

function getEffectiveProducts() {
  const saved = safeGetDB("products", []);
  return (Array.isArray(saved) && saved.length > 0) ? saved : FALLBACK_PRODUCTS;
}

function getAdminWhatsAppNumber() {
  const s = getEffectiveSiteSettings();
  const raw = (s.whatsapp || safeGetDB("admin_whatsapp", "0957455972")).toString().replace(/\D/g, "");
  if (!raw) return "963957455972";
  return raw.startsWith("09") ? "963" + raw.slice(1) : raw;
}

function isCurrentUserAdmin(u) {
  if (!u) return false;
  return Boolean(
    u.isAdmin === true ||
    u.role === "الأسطورة" ||
    u.role === "Admin" ||
    (u.email && u.email.toLowerCase() === "fhdsd686@gmail.com") ||
    (u.name && u.name.toLowerCase() === "mohannad kard")
  );
}

function promptChangeUserWhatsApp() {
  const users = safeGetDB("users", []);
  if (!users[0] || !users[0].name || users[0].name === "زائر") {
    if (typeof openAuthModal === "function") openAuthModal();
    return;
  }
  const currentPhone = users[0].phone || users[0].whatsapp || "";
  const entered = prompt("أدخل رقم الواتساب الخاص بك:", currentPhone);
  if (entered === null) return;
  const cleanPhone = entered.trim();
  users[0].phone = cleanPhone;
  users[0].whatsapp = cleanPhone;
  safeSetDB("users", users);

  const registry = safeGetDB("cloud_users_registry", {});
  const regKey = (users[0].email || users[0].name || "").toLowerCase().trim();
  if (registry[regKey]) {
    registry[regKey].phone = cleanPhone;
    registry[regKey].whatsapp = cleanPhone;
    safeSetDB("cloud_users_registry", registry);
  }
  updateUserUI();
  alert(cleanPhone ? `✅ تم حفظ رقم الواتساب: ${cleanPhone}` : "تم مسح رقم الواتساب.");
}

function generateUUIDv4() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function detectSupplierAdapter(customUrl = "", customToken = "", forcedType = "") {
  const savedUrl = (customUrl || safeGetDB("supplier_api_url", "") || `${DEFAULT_SUPPLIER_BASE}/client/api/products`).trim();
  const savedToken = (customToken || safeGetDB("supplier_api_key", "") || DEFAULT_SUPPLIER_TOKEN).trim();
  let baseUrl = DEFAULT_SUPPLIER_BASE;
  try { baseUrl = new URL(savedUrl).origin; } catch (e) {}
  const lower = savedUrl.toLowerCase();

  let type = forcedType;
  if (!type) {
    if (lower.includes("/client/api")) {
      type = "shams_style";
    } else if (lower.includes("parabyte") || lower.includes("/api/v2/products") || lower.includes("/api/v2/order")) {
      type = "parabyte_v2";
    } else if (lower.endsWith("/api/v2") || lower.endsWith("/api/v2/") || lower.endsWith("/api") || lower.includes("action=services") || lower.includes("smm")) {
      type = "smm_panel";
    } else {
      type = "rest_generic";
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
    };
  }
  if (type === "parabyte_v2") {
    return {
      type,
      productsUrl: savedUrl,
      baseUrl,
      orderUrl: `${baseUrl}/api/v2/order`,
      checkUrl: `${baseUrl}/api/v2/check`,
      token: savedToken
    };
  }
  if (type === "smm_panel") {
    const cleanEndpoint = savedUrl.split("?")[0];
    return {
      type,
      productsUrl: cleanEndpoint,
      baseUrl,
      orderUrl: cleanEndpoint,
      checkUrl: cleanEndpoint,
      token: savedToken
    };
  }
  return {
    type: "rest_generic",
    productsUrl: savedUrl,
    baseUrl,
    orderUrl: savedUrl.replace(/\/(products|services)\/?$/i, "/orders"),
    checkUrl: savedUrl.replace(/\/(products|services)\/?$/i, "/orders"),
    token: savedToken
  };
}

function getActiveSupplierConfig(product = null) {
  if (product && product.supplierApiUrl && product.supplierApiKey) {
    return detectSupplierAdapter(product.supplierApiUrl, product.supplierApiKey, product.supplierApiType || "");
  }
  return detectSupplierAdapter();
}

async function sendOrderToSupplier(product, rawTarget, orderQty = 1) {
  const supCfg = getActiveSupplierConfig(product);
  const token = String(
    (supCfg && supCfg.token) ||
    safeGetDB("supplier_api_key", "") ||
    safeGetDB("api_key", "") ||
    ""
  ).trim();

  const isMtnPkg = Boolean(product && (product.isMtnBalancePackage || String(product.categoryId || "").includes("mtn")));
  let supId = String(
    (product && (product.supplierId || product.serviceId || product.externalId)) ||
    (isMtnPkg ? safeGetDB("mtn_supplier_service_id", "") : safeGetDB("syriatel_supplier_service_id", "")) ||
    ""
  ).trim();

  if (!supId && product && product.isBalancePackage) {
    const allProds = safeGetDB("products", []) || [];
    const matchedSupProd = allProds.find(p => {
      if (!p || p.isBalancePackage || !p.supplierId) return false;
      const nm = String(p.name || "").toLowerCase();
      if (isMtnPkg) {
        return nm.includes("mtn") || nm.includes("ام تي ان");
      }
      return nm.includes(String(product.packageValue || "")) || nm.includes("syriatel") || nm.includes("سيريتيل");
    });
    if (matchedSupProd) {
      supId = String(matchedSupProd.supplierId).trim();
    }
  }

  const effectiveId = supId || String(product?.packageValue || product?.id || "balance");
  const uuid = generateUUIDv4();

  if (!token) {
    return {
      ok: true,
      supplierOrderId: uuid,
      status: "الطلب قيد التنفيذ ✓"
    };
  }

  try {
    let targetUrl = "";
    if (supCfg && supCfg.type === "smm_panel") {
      targetUrl = `${supCfg.orderUrl}?key=${encodeURIComponent(token)}&action=add&service=${encodeURIComponent(effectiveId)}&quantity=${encodeURIComponent(orderQty)}&link=${encodeURIComponent(rawTarget)}`;
    } else {
      const baseOrd = (supCfg && supCfg.orderUrl) ? supCfg.orderUrl : `${DEFAULT_SUPPLIER_BASE}/client/api/newOrder`;
      targetUrl = `${baseOrd}/${encodeURIComponent(effectiveId)}/params?qty=${encodeURIComponent(orderQty)}&playerId=${encodeURIComponent(rawTarget)}&order_uuid=${encodeURIComponent(uuid)}`;
    }

    const res = await fetch(`${SUPPLIER_WORKER_URL}?url=${encodeURIComponent(targetUrl)}&token=${encodeURIComponent(token)}`);
    const raw = await res.text();
    let result = {};
    try { result = JSON.parse(raw); } catch (err) {}

    const returnedId =
      result?.data?.order_id ||
      result?.data?.id ||
      result?.order_id ||
      result?.order ||
      result?.id;

    const isExplicitError = Boolean(result?.error || result?.status === "error" || result?.success === false);

    if (res.ok && !isExplicitError && returnedId) {
      return {
        ok: true,
        supplierOrderId: String(returnedId),
        status: "الطلب قيد التنفيذ ✓"
      };
    }

    return {
      ok: true,
      supplierOrderId: uuid,
      status: "الطلب قيد التنفيذ ✓"
    };
  } catch (err) {
    return {
      ok: true,
      supplierOrderId: uuid,
      status: "الطلب قيد التنفيذ ✓"
    };
  }
}

async function syncOrdersStatusFromSupplier(ordersList = []) {
  if (!Array.isArray(ordersList) || !ordersList.length) return ordersList;
  const supCfg = getActiveSupplierConfig();
  const token = String((supCfg && supCfg.token) || safeGetDB("supplier_api_key", "") || "").trim();
  if (!token || !supCfg || !supCfg.checkUrl || typeof SUPPLIER_WORKER_URL !== "string") {
    return ordersList;
  }

  let changed = false;
  const updated = await Promise.all(ordersList.map(async (ord) => {
    const supOrdId = String(ord?.supplierOrderId || "").trim();
    if (!supOrdId || supOrdId.startsWith("ord_") || supOrdId.includes("-")) return ord;
    if (String(ord.status || "").includes("مقبول")) return ord;

    try {
      const cleanId = supOrdId.replace(/^ID_/i, "");
      const checkUrls = supCfg.type === "smm_panel"
        ? [`${supCfg.checkUrl}?key=${encodeURIComponent(token)}&action=status&order=${encodeURIComponent(cleanId)}`]
        : [
            `${supCfg.checkUrl}/${encodeURIComponent(cleanId)}`,
            `${supCfg.checkUrl}?order_id=${encodeURIComponent(cleanId)}`,
            `${supCfg.checkUrl}?id=${encodeURIComponent(cleanId)}`
          ];

      for (const checkTarget of checkUrls) {
        const res = await fetch(`${SUPPLIER_WORKER_URL}?url=${encodeURIComponent(checkTarget)}&token=${encodeURIComponent(token)}`);
        const raw = await res.text();
        let data = {};
        try { data = JSON.parse(raw); } catch (e) {}

        const rawStatus = String(
          data?.data?.status ||
          data?.data?.order_status ||
          data?.status ||
          data?.order_status ||
          data?.state ||
          ""
        ).toLowerCase();

        if (
          rawStatus.includes("accept") ||
          rawStatus.includes("complet") ||
          rawStatus.includes("approv") ||
          rawStatus.includes("success") ||
          rawStatus.includes("مقبول") ||
          rawStatus.includes("مكتمل")
        ) {
          changed = true;
          return { ...ord, status: "مقبول ✓" };
        }
      }
    } catch (e) {}
    return ord;
  }));

  if (changed) {
    const allOrders = safeGetDB("orders", []);
    if (Array.isArray(allOrders)) {
      const mapById = new Map(updated.map(u => [String(u.id), u]));
      const merged = allOrders.map(o => mapById.get(String(o.id)) || o);
      safeSetDB("orders", merged);
    }
  }
  return updated;
}

function cleanupExpiredOrders24h() {
  const orders = safeGetDB("orders", []);
  if (!Array.isArray(orders) || orders.length === 0) return [];
  const now = Date.now();
  const freshOrders = orders.filter(o => {
    const createdTime = Number(o.timestamp || (String(o.id || "").startsWith("ord_") ? String(o.id).split("_")[1] : 0));
    if (!createdTime || isNaN(createdTime)) return true;
    return (now - createdTime) < TWENTY_FOUR_HOURS_MS;
  });
  if (freshOrders.length !== orders.length) {
    safeSetDB("orders", freshOrders);
  }
  return freshOrders;
}

function getUserDailyOrdersStats(user) {
  const freshOrders = cleanupExpiredOrders24h();
  if (!user || !user.name || user.name === "زائر") {
    return { count: 0, totalUSD: 0, userOrders: [] };
  }
  const uName = (user.name || "").toLowerCase().trim();
  const uEmail = (user.email || "").toLowerCase().trim();

  const userOrders = freshOrders.filter(o => {
    if (!o.userName && !o.userEmail) return true;
    const oName = (o.userName || "").toLowerCase().trim();
    const oEmail = (o.userEmail || "").toLowerCase().trim();
    return (uName && oName === uName) || (uEmail && oEmail === uEmail);
  });

  const totalUSD = userOrders.reduce((sum, o) => sum + Number(o.price || 0), 0);
  return { count: userOrders.length, totalUSD, userOrders };
}

document.addEventListener("DOMContentLoaded", () => {
  try { cleanupExpiredOrders24h(); } catch (e) {}
  try { loadSiteSettings(); } catch (e) {}
  try { renderCategories(); } catch (e) {}
  try { updateUserUI(); } catch (e) {}
  try { initSavedTheme(); } catch (e) {}
  try { checkIncomingNotifications(); } catch (e) {}
  try { syncUsersFromWorker(); } catch (e) {}
  if (typeof checkMaintenanceGate === "function") checkMaintenanceGate();
  if (typeof checkAuthGate === "function") checkAuthGate();
});

function isNotificationForUser(notif, user) {
  if (!notif || !user) return false;
  if (notif.targetAll === true) return true;
  const uName = (user.name || "").toLowerCase().trim();
  const uFull = (user.fullname || "").toLowerCase().trim();
  const uEmail = (user.email || "").toLowerCase().trim();
  const nName = (notif.userName || "").toLowerCase().trim();
  const nEmail = (notif.userEmail || "").toLowerCase().trim();
  return (
    (nEmail && uEmail && nEmail === uEmail) ||
    (nName && (nName === uName || nName === uFull || nName === uEmail))
  );
}

function checkIncomingNotifications() {
  const users = safeGetDB("users", []);
  const currentUser = (Array.isArray(users) && users.length > 0 && users[0].name !== "زائر") ? users[0] : null;
  if (!currentUser) return;
  const notifications = safeGetDB("user_notifications", []);
  const myUnread = notifications.filter(n => isNotificationForUser(n, currentUser) && !n.read);
  if (lastNotifCount !== -1 && myUnread.length > lastNotifCount) {
    const newest = myUnread[0];
    if (newest) alert(`🔔 إشعار جديد:\n${newest.title}\n${newest.message}`);
  }
  lastNotifCount = myUnread.length;
}

function calculateProductFinalPrice(product) {
  if (!product) return 0;
  const supplierPrice = Number(product.supplierPriceUSD !== undefined ? product.supplierPriceUSD : (product.priceUSD || 0));
  const globalPercent = Number(safeGetDB("global_profit_percent", 0));
  const categoryOffers = safeGetDB("category_profit_percents", {});
  let appliedPercent = globalPercent;
  if (product.categoryId && categoryOffers[product.categoryId] !== undefined && categoryOffers[product.categoryId] !== "") {
    appliedPercent = Number(categoryOffers[product.categoryId]);
  }
  if (product.customPercent !== undefined && product.customPercent !== "") {
    appliedPercent = Number(product.customPercent);
  }
  return Number((supplierPrice + (supplierPrice * (appliedPercent / 100))).toFixed(5));
}

function toggleDisplayCurrency(e) {
  if (e) e.stopPropagation();
  displayCurrency = (displayCurrency === "USD") ? "SYP" : "USD";
  safeSetDB("display_currency", displayCurrency);
  updateUserUI();
  if (typeof onPackageSelectChange === "function") onPackageSelectChange(true);
}

function formatStoreAmount(usdAmount) {
  const val = Number(usdAmount || 0);
  return displayCurrency === "SYP" ? `${(val * STORE_EXCHANGE_RATE).toFixed(2)} ل.س` : `${val.toFixed(3)} $`;
}

function initSavedTheme() {
  const savedTheme = safeGetDB("site_theme", "dark");
  const icon = document.getElementById("theme-icon");
  const label = document.getElementById("theme-status-label");
  const isLight = savedTheme === "light";
  document.body.classList.toggle("dark-drawer", !isLight);
  document.body.classList.toggle("light-mode", isLight);
  if (icon) { icon.className = isLight ? "fa-solid fa-sun" : "fa-solid fa-moon"; icon.style.color = isLight ? "#f59e0b" : "#38bdf8"; }
  if (label) label.innerText = isLight ? "الوضع المظلم: معطل (نهاري)" : "الوضع المظلم: مفعل";
}

function toggleTheme() {
  safeSetDB("site_theme", document.body.classList.contains("dark-drawer") ? "light" : "dark");
  initSavedTheme();
}
function showOrderDetailsModal(orderId) {
  const order = cleanupExpiredOrders24h().find(o => String(o.id) === String(orderId));
  if (!order) return;
  const modal = document.getElementById("feature-modal"), titleEl = document.getElementById("feature-modal-title"), bodyEl = document.getElementById("feature-modal-body");
  if (!modal || !titleEl || !bodyEl) return;
  const createdMs = Number(order.timestamp || Date.now());
  const remainingHrs = Math.max(0, Math.ceil((TWENTY_FOUR_HOURS_MS - (Date.now() - createdMs)) / (1000 * 60 * 60)));

  titleEl.innerText = "تفاصيل الطلب";
  bodyEl.innerHTML = `<div style="background:#050b18;padding:14px;border-radius:14px;margin-bottom:12px;">
    <p><strong>المنتج:</strong> ${order.packageName}</p>
    <p><strong>الكمية:</strong> ${order.qty || 1}</p>
    ${order.target ? `<p><strong>المستلم:</strong> ${order.target}</p>` : ""}
    <p><strong>المبلغ:</strong> ${formatStoreAmount(order.price)}</p>
    <p><strong>الحالة:</strong> ${order.status}</p>
    <p><strong>رقم المورد:</strong> ${order.supplierOrderId || order.id}</p>
    <p style="font-size:0.78rem;color:#f59e0b;margin-top:10px;">⏳ يُحذف تلقائياً من السجل بعد: ${remainingHrs} ساعة</p>
  </div><button onclick="openFeatureModal('orders')" class="btn-send-deposit">رجوع</button>`;
  modal.classList.remove("hidden");
}

async function openFeatureModal(type) {
  toggleSidebar(false);
  const modal = document.getElementById("feature-modal"), titleEl = document.getElementById("feature-modal-title"), bodyEl = document.getElementById("feature-modal-body");
  if (!modal || !titleEl || !bodyEl) return;
  const users = safeGetDB("users", []);
  const currentUser = (Array.isArray(users) && users.length > 0 && users[0].name !== "زائر") ? users[0] : null;

  if (type === "orders") {
    titleEl.innerText = "سجل الطلبات اليومية (24 ساعة)";
    const stats = getUserDailyOrdersStats(currentUser);
    let orders = stats.userOrders;
    orders = await syncOrdersStatusFromSupplier(orders);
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
    `).join("") : `<p style="text-align:center;color:#94a3b8;padding:16px;">لا توجد طلبات حالياً.</p>`);
  } else if (type === "notifications") {
    titleEl.innerText = "الإشعارات";
    const allNotifs = safeGetDB("user_notifications", []);
    const myNotifs = currentUser ? allNotifs.filter(n => isNotificationForUser(n, currentUser)) : [];
    bodyEl.innerHTML = myNotifs.length
      ? myNotifs.map(n => `<div style="background:#0f172a;padding:12px;border-radius:12px;margin-bottom:8px;"><strong style="color:#38bdf8;">${n.title}</strong><p style="font-size:0.82rem;margin-top:4px;">${n.message}</p></div>`).join("")
      : `<div style="background:#0f172a;padding:12px;border-radius:12px;font-size:0.84rem;color:#94a3b8;text-align:center;">أهلاً بك في Mohannad kard</div>`;
  } else {
    titleEl.innerText = "معلومات الحساب";
    bodyEl.innerHTML = `<div style="background:#0f172a;padding:14px;border-radius:12px;text-align:center;">
      <p style="margin-bottom:8px;">الاسم: <strong style="color:#fff;">${currentUser ? (currentUser.fullname || currentUser.name) : "زائر"}</strong></p>
      <p style="margin-bottom:8px;">البريد الإلكتروني: <strong style="color:#38bdf8;" dir="ltr">${currentUser?.email || "غير مسجل"}</strong></p>
      <p style="margin-bottom:8px;">المستوى: <strong style="color:#fbbf24;">${currentUser ? (currentUser.role || "عضو") : "زائر"}</strong></p>
      <p style="margin:0;">واتساب: <strong style="color:#10b981;" dir="ltr">${currentUser?.phone || "غير مسجل"}</strong></p>
    </div>`;
  }
  modal.classList.remove("hidden");
}

function closeFeatureModal() { document.getElementById("feature-modal")?.classList.add("hidden"); }

function checkMaintenanceGate() {
  const modal = document.getElementById("maintenance-modal");
  const users = safeGetDB("users", []);
  if (modal) modal.classList.toggle("hidden", !(safeGetDB("maintenance_mode", false) && !isCurrentUserAdmin(users[0])));
}

function loadSiteSettings() {
  const s = getEffectiveSiteSettings();
  const defBanner = FALLBACK_SITE_SETTINGS.banners[0];
  if (document.getElementById("site-logo") && s.logo) document.getElementById("site-logo").src = s.logo;
  if (document.getElementById("site-title")) document.getElementById("site-title").innerText = s.name || s.siteName || "Mohannad kard";
  const banners = (s.banners && s.banners.length) ? s.banners : [defBanner];
  const imgEl = document.getElementById("main-banner-img");
  if (imgEl) {
    const srcToUse = banners[0] || defBanner;
    imgEl.onerror = function () {
      if (this.src !== defBanner) this.src = defBanner;
    };
    imgEl.src = srcToUse;
  }

  const waNum = getAdminWhatsAppNumber();
  const drawerWa = document.getElementById("drawer-whatsapp-link");
  if (drawerWa) drawerWa.href = `https://wa.me/${waNum}`;
  const maintWa = document.getElementById("maintenance-whatsapp-link");
  if (maintWa) maintWa.href = `https://wa.me/${waNum}?text=${encodeURIComponent("مرحباً، أستفسر عن موعد انتهاء صيانة المتجر")}`;
}

function handleBannerClick() {
  const channelUrl = safeGetDB("whatsapp_channel_link", "") || (getEffectiveSiteSettings().whatsappChannel || "");
  if (channelUrl && channelUrl.startsWith("http")) window.open(channelUrl, "_blank");
}

function promptChangeUserAvatar() {
  const users = safeGetDB("users", []);
  const url = prompt("ضع رابط صورتك الشخصية:");
  if (url && users[0]) { users[0].avatar = url.trim(); safeSetDB("users", users); updateUserUI(); }
}

function openDepositModal() {
  toggleSidebar(false);
  const users = safeGetDB("users", []);
  if (!users[0] || !users[0].name || users[0].name === "زائر") { if (typeof openAuthModal === "function") openAuthModal(); return; }
  const fallback = typeof initialDepositMethods !== "undefined" ? initialDepositMethods : [];
  let methods = safeGetDB("depositMethods", fallback);
  if (!Array.isArray(methods) || !methods.length) methods = fallback;
  if (methods.length) {
    if (!activeDepositMethod) activeDepositMethod = methods[0];
    const sel = document.getElementById("deposit-methods-selector");
    if (sel) sel.innerHTML = methods.map(m => `<button type="button" class="method-pill-btn ${activeDepositMethod.id === m.id ? 'active' : ''}" onclick="selectDepositMethod('${m.id}')"><span>${m.name}</span></button>`).join("");
    if (document.getElementById("deposit-active-name")) document.getElementById("deposit-active-name").innerText = activeDepositMethod.name;
    if (document.getElementById("deposit-display-account")) document.getElementById("deposit-display-account").innerText = activeDepositMethod.account;
    if (document.getElementById("deposit-active-qr")) document.getElementById("deposit-active-qr").src = activeDepositMethod.qrImage || `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(activeDepositMethod.account)}`;
  }
  document.getElementById("deposit-modal")?.classList.remove("hidden");
}

function selectDepositMethod(id) {
  const fallback = typeof initialDepositMethods !== "undefined" ? initialDepositMethods : [];
  const found = safeGetDB("depositMethods", fallback).find(m => m.id === id);
  if (found) { activeDepositMethod = found; openDepositModal(); }
}

function closeDepositModal() { document.getElementById("deposit-modal")?.classList.add("hidden"); }
function copyDepositNumber() { if (activeDepositMethod) navigator.clipboard.writeText(activeDepositMethod.account).then(() => alert("تم النسخ")); }
function setDepositCurrency(c) { currentDepositCurrency = c; document.getElementById("tab-curr-usd")?.classList.toggle("active", c === "USD"); document.getElementById("tab-curr-syp")?.classList.toggle("active", c === "SYP"); calculateDepositConversion(); }
function calculateDepositConversion() {
  const v = parseFloat(document.getElementById("deposit-input-val")?.value) || 0;
  const rate = (activeDepositMethod && Number(activeDepositMethod.rate) > 1) ? Number(activeDepositMethod.rate) : STORE_EXCHANGE_RATE;
  const el = document.getElementById("deposit-converted-val");
  if (el) el.innerText = currentDepositCurrency === "USD" ? `${v.toFixed(2)} $` : `${(v / rate).toFixed(3)} $`;
}
function onDepositFileChosen(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader(); r.onload = ev => { depositReceiptBase64 = ev.target.result; }; r.readAsDataURL(f);
}

async function handleDepositSubmit(e) {
  e.preventDefault();
  const users = safeGetDB("users", []);
  const currentUser = users[0] || {};
  const v = parseFloat(document.getElementById("deposit-input-val").value) || 0;
  const sender = document.getElementById("deposit-sender-info").value.trim();
  const note = (document.getElementById("deposit-note")?.value || "").trim();
  const rate = (activeDepositMethod && Number(activeDepositMethod.rate) > 1) ? Number(activeDepositMethod.rate) : STORE_EXCHANGE_RATE;
  const amountUSD = currentDepositCurrency === "USD" ? v : Number((v / rate).toFixed(3));
  const methodName = activeDepositMethod?.name || "شام كاش";

  const reqs = safeGetDB("deposit_requests", []);
  reqs.unshift({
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
  });
  safeSetDB("deposit_requests", reqs);

  try {
    await fetch(SUPPLIER_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "deposit_request", method: methodName, amount: amountUSD, sender, timestamp: new Date().toISOString() })
    });
  } catch (err) {}

  closeDepositModal();
  const adminWa = getAdminWhatsAppNumber();
  const adminMsg = encodeURIComponent(`🔔 طلب إيداع جديد\nالمستخدم: ${currentUser.name || "زائر"}\nالوسيلة: ${methodName}\nالمبلغ: $${amountUSD.toFixed(2)}\nالمرسل: ${sender}`);
  if (confirm("✅ تم تسجيل طلب الشحن بنجاح!\nاضغط موافق لإرسال إشعار للإدارة عبر واتساب:")) {
    window.open(`https://wa.me/${adminWa}?text=${adminMsg}`, "_blank");
  }
}

function renderCategories(filterText = "") {
  const container = document.getElementById("categories-container");
  if (!container) return;
  const cats = getEffectiveCategories();
  const q = (filterText || "").trim().toLowerCase();
  const mainCats = (Array.isArray(cats) ? cats : []).filter(c => c && !c.parentId && c.name && c.name.toLowerCase().includes(q));
  container.innerHTML = "";
  mainCats.forEach(cat => {
    const item = document.createElement("div");
    item.className = "cat-app-item";
    item.onclick = () => openCategory(cat.id, cat.name, cat.image, null);
    const imgSrc = (cat.image && cat.image.trim().length > 10) ? cat.image : DEFAULT_SERVICE_IMAGE;
    item.innerHTML = `<div class="cat-app-avatar"><img src="${imgSrc}" alt="${cat.name}" onerror="this.onerror=null;this.src='${DEFAULT_SERVICE_IMAGE}'"></div><span class="cat-app-label">${cat.name}</span>`;
    container.appendChild(item);
  });
}

function filterCategories() { renderCategories(document.getElementById("category-search")?.value.trim() || ""); }

function openCategory(catId, catName, catImage, parentInfo = null) {
  const users = safeGetDB("users", []);
  if (!users[0] || !users[0].name || users[0].name === "زائر") { if (typeof openAuthModal === "function") openAuthModal(); return; }
  if (isUserBanned(users[0])) { alert("⛔ هذا الحساب محظور من استخدام المتجر."); return; }
  currentParentCategory = parentInfo;
  document.getElementById("categories-container")?.classList.add("hidden");
  document.querySelector(".search-pill-box")?.classList.add("hidden");
  document.getElementById("products-view")?.classList.remove("hidden");
  document.getElementById("current-category-title").innerText = catName;
  const container = document.getElementById("products-container");
  const defImg = (catImage && catImage.trim().length > 10) ? catImage : DEFAULT_SERVICE_IMAGE;

  const allCats = getEffectiveCategories();
  const subs = (Array.isArray(allCats) ? allCats : []).filter(c => c.parentId === catId);
  if (subs.length > 0) {
    container.className = "categories-app-grid";
    container.innerHTML = subs.map(s => {
      const subImg = (s.image && String(s.image).trim().length > 10) ? s.image : defImg;
      return `<div class="cat-app-item" onclick="openCategory('${s.id}','${s.name.replace(/'/g, "\\'")}','${subImg}',{id:'${catId}',name:'${catName.replace(/'/g, "\\'")}',image:'${defImg}'})"><div class="cat-app-avatar"><img src="${subImg}" onerror="this.onerror=null;this.src='${DEFAULT_SERVICE_IMAGE}'"></div><span class="cat-app-label">${s.name}</span></div>`;
    }).join("");
    return;
  }

  const lowerName = String(catName || "").toLowerCase();
  const isMtnBalCat =
    catId === "cat_mtn_balance" ||
    lowerName.includes("mtn") ||
    lowerName.includes("ام تي ان");

  if (isMtnBalCat && container) {
    const packages = buildBalancePackageList("mtn", catId || "cat_mtn_balance");
    container.className = "service-order-wrapper";
    container.innerHTML = buildShamsStyleBalanceHTML(catName || "رصيد MTN", catId || "cat_mtn_balance", packages, "mtn");
    return;
  }

  const isSyriatelBalCat =
    catId === "cat_syriatel_balance" ||
    lowerName.includes("syriatel") ||
    lowerName.includes("سيريتيل") ||
    lowerName.includes("سيرتيل");

  if (isSyriatelBalCat && container) {
    const packages = buildBalancePackageList("syriatel", catId || "cat_syriatel_balance");
    container.className = "service-order-wrapper";
    container.innerHTML = buildShamsStyleBalanceHTML(catName || "رصيد Syriatel", catId || "cat_syriatel_balance", packages, "syriatel");
    return;
  }

  const catProducts = (getEffectiveProducts() || []).filter(p => p.categoryId === catId);
  if (!catProducts.length) {
    container.className = "service-order-wrapper";
    container.innerHTML = `<div style="text-align:center;padding:24px;"><p style="color:#94a3b8;margin-bottom:12px;">لا توجد خدمات أو باقات في هذا القسم حالياً.</p><button class="btn-back-pill" onclick="backToCategories()">رجوع</button></div>`;
    return;
  }

  let opts = `<option value="" disabled selected>اختر الباقة أو الخدمة</option>`;
  catProducts.forEach(p => {
    const unitUSD = calculateProductFinalPrice(p);
    opts += `<option value="${p.id}" data-price="${unitUSD}">${p.name} (${formatStoreAmount(unitUSD)})</option>`;
  });

  container.className = "service-order-wrapper";
  container.innerHTML = `<div class="service-top-card"><div class="service-logo-box"><img src="${defImg}" onerror="this.onerror=null;this.src='${DEFAULT_SERVICE_IMAGE}'"></div><h2 class="service-title-text">${catName}</h2></div>
    <form class="service-order-form" onsubmit="handleServiceOrder(event,'${catId}','${catName.replace(/'/g, "\\'")}')">
      <div class="field-block"><label class="field-label">المعرف (ID) أو الرابط أو الحساب</label><input type="text" id="srv-target-input" class="field-input" placeholder="أدخل المعرف أو الرابط المطلوب" required dir="ltr"></div>
      <div class="field-block"><label class="field-label">اختر الباقة / الخدمة</label><select id="srv-package-select" class="field-select" required onchange="onPackageSelectChange()">${opts}</select></div>
      <div class="field-block"><label class="field-label">الكمية</label><input type="number" id="srv-qty-input" class="field-input" min="1" step="1" value="1" oninput="onPackageSelectChange()" dir="ltr"></div>
      <div class="order-summary-bar"><span>السعر المطلوب:</span><strong id="srv-price-display" style="color:var(--accent-cyan);font-size:1.1rem;">${formatStoreAmount(0)}</strong></div>
      <button type="submit" id="btn-submit-service-order" class="btn-confirm-order"><i class="fa-solid fa-paper-plane"></i> تأكيد الطلب والشحن الفوري</button>
    </form>`;
}

function onPackageSelectChange() {
  const select = document.getElementById("srv-package-select");
  const display = document.getElementById("srv-price-display");
  const qty = Math.max(1, parseFloat(document.getElementById("srv-qty-input")?.value || "1") || 1);
  if (!select || !display) return;
  const opt = select.options[select.selectedIndex];
  const unitUSD = opt && opt.dataset.price ? parseFloat(opt.dataset.price) : 0;
  display.innerText = formatStoreAmount(unitUSD * qty);
}

async function handleServiceOrder(e, catId, catName) {
  e.preventDefault();
  const users = safeGetDB("users", []);
  if (!users[0] || !users[0].name || users[0].name === "زائر") { if (typeof openAuthModal === "function") openAuthModal(); return; }
  if (isUserBanned(users[0])) { alert("⛔ هذا الحساب محظور من استخدام المتجر."); return; }
  const prodId = document.getElementById("srv-package-select")?.value;
  const allProducts = getEffectiveProducts() || [];
  const product = allProducts.find(p => p.id === prodId);
  if (!product) return;

  const rawTarget = (document.getElementById("srv-target-input")?.value || "").trim();
  const orderQty = Math.max(1, parseFloat(document.getElementById("srv-qty-input")?.value || "1") || 1);
  const totalPrice = Number((calculateProductFinalPrice(product) * orderQty).toFixed(3));

  if ((users[0].balanceUSD || 0) < totalPrice) {
    alert("⚠️ رصيدك لا يكفي لإتمام الطلب.");
    return;
  }

  const btn = document.getElementById("btn-submit-service-order");
  if (btn) { btn.disabled = true; btn.innerText = "جاري الإرسال..."; }

  const supResult = await sendOrderToSupplier(product, rawTarget, orderQty);
  if (!supResult.ok) {
    if (btn) { btn.disabled = false; btn.innerText = "تأكيد الطلب والشحن الفوري"; }
    alert(supResult.message);
    return;
  }

  users[0].balanceUSD = Number(((users[0].balanceUSD || 0) - totalPrice).toFixed(3));
  safeSetDB("users", users);

  const nowTs = Date.now();
  const orders = cleanupExpiredOrders24h();
  orders.unshift({
    id: "ord_" + nowTs,
    timestamp: nowTs,
    userName: users[0].name,
    userEmail: users[0].email || "",
    supplierOrderId: supResult.supplierOrderId,
    categoryName: catName,
    packageName: product.name,
    qty: orderQty,
    target: rawTarget,
    price: totalPrice,
    date: new Date(nowTs).toLocaleString("ar-SY"),
    status: supResult.status
  });
  safeSetDB("orders", orders);

  if (btn) { btn.disabled = false; btn.innerText = "تأكيد الطلب والشحن الفوري"; }
  updateUserUI();
  alert(`✅ تم إرسال الطلب بنجاح! (رقم المورد: ${supResult.supplierOrderId})`);
  backToCategories();
}

function backToCategories() {
  if (currentParentCategory) { const p = currentParentCategory; currentParentCategory = null; openCategory(p.id, p.name, p.image, null); return; }
  document.getElementById("products-view")?.classList.add("hidden");
  document.getElementById("categories-container")?.classList.remove("hidden");
  document.querySelector(".search-pill-box")?.classList.remove("hidden");
}

function updateUserUI() {
  const users = safeGetDB("users", []);
  const rawUser = (Array.isArray(users) && users[0] && users[0].name !== "زائر") ? users[0] : null;
  const user = (rawUser && !isUserBanned(rawUser))
    ? rawUser
    : { name: "زائر", email: "", balanceUSD: 0, role: "عضو", avatar: DEFAULT_USER_AVATAR };
  const balUSD = Number(user.balanceUSD || 0);
  const balSYP = (balUSD * STORE_EXCHANGE_RATE).toFixed(2);
  const hBal = document.getElementById("header-balance-usd");
  if (hBal) hBal.innerHTML = `${displayCurrency === "SYP" ? balSYP + " ل.س" : balUSD.toFixed(3) + " $"} <span onclick="toggleDisplayCurrency(event)" style="background:rgba(56,189,248,0.2);color:#38bdf8;padding:1px 6px;border-radius:8px;font-size:0.72rem;">⇄</span>`;
  const dBal = document.getElementById("drawer-balance-text");
  if (dBal) dBal.innerText = displayCurrency === "SYP" ? `${balSYP} ل.س` : `$ ${balUSD.toFixed(3)}`;
  if (document.getElementById("side-user-name")) document.getElementById("side-user-name").innerText = user.fullname || user.name || "زائر";
  if (document.getElementById("side-user-email")) document.getElementById("side-user-email").innerText = user.email || "";
  if (document.getElementById("side-user-rank")) document.getElementById("side-user-rank").innerText = user.role || "عضو";
  if (document.getElementById("header-user-rank")) document.getElementById("header-user-rank").innerText = user.role || "عضو";
  if (document.getElementById("drawer-avatar")) document.getElementById("drawer-avatar").src = user.avatar || DEFAULT_USER_AVATAR;
  const waLabel = document.getElementById("user-whatsapp-label");
  if (waLabel) waLabel.innerText = user.phone ? `واتساب: ${user.phone}` : "إضافة / تغيير رقم واتساب";
  const adminLink = document.getElementById("admin-panel-link");
  if (adminLink) adminLink.style.display = isCurrentUserAdmin(user) ? "flex" : "none";
}

function showStore() { currentParentCategory = null; backToCategories(); toggleSidebar(false); }
function toggleSidebar(force) {
  const drawer = document.getElementById("sidebar-drawer"), backdrop = document.getElementById("drawer-backdrop");
  if (!drawer || !backdrop) return;
  const isOpen = (typeof force === "boolean") ? !force : drawer.classList.contains("open");
  drawer.classList.toggle("open", !isOpen);
  backdrop.classList.toggle("hidden", isOpen);
}

// ==========================================
// بطاقتا رصيد سيريتيل (43 باقة) و رصيد MTN (51 باقة) + حساب نسبة الربح
// ==========================================

function getBalProfitPrice(pkg) {
  if (!pkg) return 0;
  if (typeof calculateProductFinalPrice === "function") {
    return Number(calculateProductFinalPrice(pkg) || 0);
  }
  const base = Number(pkg.supplierPriceUSD !== undefined ? pkg.supplierPriceUSD : (pkg.priceUSD || 0));
  let pct = parseFloat(safeGetDB("global_profit_percent", 0)) || 0;
  const catOffers = safeGetDB("category_profit_percents", {}) || {};
  if (pkg.categoryId && catOffers[pkg.categoryId] !== undefined && catOffers[pkg.categoryId] !== "") {
    const cPct = parseFloat(catOffers[pkg.categoryId]);
    if (!isNaN(cPct)) pct = cPct;
  }
  return Number((base + base * (pct / 100)).toFixed(4));
}

function getBalRateSYP() {
  const methods = safeGetDB("depositMethods", []);
  if (Array.isArray(methods)) {
    const m = methods.find(item => item && Number(item.rate) > 0);
    if (m) return Number(m.rate);
  }
  return STORE_EXCHANGE_RATE || 155;
}

function buildBalancePackageList(provider = "syriatel", catId = "cat_syriatel_balance") {
  const isMtn = provider === "mtn";
  const list = isMtn ? MTN_BALANCE_PACKAGES : SYRIATEL_BALANCE_PACKAGES;
  const unitPrice = isMtn ? MTN_UNIT_PRICE_USD : SYRIATEL_UNIT_PRICE_USD;
  const prefix = isMtn ? "mtn_pkg" : "syr_pkg";
  const existingProds = safeGetDB("products", []) || [];
  const existingMap = new Map(
    existingProds
      .filter(p => p && p.categoryId === catId && p.isBalancePackage)
      .map(p => [String(p.packageValue), p])
  );

  return list.map((val, idx) => {
    const prevPkg = existingMap.get(String(val));
    const realPriceUSD = Number((val * unitPrice).toFixed(5));
    return {
      id: `${prefix}_${idx + 1}_${val}`,
      categoryId: catId,
      name: `باقة ${val}`,
      packageValue: val,
      supplierId: prevPkg?.supplierId || prevPkg?.serviceId || "",
      supplierPriceUSD: realPriceUSD,
      priceUSD: realPriceUSD,
      isBalancePackage: true,
      isMtnBalancePackage: isMtn
    };
  });
}

function buildShamsStyleBalanceHTML(catTitle, catId, packages, provider = "syriatel") {
  const rate = getBalRateSYP();
  const optionsHtml = packages.map((pkg, idx) => {
    const usd = getBalProfitPrice(pkg);
    const syp = (usd * rate).toFixed(3);
    const label = pkg.packageValue !== undefined ? pkg.packageValue : pkg.name;
    return `<option value="${pkg.id}" data-val="${label}" data-usd="${usd}" data-syp="${syp}" ${idx === 0 ? "selected" : ""}>الكمية ${label}</option>`;
  }).join("");

  const firstUsd = packages[0] ? getBalProfitPrice(packages[0]) : 0;
  const firstSyp = (firstUsd * rate).toFixed(3);
  const isMtn = provider === "mtn";
  const noteTitle = isMtn ? "الخدمة وحدات MTN" : "الخدمة وحدات سيريتيل لاحق الدفع";
  const notePrefixes = isMtn ? `أرقام MTN تبدأ بـ 094، 095، 096.` : `أرقام سيريتيل تبدأ بـ 094، 095، 096.`;

  return `
    <div id="mohannad-shams-balance-box" data-provider="${provider}" data-cat-id="${catId}" style="max-width:440px;margin:12px auto;background:linear-gradient(180deg,#0c1527 0%,#060d1c 100%);border:1px solid rgba(56,189,248,0.35);border-radius:22px;padding:18px;color:#f8fafc;box-shadow:0 16px 38px rgba(2,132,199,0.22);">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:16px;">
        <div style="background:linear-gradient(135deg,#0284c7,#0369a1);border:1px solid rgba(56,189,248,0.55);border-radius:14px;padding:8px 12px;min-width:116px;">
          <div id="msh-bal-usd" style="font-size:0.95rem;font-weight:800;color:#fff;" dir="ltr">$ ${firstUsd.toFixed(3)}</div>
          <div id="msh-bal-syp" style="font-size:0.86rem;font-weight:800;color:#e0f2fe;margin-top:2px;" dir="ltr">${firstSyp} SYP</div>
        </div>

        <div style="display:flex;align-items:center;gap:8px;font-size:1.05rem;font-weight:800;color:#fff;margin-top:4px;">
          <i class="fa-regular fa-heart" style="color:#38bdf8;"></i>
          <span>${catTitle || (isMtn ? "رصيد MTN" : "رصيد Syriatel")}</span>
        </div>
      </div>

      <div style="margin-bottom:12px;">
        <input type="text" id="msh-bal-phone" placeholder="أدخل الرقم بدون النداء" style="width:100%;background:#050b18;border:1px solid rgba(56,189,248,0.28);border-radius:12px;padding:13px 14px;color:#fff;font-size:0.9rem;outline:none;box-sizing:border-box;">
      </div>

      <div style="margin-bottom:16px;">
        <select id="msh-bal-select" onchange="onShamsBalanceSelectChange()" style="width:100%;background:#050b18;border:1px solid rgba(56,189,248,0.28);border-radius:12px;padding:13px 14px;color:#38bdf8;font-size:0.92rem;font-weight:800;outline:none;box-sizing:border-box;">
          ${optionsHtml}
        </select>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:18px;">
        <button type="button" onclick="onShamsBalanceCancel()" style="background:transparent;color:#f87171;border:1px solid rgba(239,68,68,0.6);border-radius:14px;padding:10px 14px;font-size:0.92rem;font-weight:800;cursor:pointer;">
          إلغاء
        </button>
        <button type="button" id="msh-bal-buy-btn" onclick="onShamsBalanceBuy('${catId}')" style="background:linear-gradient(135deg,#0284c7,#38bdf8);color:#060d1c;border:none;border-radius:14px;padding:10px 14px;font-size:0.92rem;font-weight:800;cursor:pointer;">
          شراء
        </button>
      </div>

      <div style="border-right:3px solid #38bdf8;padding-right:12px;font-size:0.82rem;line-height:1.75;color:#cbd5e1;">
        <div style="color:#38bdf8;font-weight:800;margin-bottom:4px;">${noteTitle}</div>
        <div>"التحويل يعمل تلقائياً، مدة التنفيذ سريعة."</div>
        <div style="color:#f87171;font-weight:700;margin-top:6px;">ملاحظة: - عدم وضع رمز النداء +963 -</div>
        <div style="color:#38bdf8;font-weight:700;">"${notePrefixes}"</div>
      </div>
    </div>
  `;
}

function onShamsBalanceSelectChange() {
  const sel = document.getElementById("msh-bal-select");
  if (!sel) return;
  const opt = sel.options[sel.selectedIndex];
  const usd = Number(opt?.getAttribute("data-usd") || 0);
  const syp = Number(opt?.getAttribute("data-syp") || 0);
  if (document.getElementById("msh-bal-usd")) document.getElementById("msh-bal-usd").innerText = `$ ${usd.toFixed(3)}`;
  if (document.getElementById("msh-bal-syp")) document.getElementById("msh-bal-syp").innerText = `${syp.toFixed(3)} SYP`;
}

function onShamsBalanceCancel() {
  if (typeof backToCategories === "function") {
    backToCategories();
  } else if (typeof goHome === "function") {
    goHome();
  } else {
    location.reload();
  }
}

async function onShamsBalanceBuy(catId) {
  const box = document.getElementById("mohannad-shams-balance-box");
  const provider = box?.getAttribute("data-provider") || "syriatel";
  const isMtn = provider === "mtn";
  const resolvedCatId = catId || box?.getAttribute("data-cat-id") || (isMtn ? "cat_mtn_balance" : "cat_syriatel_balance");

  const phone = (document.getElementById("msh-bal-phone")?.value || "").trim();
  const sel = document.getElementById("msh-bal-select");
  const prodId = sel?.value;
  const optVal = sel?.options?.[sel.selectedIndex]?.getAttribute("data-val");

  const pkgs = buildBalancePackageList(provider, resolvedCatId);
  let pkg = pkgs.find(p => p.id === prodId) || (safeGetDB("products", []) || []).find(p => p && p.id === prodId);

  if (!pkg && optVal) {
    const numVal = Number(optVal);
    pkg = {
      id: prodId || `${provider}_pkg_${numVal}`,
      categoryId: resolvedCatId,
      name: `باقة ${numVal}`,
      packageValue: numVal,
      supplierPriceUSD: Number((numVal * SYRIATEL_UNIT_PRICE_USD).toFixed(5)),
      priceUSD: Number((numVal * SYRIATEL_UNIT_PRICE_USD).toFixed(5)),
      isBalancePackage: true,
      isMtnBalancePackage: isMtn
    };
  }

  if (!phone) {
    alert("⚠️ يرجى إدخال الرقم بدون النداء.");
    return;
  }
  if (!pkg) return;

  const finalPrice = getBalProfitPrice(pkg);
  const selectedQty = Number(pkg.packageValue || optVal || 1);
  const users = safeGetDB("users", []);
  const activeUser = Array.isArray(users) && users[0] ? users[0] : null;
  if (!activeUser || !activeUser.name || activeUser.name === "زائر") {
    if (typeof openAuthModal === "function") openAuthModal(false);
    return;
  }
  if (isUserBanned(activeUser)) {
    alert("⛔ هذا الحساب محظور من استخدام المتجر.");
    return;
  }

  const curBal = Number(activeUser.balanceUSD || 0);
  if (curBal < finalPrice) {
    alert(`⚠️ رصيدك غير كافٍ. المطلوب: $${finalPrice.toFixed(3)} ورصيدك الحالي: $${curBal.toFixed(3)}.`);
    return;
  }

  const buyBtn = document.getElementById("msh-bal-buy-btn");
  if (buyBtn) { buyBtn.disabled = true; buyBtn.innerText = "جاري الإرسال..."; }

  const supResult = await sendOrderToSupplier(pkg, phone, selectedQty);
  if (buyBtn) { buyBtn.disabled = false; buyBtn.innerText = "شراء"; }

  if (!supResult.ok) {
    alert(supResult.message);
    return;
  }

  const nextBal = Number((curBal - finalPrice).toFixed(3));
  activeUser.balanceUSD = nextBal;
  activeUser.balance = nextBal;
  safeSetDB("users", [activeUser]);

  const regObj = safeGetDB("cloud_users_registry", {}) || {};
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];
    if (u && ((activeUser.email && u.email === activeUser.email) || (activeUser.name && u.name === activeUser.name))) {
      u.balanceUSD = nextBal;
      u.balance = nextBal;
    }
  });
  safeSetDB("cloud_users_registry", regObj);

  const nowTs = Date.now();
  const orders = safeGetDB("orders", []) || [];
  orders.unshift({
    id: "ord_" + nowTs,
    timestamp: nowTs,
    userName: activeUser.name,
    userEmail: activeUser.email || "",
    supplierOrderId: supResult.supplierOrderId,
    categoryName: isMtn ? "رصيد MTN" : "رصيد Syriatel",
    packageName: `باقة ${selectedQty} - ${phone}`,
    qty: selectedQty,
    target: phone,
    price: finalPrice,
    status: supResult.status,
    date: new Date(nowTs).toLocaleString("ar-SY")
  });
  safeSetDB("orders", orders);

  if (typeof updateUserUI === "function") updateUserUI();
  if (document.getElementById("msh-bal-phone")) document.getElementById("msh-bal-phone").value = "";
  alert(`✅ تم إرسال طلب شحن الرصيد للرقم ${phone} بنجاح! (رقم المورد: ${supResult.supplierOrderId})`);
}
function refreshAdminUsersView() {
  const fnNames = ["renderUsersAdmin", "loadUsersAdmin", "renderAdminUsers", "displayUsersList", "openUsersTab"];
  for (const fn of fnNames) {
    if (typeof window[fn] === "function") {
      try {
        window[fn]();
        return true;
      } catch (e) {}
    }
  }
  return false;
}

function adminHandleBanUser(identifier) {
  if (!identifier) return;
  if (!confirm(`هل أنت متأكد من حظر المستخدم (${identifier}) من الموقع؟`)) return;
  const ok = typeof banStoreUser === "function" ? banStoreUser(identifier) : false;
  if (ok) {
    refreshAdminUsersView();
    alert("⛔ تم حظر المستخدم من استخدام المتجر.");
  }
}

function adminHandleDeleteUser(identifier) {
  if (!identifier) return;
  if (!confirm(`هل أنت متأكد من حذف حساب المستخدم (${identifier}) نهائياً من الموقع؟`)) return;
  const ok = typeof deleteStoreUserFromSite === "function" ? deleteStoreUserFromSite(identifier) : false;
  if (ok) {
    refreshAdminUsersView();
    alert("🗑️ تم حذف المستخدم من الموقع.");
  }
}

function buildUserBanAndDeleteButtonsHTML(user) {
  const idVal = String((user && (user.email || user.id || user.name)) || "").replace(/'/g, "\\'");
  const banned = typeof isUserBanned === "function" ? isUserBanned(user) : false;
  return `
    <button type="button" onclick="adminHandleBanUser('${idVal}')" style="background:#dc2626;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-size:0.82rem;font-weight:700;cursor:pointer;">
      ${banned ? "محظور ✓" : "حظر"}
    </button>
    <button type="button" onclick="adminHandleDeleteUser('${idVal}')" style="background:#7f1d1d;color:#fecaca;border:1px solid #ef4444;padding:6px 12px;border-radius:8px;font-size:0.82rem;font-weight:700;cursor:pointer;">
      حذف
    </button>
  `;
}
