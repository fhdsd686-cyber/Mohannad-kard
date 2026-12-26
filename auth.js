// --- auth.js (الجزء 1/2: إعداد الأدمن، المزامنة مع Worker، إجبار الدخول في جلسة جديدة، وواجهة المصادقة) ---

const AUTH_WORKER_URL = "https://rapid-dew-4b71.fhdsd686.workers.dev";
const ADMIN_AUTH_EMAIL = "fhdsd686@gmail.com";
const ADMIN_AUTH_PASSWORD = "f123456f";
const ADMIN_AUTH_NAME = "Mohannad kard";

const ADMIN_ACCOUNT_SEED = {
  id: "admin_mohannad_kard",
  name: ADMIN_AUTH_NAME,
  fullname: ADMIN_AUTH_NAME,
  username: ADMIN_AUTH_NAME,
  email: ADMIN_AUTH_EMAIL,
  password: ADMIN_AUTH_PASSWORD,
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

function isStrictlyAdminEmail(emailVal) {
  return String(emailVal || "").toLowerCase().trim() === ADMIN_AUTH_EMAIL.toLowerCase();
}

function sendUserToWorkerBackground(userObj) {
  if (!userObj || (!userObj.name && !userObj.email)) return;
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

async function fetchRemoteUsersList() {
  try {
    const res = await fetch(`${AUTH_WORKER_URL}/?action=users&_t=${Date.now()}`, {
      method: "GET",
      cache: "no-store"
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.users) ? data.users : [];
  } catch (e) {
    return [];
  }
}

function mergeAccountsWithRemote(localList, remoteList) {
  const map = new Map();

  const put = (u) => {
    if (!u || typeof u !== "object") return;
    const key = String(u.email || u.username || u.name || u.id || "").trim().toLowerCase();
    if (!key) return;
    const prev = map.get(key) || {};
    const adminFlag = isStrictlyAdminEmail(u.email) || isStrictlyAdminEmail(prev.email);
    const bal = Number(
      u.balanceUSD !== undefined && u.balanceUSD !== null
        ? u.balanceUSD
        : (u.balance !== undefined && u.balance !== null
            ? u.balance
            : (prev.balanceUSD !== undefined ? prev.balanceUSD : (prev.balance ?? 0)))
    ) || 0;

    map.set(key, {
      ...prev,
      ...u,
      email: adminFlag ? ADMIN_AUTH_EMAIL : (u.email || prev.email || ""),
      password: adminFlag ? ADMIN_AUTH_PASSWORD : (u.password || prev.password || ""),
      isAdmin: adminFlag ? true : Boolean(u.isAdmin === true),
      role: adminFlag ? (u.role || prev.role || "الأسطورة") : (u.role || prev.role || "عضو"),
      balanceUSD: bal,
      balance: bal,
      banned: Boolean(u.banned === true || u.isBanned === true),
      isBanned: Boolean(u.banned === true || u.isBanned === true)
    });
  };

  (Array.isArray(localList) ? localList : []).forEach(put);
  (Array.isArray(remoteList) ? remoteList : []).forEach(put);

  const adminKey = ADMIN_AUTH_EMAIL.toLowerCase();
  if (!map.has(adminKey)) {
    map.set(adminKey, { ...ADMIN_ACCOUNT_SEED });
  }

  return Array.from(map.values());
}

function getAccountsRegistry() {
  const reg = getDB("cloud_users_registry", {});
  const list = Array.isArray(reg) ? reg : Object.values(reg || {});
  const merged = mergeAccountsWithRemote(list, []);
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

function syncAuthCloseButtonState() {
  const active = getActiveSessionUser();
  const closeBtn = document.querySelector("#auth-modal .auth-top-close");
  if (closeBtn) {
    closeBtn.style.display = active ? "" : "none";
  }
}

function checkAuthGate() {
  const active = getActiveSessionUser();
  if (!active) {
    openAuthModal(false);
  }
  syncAuthCloseButtonState();
  if (typeof updateUserUI === "function") updateUserUI();
}

function openAuthModal(forceSignup = false) {
  if (typeof toggleSidebar === "function") toggleSidebar(false);
  isSignupMode = Boolean(forceSignup);
  syncAuthModalUI();
  syncAuthCloseButtonState();
  document.getElementById("auth-modal")?.classList.remove("hidden");
}

function closeAuthModal() {
  const active = getActiveSessionUser();
  if (!active) {
    openAuthModal(false);
    return;
  }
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
// --- auth.js (الجزء 2/2: معالجة الدخول/التسجيل، استرجاع رصيد الأدمن من KV، وتغيير البريد الإلكتروني) ---

async function handleAuthSubmit(e) {
  e.preventDefault();
  if (isAuthSubmitting) return;

  const identifier = (document.getElementById("auth-identifier")?.value || "").trim();
  const password = (document.getElementById("auth-password")?.value || "").trim();
  const fullname = (document.getElementById("auth-fullname")?.value || "").trim();
  const signupEmail = (document.getElementById("auth-email")?.value || "").trim();

  if (!identifier || !password) {
    alert("⚠️ يرجى إدخال البريد الإلكتروني أو اسم المستخدم وكلمة المرور.");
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
    const remoteUsers = await fetchRemoteUsersList();
    let registry = mergeAccountsWithRemote(getAccountsRegistry(), remoteUsers);
    saveAccountsRegistry(registry);

    if (isSignupMode) {
      if (!fullname || !signupEmail) {
        alert("⚠️ يرجى إدخال الاسم الكامل والبريد الإلكتروني.");
        return;
      }
      if (isStrictlyAdminEmail(signupEmail)) {
        alert("❌ هذا البريد الإلكتروني مخصص لحساب الإدارة فقط.");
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
        fullname,
        username: identifier,
        email: signupEmail,
        password,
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
      syncAuthCloseButtonState();
      document.getElementById("auth-modal")?.classList.add("hidden");
      if (typeof updateUserUI === "function") updateUserUI();
      if (typeof checkMaintenanceGate === "function") checkMaintenanceGate();
      if (typeof pullCatalogAndSettingsFromWorker === "function") pullCatalogAndSettingsFromWorker();
      alert("✅ تم إنشاء الحساب وتسجيل الدخول بنجاح!");
      return;
    }

    const idLower = identifier.toLowerCase();

    // دخول الأدمن مسموح فقط بالإيميل fhdsd686@gmail.com وكلمة السر f123456f
    if (idLower === ADMIN_AUTH_EMAIL.toLowerCase() || idLower === ADMIN_AUTH_NAME.toLowerCase()) {
      if (idLower !== ADMIN_AUTH_EMAIL.toLowerCase() || password !== ADMIN_AUTH_PASSWORD) {
        alert("❌ بيانات الدخول أو كلمة المرور غير صحيحة.");
        return;
      }

      const remoteAdmin = remoteUsers.find(
        u => u && u.email && String(u.email).toLowerCase().trim() === ADMIN_AUTH_EMAIL.toLowerCase()
      );
      const localAdmin = registry.find(
        u => u && u.email && String(u.email).toLowerCase().trim() === ADMIN_AUTH_EMAIL.toLowerCase()
      );
      const savedBal = Number(
        remoteAdmin?.balanceUSD ?? remoteAdmin?.balance ?? localAdmin?.balanceUSD ?? localAdmin?.balance ?? 0
      ) || 0;

      const adminUser = {
        ...ADMIN_ACCOUNT_SEED,
        ...(localAdmin || {}),
        ...(remoteAdmin || {}),
        email: ADMIN_AUTH_EMAIL,
        password: ADMIN_AUTH_PASSWORD,
        isAdmin: true,
        role: "الأسطورة",
        balanceUSD: savedBal,
        balance: savedBal,
        banned: false,
        isBanned: false
      };

      registry = mergeAccountsWithRemote(registry, [adminUser]);
      saveAccountsRegistry(registry);
      setActiveSessionUser(adminUser);
      sendUserToWorkerBackground(adminUser);
      syncAuthCloseButtonState();
      document.getElementById("auth-modal")?.classList.add("hidden");
      if (typeof updateUserUI === "function") updateUserUI();
      if (typeof pullCatalogAndSettingsFromWorker === "function") pullCatalogAndSettingsFromWorker();
      if (typeof checkMaintenanceGate === "function") checkMaintenanceGate();
      alert(`✅ أهلاً بك ${adminUser.fullname || adminUser.name}!`);
      return;
    }

    const matched = registry.find(u => {
      if (!u || isStrictlyAdminEmail(u.email)) return false;
      const matchName = u.name && String(u.name).toLowerCase().trim() === idLower;
      const matchFull = u.fullname && String(u.fullname).toLowerCase().trim() === idLower;
      const matchUser = u.username && String(u.username).toLowerCase().trim() === idLower;
      const matchEmail = u.email && String(u.email).toLowerCase().trim() === idLower;
      return (matchName || matchFull || matchUser || matchEmail) && String(u.password || "").trim() === password;
    });

    if (!matched) {
      alert("❌ بيانات الدخول أو كلمة المرور غير صحيحة.");
      return;
    }

    if (matched.banned === true || matched.isBanned === true || matched.status === "banned") {
      alert("تم تقييد حسابك من الإدارة");
      return;
    }

    const sessionUser = { ...matched, isAdmin: false };
    setActiveSessionUser(sessionUser);
    syncAuthCloseButtonState();
    document.getElementById("auth-modal")?.classList.add("hidden");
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
  if (idInput === ADMIN_AUTH_EMAIL.toLowerCase() || idInput === ADMIN_AUTH_NAME.toLowerCase()) {
    alert("ℹ️ استعادة كلمة مرور حساب الإدارة غير متاحة من هذه النافذة.");
    return;
  }
  const remoteUsers = await fetchRemoteUsersList();
  const registry = mergeAccountsWithRemote(getAccountsRegistry(), remoteUsers);
  const found = registry.find(
    u => u && !isStrictlyAdminEmail(u.email) &&
      ((u.email && String(u.email).toLowerCase().trim() === idInput) ||
       (u.name && String(u.name).toLowerCase().trim() === idInput))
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
  openAuthModal(false);
  alert("✅ تم تسجيل الخروج بنجاح.");
}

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

  const remoteUsers = await fetchRemoteUsersList();
  const registry = mergeAccountsWithRemote(getAccountsRegistry(), remoteUsers);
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

(function initAuthAndSessionSync() {
  try {
    getAccountsRegistry();
    setTimeout(() => {
      checkAuthGate();
      fetchRemoteUsersList().then(remoteUsers => {
        if (!Array.isArray(remoteUsers) || !remoteUsers.length) return;
        const merged = mergeAccountsWithRemote(getAccountsRegistry(), remoteUsers);
        saveAccountsRegistry(merged);
        const active = getActiveSessionUser();
        if (active) {
          const match = merged.find(
            u => u && (
              (active.email && u.email && String(u.email).toLowerCase().trim() === String(active.email).toLowerCase().trim()) ||
              (active.name && u.name && String(u.name).toLowerCase().trim() === String(active.name).toLowerCase().trim())
            )
          );
          if (match) {
            const bal = Number(match.balanceUSD ?? match.balance ?? active.balanceUSD ?? 0) || 0;
            setActiveSessionUser({ ...active, ...match, balanceUSD: bal, balance: bal });
            if (typeof updateUserUI === "function") updateUserUI();
          }
        }
      });
    }, 200);
  } catch (e) {}
})();
