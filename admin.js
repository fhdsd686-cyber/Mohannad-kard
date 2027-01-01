// --- admin.js (الجزء 1/2: لوحة الإدارة، الأقسام، المنتجات، العروض، والربط مع API المورد) ---

let supplierCatalogCache = [];
const USER_BAN_RESTRICTED_MESSAGE = "تم تقييد حسابك من الإدارة";
const ADMIN_SYNC_WORKER_URL = (typeof SUPPLIER_WORKER_URL !== "undefined")
  ? SUPPLIER_WORKER_URL
  : "https://rapid-dew-4b71.fhdsd686.workers.dev";

function isUserBannedAccount(u) {
  if (!u || typeof u !== "object") return false;
  return Boolean(u.banned === true || u.isBanned === true);
}

function getBannedUserForCurrentSession() {
  const users = getDB("users", []);
  const cur = Array.isArray(users) && users[0] ? users[0] : null;
  if (!cur || !cur.name || cur.name === "زائر") return null;

  if (isUserBannedAccount(cur)) return cur;

  const regObj = getDB("cloud_users_registry", {}) || {};
  const curEmail = String(cur.email || "").toLowerCase().trim();
  const curName = String(cur.name || "").toLowerCase().trim();
  const matched = Object.values(regObj).find(u => {
    if (!u) return false;
    const e = String(u.email || "").toLowerCase().trim();
    const n = String(u.name || "").toLowerCase().trim();
    return (curEmail && e && e === curEmail) || (curName && n && n === curName);
  });

  if (matched && isUserBannedAccount(matched)) return matched;
  return null;
}

function enforceActiveUserBanLock() {
  const bannedUser = getBannedUserForCurrentSession();
  let overlay = document.getElementById("mk-user-ban-lock-overlay");

  if (!bannedUser) {
    if (overlay) overlay.remove();
    return false;
  }

  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "mk-user-ban-lock-overlay";
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:999999;background:rgba(5,11,24,0.97);color:#fff;display:flex;align-items:center;justify-content:center;padding:20px;text-align:center;";
    overlay.innerHTML = `
      <div style="max-width:420px;width:100%;background:#0c1527;border:1px solid rgba(239,68,68,0.5);border-radius:18px;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
        <div style="font-size:2.2rem;margin-bottom:10px;">⛔</div>
        <h3 id="mk-ban-modal-title" style="margin:0 0 10px;color:#ef4444;font-size:1.2rem;">${USER_BAN_RESTRICTED_MESSAGE}</h3>
        <p style="margin:0 0 18px;color:#cbd5e1;font-size:0.88rem;line-height:1.7;">
          لا يمكنك استخدام خدمات الموقع أو الشراء أو الإيداع حتى يتم رفع الحظر.
        </p>
        <button type="button" onclick="if(typeof logoutUser==='function'){logoutUser();}else{localStorage.removeItem('mk_v2_users');localStorage.removeItem('users');location.reload();}" style="background:#ef4444;color:#fff;border:none;padding:10px 18px;border-radius:10px;font-weight:700;cursor:pointer;">تسجيل الخروج</button>
      </div>
    `;
    document.body.appendChild(overlay);
  } else {
    const titleEl = overlay.querySelector("#mk-ban-modal-title");
    if (titleEl) titleEl.textContent = USER_BAN_RESTRICTED_MESSAGE;
  }
  return true;
}

(function installBanGuardOnStoreActions() {
  const guardedFnNames = [
    "openCategory",
    "handleServiceOrder",
    "openDepositModal",
    "handleDepositSubmit",
    "openFeatureModal"
  ];

  guardedFnNames.forEach(fnName => {
    if (typeof window[fnName] === "function" && !window["__banWrapped_" + fnName]) {
      const orig = window[fnName];
      window["__banWrapped_" + fnName] = function (...args) {
        if (enforceActiveUserBanLock()) {
          alert(USER_BAN_RESTRICTED_MESSAGE);
          return;
        }
        return orig.apply(this, args);
      };
    }
  });
})();

function isAdminSessionCheck(u) {
  if (!u || typeof u !== "object") return false;
  if (typeof isCurrentUserAdmin === "function") {
    return isCurrentUserAdmin(u);
  }
  const e = String(u.email || "").toLowerCase().trim();
  return Boolean(e === "fhdsd686@gmail.com" && (u.isAdmin === true || u.role === "الأسطورة"));
}

function openAdminPanel() {
  if (typeof toggleSidebar === "function") toggleSidebar(false);
  const users = getDB("users", []);
  const currentUser = Array.isArray(users) && users[0] ? users[0] : null;
  if (!currentUser || !isAdminSessionCheck(currentUser)) {
    alert("⚠️ هذه اللوحة مخصصة لحساب الإدارة فقط.");
    return;
  }

  const wrapper = document.getElementById("admin-wrapper");
  if (wrapper) {
    wrapper.classList.remove("hidden");
    wrapper.style.setProperty("display", "block", "important");
    wrapper.style.setProperty("visibility", "visible", "important");
    wrapper.style.setProperty("opacity", "1", "important");
    wrapper.style.setProperty("pointer-events", "auto", "important");
    wrapper.style.setProperty("z-index", "95000", "important");
  }

  try { syncMaintenanceButtonUI(); } catch (e) {}
  try { refreshAdminSelectors(); } catch (e) {}
  try { renderAdminStats(); } catch (e) {}
  try { renderAdminCategoriesTable(); } catch (e) {}
  try { renderAdminProductsTable(); } catch (e) {}
  try { renderAdminUsersList(); } catch (e) {}
  try { renderDepositRequests(); } catch (e) {}
  try { renderDepositMethodsAdmin(); } catch (e) {}
  try { loadSiteSettingsForm(); } catch (e) {}
  try { loadSupplierSettingsForm(); } catch (e) {}
  try { renderCategoryOffersList(); } catch (e) {}
}

function closeAdminPanel() {
  const wrapper = document.getElementById("admin-wrapper");
  if (wrapper) {
    wrapper.classList.add("hidden");
    wrapper.style.setProperty("display", "none", "important");
  }
  if (typeof renderCategories === "function") renderCategories();
  if (typeof updateUserUI === "function") updateUserUI();
}

function switchAdminSection(secId, ev = null) {
  const sections = document.querySelectorAll(".admin-content-area > section");
  sections.forEach(s => s.classList.add("hidden"));

  const targetSec = document.getElementById("sec-" + secId);
  if (targetSec) targetSec.classList.remove("hidden");

  const navItems = document.querySelectorAll(".admin-nav-item");
  navItems.forEach(btn => btn.classList.remove("active"));
  if (ev && ev.currentTarget) {
    ev.currentTarget.classList.add("active");
  }

  refreshAdminSelectors();
  if (secId === "stats") renderAdminStats();
  if (secId === "categories") renderAdminCategoriesTable();
  if (secId === "products") renderAdminProductsTable();
  if (secId === "users") renderAdminUsersList();
  if (secId === "deposit-requests") renderDepositRequests();
  if (secId === "deposit-methods") renderDepositMethodsAdmin();
  if (secId === "site-settings") loadSiteSettingsForm();
  if (secId === "import-supplier") loadSupplierSettingsForm();
  if (secId === "pricing-offers") renderCategoryOffersList();
}

function syncMaintenanceButtonUI() {
  const btn = document.getElementById("admin-maintenance-btn");
  if (!btn) return;
  const isMaint = Boolean(getDB("maintenance_mode", false));
  btn.style.background = isMaint ? "#f59e0b" : "#10b981";
  btn.innerHTML = `<i class="fa-solid fa-power-off"></i> وضع الصيانة: ${isMaint ? "مفعل" : "معطل"}`;
}

function toggleMaintenanceMode() {
  const nextVal = !Boolean(getDB("maintenance_mode", false));
  setDB("maintenance_mode", nextVal);
  syncMaintenanceButtonUI();
  if (typeof checkMaintenanceGate === "function") checkMaintenanceGate();
  alert(nextVal ? "⚠️ تم تفعيل وضع الصيانة." : "✅ تم تعطيل وضع الصيانة.");
}

function refreshAdminSelectors() {
  const cats = (getDB("categories", []) || []).filter(c => c && c.name);
  const mainCats = cats.filter(c => !c.parentId);

  const parentSel = document.getElementById("cat-parent-select");
  if (parentSel) {
    parentSel.innerHTML = `<option value="main">قسم رئيسي</option>` +
      mainCats.map(c => `<option value="${c.id}">قسم فرعي داخل: ${c.name}</option>`).join("");
  }

  const prodCatSel = document.getElementById("prod-category-select");
  if (prodCatSel) {
    prodCatSel.innerHTML = cats.length
      ? cats.map(c => `<option value="${c.id}">${c.name}</option>`).join("")
      : `<option value="">أضف قسماً أولاً</option>`;
  }

  const supCatSel = document.getElementById("supplier-target-category");
  if (supCatSel) {
    const prevVal = supCatSel.value;
    supCatSel.innerHTML = cats.length
      ? cats.map(c => `<option value="${c.id}">${c.name}</option>`).join("")
      : `<option value="">أضف قسماً أولاً</option>`;
    if (prevVal && Array.from(supCatSel.options).some(o => o.value === prevVal)) {
      supCatSel.value = prevVal;
    }
  }
}

function renderAdminStats() {
  const orders = getDB("orders", []) || [];
  const deposits = getDB("deposit_requests", []) || [];
  const totalSales = orders.reduce((s, o) => s + Number(o.price || 0), 0);
  const approvedDeposits = deposits
    .filter(d => d && (String(d.status || "").includes("مقبول") || String(d.status || "").includes("موافق")))
    .reduce((s, d) => s + Number(d.amountUSD !== undefined ? d.amountUSD : (d.amount || 0)), 0);

  if (document.getElementById("stat-sales")) document.getElementById("stat-sales").innerText = `$${totalSales.toFixed(2)}`;
  if (document.getElementById("stat-orders-count")) document.getElementById("stat-orders-count").innerText = String(orders.length);
  if (document.getElementById("stat-total-deposits")) document.getElementById("stat-total-deposits").innerText = `$${approvedDeposits.toFixed(2)}`;
}

// --- الأقسام ---
function handleAddCategory(e) {
  e.preventDefault();
  const name = (document.getElementById("cat-name")?.value || "").trim();
  const parentVal = document.getElementById("cat-parent-select")?.value || "main";
  const image = (document.getElementById("cat-image")?.value || "").trim();
  const desc = (document.getElementById("cat-desc")?.value || "").trim();
  if (!name) return;

  const cats = getDB("categories", []) || [];
  cats.push({
    id: "cat_" + Date.now(),
    name,
    parentId: parentVal === "main" ? null : parentVal,
    image,
    desc
  });
  setDB("categories", cats);

  if (document.getElementById("cat-name")) document.getElementById("cat-name").value = "";
  if (document.getElementById("cat-image")) document.getElementById("cat-image").value = "";
  if (document.getElementById("cat-desc")) document.getElementById("cat-desc").value = "";

  refreshAdminSelectors();
  renderAdminCategoriesTable();
  if (typeof renderCategories === "function") renderCategories();
  alert("✅ تم إضافة القسم بنجاح.");
}

function renderAdminCategoriesTable() {
  const tbody = document.getElementById("admin-categories-table");
  if (!tbody) return;
  const cats = getDB("categories", []) || [];
  if (!cats.length) {
    tbody.innerHTML = `<tr><td colspan="3" style="text-align:center;color:#94a3b8;">لا توجد أقسام مضافة حالياً.</td></tr>`;
    return;
  }
  tbody.innerHTML = cats.map(c => `
    <tr>
      <td>${c.name}${c.desc ? `<div style="font-size:0.74rem;color:#94a3b8;margin-top:2px;">${c.desc}</div>` : ""}</td>
      <td>${c.parentId ? "فرعي" : "رئيسي"}</td>
      <td>
        <button type="button" onclick="deleteCategoryById('${c.id}')" style="background:#ef4444;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;cursor:pointer;">حذف</button>
      </td>
    </tr>
  `).join("");
}

function deleteCategoryById(catId) {
  if (!confirm("هل تريد حذف هذا القسم؟")) return;
  const cats = (getDB("categories", []) || []).filter(c => c.id !== catId && c.parentId !== catId);
  setDB("categories", cats);
  refreshAdminSelectors();
  renderAdminCategoriesTable();
  if (typeof renderCategories === "function") renderCategories();
}

// --- المنتجات والتسعير ونسبة الجملة العامة لجميع المحافظات ---
function saveGlobalProfitPercent() {
  const val = parseFloat(document.getElementById("global-profit-percent")?.value || "0") || 0;
  setDB("global_profit_percent", val);
  renderAdminProductsTable();
  alert(`✅ تم حفظ النسبة العامة (${val}%).`);
}

function saveGlobalWholesaleDiscount(inputId = "global-wholesale-discount") {
  const raw = document.getElementById(inputId)?.value;
  let percent = parseFloat(raw);
  if (Number.isNaN(percent) || percent < 0) percent = 0;
  if (percent > 100) percent = 100;

  setDB("global_wholesale_discount_percent", percent);

  const offerInp = document.getElementById("global-wholesale-discount");
  const userInp = document.getElementById("users-global-wholesale-discount");
  if (offerInp) offerInp.value = percent;
  if (userInp) userInp.value = percent;

  renderAdminProductsTable();
  renderAdminUsersList();
  alert(`✅ تم حفظ نسبة خصم الجملة العامة (${percent}%) لجميع المستخدمين والمحافظات.`);
}

function renderCategoryOffersList() {
  const wrap = document.getElementById("category-offers-list");
  if (!wrap) return;
  const globalInp = document.getElementById("global-profit-percent");
  if (globalInp) globalInp.value = Number(getDB("global_profit_percent", 0) || 0);

  const globalWholesale = Number(getDB("global_wholesale_discount_percent", 0) || 0);
  const cats = (getDB("categories", []) || []).filter(c => c && !c.parentId);
  const offers = getDB("category_profit_percents", {}) || {};

  const wholesaleBoxHTML = `
    <div style="background:#0c1527;border:1px solid rgba(16,185,129,0.35);padding:14px;border-radius:12px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
      <div>
        <strong style="color:#10b981;">نسبة خصم الجملة العامة (لجميع المحافظات والمستخدمين):</strong>
        <div style="font-size:0.76rem;color:#94a3b8;margin-top:2px;">تُطبق تلقائياً على جميع المحافظات ما لم يكن للمستخدم نسبة خاصة.</div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <input type="number" step="any" min="0" max="100" id="global-wholesale-discount" value="${globalWholesale}" placeholder="نسبة %" style="width:95px;background:#050b18;border:1px solid rgba(16,185,129,0.4);border-radius:8px;padding:6px 8px;color:#fff;">
        <button type="button" onclick="saveGlobalWholesaleDiscount('global-wholesale-discount')" style="background:#10b981;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-weight:700;cursor:pointer;">حفظ للجميع</button>
      </div>
    </div>
  `;

  if (!cats.length) {
    wrap.innerHTML = wholesaleBoxHTML + `<p style="color:#94a3b8;font-size:0.84rem;">أضف أقساماً أولاً لتحديد نسب خاصة لكل قسم.</p>`;
    return;
  }
  wrap.innerHTML = wholesaleBoxHTML + cats.map(c => `
    <div style="background:#0c1527;border:1px solid rgba(56,189,248,0.2);padding:12px;border-radius:12px;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
      <strong>${c.name}</strong>
      <div style="display:flex;align-items:center;gap:6px;">
        <input type="number" step="any" id="cat-offer-${c.id}" value="${offers[c.id] !== undefined ? offers[c.id] : ""}" placeholder="نسبة %" style="width:95px;background:#050b18;border:1px solid rgba(56,189,248,0.3);border-radius:8px;padding:6px 8px;color:#fff;">
        <button type="button" onclick="saveCategoryOffer('${c.id}')" style="background:#0284c7;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-weight:700;cursor:pointer;">حفظ</button>
      </div>
    </div>
  `).join("");
}

function saveCategoryOffer(catId) {
  const raw = document.getElementById("cat-offer-" + catId)?.value;
  const offers = getDB("category_profit_percents", {}) || {};
  if (raw === "" || raw === undefined) {
    delete offers[catId];
  } else {
    offers[catId] = parseFloat(raw) || 0;
  }
  setDB("category_profit_percents", offers);
  renderAdminProductsTable();
  alert("✅ تم حفظ نسبة القسم.");
}

function handleAddProduct(e) {
  e.preventDefault();
  const categoryId = document.getElementById("prod-category-select")?.value;
  const name = (document.getElementById("prod-name")?.value || "").trim();
  const supplierPriceUSD = parseFloat(document.getElementById("prod-price-usd")?.value || "0") || 0;
  const customRaw = document.getElementById("prod-custom-percent")?.value;
  const desc = (document.getElementById("prod-desc")?.value || "").trim();
  const image = (document.getElementById("prod-image")?.value || "").trim();

  if (!categoryId) {
    alert("⚠️ اختر قسماً أولاً.");
    return;
  }
  if (!name) return;

  const products = getDB("products", []) || [];
  const newProd = {
    id: "prod_" + Date.now(),
    categoryId,
    name,
    supplierPriceUSD,
    priceUSD: supplierPriceUSD,
    desc,
    image
  };
  if (customRaw !== "" && customRaw !== undefined) {
    newProd.customPercent = parseFloat(customRaw) || 0;
  }

  products.push(newProd);
  setDB("products", products);

  document.getElementById("prod-name").value = "";
  document.getElementById("prod-price-usd").value = "";
  if (document.getElementById("prod-custom-percent")) document.getElementById("prod-custom-percent").value = "";
  if (document.getElementById("prod-desc")) document.getElementById("prod-desc").value = "";
  if (document.getElementById("prod-image")) document.getElementById("prod-image").value = "";

  renderAdminProductsTable();
  alert("✅ تم حفظ المنتج بنجاح.");
}

function renderAdminProductsTable() {
  const tbody = document.getElementById("admin-products-table");
  if (!tbody) return;
  const products = getDB("products", []) || [];
  const cats = getDB("categories", []) || [];
  const catMap = {};
  cats.forEach(c => { catMap[c.id] = c.name; });

  if (!products.length) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:#94a3b8;">لا توجد منتجات مضافة حالياً.</td></tr>`;
    return;
  }

  tbody.innerHTML = products.map(p => {
    const supP = Number(p.supplierPriceUSD !== undefined ? p.supplierPriceUSD : (p.priceUSD || 0));
    const finP = typeof calculateProductFinalPrice === "function" ? calculateProductFinalPrice(p) : supP;
    return `
      <tr>
        <td>${p.name}</td>
        <td>${catMap[p.categoryId] || "غير محدد"}</td>
        <td dir="ltr">$${supP.toFixed(3)} / $${finP.toFixed(3)}</td>
        <td>
          <button type="button" onclick="deleteProductById('${p.id}')" style="background:#ef4444;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;cursor:pointer;">حذف</button>
        </td>
      </tr>
    `;
  }).join("");
}

function deleteProductById(prodId) {
  if (!confirm("هل تريد حذف هذا المنتج؟")) return;
  const products = (getDB("products", []) || []).filter(p => p.id !== prodId);
  setDB("products", products);
  renderAdminProductsTable();
}

// --- ربط API للمواقع وجلب الخدمات ---
function loadSupplierSettingsForm() {
  const urlInp = document.getElementById("supplier-api-url");
  const keyInp = document.getElementById("supplier-api-key");
  if (urlInp) urlInp.value = getDB("supplier_api_url", "") || "";
  if (keyInp) keyInp.value = getDB("supplier_api_key", "") || "";
  refreshAdminSelectors();
}

function extractServicesArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload.products)) return payload.products;
  if (Array.isArray(payload.services)) return payload.services;
  if (Array.isArray(payload.items)) return payload.items;
  if (payload.data && Array.isArray(payload.data.products)) return payload.data.products;
  if (payload.data && Array.isArray(payload.data.services)) return payload.data.services;
  return [];
}

function normalizeSupplierEndpointUrl(rawUrl) {
  const cleaned = String(rawUrl || "").trim();
  if (!cleaned) return cleaned;
  try {
    const parsed = new URL(cleaned);
    if (parsed.pathname.includes("/api-docs")) {
      parsed.pathname = "/client/api/products";
      parsed.search = "";
      return parsed.toString();
    }
    if (parsed.pathname === "/" || parsed.pathname === "") {
      parsed.pathname = "/client/api/products";
      return parsed.toString();
    }
    return parsed.toString();
  } catch (e) {
    return cleaned;
  }
}

async function fetchFromExternalSupplierAPI() {
  const rawApiUrl = (document.getElementById("supplier-api-url")?.value || "").trim();
  const apiKey = (document.getElementById("supplier-api-key")?.value || "").trim();
  const infoEl = document.getElementById("supplier-results-info");
  const listEl = document.getElementById("supplier-results-container");

  if (!rawApiUrl) {
    alert("⚠️ يرجى إدخال رابط API للموقع أولاً.");
    return;
  }

  const apiUrl = normalizeSupplierEndpointUrl(rawApiUrl);
  if (apiUrl !== rawApiUrl && document.getElementById("supplier-api-url")) {
    document.getElementById("supplier-api-url").value = apiUrl;
  }

  setDB("supplier_api_url", apiUrl);
  setDB("supplier_api_key", apiKey);

  const cfg = typeof detectSupplierAdapter === "function"
    ? detectSupplierAdapter(apiUrl, apiKey)
    : { type: "rest_generic", productsUrl: apiUrl, token: apiKey };

  let targetFetchUrl = normalizeSupplierEndpointUrl(cfg.productsUrl || apiUrl);
  try {
    const uObj = new URL(targetFetchUrl);
    if (cfg.type === "smm_panel" && apiKey) {
      if (!uObj.searchParams.has("key")) uObj.searchParams.set("key", apiKey);
      if (!uObj.searchParams.has("action")) uObj.searchParams.set("action", "services");
    }
    targetFetchUrl = uObj.toString();
  } catch (e) {}

  const proxyUrl = `${ADMIN_SYNC_WORKER_URL}?url=${encodeURIComponent(targetFetchUrl)}&token=${encodeURIComponent(apiKey)}`;

  if (infoEl) infoEl.innerText = "⏳ جاري الاتصال بـ API وجلب الخدمات...";
  if (listEl) listEl.innerHTML = "";

  try {
    const res = await fetch(proxyUrl, {
      headers: {
        "Accept": "application/json, text/plain, */*",
        "api-token": apiKey
      }
    });
    const rawText = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(rawText);
    } catch (e) {
      const preview = rawText.replace(/\s+/g, " ").trim().slice(0, 200);
      throw new Error(`الرد ليس بصيغة JSON صحيحة (HTTP ${res.status}): ${preview || "رد فارغ"}`);
    }

    if (!res.ok) {
      const serverMsg =
        (parsed && (parsed.message || parsed.error || parsed.msg)) ||
        `فشل الطلب برمز ${res.status}`;
      throw new Error(`فشل الطلب برمز ${res.status} (${serverMsg})`);
    }

    const services = extractServicesArray(parsed);
    supplierCatalogCache = services.map((item, idx) => {
      const id = String(item.id ?? item.service ?? item.product_id ?? idx + 1);
      const name = String(item.name ?? item.title ?? item.service_name ?? `خدمة #${id}`).trim();
      const rawPrice = item.price ?? item.rate ?? item.cost ?? item.price_usd ?? 0;
      const priceUSD = Number(parseFloat(rawPrice) || 0);
      const image = String(item.image ?? item.img ?? item.icon ?? "").trim();
      return {
        id,
        name,
        priceUSD,
        image,
        apiUrl,
        apiKey,
        apiType: cfg.type
      };
    });

    if (infoEl) {
      infoEl.innerText = `✅ تم حفظ رابط API وجلب ${supplierCatalogCache.length} خدمة.`;
    }
    searchSupplierCatalog();
  } catch (err) {
    if (infoEl) infoEl.innerText = `⚠️ تعذر جلب الخدمات: ${err.message}`;
    alert(`⚠️ تعذر جلب الخدمات من الرابط:\n${err.message}`);
  }
}

function searchSupplierCatalog() {
  const listEl = document.getElementById("supplier-results-container");
  const infoEl = document.getElementById("supplier-results-info");
  if (!listEl) return;

  const q = (document.getElementById("supplier-search-input")?.value || "").trim().toLowerCase();
  const filtered = q
    ? supplierCatalogCache.filter(s => s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q))
    : supplierCatalogCache;

  if (!filtered.length) {
    listEl.innerHTML = `<p style="color:#94a3b8;font-size:0.84rem;text-align:center;padding:12px;">لا توجد خدمات مطابقة للعرض حالياً.</p>`;
    return;
  }

  if (infoEl && supplierCatalogCache.length) {
    infoEl.innerText = `عرض ${filtered.length} من أصل ${supplierCatalogCache.length} خدمة.`;
  }

  listEl.innerHTML = filtered.slice(0, 60).map((srv, index) => `
    <div style="background:#0c1527;border:1px solid rgba(56,189,248,0.2);border-radius:12px;padding:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
      <div>
        <div style="font-weight:800;font-size:0.88rem;color:#fff;">${srv.name}</div>
        <div style="font-size:0.76rem;color:#38bdf8;margin-top:3px;" dir="ltr">ID: ${srv.id} | Cost: $${srv.priceUSD.toFixed(4)}</div>
      </div>
      <button type="button" onclick="importSupplierServiceToStore(${index})" style="background:#10b981;color:#fff;border:none;padding:7px 12px;border-radius:10px;font-size:0.78rem;font-weight:800;cursor:pointer;">
        + إضافة للقسم
      </button>
    </div>
  `).join("");
}

function importSupplierServiceToStore(index) {
  const q = (document.getElementById("supplier-search-input")?.value || "").trim().toLowerCase();
  const filtered = q
    ? supplierCatalogCache.filter(s => s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q))
    : supplierCatalogCache;
  const srv = filtered[index];
  if (!srv) return;

  const targetCatId = document.getElementById("supplier-target-category")?.value;
  if (!targetCatId) {
    alert("⚠️ اختر القسم المستهدف أولاً.");
    return;
  }

  const products = getDB("products", []) || [];
  products.push({
    id: "prod_api_" + Date.now() + "_" + index,
    categoryId: targetCatId,
    name: srv.name,
    supplierId: srv.id,
    supplierPriceUSD: srv.priceUSD,
    priceUSD: srv.priceUSD,
    image: srv.image,
    supplierApiUrl: srv.apiUrl,
    supplierApiKey: srv.apiKey,
    supplierApiType: srv.apiType
  });
  setDB("products", products);
  renderAdminProductsTable();
  alert(`✅ تم إضافة "${srv.name}" إلى القسم بنجاح.`);
}
```[span_5](start_span)[span_5](end_span)

---

### 3. ملف `admin.js` كاملاً بعد التعديل (الجزء 2 من 2)

```javascript
// --- admin.js (الجزء 2/2: المستخدمون، البيانات/الرصيد، زر الحذف، طلبات الإيداع والإشعارات، طرق الإيداع، الإعدادات، والمزامنة) ---

async function syncUserBalanceToWorker(identifier, balanceUSD) {
  if (!identifier) return;
  try {
    await fetch(ADMIN_SYNC_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "set_user_balance",
        identifier,
        balanceUSD: Number(Number(balanceUSD || 0).toFixed(3))
      })
    });
  } catch (e) {}
}

async function syncUserBanToWorker(identifier, banned) {
  if (!identifier) return;
  try {
    await fetch(ADMIN_SYNC_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "ban_user",
        identifier,
        banned: Boolean(banned)
      })
    });
  } catch (e) {}
}

async function sendNotificationToUserStore(targetObj, title, message) {
  let uName = String(targetObj?.userName || "").trim();
  let uEmail = String(targetObj?.userEmail || "").trim();

  const regObj = getDB("cloud_users_registry", {}) || {};
  const allUsers = Object.values(regObj);
  const foundUser = allUsers.find(u => {
    if (!u) return false;
    const ue = String(u.email || "").toLowerCase().trim();
    const un = String(u.name || "").toLowerCase().trim();
    const uf = String(u.fullname || "").toLowerCase().trim();
    return (uEmail && ue === uEmail.toLowerCase()) || (uName && (un === uName.toLowerCase() || uf === uName.toLowerCase()));
  });

  if (foundUser) {
    if (!uEmail && foundUser.email) uEmail = String(foundUser.email).trim();
    if (!uName && (foundUser.name || foundUser.fullname)) uName = String(foundUser.name || foundUser.fullname).trim();
  }

  const notifItem = {
    id: "notif_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
    userName: uName,
    userEmail: uEmail,
    title,
    message,
    date: new Date().toLocaleString("ar-SY"),
    read: false,
    targetAll: false
  };

  const allNotifs = getDB("user_notifications", []) || [];
  allNotifs.unshift(notifItem);
  setDB("user_notifications", allNotifs);

  try {
    await fetch(ADMIN_SYNC_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "add_notification",
        notification: notifItem
      })
    });
  } catch (e) {}

  if (typeof updateNotificationsBadgeUI === "function") {
    try { updateNotificationsBadgeUI(); } catch (e) {}
  }
}

function applyBalanceToAllStores(identifier, deltaUSD) {
  const kLower = String(identifier || "").toLowerCase().trim();
  if (!kLower) return { balanceUSD: null, matchedIdentifier: "" };
  let updatedBalance = null;
  let matchedIdentifier = String(identifier || "").trim();

  const regObj = getDB("cloud_users_registry", {}) || {};
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];
    if (u && ((u.email && u.email.toLowerCase() === kLower) || (u.name && u.name.toLowerCase() === kLower))) {
      const nextB = Number(((Number(u.balanceUSD ?? u.balance ?? 0) + Number(deltaUSD || 0))).toFixed(3));
      u.balanceUSD = nextB;
      u.balance = nextB;
      updatedBalance = nextB;
      matchedIdentifier = u.email || u.name || matchedIdentifier;
    }
  });
  setDB("cloud_users_registry", regObj);

  const activeUsers = getDB("users", []);
  if (Array.isArray(activeUsers) && activeUsers.length) {
    let changedSession = false;
    const nextUsers = activeUsers.map(au => {
      if (!au) return au;
      const match = (au.email && au.email.toLowerCase() === kLower) || (au.name && au.name.toLowerCase() === kLower);
      if (match) {
        const nextB = updatedBalance !== null
          ? updatedBalance
          : Number(((Number(au.balanceUSD ?? au.balance ?? 0) + Number(deltaUSD || 0))).toFixed(3));
        updatedBalance = nextB;
        matchedIdentifier = au.email || au.name || matchedIdentifier;
        changedSession = true;
        return { ...au, balanceUSD: nextB, balance: nextB };
      }
      return au;
    });
    if (changedSession) {
      setDB("users", nextUsers);
      if (typeof updateUserUI === "function") updateUserUI();
    }
  }

  return { balanceUSD: updatedBalance, matchedIdentifier };
}

function renderAdminUsersList() {
  const wrap = document.getElementById("admin-users-list");
  if (!wrap) return;
  const regObj = getDB("cloud_users_registry", {}) || {};
  const list = Object.values(regObj);
  const globalWholesale = Number(getDB("global_wholesale_discount_percent", 0) || 0);

  const globalBoxHTML = `
    <div style="background:#0c1527;border:1px solid rgba(16,185,129,0.35);border-radius:12px;padding:12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
      <div>
        <strong style="color:#10b981;">نسبة خصم الجملة العامة لجميع المحافظات</strong>
        <div style="font-size:0.75rem;color:#94a3b8;">تُطبق على كل المستخدمين والمحافظات ما لم تحدد نسبة خاصة لمستخدم.</div>
      </div>
      <div style="display:flex;gap:6px;align-items:center;">
        <input type="number" step="any" min="0" max="100" id="users-global-wholesale-discount" value="${globalWholesale}" placeholder="%" style="width:75px;background:#050b18;border:1px solid rgba(16,185,129,0.4);border-radius:8px;padding:5px 7px;color:#fff;font-size:0.8rem;">
        <button type="button" onclick="saveGlobalWholesaleDiscount('users-global-wholesale-discount')" style="background:#10b981;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-size:0.78rem;font-weight:700;cursor:pointer;">حفظ للجميع</button>
      </div>
    </div>
  `;

  if (!list.length) {
    wrap.innerHTML = globalBoxHTML + `<p style="color:#94a3b8;">لا يوجد مستخدمون مسجلون.</p>`;
    return;
  }

  wrap.innerHTML = globalBoxHTML + list.map((u, idx) => {
    const rawKey = String(u.email || u.name || u.id || "");
    const safeKey = rawKey.replace(/'/g, "\\'");
    const encKey = encodeURIComponent(rawKey);
    const encName = encodeURIComponent(String(u.fullname || u.name || ""));
    const encEmail = encodeURIComponent(String(u.email || ""));
    const bannedNow = isUserBannedAccount(u);
    const hasCustom = u.wholesaleDiscountPercent !== undefined && u.wholesaleDiscountPercent !== null && u.wholesaleDiscountPercent !== "";
    const currentDisc = hasCustom ? Number(u.wholesaleDiscountPercent) : globalWholesale;
    return `
      <div style="background:#0c1527;border:1px solid rgba(56,189,248,0.2);border-radius:12px;padding:12px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <strong>${u.fullname || u.name}</strong> <span style="font-size:0.75rem;color:#fbbf24;">(${u.role || "عضو"})</span>
          ${bannedNow ? `<span style="font-size:0.74rem;color:#ef4444;font-weight:700;margin-right:6px;">[${USER_BAN_RESTRICTED_MESSAGE}]</span>` : ""}
          <div style="font-size:0.76rem;color:#94a3b8;" dir="ltr">${u.email || ""}</div>
          <div style="font-size:0.8rem;color:#38bdf8;margin-top:3px;">الرصيد: $${Number(u.balanceUSD ?? u.balance ?? 0).toFixed(3)}</div>
          <div style="font-size:0.76rem;color:#10b981;margin-top:2px;">خصم الجملة المطبق: ${currentDisc}% ${hasCustom ? "(خاص)" : "(عام)"}</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <input type="number" step="any" min="0" max="100" id="user-disc-${idx}" value="${hasCustom ? u.wholesaleDiscountPercent : ""}" placeholder="عام ${globalWholesale}%" style="width:82px;background:#050b18;border:1px solid rgba(16,185,129,0.4);border-radius:8px;padding:5px 7px;color:#fff;font-size:0.78rem;">
          <button type="button" onclick="adminSetUserDiscount('${safeKey}', 'user-disc-${idx}')" style="background:#0284c7;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;cursor:pointer;">حفظ</button>
          <button type="button" onclick="viewUserAccountDetails('${encKey}','${encName}','${encEmail}')" style="background:#6366f1;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;cursor:pointer;">البيانات</button>
          <button type="button" onclick="changeUserBalanceAdmin('${encKey}','${encName}','${encEmail}')" style="background:#f59e0b;color:#050b18;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;font-weight:700;cursor:pointer;">تعديل الرصيد</button>
          <button type="button" onclick="adminAdjustUserBalance('${safeKey}', 1)" style="background:#10b981;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;cursor:pointer;">+1$</button>
          <button type="button" onclick="adminToggleBanUser('${safeKey}', ${!bannedNow})" style="background:${bannedNow ? "#0284c7" : "#ef4444"};color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;cursor:pointer;">${bannedNow ? "فك الحظر" : "حظر"}</button>
          <button type="button" onclick="adminDeleteUser('${safeKey}')" style="background:#b91c1c;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;cursor:pointer;">حذف</button>
        </div>
      </div>
    `;
  }).join("");
}

function adminSetUserDiscount(keyVal, inputId) {
  const kLower = String(keyVal || "").toLowerCase().trim();
  const raw = document.getElementById(inputId)?.value;
  let percent = null;
  if (raw !== "" && raw !== undefined) {
    percent = parseFloat(raw);
    if (Number.isNaN(percent) || percent < 0) percent = 0;
    if (percent > 100) percent = 100;
  }

  const regObj = getDB("cloud_users_registry", {}) || {};
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];
    if (u && ((u.email && u.email.toLowerCase() === kLower) || (u.name && u.name.toLowerCase() === kLower))) {
      if (percent === null) delete u.wholesaleDiscountPercent;
      else u.wholesaleDiscountPercent = percent;
    }
  });
  setDB("cloud_users_registry", regObj);

  const activeUsers = getDB("users", []);
  if (Array.isArray(activeUsers) && activeUsers[0]) {
    const au = activeUsers[0];
    if ((au.email && au.email.toLowerCase() === kLower) || (au.name && au.name.toLowerCase() === kLower)) {
      if (percent === null) delete au.wholesaleDiscountPercent;
      else au.wholesaleDiscountPercent = percent;
      setDB("users", activeUsers);
      if (typeof updateUserUI === "function") updateUserUI();
    }
  }

  renderAdminUsersList();
  alert(percent === null
    ? "✅ تم مسح النسبة الخاصة؛ سيتم تطبيق النسبة العامة لجميع المحافظات."
    : `✅ تم حفظ خصم الجملة الخاص (${percent}%) لهذا المستخدم.`);
}

function submitUserUpgrade() {
  const query = (document.getElementById("upgrade-search-input")?.value || "").trim().toLowerCase();
  const role = document.getElementById("upgrade-role-select")?.value || "VIP 1";
  if (!query) return;

  const regObj = getDB("cloud_users_registry", {}) || {};
  let updated = false;
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];
    if (u && ((u.email && u.email.toLowerCase().includes(query)) || (u.name && u.name.toLowerCase().includes(query)) || (u.fullname && u.fullname.toLowerCase().includes(query)))) {
      u.role = role;
      updated = true;
    }
  });
  setDB("cloud_users_registry", regObj);

  const activeUsers = getDB("users", []);
  if (Array.isArray(activeUsers) && activeUsers[0]) {
    const au = activeUsers[0];
    if ((au.email && au.email.toLowerCase().includes(query)) || (au.name && au.name.toLowerCase().includes(query))) {
      au.role = role;
      setDB("users", activeUsers);
      if (typeof updateUserUI === "function") updateUserUI();
    }
  }

  renderAdminUsersList();
  alert(updated ? `✅ تم تحديث المستوى إلى ${role}.` : "⚠️ لم يتم العثور على المستخدم.");
}

async function adminAdjustUserBalance(keyVal, deltaUSD) {
  const res = applyBalanceToAllStores(keyVal, deltaUSD);
  if (res.balanceUSD !== null) {
    await syncUserBalanceToWorker(res.matchedIdentifier || keyVal, res.balanceUSD);
  }
  renderAdminUsersList();
}

async function adminToggleBanUser(keyVal, shouldBan) {
  const kLower = String(keyVal || "").toLowerCase().trim();
  const banFlag = Boolean(shouldBan);
  let matchedId = String(keyVal || "").trim();

  const regObj = getDB("cloud_users_registry", {}) || {};
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];
    if (u && ((u.email && u.email.toLowerCase() === kLower) || (u.name && u.name.toLowerCase() === kLower))) {
      u.banned = banFlag;
      u.isBanned = banFlag;
      matchedId = u.email || u.name || matchedId;
    }
  });
  setDB("cloud_users_registry", regObj);

  const activeUsers = getDB("users", []);
  if (Array.isArray(activeUsers) && activeUsers.length) {
    const nextUsers = activeUsers.map(au => {
      if (!au) return au;
      const match = (au.email && au.email.toLowerCase() === kLower) || (au.name && au.name.toLowerCase() === kLower);
      if (match) {
        matchedId = au.email || au.name || matchedId;
        return { ...au, banned: banFlag, isBanned: banFlag };
      }
      return au;
    });
    setDB("users", nextUsers);
  }

  await syncUserBanToWorker(matchedId, banFlag);
  enforceActiveUserBanLock();
  renderAdminUsersList();
  alert(banFlag ? `✅ ${USER_BAN_RESTRICTED_MESSAGE}` : "✅ تم رفع الحظر عن الحساب.");
}

async function adminDeleteUser(keyVal) {
  const kLower = String(keyVal || "").toLowerCase().trim();
  if (!kLower) return;

  if (kLower === "fhdsd686@gmail.com") {
    alert("⚠️ لا يمكن حذف حساب الإدارة الرئيسي.");
    return;
  }

  if (!confirm("هل أنت متأكد من حذف هذا الحساب نهائياً؟")) return;

  let matchedId = String(keyVal || "").trim();

  const regObj = getDB("cloud_users_registry", {}) || {};
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];
    if (!u) return;
    const match =
      k.toLowerCase().trim() === kLower ||
      (u.email && String(u.email).toLowerCase().trim() === kLower) ||
      (u.name && String(u.name).toLowerCase().trim() === kLower);
    if (match) {
      matchedId = u.email || u.name || matchedId;
      delete regObj[k];
    }
  });
  setDB("cloud_users_registry", regObj);

  const activeUsers = getDB("users", []);
  if (Array.isArray(activeUsers) && activeUsers.length) {
    const filteredActive = activeUsers.filter(au => {
      if (!au) return true;
      const match =
        (au.email && String(au.email).toLowerCase().trim() === kLower) ||
        (au.name && String(au.name).toLowerCase().trim() === kLower);
      return !match;
    });
    setDB("users", filteredActive);
    if (typeof updateUserUI === "function") updateUserUI();
  }

  try {
    await fetch(ADMIN_SYNC_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "delete_user",
        identifier: matchedId
      })
    });
  } catch (e) {}

  renderAdminUsersList();
  alert("✅ تم حذف الحساب.");
}

function viewUserAccountDetails(encodedKey, encName = "", encEmail = "") {
  const key = decodeURIComponent(encodedKey || "").toLowerCase().trim();
  const fName = decodeURIComponent(encName || "").toLowerCase().trim();
  const fEmail = decodeURIComponent(encEmail || "").toLowerCase().trim();

  const regObj = getDB("cloud_users_registry", {}) || {};
  const usersArr = getDB("users", []) || [];
  const all = [...Object.values(regObj), ...(Array.isArray(usersArr) ? usersArr : [])];

  const u = all.find(item => {
    if (!item || typeof item !== "object") return false;
    const e = String(item.email || "").toLowerCase().trim();
    const n = String(item.name || "").toLowerCase().trim();
    const fn = String(item.fullname || "").toLowerCase().trim();
    const id = String(item.id || "").toLowerCase().trim();
    return (
      (key && ((e && e === key) || (n && n === key) || (fn && fn === key) || (id && id === key))) ||
      (fEmail && e && e === fEmail) ||
      (fName && ((n && n === fName) || (fn && fn === fName)))
    );
  });

  if (!u) {
    alert("لم يتم العثور على بيانات الحساب.");
    return;
  }

  const isBanned = Boolean(u.banned === true || u.isBanned === true);
  const passVal = u.password || u.pass || "غير متوفرة";
  const balVal = Number(u.balanceUSD ?? u.balance ?? 0).toFixed(3);

  const modal = document.getElementById("feature-modal");
  const titleEl = document.getElementById("feature-modal-title");
  const bodyEl = document.getElementById("feature-modal-body");

  if (modal && titleEl && bodyEl) {
    titleEl.innerText = "بيانات الحساب";
    bodyEl.innerHTML = `
      <div style="background:#0f172a;padding:14px;border-radius:12px;line-height:1.9;color:#fff;">
        <p><strong>الاسم:</strong> ${u.fullname || u.name || "-"}</p>
        <p><strong>البريد الإلكتروني:</strong> <span dir="ltr">${u.email || "-"}</span></p>
        <p><strong>كلمة السر:</strong> <span dir="ltr" style="color:#38bdf8;">${passVal}</span></p>
        <p><strong>الرصيد:</strong> $${balVal}</p>
        <p><strong>الحالة:</strong> <span style="color:${isBanned ? "#ef4444" : "#10b981"};">${isBanned ? "محظور" : "نشط"}</span></p>
      </div>
    `;
    modal.classList.remove("hidden");
    modal.style.setProperty("display", "flex", "important");
    modal.style.setProperty("visibility", "visible", "important");
    modal.style.setProperty("opacity", "1", "important");
    modal.style.setProperty("pointer-events", "auto", "important");
    modal.style.setProperty("z-index", "1000000", "important");
  } else {
    alert(
      `الاسم: ${u.fullname || u.name || "-"}\n` +
      `البريد الإلكتروني: ${u.email || "-"}\n` +
      `كلمة السر: ${passVal}\n` +
      `الرصيد: $${balVal}\n` +
      `الحالة: ${isBanned ? "محظور" : "نشط"}`
    );
  }
}

async function changeUserBalanceAdmin(encodedKey, encName = "", encEmail = "") {
  const key = decodeURIComponent(encodedKey || "").toLowerCase().trim();
  const fName = decodeURIComponent(encName || "").toLowerCase().trim();
  const fEmail = decodeURIComponent(encEmail || "").toLowerCase().trim();

  const regObj = getDB("cloud_users_registry", {}) || {};
  let matchedKey = null;
  let targetUser = null;

  for (const k of Object.keys(regObj)) {
    const item = regObj[k];
    if (!item) continue;
    const e = String(item.email || "").toLowerCase().trim();
    const n = String(item.name || "").toLowerCase().trim();
    const fn = String(item.fullname || "").toLowerCase().trim();
    const id = String(item.id || "").toLowerCase().trim();
    if (
      (key && ((e && e === key) || (n && n === key) || (fn && fn === key) || (id && id === key))) ||
      (fEmail && e && e === fEmail) ||
      (fName && ((n && n === fName) || (fn && fn === fName)))
    ) {
      matchedKey = k;
      targetUser = item;
      break;
    }
  }

  const activeUsers = getDB("users", []) || [];
  const activeIdx = Array.isArray(activeUsers)
    ? activeUsers.findIndex(au => {
        if (!au) return false;
        const e = String(au.email || "").toLowerCase().trim();
        const n = String(au.name || "").toLowerCase().trim();
        return (fEmail && e && e === fEmail) || (key && ((e && e === key) || (n && n === key)));
      })
    : -1;

  if (!targetUser && activeIdx < 0) {
    alert("لم يتم العثور على بيانات الحساب.");
    return;
  }

  const currentBal = Number((targetUser?.balanceUSD ?? targetUser?.balance ?? activeUsers[activeIdx]?.balanceUSD ?? 0));
  const input = prompt(
    `الرصيد الحالي لـ ${targetUser?.fullname || targetUser?.name || targetUser?.email || ""}: $${currentBal.toFixed(3)}\nأدخل الرصيد الجديد بالدولار ($):`,
    currentBal.toFixed(3)
  );
  if (input === null) return;

  const nextBal = Number(parseFloat(input));
  if (Number.isNaN(nextBal) || nextBal < 0) {
    alert("⚠️ أدخل رقماً صحيحاً غير سالب.");
    return;
  }

  const roundedBal = Number(nextBal.toFixed(3));
  if (matchedKey && regObj[matchedKey]) {
    regObj[matchedKey].balanceUSD = roundedBal;
    regObj[matchedKey].balance = roundedBal;
    setDB("cloud_users_registry", regObj);
  }

  if (activeIdx >= 0) {
    activeUsers[activeIdx].balanceUSD = roundedBal;
    activeUsers[activeIdx].balance = roundedBal;
    setDB("users", activeUsers);
    if (typeof updateUserUI === "function") updateUserUI();
  }

  const identifier = targetUser?.email || targetUser?.name || activeUsers[activeIdx]?.email || activeUsers[activeIdx]?.name || "";
  if (identifier) {
    await syncUserBalanceToWorker(identifier, roundedBal);
  }

  renderAdminUsersList();
  alert(`✅ تم تحديث الرصيد إلى $${roundedBal.toFixed(3)}.`);
}

async function fetchRemoteDepositRequests() {
  try {
    const res = await fetch(`${ADMIN_SYNC_WORKER_URL}/?action=deposits&_t=${Date.now()}`, {
      method: "GET",
      cache: "no-store"
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data?.deposits)) return data.deposits;
    if (Array.isArray(data?.deposit_requests)) return data.deposit_requests;
    return null;
  } catch (e) {
    return null;
  }
}

async function syncDepositStatusToWorker(requestObj, statusText, newBalanceUSD = null) {
  try {
    await fetch(ADMIN_SYNC_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "update_deposit_request",
        requestId: requestObj.id,
        id: requestObj.id,
        status: statusText,
        userEmail: requestObj.userEmail || "",
        userName: requestObj.userName || "",
        amountUSD: Number(requestObj.amountUSD ?? requestObj.amount ?? 0),
        newBalanceUSD
      })
    });
  } catch (e) {}
}

function mergeDepositRequestsLists(localReqs, remoteReqs) {
  const map = new Map();
  const put = (item) => {
    if (!item || typeof item !== "object") return;
    const key = String(item.id || `${item.userEmail || item.userName || ""}_${item.date || ""}`);
    if (!key) return;
    const prev = map.get(key) || {};
    map.set(key, { ...prev, ...item });
  };
  (Array.isArray(remoteReqs) ? remoteReqs : []).forEach(put);
  (Array.isArray(localReqs) ? localReqs : []).forEach(put);
  return Array.from(map.values());
}

async function renderDepositRequests() {
  const wrap = document.getElementById("deposit-requests-container") || document.getElementById("admin-deposits-list");
  if (!wrap) return;

  const localReqs = getDB("deposit_requests", []) || [];
  const remoteReqs = await fetchRemoteDepositRequests();
  const reqs = Array.isArray(remoteReqs) ? mergeDepositRequestsLists(localReqs, remoteReqs) : localReqs;
  if (Array.isArray(remoteReqs) && reqs.length) {
    setDB("deposit_requests", reqs);
  }

  if (!reqs.length) {
    wrap.innerHTML = `<p style="color:#94a3b8;">لا توجد طلبات إيداع حالياً.</p>`;
    return;
  }

  wrap.innerHTML = reqs.map(r => {
    const statusStr = String(r.status || "معلق").trim();
    const isPending = statusStr === "معلق";
    return `
      <div style="background:#0c1527;border:1px solid rgba(56,189,248,0.2);border-radius:12px;padding:12px;margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>${r.userName || "مستخدم"}</strong>
          <span style="font-size:0.78rem;color:#38bdf8;">${statusStr}</span>
        </div>
        <div style="font-size:0.8rem;color:#cbd5e1;margin-top:4px;">الوسيلة: ${r.methodName || ""} | المبلغ: $${Number(r.amountUSD ?? r.amount ?? 0).toFixed(2)}</div>
        <div style="font-size:0.76rem;color:#94a3b8;margin-top:2px;">المرسل: ${r.sender || ""} | ${r.date || ""}</div>
        ${r.note ? `<div style="font-size:0.76rem;color:#94a3b8;margin-top:2px;">ملاحظة: ${r.note}</div>` : ""}
        ${r.receipt ? `<img src="${r.receipt}" alt="إشعار" style="max-width:160px;max-height:140px;border-radius:8px;margin-top:8px;display:block;">` : ""}
        ${isPending ? `
          <div style="display:flex;gap:8px;margin-top:10px;">
            <button type="button" onclick="approveDepositRequest('${r.id}')" style="background:#10b981;color:#fff;border:none;padding:6px 14px;border-radius:8px;font-size:0.78rem;font-weight:700;cursor:pointer;">موافقة</button>
            <button type="button" onclick="rejectDepositRequest('${r.id}')" style="background:#ef4444;color:#fff;border:none;padding:6px 14px;borde// --- admin.js (الجزء 2/2: المستخدمون، البيانات/الرصيد، زر الحذف، طلبات الإيداع والإشعارات، طرق الإيداع، الإعدادات، والمزامنة) ---

async function syncUserBalanceToWorker(identifier, balanceUSD) {
  if (!identifier) return;
  try {
    await fetch(ADMIN_SYNC_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "set_user_balance",
        identifier,
        balanceUSD: Number(Number(balanceUSD || 0).toFixed(3))
      })
    });
  } catch (e) {}
}

async function syncUserBanToWorker(identifier, banned) {
  if (!identifier) return;
  try {
    await fetch(ADMIN_SYNC_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "ban_user",
        identifier,
        banned: Boolean(banned)
      })
    });
  } catch (e) {}
}

async function sendNotificationToUserStore(targetObj, title, message) {
  let uName = String(targetObj?.userName || "").trim();
  let uEmail = String(targetObj?.userEmail || "").trim();

  const regObj = getDB("cloud_users_registry", {}) || {};
  const allUsers = Object.values(regObj);
  const foundUser = allUsers.find(u => {
    if (!u) return false;
    const ue = String(u.email || "").toLowerCase().trim();
    const un = String(u.name || "").toLowerCase().trim();
    const uf = String(u.fullname || "").toLowerCase().trim();
    return (uEmail && ue === uEmail.toLowerCase()) || (uName && (un === uName.toLowerCase() || uf === uName.toLowerCase()));
  });

  if (foundUser) {
    if (!uEmail && foundUser.email) uEmail = String(foundUser.email).trim();
    if (!uName && (foundUser.name || foundUser.fullname)) uName = String(foundUser.name || foundUser.fullname).trim();
  }

  const notifItem = {
    id: "notif_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
    userName: uName,
    userEmail: uEmail,
    title,
    message,
    date: new Date().toLocaleString("ar-SY"),
    read: false,
    targetAll: false
  };

  const allNotifs = getDB("user_notifications", []) || [];
  allNotifs.unshift(notifItem);
  setDB("user_notifications", allNotifs);

  try {
    await fetch(ADMIN_SYNC_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "add_notification",
        notification: notifItem
      })
    });
  } catch (e) {}

  if (typeof updateNotificationsBadgeUI === "function") {
    try { updateNotificationsBadgeUI(); } catch (e) {}
  }
}

function applyBalanceToAllStores(identifier, deltaUSD) {
  const kLower = String(identifier || "").toLowerCase().trim();
  if (!kLower) return { balanceUSD: null, matchedIdentifier: "" };
  let updatedBalance = null;
  let matchedIdentifier = String(identifier || "").trim();

  const regObj = getDB("cloud_users_registry", {}) || {};
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];
    if (u && ((u.email && u.email.toLowerCase() === kLower) || (u.name && u.name.toLowerCase() === kLower))) {
      const nextB = Number(((Number(u.balanceUSD ?? u.balance ?? 0) + Number(deltaUSD || 0))).toFixed(3));
      u.balanceUSD = nextB;
      u.balance = nextB;
      updatedBalance = nextB;
      matchedIdentifier = u.email || u.name || matchedIdentifier;
    }
  });
  setDB("cloud_users_registry", regObj);

  const activeUsers = getDB("users", []);
  if (Array.isArray(activeUsers) && activeUsers.length) {
    let changedSession = false;
    const nextUsers = activeUsers.map(au => {
      if (!au) return au;
      const match = (au.email && au.email.toLowerCase() === kLower) || (au.name && au.name.toLowerCase() === kLower);
      if (match) {
        const nextB = updatedBalance !== null
          ? updatedBalance
          : Number(((Number(au.balanceUSD ?? au.balance ?? 0) + Number(deltaUSD || 0))).toFixed(3));
        updatedBalance = nextB;
        matchedIdentifier = au.email || au.name || matchedIdentifier;
        changedSession = true;
        return { ...au, balanceUSD: nextB, balance: nextB };
      }
      return au;
    });
    if (changedSession) {
      setDB("users", nextUsers);
      if (typeof updateUserUI === "function") updateUserUI();
    }
  }

  return { balanceUSD: updatedBalance, matchedIdentifier };
}

function renderAdminUsersList() {
  const wrap = document.getElementById("admin-users-list");
  if (!wrap) return;
  const regObj = getDB("cloud_users_registry", {}) || {};
  const list = Object.values(regObj);
  const globalWholesale = Number(getDB("global_wholesale_discount_percent", 0) || 0);

  const globalBoxHTML = `
    <div style="background:#0c1527;border:1px solid rgba(16,185,129,0.35);border-radius:12px;padding:12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
      <div>
        <strong style="color:#10b981;">نسبة خصم الجملة العامة لجميع المحافظات</strong>
        <div style="font-size:0.75rem;color:#94a3b8;">تُطبق على كل المستخدمين والمحافظات ما لم تحدد نسبة خاصة لمستخدم.</div>
      </div>
      <div style="display:flex;gap:6px;align-items:center;">
        <input type="number" step="any" min="0" max="100" id="users-global-wholesale-discount" value="${globalWholesale}" placeholder="%" style="width:75px;background:#050b18;border:1px solid rgba(16,185,129,0.4);border-radius:8px;padding:5px 7px;color:#fff;font-size:0.8rem;">
        <button type="button" onclick="saveGlobalWholesaleDiscount('users-global-wholesale-discount')" style="background:#10b981;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-size:0.78rem;font-weight:700;cursor:pointer;">حفظ للجميع</button>
      </div>
    </div>
  `;

  if (!list.length) {
    wrap.innerHTML = globalBoxHTML + `<p style="color:#94a3b8;">لا يوجد مستخدمون مسجلون.</p>`;
    return;
  }

  wrap.innerHTML = globalBoxHTML + list.map((u, idx) => {
    const rawKey = String(u.email || u.name || u.id || "");
    const safeKey = rawKey.replace(/'/g, "\\'");
    const encKey = encodeURIComponent(rawKey);
    const encName = encodeURIComponent(String(u.fullname || u.name || ""));
    const encEmail = encodeURIComponent(String(u.email || ""));
    const bannedNow = isUserBannedAccount(u);
    const hasCustom = u.wholesaleDiscountPercent !== undefined && u.wholesaleDiscountPercent !== null && u.wholesaleDiscountPercent !== "";
    const currentDisc = hasCustom ? Number(u.wholesaleDiscountPercent) : globalWholesale;
    return `
      <div style="background:#0c1527;border:1px solid rgba(56,189,248,0.2);border-radius:12px;padding:12px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <strong>${u.fullname || u.name}</strong> <span style="font-size:0.75rem;color:#fbbf24;">(${u.role || "عضو"})</span>
          ${bannedNow ? `<span style="font-size:0.74rem;color:#ef4444;font-weight:700;margin-right:6px;">[${USER_BAN_RESTRICTED_MESSAGE}]</span>` : ""}
          <div style="font-size:0.76rem;color:#94a3b8;" dir="ltr">${u.email || ""}</div>
          <div style="font-size:0.8rem;color:#38bdf8;margin-top:3px;">الرصيد: $${Number(u.balanceUSD ?? u.balance ?? 0).toFixed(3)}</div>
          <div style="font-size:0.76rem;color:#10b981;margin-top:2px;">خصم الجملة المطبق: ${currentDisc}% ${hasCustom ? "(خاص)" : "(عام)"}</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <input type="number" step="any" min="0" max="100" id="user-disc-${idx}" value="${hasCustom ? u.wholesaleDiscountPercent : ""}" placeholder="عام ${globalWholesale}%" style="width:82px;background:#050b18;border:1px solid rgba(16,185,129,0.4);border-radius:8px;padding:5px 7px;color:#fff;font-size:0.78rem;">
          <button type="button" onclick="adminSetUserDiscount('${safeKey}', 'user-disc-${idx}')" style="background:#0284c7;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;cursor:pointer;">حفظ</button>
          <button type="button" onclick="viewUserAccountDetails('${encKey}','${encName}','${encEmail}')" style="background:#6366f1;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;cursor:pointer;">البيانات</button>
          <button type="button" onclick="changeUserBalanceAdmin('${encKey}','${encName}','${encEmail}')" style="background:#f59e0b;color:#050b18;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;font-weight:700;cursor:pointer;">تعديل الرصيد</button>
          <button type="button" onclick="adminAdjustUserBalance('${safeKey}', 1)" style="background:#10b981;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;cursor:pointer;">+1$</button>
          <button type="button" onclick="adminToggleBanUser('${safeKey}', ${!bannedNow})" style="background:${bannedNow ? "#0284c7" : "#ef4444"};color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;cursor:pointer;">${bannedNow ? "فك الحظر" : "حظر"}</button>
          <button type="button" onclick="adminDeleteUser('${safeKey}')" style="background:#b91c1c;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;cursor:pointer;">حذف</button>
        </div>
      </div>
    `;
  }).join("");
}

function adminSetUserDiscount(keyVal, inputId) {
  const kLower = String(keyVal || "").toLowerCase().trim();
  const raw = document.getElementById(inputId)?.value;
  let percent = null;
  if (raw !== "" && raw !== undefined) {
    percent = parseFloat(raw);
    if (Number.isNaN(percent) || percent < 0) percent = 0;
    if (percent > 100) percent = 100;
  }

  const regObj = getDB("cloud_users_registry", {}) || {};
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];
    if (u && ((u.email && u.email.toLowerCase() === kLower) || (u.name && u.name.toLowerCase() === kLower))) {
      if (percent === null) delete u.wholesaleDiscountPercent;
      else u.wholesaleDiscountPercent = percent;
    }
  });
  setDB("cloud_users_registry", regObj);

  const activeUsers = getDB("users", []);
  if (Array.isArray(activeUsers) && activeUsers[0]) {
    const au = activeUsers[0];
    if ((au.email && au.email.toLowerCase() === kLower) || (au.name && au.name.toLowerCase() === kLower)) {
      if (percent === null) delete au.wholesaleDiscountPercent;
      else au.wholesaleDiscountPercent = percent;
      setDB("users", activeUsers);
      if (typeof updateUserUI === "function") updateUserUI();
    }
  }

  renderAdminUsersList();
  alert(percent === null
    ? "✅ تم مسح النسبة الخاصة؛ سيتم تطبيق النسبة العامة لجميع المحافظات."
    : `✅ تم حفظ خصم الجملة الخاص (${percent}%) لهذا المستخدم.`);
}

function submitUserUpgrade() {
  const query = (document.getElementById("upgrade-search-input")?.value || "").trim().toLowerCase();
  const role = document.getElementById("upgrade-role-select")?.value || "VIP 1";
  if (!query) return;

  const regObj = getDB("cloud_users_registry", {}) || {};
  let updated = false;
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];
    if (u && ((u.email && u.email.toLowerCase().includes(query)) || (u.name && u.name.toLowerCase().includes(query)) || (u.fullname && u.fullname.toLowerCase().includes(query)))) {
      u.role = role;
      updated = true;
    }
  });
  setDB("cloud_users_registry", regObj);

  const activeUsers = getDB("users", []);
  if (Array.isArray(activeUsers) && activeUsers[0]) {
    const au = activeUsers[0];
    if ((au.email && au.email.toLowerCase().includes(query)) || (au.name && au.name.toLowerCase().includes(query))) {
      au.role = role;
      setDB("users", activeUsers);
      if (typeof updateUserUI === "function") updateUserUI();
    }
  }

  renderAdminUsersList();
  alert(updated ? `✅ تم تحديث المستوى إلى ${role}.` : "⚠️ لم يتم العثور على المستخدم.");
}

async function adminAdjustUserBalance(keyVal, deltaUSD) {
  const res = applyBalanceToAllStores(keyVal, deltaUSD);
  if (res.balanceUSD !== null) {
    await syncUserBalanceToWorker(res.matchedIdentifier || keyVal, res.balanceUSD);
  }
  renderAdminUsersList();
}

async function adminToggleBanUser(keyVal, shouldBan) {
  const kLower = String(keyVal || "").toLowerCase().trim();
  const banFlag = Boolean(shouldBan);
  let matchedId = String(keyVal || "").trim();

  const regObj = getDB("cloud_users_registry", {}) || {};
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];
    if (u && ((u.email && u.email.toLowerCase() === kLower) || (u.name && u.name.toLowerCase() === kLower))) {
      u.banned = banFlag;
      u.isBanned = banFlag;
      matchedId = u.email || u.name || matchedId;
    }
  });
  setDB("cloud_users_registry", regObj);

  const activeUsers = getDB("users", []);
  if (Array.isArray(activeUsers) && activeUsers.length) {
    const nextUsers = activeUsers.map(au => {
      if (!au) return au;
      const match = (au.email && au.email.toLowerCase() === kLower) || (au.name && au.name.toLowerCase() === kLower);
      if (match) {
        matchedId = au.email || au.name || matchedId;
        return { ...au, banned: banFlag, isBanned: banFlag };
      }
      return au;
    });
    setDB("users", nextUsers);
  }

  await syncUserBanToWorker(matchedId, banFlag);
  enforceActiveUserBanLock();
  renderAdminUsersList();
  alert(banFlag ? `✅ ${USER_BAN_RESTRICTED_MESSAGE}` : "✅ تم رفع الحظر عن الحساب.");
}

async function adminDeleteUser(keyVal) {
  const kLower = String(keyVal || "").toLowerCase().trim();
  if (!kLower) return;

  if (kLower === "fhdsd686@gmail.com") {
    alert("⚠️ لا يمكن حذف حساب الإدارة الرئيسي.");
    return;
  }

  if (!confirm("هل أنت متأكد من حذف هذا الحساب نهائياً؟")) return;

  let matchedId = String(keyVal || "").trim();

  const regObj = getDB("cloud_users_registry", {}) || {};
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];
    if (!u) return;
    const match =
      k.toLowerCase().trim() === kLower ||
      (u.email && String(u.email).toLowerCase().trim() === kLower) ||
      (u.name && String(u.name).toLowerCase().trim() === kLower);
    if (match) {
      matchedId = u.email || u.name || matchedId;
      delete regObj[k];
    }
  });
  setDB("cloud_users_registry", regObj);

  const activeUsers = getDB("users", []);
  if (Array.isArray(activeUsers) && activeUsers.length) {
    const filteredActive = activeUsers.filter(au => {
      if (!au) return true;
      const match =
        (au.email && String(au.email).toLowerCase().trim() === kLower) ||
        (au.name && String(au.name).toLowerCase().trim() === kLower);
      return !match;
    });
    setDB("users", filteredActive);
    if (typeof updateUserUI === "function") updateUserUI();
  }

  try {
    await fetch(ADMIN_SYNC_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "delete_user",
        identifier: matchedId
      })
    });
  } catch (e) {}

  renderAdminUsersList();
  alert("✅ تم حذف الحساب.");
}

function viewUserAccountDetails(encodedKey, encName = "", encEmail = "") {
  const key = decodeURIComponent(encodedKey || "").toLowerCase().trim();
  const fName = decodeURIComponent(encName || "").toLowerCase().trim();
  const fEmail = decodeURIComponent(encEmail || "").toLowerCase().trim();

  const regObj = getDB("cloud_users_registry", {}) || {};
  const usersArr = getDB("users", []) || [];
  const all = [...Object.values(regObj), ...(Array.isArray(usersArr) ? usersArr : [])];

  const u = all.find(item => {
    if (!item || typeof item !== "object") return false;
    const e = String(item.email || "").toLowerCase().trim();
    const n = String(item.name || "").toLowerCase().trim();
    const fn = String(item.fullname || "").toLowerCase().trim();
    const id = String(item.id || "").toLowerCase().trim();
    return (
      (key && ((e && e === key) || (n && n === key) || (fn && fn === key) || (id && id === key))) ||
      (fEmail && e && e === fEmail) ||
      (fName && ((n && n === fName) || (fn && fn === fName)))
    );
  });

  if (!u) {
    alert("لم يتم العثور على بيانات الحساب.");
    return;
  }

  const isBanned = Boolean(u.banned === true || u.isBanned === true);
  const passVal = u.password || u.pass || "غير متوفرة";
  const balVal = Number(u.balanceUSD ?? u.balance ?? 0).toFixed(3);

  const modal = document.getElementById("feature-modal");
  const titleEl = document.getElementById("feature-modal-title");
  const bodyEl = document.getElementById("feature-modal-body");

  if (modal && titleEl && bodyEl) {
    titleEl.innerText = "بيانات الحساب";
    bodyEl.innerHTML = `
      <div style="background:#0f172a;padding:14px;border-radius:12px;line-height:1.9;color:#fff;">
        <p><strong>الاسم:</strong> ${u.fullname || u.name || "-"}</p>
        <p><strong>البريد الإلكتروني:</strong> <span dir="ltr">${u.email || "-"}</span></p>
        <p><strong>كلمة السر:</strong> <span dir="ltr" style="color:#38bdf8;">${passVal}</span></p>
        <p><strong>الرصيد:</strong> $${balVal}</p>
        <p><strong>الحالة:</strong> <span style="color:${isBanned ? "#ef4444" : "#10b981"};">${isBanned ? "محظور" : "نشط"}</span></p>
      </div>
    `;
    modal.classList.remove("hidden");
    modal.style.setProperty("display", "flex", "important");
    modal.style.setProperty("visibility", "visible", "important");
    modal.style.setProperty("opacity", "1", "important");
    modal.style.setProperty("pointer-events", "auto", "important");
    modal.style.setProperty("z-index", "1000000", "important");
  } else {
    alert(
      `الاسم: ${u.fullname || u.name || "-"}\n` +
      `البريد الإلكتروني: ${u.email || "-"}\n` +
      `كلمة السر: ${passVal}\n` +
      `الرصيد: $${balVal}\n` +
      `الحالة: ${isBanned ? "محظور" : "نشط"}`
    );
  }
}

async function changeUserBalanceAdmin(encodedKey, encName = "", encEmail = "") {
  const key = decodeURIComponent(encodedKey || "").toLowerCase().trim();
  const fName = decodeURIComponent(encName || "").toLowerCase().trim();
  const fEmail = decodeURIComponent(encEmail || "").toLowerCase().trim();

  const regObj = getDB("cloud_users_registry", {}) || {};
  let matchedKey = null;
  let targetUser = null;

  for (const k of Object.keys(regObj)) {
    const item = regObj[k];
    if (!item) continue;
    const e = String(item.email || "").toLowerCase().trim();
    const n = String(item.name || "").toLowerCase().trim();
    const fn = String(item.fullname || "").toLowerCase().trim();
    const id = String(item.id || "").toLowerCase().trim();
    if (
      (key && ((e && e === key) || (n && n === key) || (fn && fn === key) || (id && id === key))) ||
      (fEmail && e && e === fEmail) ||
      (fName && ((n && n === fName) || (fn && fn === fName)))
    ) {
      matchedKey = k;
      targetUser = item;
      break;
    }
  }

  const activeUsers = getDB("users", []) || [];
  const activeIdx = Array.isArray(activeUsers)
    ? activeUsers.findIndex(au => {
        if (!au) return false;
        const e = String(au.email || "").toLowerCase().trim();
        const n = String(au.name || "").toLowerCase().trim();
        return (fEmail && e && e === fEmail) || (key && ((e && e === key) || (n && n === key)));
      })
    : -1;

  if (!targetUser && activeIdx < 0) {
    alert("لم يتم العثور على بيانات الحساب.");
    return;
  }

  const currentBal = Number((targetUser?.balanceUSD ?? targetUser?.balance ?? activeUsers[activeIdx]?.balanceUSD ?? 0));
  const input = prompt(
    `الرصيد الحالي لـ ${targetUser?.fullname || targetUser?.name || targetUser?.email || ""}: $${currentBal.toFixed(3)}\nأدخل الرصيد الجديد بالدولار ($):`,
    currentBal.toFixed(3)
  );
  if (input === null) return;

  const nextBal = Number(parseFloat(input));
  if (Number.isNaN(nextBal) || nextBal < 0) {
    alert("⚠️ أدخل رقماً صحيحاً غير سالب.");
    return;
  }

  const roundedBal = Number(nextBal.toFixed(3));
  if (matchedKey && regObj[matchedKey]) {
    regObj[matchedKey].balanceUSD = roundedBal;
    regObj[matchedKey].balance = roundedBal;
    setDB("cloud_users_registry", regObj);
  }

  if (activeIdx >= 0) {
    activeUsers[activeIdx].balanceUSD = roundedBal;
    activeUsers[activeIdx].balance = roundedBal;
    setDB("users", activeUsers);
    if (typeof updateUserUI === "function") updateUserUI();
  }

  const identifier = targetUser?.email || targetUser?.name || activeUsers[activeIdx]?.email || activeUsers[activeIdx]?.name || "";
  if (identifier) {
    await syncUserBalanceToWorker(identifier, roundedBal);
  }

  renderAdminUsersList();
  alert(`✅ تم تحديث الرصيد إلى $${roundedBal.toFixed(3)}.`);
}

async function fetchRemoteDepositRequests() {
  try {
    const res = await fetch(`${ADMIN_SYNC_WORKER_URL}/?action=deposits&_t=${Date.now()}`, {
      method: "GET",
      cache: "no-store"
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data?.deposits)) return data.deposits;
    if (Array.isArray(data?.deposit_requests)) return data.deposit_requests;
    return null;
  } catch (e) {
    return null;
  }
}

async function syncDepositStatusToWorker(requestObj, statusText, newBalanceUSD = null) {
  try {
    await fetch(ADMIN_SYNC_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "update_deposit_request",
        requestId: requestObj.id,
        id: requestObj.id,
        status: statusText,
        userEmail: requestObj.userEmail || "",
        userName: requestObj.userName || "",
        amountUSD: Number(requestObj.amountUSD ?? requestObj.amount ?? 0),
        newBalanceUSD
      })
    });
  } catch (e) {}
}

function mergeDepositRequestsLists(localReqs, remoteReqs) {
  const map = new Map();
  const put = (item) => {
    if (!item || typeof item !== "object") return;
    const key = String(item.id || `${item.userEmail || item.userName || ""}_${item.date || ""}`);
    if (!key) return;
    const prev = map.get(key) || {};
    map.set(key, { ...prev, ...item });
  };
  (Array.isArray(remoteReqs) ? remoteReqs : []).forEach(put);
  (Array.isArray(localReqs) ? localReqs : []).forEach(put);
  return Array.from(map.values());
}

async function renderDepositRequests() {
  const wrap = document.getElementById("deposit-requests-container") || document.getElementById("admin-deposits-list");
  if (!wrap) return;

  const localReqs = getDB("deposit_requests", []) || [];
  const remoteReqs = await fetchRemoteDepositRequests();
  const reqs = Array.isArray(remoteReqs) ? mergeDepositRequestsLists(localReqs, remoteReqs) : localReqs;
  if (Array.isArray(remoteReqs) && reqs.length) {
    setDB("deposit_requests", reqs);
  }

  if (!reqs.length) {
    wrap.innerHTML = `<p style="color:#94a3b8;">لا توجد طلبات إيداع حالياً.</p>`;
    return;
  }

  wrap.innerHTML = reqs.map(r => {
    const statusStr = String(r.status || "معلق").trim();
    const isPending = statusStr === "معلق";
    return `
      <div style="background:#0c1527;border:1px solid rgba(56,189,248,0.2);border-radius:12px;padding:12px;margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>${r.userName || "مستخدم"}</strong>
          <span style="font-size:0.78rem;color:#38bdf8;">${statusStr}</span>
        </div>
        <div style="font-size:0.8rem;color:#cbd5e1;margin-top:4px;">الوسيلة: ${r.methodName || ""} | المبلغ: $${Number(r.amountUSD ?? r.amount ?? 0).toFixed(2)}</div>
        <div style="font-size:0.76rem;color:#94a3b8;margin-top:2px;">المرسل: ${r.sender || ""} | ${r.date || ""}</div>
        ${r.note ? `<div style="font-size:0.76rem;color:#94a3b8;margin-top:2px;">ملاحظة: ${r.note}</div>` : ""}
        ${r.receipt ? `<img src="${r.receipt}" alt="إشعار" style="max-width:160px;max-height:140px;border-radius:8px;margin-top:8px;display:block;">` : ""}
        ${isPending ? `
          <div style="display:flex;gap:8px;margin-top:10px;">
            <button type="button" onclick="approveDepositRequest('${r.id}')" style="background:#10b981;color:#fff;border:none;padding:6px 14px;border-radius:8px;font-size:0.78rem;font-weight:700;cursor:pointer;">موافقة</button>
            <button type="button" onclick="rejectDepositRequest('${r.id}')" style="background:#ef4444;color:#fff;border:none;padding:6px 14px;border-radius:8px;font-size:0.78rem;font-weight:700;cursor:pointer;">إلغاء</button>
          </div>
        ` : ""}
      </div>
    `;
  }).join("");
}

async function approveDepositRequest(reqId) {
  const reqs = getDB("deposit_requests", []) || [];
  const target = reqs.find(r => String(r.id) === String(reqId));
  if (!target) return;

  target.status = "مقبول ✓";
  setDB("deposit_requests", reqs);

  const addAmt = Number(target.amountUSD !== undefined ? target.amountUSD : (target.amount || 0));
  const uKey = (target.userEmail || target.userName || "").trim();
  let nextBal = null;
  if (uKey && addAmt > 0) {
    const applied = applyBalanceToAllStores(uKey, addAmt);
    nextBal = applied.balanceUSD;
    if (nextBal !== null) {
      await syncUserBalanceToWorker(applied.matchedIdentifier || uKey, nextBal);
    }
  }

  await sendNotificationToUserStore(
    target,
    "تم قبول طلب الإيداع ✅",
    `تمت الموافقة على إيداعك بقيمة $${addAmt.toFixed(2)} عبر ${target.methodName || "الوسيلة المختارة"}${nextBal !== null ? ` — رصيدك الحالي: $${nextBal.toFixed(3)}` : ""}.`
  );

  await syncDepositStatusToWorker(target, "مقبول ✓", nextBal);
  renderDepositRequests();
  renderAdminStats();
  alert("✅ تم قبول طلب الإيداع وإضافة الرصيد وإرسال الإشعار.");
}

async function rejectDepositRequest(reqId) {
  const reqs = getDB("deposit_requests", []) || [];
  const target = reqs.find(r => String(r.id) === String(reqId));
  if (!target) return;

  target.status = "ملغي ✕";
  setDB("deposit_requests", reqs);

  const amt = Number(target.amountUSD !== undefined ? target.amountUSD : (target.amount || 0));
  await sendNotificationToUserStore(
    target,
    "تم إلغاء طلب الإيداع ✕",
    `تم إلغاء طلب الإيداع بقيمة $${amt.toFixed(2)} عبر ${target.methodName || "الوسيلة المختارة"}.`
  );

  await syncDepositStatusToWorker(target, "ملغي ✕", null);
  renderDepositRequests();
  renderAdminStats();
}

function handleAddDepositMethod(e) {
  e.preventDefault();
  const name = (document.getElementById("method-name")?.value || "").trim();
  const account = (document.getElementById("method-account")?.value || "").trim();
  const currency = (document.getElementById("method-currency")?.value || "USD").trim();
  const defaultGlobalRate = Number(getDB("global_deposit_rate", 155) || 155);
  const rate = parseFloat(document.getElementById("method-rate")?.value || String(defaultGlobalRate)) || defaultGlobalRate;
  const qrImage = (document.getElementById("method-qr")?.value || "").trim();
  const icon = (document.getElementById("method-icon")?.value || "").trim();
  if (!name || !account) return;

  const fallback = typeof initialDepositMethods !== "undefined" ? initialDepositMethods : [];
  const methods = getDB("depositMethods", fallback) || [];
  methods.push({
    id: "dep_" + Date.now(),
    name,
    account,
    currency,
    rate,
    qrImage: qrImage || `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(account)}`,
    icon: icon || "https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=100&q=80"
  });
  setDB("depositMethods", methods);
  renderDepositMethodsAdmin();
  if (typeof renderDepositMethods === "function") renderDepositMethods();
  alert("✅ تم حفظ طريقة الإيداع.");
}

function renderDepositMethodsAdmin() {
  const wrap = document.getElementById("admin-methods-container");
  if (!wrap) return;
  const fallback = typeof initialDepositMethods !== "undefined" ? initialDepositMethods : [];
  const methods = getDB("depositMethods", fallback) || [];
  const defaultRate = Number(getDB("global_deposit_rate", methods[0]?.rate || 155) || 155);

  const globalRateBox = `
    <div style="background:#0c1527;border:1px solid rgba(56,189,248,0.35);border-radius:12px;padding:12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
      <div>
        <strong style="color:#38bdf8;">سعر صرف الإيداع العام (1$ مقابل ل.س):</strong>
        <div style="font-size:0.75rem;color:#94a3b8;margin-top:2px;">تحديث السعر هنا يحدّث جميع وسائل الإيداع فوراً.</div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <input type="number" step="any" min="0.001" id="admin-global-deposit-rate" value="${defaultRate}" style="width:95px;background:#050b18;border:1px solid rgba(56,189,248,0.4);border-radius:8px;padding:6px 8px;color:#fff;font-size:0.82rem;">
        <button type="button" onclick="adminApplyGlobalDepositRate()" style="background:#10b981;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-size:0.78rem;font-weight:700;cursor:pointer;">تطبيق على الكل</button>
      </div>
    </div>
  `;

  if (!methods.length) {
    wrap.innerHTML = globalRateBox + `<p style="color:#94a3b8;">لا توجد وسائل إيداع مضافة حالياً.</p>`;
    return;
  }

  wrap.innerHTML = globalRateBox + methods.map((m, idx) => {
    const currentRate = Number(m.rate || defaultRate || 155);
    return `
      <div style="background:#0c1527;border:1px solid rgba(56,189,248,0.2);border-radius:12px;padding:12px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <strong>${m.name}</strong> <span style="font-size:0.76rem;color:#38bdf8;">(${m.currency || "USD"})</span>
          <div style="font-size:0.78rem;color:#94a3b8;" dir="ltr">${m.account}</div>
          <div style="font-size:0.78rem;color:#10b981;margin-top:2px;">السعر الحالي: 1$ = ${currentRate} ل.س</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <input type="number" step="any" min="0.001" id="method-rate-input-${idx}" value="${currentRate}" style="width:85px;background:#050b18;border:1px solid rgba(56,189,248,0.35);border-radius:8px;padding:5px 7px;color:#fff;font-size:0.78rem;">
          <button type="button" onclick="adminUpdateMethodRate('${m.id}', 'method-rate-input-${idx}')" style="background:#0284c7;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;font-weight:700;cursor:pointer;">حفظ السعر</button>
          <button type="button" onclick="deleteDepositMethodById('${m.id}')" style="background:#ef4444;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;cursor:pointer;">حذف</button>
        </div>
      </div>
    `;
  }).join("");
}

function adminUpdateMethodRate(methodId, inputId) {
  const raw = document.getElementById(inputId)?.value;
  const nextRate = parseFloat(raw);
  if (Number.isNaN(nextRate) || nextRate <= 0) {
    alert("⚠️ أدخل سعر صرف صحيحاً أكبر من صفر.");
    return;
  }

  const fallback = typeof initialDepositMethods !== "undefined" ? initialDepositMethods : [];
  const methods = getDB("depositMethods", fallback) || [];
  const updated = methods.map(m => (m.id === methodId ? { ...m, rate: nextRate } : m));
  setDB("depositMethods", updated);
  renderDepositMethodsAdmin();
  if (typeof renderDepositMethods === "function") renderDepositMethods();
  alert(`✅ تم تحديث سعر الصرف إلى ${nextRate} ل.س.`);
}

function adminApplyGlobalDepositRate() {
  const raw = document.getElementById("admin-global-deposit-rate")?.value;
  const nextRate = parseFloat(raw);
  if (Number.isNaN(nextRate) || nextRate <= 0) {
    alert("⚠️ أدخل سعر صرف صحيحاً أكبر من صفر.");
    return;
  }

  setDB("global_deposit_rate", nextRate);
  const fallback = typeof initialDepositMethods !== "undefined" ? initialDepositMethods : [];
  const methods = getDB("depositMethods", fallback) || [];
  const updated = methods.map(m => ({ ...m, rate: nextRate }));
  setDB("depositMethods", updated);

  renderDepositMethodsAdmin();
  if (typeof renderDepositMethods === "function") renderDepositMethods();
  alert(`✅ تم تطبيق سعر الصرف (${nextRate} ل.س) على جميع وسائل الإيداع.`);
}

function deleteDepositMethodById(id) {
  const fallback = typeof initialDepositMethods !== "undefined" ? initialDepositMethods : [];
  const methods = (getDB("depositMethods", fallback) || []).filter(m => m.id !== id);
  setDB("depositMethods", methods);
  renderDepositMethodsAdmin();
  if (typeof renderDepositMethods === "function") renderDepositMethods();
}

function loadSiteSettingsForm() {
  const s = getDB("site_settings", {}) || {};
  if (document.getElementById("setting-site-name")) document.getElementById("setting-site-name").value = s.name || s.siteName || "Mohannad kard";
  if (document.getElementById("setting-whatsapp-number")) document.getElementById("setting-whatsapp-number").value = s.whatsapp || getDB("admin_whatsapp", "0957455972");
  if (document.getElementById("setting-whatsapp-channel")) document.getElementById("setting-whatsapp-channel").value = s.whatsappChannel || getDB("whatsapp_channel_link", "") || "";
  if (document.getElementById("setting-site-logo")) document.getElementById("setting-site-logo").value = s.logo || "";
  if (document.getElementById("setting-site-banner")) document.getElementById("setting-site-banner").value = Array.isArray(s.banners) ? s.banners.join("\n") : "";
  if (document.getElementById("setting-splash-image")) document.getElementById("setting-splash-image").value = s.splashImage || "";
  if (document.getElementById("setting-og-image")) document.getElementById("setting-og-image").value = localStorage.getItem("og_image_setting") || "";
  if (document.getElementById("setting-og-desc")) document.getElementById("setting-og-desc").value = localStorage.getItem("og_desc_setting") || "";
}

function handleSiteSettingsUpdate(e) {
  e.preventDefault();
  const name = (document.getElementById("setting-site-name")?.value || "Mohannad kard").trim();
  const whatsapp = (document.getElementById("setting-whatsapp-number")?.value || "0957455972").trim();
  const whatsappChannel = (document.getElementById("setting-whatsapp-channel")?.value || "").trim();
  const logo = (document.getElementById("setting-site-logo")?.value || "").trim();
  const banners = (document.getElementById("setting-site-banner")?.value || "").split("\n").map(x => x.trim()).filter(Boolean);
  const splashImage = (document.getElementById("setting-splash-image")?.value || "").trim();
  const ogImage = (document.getElementById("setting-og-image")?.value || "").trim();
  const ogDesc = (document.getElementById("setting-og-desc")?.value || "").trim();

  setDB("admin_whatsapp", whatsapp);
  setDB("whatsapp_channel_link", whatsappChannel);
  setDB("site_settings", { name, siteName: name, whatsapp, whatsappChannel, logo, banners, splashImage });

  if (ogImage) localStorage.setItem("og_image_setting", ogImage);
  if (ogDesc) localStorage.setItem("og_desc_setting", ogDesc);

  if (typeof loadSiteSettings === "function") loadSiteSettings();
  alert("✅ تم حفظ إعدادات المتجر بنجاح.");
}

(function attachAdminWorkerSync() {
  async function fetchRemoteUsersSafely() {
    try {
      const res = await fetch(`${ADMIN_SYNC_WORKER_URL}/?action=users&_t=${Date.now()}`, {
        method: "GET",
        cache: "no-store"
      });
      if (!res.ok) return null;
      const data = await res.json();
      return Array.isArray(data?.users) ? data.users : null;
    } catch (e) {
      return null;
    }
  }

  function applyRemoteUsersToLocal(remoteUsers) {
    if (!Array.isArray(remoteUsers) || !remoteUsers.length) return;

    const regObj = getDB("cloud_users_registry", {}) || {};
    remoteUsers.forEach(ru => {
      if (!ru || typeof ru !== "object") return;
      const key = String(ru.email || ru.name || ru.id || "").toLowerCase().trim();
      if (!key) return;
      const prev = regObj[key] || {};
      const bal = Number(ru.balanceUSD ?? ru.balance ?? prev.balanceUSD ?? prev.balance ?? 0) || 0;
      const banFlag = Boolean(ru.banned === true || ru.isBanned === true || prev.banned === true || prev.isBanned === true);
      regObj[key] = {
        ...prev,
        ...ru,
        balanceUSD: bal,
        balance: bal,
        banned: banFlag,
        isBanned: banFlag
      };
    });
    setDB("cloud_users_registry", regObj);

    const activeUsers = getDB("users", []);
    if (Array.isArray(activeUsers) && activeUsers.length) {
      let changed = false;
      const nextActive = activeUsers.map(au => {
        if (!au) return au;
        const auKey = String(au.email || au.name || au.id || "").toLowerCase().trim();
        const match = remoteUsers.find(ru => {
          const rk = String(ru.email || ru.name || ru.id || "").toLowerCase().trim();
          return rk && auKey && rk === auKey;
        });
        if (match) {
          const bal = Number(match.balanceUSD ?? match.balance ?? au.balanceUSD ?? au.balance ?? 0) || 0;
          const banFlag = Boolean(match.banned === true || match.isBanned === true);
          changed = true;
          return { ...au, ...match, balanceUSD: bal, balance: bal, banned: banFlag, isBanned: banFlag };
        }
        return au;
      });
      if (changed) {
        setDB("users", nextActive);
        if (typeof updateUserUI === "function") updateUserUI();
      }
    }

    enforceActiveUserBanLock();
  }

  async function refreshAdminUsersFromKV() {
    const remoteUsers = await fetchRemoteUsersSafely();
    if (!remoteUsers) {
      enforceActiveUserBanLock();
      return;
    }
    applyRemoteUsersToLocal(remoteUsers);
    if (typeof renderAdminUsersList === "function") {
      try { renderAdminUsersList(); } catch (e) {}
    }
  }

  setTimeout(() => {
    enforceActiveUserBanLock();
    refreshAdminUsersFromKV();
    if (typeof renderDepositRequests === "function") {
      renderDepositRequests();
    }
  }, 500);
})();

(function hookAdminPricingRefresh() {
  function refreshAllPricesUI() {
    try {
      if (typeof renderAdminProductsTable === "function") renderAdminProductsTable();
    } catch (e) {}
    try {
      if (typeof onPackageSelectChange === "function") onPackageSelectChange();
    } catch (e) {}
  }

  [
    "saveGlobalProfitPercent",
    "saveCategoryOffer",
    "saveGlobalWholesaleDiscount",
    "adminSetUserDiscount"
  ].forEach(fnName => {
    if (typeof window[fnName] === "function" && !window["__mkHooked_" + fnName]) {
      const origFn = window[fnName];
      window["__mkHooked_" + fnName] = true;
      window[fnName] = function (...args) {
        const res = origFn.apply(this, args);
        refreshAllPricesUI();
        return res;
      };
    }
  });
})();
