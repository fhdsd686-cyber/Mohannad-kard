// --- store.js (الجزء 1/2: الإعدادات، القفل، الإشعارات، التسعير، وجلب حالة الطلب ورد المورد) ---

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
const STORE_DB_PREFIX = (typeof DB_PREFIX !== "undefined") ? DB_PREFIX : "mk_v2_";
const STORE_BAN_MESSAGE = "تم تقييد حسابك من الإدارة";

const MTN_BALANCE_TIERS = [
  10, 12, 15, 20, 25, 30, 35, 40, 50, 60, 70, 85, 90, 100, 110,
  150, 170, 190, 200, 230, 260, 280, 300, 320, 340, 360, 400, 420,
  440, 460, 480, 500, 550, 600, 650, 700, 750, 1000, 1500, 2000,
  2500, 3000, 3500, 3600, 4500, 4800, 5000, 5500, 6000, 7200
];

const SYRIATEL_BALANCE_TIERS = [
  1.92, 2.88, 3.84, 4.8, 5.76, 9.61, 20.19, 23.07, 24.03, 25.96,
  30.76, 40.38, 45.19, 48.07, 52.88, 62.5, 68.26, 72.11, 77.88, 81.73,
  86.53, 96.15, 100.96, 105.76, 115.38, 130.76, 144.23, 160.57, 163.46,
  173.07, 183.65, 192.3, 211.53, 240.38, 288.46, 317.3, 370.19, 432.69,
  480.76, 576.92, 721.15, 769.23, 951.92
];

function isBalanceSection(categoryName = "") {
  const lower = String(categoryName || "").toLowerCase();
  return (
    lower.includes("رصيد") ||
    lower.includes("mtn") ||
    lower.includes("syriatel") ||
    lower.includes("سيرياتيل") ||
    lower.includes("سيرتيل") ||
    lower.includes("وحدات")
  );
}

function getBalanceTiersForCategory(categoryName = "") {
  const lower = String(categoryName || "").toLowerCase();
  if (lower.includes("mtn")) return MTN_BALANCE_TIERS;
  if (lower.includes("syriatel") || lower.includes("سيرياتيل") || lower.includes("سيرتيل")) {
    return SYRIATEL_BALANCE_TIERS;
  }
  return [];
}

function safeGetDB(key, fallback) {
  try {
    if (typeof getDB === "function") {
      const val = getDB(key, fallback);
      return val !== undefined && val !== null ? val : fallback;
    }
    const raw = localStorage.getItem(STORE_DB_PREFIX + key);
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
    localStorage.setItem(STORE_DB_PREFIX + key, JSON.stringify(val));
  } catch (e) {}
}

function getActiveExchangeRate() {
  const r = Number(safeGetDB("global_deposit_rate", STORE_EXCHANGE_RATE));
  return (!Number.isNaN(r) && r > 0) ? r : STORE_EXCHANGE_RATE;
}

function getAdminWhatsAppNumber() {
  const s = safeGetDB("site_settings", {}) || {};
  const raw = (s.whatsapp || safeGetDB("admin_whatsapp", "0957455972")).toString().replace(/\D/g, "");
  if (!raw) return "963957455972";
  return raw.startsWith("09") ? "963" + raw.slice(1) : raw;
}

function isCurrentUserAdmin(u) {
  if (!u || typeof u !== "object") return false;
  const e = String(u.email || "").toLowerCase().trim();
  return Boolean(e === "fhdsd686@gmail.com" && u.isAdmin === true);
}

function isSessionUserBanned(u) {
  if (!u || typeof u !== "object") return false;
  if (u.banned === true || u.isBanned === true || u.status === "banned") return true;
  const regObj = safeGetDB("cloud_users_registry", {}) || {};
  const e = String(u.email || "").toLowerCase().trim();
  const n = String(u.name || "").toLowerCase().trim();
  const found = Object.values(regObj).find(item => {
    if (!item) return false;
    const ie = String(item.email || "").toLowerCase().trim();
    const iname = String(item.name || "").toLowerCase().trim();
    return (e && ie && e === ie) || (n && iname && n === iname);
  });
  return Boolean(found && (found.banned === true || found.isBanned === true || found.status === "banned"));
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

function getCurrentUserWholesaleDiscountPercent() {
  const globalDisc = Number(safeGetDB("global_wholesale_discount_percent", 0) || 0);
  const users = safeGetDB("users", []);
  const cur = (Array.isArray(users) && users[0] && users[0].name !== "زائر") ? users[0] : null;
  if (!cur) return globalDisc;

  if (cur.wholesaleDiscountPercent !== undefined && cur.wholesaleDiscountPercent !== null && cur.wholesaleDiscountPercent !== "") {
    return Number(cur.wholesaleDiscountPercent) || 0;
  }

  const regObj = safeGetDB("cloud_users_registry", {}) || {};
  const curEmail = String(cur.email || "").toLowerCase().trim();
  const curName = String(cur.name || "").toLowerCase().trim();
  const found = Object.values(regObj).find(u => {
    if (!u) return false;
    const e = String(u.email || "").toLowerCase().trim();
    const n = String(u.name || "").toLowerCase().trim();
    return (curEmail && e && e === curEmail) || (curName && n && n === curName);
  });

  if (found && found.wholesaleDiscountPercent !== undefined && found.wholesaleDiscountPercent !== null && found.wholesaleDiscountPercent !== "") {
    return Number(found.wholesaleDiscountPercent) || 0;
  }

  return globalDisc;
}

function calculateProductFinalPrice(product) {
  if (!product || typeof product !== "object") return 0;

  const rawSupplierPrice =
    product.supplierPriceUSD !== undefined && product.supplierPriceUSD !== "" && product.supplierPriceUSD !== null
      ? product.supplierPriceUSD
      : (product.priceUSD !== undefined && product.priceUSD !== "" && product.priceUSD !== null
          ? product.priceUSD
          : product.price);

  const supplierPrice = Number(rawSupplierPrice);
  if (Number.isNaN(supplierPrice) || supplierPrice <= 0) return 0;

  const globalPercent = Number(safeGetDB("global_profit_percent", 0) || 0);
  const categoryOffers = safeGetDB("category_profit_percents", {}) || {};
  const allCats = safeGetDB("categories", []) || [];

  let appliedPercent = Number.isNaN(globalPercent) ? 0 : globalPercent;

  const prodCat = product.categoryId
    ? allCats.find(c => String(c.id) === String(product.categoryId))
    : null;

  if (
    product.categoryId &&
    categoryOffers[product.categoryId] !== undefined &&
    categoryOffers[product.categoryId] !== "" &&
    categoryOffers[product.categoryId] !== null
  ) {
    const catVal = Number(categoryOffers[product.categoryId]);
    if (!Number.isNaN(catVal)) appliedPercent = catVal;
  } else if (
    prodCat &&
    prodCat.parentId &&
    categoryOffers[prodCat.parentId] !== undefined &&
    categoryOffers[prodCat.parentId] !== "" &&
    categoryOffers[prodCat.parentId] !== null
  ) {
    const parentVal = Number(categoryOffers[prodCat.parentId]);
    if (!Number.isNaN(parentVal)) appliedPercent = parentVal;
  } else if (prodCat && typeof isBalanceSection === "function" && isBalanceSection(prodCat.name)) {
    const balCat = allCats.find(
      c =>
        c &&
        isBalanceSection(c.name) &&
        categoryOffers[c.id] !== undefined &&
        categoryOffers[c.id] !== "" &&
        categoryOffers[c.id] !== null
    );
    if (balCat) {
      const balVal = Number(categoryOffers[balCat.id]);
      if (!Number.isNaN(balVal)) appliedPercent = balVal;
    }
  }

  if (
    product.customPercent !== undefined &&
    product.customPercent !== "" &&
    product.customPercent !== null
  ) {
    const customVal = Number(product.customPercent);
    if (!Number.isNaN(customVal)) appliedPercent = customVal;
  }

  const priceAfterProfit = Math.max(0, supplierPrice + (supplierPrice * (appliedPercent / 100)));
  const wholesaleDisc = Math.min(100, Math.max(0, Number(getCurrentUserWholesaleDiscountPercent() || 0) || 0));
  const finalWithWholesale = priceAfterProfit * (1 - (wholesaleDisc / 100));

  return Number(finalWithWholesale.toFixed(5));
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
  const activeRate = getActiveExchangeRate();
  return displayCurrency === "SYP" ? `${(val * activeRate).toFixed(2)} ل.س` : `${val.toFixed(3)} $`;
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

function extractValidSupplierReply(result) {
  if (!result || typeof result !== "object") return "";
  const pools = [result, result.data, result.order, result.data?.order].filter(x => x && typeof x === "object");
  for (const obj of pools) {
    const candidate = String(
      obj.reply ??
      obj.note ??
      obj.response ??
      obj.status_message ??
      obj.details ??
      obj.message ??
      obj.msg ??
      obj.code ??
      obj.pin ??
      obj.serial ??
      ""
    ).trim();
    if (!candidate) continue;
    const lower = candidate.toLowerCase();
    if (
      lower.includes("could not be found") ||
      lower.includes("the route") ||
      lower.includes("not found") ||
      lower.includes("route ")
    ) {
      continue;
    }
    return candidate;
  }
  return "";
}

function normalizeSupplierStatusText(rawStatus, hasReply = false) {
  const s = String(rawStatus || "").trim();
  const lower = s.toLowerCase();
  if (!s) return hasReply ? "مقبول ✓" : "";
  if (s.includes("مقبول") || s.includes("مكتمل") || ["completed", "complete", "approved", "success", "done", "accepted"].includes(lower)) {
    return "مقبول ✓";
  }
  if (s.includes("مرفوض") || s.includes("ملغي") || ["rejected", "cancelled", "canceled", "failed", "refunded", "error"].includes(lower)) {
    return "مرفوض ✕";
  }
  if (s.includes("قيد") || ["pending", "processing", "in progress", "in_progress"].includes(lower)) {
    return "قيد التنفيذ";
  }
  return s;
}

async function refreshOrderStatusFromSupplier(orderId) {
  const orders = cleanupExpiredOrders24h();
  const idx = orders.findIndex(o => String(o.id) === String(orderId));
  if (idx < 0) return null;

  const order = orders[idx];
  const supOrderId = String(order.supplierOrderId || "").trim();
  const allProducts = safeGetDB("products", []) || [];
  const product = allProducts.find(p => p.name === order.packageName || p.supplierId === order.supplierId) || null;
  const supCfg = getActiveSupplierConfig(product);

  if (!supOrderId || !supCfg.token) return order;

  const candidateUrls = [];
  if (supCfg.type === "smm_panel") {
    candidateUrls.push(`${supCfg.checkUrl}?key=${encodeURIComponent(supCfg.token)}&action=status&order=${encodeURIComponent(supOrderId)}`);
  } else {
    candidateUrls.push(`${supCfg.checkUrl}/${encodeURIComponent(supOrderId)}?order_id=${encodeURIComponent(supOrderId)}&order_uuid=${encodeURIComponent(supOrderId)}`);
    candidateUrls.push(`${supCfg.checkUrl}?order_id=${encodeURIComponent(supOrderId)}&order_uuid=${encodeURIComponent(supOrderId)}`);
    candidateUrls.push(`${supCfg.baseUrl}/client/api/orders/${encodeURIComponent(supOrderId)}`);
    candidateUrls.push(`${supCfg.baseUrl}/client/api/orders?order_id=${encodeURIComponent(supOrderId)}`);
  }

  for (const queryUrl of candidateUrls) {
    try {
      const res = await fetch(`${SUPPLIER_WORKER_URL}?url=${encodeURIComponent(queryUrl)}&token=${encodeURIComponent(supCfg.token)}`, {
        cache: "no-store"
      });
      if (!res.ok) continue;
      const rawText = await res.text();
      let parsed = null;
      try { parsed = JSON.parse(rawText); } catch (e) {}
      if (!parsed || typeof parsed !== "object") continue;

      const replyText = extractValidSupplierReply(parsed);
      const rawSt =
        parsed.status ??
        parsed.order_status ??
        parsed.state ??
        parsed.data?.status ??
        parsed.data?.order_status ??
        parsed.order?.status ??
        "";
      const normalizedSt = normalizeSupplierStatusText(rawSt, Boolean(replyText));

      if (replyText || normalizedSt) {
        if (replyText) orders[idx].supplierReply = replyText;
        if (normalizedSt) orders[idx].status = normalizedSt;
        else if (replyText && orders[idx].status === "تم الإرسال للمورد ✓") orders[idx].status = "مقبول ✓";
        safeSetDB("orders", orders);
        break;
      }
    } catch (e) {}
  }

  return orders[idx];
}

function copyOrderSupplierReplyText(orderId) {
  const order = cleanupExpiredOrders24h().find(o => String(o.id) === String(orderId));
  const txt = String(order?.supplierReply || "").trim();
  if (!txt) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => alert("تم نسخ رد المورد")).catch(() => {});
  }
}

function renderOrderDetailsHTML(order) {
  const createdMs = Number(order.timestamp || Date.now());
  const remainingHrs = Math.max(0, Math.ceil((TWENTY_FOUR_HOURS_MS - (Date.now() - createdMs)) / (1000 * 60 * 60)));
  const safeId = String(order.id).replace(/'/g, "\\'");

  return `<div style="background:#050b18;padding:14px;border-radius:14px;margin-bottom:12px;">
    <p><strong>المنتج:</strong> ${order.packageName}</p>
    ${order.tier ? `<p><strong>الفئة / الباقة:</strong> ${order.tier}</p>` : ""}
    <p><strong>الكمية:</strong> ${order.qty || 1}</p>
    ${order.target ? `<p><strong>المستلم:</strong> ${order.target}</p>` : ""}
    <p><strong>المبلغ:</strong> ${formatStoreAmount(order.price)}</p>
    <p><strong>الحالة:</strong> <span style="color:#10b981;font-weight:700;">${order.status}</span></p>
    <div style="margin-top:8px;padding:10px;background:#0c1527;border:1px solid rgba(56,189,248,0.25);border-radius:10px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
        <strong>رد المورد:</strong>
        ${order.supplierReply ? `<button type="button" onclick="copyOrderSupplierReplyText('${safeId}')" style="background:#0284c7;color:#fff;border:none;padding:3px 9px;border-radius:6px;font-size:0.72rem;cursor:pointer;">نسخ</button>` : ""}
      </div>
      <div style="color:#e2e8f0;font-size:0.86rem;">${order.supplierReply || "بانتظار رد المورد..."}</div>
    </div>
    <p style="margin-top:8px;"><strong>رقم المورد:</strong> <span dir="ltr">${order.supplierOrderId || order.id}</span></p>
    <p style="font-size:0.78rem;color:#f59e0b;margin-top:10px;">⏳ يُحذف تلقائياً من السجل بعد: ${remainingHrs} ساعة</p>
  </div><button onclick="openFeatureModal('orders')" class="btn-send-deposit">رجوع</button>`;
}

async function showOrderDetailsModal(orderId) {
  let order = cleanupExpiredOrders24h().find(o => String(o.id) === String(orderId));
  if (!order) return;
  const modal = document.getElementById("feature-modal"), titleEl = document.getElementById("feature-modal-title"), bodyEl = document.getElementById("feature-modal-body");
  if (!modal || !titleEl || !bodyEl) return;

  titleEl.innerText = "تفاصيل الطلب";
  bodyEl.innerHTML = renderOrderDetailsHTML(order);
  modal.classList.remove("hidden");
  modal.style.setProperty("display", "flex", "important");
  modal.style.setProperty("visibility", "visible", "important");
  modal.style.setProperty("opacity", "1", "important");
  modal.style.setProperty("pointer-events", "auto", "important");
  modal.style.setProperty("z-index", "999999", "important");

  const updatedOrder = await refreshOrderStatusFromSupplier(orderId);
  if (updatedOrder && bodyEl) {
    bodyEl.innerHTML = renderOrderDetailsHTML(updatedOrder);
  }
}

async function openFeatureModal(type) {
  toggleSidebar(false);
  const users = safeGetDB("users", []);
  const currentUser = (Array.isArray(users) && users.length > 0 && users[0].name !== "زائر") ? users[0] : null;
  if (currentUser && isSessionUserBanned(currentUser)) {
    alert(STORE_BAN_MESSAGE);
    return;
  }

  const modal = document.getElementById("feature-modal"), titleEl = document.getElementById("feature-modal-title"), bodyEl = document.getElementById("feature-modal-body");
  if (!modal || !titleEl || !bodyEl) return;

  if (type === "orders") {
    titleEl.innerText = "سجل الطلبات اليومية (24 ساعة)";
    const renderOrdersBox = () => {
      const stats = getUserDailyOrdersStats(currentUser);
      const orders = stats.userOrders;
      bodyEl.innerHTML = `
        <div style="background:#0c1527;border:1px solid rgba(56,189,248,0.3);padding:12px;border-radius:14px;margin-bottom:12px;display:flex;justify-content:space-around;text-align:center;">
          <div><div style="font-size:0.75rem;color:#94a3b8;">طلباتك اليوم</div><strong style="font-size:1.15rem;color:#38bdf8;">${stats.count} طلب</strong></div>
          <div><div style="font-size:0.75rem;color:#94a3b8;">إجمالي اليوم</div><strong style="font-size:1.05rem;color:#10b981;">${formatStoreAmount(stats.totalUSD)}</strong></div>
        </div>
      ` + (orders.length ? orders.map(o => `
        <div style="background:#0f172a;padding:12px;border-radius:12px;margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;"><strong>${o.packageName} (×${o.qty || 1})</strong><span style="color:#38bdf8;">${formatStoreAmount(o.price)}</span></div>
          <div style="font-size:0.78rem;color:#94a3b8;margin-top:4px;">${o.target ? `المستلم: ${o.target} | ` : ""}${o.status}</div>
          ${o.supplierReply ? `<div style="font-size:0.78rem;color:#10b981;margin-top:4px;">الرد: ${o.supplierReply}</div>` : ""}
          <button onclick="showOrderDetailsModal('${o.id}')" style="margin-top:6px;background:#0284c7;border:none;color:#fff;padding:4px 10px;border-radius:6px;font-size:0.76rem;cursor:pointer;">التفاصيل</button>
        </div>
      `).join("") : `<p style="text-align:center;color:#94a3b8;padding:16px;">لا توجد طلبات حالياً.</p>`);
    };

    renderOrdersBox();
    modal.classList.remove("hidden");
    modal.style.setProperty("display", "flex", "important");
    modal.style.setProperty("visibility", "visible", "important");
    modal.style.setProperty("opacity", "1", "important");
    modal.style.setProperty("pointer-events", "auto", "important");
    modal.style.setProperty("z-index", "999999", "important");

    const latestStats = getUserDailyOrdersStats(currentUser);
    for (const o of latestStats.userOrders.slice(0, 5)) {
      await refreshOrderStatusFromSupplier(o.id);
    }
    renderOrdersBox();
    return;
  } else if (type === "notifications") {
    titleEl.innerText = "الإشعارات";
    bodyEl.innerHTML = `<div style="text-align:center;color:#94a3b8;padding:12px;">⏳ جاري تحميل الإشعارات...</div>`;
    modal.classList.remove("hidden");
    modal.style.setProperty("display", "flex", "important");
    modal.style.setProperty("visibility", "visible", "important");
    modal.style.setProperty("opacity", "1", "important");
    modal.style.setProperty("pointer-events", "auto", "important");
    modal.style.setProperty("z-index", "999999", "important");

    let allNotifs = safeGetDB("user_notifications", []);
    if (!Array.isArray(allNotifs)) allNotifs = [];

    try {
      const res = await fetch(`${SUPPLIER_WORKER_URL}/?action=notifications&_t=${Date.now()}`, {
        method: "GET",
        cache: "no-store"
      });
      if (res.ok) {
        const data = await res.json();
        const remoteList = Array.isArray(data?.notifications)
          ? data.notifications
          : (Array.isArray(data?.user_notifications) ? data.user_notifications : []);
        if (remoteList.length) {
          const map = new Map();
          [...allNotifs, ...remoteList].forEach(item => {
            if (item && typeof item === "object") {
              const key = String(item.id || `${item.userName || ""}_${item.date || ""}_${item.title || ""}`);
              map.set(key, { ...(map.get(key) || {}), ...item });
            }
          });
          allNotifs = Array.from(map.values());
          safeSetDB("user_notifications", allNotifs);
        }
      }
    } catch (e) {}

    const myNotifs = currentUser ? allNotifs.filter(n => isNotificationForUser(n, currentUser)) : [];

    let updated = false;
    allNotifs.forEach(n => {
      if (isNotificationForUser(n, currentUser) && !n.read) {
        n.read = true;
        updated = true;
      }
    });
    if (updated) safeSetDB("user_notifications", allNotifs);

    bodyEl.innerHTML = myNotifs.length
      ? myNotifs.map(n => `
          <div style="background:#0f172a;border:1px solid rgba(56,189,248,0.25);padding:12px;border-radius:12px;margin-bottom:8px;">
            <strong style="color:#10b981;font-size:0.9rem;">${n.title}</strong>
            <p style="font-size:0.82rem;margin-top:4px;color:#e2e8f0;line-height:1.5;">${n.message}</p>
            ${n.date ? `<div style="font-size:0.7rem;color:#94a3b8;margin-top:6px;">${n.date}</div>` : ""}
          </div>
        `).join("")
      : `<div style="background:#0f172a;padding:12px;border-radius:12px;font-size:0.84rem;color:#94a3b8;text-align:center;">لا توجد إشعارات حالياً.</div>`;
    return;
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
  modal.style.setProperty("display", "flex", "important");
  modal.style.setProperty("visibility", "visible", "important");
  modal.style.setProperty("opacity", "1", "important");
  modal.style.setProperty("pointer-events", "auto", "important");
  modal.style.setProperty("z-index", "999999", "important");
}

function closeFeatureModal() {
  const modal = document.getElementById("feature-modal");
  if (!modal) return;
  modal.classList.add("hidden");
  modal.style.setProperty("display", "none", "important");
}

function checkMaintenanceGate() {
  const modal = document.getElementById("maintenance-modal");
  const users = safeGetDB("users", []);
  if (modal) modal.classList.toggle("hidden", !(safeGetDB("maintenance_mode", false) && !isCurrentUserAdmin(users[0])));
}

function loadSiteSettings() {
  const def = ["https://images.unsplash.com/photo-1614680376593-902f749f7ffc?auto=format&fit=crop&w=600&q=80"];
  const s = safeGetDB("site_settings", { name: "Mohannad kard", logo: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=100&q=80", banners: def, whatsapp: "0957455972" }) || {};
  if (document.getElementById("site-logo") && s.logo) document.getElementById("site-logo").src = s.logo;
  if (document.getElementById("site-title")) document.getElementById("site-title").innerText = s.name || s.siteName || "Mohannad kard";
  const banners = (Array.isArray(s.banners) && s.banners.filter(Boolean).length) ? s.banners.filter(Boolean) : def;
  const imgEl = document.getElementById("main-banner-img");
  if (imgEl) imgEl.src = banners[0];

  const waNum = getAdminWhatsAppNumber();
  const drawerWa = document.getElementById("drawer-whatsapp-link");
  if (drawerWa) drawerWa.href = `https://wa.me/${waNum}`;
  const maintWa = document.getElementById("maintenance-whatsapp-link");
  if (maintWa) maintWa.href = `https://wa.me/${waNum}?text=${encodeURIComponent("مرحباً، أستفسر عن موعد انتهاء صيانة المتجر")}`;
}

function handleBannerClick() {
  const channelUrl = safeGetDB("whatsapp_channel_link", "") || (safeGetDB("site_settings", {})?.whatsappChannel || "");
  if (channelUrl && channelUrl.startsWith("http")) window.open(channelUrl, "_blank");
}

function promptChangeUserAvatar() {
  const users = safeGetDB("users", []);
  const url = prompt("ضع رابط صورتك الشخصية:");
  if (url && users[0]) { users[0].avatar = url.trim(); safeSetDB("users", users); updateUserUI(); }
}
```[span_2](start_span)[span_2](end_span)

---

### الجزء 2 من 2 (`store.js` كاملاً):

```javascript
// --- store.js (الجزء 2/2: الإيداع، الأقسام مع الوصف، الطلبات، المزامنة، والبانر المتحرك، ومزامنة التسعير، وشارة الإشعارات، وشاشة الدخول) ---

function openDepositModal() {
  toggleSidebar(false);
  const users = safeGetDB("users", []);
  if (!users[0] || !users[0].name || users[0].name === "زائر") { if (typeof openAuthModal === "function") openAuthModal(); return; }
  if (isSessionUserBanned(users[0])) { alert(STORE_BAN_MESSAGE); return; }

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
  const rate = (activeDepositMethod && Number(activeDepositMethod.rate) > 1) ? Number(activeDepositMethod.rate) : getActiveExchangeRate();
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
  if (!currentUser.name || currentUser.name === "زائر") { if (typeof openAuthModal === "function") openAuthModal(); return; }
  if (isSessionUserBanned(currentUser)) { alert(STORE_BAN_MESSAGE); return; }

  const v = parseFloat(document.getElementById("deposit-input-val").value) || 0;
  const sender = document.getElementById("deposit-sender-info").value.trim();
  const note = (document.getElementById("deposit-note")?.value || "").trim();
  const rate = (activeDepositMethod && Number(activeDepositMethod.rate) > 1) ? Number(activeDepositMethod.rate) : getActiveExchangeRate();
  const amountUSD = currentDepositCurrency === "USD" ? v : Number((v / rate).toFixed(3));
  const methodName = activeDepositMethod?.name || "شام كاش";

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
  };

  const reqs = safeGetDB("deposit_requests", []);
  reqs.unshift(newDepositItem);
  safeSetDB("deposit_requests", reqs);

  try {
    await fetch(SUPPLIER_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "deposit_request",
        request: newDepositItem
      })
    });
  } catch (err) {}

  if (typeof renderDepositRequests === "function") {
    renderDepositRequests();
  }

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
  const cats = safeGetDB("categories", []);
  const q = (filterText || "").trim().toLowerCase();
  const mainCats = (Array.isArray(cats) ? cats : []).filter(c => c && !c.parentId && c.name && c.name.toLowerCase().includes(q));
  container.innerHTML = "";
  const defImg = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=300&q=80";
  mainCats.forEach(cat => {
    const item = document.createElement("div");
    item.className = "cat-app-item";
    item.onclick = () => openCategory(cat.id, cat.name, cat.image, null);
    const imgSrc = (cat.image && cat.image.trim().length > 10) ? cat.image : defImg;
    item.innerHTML = `<div class="cat-app-avatar"><img src="${imgSrc}" alt="${cat.name}" onerror="this.src='${defImg}'"></div><span class="cat-app-label">${cat.name}</span>`;
    container.appendChild(item);
  });
}

function filterCategories() { renderCategories(document.getElementById("category-search")?.value.trim() || ""); }

function openCategory(catId, catName, catImage, parentInfo = null) {
  const users = safeGetDB("users", []);
  if (!users[0] || !users[0].name || users[0].name === "زائر") { if (typeof openAuthModal === "function") openAuthModal(); return; }
  if (isSessionUserBanned(users[0])) { alert(STORE_BAN_MESSAGE); return; }

  currentParentCategory = parentInfo;
  document.getElementById("categories-container")?.classList.add("hidden");
  document.querySelector(".search-pill-box")?.classList.add("hidden");
  document.getElementById("products-view")?.classList.remove("hidden");
  document.getElementById("current-category-title").innerText = catName;
  const container = document.getElementById("products-container");
  const defImg = (catImage && catImage.trim().length > 10) ? catImage : "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=300&q=80";

  const allCats = safeGetDB("categories", []);
  const matchedCat = Array.isArray(allCats) ? allCats.find(c => String(c.id) === String(catId)) : null;
  const catDescText = String(matchedCat?.desc || "").trim();
  const catDescHTML = catDescText
    ? `<p style="color:#cbd5e1;font-size:0.84rem;line-height:1.7;margin:-6px 0 14px;background:#0c1527;border:1px solid rgba(56,189,248,0.22);padding:10px 12px;border-radius:12px;">${catDescText}</p>`
    : "";

  const subs = (Array.isArray(allCats) ? allCats : []).filter(c => c.parentId === catId);
  if (subs.length > 0) {
    container.className = "categories-app-grid";
    container.innerHTML = (catDescText ? `<div style="grid-column:1 / -1;">${catDescHTML}</div>` : "") +
      subs.map(s => `<div class="cat-app-item" onclick="openCategory('${s.id}','${s.name.replace(/'/g, "\\'")}','${s.image || defImg}',{id:'${catId}',name:'${catName.replace(/'/g, "\\'")}',image:'${defImg}'})"><div class="cat-app-avatar"><img src="${s.image || defImg}"></div><span class="cat-app-label">${s.name}</span></div>`).join("");
    return;
  }

  const catProducts = (safeGetDB("products", []) || []).filter(p => p.categoryId === catId);
  if (!catProducts.length) {
    container.className = "service-order-wrapper";
    container.innerHTML = `${catDescHTML}<div style="text-align:center;padding:24px;"><p style="color:#94a3b8;margin-bottom:12px;">لا توجد خدمات أو باقات في هذا القسم حالياً.</p><button class="btn-back-pill" onclick="backToCategories()">رجوع</button></div>`;
    return;
  }

  const isBal = isBalanceSection(catName);
  const tiers = getBalanceTiersForCategory(catName);
  const hasTiers = tiers.length > 0;

  let opts = `<option value="" disabled selected>اختر الباقة أو الخدمة</option>`;
  catProducts.forEach((p, idx) => {
    const unitUSD = calculateProductFinalPrice(p);
    const selectedAttr = (isBal && idx === 0) ? "selected" : "";
    opts += `<option value="${p.id}" data-price="${unitUSD}" ${selectedAttr}>${p.name} (${formatStoreAmount(unitUSD)})</option>`;
  });

  if (!isBal) {
    container.className = "service-order-wrapper";
    container.innerHTML = `<div class="service-top-card"><div class="service-logo-box"><img src="${defImg}"></div><h2 class="service-title-text">${catName}</h2></div>
      ${catDescHTML}
      <form class="service-order-form" onsubmit="handleServiceOrder(event,'${catId}','${catName.replace(/'/g, "\\'")}')">
        <div class="field-block"><label class="field-label">المعرف (ID) أو الرابط أو الحساب</label><input type="text" id="srv-target-input" class="field-input" placeholder="أدخل المعرف أو الرابط المطلوب" required dir="ltr"></div>
        <div class="field-block"><label class="field-label">اختر الباقة / الخدمة</label><select id="srv-package-select" class="field-select" required onchange="onPackageSelectChange()">${opts}</select></div>
        <div class="field-block"><label class="field-label">الكمية</label><input type="number" id="srv-qty-input" class="field-input" min="1" step="1" value="1" oninput="onPackageSelectChange()" dir="ltr"></div>
        <div class="order-summary-bar"><span>السعر المطلوب:</span><strong id="srv-price-display" style="color:var(--accent-cyan);font-size:1.1rem;">${formatStoreAmount(0)}</strong></div>
        <button type="submit" id="btn-submit-service-order" class="btn-confirm-order"><i class="fa-solid fa-paper-plane"></i> تأكيد الطلب والشحن الفوري</button>
      </form>`;
    onPackageSelectChange();
    return;
  }

  const tierSelectHTML = hasTiers ? `
    <div class="field-block">
      <label class="field-label">اختر باقة الرصيد</label>
      <select id="srv-balance-tier-select" class="field-select" onchange="onPackageSelectChange()">
        ${tiers.map((t, idx) => `<option value="${t}" ${idx === 0 ? "selected" : ""}>${t}</option>`).join("")}
      </select>
    </div>
  ` : "";

  container.className = "service-order-wrapper";
  container.innerHTML = `<div class="service-top-card"><div class="service-logo-box"><img src="${defImg}"></div><h2 class="service-title-text">${catName}</h2></div>
    ${catDescHTML}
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
    </form>`;

  onPackageSelectChange();
}

function onPackageSelectChange() {
  const select = document.getElementById("srv-package-select");
  const display = document.getElementById("srv-price-display");
  const usdPill = document.getElementById("srv-price-usd-pill");
  const sypPill = document.getElementById("srv-price-syp-pill");
  const qtyInput = document.getElementById("srv-qty-input");
  const qty = qtyInput ? Math.max(1, parseFloat(qtyInput.value || "1") || 1) : 1;
  const tierEl = document.getElementById("srv-balance-tier-select");
  const tierVal = tierEl ? Math.max(0.01, parseFloat(tierEl.value || "1") || 1) : 1;

  if (!select) return;
  const opt = select.options[select.selectedIndex];
  const allProducts = safeGetDB("products", []) || [];
  const matchedProduct = opt && opt.value ? allProducts.find(p => String(p.id) === String(opt.value)) : null;
  const baseUnitUSD = matchedProduct
    ? calculateProductFinalPrice(matchedProduct)
    : (opt && opt.dataset.price ? parseFloat(opt.dataset.price) : 0);

  const totalUSD = tierEl ? (baseUnitUSD * tierVal * qty) : (baseUnitUSD * qty);
  const activeRate = getActiveExchangeRate();

  if (display) display.innerText = formatStoreAmount(totalUSD);
  if (usdPill) usdPill.innerText = `$ ${totalUSD.toFixed(3)}`;
  if (sypPill) sypPill.innerText = `${(totalUSD * activeRate).toFixed(2)} SYP`;
}

async function handleServiceOrder(e, catId, catName) {
  e.preventDefault();
  const users = safeGetDB("users", []);
  if (!users[0] || !users[0].name || users[0].name === "زائر") { if (typeof openAuthModal === "function") openAuthModal(); return; }

  let bannedNow = isSessionUserBanned(users[0]);
  if (!bannedNow && typeof window.checkRemoteBanStatus === "function") {
    bannedNow = await window.checkRemoteBanStatus(users[0]);
  }
  if (bannedNow) {
    alert(STORE_BAN_MESSAGE);
    return;
  }

  const isBal = isBalanceSection(catName);
  const prodId = document.getElementById("srv-package-select")?.value;
  const allProducts = safeGetDB("products", []) || [];
  const product = allProducts.find(p => p.id === prodId) || (isBal ? allProducts.find(p => p.categoryId === catId) : null);
  if (!product) return;

  const rawTarget = (document.getElementById("srv-target-input")?.value || "").trim();
  const qtyInput = document.getElementById("srv-qty-input");
  const orderQty = isBal ? 1 : Math.max(1, parseFloat(qtyInput?.value || "1") || 1);
  const tierEl = document.getElementById("srv-balance-tier-select");
  const tierVal = tierEl ? Math.max(0.01, parseFloat(tierEl.value || "1") || 1) : 1;
  const totalPrice = Number((calculateProductFinalPrice(product) * (tierEl ? tierVal : 1) * orderQty).toFixed(3));

  if ((users[0].balanceUSD || 0) < totalPrice) {
    alert("⚠️ رصيدك لا يكفي لإتمام الطلب.");
    return;
  }

  const btn = document.getElementById("btn-submit-service-order");
  if (btn) { btn.disabled = true; btn.innerText = "جاري الإرسال..."; }

  const supCfg = getActiveSupplierConfig(product);
  const supId = (product.supplierId || "").trim();
  const uuid = generateUUIDv4();
  let supOrderId = uuid;
  let orderStatus = "تم الإرسال ✓";
  let supplierReply = "";
  const apiQty = tierEl ? Number((tierVal * orderQty).toFixed(2)) : orderQty;

  if (supId && supCfg.token) {
    try {
      let res;
      if (supCfg.type === "smm_panel") {
        const u = `${supCfg.orderUrl}?key=${encodeURIComponent(supCfg.token)}&action=add&service=${encodeURIComponent(supId)}&quantity=${encodeURIComponent(apiQty)}&link=${encodeURIComponent(rawTarget)}`;
        res = await fetch(`${SUPPLIER_WORKER_URL}?url=${encodeURIComponent(u)}&token=${encodeURIComponent(supCfg.token)}`);
      } else {
        const u = `${supCfg.orderUrl}/${encodeURIComponent(supId)}/params?qty=${encodeURIComponent(apiQty)}&playerId=${encodeURIComponent(rawTarget)}&order_uuid=${encodeURIComponent(uuid)}`;
        res = await fetch(`${SUPPLIER_WORKER_URL}?url=${encodeURIComponent(u)}&token=${encodeURIComponent(supCfg.token)}`);
      }
      const raw = await res.text();
      let result = {};
      try { result = JSON.parse(raw); } catch (err) {}
      if (result.order_id || result.id || result.order || result.data?.order_id) {
        supOrderId = result.data?.order_id || result.order_id || result.order || result.id || uuid;
        orderStatus = "تم الإرسال للمورد ✓";
      }
      supplierReply = extractValidSupplierReply(result);
    } catch (err) {}
  }

  users[0].balanceUSD = Number(((users[0].balanceUSD || 0) - totalPrice).toFixed(3));
  users[0].balance = users[0].balanceUSD;
  safeSetDB("users", users);

  try {
    fetch(SUPPLIER_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "set_user_balance",
        identifier: users[0].email || users[0].name,
        balanceUSD: users[0].balanceUSD
      })
    }).catch(() => {});
  } catch (e) {}

  const nowTs = Date.now();
  const orders = cleanupExpiredOrders24h();
  orders.unshift({
    id: "ord_" + nowTs,
    timestamp: nowTs,
    userName: users[0].name,
    userEmail: users[0].email || "",
    supplierId: supId,
    supplierOrderId: supOrderId,
    supplierReply,
    categoryName: catName,
    packageName: product.name,
    tier: tierEl ? tierEl.value : "",
    qty: orderQty,
    target: rawTarget,
    price: totalPrice,
    date: new Date(nowTs).toLocaleString("ar-SY"),
    status: orderStatus
  });
  safeSetDB("orders", orders);

  if (btn) { btn.disabled = false; btn.innerText = isBal ? "شراء" : "تأكيد الطلب والشحن الفوري"; }
  updateUserUI();
  alert("✅ تم إرسال الطلب بنجاح!");
  backToCategories();
}

function backToCategories() {
  if (currentParentCategory) { const p = curren// --- store.js (الجزء 2/2: الإيداع، الأقسام مع الوصف، الطلبات، المزامنة، والبانر المتحرك، ومزامنة التسعير، وشارة الإشعارات، وشاشة الدخول) ---

function openDepositModal() {
  toggleSidebar(false);
  const users = safeGetDB("users", []);
  if (!users[0] || !users[0].name || users[0].name === "زائر") { if (typeof openAuthModal === "function") openAuthModal(); return; }
  if (isSessionUserBanned(users[0])) { alert(STORE_BAN_MESSAGE); return; }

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
  const rate = (activeDepositMethod && Number(activeDepositMethod.rate) > 1) ? Number(activeDepositMethod.rate) : getActiveExchangeRate();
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
  if (!currentUser.name || currentUser.name === "زائر") { if (typeof openAuthModal === "function") openAuthModal(); return; }
  if (isSessionUserBanned(currentUser)) { alert(STORE_BAN_MESSAGE); return; }

  const v = parseFloat(document.getElementById("deposit-input-val").value) || 0;
  const sender = document.getElementById("deposit-sender-info").value.trim();
  const note = (document.getElementById("deposit-note")?.value || "").trim();
  const rate = (activeDepositMethod && Number(activeDepositMethod.rate) > 1) ? Number(activeDepositMethod.rate) : getActiveExchangeRate();
  const amountUSD = currentDepositCurrency === "USD" ? v : Number((v / rate).toFixed(3));
  const methodName = activeDepositMethod?.name || "شام كاش";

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
  };

  const reqs = safeGetDB("deposit_requests", []);
  reqs.unshift(newDepositItem);
  safeSetDB("deposit_requests", reqs);

  try {
    await fetch(SUPPLIER_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "deposit_request",
        request: newDepositItem
      })
    });
  } catch (err) {}

  if (typeof renderDepositRequests === "function") {
    renderDepositRequests();
  }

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
  const cats = safeGetDB("categories", []);
  const q = (filterText || "").trim().toLowerCase();
  const mainCats = (Array.isArray(cats) ? cats : []).filter(c => c && !c.parentId && c.name && c.name.toLowerCase().includes(q));
  container.innerHTML = "";
  const defImg = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=300&q=80";
  mainCats.forEach(cat => {
    const item = document.createElement("div");
    item.className = "cat-app-item";
    item.onclick = () => openCategory(cat.id, cat.name, cat.image, null);
    const imgSrc = (cat.image && cat.image.trim().length > 10) ? cat.image : defImg;
    item.innerHTML = `<div class="cat-app-avatar"><img src="${imgSrc}" alt="${cat.name}" onerror="this.src='${defImg}'"></div><span class="cat-app-label">${cat.name}</span>`;
    container.appendChild(item);
  });
}

function filterCategories() { renderCategories(document.getElementById("category-search")?.value.trim() || ""); }

function openCategory(catId, catName, catImage, parentInfo = null) {
  const users = safeGetDB("users", []);
  if (!users[0] || !users[0].name || users[0].name === "زائر") { if (typeof openAuthModal === "function") openAuthModal(); return; }
  if (isSessionUserBanned(users[0])) { alert(STORE_BAN_MESSAGE); return; }

  currentParentCategory = parentInfo;
  document.getElementById("categories-container")?.classList.add("hidden");
  document.querySelector(".search-pill-box")?.classList.add("hidden");
  document.getElementById("products-view")?.classList.remove("hidden");
  document.getElementById("current-category-title").innerText = catName;
  const container = document.getElementById("products-container");
  const defImg = (catImage && catImage.trim().length > 10) ? catImage : "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=300&q=80";

  const allCats = safeGetDB("categories", []);
  const matchedCat = Array.isArray(allCats) ? allCats.find(c => String(c.id) === String(catId)) : null;
  const catDescText = String(matchedCat?.desc || "").trim();
  const catDescHTML = catDescText
    ? `<p style="color:#cbd5e1;font-size:0.84rem;line-height:1.7;margin:-6px 0 14px;background:#0c1527;border:1px solid rgba(56,189,248,0.22);padding:10px 12px;border-radius:12px;">${catDescText}</p>`
    : "";

  const subs = (Array.isArray(allCats) ? allCats : []).filter(c => c.parentId === catId);
  if (subs.length > 0) {
    container.className = "categories-app-grid";
    container.innerHTML = (catDescText ? `<div style="grid-column:1 / -1;">${catDescHTML}</div>` : "") +
      subs.map(s => `<div class="cat-app-item" onclick="openCategory('${s.id}','${s.name.replace(/'/g, "\\'")}','${s.image || defImg}',{id:'${catId}',name:'${catName.replace(/'/g, "\\'")}',image:'${defImg}'})"><div class="cat-app-avatar"><img src="${s.image || defImg}"></div><span class="cat-app-label">${s.name}</span></div>`).join("");
    return;
  }

  const catProducts = (safeGetDB("products", []) || []).filter(p => p.categoryId === catId);
  if (!catProducts.length) {
    container.className = "service-order-wrapper";
    container.innerHTML = `${catDescHTML}<div style="text-align:center;padding:24px;"><p style="color:#94a3b8;margin-bottom:12px;">لا توجد خدمات أو باقات في هذا القسم حالياً.</p><button class="btn-back-pill" onclick="backToCategories()">رجوع</button></div>`;
    return;
  }

  const isBal = isBalanceSection(catName);
  const tiers = getBalanceTiersForCategory(catName);
  const hasTiers = tiers.length > 0;

  let opts = `<option value="" disabled selected>اختر الباقة أو الخدمة</option>`;
  catProducts.forEach((p, idx) => {
    const unitUSD = calculateProductFinalPrice(p);
    const selectedAttr = (isBal && idx === 0) ? "selected" : "";
    opts += `<option value="${p.id}" data-price="${unitUSD}" ${selectedAttr}>${p.name} (${formatStoreAmount(unitUSD)})</option>`;
  });

  if (!isBal) {
    container.className = "service-order-wrapper";
    container.innerHTML = `<div class="service-top-card"><div class="service-logo-box"><img src="${defImg}"></div><h2 class="service-title-text">${catName}</h2></div>
      ${catDescHTML}
      <form class="service-order-form" onsubmit="handleServiceOrder(event,'${catId}','${catName.replace(/'/g, "\\'")}')">
        <div class="field-block"><label class="field-label">المعرف (ID) أو الرابط أو الحساب</label><input type="text" id="srv-target-input" class="field-input" placeholder="أدخل المعرف أو الرابط المطلوب" required dir="ltr"></div>
        <div class="field-block"><label class="field-label">اختر الباقة / الخدمة</label><select id="srv-package-select" class="field-select" required onchange="onPackageSelectChange()">${opts}</select></div>
        <div class="field-block"><label class="field-label">الكمية</label><input type="number" id="srv-qty-input" class="field-input" min="1" step="1" value="1" oninput="onPackageSelectChange()" dir="ltr"></div>
        <div class="order-summary-bar"><span>السعر المطلوب:</span><strong id="srv-price-display" style="color:var(--accent-cyan);font-size:1.1rem;">${formatStoreAmount(0)}</strong></div>
        <button type="submit" id="btn-submit-service-order" class="btn-confirm-order"><i class="fa-solid fa-paper-plane"></i> تأكيد الطلب والشحن الفوري</button>
      </form>`;
    onPackageSelectChange();
    return;
  }

  const tierSelectHTML = hasTiers ? `
    <div class="field-block">
      <label class="field-label">اختر باقة الرصيد</label>
      <select id="srv-balance-tier-select" class="field-select" onchange="onPackageSelectChange()">
        ${tiers.map((t, idx) => `<option value="${t}" ${idx === 0 ? "selected" : ""}>${t}</option>`).join("")}
      </select>
    </div>
  ` : "";

  container.className = "service-order-wrapper";
  container.innerHTML = `<div class="service-top-card"><div class="service-logo-box"><img src="${defImg}"></div><h2 class="service-title-text">${catName}</h2></div>
    ${catDescHTML}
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
    </form>`;

  onPackageSelectChange();
}

function onPackageSelectChange() {
  const select = document.getElementById("srv-package-select");
  const display = document.getElementById("srv-price-display");
  const usdPill = document.getElementById("srv-price-usd-pill");
  const sypPill = document.getElementById("srv-price-syp-pill");
  const qtyInput = document.getElementById("srv-qty-input");
  const qty = qtyInput ? Math.max(1, parseFloat(qtyInput.value || "1") || 1) : 1;
  const tierEl = document.getElementById("srv-balance-tier-select");
  const tierVal = tierEl ? Math.max(0.01, parseFloat(tierEl.value || "1") || 1) : 1;

  if (!select) return;
  const opt = select.options[select.selectedIndex];
  const allProducts = safeGetDB("products", []) || [];
  const matchedProduct = opt && opt.value ? allProducts.find(p => String(p.id) === String(opt.value)) : null;
  const baseUnitUSD = matchedProduct
    ? calculateProductFinalPrice(matchedProduct)
    : (opt && opt.dataset.price ? parseFloat(opt.dataset.price) : 0);

  const totalUSD = tierEl ? (baseUnitUSD * tierVal * qty) : (baseUnitUSD * qty);
  const activeRate = getActiveExchangeRate();

  if (display) display.innerText = formatStoreAmount(totalUSD);
  if (usdPill) usdPill.innerText = `$ ${totalUSD.toFixed(3)}`;
  if (sypPill) sypPill.innerText = `${(totalUSD * activeRate).toFixed(2)} SYP`;
}

async function handleServiceOrder(e, catId, catName) {
  e.preventDefault();
  const users = safeGetDB("users", []);
  if (!users[0] || !users[0].name || users[0].name === "زائر") { if (typeof openAuthModal === "function") openAuthModal(); return; }

  let bannedNow = isSessionUserBanned(users[0]);
  if (!bannedNow && typeof window.checkRemoteBanStatus === "function") {
    bannedNow = await window.checkRemoteBanStatus(users[0]);
  }
  if (bannedNow) {
    alert(STORE_BAN_MESSAGE);
    return;
  }

  const isBal = isBalanceSection(catName);
  const prodId = document.getElementById("srv-package-select")?.value;
  const allProducts = safeGetDB("products", []) || [];
  const product = allProducts.find(p => p.id === prodId) || (isBal ? allProducts.find(p => p.categoryId === catId) : null);
  if (!product) return;

  const rawTarget = (document.getElementById("srv-target-input")?.value || "").trim();
  const qtyInput = document.getElementById("srv-qty-input");
  const orderQty = isBal ? 1 : Math.max(1, parseFloat(qtyInput?.value || "1") || 1);
  const tierEl = document.getElementById("srv-balance-tier-select");
  const tierVal = tierEl ? Math.max(0.01, parseFloat(tierEl.value || "1") || 1) : 1;
  const totalPrice = Number((calculateProductFinalPrice(product) * (tierEl ? tierVal : 1) * orderQty).toFixed(3));

  if ((users[0].balanceUSD || 0) < totalPrice) {
    alert("⚠️ رصيدك لا يكفي لإتمام الطلب.");
    return;
  }

  const btn = document.getElementById("btn-submit-service-order");
  if (btn) { btn.disabled = true; btn.innerText = "جاري الإرسال..."; }

  const supCfg = getActiveSupplierConfig(product);
  const supId = (product.supplierId || "").trim();
  const uuid = generateUUIDv4();
  let supOrderId = uuid;
  let orderStatus = "تم الإرسال ✓";
  let supplierReply = "";
  const apiQty = tierEl ? Number((tierVal * orderQty).toFixed(2)) : orderQty;

  if (supId && supCfg.token) {
    try {
      let res;
      if (supCfg.type === "smm_panel") {
        const u = `${supCfg.orderUrl}?key=${encodeURIComponent(supCfg.token)}&action=add&service=${encodeURIComponent(supId)}&quantity=${encodeURIComponent(apiQty)}&link=${encodeURIComponent(rawTarget)}`;
        res = await fetch(`${SUPPLIER_WORKER_URL}?url=${encodeURIComponent(u)}&token=${encodeURIComponent(supCfg.token)}`);
      } else {
        const u = `${supCfg.orderUrl}/${encodeURIComponent(supId)}/params?qty=${encodeURIComponent(apiQty)}&playerId=${encodeURIComponent(rawTarget)}&order_uuid=${encodeURIComponent(uuid)}`;
        res = await fetch(`${SUPPLIER_WORKER_URL}?url=${encodeURIComponent(u)}&token=${encodeURIComponent(supCfg.token)}`);
      }
      const raw = await res.text();
      let result = {};
      try { result = JSON.parse(raw); } catch (err) {}
      if (result.order_id || result.id || result.order || result.data?.order_id) {
        supOrderId = result.data?.order_id || result.order_id || result.order || result.id || uuid;
        orderStatus = "تم الإرسال للمورد ✓";
      }
      supplierReply = extractValidSupplierReply(result);
    } catch (err) {}
  }

  users[0].balanceUSD = Number(((users[0].balanceUSD || 0) - totalPrice).toFixed(3));
  users[0].balance = users[0].balanceUSD;
  safeSetDB("users", users);

  try {
    fetch(SUPPLIER_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "set_user_balance",
        identifier: users[0].email || users[0].name,
        balanceUSD: users[0].balanceUSD
      })
    }).catch(() => {});
  } catch (e) {}

  const nowTs = Date.now();
  const orders = cleanupExpiredOrders24h();
  orders.unshift({
    id: "ord_" + nowTs,
    timestamp: nowTs,
    userName: users[0].name,
    userEmail: users[0].email || "",
    supplierId: supId,
    supplierOrderId: supOrderId,
    supplierReply,
    categoryName: catName,
    packageName: product.name,
    tier: tierEl ? tierEl.value : "",
    qty: orderQty,
    target: rawTarget,
    price: totalPrice,
    date: new Date(nowTs).toLocaleString("ar-SY"),
    status: orderStatus
  });
  safeSetDB("orders", orders);

  if (btn) { btn.disabled = false; btn.innerText = isBal ? "شراء" : "تأكيد الطلب والشحن الفوري"; }
  updateUserUI();
  alert("✅ تم إرسال الطلب بنجاح!");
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
  const user = (Array.isArray(users) && users[0] && users[0].name !== "زائر")
    ? users[0]
    : { name: "زائر", email: "", balanceUSD: 0, role: "عضو", avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80" };
  const balUSD = Number(user.balanceUSD ?? user.balance ?? 0);
  const activeRate = getActiveExchangeRate();
  const balSYP = (balUSD * activeRate).toFixed(2);
  const hBal = document.getElementById("header-balance-usd");
  if (hBal) hBal.innerHTML = `${displayCurrency === "SYP" ? balSYP + " ل.س" : balUSD.toFixed(3) + " $"} <span onclick="toggleDisplayCurrency(event)" style="background:rgba(56,189,248,0.2);color:#38bdf8;padding:1px 6px;border-radius:8px;font-size:0.72rem;">⇄</span>`;
  const dBal = document.getElementById("drawer-balance-text");
  if (dBal) dBal.innerText = displayCurrency === "SYP" ? `${balSYP} ل.س` : `$ ${balUSD.toFixed(3)}`;
  if (document.getElementById("side-user-name")) document.getElementById("side-user-name").innerText = user.fullname || user.name || "زائر";
  if (document.getElementById("side-user-email")) document.getElementById("side-user-email").innerText = user.email || "";
  if (document.getElementById("side-user-rank")) document.getElementById("side-user-rank").innerText = user.role || "عضو";
  if (document.getElementById("header-user-rank")) document.getElementById("header-user-rank").innerText = user.role || "عضو";
  if (document.getElementById("drawer-avatar")) document.getElementById("drawer-avatar").src = user.avatar || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80";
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

(function syncStoreCatalogWithPrefix() {
  const WORKER_URL = SUPPLIER_WORKER_URL;
  const PREFIX = STORE_DB_PREFIX;
  let lastCatalogPush = 0;

  function writePrefixed(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) {}
  }

  async function sendCatalogToWorker(categories, products) {
    try {
      lastCatalogPush = Date.now();
      await fetch(WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "sync_catalog",
          categories: Array.isArray(categories) ? categories : [],
          products: Array.isArray(products) ? products : []
        })
      });
    } catch (e) {}
  }

  async function sendSettingsToWorker(settingsObj) {
    if (!settingsObj || typeof settingsObj !== "object") return;
    try {
      await fetch(WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "sync_settings",
          settings: settingsObj
        })
      });
    } catch (e) {}
  }

  if (typeof window.setDB === "function" && !window.__mkCatalogSetDB) {
    const origSetDB = window.setDB;
    window.__mkCatalogSetDB = true;
    window.setDB = function (key, val) {
      origSetDB.apply(this, arguments);
      if (key === "categories") {
        const prods = safeGetDB("products", []);
        sendCatalogToWorker(Array.isArray(val) ? val : [], Array.isArray(prods) ? prods : []);
      } else if (key === "products") {
        const cats = safeGetDB("categories", []);
        sendCatalogToWorker(Array.isArray(cats) ? cats : [], Array.isArray(val) ? val : []);
      } else if (key === "site_settings" && val && typeof val === "object") {
        sendSettingsToWorker(val);
      }
    };
  }

  window.pullCatalogAndSettingsFromWorker = async function () {
    if (Date.now() - lastCatalogPush < 1500) return;
    try {
      const res = await fetch(`${WORKER_URL}/?action=catalog&_t=${Date.now()}`, {
        method: "GET",
        cache: "no-store"
      });
      if (!res.ok) return;
      const data = await res.json();

      if (Array.isArray(data?.categories)) {
        writePrefixed("categories", data.categories);
      }
      if (Array.isArray(data?.products)) {
        writePrefixed("products", data.products);
      }

      const srcSettings = (data?.settings && typeof data.settings === "object") ? data.settings : data;
      if (srcSettings && typeof srcSettings === "object") {
        const curSettings = safeGetDB("site_settings", {}) || {};
        const nextSettings = { ...curSettings, ...srcSettings };
        if (Array.isArray(srcSettings.banners) && srcSettings.banners.length > 0) {
          nextSettings.banners = srcSettings.banners;
        }
        writePrefixed("site_settings", nextSettings);

        if (srcSettings.maintenance_mode !== undefined) {
          writePrefixed("maintenance_mode", Boolean(srcSettings.maintenance_mode));
        }
        if (srcSettings.global_profit_percent !== undefined) {
          writePrefixed("global_profit_percent", Number(srcSettings.global_profit_percent) || 0);
        }
        if (srcSettings.category_profit_percents && typeof srcSettings.category_profit_percents === "object") {
          writePrefixed("category_profit_percents", srcSettings.category_profit_percents);
        }
        if (srcSettings.global_wholesale_discount_percent !== undefined) {
          writePrefixed("global_wholesale_discount_percent", Number(srcSettings.global_wholesale_discount_percent) || 0);
        }
        if (srcSettings.global_deposit_rate !== undefined && Number(srcSettings.global_deposit_rate) > 0) {
          writePrefixed("global_deposit_rate", Number(srcSettings.global_deposit_rate));
        }

        if (typeof loadSiteSettings === "function") loadSiteSettings();
        if (typeof updateUserUI === "function") updateUserUI();
        if (typeof checkMaintenanceGate === "function") checkMaintenanceGate();
      }

      try {
        const uRes = await fetch(`${WORKER_URL}/?action=users&_t=${Date.now()}`, {
          method: "GET",
          cache: "no-store"
        });
        if (uRes.ok) {
          const uData = await uRes.json();
          if (Array.isArray(uData?.users) && uData.users.length) {
            const regObj = safeGetDB("cloud_users_registry", {}) || {};
            uData.users.forEach(ru => {
              if (!ru) return;
              const k = String(ru.email || ru.name || ru.id || "").toLowerCase().trim();
              if (k) regObj[k] = { ...(regObj[k] || {}), ...ru };
            });
            writePrefixed("cloud_users_registry", regObj);

            const localUsers = safeGetDB("users", []);
            if (Array.isArray(localUsers) && localUsers[0]) {
              const au = localUsers[0];
              const match = uData.users.find(ru =>
                (au.email && ru.email && String(ru.email).toLowerCase().trim() === String(au.email).toLowerCase().trim()) ||
                (au.name && ru.name && String(ru.name).toLowerCase().trim() === String(au.name).toLowerCase().trim())
              );
              if (match) {
                const bal = Number(match.balanceUSD ?? match.balance ?? au.balanceUSD ?? 0) || 0;
                localUsers[0] = { ...au, ...match, balanceUSD: bal, balance: bal };
                writePrefixed("users", localUsers);
                if (typeof updateUserUI === "function") updateUserUI();
              }
            }
          }
        }
      } catch (e) {}

      if (typeof onPackageSelectChange === "function") onPackageSelectChange();

      if (typeof renderCategories === "function") {
        const prodView = document.getElementById("products-view");
        if (!prodView || prodView.classList.contains("hidden")) {
          renderCategories(document.getElementById("category-search")?.value?.trim() || "");
        }
      }
    } catch (e) {}
  };

  window.resetCategoriesClean = async function () {
    try {
      localStorage.removeItem("categories");
      localStorage.removeItem(PREFIX + "categories");
    } catch (e) {}
    writePrefixed("categories", []);
    if (typeof renderCategories === "function") renderCategories("");
    await sendCatalogToWorker([], safeGetDB("products", []));
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(window.pullCatalogAndSettingsFromWorker, 200));
  } else {
    setTimeout(window.pullCatalogAndSettingsFromWorker, 200);
  }
})();

(function initDynamicBannerSlider() {
  let bannerTimer = null;
  let currentBannerIndex = 0;

  const DEFAULT_BANNERS = [
    "https://images.unsplash.com/photo-1614680376593-902f749f7ffc?auto=format&fit=crop&w=600&q=80"
  ];

  function getActiveBannersList() {
    try {
      const s = (typeof safeGetDB === "function")
        ? safeGetDB("site_settings", {})
        : JSON.parse(localStorage.getItem("mk_v2_site_settings") || localStorage.getItem("site_settings") || "{}");

      if (s && Array.isArray(s.banners)) {
        const clean = s.banners.map(x => String(x || "").trim()).filter(Boolean);
        if (clean.length > 0) return clean;
      }
    } catch (e) {}
    return DEFAULT_BANNERS;
  }

  function renderBannerDots(banners, activeIdx) {
    const dotsWrap = document.getElementById("main-banner-dots");
    if (!dotsWrap) return;

    if (banners.length <= 1) {
      dotsWrap.innerHTML = `<span class="b-dot active"></span>`;
      return;
    }

    dotsWrap.innerHTML = banners.map((_, i) => `
      <span class="b-dot ${i === activeIdx ? "active" : ""}" onclick="window.setBannerSlide(${i}, event)" style="cursor:pointer;"></span>
    `).join("");
  }

  function showBannerAt(index, animate = true) {
    const banners = getActiveBannersList();
    if (!banners.length) return;

    currentBannerIndex = ((index % banners.length) + banners.length) % banners.length;
    const imgEl = document.getElementById("main-banner-img");
    if (!imgEl) return;

    const nextSrc = banners[currentBannerIndex];
    renderBannerDots(banners, currentBannerIndex);

    if (!animate || imgEl.src === nextSrc) {
      imgEl.src = nextSrc;
      imgEl.style.opacity = "1";
      return;
    }

    imgEl.style.opacity = "0.25";
    setTimeout(() => {
      imgEl.src = nextSrc;
      imgEl.style.opacity = "1";
    }, 180);
  }

  window.setBannerSlide = function (index, ev = null) {
    if (ev) ev.stopPropagation();
    showBannerAt(index, true);
    restartBannerAutoplay();
  };

  function restartBannerAutoplay() {
    if (bannerTimer) {
      clearInterval(bannerTimer);
      bannerTimer = null;
    }
    const banners = getActiveBannersList();
    if (banners.length <= 1) return;

    bannerTimer = setInterval(() => {
      const latestBanners = getActiveBannersList();
      if (latestBanners.length <= 1) return;
      showBannerAt(currentBannerIndex + 1, true);
    }, 3500);
  }

  window.startBannerSlider = function () {
    currentBannerIndex = 0;
    showBannerAt(0, false);
    restartBannerAutoplay();
  };

  if (typeof window.loadSiteSettings === "function" && !window.__mkBannerWrapped) {
    const origLoadSettings = window.loadSiteSettings;
    window.__mkBannerWrapped = true;
    window.loadSiteSettings = function (...args) {
      const res = origLoadSettings.apply(this, args);
      window.startBannerSlider();
      return res;
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(window.startBannerSlider, 200));
  } else {
    setTimeout(window.startBannerSlider, 200);
  }
})();

(function syncPricingChangesInStore() {
  const WORKER_URL = SUPPLIER_WORKER_URL;
  const pricingKeys = [
    "global_profit_percent",
    "category_profit_percents",
    "global_wholesale_discount_percent",
    "global_deposit_rate"
  ];

  if (typeof window.setDB === "function" && !window.__mkPricingSetDB) {
    const origSetDB = window.setDB;
    window.__mkPricingSetDB = true;
    window.setDB = function (key, val) {
      origSetDB.apply(this, arguments);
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
                global_wholesale_discount_percent: Number(safeGetDB("global_wholesale_discount_percent", 0) || 0),
                global_deposit_rate: Number(safeGetDB("global_deposit_rate", STORE_EXCHANGE_RATE) || STORE_EXCHANGE_RATE)
              }
            })
          }).catch(() => {});
        } catch (e) {}
      }
    };
  }
})();

function updateNotificationsBadgeUI() {
  const users = safeGetDB("users", []);
  const currentUser = (Array.isArray(users) && users.length > 0 && users[0].name !== "زائر") ? users[0] : null;
  const allNotifs = safeGetDB("user_notifications", []);
  const unreadCount = (currentUser && Array.isArray(allNotifs))
    ? allNotifs.filter(n => isNotificationForUser(n, currentUser) && !n.read).length
    : 0;

  const notifButtons = document.querySelectorAll('.bottom-tab-btn[onclick*="notifications"]');
  notifButtons.forEach(btn => {
    let badge = btn.querySelector(".notif-badge-dot");
    if (unreadCount > 0) {
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "notif-badge-dot";
        btn.appendChild(badge);
      }
      badge.innerText = unreadCount > 99 ? "99+" : String(unreadCount);
    } else if (badge) {
      badge.remove();
    }
  });
}

async function syncNotificationsAndBadgeFromWorker() {
  const users = safeGetDB("users", []);
  const currentUser = (Array.isArray(users) && users.length > 0 && users[0].name !== "زائر") ? users[0] : null;
  if (!currentUser) {
    updateNotificationsBadgeUI();
    return;
  }

  let localNotifs = safeGetDB("user_notifications", []);
  if (!Array.isArray(localNotifs)) localNotifs = [];

  try {
    const res = await fetch(`${SUPPLIER_WORKER_URL}/?action=notifications&_t=${Date.now()}`, {
      method: "GET",
      cache: "no-store"
    });
    if (res.ok) {
      const data = await res.json();
      const remoteList = Array.isArray(data?.notifications)
        ? data.notifications
        : (Array.isArray(data?.user_notifications) ? data.user_notifications : []);
      if (remoteList.length) {
        const readMap = new Map();
        localNotifs.forEach(item => {
          if (item && item.id) readMap.set(String(item.id), Boolean(item.read));
        });

        const mergedMap = new Map();
        [...localNotifs, ...remoteList].forEach(item => {
          if (item && typeof item === "object") {
            const key = String(item.id || `${item.userName || ""}_${item.date || ""}_${item.title || ""}`);
            const prevRead = readMap.has(String(item.id)) ? readMap.get(String(item.id)) : Boolean(item.read);
            mergedMap.set(key, { ...(mergedMap.get(key) || {}), ...item, read: prevRead });
          }
        });
        safeSetDB("user_notifications", Array.from(mergedMap.values()));
      }
    }
  } catch (e) {}

  updateNotificationsBadgeUI();
}

document.addEventListener("DOMContentLoaded", () => {
  try { cleanupExpiredOrders24h(); } catch (e) {}
  try { loadSiteSettings(); } catch (e) {}
  try { renderCategories(); } catch (e) {}
  try { updateUserUI(); } catch (e) {}
  try { initSavedTheme(); } catch (e) {}
  try { checkIncomingNotifications(); } catch (e) {}
  if (typeof checkMaintenanceGate === "function") checkMaintenanceGate();
  if (typeof checkAuthGate === "function") checkAuthGate();
  setTimeout(syncNotificationsAndBadgeFromWorker, 600);
  setInterval(syncNotificationsAndBadgeFromWorker, 20000);
});

if (typeof window.openFeatureModal === "function" && !window.__mkNotifBadgeWrapped) {
  const origOpenFeature = window.openFeatureModal;
  window.__mkNotifBadgeWrapped = true;
  window.openFeatureModal = async function (type) {
    const res = await origOpenFeature.apply(this, arguments);
    if (type === "notifications") {
      setTimeout(updateNotificationsBadgeUI, 100);
    }
    return res;
  };
}

(function initSplashScreenController() {
  let splashDismissed = false;

  function syncSplashLogo() {
    const splashImg = document.getElementById("mk-splash-logo");
    const siteLogo = document.getElementById("site-logo");
    const s = (typeof safeGetDB === "function") ? (safeGetDB("site_settings", {}) || {}) : {};
    if (splashImg) {
      if (s.splashImage && String(s.splashImage).trim()) {
        splashImg.src = String(s.splashImage).trim();
      } else if (siteLogo && siteLogo.src) {
        splashImg.src = siteLogo.src;
      }
    }
    const titleEl = document.querySelector("#mk-splash-screen .mk-splash-title");
    const siteTitle = document.getElementById("site-title");
    if (titleEl && siteTitle && siteTitle.innerText.trim()) {
      titleEl.innerText = siteTitle.innerText.trim();
    }
  }

  function hideSplashScreen() {
    if (splashDismissed) return;
    splashDismissed = true;
    const splash = document.getElementById("mk-splash-screen");
    if (!splash) return;
    splash.style.opacity = "0";
    splash.style.visibility = "hidden";
    splash.style.pointerEvents = "none";
    setTimeout(() => {
      if (splash && splash.parentNode) {
        splash.remove();
      }
    }, 300);
  }

  syncSplashLogo();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      syncSplashLogo();
      setTimeout(hideSplashScreen, 2500);
    });
  } else {
    setTimeout(hideSplashScreen, 2500);
  }

  window.addEventListener("load", () => {
    syncSplashLogo();
    setTimeout(hideSplashScreen, 2000);
  });

  setTimeout(hideSplashScreen, 3500);
})();
