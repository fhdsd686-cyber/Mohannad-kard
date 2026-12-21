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
