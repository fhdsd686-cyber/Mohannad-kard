// ==========================================
// قسم رصيد سيريتيل (تصميم أزرق داكن + 43 باقة + حساب نسبة الربح من الأدمن)
// ==========================================

const SYRIATEL_BALANCE_PACKAGES = [
  1.92, 2.88, 3.84, 4.8, 5.76, 9.61, 20.19, 23.07, 24.03, 25.96,
  30.76, 40.38, 45.19, 48.07, 52.88, 62.5, 68.26, 72.11, 77.88, 81.73,
  86.53, 96.15, 100.96, 105.76, 115.38, 130.76, 144.23, 160.57, 163.46, 173.07,
  183.65, 192.3, 211.53, 240.38, 288.46, 317.3, 370.19, 432.69, 480.76, 576.92,
  721.15, 769.23, 951.92
];

function ensureSyriatelBalancePackages() {
  if (typeof getDB !== "function" || typeof setDB !== "function") return null;

  const existingCats = getDB("categories", []);
  const catsArr = Array.isArray(existingCats) ? existingCats : [];
  let balanceCat = catsArr.find(
    c => c && (c.id === "cat_syriatel_balance" || String(c.name || "").trim() === "رصيد سيريتيل")
  );

  if (!balanceCat) {
    balanceCat = {
      id: "cat_syriatel_balance",
      name: "رصيد سيريتيل",
      parentId: null,
      isBalanceSection: true,
      image: ""
    };
    catsArr.unshift(balanceCat);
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
  if (typeof getDB !== "function") return 155;
  const methods = getDB("depositMethods", typeof initialDepositMethods !== "undefined" ? initialDepositMethods : []);
  if (Array.isArray(methods)) {
    const found = methods.find(m => m && Number(m.rate) > 0);
    if (found) return Number(found.rate);
  }
  return 155;
}

function renderShamsBalanceCard(cat, packages) {
  const container =
    document.getElementById("service-order-container") ||
    document.getElementById("category-products-container");
  if (!container) return;

  const seeded = ensureSyriatelBalancePackages();
  const activeCat = cat || seeded?.category || { id: "cat_syriatel_balance", name: "رصيد سيريتيل" };
  const activePackages = Array.isArray(packages) && packages.length
    ? packages
    : (seeded?.packages || []);

  const rate = getBalanceExchangeRate();

  const optionsHtml = activePackages.map((pkg, i) => {
    const finalUSD = typeof calculateProductFinalPrice === "function"
      ? calculateProductFinalPrice(pkg)
      : Number(pkg.priceUSD || pkg.supplierPriceUSD || 0);
    const sypVal = (finalUSD * rate).toFixed(2);
    const labelVal = pkg.packageValue !== undefined ? pkg.packageValue : pkg.name;
    return `<option value="${pkg.id}" data-usd="${finalUSD}" data-syp="${sypVal}" ${i === 0 ? "selected" : ""}>الكمية: ${labelVal}</option>`;
  }).join("");

  const firstPkg = activePackages[0];
  const firstUSD = firstPkg && typeof calculateProductFinalPrice === "function"
    ? calculateProductFinalPrice(firstPkg)
    : Number(firstPkg?.priceUSD || firstPkg?.supplierPriceUSD || 0);
  const firstSYP = (firstUSD * rate).toFixed(2);

  container.innerHTML = `
    <div style="max-width:460px;margin:14px auto;background:linear-gradient(180deg,#0c1527 0%,#060d1c 100%);border:1px solid rgba(56,189,248,0.28);border-radius:20px;padding:18px;color:#f8fafc;box-shadow:0 14px 35px rgba(2,132,199,0.18);">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:16px;">
        <div style="background:rgba(2,132,199,0.16);border:1px solid rgba(56,189,248,0.45);border-radius:14px;padding:8px 12px;min-width:118px;">
          <div id="shams-bal-usd" style="font-size:0.95rem;font-weight:800;color:#38bdf8;" dir="ltr">$ ${firstUSD.toFixed(3)}</div>
          <div id="shams-bal-syp" style="font-size:0.84rem;font-weight:700;color:#e2e8f0;margin-top:2px;" dir="ltr">${firstSYP} SYP</div>
        </div>

        <div style="display:flex;align-items:center;gap:8px;font-size:1.05rem;font-weight:800;color:#fff;">
          <i class="fa-regular fa-heart" style="color:#38bdf8;"></i>
          <span>${activeCat.name || "رصيد سيريتيل"}</span>
        </div>
      </div>

      <div style="margin-bottom:12px;">
        <input type="text" id="shams-bal-phone" placeholder="أدخل الرقم بدون النداء" style="width:100%;background:#050b18;border:1px solid rgba(56,189,248,0.25);border-radius:12px;padding:12px 14px;color:#fff;font-size:0.9rem;outline:none;box-sizing:border-box;">
      </div>

      <div style="margin-bottom:16px;">
        <select id="shams-bal-select" onchange="updateShamsBalancePrice()" style="width:100%;background:#050b18;border:1px solid rgba(56,189,248,0.25);border-radius:12px;padding:12px 14px;color:#38bdf8;font-size:0.92rem;font-weight:700;outline:none;box-sizing:border-box;">
          ${optionsHtml}
        </select>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:18px;">
        <button type="button" onclick="cancelShamsBalanceCard()" style="background:transparent;color:#f87171;border:1px solid rgba(239,68,68,0.55);border-radius:14px;padding:10px 14px;font-size:0.9rem;font-weight:800;cursor:pointer;">
          إلغاء
        </button>
        <button type="button" onclick="submitShamsBalanceOrder('${activeCat.id}')" style="background:linear-gradient(135deg,#0284c7,#38bdf8);color:#060d1c;border:none;border-radius:14px;padding:10px 14px;font-size:0.9rem;font-weight:800;cursor:pointer;">
          شراء
        </button>
      </div>

      <div style="border-right:3px solid #38bdf8;padding-right:12px;font-size:0.82rem;line-height:1.7;color:#cbd5e1;">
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
    document.getElementById("shams-bal-syp").innerText = `${syp.toFixed(2)} SYP`;
  }
}

function cancelShamsBalanceCard() {
  if (typeof goHome === "function") {
    goHome();
  } else if (typeof renderCategories === "function") {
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

  const finalPriceUSD = typeof calculateProductFinalPrice === "function"
    ? calculateProductFinalPrice(pkg)
    : Number(pkg.priceUSD || pkg.supplierPriceUSD || 0);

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

(function initSyriatelBalanceOnLoad() {
  try {
    ensureSyriatelBalancePackages();
  } catch (e) {}
})();
