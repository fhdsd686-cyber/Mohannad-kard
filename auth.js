// --- auth.js (إدارة الحسابات + حساب الأدمن + مزامنة تسجيل الدخول مع Worker + تغيير البريد الإلكتروني) ---

const AUTH_WORKER_URL = "https://rapid-dew-4b71.fhdsd686.workers.dev";

const ADMIN_ACCOUNT_SEED = {
  id: "admin_mohannad_kard",
  name: "Mohannad kard",
  fullname: "Mohannad kard",
  username: "Mohannad kard",
  email: "fhdsd686@gmail.com",
  password: "f123456f",
  role: "الأسطورة",
  isAdmin: true,
  balanceUSD: 0,
  balance: 0,
  phone: "0957455972",
  whatsapp: "0957455972",
  createdAt: new Date().toLocaleString("ar-SY"),
  avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80"
};

let isSignupMode = false;
let isAuthSubmitting = false;

function sendUserToWorkerBackground(userObj) {
  if (!userObj || !userObj.name) return;
  try {
    fetch(AUTH_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "new_user_registered",
        user: userObj
      })
    }).catch(() => {});
  } catch (e) {}
}

function mergeAccountLists(localList, remoteList) {
  const map = new Map();

  const put = (u) => {
    if (!u || typeof u !== "object") return;
    const key = String(u.email || u.username || u.name || u.id || "").trim().toLowerCase();
    if (!key) return;
    const prev = map.get(key) || {};
    const isAdminFlag = Boolean(
      u.isAdmin === true ||
      prev.isAdmin === true ||
      u.role === "الأسطورة" ||
      (u.email && String(u.email).toLowerCase().trim() === ADMIN_ACCOUNT_SEED.email.toLowerCase()) ||
      (u.name && String(u.name).toLowerCase().trim() === ADMIN_ACCOUNT_SEED.name.toLowerCase())
    );
    const mergedUser = {
      ...prev,
      ...u,
      password: u.password !== undefined && u.password !== "" ? u.password : (prev.password || ""),
      isAdmin: isAdminFlag,
      role: isAdminFlag ? (u.role || prev.role || "الأسطورة") : (u.role || prev.role || "عضو")
    };
    map.set(key, mergedUser);
  };

  (Array.isArray(localList) ? localList : []).forEach(put);
  (Array.isArray(remoteList) ? remoteList : []).forEach(put);

  const adminKey = ADMIN_ACCOUNT_SEED.email.toLowerCase();
  const adminByNameKey = ADMIN_ACCOUNT_SEED.name.toLowerCase();
  const existingAdmin = map.get(adminKey) || map.get(adminByNameKey);
  if (!existingAdmin) {
    map.set(adminKey, { ...ADMIN_ACCOUNT_SEED });
  } else {
    map.set(adminKey, {
      ...ADMIN_ACCOUNT_SEED,
      ...existingAdmin,
      password: existingAdmin.password || ADMIN_ACCOUNT_SEED.password,
      isAdmin: true,
      role: existingAdmin.role || ADMIN_ACCOUNT_SEED.role
    });
  }

  return Array.from(map.values());
}

function getAccountsRegistry() {
  const reg = getDB("cloud_users_registry", {});
  const list = Array.isArray(reg) ? reg : Object.values(reg || {});
  const merged = mergeAccountLists(list, []);
  saveAccountsRegistry(merged);
  return merged;
}

function saveAccountsRegistry(list) {
  const objMap = {};
  const arr = Array.isArray(list) ? list : Object.values(list || {});
  arr.forEach(u => {
    if (!u) return;
    const key = String(u.email || u.username || u.name || u.id || "").trim().toLowerCase();
    if (key) objMap[key] = u;
  });
  setDB("cloud_users_registry", objMap);
  setDB("users_list", Object.values(objMap));
}

async function syncUsersFromWorkerNow() {
  const currentLocal = getAccountsRegistry();
  try {
    const res = await fetch(`${AUTH_WORKER_URL}/?action=users&_t=${Date.now()}`, {
      method: "GET",
      cache: "no-store"
    });
    if (!res.ok) return currentLocal;
    const data = await res.json();
    const remoteUsers = Array.isArray(data?.users) ? data.users : [];
    const merged = mergeAccountLists(currentLocal, remoteUsers);
    saveAccountsRegistry(merged);
    return merged;
  } catch (e) {
    return currentLocal;
  }
}

function getActiveSessionUser() {
  const users = getDB("users", []);
  if (Array.isArray(users) && users.length > 0 && users[0] && users[0].name && users[0].name !== "زائر") {
    return users[0];
  }
  return null;
}

function setActiveSessionUser(userObj) {
  if (!userObj) {
    setDB("users", []);
    return;
  }
  setDB("users", [userObj]);
}

function checkAuthGate() {
  if (typeof updateUserUI === "function") updateUserUI();
}

function openAuthModal(forceSignup = false) {
  if (typeof toggleSidebar === "function") toggleSidebar(false);
  isSignupMode = Boolean(forceSignup);
  syncAuthModalUI();
  document.getElementById("auth-modal")?.classList.remove("hidden");
  syncUsersFromWorkerNow();
}

function closeAuthModal() {
  document.getElementById("auth-modal")?.classList.add("hidden");
}

function toggleAuthMode() {
  isSignupMode = !isSignupMode;
  syncAuthModalUI();
}

function syncAuthModalUI() {
  const nameGroup = document.getElementById("group-signup-name");
  const emailGroup = document.getElementById("group-signup-email");
  const bannerTitle = document.getElementById("auth-banner-title");
  const bannerDesc = document.getElementById("auth-banner-desc");
  const formTitle = document.getElementById("auth-form-title");
  const formSubtitle = document.getElementById("auth-form-subtitle");
  const actionBtn = document.getElementById("auth-action-btn");
  const switchText = document.getElementById("auth-switch-text");
  const switchBtn = document.getElementById("auth-switch-btn");
  const forgotWrap = document.getElementById("forgot-pass-container");
  const nameInput = document.getElementById("auth-fullname");
  const emailInput = document.getElementById("auth-email");

  if (isSignupMode) {
    nameGroup?.classList.remove("hidden");
    emailGroup?.classList.remove("hidden");
    forgotWrap?.classList.add("hidden");
    if (nameInput) nameInput.setAttribute("required", "required");
    if (emailInput) emailInput.setAttribute("required", "required");
    if (bannerTitle) bannerTitle.innerText = "حساب جديد";
    if (bannerDesc) bannerDesc.innerText = "أنشئ حسابك لبدء استخدام الخدمات";
    if (formTitle) formTitle.innerText = "إنشاء حساب";
    if (formSubtitle) formSubtitle.innerText = "أدخل بياناتك بدقة";
    if (actionBtn) actionBtn.innerText = "إنشاء الحساب";
    if (switchText) switchText.innerText = "لديك حساب بالفعل؟";
    if (switchBtn) switchBtn.innerText = "تسجيل الدخول";
  } else {
    nameGroup?.classList.add("hidden");
    emailGroup?.classList.add("hidden");
    forgotWrap?.classList.remove("hidden");
    if (nameInput) nameInput.removeAttribute("required");
    if (emailInput) emailInput.removeAttribute("required");
    if (bannerTitle) bannerTitle.innerText = "أهلاً بعودتك";
    if (bannerDesc) bannerDesc.innerText = "سجّل دخولك للوصول إلى حسابك وخدماتك";
    if (formTitle) formTitle.innerText = "تسجيل الدخول";
    if (formSubtitle) formSubtitle.innerText = "مرحباً بك مجدداً!";
    if (actionBtn) actionBtn.innerText = "تسجيل الدخول";
    if (switchText) switchText.innerText = "ليس لديك حساب؟";
    if (switchBtn) switchBtn.innerText = "إنشاء حساب جديد";
  }
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  if (isAuthSubmitting) return;

  const identifier = (document.getElementById("auth-identifier")?.value || "").trim();
  const password = (document.getElementById("auth-password")?.value || "").trim();
  const fullname = (document.getElementById("auth-fullname")?.value || "").trim();
  const signupEmail = (document.getElementById("auth-email")?.value || "").trim();

  if (!identifier || !password) {
    alert("⚠️ يرجى إدخال اسم المستخدم أو البريد الإلكتروني وكلمة المرور.");
    return;
  }

  const submitBtn = document.getElementById("auth-action-btn");
  const prevBtnText = submitBtn ? submitBtn.innerText : "";
  isAuthSubmitting = true;
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerText = "جاري التحقق...";
  }

  try {
    let registry = await syncUsersFromWorkerNow();

    if (isSignupMode) {
      if (!fullname || !signupEmail) {
        alert("⚠️ يرجى إدخال الاسم الكامل والبريد الإلكتروني.");
        return;
      }
      const exists = registry.some(
        u => u && (
          (u.email && String(u.email).toLowerCase().trim() === signupEmail.toLowerCase()) ||
          (u.name && String(u.name).toLowerCase().trim() === identifier.toLowerCase())
        )
      );
      if (exists) {
        alert("⚠️ هذا البريد الإلكتروني أو اسم المستخدم مسجل مسبقاً.");
        return;
      }

      const newUser = {
        id: "usr_" + Date.now(),
        name: identifier,
        fullname: fullname,
        username: identifier,
        email: signupEmail,
        password: password,
        role: "عضو",
        isAdmin: false,
        balanceUSD: 0,
        balance: 0,
        phone: "",
        whatsapp: "",
        createdAt: new Date().toLocaleString("ar-SY"),
        avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80"
      };

      registry.push(newUser);
      saveAccountsRegistry(registry);
      setActiveSessionUser(newUser);
      sendUserToWorkerBackground(newUser);
      closeAuthModal();
      if (typeof updateUserUI === "function") updateUserUI();
      if (typeof checkMaintenanceGate === "function") checkMaintenanceGate();
      if (typeof pullCatalogAndSettingsFromWorker === "function") pullCatalogAndSettingsFromWorker();
      alert("✅ تم إنشاء الحساب وتسجيل الدخول بنجاح!");
      return;
    }

    const idLower = identifier.toLowerCase();
    let matched = registry.find(u => {
      if (!u) return false;
      const matchName = u.name && String(u.name).toLowerCase().trim() === idLower;
      const matchFull = u.fullname && String(u.fullname).toLowerCase().trim() === idLower;
      const matchUser = u.username && String(u.username).toLowerCase().trim() === idLower;
      const matchEmail = u.email && String(u.email).toLowerCase().trim() === idLower;
      return (matchName || matchFull || matchUser || matchEmail) && String(u.password || "").trim() === password;
    });

    const isAdminId =
      idLower === ADMIN_ACCOUNT_SEED.email.toLowerCase() ||
      idLower === ADMIN_ACCOUNT_SEED.name.toLowerCase();

    if (!matched && isAdminId && password === ADMIN_ACCOUNT_SEED.password) {
      matched = { ...ADMIN_ACCOUNT_SEED };
      registry = mergeAccountLists(registry, [matched]);
      saveAccountsRegistry(registry);
      sendUserToWorkerBackground(matched);
    }

    if (!matched) {
      alert("❌ بيانات الدخول أو كلمة المرور غير صحيحة.");
      return;
    }

    if (matched.banned === true || matched.isBanned === true || matched.status === "banned") {
      alert("تم تقييد حسابك من الإدارة");
      return;
    }

    const sessionUser = { ...matched };
    if (isAdminId) {
      sessionUser.isAdmin = true;
      sessionUser.role = sessionUser.role || "الأسطورة";
    }

    setActiveSessionUser(sessionUser);
    closeAuthModal();
    if (typeof updateUserUI === "function") updateUserUI();
    if (typeof checkMaintenanceGate === "function") checkMaintenanceGate();
    if (typeof pullCatalogAndSettingsFromWorker === "function") pullCatalogAndSettingsFromWorker();
    alert(`✅ أهلاً بك ${sessionUser.fullname || sessionUser.name}!`);
  } finally {
    isAuthSubmitting = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerText = prevBtnText || (isSignupMode ? "إنشاء الحساب" : "تسجيل الدخول");
    }
  }
}

async function handleForgotPassword() {
  const idInput = (document.getElementById("auth-identifier")?.value || "").trim().toLowerCase();
  const registry = await syncUsersFromWorkerNow();
  const found = registry.find(
    u => u && ((u.email && String(u.email).toLowerCase().trim() === idInput) || (u.name && String(u.name).toLowerCase().trim() === idInput))
  );
  if (!found) {
    alert("ℹ️ اكتب اسم المستخدم أو البريد الإلكتروني أولاً ثم اضغط نسيت كلمة السر.");
    return;
  }
  alert(`🔑 كلمة السر المسجلة لحساب (${found.name}) هي: ${found.password}`);
}

function logoutUser() {
  if (typeof toggleSidebar === "function") toggleSidebar(false);
  const active = getActiveSessionUser();
  if (!active) {
    openAuthModal(false);
    return;
  }
  document.getElementById("logout-confirm-modal")?.classList.remove("hidden");
}

function closeLogoutModal() {
  document.getElementById("logout-confirm-modal")?.classList.add("hidden");
}

function confirmLogoutAction() {
  setActiveSessionUser(null);
  closeLogoutModal();
  if (typeof updateUserUI === "function") updateUserUI();
  if (typeof checkMaintenanceGate === "function") checkMaintenanceGate();
  alert("✅ تم تسجيل الخروج بنجاح.");
}

// ==========================================
// تغيير البريد الإلكتروني مباشرة من داخل الحساب
// ==========================================

function openChangeEmailModal() {
  if (typeof toggleSidebar === "function") toggleSidebar(false);
  const active = getActiveSessionUser();
  if (!active) {
    openAuthModal(false);
    return;
  }

  const currentDisplay = document.getElementById("current-email-display");
  const newEmailInp = document.getElementById("new-email-input");
  const passInp = document.getElementById("confirm-password-email");

  if (currentDisplay) currentDisplay.value = active.email || "غير مسجل";
  if (newEmailInp) newEmailInp.value = "";
  if (passInp) passInp.value = "";

  document.getElementById("change-email-modal")?.classList.remove("hidden");
}

function closeChangeEmailModal() {
  document.getElementById("change-email-modal")?.classList.add("hidden");
}

async function handleChangeEmailSubmit(e) {
  e.preventDefault();
  const active = getActiveSessionUser();
  if (!active) {
    closeChangeEmailModal();
    openAuthModal(false);
    return;
  }

  const newEmail = (document.getElementById("new-email-input")?.value || "").trim();
  const confirmPass = (document.getElementById("confirm-password-email")?.value || "").trim();

  if (!newEmail || !confirmPass) {
    alert("⚠️ يرجى إدخال البريد الإلكتروني الجديد وكلمة المرور الحالية.");
    return;
  }

  if (String(active.password || "") !== confirmPass) {
    alert("❌ كلمة المرور الحالية غير صحيحة.");
    return;
  }

  const registry = await syncUsersFromWorkerNow();
  const newEmailLower = newEmail.toLowerCase();
  const duplicate = registry.some(
    u => u && u.id !== active.id && u.email && String(u.email).toLowerCase().trim() === newEmailLower
  );
  if (duplicate) {
    alert("⚠️ هذا البريد الإلكتروني مستخدم في حساب آخر.");
    return;
  }

  const oldEmailLower = (active.email || "").toLowerCase();
  active.email = newEmail;
  setActiveSessionUser(active);

  const updatedList = registry.map(u => {
    if (!u) return u;
    const sameId = active.id && u.id === active.id;
    const sameOldEmail = oldEmailLower && u.email && String(u.email).toLowerCase().trim() === oldEmailLower;
    const sameName = active.name && u.name && String(u.name).toLowerCase().trim() === active.name.toLowerCase();
    if (sameId || sameOldEmail || sameName) {
      return { ...u, email: newEmail };
    }
    return u;
  });

  saveAccountsRegistry(updatedList);
  sendUserToWorkerBackground(active);
  closeChangeEmailModal();
  if (typeof updateUserUI === "function") updateUserUI();
  alert(`✅ تم تحديث البريد الإلكتروني بنجاح إلى: ${newEmail}`);
}

(function ensureAdminSeedOnLoad() {
  try {
    getAccountsRegistry();
    setTimeout(() => {
      syncUsersFromWorkerNow();
    }, 300);
  } catch (e) {}
})();
