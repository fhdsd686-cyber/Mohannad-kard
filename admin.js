// --- admin.js (الجزء 1/2: لوحة الإدارة، الأقسام، المنتجات، العروض، والربط مع API المورد) ---[span_1](start_span)[span_1](end_span)

let supplierCatalogCache = [];[span_2](start_span)[span_2](end_span)
const USER_BAN_RESTRICTED_MESSAGE = "تم تقييد حسابك من الإدارة";[span_3](start_span)[span_3](end_span)
const ADMIN_SYNC_WORKER_URL = (typeof SUPPLIER_WORKER_URL !== "undefined")
  ? SUPPLIER_WORKER_URL
  : "https://rapid-dew-4b71.fhdsd686.workers.dev";[span_4](start_span)[span_4](end_span)

function isUserBannedAccount(u) {
  if (!u || typeof u !== "object") return false;[span_5](start_span)[span_5](end_span)
  return Boolean(u.banned === true || u.isBanned === true);[span_6](start_span)[span_6](end_span)
}

function getBannedUserForCurrentSession() {
  const users = getDB("users", []);[span_7](start_span)[span_7](end_span)
  const cur = Array.isArray(users) && users[0] ? users[0] : null;[span_8](start_span)[span_8](end_span)
  if (!cur || !cur.name || cur.name === "زائر") return null;[span_9](start_span)[span_9](end_span)

  if (isUserBannedAccount(cur)) return cur;[span_10](start_span)[span_10](end_span)

  const regObj = getDB("cloud_users_registry", {}) || {};[span_11](start_span)[span_11](end_span)
  const curEmail = String(cur.email || "").toLowerCase().trim();[span_12](start_span)[span_12](end_span)
  const curName = String(cur.name || "").toLowerCase().trim();[span_13](start_span)[span_13](end_span)
  const matched = Object.values(regObj).find(u => {
    if (!u) return false;[span_14](start_span)[span_14](end_span)
    const e = String(u.email || "").toLowerCase().trim();[span_15](start_span)[span_15](end_span)
    const n = String(u.name || "").toLowerCase().trim();[span_16](start_span)[span_16](end_span)
    return (curEmail && e && e === curEmail) || (curName && n && n === curName);[span_17](start_span)[span_17](end_span)
  });[span_18](start_span)[span_18](end_span)

  if (matched && isUserBannedAccount(matched)) return matched;[span_19](start_span)[span_19](end_span)
  return null;[span_20](start_span)[span_20](end_span)
}

function enforceActiveUserBanLock() {
  const bannedUser = getBannedUserForCurrentSession();[span_21](start_span)[span_21](end_span)
  let overlay = document.getElementById("mk-user-ban-lock-overlay");[span_22](start_span)[span_22](end_span)

  if (!bannedUser) {
    if (overlay) overlay.remove();[span_23](start_span)[span_23](end_span)
    return false;[span_24](start_span)[span_24](end_span)
  }

  if (!overlay) {
    overlay = document.createElement("div");[span_25](start_span)[span_25](end_span)
    overlay.id = "mk-user-ban-lock-overlay";[span_26](start_span)[span_26](end_span)
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:999999;background:rgba(5,11,24,0.97);color:#fff;display:flex;align-items:center;justify-content:center;padding:20px;text-align:center;";[span_27](start_span)[span_27](end_span)
    overlay.innerHTML = `
      <div style="max-width:420px;width:100%;background:#0c1527;border:1px solid rgba(239,68,68,0.5);border-radius:18px;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
        <div style="font-size:2.2rem;margin-bottom:10px;">⛔</div>
        <h3 id="mk-ban-modal-title" style="margin:0 0 10px;color:#ef4444;font-size:1.2rem;">${USER_BAN_RESTRICTED_MESSAGE}</h3>
        <p style="margin:0 0 18px;color:#cbd5e1;font-size:0.88rem;line-height:1.7;">
          لا يمكنك استخدام خدمات الموقع أو الشراء أو الإيداع حتى يتم رفع الحظر.
        </p>
        <button type="button" onclick="if(typeof logoutUser==='function'){logoutUser();}else{localStorage.removeItem('mk_v2_users');localStorage.removeItem('users');location.reload();}" style="background:#ef4444;color:#fff;border:none;padding:10px 18px;border-radius:10px;font-weight:700;cursor:pointer;">تسجيل الخروج</button>
      </div>
    `;[span_28](start_span)[span_28](end_span)
    document.body.appendChild(overlay);[span_29](start_span)[span_29](end_span)
  } else {
    const titleEl = overlay.querySelector("#mk-ban-modal-title");[span_30](start_span)[span_30](end_span)
    if (titleEl) titleEl.textContent = USER_BAN_RESTRICTED_MESSAGE;[span_31](start_span)[span_31](end_span)
  }
  return true;[span_32](start_span)[span_32](end_span)
}

(function installBanGuardOnStoreActions() {
  const guardedFnNames = [
    "openCategory",
    "handleServiceOrder",
    "openDepositModal",
    "handleDepositSubmit",
    "openFeatureModal"
  ];[span_33](start_span)[span_33](end_span)

  guardedFnNames.forEach(fnName => {
    if (typeof window[fnName] === "function" && !window["__banWrapped_" + fnName]) {
      const orig = window[fnName];[span_34](start_span)[span_34](end_span)
      window["__banWrapped_" + fnName] = function (...args) {
        if (enforceActiveUserBanLock()) {
          alert(USER_BAN_RESTRICTED_MESSAGE);[span_35](start_span)[span_35](end_span)
          return;[span_36](start_span)[span_36](end_span)
        }
        return orig.apply(this, args);[span_37](start_span)[span_37](end_span)
      };[span_38](start_span)[span_38](end_span)
    }
  });[span_39](start_span)[span_39](end_span)
})();[span_40](start_span)[span_40](end_span)

function isAdminSessionCheck(u) {
  if (!u || typeof u !== "object") return false;[span_41](start_span)[span_41](end_span)
  if (typeof isCurrentUserAdmin === "function") {
    return isCurrentUserAdmin(u);[span_42](start_span)[span_42](end_span)
  }
  const e = String(u.email || "").toLowerCase().trim();[span_43](start_span)[span_43](end_span)
  return Boolean(e === "fhdsd686@gmail.com" && (u.isAdmin === true || u.role === "الأسطورة"));[span_44](start_span)[span_44](end_span)
}

function openAdminPanel() {
  if (typeof toggleSidebar === "function") toggleSidebar(false);[span_45](start_span)[span_45](end_span)
  const users = getDB("users", []);[span_46](start_span)[span_46](end_span)
  const currentUser = Array.isArray(users) && users[0] ? users[0] : null;[span_47](start_span)[span_47](end_span)
  if (!currentUser || !isAdminSessionCheck(currentUser)) {
    alert("⚠️ هذه اللوحة مخصصة لحساب الإدارة فقط.");[span_48](start_span)[span_48](end_span)
    return;[span_49](start_span)[span_49](end_span)
  }

  const wrapper = document.getElementById("admin-wrapper");[span_50](start_span)[span_50](end_span)
  if (wrapper) {
    wrapper.classList.remove("hidden");[span_51](start_span)[span_51](end_span)
    wrapper.style.setProperty("display", "block", "important");[span_52](start_span)[span_52](end_span)
    wrapper.style.setProperty("visibility", "visible", "important");[span_53](start_span)[span_53](end_span)
    wrapper.style.setProperty("opacity", "1", "important");[span_54](start_span)[span_54](end_span)
    wrapper.style.setProperty("pointer-events", "auto", "important");[span_55](start_span)[span_55](end_span)
    wrapper.style.setProperty("z-index", "95000", "important");[span_56](start_span)[span_56](end_span)
  }

  try { syncMaintenanceButtonUI(); } catch (e) {}[span_57](start_span)[span_57](end_span)
  try { refreshAdminSelectors(); } catch (e) {}[span_58](start_span)[span_58](end_span)
  try { renderAdminStats(); } catch (e) {}[span_59](start_span)[span_59](end_span)
  try { renderAdminCategoriesTable(); } catch (e) {}[span_60](start_span)[span_60](end_span)
  try { renderAdminProductsTable(); } catch (e) {}[span_61](start_span)[span_61](end_span)
  try { renderAdminUsersList(); } catch (e) {}[span_62](start_span)[span_62](end_span)
  try { renderDepositRequests(); } catch (e) {}[span_63](start_span)[span_63](end_span)
  try { renderDepositMethodsAdmin(); } catch (e) {}[span_64](start_span)[span_64](end_span)
  try { loadSiteSettingsForm(); } catch (e) {}[span_65](start_span)[span_65](end_span)
  try { loadSupplierSettingsForm(); } catch (e) {}[span_66](start_span)[span_66](end_span)
  try { renderCategoryOffersList(); } catch (e) {}[span_67](start_span)[span_67](end_span)
}

function closeAdminPanel() {
  const wrapper = document.getElementById("admin-wrapper");[span_68](start_span)[span_68](end_span)
  if (wrapper) {
    wrapper.classList.add("hidden");[span_69](start_span)[span_69](end_span)
    wrapper.style.setProperty("display", "none", "important");[span_70](start_span)[span_70](end_span)
  }
  if (typeof renderCategories === "function") renderCategories();[span_71](start_span)[span_71](end_span)
  if (typeof updateUserUI === "function") updateUserUI();[span_72](start_span)[span_72](end_span)
}

function switchAdminSection(secId, ev = null) {
  const sections = document.querySelectorAll(".admin-content-area > section");[span_73](start_span)[span_73](end_span)
  sections.forEach(s => s.classList.add("hidden"));[span_74](start_span)[span_74](end_span)

  const targetSec = document.getElementById("sec-" + secId);[span_75](start_span)[span_75](end_span)
  if (targetSec) targetSec.classList.remove("hidden");[span_76](start_span)[span_76](end_span)

  const navItems = document.querySelectorAll(".admin-nav-item");[span_77](start_span)[span_77](end_span)
  navItems.forEach(btn => btn.classList.remove("active"));[span_78](start_span)[span_78](end_span)
  if (ev && ev.currentTarget) {
    ev.currentTarget.classList.add("active");[span_79](start_span)[span_79](end_span)
  }

  refreshAdminSelectors();[span_80](start_span)[span_80](end_span)
  if (secId === "stats") renderAdminStats();[span_81](start_span)[span_81](end_span)
  if (secId === "categories") renderAdminCategoriesTable();[span_82](start_span)[span_82](end_span)
  if (secId === "products") renderAdminProductsTable();[span_83](start_span)[span_83](end_span)
  if (secId === "users") renderAdminUsersList();[span_84](start_span)[span_84](end_span)
  if (secId === "deposit-requests") renderDepositRequests();[span_85](start_span)[span_85](end_span)
  if (secId === "deposit-methods") renderDepositMethodsAdmin();[span_86](start_span)[span_86](end_span)
  if (secId === "site-settings") loadSiteSettingsForm();[span_87](start_span)[span_87](end_span)
  if (secId === "import-supplier") loadSupplierSettingsForm();[span_88](start_span)[span_88](end_span)
  if (secId === "pricing-offers") renderCategoryOffersList();[span_89](start_span)[span_89](end_span)
}

function syncMaintenanceButtonUI() {
  const btn = document.getElementById("admin-maintenance-btn");[span_90](start_span)[span_90](end_span)
  if (!btn) return;[span_91](start_span)[span_91](end_span)
  const isMaint = Boolean(getDB("maintenance_mode", false));[span_92](start_span)[span_92](end_span)
  btn.style.background = isMaint ? "#f59e0b" : "#10b981";[span_93](start_span)[span_93](end_span)
  btn.innerHTML = `<i class="fa-solid fa-power-off"></i> وضع الصيانة: ${isMaint ? "مفعل" : "معطل"}`;[span_94](start_span)[span_94](end_span)
}

function toggleMaintenanceMode() {
  const nextVal = !Boolean(getDB("maintenance_mode", false));[span_95](start_span)[span_95](end_span)
  setDB("maintenance_mode", nextVal);[span_96](start_span)[span_96](end_span)
  syncMaintenanceButtonUI();[span_97](start_span)[span_97](end_span)
  if (typeof checkMaintenanceGate === "function") checkMaintenanceGate();[span_98](start_span)[span_98](end_span)
  alert(nextVal ? "⚠️ تم تفعيل وضع الصيانة." : "✅ تم تعطيل وضع الصيانة.");[span_99](start_span)[span_99](end_span)
}

function refreshAdminSelectors() {
  const cats = (getDB("categories", []) || []).filter(c => c && c.name);[span_100](start_span)[span_100](end_span)
  const mainCats = cats.filter(c => !c.parentId);[span_101](start_span)[span_101](end_span)

  const parentSel = document.getElementById("cat-parent-select");[span_102](start_span)[span_102](end_span)
  if (parentSel) {
    parentSel.innerHTML = `<option value="main">قسم رئيسي</option>` +
      mainCats.map(c => `<option value="${c.id}">قسم فرعي داخل: ${c.name}</option>`).join("");[span_103](start_span)[span_103](end_span)
  }

  const prodCatSel = document.getElementById("prod-category-select");[span_104](start_span)[span_104](end_span)
  if (prodCatSel) {
    prodCatSel.innerHTML = cats.length
      ? cats.map(c => `<option value="${c.id}">${c.name}</option>`).join("")
      : `<option value="">أضف قسماً أولاً</option>`;[span_105](start_span)[span_105](end_span)
  }

  const supCatSel = document.getElementById("supplier-target-category");[span_106](start_span)[span_106](end_span)
  if (supCatSel) {
    const prevVal = supCatSel.value;[span_107](start_span)[span_107](end_span)
    supCatSel.innerHTML = cats.length
      ? cats.map(c => `<option value="${c.id}">${c.name}</option>`).join("")
      : `<option value="">أضف قسماً أولاً</option>`;[span_108](start_span)[span_108](end_span)
    if (prevVal && Array.from(supCatSel.options).some(o => o.value === prevVal)) {
      supCatSel.value = prevVal;[span_109](start_span)[span_109](end_span)
    }
  }
}

function renderAdminStats() {
  const orders = getDB("orders", []) || [];[span_110](start_span)[span_110](end_span)
  const deposits = getDB("deposit_requests", []) || [];[span_111](start_span)[span_111](end_span)
  const totalSales = orders.reduce((s, o) => s + Number(o.price || 0), 0);[span_112](start_span)[span_112](end_span)
  const approvedDeposits = deposits
    .filter(d => d && (String(d.status || "").includes("مقبول") || String(d.status || "").includes("موافق")))
    .reduce((s, d) => s + Number(d.amountUSD !== undefined ? d.amountUSD : (d.amount || 0)), 0);[span_113](start_span)[span_113](end_span)

  if (document.getElementById("stat-sales")) document.getElementById("stat-sales").innerText = `$${totalSales.toFixed(2)}`;[span_114](start_span)[span_114](end_span)
  if (document.getElementById("stat-orders-count")) document.getElementById("stat-orders-count").innerText = String(orders.length);[span_115](start_span)[span_115](end_span)
  if (document.getElementById("stat-total-deposits")) document.getElementById("stat-total-deposits").innerText = `$${approvedDeposits.toFixed(2)}`;[span_116](start_span)[span_116](end_span)
}

// --- الأقسام ---[span_117](start_span)[span_117](end_span)
function handleAddCategory(e) {
  e.preventDefault();[span_118](start_span)[span_118](end_span)
  const name = (document.getElementById("cat-name")?.value || "").trim();[span_119](start_span)[span_119](end_span)
  const parentVal = document.getElementById("cat-parent-select")?.value || "main";[span_120](start_span)[span_120](end_span)
  const image = (document.getElementById("cat-image")?.value || "").trim();[span_121](start_span)[span_121](end_span)
  if (!name) return;[span_122](start_span)[span_122](end_span)

  const cats = getDB("categories", []) || [];[span_123](start_span)[span_123](end_span)
  cats.push({
    id: "cat_" + Date.now(),
    name,
    parentId: parentVal === "main" ? null : parentVal,
    image
  });[span_124](start_span)[span_124](end_span)
  setDB("categories", cats);[span_125](start_span)[span_125](end_span)

  if (document.getElementById("cat-name")) document.getElementById("cat-name").value = "";[span_126](start_span)[span_126](end_span)
  if (document.getElementById("cat-image")) document.getElementById("cat-image").value = "";[span_127](start_span)[span_127](end_span)

  refreshAdminSelectors();[span_128](start_span)[span_128](end_span)
  renderAdminCategoriesTable();[span_129](start_span)[span_129](end_span)
  if (typeof renderCategories === "function") renderCategories();[span_130](start_span)[span_130](end_span)
  alert("✅ تم إضافة القسم بنجاح.");[span_131](start_span)[span_131](end_span)
}

function renderAdminCategoriesTable() {
  const tbody = document.getElementById("admin-categories-table");[span_132](start_span)[span_132](end_span)
  if (!tbody) return;[span_133](start_span)[span_133](end_span)
  const cats = getDB("categories", []) || [];[span_134](start_span)[span_134](end_span)
  if (!cats.length) {
    tbody.innerHTML = `<tr><td colspan="3" style="text-align:center;color:#94a3b8;">لا توجد أقسام مضافة حالياً.</td></tr>`;[span_135](start_span)[span_135](end_span)
    return;[span_136](start_span)[span_136](end_span)
  }
  tbody.innerHTML = cats.map(c => `
    <tr>
      <td>${c.name}</td>
      <td>${c.parentId ? "فرعي" : "رئيسي"}</td>
      <td>
        <button type="button" onclick="deleteCategoryById('${c.id}')" style="background:#ef4444;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;cursor:pointer;">حذف</button>
      </td>
    </tr>
  `).join("");[span_137](start_span)[span_137](end_span)
}

function deleteCategoryById(catId) {
  if (!confirm("هل تريد حذف هذا القسم؟")) return;[span_138](start_span)[span_138](end_span)
  const cats = (getDB("categories", []) || []).filter(c => c.id !== catId && c.parentId !== catId);[span_139](start_span)[span_139](end_span)
  setDB("categories", cats);[span_140](start_span)[span_140](end_span)
  refreshAdminSelectors();[span_141](start_span)[span_141](end_span)
  renderAdminCategoriesTable();[span_142](start_span)[span_142](end_span)
  if (typeof renderCategories === "function") renderCategories();[span_143](start_span)[span_143](end_span)
}

function refreshLivePricesAfterAdminChange() {
  try { renderAdminProductsTable(); } catch (e) {}[span_144](start_span)[span_144](end_span)
  try { if (typeof onPackageSelectChange === "function") onPackageSelectChange(); } catch (e) {}[span_145](start_span)[span_145](end_span)
}

// --- المنتجات والتسعير ونسبة الجملة العامة لجميع المحافظات ---[span_146](start_span)[span_146](end_span)
function saveGlobalProfitPercent() {
  const val = parseFloat(document.getElementById("global-profit-percent")?.value || "0") || 0;[span_147](start_span)[span_147](end_span)
  setDB("global_profit_percent", val);[span_148](start_span)[span_148](end_span)
  refreshLivePricesAfterAdminChange();[span_149](start_span)[span_149](end_span)
  alert(`✅ تم حفظ النسبة العامة (${val}%).`);[span_150](start_span)[span_150](end_span)
}

function saveGlobalWholesaleDiscount(inputId = "global-wholesale-discount") {
  const raw = document.getElementById(inputId)?.value;[span_151](start_span)[span_151](end_span)
  let percent = parseFloat(raw);[span_152](start_span)[span_152](end_span)
  if (Number.isNaN(percent) || percent < 0) percent = 0;[span_153](start_span)[span_153](end_span)
  if (percent > 100) percent = 100;[span_154](start_span)[span_154](end_span)

  setDB("global_wholesale_discount_percent", percent);[span_155](start_span)[span_155](end_span)

  const offerInp = document.getElementById("global-wholesale-discount");[span_156](start_span)[span_156](end_span)
  const userInp = document.getElementById("users-global-wholesale-discount");[span_157](start_span)[span_157](end_span)
  if (offerInp) offerInp.value = percent;[span_158](start_span)[span_158](end_span)
  if (userInp) userInp.value = percent;[span_159](start_span)[span_159](end_span)

  refreshLivePricesAfterAdminChange();[span_160](start_span)[span_160](end_span)
  renderAdminUsersList();[span_161](start_span)[span_161](end_span)
  alert(`✅ تم حفظ نسبة خصم الجملة العامة (${percent}%) لجميع المستخدمين والمحافظات.`);[span_162](start_span)[span_162](end_span)
}

function renderCategoryOffersList() {
  const wrap = document.getElementById("category-offers-list");[span_163](start_span)[span_163](end_span)
  if (!wrap) return;[span_164](start_span)[span_164](end_span)
  const globalInp = document.getElementById("global-profit-percent");[span_165](start_span)[span_165](end_span)
  if (globalInp) globalInp.value = Number(getDB("global_profit_percent", 0) || 0);[span_166](start_span)[span_166](end_span)

  const globalWholesale = Number(getDB("global_wholesale_discount_percent", 0) || 0);[span_167](start_span)[span_167](end_span)
  const cats = (getDB("categories", []) || []).filter(c => c && !c.parentId);[span_168](start_span)[span_168](end_span)
  const offers = getDB("category_profit_percents", {}) || {};[span_169](start_span)[span_169](end_span)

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
  `;[span_170](start_span)[span_170](end_span)

  if (!cats.length) {
    wrap.innerHTML = wholesaleBoxHTML + `<p style="color:#94a3b8;font-size:0.84rem;">أضف أقساماً أولاً لتحديد نسب خاصة لكل قسم.</p>`;[span_171](start_span)[span_171](end_span)
    return;[span_172](start_span)[span_172](end_span)
  }
  wrap.innerHTML = wholesaleBoxHTML + cats.map(c => `
    <div style="background:#0c1527;border:1px solid rgba(56,189,248,0.2);padding:12px;border-radius:12px;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
      <strong>${c.name}</strong>
      <div style="display:flex;align-items:center;gap:6px;">
        <input type="number" step="any" id="cat-offer-${c.id}" value="${offers[c.id] !== undefined ? offers[c.id] : ""}" placeholder="نسبة %" style="width:95px;background:#050b18;border:1px solid rgba(56,189,248,0.3);border-radius:8px;padding:6px 8px;color:#fff;">
        <button type="button" onclick="saveCategoryOffer('${c.id}')" style="background:#0284c7;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-weight:700;cursor:pointer;">حفظ</button>
      </div>
    </div>
  `).join("");[span_173](start_span)[span_173](end_span)
}

function saveCategoryOffer(catId) {
  const raw = document.getElementById("cat-offer-" + catId)?.value;[span_174](start_span)[span_174](end_span)
  const offers = getDB("category_profit_percents", {}) || {};[span_175](start_span)[span_175](end_span)
  if (raw === "" || raw === undefined) {
    delete offers[catId];[span_176](start_span)[span_176](end_span)
  } else {
    offers[catId] = parseFloat(raw) || 0;[span_177](start_span)[span_177](end_span)
  }
  setDB("category_profit_percents", offers);[span_178](start_span)[span_178](end_span)
  refreshLivePricesAfterAdminChange();[span_179](start_span)[span_179](end_span)
  alert("✅ تم حفظ نسبة القسم.");[span_180](start_span)[span_180](end_span)
}

function handleAddProduct(e) {
  e.preventDefault();[span_181](start_span)[span_181](end_span)
  const categoryId = document.getElementById("prod-category-select")?.value;[span_182](start_span)[span_182](end_span)
  const name = (document.getElementById("prod-name")?.value || "").trim();[span_183](start_span)[span_183](end_span)
  const supplierPriceUSD = parseFloat(document.getElementById("prod-price-usd")?.value || "0") || 0;[span_184](start_span)[span_184](end_span)
  const customRaw = document.getElementById("prod-custom-percent")?.value;[span_185](start_span)[span_185](end_span)
  const desc = (document.getElementById("prod-desc")?.value || "").trim();[span_186](start_span)[span_186](end_span)
  const image = (document.getElementById("prod-image")?.value || "").trim();[span_187](start_span)[span_187](end_span)

  if (!categoryId) {
    alert("⚠️ اختر قسماً أولاً.");[span_188](start_span)[span_188](end_span)
    return;[span_189](start_span)[span_189](end_span)
  }
  if (!name) return;[span_190](start_span)[span_190](end_span)

  const products = getDB("products", []) || [];[span_191](start_span)[span_191](end_span)
  const newProd = {
    id: "prod_" + Date.now(),
    categoryId,
    name,
    supplierPriceUSD,
    priceUSD: supplierPriceUSD,
    desc,
    image
  };[span_192](start_span)[span_192](end_span)
  if (customRaw !== "" && customRaw !== undefined) {
    newProd.customPercent = parseFloat(customRaw) || 0;[span_193](start_span)[span_193](end_span)
  }

  products.push(newProd);[span_194](start_span)[span_194](end_span)
  setDB("products", products);[span_195](start_span)[span_195](end_span)

  document.getElementById("prod-name").value = "";[span_196](start_span)[span_196](end_span)
  document.getElementById("prod-price-usd").value = "";[span_197](start_span)[span_197](end_span)
  if (document.getElementById("prod-custom-percent")) document.getElementById("prod-custom-percent").value = "";[span_198](start_span)[span_198](end_span)
  if (document.getElementById("prod-desc")) document.getElementById("prod-desc").value = "";[span_199](start_span)[span_199](end_span)
  if (document.getElementById("prod-image")) document.getElementById("prod-image").value = "";[span_200](start_span)[span_200](end_span)

  renderAdminProductsTable();[span_201](start_span)[span_201](end_span)
  alert("✅ تم حفظ المنتج بنجاح.");[span_202](start_span)[span_202](end_span)
}

function renderAdminProductsTable() {
  const tbody = document.getElementById("admin-products-table");[span_203](start_span)[span_203](end_span)
  if (!tbody) return;[span_204](start_span)[span_204](end_span)
  const products = getDB("products", []) || [];[span_205](start_span)[span_205](end_span)
  const cats = getDB("categories", []) || [];[span_206](start_span)[span_206](end_span)
  const catMap = {};[span_207](start_span)[span_207](end_span)
  cats.forEach(c => { catMap[c.id] = c.name; });[span_208](start_span)[span_208](end_span)

  if (!products.length) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:#94a3b8;">لا توجد منتجات مضافة حالياً.</td></tr>`;[span_209](start_span)[span_209](end_span)
    return;[span_210](start_span)[span_210](end_span)
  }

  tbody.innerHTML = products.map(p => {
    const supP = Number(p.supplierPriceUSD !== undefined ? p.supplierPriceUSD : (p.priceUSD || 0));[span_211](start_span)[span_211](end_span)
    const finP = typeof calculateProductFinalPrice === "function" ? calculateProductFinalPrice(p) : supP;[span_212](start_span)[span_212](end_span)
    return `
      <tr>
        <td>${p.name}</td>
        <td>${catMap[p.categoryId] || "غير محدد"}</td>
        <td dir="ltr">$${supP.toFixed(3)} / $${finP.toFixed(3)}</td>
        <td>
          <button type="button" onclick="deleteProductById('${p.id}')" style="background:#ef4444;color:#fff;border:none;padding:5px 10px;border-radius:8px;font-size:0.76rem;cursor:pointer;">حذف</button>
        </td>
      </tr>
    `;[span_213](start_span)[span_213](end_span)
  }).join("");[span_214](start_span)[span_214](end_span)
}

function deleteProductById(prodId) {
  if (!confirm("هل تريد حذف هذا المنتج؟")) return;[span_215](start_span)[span_215](end_span)
  const products = (getDB("products", []) || []).filter(p => p.id !== prodId);[span_216](start_span)[span_216](end_span)
  setDB("products", products);[span_217](start_span)[span_217](end_span)
  renderAdminProductsTable();[span_218](start_span)[span_218](end_span)
}

// --- ربط API للمواقع وجلب الخدمات ---[span_219](start_span)[span_219](end_span)
function loadSupplierSettingsForm() {
  const urlInp = document.getElementById("supplier-api-url");[span_220](start_span)[span_220](end_span)
  const keyInp = document.getElementById("supplier-api-key");[span_221](start_span)[span_221](end_span)
  if (urlInp) urlInp.value = getDB("supplier_api_url", "") || "";[span_222](start_span)[span_222](end_span)
  if (keyInp) keyInp.value = getDB("supplier_api_key", "") || "";[span_223](start_span)[span_223](end_span)
  refreshAdminSelectors();[span_224](start_span)[span_224](end_span)
}

function extractServicesArray(payload) {
  if (Array.isArray(payload)) return payload;[span_225](start_span)[span_225](end_span)
  if (!payload || typeof payload !== "object") return [];[span_226](start_span)[span_226](end_span)
  if (Array.isArray(payload.data)) return payload.data;[span_227](start_span)[span_227](end_span)
  if (Array.isArray(payload.products)) return payload.products;[span_228](start_span)[span_228](end_span)
  if (Array.isArray(payload.services)) return payload.services;[span_229](start_span)[span_229](end_span)
  if (Array.isArray(payload.items)) return payload.items;[span_230](start_span)[span_230](end_span)
  if (payload.data && Array.isArray(payload.data.products)) return payload.data.products;[span_231](start_span)[span_231](end_span)
  if (payload.data && Array.isArray(payload.data.services)) return payload.data.services;[span_232](start_span)[span_232](end_span)
  return [];[span_233](start_span)[span_233](end_span)
}

function normalizeSupplierEndpointUrl(rawUrl) {
  const cleaned = String(rawUrl || "").trim();[span_234](start_span)[span_234](end_span)
  if (!cleaned) return cleaned;[span_235](start_span)[span_235](end_span)
  try {
    const parsed = new URL(cleaned);[span_236](start_span)[span_236](end_span)
    if (parsed.pathname.includes("/api-docs")) {
      parsed.pathname = "/client/api/products";[span_237](start_span)[span_237](end_span)
      parsed.search = "";[span_238](start_span)[span_238](end_span)
      return parsed.toString();[span_239](start_span)[span_239](end_span)
    }
    if (parsed.pathname === "/" || parsed.pathname === "") {
      parsed.pathname = "/client/api/products";[span_240](start_span)[span_240](end_span)
      return parsed.toString();[span_241](start_span)[span_241](end_span)
    }
    return parsed.toString();[span_242](start_span)[span_242](end_span)
  } catch (e) {
    return cleaned;[span_243](start_span)[span_243](end_span)
  }
}

async function fetchFromExternalSupplierAPI() {
  const rawApiUrl = (document.getElementById("supplier-api-url")?.value || "").trim();[span_244](start_span)[span_244](end_span)
  const apiKey = (document.getElementById("supplier-api-key")?.value || "").trim();[span_245](start_span)[span_245](end_span)
  const infoEl = document.getElementById("supplier-results-info");[span_246](start_span)[span_246](end_span)
  const listEl = document.getElementById("supplier-results-container");[span_247](start_span)[span_247](end_span)

  if (!rawApiUrl) {
    alert("⚠️ يرجى إدخال رابط API للموقع أولاً.");[span_248](start_span)[span_248](end_span)
    return;[span_249](start_span)[span_249](end_span)
  }

  const apiUrl = normalizeSupplierEndpointUrl(rawApiUrl);[span_250](start_span)[span_250](end_span)
  if (apiUrl !== rawApiUrl && document.getElementById("supplier-api-url")) {
    document.getElementById("supplier-api-url").value = apiUrl;[span_251](start_span)[span_251](end_span)
  }

  setDB("supplier_api_url", apiUrl);[span_252](start_span)[span_252](end_span)
  setDB("supplier_api_key", apiKey);[span_253](start_span)[span_253](end_span)

  const cfg = typeof detectSupplierAdapter === "function"
    ? detectSupplierAdapter(apiUrl, apiKey)
    : { type: "rest_generic", productsUrl: apiUrl, token: apiKey };[span_254](start_span)[span_254](end_span)

  let targetFetchUrl = normalizeSupplierEndpointUrl(cfg.productsUrl || apiUrl);[span_255](start_span)[span_255](end_span)
  try {
    const uObj = new URL(targetFetchUrl);[span_256](start_span)[span_256](end_span)
    if (cfg.type === "smm_panel" && apiKey) {
      if (!uObj.searchParams.has("key")) uObj.searchParams.set("key", apiKey);[span_257](start_span)[span_257](end_span)
      if (!uObj.searchParams.has("action")) uObj.searchParams.set("action", "services");[span_258](start_span)[span_258](end_span)
    }
    targetFetchUrl = uObj.toString();[span_259](start_span)[span_259](end_span)
  } catch (e) {}

  const proxyUrl = `${ADMIN_SYNC_WORKER_URL}?url=${encodeURIComponent(targetFetchUrl)}&token=${encodeURIComponent(apiKey)}`;[span_260](start_span)[span_260](end_span)

  if (infoEl) infoEl.innerText = "⏳ جاري الاتصال بـ API وجلب الخدمات...";[span_261](start_span)[span_261](end_span)
  if (listEl) listEl.innerHTML = "";[span_262](start_span)[span_262](end_span)

  try {
    const res = await fetch(proxyUrl, {
      headers: {
        "Accept": "application/json, text/plain, */*",
        "api-token": apiKey
      }
    });[span_263](start_span)[span_263](end_span)
    const rawText = await res.text();[span_264](start_span)[span_264](end_span)
    let parsed = null;[span_265](start_span)[span_265](end_span)
    try {
      parsed = JSON.parse(rawText);[span_266](start_span)[span_266](end_span)
    } catch (e) {
      const preview = rawText.replace(/\s+/g, " ").trim().slice(0, 200);[span_267](start_span)[span_267](end_span)
      throw new Error(`الرد ليس بصيغة JSON صحيحة (HTTP ${res.status}): ${preview || "رد فارغ"}`);[span_268](start_span)[span_268](end_span)
    }

    if (!res.ok) {
      const serverMsg =
        (parsed && (parsed.message || parsed.error || parsed.msg)) ||
        `فشل الطلب برمز ${res.status}`;[span_269](start_span)[span_269](end_span)
      throw new Error(`فشل الطلب برمز ${res.status} (${serverMsg})`);[span_270](start_span)[span_270](end_span)
    }

    const services = extractServicesArray(parsed);[span_271](start_span)[span_271](end_span)
    supplierCatalogCache = services.map((item, idx) => {
      const id = String(item.id ?? item.service ?? item.product_id ?? idx + 1);[span_272](start_span)[span_272](end_span)
      const name = String(item.name ?? item.title ?? item.service_name ?? `خدمة #${id}`).trim();[span_273](start_span)[span_273](end_span)
      const rawPrice = item.price ?? item.rate ?? item.cost ?? item.price_usd ?? 0;[span_274](start_span)[span_274](end_span)
      const priceUSD = Number(parseFloat(rawPrice) || 0);[span_275](start_span)[span_275](end_span)
      const image = String(item.image ?? item.img ?? item.icon ?? "").trim();[span_276](start_span)[span_276](end_span)
      return {
        id,
        name,
        priceUSD,
        image,
        apiUrl,
        apiKey,
        apiType: cfg.type
      };[span_277](start_span)[span_277](end_span)
    });[span_278](start_span)[span_278](end_span)

    if (infoEl) {
      infoEl.innerText = `✅ تم حفظ رابط API وجلب ${supplierCatalogCache.length} خدمة.`;[span_279](start_span)[span_279](end_span)
    }
    searchSupplierCatalog();[span_280](start_span)[span_280](end_span)
  } catch (err) {
    if (infoEl) infoEl.innerText = `⚠️ تعذر جلب الخدمات: ${err.message}`;[span_281](start_span)[span_281](end_span)
    alert(`⚠️ تعذر جلب الخدمات من الرابط:\n${err.message}`);[span_282](start_span)[span_282](end_span)
  }
}

function searchSupplierCatalog() {
  const listEl = document.getElementById("supplier-results-container");[span_283](start_span)[span_283](end_span)
  const infoEl = document.getElementById("supplier-results-info");[span_284](start_span)[span_284](end_span)
  if (!listEl) return;[span_285](start_span)[span_285](end_span)

  const q = (document.getElementById("supplier-search-input")?.value || "").trim().toLowerCase();[span_286](start_span)[span_286](end_span)
  const filtered = q
    ? supplierCatalogCache.filter(s => s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q))
    : supplierCatalogCache;[span_287](start_span)[span_287](end_span)

  if (!filtered.length) {
    listEl.innerHTML = `<p style="color:#94a3b8;font-size:0.84rem;text-align:center;padding:12px;">لا توجد خدمات مطابقة للعرض حالياً.</p>`;[span_288](start_span)[span_288](end_span)
    return;[span_289](start_span)[span_289](end_span)
  }

  if (infoEl && supplierCatalogCache.length) {
    infoEl.innerText = `عرض ${filtered.length} من أصل ${supplierCatalogCache.length} خدمة.`;[span_290](start_span)[span_290](end_span)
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
  `).join("");[span_291](start_span)[span_291](end_span)
}

function importSupplierServiceToStore(index) {
  const q = (document.getElementById("supplier-search-input")?.value || "").trim().toLowerCase();[span_292](start_span)[span_292](end_span)
  const filtered = q
    ? supplierCatalogCache.filter(s => s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q))
    : supplierCatalogCache;[span_293](start_span)[span_293](end_span)
  const srv = filtered[index];[span_294](start_span)[span_294](end_span)
  if (!srv) return;[span_295](start_span)[span_295](end_span)

  const targetCatId = document.getElementById("supplier-target-category")?.value;[span_296](start_span)[span_296](end_span)
  if (!targetCatId) {
    alert("⚠️ اختر القسم المستهدف أولاً.");[span_297](start_span)[span_297](end_span)
    return;[span_298](start_span)[span_298](end_span)
  }

  const products = getDB("products", []) || [];[span_299](start_span)[span_299](end_span)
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
  });[span_300](start_span)[span_300](end_span)
  setDB("products", products);[span_301](start_span)[span_301](end_span)
  renderAdminProductsTable();[span_302](start_span)[span_302](end_span)
  alert(`✅ تم إضافة "${srv.name}" إلى القسم بنجاح.`);[span_303](start_span)[span_303](end_span)
}
// --- admin.js (الجزء 2/2: المستخدمون، البيانات/الرصيد، زر الحذف، طلبات الإيداع، طرق الإيداع، الإعدادات، والمزامنة) ---[span_304](start_span)[span_304](end_span)

async function syncUserBalanceToWorker(identifier, balanceUSD) {
  if (!identifier) return;[span_305](start_span)[span_305](end_span)
  try {
    await fetch(ADMIN_SYNC_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "set_user_balance",
        identifier,
        balanceUSD: Number(Number(balanceUSD || 0).toFixed(3))
      })
    });[span_306](start_span)[span_306](end_span)
  } catch (e) {}
}

async function syncUserBanToWorker(identifier, banned) {
  if (!identifier) return;[span_307](start_span)[span_307](end_span)
  try {
    await fetch(ADMIN_SYNC_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "ban_user",
        identifier,
        banned: Boolean(banned)
      })
    });[span_308](start_span)[span_308](end_span)
  } catch (e) {}
}

function applyBalanceToAllStores(identifier, deltaUSD) {
  const kLower = String(identifier || "").toLowerCase().trim();[span_309](start_span)[span_309](end_span)
  if (!kLower) return { balanceUSD: null, matchedIdentifier: "" };[span_310](start_span)[span_310](end_span)
  let updatedBalance = null;[span_311](start_span)[span_311](end_span)
  let matchedIdentifier = String(identifier || "").trim();[span_312](start_span)[span_312](end_span)

  const regObj = getDB("cloud_users_registry", {}) || {};[span_313](start_span)[span_313](end_span)
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];[span_314](start_span)[span_314](end_span)
    if (u && ((u.email && u.email.toLowerCase() === kLower) || (u.name && u.name.toLowerCase() === kLower))) {
      const nextB = Number(((Number(u.balanceUSD ?? u.balance ?? 0) + Number(deltaUSD || 0))).toFixed(3));[span_315](start_span)[span_315](end_span)
      u.balanceUSD = nextB;[span_316](start_span)[span_316](end_span)
      u.balance = nextB;[span_317](start_span)[span_317](end_span)
      updatedBalance = nextB;[span_318](start_span)[span_318](end_span)
      matchedIdentifier = u.email || u.name || matchedIdentifier;[span_319](start_span)[span_319](end_span)
    }
  });[span_320](start_span)[span_320](end_span)
  setDB("cloud_users_registry", regObj);[span_321](start_span)[span_321](end_span)

  const activeUsers = getDB("users", []);[span_322](start_span)[span_322](end_span)
  if (Array.isArray(activeUsers) && activeUsers.length) {
    let changedSession = false;[span_323](start_span)[span_323](end_span)
    const nextUsers = activeUsers.map(au => {
      if (!au) return au;[span_324](start_span)[span_324](end_span)
      const match = (au.email && au.email.toLowerCase() === kLower) || (au.name && au.name.toLowerCase() === kLower);[span_325](start_span)[span_325](end_span)
      if (match) {
        const nextB = updatedBalance !== null
          ? updatedBalance
          : Number(((Number(au.balanceUSD ?? au.balance ?? 0) + Number(deltaUSD || 0))).toFixed(3));[span_326](start_span)[span_326](end_span)
        updatedBalance = nextB;[span_327](start_span)[span_327](end_span)
        matchedIdentifier = au.email || au.name || matchedIdentifier;[span_328](start_span)[span_328](end_span)
        changedSession = true;[span_329](start_span)[span_329](end_span)
        return { ...au, balanceUSD: nextB, balance: nextB };[span_330](start_span)[span_330](end_span)
      }
      return au;[span_331](start_span)[span_331](end_span)
    });[span_332](start_span)[span_332](end_span)
    if (changedSession) {
      setDB("users", nextUsers);[span_333](start_span)[span_333](end_span)
      if (typeof updateUserUI === "function") updateUserUI();[span_334](start_span)[span_334](end_span)
    }
  }

  return { balanceUSD: updatedBalance, matchedIdentifier };[span_335](start_span)[span_335](end_span)
}

function renderAdminUsersList() {
  const wrap = document.getElementById("admin-users-list");[span_336](start_span)[span_336](end_span)
  if (!wrap) return;[span_337](start_span)[span_337](end_span)
  const regObj = getDB("cloud_users_registry", {}) || {};[span_338](start_span)[span_338](end_span)
  const list = Object.values(regObj);[span_339](start_span)[span_339](end_span)
  const globalWholesale = Number(getDB("global_wholesale_discount_percent", 0) || 0);[span_340](start_span)[span_340](end_span)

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
  `;[span_341](start_span)[span_341](end_span)

  if (!list.length) {
    wrap.innerHTML = globalBoxHTML + `<p style="color:#94a3b8;">لا يوجد مستخدمون مسجلون.</p>`;[span_342](start_span)[span_342](end_span)
    return;[span_343](start_span)[span_343](end_span)
  }

  wrap.innerHTML = globalBoxHTML + list.map((u, idx) => {
    const rawKey = String(u.email || u.name || u.id || "");[span_344](start_span)[span_344](end_span)
    const safeKey = rawKey.replace(/'/g, "\\'");[span_345](start_span)[span_345](end_span)
    const encKey = encodeURIComponent(rawKey);[span_346](start_span)[span_346](end_span)
    const encName = encodeURIComponent(String(u.fullname || u.name || ""));[span_347](start_span)[span_347](end_span)
    const encEmail = encodeURIComponent(String(u.email || ""));[span_348](start_span)[span_348](end_span)
    const bannedNow = isUserBannedAccount(u);[span_349](start_span)[span_349](end_span)
    const hasCustom = u.wholesaleDiscountPercent !== undefined && u.wholesaleDiscountPercent !== null && u.wholesaleDiscountPercent !== "";[span_350](start_span)[span_350](end_span)
    const currentDisc = hasCustom ? Number(u.wholesaleDiscountPercent) : globalWholesale;[span_351](start_span)[span_351](end_span)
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
    `;[span_352](start_span)[span_352](end_span)
  }).join("");[span_353](start_span)[span_353](end_span)
}

function adminSetUserDiscount(keyVal, inputId) {
  const kLower = String(keyVal || "").toLowerCase().trim();[span_354](start_span)[span_354](end_span)
  const raw = document.getElementById(inputId)?.value;[span_355](start_span)[span_355](end_span)
  let percent = null;[span_356](start_span)[span_356](end_span)
  if (raw !== "" && raw !== undefined) {
    percent = parseFloat(raw);[span_357](start_span)[span_357](end_span)
    if (Number.isNaN(percent) || percent < 0) percent = 0;[span_358](start_span)[span_358](end_span)
    if (percent > 100) percent = 100;[span_359](start_span)[span_359](end_span)
  }

  const regObj = getDB("cloud_users_registry", {}) || {};[span_360](start_span)[span_360](end_span)
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];[span_361](start_span)[span_361](end_span)
    if (u && ((u.email && u.email.toLowerCase() === kLower) || (u.name && u.name.toLowerCase() === kLower))) {
      if (percent === null) delete u.wholesaleDiscountPercent;[span_362](start_span)[span_362](end_span)
      else u.wholesaleDiscountPercent = percent;[span_363](start_span)[span_363](end_span)
    }
  });[span_364](start_span)[span_364](end_span)
  setDB("cloud_users_registry", regObj);[span_365](start_span)[span_365](end_span)

  const activeUsers = getDB("users", []);[span_366](start_span)[span_366](end_span)
  if (Array.isArray(activeUsers) && activeUsers[0]) {
    const au = activeUsers[0];[span_367](start_span)[span_367](end_span)
    if ((au.email && au.email.toLowerCase() === kLower) || (au.name && au.name.toLowerCase() === kLower)) {
      if (percent === null) delete au.wholesaleDiscountPercent;[span_368](start_span)[span_368](end_span)
      else au.wholesaleDiscountPercent = percent;[span_369](start_span)[span_369](end_span)
      setDB("users", activeUsers);[span_370](start_span)[span_370](end_span)
      if (typeof updateUserUI === "function") updateUserUI();[span_371](start_span)[span_371](end_span)
    }
  }

  renderAdminUsersList();[span_372](start_span)[span_372](end_span)
  refreshLivePricesAfterAdminChange();[span_373](start_span)[span_373](end_span)
  alert(percent === null
    ? "✅ تم مسح النسبة الخاصة؛ سيتم تطبيق النسبة العامة لجميع المحافظات."
    : `✅ تم حفظ خصم الجملة الخاص (${percent}%) لهذا المستخدم.`);[span_374](start_span)[span_374](end_span)
}

function submitUserUpgrade() {
  const query = (document.getElementById("upgrade-search-input")?.value || "").trim().toLowerCase();[span_375](start_span)[span_375](end_span)
  const role = document.getElementById("upgrade-role-select")?.value || "VIP 1";[span_376](start_span)[span_376](end_span)
  if (!query) return;[span_377](start_span)[span_377](end_span)

  const regObj = getDB("cloud_users_registry", {}) || {};[span_378](start_span)[span_378](end_span)
  let updated = false;[span_379](start_span)[span_379](end_span)
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];[span_380](start_span)[span_380](end_span)
    if (u && ((u.email && u.email.toLowerCase().includes(query)) || (u.name && u.name.toLowerCase().includes(query)) || (u.fullname && u.fullname.toLowerCase().includes(query)))) {
      u.role = role;[span_381](start_span)[span_381](end_span)
      updated = true;[span_382](start_span)[span_382](end_span)
    }
  });[span_383](start_span)[span_383](end_span)
  setDB("cloud_users_registry", regObj);[span_384](start_span)[span_384](end_span)

  const activeUsers = getDB("users", []);[span_385](start_span)[span_385](end_span)
  if (Array.isArray(activeUsers) && activeUsers[0]) {
    const au = activeUsers[0];[span_386](start_span)[span_386](end_span)
    if ((au.email && au.email.toLowerCase().includes(query)) || (au.name && au.name.toLowerCase().includes(query))) {
      au.role = role;[span_387](start_span)[span_387](end_span)
      setDB("users", activeUsers);[span_388](start_span)[span_388](end_span)
      if (typeof updateUserUI === "function") updateUserUI();[span_389](start_span)[span_389](end_span)
    }
  }

  renderAdminUsersList();[span_390](start_span)[span_390](end_span)
  alert(updated ? `✅ تم تحديث المستوى إلى ${role}.` : "⚠️ لم يتم العثور على المستخدم.");[span_391](start_span)[span_391](end_span)
}

async function adminAdjustUserBalance(keyVal, deltaUSD) {
  const res = applyBalanceToAllStores(keyVal, deltaUSD);[span_392](start_span)[span_392](end_span)
  if (res.balanceUSD !== null) {
    await syncUserBalanceToWorker(res.matchedIdentifier || keyVal, res.balanceUSD);[span_393](start_span)[span_393](end_span)
  }
  renderAdminUsersList();[span_394](start_span)[span_394](end_span)
}

async function adminToggleBanUser(keyVal, shouldBan) {
  const kLower = String(keyVal || "").toLowerCase().trim();[span_395](start_span)[span_395](end_span)
  const banFlag = Boolean(shouldBan);[span_396](start_span)[span_396](end_span)
  let matchedId = String(keyVal || "").trim();[span_397](start_span)[span_397](end_span)

  const regObj = getDB("cloud_users_registry", {}) || {};[span_398](start_span)[span_398](end_span)
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];[span_399](start_span)[span_399](end_span)
    if (u && ((u.email && u.email.toLowerCase() === kLower) || (u.name && u.name.toLowerCase() === kLower))) {
      u.banned = banFlag;[span_400](start_span)[span_400](end_span)
      u.isBanned = banFlag;[span_401](start_span)[span_401](end_span)
      matchedId = u.email || u.name || matchedId;[span_402](start_span)[span_402](end_span)
    }
  });[span_403](start_span)[span_403](end_span)
  setDB("cloud_users_registry", regObj);[span_404](start_span)[span_404](end_span)

  const activeUsers = getDB("users", []);[span_405](start_span)[span_405](end_span)
  if (Array.isArray(activeUsers) && activeUsers.length) {
    const nextUsers = activeUsers.map(au => {
      if (!au) return au;[span_406](start_span)[span_406](end_span)
      const match = (au.email && au.email.toLowerCase() === kLower) || (au.name && au.name.toLowerCase() === kLower);[span_407](start_span)[span_407](end_span)
      if (match) {
        matchedId = au.email || au.name || matchedId;[span_408](start_span)[span_408](end_span)
        return { ...au, banned: banFlag, isBanned: banFlag };[span_409](start_span)[span_409](end_span)
      }
      return au;[span_410](start_span)[span_410](end_span)
    });[span_411](start_span)[span_411](end_span)
    setDB("users", nextUsers);[span_412](start_span)[span_412](end_span)
  }

  await syncUserBanToWorker(matchedId, banFlag);[span_413](start_span)[span_413](end_span)
  enforceActiveUserBanLock();[span_414](start_span)[span_414](end_span)
  renderAdminUsersList();[span_415](start_span)[span_415](end_span)
  alert(banFlag ? `✅ ${USER_BAN_RESTRICTED_MESSAGE}` : "✅ تم رفع الحظر عن الحساب.");[span_416](start_span)[span_416](end_span)
}

async function adminDeleteUser(keyVal) {
  const kLower = String(keyVal || "").toLowerCase().trim();[span_417](start_span)[span_417](end_span)
  if (!kLower) return;[span_418](start_span)[span_418](end_span)

  if (kLower === "fhdsd686@gmail.com") {
    alert("⚠️ لا يمكن حذف حساب الإدارة الرئيسي.");[span_419](start_span)[span_419](end_span)
    return;[span_420](start_span)[span_420](end_span)
  }

  if (!confirm("هل أنت متأكد من حذف هذا الحساب نهائياً؟")) return;[span_421](start_span)[span_421](end_span)

  let matchedId = String(keyVal || "").trim();[span_422](start_span)[span_422](end_span)

  const regObj = getDB("cloud_users_registry", {}) || {};[span_423](start_span)[span_423](end_span)
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];[span_424](start_span)[span_424](end_span)
    if (!u) return;[span_425](start_span)[span_425](end_span)
    const match =
      k.toLowerCase().trim() === kLower ||
      (u.email && String(u.email).toLowerCase().trim() === kLower) ||
      (u.name && String(u.name).toLowerCase().trim() === kLower);[span_426](start_span)[span_426](end_span)
    if (match) {
      matchedId = u.email || u.name || matchedId;[span_427](start_span)[span_427](end_span)
      delete regObj[k];[span_428](start_span)[span_428](end_span)
    }
  });[span_429](start_span)[span_429](end_span)
  setDB("cloud_users_registry", regObj);[span_430](start_span)[span_430](end_span)

  const activeUsers = getDB("users", []);[span_431](start_span)[span_431](end_span)
  if (Array.isArray(activeUsers) && activeUsers.length) {
    const filteredActive = activeUsers.filter(au => {
      if (!au) return true;[span_432](start_span)[span_432](end_span)
      const match =
        (au.email && String(au.email).toLowerCase().trim() === kLower) ||
        (au.name && String(au.name).toLowerCase().trim() === kLower);[span_433](start_span)[span_433](end_span)
      return !match;[span_434](start_span)[span_434](end_span)
    });[span_435](start_span)[span_435](end_span)
    setDB("users", filteredActive);[span_436](start_span)[span_436](end_span)
    if (typeof updateUserUI === "function") updateUserUI();[span_437](start_span)[span_437](end_span)
  }

  try {
    await fetch(ADMIN_SYNC_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "delete_user",
        identifier: matchedId
      })
    });[span_438](start_span)[span_438](end_span)
  } catch (e) {}

  renderAdminUsersList();[span_439](start_span)[span_439](end_span)
  alert("✅ تم حذف الحساب.");[span_440](start_span)[span_440](end_span)
}

function viewUserAccountDetails(encodedKey, encName = "", encEmail = "") {
  const key = decodeURIComponent(encodedKey || "").toLowerCase().trim();[span_441](start_span)[span_441](end_span)
  const fName = decodeURIComponent(encName || "").toLowerCase().trim();[span_442](start_span)[span_442](end_span)
  const fEmail = decodeURIComponent(encEmail || "").toLowerCase().trim();[span_443](start_span)[span_443](end_span)

  const regObj = getDB("cloud_users_registry", {}) || {};[span_444](start_span)[span_444](end_span)
  const usersArr = getDB("users", []) || [];[span_445](start_span)[span_445](end_span)
  const all = [...Object.values(regObj), ...(Array.isArray(usersArr) ? usersArr : [])];[span_446](start_span)[span_446](end_span)

  const u = all.find(item => {
    if (!item || typeof item !== "object") return false;[span_447](start_span)[span_447](end_span)
    const e = String(item.email || "").toLowerCase().trim();[span_448](start_span)[span_448](end_span)
    const n = String(item.name || "").toLowerCase().trim();[span_449](start_span)[span_449](end_span)
    const fn = String(item.fullname || "").toLowerCase().trim();[span_450](start_span)[span_450](end_span)
    const id = String(item.id || "").toLowerCase().trim();[span_451](start_span)[span_451](end_span)
    return (
      (key && ((e && e === key) || (n && n === key) || (fn && fn === key) || (id && id === key))) ||
      (fEmail && e && e === fEmail) ||
      (fName && ((n && n === fName) || (fn && fn === fName)))
    );[span_452](start_span)[span_452](end_span)
  });[span_453](start_span)[span_453](end_span)

  if (!u) {
    alert("لم يتم العثور على بيانات الحساب.");[span_454](start_span)[span_454](end_span)
    return;[span_455](start_span)[span_455](end_span)
  }

  const isBanned = Boolean(u.banned === true || u.isBanned === true);[span_456](start_span)[span_456](end_span)
  const passVal = u.password || u.pass || "غير متوفرة";[span_457](start_span)[span_457](end_span)
  const balVal = Number(u.balanceUSD ?? u.balance ?? 0).toFixed(3);[span_458](start_span)[span_458](end_span)

  const modal = document.getElementById("feature-modal");[span_459](start_span)[span_459](end_span)
  const titleEl = document.getElementById("feature-modal-title");[span_460](start_span)[span_460](end_span)
  const bodyEl = document.getElementById("feature-modal-body");[span_461](start_span)[span_461](end_span)

  if (modal && titleEl && bodyEl) {
    titleEl.innerText = "بيانات الحساب";[span_462](start_span)[span_462](end_span)
    bodyEl.innerHTML = `
      <div style="background:#0f172a;padding:14px;border-radius:12px;line-height:1.9;color:#fff;">
        <p><strong>الاسم:</strong> ${u.fullname || u.name || "-"}</p>
        <p><strong>البريد الإلكتروني:</strong> <span dir="ltr">${u.email || "-"}</span></p>
        <p><strong>كلمة السر:</strong> <span dir="ltr" style="color:#38bdf8;">${passVal}</span></p>
        <p><strong>الرصيد:</strong> $${balVal}</p>
        <p><strong>الحالة:</strong> <span style="color:${isBanned ? "#ef4444" : "#10b981"};">${isBanned ? "محظور" : "نشط"}</span></p>
      </div>
    `;[span_463](start_span)[span_463](end_span)
    modal.classList.remove("hidden");[span_464](start_span)[span_464](end_span)
    modal.style.setProperty("display", "flex", "important");[span_465](start_span)[span_465](end_span)
    modal.style.setProperty("visibility", "visible", "important");[span_466](start_span)[span_466](end_span)
    modal.style.setProperty("opacity", "1", "important");[span_467](start_span)[span_467](end_span)
    modal.style.setProperty("pointer-events", "auto", "important");[span_468](start_span)[span_468](end_span)
    modal.style.setProperty("z-index", "1000000", "important");[span_469](start_span)[span_469](end_span)
  } else {
    alert(
      `الاسم: ${u.fullname || u.name || "-"}\n` +
      `البريد الإلكتروني: ${u.email || "-"}\n` +
      `كلمة السر: ${passVal}\n` +
      `الرصيد: $${balVal}\n` +
      `الحالة: ${isBanned ? "محظور" : "نشط"}`
    );[span_470](start_span)[span_470](end_span)
  }
}

async function changeUserBalanceAdmin(encodedKey, encName = "", encEmail = "") {
  const key = decodeURIComponent(encodedKey || "").toLowerCase().trim();[span_471](start_span)[span_471](end_span)
  const fName = decodeURIComponent(encName || "").toLowerCase().trim();[span_472](start_span)[span_472](end_span)
  const fEmail = decodeURIComponent(encEmail || "").toLowerCase().trim();[span_473](start_span)[span_473](end_span)

  const regObj = getDB("cloud_users_registry", {}) || {};[span_474](start_span)[span_474](end_span)
  let matchedKey = null;[span_475](start_span)[span_475](end_span)
  let targetUser = null;[span_476](start_span)[span_476](end_span)

  for (const k of Object.keys(regObj)) {
    const item = regObj[k];[span_477](start_span)[span_477](end_span)
    if (!item) continue;[span_478](start_span)[span_478](end_span)
    const e = String(item.email || "").toLowerCase().trim();[span_479](start_span)[span_479](end_span)
    const n = String(item.name || "").toLowerCase().trim();[span_480](start_span)[span_480](end_span)
    const fn = String(item.fullname || "").toLowerCase().trim();[span_481](start_span)[span_481](end_span)
    const id = String(item.id || "").toLowerCase().trim();[span_482](start_span)[span_482](end_span)
    if (
      (key && ((e && e === key) || (n && n === key) || (fn && fn === key) || (id && id === key))) ||
      (fEmail && e && e === fEmail) ||
      (fName && ((n && n === fName) || (fn && fn === fName)))
    ) {
      matchedKey = k;[span_483](start_span)[span_483](end_span)
      targetUser = item;[span_484](start_span)[span_484](end_span)
      break;[span_485](start_span)[span_485](end_span)
    }
  }

  const activeUsers = getDB("users", []) || [];[span_486](start_span)[span_486](end_span)
  const activeIdx = Array.isArray(activeUsers)
    ? activeUsers.findIndex(au => {
        if (!au) return false;[span_487](start_span)[span_487](end_span)
        const e = String(au.email || "").toLowerCase().trim();[span_488](start_span)[span_488](end_span)
        const n = String(au.name || "").toLowerCase().trim();[span_489](start_span)[span_489](end_span)
        return (fEmail && e && e === fEmail) || (key && ((e && e === key) || (n && n === key)));[span_490](start_span)[span_490](end_span)
      })
    : -1;[span_491](start_span)[span_491](end_span)

  if (!targetUser && activeIdx < 0) {
    alert("لم يتم العثور على بيانات الحساب.");[span_492](start_span)[span_492](end_span)
    return;[span_493](start_span)[span_493](end_span)
  }

  const currentBal = Number((targetUser?.balanceUSD ?? targetUser?.balance ?? activeUsers[activeIdx]?.balanceUSD ?? 0));[span_494](start_span)[span_494](end_span)
  const input = prompt(
    `الرصيد الحالي لـ ${targetUser?.fullname || targetUser?.name || targetUser?.email || ""}: $${currentBal.toFixed(3)}\nأدخل الرصيد الجديد بالدولار ($):`,
    currentBal.toFixed(3)
  );[span_495](start_span)[span_495](end_span)
  if (input === null) return;[span_496](start_span)[span_496](end_span)

  const nextBal = Number(parseFloat(input));[span_497](start_span)[span_497](end_span)
  if (Number.isNaN(nextBal) || nextBal < 0) {
    alert("⚠️ أدخل رقماً صحيحاً غير سالب.");[span_498](start_span)[span_498](end_span)
    return;[span_499](start_span)[span_499](end_span)
  }

  const roundedBal = Number(nextBal.toFixed(3));[span_500](start_span)[span_500](end_span)
  if (matchedKey && regObj[matchedKey]) {
    regObj[matchedKey].balanceUSD = roundedBal;[span_501](start_span)[span_501](end_span)
    regObj[matchedKey].balance = roundedBal;[span_502](start_span)[span_502](end_span)
    setDB("cloud_users_registry", regObj);[span_503](start_span)[span_503](end_span)
  }

  if (activeIdx >= 0) {
    activeUsers[activeIdx].balanceUSD = roundedBal;[span_504](start_span)[span_504](end_span)
    activeUsers[activeIdx].balance = roundedBal;[span_505](start_span)[span_505](end_span)
    setDB("users", activeUsers);[span_506](start_span)[span_506](end_span)
    if (typeof updateUserUI === "function") updateUserUI();[span_507](start_span)[span_507](end_span)
  }

  const identifier = targetUser?.email || targetUser?.name || activeUsers[activeIdx]?.email || activeUsers[activeIdx]?.name || "";[span_508](start_span)[span_508](end_span)
  if (identifier) {
    await syncUserBalanceToWorker(identifier, roundedBal);[span_509](start_span)[span_509](end_span)
  }

  renderAdminUsersList();[span_510](start_span)[span_510](end_span)
  alert(`✅ تم تحديث الرصيد إلى $${roundedBal.toFixed(3)}.`);[span_511](start_span)[span_511](end_span)
}

async function fetchRemoteDepositRequests() {
  try {
    const res = await fetch(`${ADMIN_SYNC_WORKER_URL}/?action=deposits&_t=${Date.now()}`, {
      method: "GET",
      cache: "no-store"
    });[span_512](start_span)[span_512](end_span)
    if (!res.ok) return null;[span_513](start_span)[span_513](end_span)
    const data = await res.json();[span_514](start_span)[span_514](end_span)
    if (Array.isArray(data?.deposits)) return data.deposits;[span_515](start_span)[span_515](end_span)
    if (Array.isArray(data?.deposit_requests)) return data.deposit_requests;[span_516](start_span)[span_516](end_span)
    return null;[span_517](start_span)[span_517](end_span)
  } catch (e) {
    return null;[span_518](start_span)[span_518](end_span)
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
    });[span_519](start_span)[span_519](end_span)
  } catch (e) {}
}

function mergeDepositRequestsLists(localReqs, remoteReqs) {
  const map = new Map();[span_520](start_span)[span_520](end_span)
  const put = (item) => {
    if (!item || typeof item !== "object") return;[span_521](start_span)[span_521](end_span)
    const key = String(item.id || `${item.userEmail || item.userName || ""}_${item.date || ""}`);[span_522](start_span)[span_522](end_span)
    if (!key) return;[span_523](start_span)[span_523](end_span)
    const prev = map.get(key) || {};[span_524](start_span)[span_524](end_span)
    map.set(key, { ...prev, ...item });[span_525](start_span)[span_525](end_span)
  };[span_526](start_span)[span_526](end_span)
  (Array.isArray(remoteReqs) ? remoteReqs : []).forEach(put);[span_527](start_span)[span_527](end_span)
  (Array.isArray(localReqs) ? localReqs : []).forEach(put);[span_528](start_span)[span_528](end_span)
  return Array.from(map.values());[span_529](start_span)[span_529](end_span)
}

async function renderDepositRequests() {
  const wrap = document.getElementById("deposit-requests-container") || document.getElementById("admin-deposits-list");[span_530](start_span)[span_530](end_span)
  if (!wrap) return;[span_531](start_span)[span_531](end_span)

  const localReqs = getDB("deposit_requests", []) || [];[span_532](start_span)[span_532](end_span)
  const remoteReqs = await fetchRemoteDepositRequests();[span_533](start_span)[span_533](end_span)
  const reqs = Array.isArray(remoteReqs) ? mergeDepositRequestsLists(localReqs, remoteReqs) : localReqs;[span_534](start_span)[span_534](end_span)
  if (Array.isArray(remoteReqs) && reqs.length) {
    setDB("deposit_requests", reqs);[span_535](start_span)[span_535](end_span)
  }

  if (!reqs.length) {
    wrap.innerHTML = `<p style="color:#94a3b8;">لا توجد طلبات إيداع حالياً.</p>`;[span_536](start_span)[span_536](end_span)
    return;[span_537](start_span)[span_537](end_span)
  }

  wrap.innerHTML = reqs.map(r => {
    const statusStr = String(r.status || "معلق").trim();[span_538](start_span)[span_538](end_span)
    const isPending = statusStr === "معلق";[span_539](start_span)[span_539](end_span)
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
    `;[span_540](start_span)[span_540](end_span)
  }).join("");[span_541](start_span)[span_541](end_span)
}

async function approveDepositRequest(reqId) {
  const reqs = getDB("deposit_requests", []) || [];[span_542](start_span)[span_542](end_span)
  const target = reqs.find(r => String(r.id) === String(reqId));[span_543](start_span)[span_543](end_span)
  if (!target) return;[span_544](start_span)[span_544](end_span)

  target.status = "مقبول ✓";[span_545](start_span)[span_545](end_span)
  setDB("deposit_requests", reqs);[span_546](start_span)[span_546](end_span)

  const addAmt = Number(target.amountUSD !== undefined ? target.amountUSD : (target.amount || 0));[span_547](start_span)[span_547](end_span)
  const uKey = (target.userEmail || target.userName || "").trim();[span_548](start_span)[span_548](end_span)
  let nextBal = null;[span_549](start_span)[span_549](end_span)
  if (uKey && addAmt > 0) {
    const applied = applyBalanceToAllStores(uKey, addAmt);[span_550](start_span)[span_550](end_span)
    nextBal = applied.balanceUSD;[span_551](start_span)[span_551](end_span)
    if (nextBal !== null) {
      await syncUserBalanceToWorker(applied.matchedIdentifier || uKey, nextBal);[span_552](start_span)[span_552](end_span)
    }
  }

  await syncDepositStatusToWorker(target, "مقبول ✓", nextBal);[span_553](start_span)[span_553](end_span)
  renderDepositRequests();[span_554](start_span)[span_554](end_span)
  renderAdminStats();[span_555](start_span)[span_555](end_span)
  alert("✅ تم قبول طلب الإيداع وإضافة الرصيد.");[span_556](start_span)[span_556](end_span)
}

async function rejectDepositRequest(reqId) {
  const reqs = getDB("deposit_requests", []) || [];[span_557](start_span)[span_557](end_span)
  const target = reqs.find(r => String(r.id) === String(reqId));[span_558](start_span)[span_558](end_span)
  if (!target) return;[span_559](start_span)[span_559](end_span)

  target.status = "ملغي ✕";[span_560](start_span)[span_560](end_span)
  setDB("deposit_requests", reqs);[span_561](start_span)[span_561](end_span)

  await syncDepositStatusToWorker(target, "ملغي ✕", null);[span_562](start_span)[span_562](end_span)
  renderDepositRequests();[span_563](start_span)[span_563](end_span)
  renderAdminStats();[span_564](start_span)[span_564](end_span)
}

function handleAddDepositMethod(e) {
  e.preventDefault();[span_565](start_span)[span_565](end_span)
  const name = (document.getElementById("method-name")?.value || "").trim();[span_566](start_span)[span_566](end_span)
  const account = (document.getElementById("method-account")?.value || "").trim();[span_567](start_span)[span_567](end_span)
  const currency = (document.getElementById("method-currency")?.value || "USD").trim();[span_568](start_span)[span_568](end_span)
  const defaultGlobalRate = Number(getDB("global_deposit_rate", 155) || 155);[span_569](start_span)[span_569](end_span)
  const rate = parseFloat(document.getElementById("method-rate")?.value || String(defaultGlobalRate)) || defaultGlobalRate;[span_570](start_span)[span_570](end_span)
  const qrImage = (document.getElementById("method-qr")?.value || "").trim();[span_571](start_span)[span_571](end_span)
  const icon = (document.getElementById("method-icon")?.value || "").trim();[span_572](start_span)[span_572](end_span)
  if (!name || !account) return;[span_573](start_span)[span_573](end_span)

  const fallback = typeof initialDepositMethods !== "undefined" ? initialDepositMethods : [];[span_574](start_span)[span_574](end_span)
  const methods = getDB("depositMethods", fallback) || [];[span_575](start_span)[span_575](end_span)
  methods.push({
    id: "dep_" + Date.now(),
    name,
    account,
    currency,
    rate,
    qrImage: qrImage || `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(account)}`,
    icon: icon || "https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=100&q=80"
  });[span_576](start_span)[span_576](end_span)
  setDB("depositMethods", methods);[span_577](start_span)[span_577](end_span)
  renderDepositMethodsAdmin();[span_578](start_span)[span_578](end_span)
  if (typeof renderDepositMethods === "function") renderDepositMethods();[span_579](start_span)[span_579](end_span)
  alert("✅ تم حفظ طريقة الإيداع.");[span_580](start_span)[span_580](end_span)
}

function renderDepositMethodsAdmin() {
  const wrap = document.getElementById("admin-methods-container");[span_581](start_span)[span_581](end_span)
  if (!wrap) return;[span_582](start_span)[span_582](end_span)
  const fallback = typeof initialDepositMethods !== "undefined" ? initialDepositMethods : [];[span_583](start_span)[span_583](end_span)
  const methods = getDB("depositMethods", fallback) || [];[span_584](start_span)[span_584](end_span)
  const defaultRate = Number(getDB("global_deposit_rate", methods[0]?.rate || 155) || 155);[span_585](start_span)[span_585](end_span)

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
  `;[span_586](start_span)[span_586](end_span)

  if (!methods.length) {
    wrap.innerHTML = globalRateBox + `<p style="color:#94a3b8;">لا توجد وسائل إيداع مضافة حالياً.</p>`;[span_587](start_span)[span_587](end_span)
    return;[span_588](start_span)[span_588](end_span)
  }

  wrap.innerHTML = globalRateBox + methods.map((m, idx) => {
    const currentRate = Number(m.rate || defaultRate || 155);[span_589](start_span)[span_589](end_span)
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
    `;[span_590](start_span)[span_590](end_span)
  }).join("");[span_591](start_span)[span_591](end_span)
}

function adminUpdateMethodRate(methodId, inputId) {
  const raw = document.getElementById(inputId)?.value;[span_592](start_span)[span_592](end_span)
  const nextRate = parseFloat(raw);[span_593](start_span)[span_593](end_span)
  if (Number.isNaN(nextRate) || nextRate <= 0) {
    alert("⚠️ أدخل سعر صرف صحيحاً أكبر من صفر.");[span_594](start_span)[span_594](end_span)
    return;[span_595](start_span)[span_595](end_span)
  }

  const fallback = typeof initialDepositMethods !== "undefined" ? initialDepositMethods : [];[span_596](start_span)[span_596](end_span)
  const methods = getDB("depositMethods", fallback) || [];[span_597](start_span)[span_597](end_span)
  const updated = methods.map(m => (m.id === methodId ? { ...m, rate: nextRate } : m));[span_598](start_span)[span_598](end_span)
  setDB("depositMethods", updated);[span_599](start_span)[span_599](end_span)
  renderDepositMethodsAdmin();[span_600](start_span)[span_600](end_span)
  if (typeof renderDepositMethods === "function") renderDepositMethods();[span_601](start_span)[span_601](end_span)
  alert(`✅ تم تحديث سعر الصرف إلى ${nextRate} ل.س.`);[span_602](start_span)[span_602](end_span)
}

function adminApplyGlobalDepositRate() {
  const raw = document.getElementById("admin-global-deposit-rate")?.value;[span_603](start_span)[span_603](end_span)
  const nextRate = parseFloat(raw);[span_604](start_span)[span_604](end_span)
  if (Number.isNaN(nextRate) || nextRate <= 0) {
    alert("⚠️ أدخل سعر صرف صحيحاً أكبر من صفر.");[span_605](start_span)[span_605](end_span)
    return;[span_606](start_span)[span_606](end_span)
  }

  setDB("global_deposit_rate", nextRate);[span_607](start_span)[span_607](end_span)
  const fallback = typeof initialDepositMethods !== "undefined" ? initialDepositMethods : [];[span_608](start_span)[span_608](end_span)
  const methods = getDB("depositMethods", fallback) || [];[span_609](start_span)[span_609](end_span)
  const updated = methods.map(m => ({ ...m, rate: nextRate }));[span_610](start_span)[span_610](end_span)
  setDB("depositMethods", updated);[span_611](start_span)[span_611](end_span)

  renderDepositMethodsAdmin();[span_612](start_span)[span_612](end_span)
  if (typeof renderDepositMethods === "function") renderDepositMethods();[span_613](start_span)[span_613](end_span)
  alert(`✅ تم تطبيق سعر الصرف (${nextRate} ل.س) على جميع وسائل الإيداع.`);[span_614](start_span)[span_614](end_span)
}

function deleteDepositMethodById(id) {
  const fallback = typeof initialDepositMethods !== "undefined" ? initialDepositMethods : [];[span_615](start_span)[span_615](end_span)
  const methods = (getDB("depositMethods", fallback) || []).filter(m => m.id !== id);[span_616](start_span)[span_616](end_span)
  setDB("depositMethods", methods);[span_617](start_span)[span_617](end_span)
  renderDepositMethodsAdmin();[span_618](start_span)[span_618](end_span)
  if (typeof renderDepositMethods === "function") renderDepositMethods();[span_619](start_span)[span_619](end_span)
}

function loadSiteSettingsForm() {
  const s = getDB("site_settings", {}) || {};[span_620](start_span)[span_620](end_span)
  if (document.getElementById("setting-site-name")) document.getElementById("setting-site-name").value = s.name || s.siteName || "Mohannad kard";[span_621](start_span)[span_621](end_span)
  if (document.getElementById("setting-whatsapp-number")) document.getElementById("setting-whatsapp-number").value = s.whatsapp || getDB("admin_whatsapp", "0957455972");[span_622](start_span)[span_622](end_span)
  if (document.getElementById("setting-whatsapp-channel")) document.getElementById("setting-whatsapp-channel").value = s.whatsappChannel || getDB("whatsapp_channel_link", "") || "";[span_623](start_span)[span_623](end_span)
  if (document.getElementById("setting-site-logo")) document.getElementById("setting-site-logo").value = s.logo || "";[span_624](start_span)[span_624](end_span)
  if (document.getElementById("setting-site-banner")) document.getElementById("setting-site-banner").value = Array.isArray(s.banners) ? s.banners.join("\n") : "";[span_625](start_span)[span_625](end_span)
  if (document.getElementById("setting-og-image")) document.getElementById("setting-og-image").value = localStorage.getItem("og_image_setting") || "";[span_626](start_span)[span_626](end_span)
  if (document.getElementById("setting-og-desc")) document.getElementById("setting-og-desc").value = localStorage.getItem("og_desc_setting") || "";[span_627](start_span)[span_627](end_span)
}

function handleSiteSettingsUpdate(e) {
  e.preventDefault();[span_628](start_span)[span_628](end_span)
  const name = (document.getElementById("setting-site-name")?.value || "Mohannad kard").trim();[span_629](start_span)[span_629](end_span)
  const whatsapp = (document.getElementById("setting-whatsapp-number")?.value || "0957455972").trim();[span_630](start_span)[span_630](end_span)
  const whatsappChannel = (document.getElementById("setting-whatsapp-channel")?.value || "").trim();[span_631](start_span)[span_631](end_span)
  const logo = (document.getElementById("setting-site-logo")?.value || "").trim();[span_632](start_span)[span_632](end_span)
  const banners = (document.getElementById("setting-site-banner")?.value || "").split("\n").map(x => x.trim()).filter(Boolean);[span_633](start_span)[span_633](end_span)
  const ogImage = (document.getElementById("setting-og-image")?.value || "").trim();[span_634](start_span)[span_634](end_span)
  const ogDesc = (document.getElementById("setting-og-desc")?.value || "").trim();[span_635](start_span)[span_635](end_span)

  setDB("admin_whatsapp", whatsapp);[span_636](start_span)[span_636](end_span)
  setDB("whatsapp_channel_link", whatsappChannel);[span_637](start_span)[span_637](end_span)
  setDB("site_settings", { name, siteName: name, whatsapp, whatsappChannel, logo, banners });[span_638](start_span)[span_638](end_span)

  if (ogImage) localStorage.setItem("og_image_setting", ogImage);[span_639](start_span)[span_639](end_span)
  if (ogDesc) localStorage.setItem("og_desc_setting", ogDesc);[span_640](start_span)[span_640](end_span)

  if (typeof loadSiteSettings === "function") loadSiteSettings();[span_641](start_span)[span_641](end_span)
  alert("✅ تم حفظ إعدادات المتجر بنجاح.");[span_642](start_span)[span_642](end_span)
}

(function attachAdminWorkerSync() {
  async function fetchRemoteUsersSafely() {
    try {
      const res = await fetch(`${ADMIN_SYNC_WORKER_URL}/?action=users&_t=${Date.now()}`, {
        method: "GET",
        cache: "no-store"
      });[span_643](start_span)[span_643](end_span)
      if (!res.ok) return null;[span_644](start_span)[span_644](end_span)
      const data = await res.json();[span_645](start_span)[span_645](end_span)
      return Array.isArray(data?.users) ? data.users : null;[span_646](start_span)[span_646](end_span)
    } catch (e) {
      return null;[span_647](start_span)[span_647](end_span)
    }
  }

  function applyRemoteUsersToLocal(remoteUsers) {
    if (!Array.isArray(remoteUsers) || !remoteUsers.length) return;[span_648](start_span)[span_648](end_span)

    const regObj = getDB("cloud_users_registry", {}) || {};[span_649](start_span)[span_649](end_span)
    remoteUsers.forEach(ru => {
      if (!ru || typeof ru !== "object") return;[span_650](start_span)[span_650](end_span)
      const key = String(ru.email || ru.name || ru.id || "").toLowerCase().trim();[span_651](start_span)[span_651](end_span)
      if (!key) return;[span_652](start_span)[span_652](end_span)
      const prev = regObj[key] || {};[span_653](start_span)[span_653](end_span)
      const bal = Number(ru.balanceUSD ?? ru.balance ?? prev.balanceUSD ?? prev.balance ?? 0) || 0;[span_654](start_span)[span_654](end_span)
      const banFlag = Boolean(ru.banned === true || ru.isBanned === true || prev.banned === true || prev.isBanned === true);[span_655](start_span)[span_655](end_span)
      regObj[key] = {
        ...prev,
        ...ru,
        balanceUSD: bal,
        balance: bal,
        banned: banFlag,
        isBanned: banFlag
      };[span_656](start_span)[span_656](end_span)
    });[span_657](start_span)[span_657](end_span)
    setDB("cloud_users_registry", regObj);[span_658](start_span)[span_658](end_span)

    const activeUsers = getDB("users", []);[span_659](start_span)[span_659](end_span)
    if (Array.isArray(activeUsers) && activeUsers.length) {
      let changed = false;[span_660](start_span)[span_660](end_span)
      const nextActive = activeUsers.map(au => {
        if (!au) return au;[span_661](start_span)[span_661](end_span)
        const auKey = String(au.email || au.name || au.id || "").toLowerCase().trim();[span_662](start_span)[span_662](end_span)
        const match = remoteUsers.find(ru => {
          const rk = String(ru.email || ru.name || ru.id || "").toLowerCase().trim();[span_663](start_span)[span_663](end_span)
          return rk && auKey && rk === auKey;[span_664](start_span)[span_664](end_span)
        });[span_665](start_span)[span_665](end_span)
        if (match) {
          const bal = Number(match.balanceUSD ?? match.balance ?? au.balanceUSD ?? au.balance ?? 0) || 0;[span_666](start_span)[span_666](end_span)
          const banFlag = Boolean(match.banned === true || match.isBanned === true);[span_667](start_span)[span_667](end_span)
          changed = true;[span_668](start_span)[span_668](end_span)
          return { ...au, ...match, balanceUSD: bal, balance: bal, bann
