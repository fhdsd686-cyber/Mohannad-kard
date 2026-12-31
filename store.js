// --- store.js (التحقق من وضع الصيانة وسحب إعداداته من Worker - الجزء 1/2) ---

function checkMaintenanceGate() {
  const modal = document.getElementById("maintenance-modal");
  if (!modal) return;
  const users = safeGetDB("users", []);
  const isMaint = Boolean(safeGetDB("maintenance_mode", false));
  const shouldShow = isMaint && !isCurrentUserAdmin(users[0]);

  if (shouldShow) {
    modal.classList.remove("hidden");
    modal.style.setProperty("display", "flex", "important");
  } else {
    modal.classList.add("hidden");
    modal.style.setProperty("display", "none", "important");
  }
}
// --- store.js (التحقق من وضع الصيانة وسحب إعداداته من Worker - الجزء 2/2) ---

window.pullCatalogAndSettingsFromWorker = async function () {
  try {
    const res = await fetch(`${SUPPLIER_WORKER_URL}/?action=catalog&_t=${Date.now()}`, {
      method: "GET",
      cache: "no-store"
    });
    if (!res.ok) return;
    const data = await res.json();

    if (Array.isArray(data?.categories)) {
      safeSetDB("categories", data.categories);
    }
    if (Array.isArray(data?.products)) {
      safeSetDB("products", data.products);
    }

    const srcSettings = (data?.settings && typeof data.settings === "object") ? data.settings : data;
    if (srcSettings && typeof srcSettings === "object") {
      const curSettings = safeGetDB("site_settings", {}) || {};
      const nextSettings = { ...curSettings, ...srcSettings };
      if (Array.isArray(srcSettings.banners) && srcSettings.banners.length > 0) {
        nextSettings.banners = srcSettings.banners;
      }
      safeSetDB("site_settings", nextSettings);

      if (srcSettings.maintenance_mode !== undefined) {
        safeSetDB("maintenance_mode", Boolean(srcSettings.maintenance_mode));
      }
      if (srcSettings.global_profit_percent !== undefined) {
        safeSetDB("global_profit_percent", Number(srcSettings.global_profit_percent) || 0);
      }
      if (srcSettings.category_profit_percents && typeof srcSettings.category_profit_percents === "object") {
        safeSetDB("category_profit_percents", srcSettings.category_profit_percents);
      }
      if (srcSettings.global_wholesale_discount_percent !== undefined) {
        safeSetDB("global_wholesale_discount_percent", Number(srcSettings.global_wholesale_discount_percent) || 0);
      }
      if (srcSettings.global_deposit_rate !== undefined && Number(srcSettings.global_deposit_rate) > 0) {
        safeSetDB("global_deposit_rate", Number(srcSettings.global_deposit_rate));
      }

      if (typeof loadSiteSettings === "function") loadSiteSettings();
      if (typeof updateUserUI === "function") updateUserUI();
      if (typeof checkMaintenanceGate === "function") checkMaintenanceGate();
    }

    if (typeof onPackageSelectChange === "function") onPackageSelectChange();
    if (typeof renderCategories === "function") {
      const prodView = document.getElementById("products-view");
      if (!prodView || prodView.classList.contains("hidden")) {
        renderCategories(document.getElementById("category-search")?.value?.trim() || "");
      }
    }
  } catch (e) {}
};
