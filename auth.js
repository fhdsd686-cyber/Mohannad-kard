// --- auth.js (إدارة الحسابات + حساب الأدمن + تغيير البريد الإلكتروني + تسجيل تاريخ الإنشاء + إرسال للـ Worker) ---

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

function getAccountsRegistry() {
  const reg = getDB("cloud_users_registry", {});
  const list = Array.isArray(reg) ? reg : Object.values(reg || {});
  const adminKey = ADMIN_ACCOUNT_SEED.email.toLowerCase();
  const hasAdmin = list.some(
    u => u && ((u.email && u.email.toLowerCase() === adminKey) || (u.name && u.name.toLowerCase() === ADMIN_ACCOUNT_SEED.name.toLowerCase()))
  );
  if (!hasAdmin) {
    list.unshift({ ...ADMIN_ACCOUNT_SEED });
    saveAccountsRegistry(list);
  }
  return list;
}

function saveAccountsRegistry(list) {
  const objMap = {};
  (Array.isArray(list) ? list : []).forEach(u => {
    if (!u) return;
    const key = (u.email || u.username || u.name || u.id || "").toString().trim().toLowerCase();
    if (key) objMap[key] = u;
  });
  setDB("cloud_users_registry", objMap);
  setDB("users_list", Array.isArray(list) ? list : Object.values(objMap));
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
  const active = getActiveSessionUser();
  if (!active) {
    if (typeof updateUserUI === "function") updateUserUI();
  } else {
    if (typeof updateUserUI === "function") updateUserUI();
  }
}

function openAuthModal(forceSignup = false) {
  if (typeof toggleSidebar === "function") toggleSidebar(false);
  isSignupMode = Boolean(forceSignup);
  syncAuthModalUI();
  document.getElementById("auth-modal")?.classList.remove("hidden");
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

function handleAuthSubmit(e) {
  e.preventDefault();
  const identifier = (document.getElementById("auth-identifier")?.value || "").trim();
  const password = (document.getElementById("auth-password")?.value || "").trim();
  const fullname = (document.getElementById("auth-fullname")?.value || "").trim();
  const signupEmail = (document.getElementById("auth-email")?.value || "").trim();

  if (!identifier || !password) {
    alert("⚠️ يرجى إدخال اسم المستخدم أو البريد الإلكتروني وكلمة المرور.");
    return;
  }

  let registry = getAccountsRegistry();

  if (isSignupMode) {
    if (!fullname || !signupEmail) {
      alert("⚠️ يرجى إدخال الاسم الكامل والبريد الإلكتروني.");
      return;
    }
    const exists = registry.some(
      u => u && ((u.email && u.email.toLowerCase() === signupEmail.toLowerCase()) || (u.name && u.name.toLowerCase() === identifier.toLowerCase()))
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
    alert("✅ تم إنشاء الحساب وتسجيل الدخول بنجاح!");
    return;
  }

  const idLower = identifier.toLowerCase();
  const matched = registry.find(u => {
    if (!u) return false;
    const matchName = u.name && u.name.toLowerCase() === idLower;
    const matchFull = u.fullname && u.fullname.toLowerCase() === idLower;
    const matchUser = u.username && u.username.toLowerCase() === idLower;
    const matchEmail = u.email && u.email.toLowerCase() === idLower;
    return (matchName || matchFull || matchUser || matchEmail) && String(u.password) === password;
  });

  if (!matched) {
    alert("❌ بيانات الدخول أو كلمة المرور غير صحيحة.");
    return;
  }

  if (matched.banned || matched.isBanned || matched.status === "banned") {
    alert("🚫 هذا الحساب محظور حالياً.");
    return;
  }

  setActiveSessionUser({ ...matched });
  closeAuthModal();
  if (typeof updateUserUI === "function") updateUserUI();
  if (typeof checkMaintenanceGate === "function") checkMaintenanceGate();
  alert(`✅ أهلاً بك ${matched.fullname || matched.name}!`);
}

function handleForgotPassword() {
  const idInput = (document.getElementById("auth-identifier")?.value || "").trim().toLowerCase();
  const registry = getAccountsRegistry();
  const found = registry.find(
    u => u && ((u.email && u.email.toLowerCase() === idInput) || (u.name && u.name.toLowerCase() === idInput))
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

function handleChangeEmailSubmit(e) {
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

  const registry = getAccountsRegistry();
  const newEmailLower = newEmail.toLowerCase();
  const duplicate = registry.some(
    u => u && u.id !== active.id && u.email && u.email.toLowerCase() === newEmailLower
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
    const sameOldEmail = oldEmailLower && u.email && u.email.toLowerCase() === oldEmailLower;
    const sameName = active.name && u.name && u.name.toLowerCase() === active.name.toLowerCase();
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
  } catch (e) {}
})();
