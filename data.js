// --- data.js (الأقسام الرئيسية تبدأ فارغة + طرق الإيداع + قاعدة البيانات) ---

const initialCategories = [];

const initialDepositMethods = [
  {
    id: "dep_sham_cash",
    name: "شام كاش سوري",
    account: "b7a6624b69166fb60e741400cee2b8bd",
    currency: "USD",
    rate: 155,
    qrImage: "https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=b7a6624b69166fb60e741400cee2b8bd",
    icon: "https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=100&q=80"
  },
  {
    id: "dep_syriatel_cash",
    name: "سيريتل كاش",
    account: "0957455972",
    currency: "SYP",
    rate: 155,
    qrImage: "https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=0957455972",
    icon: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=100&q=80"
  }
];

const DB_PREFIX = "mk_v2_";
let firestoreDb = null;

try {
  if (typeof firebase !== "undefined" && firebase.apps && firebase.apps.length) {
    firestoreDb = firebase.firestore();
  }
} catch (e) {}

function getDB(key, fallback = null) {
  try {
    const raw = localStorage.getItem(DB_PREFIX + key);
    if (raw === null || raw === undefined) return fallback;
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

function setDB(key, value) {
  try {
    localStorage.setItem(DB_PREFIX + key, JSON.stringify(value));
  } catch (e) {}

  if (firestoreDb) {
    try {
      firestoreDb.collection("store_data").doc(key).set({ value: value }, { merge: true }).catch(() => {});
    } catch (e) {}
  }
}

(function seedInitialStoreData() {
  if (!Array.isArray(getDB("categories", null))) {
    setDB("categories", initialCategories);
  }
  if (!Array.isArray(getDB("products", null))) {
    setDB("products", []);
  }
  if (!Array.isArray(getDB("depositMethods", null))) {
    setDB("depositMethods", initialDepositMethods);
  }
  if (!Array.isArray(getDB("deposit_requests", null))) {
    setDB("deposit_requests", []);
  }
  if (!Array.isArray(getDB("orders", null))) {
    setDB("orders", []);
  }
  if (!Array.isArray(getDB("user_notifications", null))) {
    setDB("user_notifications", []);
  }
  if (getDB("global_profit_percent", null) === null) {
    setDB("global_profit_percent", 0);
  }
  if (!getDB("category_profit_percents", null)) {
    setDB("category_profit_percents", {});
  }
  if (getDB("maintenance_mode", null) === null) {
    setDB("maintenance_mode", false);
  }
})();
// --- ضبط مزامنة الأقسام والمنتجات والإعلان مع DB_PREFIX ("mk_v2_") و Worker ---
(function syncStoreCatalogWithPrefix() {
  const WORKER_URL = "https://rapid-dew-4b71.fhdsd686.workers.dev";
  const PREFIX = (typeof DB_PREFIX !== "undefined") ? DB_PREFIX : "mk_v2_";
  let lastCatalogPush = 0;

  function readPrefixed(key, fallback) {
    try {
      if (typeof getDB === "function") return getDB(key, fallback);
      const raw = localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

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
        const prods = readPrefixed("products", []);
        sendCatalogToWorker(Array.isArray(val) ? val : [], Array.isArray(prods) ? prods : []);
      } else if (key === "products") {
        const cats = readPrefixed("categories", []);
        sendCatalogToWorker(Array.isArray(cats) ? cats : [], Array.isArray(val) ? val : []);
      } else if (key === "site_settings" && val && typeof val === "object") {
        sendSettingsToWorker(val);
      }
    };
  }

  window.pullCatalogAndSettingsFromWorker = async function () {
    if (Date.now() - lastCatalogPush < 1500) return;
    try {
      const res = await fetch(`${WORKER_URL}/?action=catalog`, {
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
        const curSettings = readPrefixed("site_settings", {}) || {};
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

  // دالة لمسح أي أقسام عالقة في المتصفح وفي KV وإرسال قائمة فارغة نظيفة
  window.resetCategoriesClean = async function () {
    try {
      localStorage.removeItem("categories");
      localStorage.removeItem(PREFIX + "categories");
    } catch (e) {}
    writePrefixed("categories", []);
    if (typeof renderCategories === "function") renderCategories("");
    await sendCatalogToWorker([], readPrefixed("products", []));
  };
})();
