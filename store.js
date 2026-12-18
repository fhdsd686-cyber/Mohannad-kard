// --- store.js (إدارة المتجر + التسعير ونسب الربح + عرض الأقسام + بطاقة رصيد سيريتيل) ---

const SYRIATEL_BALANCE_PACKAGES = [
  1.92, 2.88, 3.84, 4.8, 5.76, 9.61, 20.19, 23.07, 24.03, 25.96,
  30.76, 40.38, 45.19, 48.07, 52.88, 62.5, 68.26, 72.11, 77.88, 81.73,
  86.53, 96.15, 100.96, 105.76, 115.38, 130.76, 144.23, 160.57, 163.46, 173.07,
  183.65, 192.3, 211.53, 240.38, 288.46, 317.3, 370.19, 432.69, 480.76, 576.92,
  721.15, 769.23, 951.92
];

function getDB(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null || raw === undefined || raw === "") return fallback;
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

function setDB(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {}
}

function isCurrentUserAdmin(userObj) {
  if (!userObj) return false;
  if (userObj.isAdmin === true) return true;
  const mail = String(userObj.email || "").trim().toLowerCase();
  const name = String(userObj.name || "").trim().toLowerCase();
  return mail === "fhdsd686@gmail.com" || name === "mohannad kard";
}

function calculateProductFinalPrice(product) {
  if (!product) return 0;
  const basePrice = Number(
    product.supplierPriceUSD !== undefined ? product.supplierPriceUSD : (product.priceUSD || 0)
  );
  if (isNaN(basePrice) || basePrice <= 0) return 0;

  let profitPercent = 0;
  const globalPct = parseFloat(getDB("global_profit_percent", 0));
  if (!isNaN(globalPct)) {
    profitPercent = globalPct;
  }

  const catOffers = getDB("category_profit_percents", {}) || {};
  if (product.categoryId && catOffers[product.categoryId] !== undefined && catOffers[product.categoryId] !== "") {
    const catPct = parseFloat(catOffers[product.categoryId]);
    if (!isNaN(catPct)) profitPercent = catPct;
  }

  if (product.customPercent !== undefined && product.customPercent !== "" && product.customPercent !== null) {
    const prodPct = parseFloat(product.customPercent);
    if (!isNaN(prodPct)) profitPercent = prodPct;
  }

  const finalVal = basePrice + (basePrice * (profitPercent / 100));
  return Number(finalVal.toFixed(4));
}

function ensureSyriatelBalancePackages() {
  const existingCats = getDB("categories", []);
  const catsArr = Array.isArray(existingCats) ? existingCats : [];
  let balanceCat = catsArr.find(
    c => c && (
      c.id === "cat_syriatel_balance" ||
      String(c.name || "").trim() === "رصيد سيريتيل" ||
      String(c.name || "").trim().toLowerCase() === "رصيد syriatel"
    )
  );

  if (!balanceCat) {
    balanceCat = {
      id: "cat_syriatel_balance",
      name: "رصيد Syriatel",
      parentId: null,
      isBalanceSection: true,
      image: ""
    };
    catsArr.unshift(balanceCat);
    setDB("categories", catsArr);
  } else {
    balanceCat.isBalanceSection = true;
    setDB("categories", catsArr);
  }

  const existingProds = getDB("products", []);
  const prodsArr = Array.isArray(existingProds) ? existingProds : [];
  const currentCatProds = prodsArr.filter(p => p && p.categoryId === balanceCat.id);

  if (!currentCatProds.length) {
    const generated = SYRIATEL_BALANCE_PACKAGES.map((val, idx) => ({
      id: `syr_pkg_${idx + 1}_${val}`,
      categoryId: balanceCat.id,
      name: `باقة ${val}`,
      packageValue: val,
      supplierPriceUSD: val,
      priceUSD: val,
      isBalancePackage: true,
      desc: "الخدمة وحدات سيريتيل لاحق الدفع. التحويل يعمل تلقائياً. ملاحظة: عدم وضع رمز النداء +963، أرقام سيريتيل تبدأ بـ 094، 095، 096."
    }));
    setDB("products", [...generated, ...prodsArr]);
    return { category: balanceCat, packages: generated };
  }

  return { category: balanceCat, packages: currentCatProds };
}

function isBalanceCategoryObj(cat) {
  if (!cat) return false;
  if (cat.isBalanceSection || cat.id === "cat_syriatel_balance") return true;
  const n = String(cat.name || "").toLowerCase();
  return n.includes("رصيد") || n.includes("syriatel") || n.includes("سيريتيل");
}

function getBalanceExchangeRate() {
  const methods = getDB("depositMethods", typeof initialDepositMethods !== "undefined" ? initialDepositMethods : []);
  if (Array.isArray(methods)) {
    const found = methods.find(m => m && Number(m.rate) > 0);
    if (found) return Number(found.rate);
  }
  return 155;
}

function getBalanceOrderHost() {
  const candidates = [
    document.getElementById("service-order-container"),
    document.getElementById("category-products-container"),
    document.getElementById("order-view"),
    document.getElementById("product-order-section"),
    document.getElementById("main-content"),
    document.querySelector("main")
  ];
  return candidates.find(el => Boolean(el)) || null;
}

function renderCategories(filterText = "") {
  ensureSyriatelBalancePackages();
  const grid =
    document.getElementById("categories-grid") ||
    document.getElementById("category-products-container");
  if (!grid) return;

  const cats = (getDB("categories", []) || []).filter(c => c && c.name && !c.parentId);
  const q = String(filterText || "").trim().toLowerCase();
  const filtered = q ? cats.filter(c => String(c.name || "").toLowerCase().includes(q)) : cats;

  if (!filtered.length) {
    grid.innerHTML = `<p style="color:#94a3b8;text-align:center;padding:18px;">لا توجد أقسام مطابقة حالياً.</p>`;
    return;
  }

  grid.innerHTML = filtered.map(cat => `
    <div onclick="openCategoryById('${cat.id}')" style="background:linear-gradient(180deg,#0c1527 0%,#060d1c 100%);border:1px solid rgba(56,189,248,0.25);border-radius:16px;padding:14px;cursor:pointer;text-align:center;color:#f8fafc;">
      ${cat.image ? `<img src="${cat.image}" alt="${cat.name}" style="width:52px;height:52px;object-fit:cover;border-radius:12px;margin:0 auto 8px;display:block;">` : `<div style="width:52px;height:52px;border-radius:12px;background:rgba(2,132,199,0.2);color:#38bdf8;display:flex;align-items:center;justify-content:center;margin:0 auto 8px;font-size:1.2rem;"><i class="fa-solid fa-layer-group"></i></div>`}
      <div style="font-weight:800;font-size:0.92rem;">${cat.name}</div>
    </div>
  `).join("");
}

function openCategoryById(catId) {
  const cats = getDB("categories", []) || [];
  const cat = cats.find(c => c && c.id === catId);
  if (!cat) return;

  if (isBalanceCategoryObj(cat)) {
    const allProds = getDB("products", []) || [];
    const catProds = allProds.filter(p => p && p.categoryId === cat.id);
    renderShamsBalanceCard(cat, catProds);
    return;
  }

  const subCats = cats.filter(c => c && c.parentId === cat.id);
  const container = getBalanceOrderHost();
  if (!container) return;

  if (subCats.length) {
    container.innerHTML = `
      <div style="max-width:520px;margin:12px auto;background:#0c1527;border:1px solid rgba(56,189,248,0.25);border-radius:18px;padding:16px;color:#fff;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <strong>${cat.name}</strong>
          <button type="button" onclick="cancelShamsBalanceCard()" style="background:#1e293b;color:#38bdf8;border:none;padding:6px 12px;border-radius:8px;cursor:pointer;">رجوع</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;">
          ${subCats.map(sc => `
            <div onclick="openCategoryById('${sc.id}')" style="background:#060d1c;border:1px solid rgba(56,189,248,0.2);border-radius:12px;padding:12px;text-align:center;cursor:pointer;">
              <div style="font-weight:700;font-size:0.86rem;">${sc.name}</div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
    return;
  }

  const products = (getDB("products", []) || []).filter(p => p && p.categoryId === cat.id);
  renderStandardCategoryProducts(cat, products);
}

function renderStandardCategoryProducts(cat, products) {
  const container = getBalanceOrderHost();
  if (!container) return;

  const rate = getBalanceExchangeRate();

  if (!products.length) {
    container.innerHTML = `
      <div style="max-width:480px;margin:14px auto;background:#0c1527;border:1px solid rgba(56,189,248,0.25);border-radius:18px;padding:18px;text-align:center;color:#cbd5e1;">
        <div style="font-weight:800;font-size:1rem;color:#fff;margin-bottom:8px;">${cat.name}</div>
        <p style="font-size:0.86rem;color:#94a3b8;">لا توجد منتجات في هذا القسم حالياً.</p>
        <button type="button" onclick="cancelShamsBalanceCard()" style="margin-top:10px;background:#0284c7;color:#fff;border:none;padding:8px 16px;border-radius:10px;font-weight:700;cursor:pointer;">رجوع للأقسام</button>
      </div>
    `;
    return;
  }

  const optionsHtml = products.map((p, idx) => {
    const finalUSD = calculateProductFinalPrice(p);
    const sypVal = (finalUSD * rate).toFixed(2);
    return `<option value="${p.id}" data-usd="${finalUSD}" data-syp="${sypVal}" ${idx === 0 ? "selected" : ""}>${p.name} (${finalUSD.toFixed(3)} $)</option>`;
  }).join("");

  const firstUSD = calculateProductFinalPrice(products[0]);

  container.innerHTML = `
    <div style="max-width:460px;margin:14px auto;background:linear-gradient(180deg,#0c1527 0%,#060d1c 100%);border:1px solid rgba(56,189,248,0.28);border-radius:20px;padding:18px;color:#f8fafc;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <strong style="font-size:1rem;">${cat.name}</strong>
        <button type="button" onclick="cancelShamsBalanceCard()" style="background:transparent;color:#38bdf8;border:1px solid rgba(56,189,248,0.35);padding:5px 10px;border-radius:10px;font-size:0.78rem;cursor:pointer;">رجوع</button>
      </div>
      <div style="margin-bottom:12px;">
        <input type="text" id="std-order-target" placeholder="أدخل المعرف (ID) أو الرابط أو الحساب" style="width:100%;background:#050b18;border:1px solid rgba(56,189,248,0.25);border-radius:12px;padding:11px 13px;color:#fff;box-sizing:border-box;">
      </div>
      <div style="margin-bottom:12px;">
        <select id="std-order-prod" onchange="updateStdOrderPrice()" style="width:100%;background:#050b18;border:1px solid rgba(56,189,248,0.25);border-radius:12px;padding:11px 13px;color:#38bdf8;font-weight:700;box-sizing:border-box;">
          ${optionsHtml}
        </select>
      </div>
      <div style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;background:#050b18;padding:10px 12px;border-radius:12px;">
        <span style="color:#94a3b8;font-size:0.84rem;">السعر المطلوب:</span>
        <strong id="std-order-price" style="color:#38bdf8;" dir="ltr">$ ${firstUSD.toFixed(3)}</strong>
      </div>
      <button type="button" onclick="submitStdOrder('${cat.id}')" style="width:100%;background:linear-gradient(135deg,#0284c7,#38bdf8);color:#060d1c;border:none;border-radius:12px;padding:11px;font-weight:800;cursor:pointer;">تأكيد الطلب</button>
    </div>
  `;
}

function updateStdOrderPrice() {
  const sel = document.getElementById("std-order-prod");
  const priceEl = document.getElementById("std-order-price");
  if (!sel || !priceEl) return;
  const usd = Number(sel.options[sel.selectedIndex]?.getAttribute("data-usd") || 0);
  priceEl.innerText = `$ ${usd.toFixed(3)}`;
}

function submitStdOrder(catId) {
  const target = (document.getElementById("std-order-target")?.value || "").trim();
  const prodId = document.getElementById("std-order-prod")?.value;
  const prod = (getDB("products", []) || []).find(p => p && p.id === prodId);
  if (!target) {
    alert("⚠️ يرجى إدخال المعرف أو الرابط المطلوب.");
    return;
  }
  if (!prod) return;

  const finalPriceUSD = calculateProductFinalPrice(prod);
  const users = getDB("users", []);
  const activeUser = Array.isArray(users) && users[0] ? users[0] : null;
  if (!activeUser) {
    if (typeof openAuthModal === "function") openAuthModal(false);
    return;
  }

  const currentBal = Number(activeUser.balanceUSD || 0);
  if (currentBal < finalPriceUSD) {
    alert(`⚠️ رصيدك غير كافٍ. المطلوب: $${finalPriceUSD.toFixed(3)} ورصيدك الحالي: $${currentBal.toFixed(3)}.`);
    return;
  }

  const nextBal = Number((currentBal - finalPriceUSD).toFixed(3));
  activeUser.balanceUSD = nextBal;
  activeUser.balance = nextBal;
  setDB("users", [activeUser]);

  const regObj = getDB("cloud_users_registry", {}) || {};
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];
    if (u && ((activeUser.email && u.email === activeUser.email) || (activeUser.name && u.name === activeUser.name))) {
      u.balanceUSD = nextBal;
      u.balance = nextBal;
    }
  });
  setDB("cloud_users_registry", regObj);

  const orders = getDB("orders", []) || [];
  orders.unshift({
    id: "ORD_" + Date.now(),
    productName: `${prod.name} - ${target}`,
    categoryId: catId,
    target,
    quantity: 1,
    price: finalPriceUSD,
    status: "قيد التنفيذ",
    date: new Date().toLocaleString("ar-SY")
  });
  setDB("orders", orders);

  if (typeof updateUserUI === "function") updateUserUI();
  document.getElementById("std-order-target").value = "";
  alert("✅ تم تأكيد الطلب بنجاح.");
}

function renderShamsBalanceCard(cat, packages) {
  const container = getBalanceOrderHost();
  if (!container) return;

  const seeded = ensureSyriatelBalancePackages();
  const activeCat = cat || seeded?.category || { id: "cat_syriatel_balance", name: "رصيد Syriatel" };
  const activePackages = Array.isArray(packages) && packages.length
    ? packages
    : (seeded?.packages || []);

  const rate = getBalanceExchangeRate();

  const optionsHtml = activePackages.map((pkg, i) => {
    const finalUSD = calculateProductFinalPrice(pkg);
    const sypVal = (finalUSD * rate).toFixed(3);
    const labelVal = pkg.packageValue !== undefined ? pkg.packageValue : pkg.name;
    return `<option value="${pkg.id}" data-usd="${finalUSD}" data-syp="${sypVal}" ${i === 0 ? "selected" : ""}>الكمية ${labelVal}</option>`;
  }).join("");

  const firstPkg = activePackages[0];
  const firstUSD = firstPkg ? calculateProductFinalPrice(firstPkg) : 0;
  const firstSYP = (firstUSD * rate).toFixed(3);

  container.innerHTML = `
    <div id="shams-balance-custom-card" style="max-width:440px;margin:14px auto;background:linear-gradient(180deg,#0c1527 0%,#060d1c 100%);border:1px solid rgba(56,189,248,0.35);border-radius:22px;padding:18px;color:#f8fafc;box-shadow:0 16px 38px rgba(2,132,199,0.22);">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:16px;">
        <div style="background:linear-gradient(135deg,#0284c7,#0369a1);border:1px solid rgba(56,189,248,0.55);border-radius:14px;padding:8px 12px;min-width:116px;">
          <div id="shams-bal-usd" style="font-size:0.95rem;font-weight:800;color:#fff;" dir="ltr">$ ${firstUSD.toFixed(3)}</div>
          <div id="shams-bal-syp" style="font-size:0.86rem;font-weight:800;color:#e0f2fe;margin-top:2px;" dir="ltr">${firstSYP} SYP</div>
        </div>

        <div style="display:flex;align-items:center;gap:8px;font-size:1.05rem;font-weight:800;color:#fff;margin-top:4px;">
          <i class="fa-regular fa-heart" style="color:#38bdf8;"></i>
          <span>${activeCat.name || "رصيد Syriatel"}</span>
        </div>
      </div>

      <div style="margin-bottom:12px;">
        <input type="text" id="shams-bal-phone" placeholder="أدخل الرقم بدون النداء" style="width:100%;background:#050b18;border:1px solid rgba(56,189,248,0.28);border-radius:12px;padding:13px 14px;color:#fff;font-size:0.9rem;outline:none;box-sizing:border-box;">
      </div>

      <div style="margin-bottom:16px;">
        <select id="shams-bal-select" onchange="updateShamsBalancePrice()" style="width:100%;background:#050b18;border:1px solid rgba(56,189,248,0.28);border-radius:12px;padding:13px 14px;color:#38bdf8;font-size:0.92rem;font-weight:800;outline:none;box-sizing:border-box;">
          ${optionsHtml}
        </select>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:18px;">
        <button type="button" onclick="cancelShamsBalanceCard()" style="background:transparent;color:#f87171;border:1px solid rgba(239,68,68,0.6);border-radius:14px;padding:10px 14px;font-size:0.92rem;font-weight:800;cursor:pointer;">
          إلغاء
        </button>
        <button type="button" onclick="submitShamsBalanceOrder('${activeCat.id}')" style="background:linear-gradient(135deg,#0284c7,#38bdf8);color:#060d1c;border:none;border-radius:14px;padding:10px 14px;font-size:0.92rem;font-weight:800;cursor:pointer;">
          شراء
        </button>
      </div>

      <div style="border-right:3px solid #38bdf8;padding-right:12px;font-size:0.82rem;line-height:1.75;color:#cbd5e1;">
        <div style="color:#38bdf8;font-weight:800;margin-bottom:4px;">الخدمة وحدات سيريتيل لاحق الدفع</div>
        <div>"التحويل يعمل تلقائياً، مدة التنفيذ سريعة."</div>
        <div style="color:#f87171;font-weight:700;margin-top:6px;">ملاحظة: - عدم وضع رمز النداء +963 -</div>
        <div style="color:#38bdf8;font-weight:700;">أرقام سيريتيل تبدأ بـ 094، 095، 096."</div>
      </div>
    </div>
  `;
}

function updateShamsBalancePrice() {
  const sel = document.getElementById("shams-bal-select");
  if (!sel) return;
  const opt = sel.options[sel.selectedIndex];
  const usd = Number(opt?.getAttribute("data-usd") || 0);
  const syp = Number(opt?.getAttribute("data-syp") || 0);
  if (document.getElementById("shams-bal-usd")) {
    document.getElementById("shams-bal-usd").innerText = `$ ${usd.toFixed(3)}`;
  }
  if (document.getElementById("shams-bal-syp")) {
    document.getElementById("shams-bal-syp").innerText = `${syp.toFixed(3)} SYP`;
  }
}

function cancelShamsBalanceCard() {
  if (typeof goHome === "function") {
    goHome();
  } else {
    renderCategories();
  }
}

function submitShamsBalanceOrder(catId) {
  const phone = (document.getElementById("shams-bal-phone")?.value || "").trim();
  const sel = document.getElementById("shams-bal-select");
  const prodId = sel?.value;
  const products = getDB("products", []) || [];
  const pkg = products.find(p => p && p.id === prodId);

  if (!phone) {
    alert("⚠️ يرجى إدخال رقم سيريتيل بدون النداء.");
    return;
  }
  if (!pkg) {
    alert("⚠️ يرجى اختيار باقة صالحة.");
    return;
  }

  const finalPriceUSD = calculateProductFinalPrice(pkg);
  const users = getDB("users", []);
  const activeUser = Array.isArray(users) && users[0] ? users[0] : null;
  if (!activeUser) {
    if (typeof openAuthModal === "function") openAuthModal(false);
    return;
  }

  const currentBal = Number(activeUser.balanceUSD || 0);
  if (currentBal < finalPriceUSD) {
    alert(`⚠️ رصيدك غير كافٍ. المطلوب: $${finalPriceUSD.toFixed(3)} ورصيدك الحالي: $${currentBal.toFixed(3)}.`);
    return;
  }

  const nextBal = Number((currentBal - finalPriceUSD).toFixed(3));
  activeUser.balanceUSD = nextBal;
  activeUser.balance = nextBal;
  setDB("users", [activeUser]);

  const regObj = getDB("cloud_users_registry", {}) || {};
  Object.keys(regObj).forEach(k => {
    const u = regObj[k];
    if (u && ((activeUser.email && u.email === activeUser.email) || (activeUser.name && u.name === activeUser.name))) {
      u.balanceUSD = nextBal;
      u.balance = nextBal;
    }
  });
  setDB("cloud_users_registry", regObj);

  const orders = getDB("orders", []) || [];
  orders.unshift({
    id: "ORD_" + Date.now(),
    productName: `${pkg.name} - ${phone}`,
    categoryId: catId,
    target: phone,
    quantity: 1,
    price: finalPriceUSD,
    status: "قيد التنفيذ",
    date: new Date().toLocaleString("ar-SY")
  });
  setDB("orders", orders);

  if (typeof updateUserUI === "function") updateUserUI();
  if (document.getElementById("shams-bal-phone")) {
    document.getElementById("shams-bal-phone").value = "";
  }
  alert(`✅ تم إرسال طلب شحن الرصيد للرقم ${phone} بنجاح!`);
}

(function initStoreOnLoad() {
  try {
    ensureSyriatelBalancePackages();
    renderCategories();
  } catch (e) {}
})();
