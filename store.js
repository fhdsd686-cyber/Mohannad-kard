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
  const ok = banStoreUser(identifier);
  if (ok) {
    refreshAdminUsersView();
    alert("⛔ تم حظر المستخدم من استخدام المتجر.");
  }
}

function adminHandleDeleteUser(identifier) {
  if (!identifier) return;
  if (!confirm(`هل أنت متأكد من حذف حساب المستخدم (${identifier}) نهائياً من الموقع؟`)) return;
  const ok = deleteStoreUserFromSite(identifier);
  if (ok) {
    refreshAdminUsersView();
    alert("🗑️ تم حذف المستخدم من الموقع.");
  }
}

function buildUserBanAndDeleteButtonsHTML(user) {
  const idVal = String((user && (user.email || user.id || user.name)) || "").replace(/'/g, "\\'");
  const banned = isUserBanned(user);
  return `
    <button type="button" onclick="adminHandleBanUser('${idVal}')" style="background:#dc2626;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-size:0.82rem;font-weight:700;cursor:pointer;">
      ${banned ? "محظور ✓" : "حظر"}
    </button>
    <button type="button" onclick="adminHandleDeleteUser('${idVal}')" style="background:#7f1d1d;color:#fecaca;border:1px solid #ef4444;padding:6px 12px;border-radius:8px;font-size:0.82rem;font-weight:700;cursor:pointer;">
      حذف
    </button>
  `;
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
