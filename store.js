// --- store.js (الجزء 1/2: الإعدادات، الإيداع، الأقسام، الرصيد MTN وسيرياتيل، والطلبات) ---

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

function getAdminWhatsAppNumber() {
  const s = safeGetDB("site_settings", {}) || {};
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
    ${order.tier ? `<p><strong>الفئة / الباقة:</strong> ${order.tier}</p>` : ""}
    <p><strong>الكمية:</strong> ${order.qty || 1}</p>
    ${order.target ? `<p><strong>المستلم:</strong> ${order.target}</p>` : ""}
    <p><strong>المبلغ:</strong> ${formatStoreAmount(order.price)}</p>
    <p><strong>الحالة:</strong> ${order.status}</p>
    <p><strong>رقم المورد:</strong> ${order.supplierOrderId || order.id}</p>
    <p style="font-size:0.78rem;color:#f59e0b;margin-top:10px;">⏳ يُحذف تلقائياً من السجل بعد: ${remainingHrs} ساعة</p>
  </div><button onclick="openFeatureModal('orders')" class="btn-send-deposit">رجوع</button>`;
  modal.classList.remove("hidden");
}

function openFeatureModal(type) {
  toggleSidebar(false);
  const modal = document.getElementById("feature-modal"), titleEl = document.getElementById("feature-modal-title"), bodyEl = document.getElementById("feature-modal-body");
  if (!modal || !titleEl || !bodyEl) return;
  const users = safeGetDB("users", []);
  const currentUser = (Array.isArray(users) && users.length > 0 && users[0].name !== "زائر") ? users[0] : null;

  if (type === "orders") {
    titleEl.innerText = "سجل الطلبات اليومية (24 ساعة)";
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
  currentParentCategory = parentInfo;
  document.getElementById("categories-container")?.classList.add("hidden");
  document.querySelector(".search-pill-box")?.classList.add("hidden");
  document.getElementById("products-view")?.classList.remove("hidden");
  document.getElementById("current-category-title").innerText = catName;
  const container = document.getElementById("products-container");
  const defImg = (catImage && catImage.trim().length > 10) ? catImage : "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=300&q=80";

  const allCats = safeGetDB("categories", []);
  const subs = (Array.isArray(allCats) ? allCats : []).filter(c => c.parentId === catId);
  if (subs.length > 0) {
    container.className = "categories-app-grid";
    container.innerHTML = subs.map(s => `<div class="cat-app-item" onclick="openCategory('${s.id}','${s.name.replace(/'/g, "\\'")}','${s.image || defImg}',{id:'${catId}',name:'${catName.replace(/'/g, "\\'")}',image:'${defImg}'})"><div class="cat-app-avatar"><img src="${s.image || defImg}"></div><span class="cat-app-label">${s.name}</span></div>`).join("");
    return;
  }

  const catProducts = (safeGetDB("products", []) || []).filter(p => p.categoryId === catId);
  if (!catProducts.length) {
    container.className = "service-order-wrapper";
    container.innerHTML = `<div style="text-align:center;padding:24px;"><p style="color:#94a3b8;margin-bottom:12px;">لا توجد خدمات أو باقات في هذا القسم حالياً.</p><button class="btn-back-pill" onclick="backToCategories()">رجوع</button></div>`;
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
        ${tiers.map((t, idx) => `<option value="${t}" ${idx === 0 ? "selected" : ""}>باقة ${t}</option>`).join("")}
      </select>
    </div>
  ` : "";

  container.className = "service-order-wrapper";
  container.innerHTML = `<div class="service-top-card"><div class="service-logo-box"><img src="${defImg}"></div><h2 class="service-title-text">${catName}</h2></div>
    <form class="service-order-form" onsubmit="handleServiceOrder(event,'${catId}','${catName.replace(/'/g, "\\'")}')">
      <div style="display:flex;justify-content:center;gap:12px;align-items:center;margin-bottom:14px;background:#0c1527;padding:10px;border-radius:14px;border:1px solid rgba(56,189,248,0.28);">
        <span id="srv-price-usd-pill" style="background:#0284c7;color:#fff;font-weight:800;padding:4px 12px;border-radius:999px;font-size:0.9rem;" dir="ltr">$ 0.000</span>
        <span id="srv-price-syp-pill" style="color:#38bdf8;font-weight:700;font-size:0.95rem;" dir="ltr">0.00 SYP</span>
      </div>
      <div class="field-block"><label class="field-label">ادخل رقم هاتفك</label><input type="tel" inputmode="numeric" id="srv-target-input" class="field-input" placeholder="09xxxxxxxx" required dir="ltr"></div>
      <div class="field-block"><label class="field-label">اختر الباقة / الخدمة</label><select id="srv-package-select" class="field-select" required onchange="onPackageSelectChange()">${opts}</select></div>
      ${tierSelectHTML}
      <div class="field-block"><label class="field-label">الكمية</label><input type="number" id="srv-qty-input" class="field-input" min="1" step="1" value="1" oninput="onPackageSelectChange()" dir="ltr"></div>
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
  const qty = Math.max(1, parseFloat(document.getElementById("srv-qty-input")?.value || "1") || 1);
  const tierEl = document.getElementById("srv-balance-tier-select");
  const tierVal = tierEl ? Math.max(0.01, parseFloat(tierEl.value || "1") || 1) : 1;

  if (!select) return;
  const opt = select.options[select.selectedIndex];
  const baseUnitUSD = opt && opt.dataset.price ? parseFloat(opt.dataset.price) : 0;
  const totalUSD = baseUnitUSD * tierVal * qty;

  if (display) display.innerText = formatStoreAmount(totalUSD);
  if (usdPill) usdPill.innerText = `$ ${totalUSD.toFixed(3)}`;
  if (sypPill) sypPill.innerText = `${(totalUSD * STORE_EXCHANGE_RATE).toFixed(2)} SYP`;
}
// --- store.js (الجزء 2/2: إتمام الطلب، مزامنة الكتالوج والإعلان، وأزرار إدارة المستخدمين) ---

async function handleServiceOrder(e, catId, catName) {
  e.preventDefault();
  const users = safeGetDB("users", []);
  if (!users[0] || !users[0].name || users[0].name === "زائر") { if (typeof openAuthModal === "function") openAuthModal(); return; }

  let bannedNow = Boolean(users[0].banned === true || users[0].isBanned === true);
  if (!bannedNow && typeof window.checkRemoteBanStatus === "function") {
    bannedNow = await window.checkRemoteBanStatus(users[0]);
  }
  if (bannedNow) {
    alert("تم تقييد حسابك من الإدارة");
    return;
  }

  const prodId = document.getElementById("srv-package-select")?.value;
  const allProducts = safeGetDB("products", []) || [];
  const product = allProducts.find(p => p.id === prodId);
  if (!product) return;

  const rawTarget = (document.getElementById("srv-target-input")?.value || "").trim();
  const orderQty = Math.max(1, parseFloat(document.getElementById("srv-qty-input")?.value || "1") || 1);
  const tierEl = document.getElementById("srv-balance-tier-select");
  const tierVal = tierEl ? Math.max(0.01, parseFloat(tierEl.value || "1") || 1) : 1;
  const totalPrice = Number((calculateProductFinalPrice(product) * tierVal * orderQty).toFixed(3));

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
    } catch (err) {}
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
    supplierOrderId: supOrderId,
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

  if (btn) { btn.disabled = false; btn.innerText = isBalanceSection(catName) ? "شراء" : "تأكيد الطلب والشحن الفوري"; }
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

// ==========================================
// مزامنة الأقسام والمنتجات والإعلان مع mk_v2_ و Cloudflare Worker
// ==========================================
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
      if (data?.settings && typeof data.settings === "object") {
        const curSettings = safeGetDB("site_settings", {}) || {};
        const nextSettings = { ...curSettings, ...data.settings };
        if (Array.isArray(data.settings.banners) && data.settings.banners.length > 0) {
          nextSettings.banners = data.settings.banners;
        }
        writePrefixed("site_settings", nextSettings);
        if (typeof loadSiteSettings === "function") loadSiteSettings();
      }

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

// ==========================================
// أزرار عرض البيانات + تغيير رصيد + حظر/فك حظر + حذف + مزامنة المستخدمين مع Worker
// ==========================================
(function attachUserAdminControlsAndBanGuardV3() {
  const ADMIN_WORKER_URL = SUPPLIER_WORKER_URL;
  let remoteUsersCache = [];

  function readLocalUsersList() {
    const u = safeGetDB("users", []);
    const list = Array.isArray(u) ? [...u] : [];
    try {
      const reg = safeGetDB("cloud_users_registry", {});
      if (reg && typeof reg === "object") {
        Object.values(reg).forEach(item => {
          if (!item || typeof item !== "object") return;
          const exists = list.some(x =>
            (item.email && x.email && String(item.email).toLowerCase() === String(x.email).toLowerCase()) ||
            (item.name && x.name && String(item.name).toLowerCase() === String(x.name).toLowerCase())
          );
          if (!exists) list.push(item);
        });
      }
    } catch (e) {}
    return list;
  }

  function mergeUsersLists(localArr, remoteArr) {
    const map = new Map();
    const put = (u) => {
      if (!u || typeof u !== "object") return;
      const k = String(u.email || u.id || u.name || "").toLowerCase().trim();
      if (!k) return;
      const prev = map.get(k) || {};
      map.set(k, { ...prev, ...u });
    };
    (Array.isArray(remoteArr) ? remoteArr : []).forEach(put);
    (Array.isArray(localArr) ? localArr : []).forEach(put);
    return Array.from(map.values());
  }

  function readCombinedUsers() {
    return mergeUsersLists(readLocalUsersList(), remoteUsersCache);
  }

  function writeUsersList(list) {
    safeSetDB("users", list);
  }

  async function refreshRemoteUsers() {
    try {
      const res = await fetch(`${ADMIN_WORKER_URL}/?action=users&_t=${Date.now()}`, {
        method: "GET",
        cache: "no-store"
      });
      if (!res.ok) return [];
      const data = await res.json();
      if (Array.isArray(data?.users)) {
        remoteUsersCache = data.users;
        return data.users;
      }
    } catch (e) {}
    return [];
  }

  window.checkRemoteBanStatus = async function (currentUser) {
    if (!currentUser) return false;
    const list = await refreshRemoteUsers();
    const targetEmail = String(currentUser.email || "").toLowerCase().trim();
    const targetName = String(currentUser.name || "").toLowerCase().trim();
    const found = list.find(u =>
      (targetEmail && u.email && String(u.email).toLowerCase().trim() === targetEmail) ||
      (targetName && u.name && String(u.name).toLowerCase().trim() === targetName)
    );
    if (!found) return Boolean(currentUser.banned || currentUser.isBanned);
    const isBanned = Boolean(found.banned === true || found.isBanned === true);
    const localUsers = safeGetDB("users", []);
    if (Array.isArray(localUsers) && localUsers[0]) {
      localUsers[0].banned = isBanned;
      localUsers[0].isBanned = isBanned;
      if (found.balanceUSD !== undefined) localUsers[0].balanceUSD = Number(found.balanceUSD);
      safeSetDB("users", localUsers);
      if (typeof updateUserUI === "function") updateUserUI();
    }
    return isBanned;
  };

  function findOrBuildUserByInfo(encodedKey, fallbackName = "", fallbackEmail = "") {
    const key = decodeURIComponent(encodedKey || "").toLowerCase().trim();
    const fName = decodeURIComponent(fallbackName || "").toLowerCase().trim();
    const fEmail = decodeURIComponent(fallbackEmail || "").toLowerCase().trim();
    const users = readCombinedUsers();

    const idx = users.findIndex(u => {
      if (!u) return false;
      const e = String(u.email || "").toLowerCase().trim();
      const n = String(u.name || "").toLowerCase().trim();
      const fn = String(u.fullname || "").toLowerCase().trim();
      const id = String(u.id || "").toLowerCase().trim();
      return (
        (key && ((e && e === key) || (n && n === key) || (fn && fn === key) || (id && id === key))) ||
        (fEmail && e && e === fEmail) ||
        (fName && ((n && n === fName) || (fn && fn === fName)))
      );
    });

    if (idx >= 0) return { users, idx, user: users[idx] };

    if (fEmail || fName || key) {
      const built = {
        id: "usr_" + Date.now(),
        name: decodeURIComponent(fallbackName || "") || decodeURIComponent(encodedKey || ""),
        fullname: decodeURIComponent(fallbackName || "") || decodeURIComponent(encodedKey || ""),
        email: decodeURIComponent(fallbackEmail || "") || (key.includes("@") ? decodeURIComponent(encodedKey || "") : ""),
        password: "",
        balanceUSD: 0,
        balance: 0,
        banned: false,
        isBanned: false
      };
      users.push(built);
      writeUsersList(users);
      return { users, idx: users.length - 1, user: built };
    }

    return { users, idx: -1, user: null };
  }

  async function postWorkerUserAction(payload) {
    try {
      const res = await fetch(ADMIN_WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (Array.isArray(data?.users)) {
        remoteUsersCache = data.users;
      }
      return data;
    } catch (e) {
      return null;
    }
  }

  window.isUserBannedNow = function (u) {
    const users = readCombinedUsers();
    const cur = u || (Array.isArray(users) ? users[0] : null);
    if (!cur) return false;
    return Boolean(cur.banned === true || cur.isBanned === true);
  };

  window.viewUserAccountDetails = async function (encodedKey, encName = "", encEmail = "") {
    await refreshRemoteUsers();
    const { user: u } = findOrBuildUserByInfo(encodedKey, encName, encEmail);
    if (!u) {
      alert("لم يتم العثور على بيانات الحساب.");
      return;
    }

    const modal = document.getElementById("feature-modal");
    const titleEl = document.getElementById("feature-modal-title");
    const bodyEl = document.getElementById("feature-modal-body");
    const isBanned = Boolean(u.banned || u.isBanned);
    const passVal = u.password || u.pass || "غير متوفرة";
    const balVal = Number(u.balanceUSD ?? u.balance ?? 0).toFixed(3);

    if (modal && titleEl && bodyEl) {
      titleEl.innerText = "بيانات الحساب";
      bodyEl.innerHTML = `
        <div style="background:#0f172a;padding:14px;border-radius:12px;line-height:1.9;">
          <p><strong>الاسم:</strong> ${u.fullname || u.name || "-"}</p>
          <p><strong>البريد الإلكتروني:</strong> <span dir="ltr">${u.email || "-"}</span></p>
          <p><strong>كلمة السر:</strong> <span dir="ltr" style="color:#38bdf8;">${passVal}</span></p>
          <p><strong>الرصيد:</strong> $${balVal}</p>
          <p><strong>الحالة:</strong> <span style="color:${isBanned ? "#ef4444" : "#10b981"};">${isBanned ? "محظور" : "نشط"}</span></p>
        </div>
      `;
      modal.classList.remove("hidden");
    } else {
      alert(
        `الاسم: ${u.fullname || u.name || "-"}\n` +
        `البريد الإلكتروني: ${u.email || "-"}\n` +
        `كلمة السر: ${passVal}\n` +
        `الرصيد: $${balVal}\n` +
        `الحالة: ${isBanned ? "محظور" : "نشط"}`
      );
    }
  };

  window.changeUserBalanceAdmin = async function (encodedKey, encName = "", encEmail = "") {
    await refreshRemoteUsers();
    const { users, idx, user: u } = findOrBuildUserByInfo(encodedKey, encName, encEmail);
    if (idx < 0 || !u) {
      alert("لم يتم العثور على بيانات الحساب.");
      return;
    }

    const currentBal = Number(u.balanceUSD ?? u.balance ?? 0);
    const input = prompt(`أدخل الرصيد الجديد بالدولار ($) للحساب (${u.name || u.email}):`, String(currentBal));
    if (input === null) return;
    const parsed = parseFloat(input);
    if (Number.isNaN(parsed)) {
      alert("يرجى إدخال رقم صحيح.");
      return;
    }

    const fixedBal = Number(parsed.toFixed(3));
    users[idx].balanceUSD = fixedBal;
    users[idx].balance = fixedBal;
    writeUsersList(users);

    await postWorkerUserAction({
      type: "set_user_balance",
      identifier: u.email || u.name || u.id,
      balanceUSD: fixedBal
    });

    if (typeof updateUserUI === "function") updateUserUI();
    enhanceAdminUsersListUI(true);
    alert(`✅ تم تحديث الرصيد إلى $${fixedBal.toFixed(3)}`);
  };

  window.toggleBanUserAdmin = async function (encodedKey, shouldBan, encName = "", encEmail = "") {
    await refreshRemoteUsers();
    const { users, idx, user: u } = findOrBuildUserByInfo(encodedKey, encName, encEmail);
    if (idx < 0 || !u) return;

    users[idx].banned = Boolean(shouldBan);
    users[idx].isBanned = Boolean(shouldBan);
    writeUsersList(users);

    await postWorkerUserAction({
      type: shouldBan ? "ban_user" : "unban_user",
      identifier: u.email || u.name || u.id
    });

    enhanceAdminUsersListUI(true);
    alert(shouldBan ? "✅ تم حظر المستخدم ولن يتمكن من الشراء حتى رفع الحظر." : "✅ تم رفع الحظر عن المستخدم.");
  };

  window.deleteUserAdmin = async function (encodedKey, encName = "", encEmail = "") {
    await refreshRemoteUsers();
    const { users, idx, user: u } = findOrBuildUserByInfo(encodedKey, encName, encEmail);
    if (idx < 0 || !u) return;

    if (!confirm(`هل أنت متأكد من حذف الحساب (${u.name || u.email})؟`)) return;

    const nextUsers = users.filter((_, i) => i !== idx);
    writeUsersList(nextUsers);

    await postWorkerUserAction({
      type: "delete_user",
      identifier: u.email || u.name || u.id
    });

    enhanceAdminUsersListUI(true);
    alert("✅ تم حذف الحساب.");
  };

  function extractCardNameAndEmail(card) {
    const rawText = (card.innerText || "").trim();
    const lines = rawText.split("\n").map(s => s.trim()).filter(Boolean);
    const emailMatch = rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    const email = emailMatch ? emailMatch[0] : "";
    let nameLine = lines[0] || "";
    nameLine = nameLine.replace(/\(عضو\)|\(VIP\s*\d+\)|\(الأسطورة\)/gi, "").trim();
    return { name: nameLine, email };
  }

  function enhanceAdminUsersListUI(forceRebuild = false) {
    const listContainer = document.getElementById("admin-users-list");
    if (!listContainer) return;

    const users = readCombinedUsers();
    const cards = listContainer.children;
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      if (!card) continue;
      if (card.dataset.enhancedControls === "1" && !forceRebuild) continue;

      const oldBar = card.querySelector("[data-admin-user-bar='1']");
      if (oldBar) oldBar.remove();

      const { name, email } = extractCardNameAndEmail(card);
      const matchedUser = users.find(u => {
        if (!u) return false;
        const e = String(u.email || "").toLowerCase().trim();
        const n = String(u.name || "").toLowerCase().trim();
        return (email && e && e === email.toLowerCase()) || (name && n && n === name.toLowerCase());
      });

      const userKey = matchedUser
        ? (matchedUser.email || matchedUser.name || matchedUser.id || email || name)
        : (email || name);
      const encKey = encodeURIComponent(userKey);
      const encName = encodeURIComponent(matchedUser?.name || name || "");
      const encEmail = encodeURIComponent(matchedUser?.email || email || "");
      const isBanned = Boolean(matchedUser && (matchedUser.banned || matchedUser.isBanned));

      const bar = document.createElement("div");
      bar.dataset.adminUserBar = "1";
      bar.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;";
      bar.innerHTML = `
        <button type="button" onclick="viewUserAccountDetails('${encKey}','${encName}','${encEmail}')" style="background:#0284c7;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.78rem;cursor:pointer;">عرض البيانات</button>
        <button type="button" onclick="changeUserBalanceAdmin('${encKey}','${encName}','${encEmail}')" style="background:#0d9488;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.78rem;cursor:pointer;">تغيير رصيد</button>
        <button type="button" onclick="toggleBanUserAdmin('${encKey}',${!isBanned},'${encName}','${encEmail}')" style="background:${isBanned ? "#10b981" : "#d97706"};color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.78rem;cursor:pointer;">${isBanned ? "رفع الحظر" : "حظر"}</button>
        <button type="button" onclick="deleteUserAdmin('${encKey}','${encName}','${encEmail}')" style="background:#dc2626;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.78rem;cursor:pointer;">حذف</button>
      `;
      card.appendChild(bar);
      card.dataset.enhancedControls = "1";
    }
  }

  const usersListEl = document.getElementById("admin-users-list");
  if (usersListEl) {
    const obs = new MutationObserver(() => enhanceAdminUsersListUI(false));
    obs.observe(usersListEl, { childList: true, subtree: true });
    refreshRemoteUsers().then(() => enhanceAdminUsersListUI(true));
  }
})();

// ==========================================
// ضمان ظهور حساب الأدمن في قائمة المستخدمين وتفعيل أزراره وبياناته
// ==========================================
(function ensureAdminAccountInUsersList() {
  const WORKER_URL = (typeof SUPPLIER_WORKER_URL !== "undefined")
    ? SUPPLIER_WORKER_URL
    : "https://rapid-dew-4b71.fhdsd686.workers.dev";
  const PREFIX = (typeof DB_PREFIX !== "undefined") ? DB_PREFIX : "mk_v2_";

  const DEFAULT_ADMIN_ACCOUNT = {
    id: "admin_mohannad_kard",
    name: "Mohannad kard",
    fullname: "Mohannad kard",
    email: "fhdsd686@gmail.com",
    role: "الأسطورة",
    isAdmin: true,
    banned: false,
    isBanned: false,
    balanceUSD: 0,
    balance: 0
  };

  function getStoredUsers() {
    try {
      if (typeof safeGetDB === "function") {
        const u = safeGetDB("users", []);
        return Array.isArray(u) ? u : [];
      }
      const raw = localStorage.getItem(PREFIX + "users");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveStoredUsers(list) {
    try {
      if (typeof safeSetDB === "function") {
        safeSetDB("users", list);
      } else {
        localStorage.setItem(PREFIX + "users", JSON.stringify(list));
      }
    } catch (e) {}
  }

  function isSameAdmin(u) {
    if (!u || typeof u !== "object") return false;
    const em = String(u.email || "").toLowerCase().trim();
    const nm = String(u.name || "").toLowerCase().trim();
    return Boolean(
      u.isAdmin === true ||
      u.role === "الأسطورة" ||
      em === "fhdsd686@gmail.com" ||
      nm === "mohannad kard"
    );
  }

  async function injectAdminIntoListAndWorker() {
    const users = getStoredUsers();
    const existingIdx = users.findIndex(isSameAdmin);

    const activeAdmin = existingIdx >= 0
      ? {
          ...DEFAULT_ADMIN_ACCOUNT,
          ...users[existingIdx],
          name: users[existingIdx].name || DEFAULT_ADMIN_ACCOUNT.name,
          fullname: users[existingIdx].fullname || users[existingIdx].name || DEFAULT_ADMIN_ACCOUNT.fullname,
          email: users[existingIdx].email || DEFAULT_ADMIN_ACCOUNT.email,
          role: users[existingIdx].role || "الأسطورة",
          isAdmin: true
        }
      : { ...DEFAULT_ADMIN_ACCOUNT };

    if (existingIdx >= 0) {
      users[existingIdx] = activeAdmin;
    } else {
      users.unshift(activeAdmin);
    }
    saveStoredUsers(users);

    try {
      await fetch(WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "new_user_registered",
          user: activeAdmin
        })
      });
    } catch (e) {}

    const listEl = document.getElementById("admin-users-list");
    if (listEl) {
      const cardText = listEl.innerText || "";
      const hasAdminCard =
        cardText.toLowerCase().includes("mohannad kard") ||
        cardText.toLowerCase().includes("fhdsd686@gmail.com");

      if (!hasAdminCard) {
        const encKey = encodeURIComponent(activeAdmin.email);
        const encName = encodeURIComponent(activeAdmin.name);
        const encEmail = encodeURIComponent(activeAdmin.email);
        const bal = Number(activeAdmin.balanceUSD || 0).toFixed(3);

        const adminCard = document.createElement("div");
        adminCard.dataset.adminAccountCard = "1";
        adminCard.style.cssText = "background:#0f172a;border:1px solid rgba(56,189,248,0.35);padding:12px;border-radius:12px;margin-bottom:10px;";
        adminCard.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div>
              <strong>${activeAdmin.name} (الأسطورة)</strong>
              <div style="font-size:0.8rem;color:#94a3b8;" dir="ltr">${activeAdmin.email}</div>
              <div style="font-size:0.8rem;color:#38bdf8;">الرصيد: $${bal}</div>
            </div>
          </div>
          <div data-admin-user-bar="1" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;">
            <button type="button" onclick="viewUserAccountDetails('${encKey}','${encName}','${encEmail}')" style="background:#0284c7;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.78rem;cursor:pointer;">عرض البيانات</button>
            <button type="button" onclick="changeUserBalanceAdmin('${encKey}','${encName}','${encEmail}')" style="background:#0d9488;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.78rem;cursor:pointer;">تغيير رصيد</button>
            <button type="button" onclick="toggleBanUserAdmin('${encKey}',true,'${encName}','${encEmail}')" style="background:#d97706;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.78rem;cursor:pointer;">حظر</button>
            <button type="button" onclick="deleteUserAdmin('${encKey}','${encName}','${encEmail}')" style="background:#dc2626;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.78rem;cursor:pointer;">حذف</button>
          </div>
        `;
        listEl.prepend(adminCard);
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(injectAdminIntoListAndWorker, 500));
  } else {
    setTimeout(injectAdminIntoListAndWorker, 500);
  }
})();
