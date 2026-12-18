<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Mohannad kard</title>

  <meta property="og:title" id="og-title-tag" content="Mohannad kard - متجر الخدمات الرقمية" />
  <meta property="og:description" id="og-desc-tag" content="متجر Mohannad kard لشحن الخدمات الرقمية وإدارة الحسابات." />
  <meta property="og:image" id="og-image-tag" content="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80" />
  <meta property="og:url" content="https://fhdsd686-cyber.github.io/Mohannad-kard/" />
  <meta property="og:type" content="website" />

  <script>
    (function() {
      const savedImg = localStorage.getItem("og_image_setting");
      const savedDesc = localStorage.getItem("og_desc_setting");
      if (savedImg) {
        const metaImg = document.getElementById("og-image-tag");
        if (metaImg) metaImg.content = savedImg;
      }
      if (savedDesc) {
        const metaDesc = document.getElementById("og-desc-tag");
        if (metaDesc) metaDesc.content = savedDesc;
      }
    })();
  </script>

  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
  <link rel="stylesheet" href="style.css?v=2026">
</head>
<body class="dark-drawer">
  <!-- الهيدر العلوي -->
  <header class="main-header">
    <div class="header-right">
      <img src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=100&q=80" id="site-logo" class="site-logo-img" alt="Logo">
      <span class="site-title-text" id="site-title">Mohannad kard</span>
    </div>

    <div class="header-left">
      <span class="vip-badge-tag" id="header-user-rank">عضو</span>
      <div class="balance-pill" onclick="openDepositModal()">
        <i class="fa-solid fa-circle-plus"></i>
        <span id="header-balance-usd">0.000 $</span>
      </div>
      <button class="header-menu-btn" onclick="toggleSidebar()">
        <i class="fa-solid fa-bars"></i>
      </button>
    </div>
  </header>

  <!-- الحاوية الرئيسية للمتجر -->
  <main class="store-container">
    <!-- البانر الترويجي المتحرك -->
    <div class="banner-card" id="dynamic-banner-slider" onclick="handleBannerClick()" style="cursor: pointer; position: relative; overflow: hidden;">
      <img src="https://images.unsplash.com/photo-1614680376593-902f749f7ffc?auto=format&fit=crop&w=600&q=80" id="main-banner-img" alt="Banner" style="transition: opacity 0.4s ease-in-out;">
      <div class="banner-dots" id="main-banner-dots">
        <span class="b-dot active"></span>
      </div>
    </div>

    <!-- شريط البحث البيضاوي -->
    <div class="search-pill-box">
      <i class="fa-solid fa-magnifying-glass"></i>
      <input type="text" id="category-search" placeholder="ابحث عن قسم..." oninput="filterCategories()">
    </div>

    <!-- شبكة الأقسام (تبدأ فارغة وتُدار من لوحة التحكم) -->
    <div class="categories-app-grid" id="categories-container"></div>

    <!-- عرض المنتجات عند اختيار قسم -->
    <div id="products-view" class="hidden">
      <div class="section-top">
        <button class="btn-back-pill" onclick="backToCategories()">
          <i class="fa-solid fa-arrow-right"></i> رجوع للأقسام
        </button>
        <h3 id="current-category-title" style="font-size: 1rem;">المنتجات</h3>
      </div>
      <div class="products-compact-grid" id="products-container"></div>
    </div>
  </main>

  <!-- خلفية القائمة الجانبية -->
  <div id="drawer-backdrop" class="drawer-backdrop hidden" onclick="toggleSidebar()"></div>

  <!-- القائمة الجانبية المنبثقة -->
  <aside class="shawy-side-drawer" id="sidebar-drawer">
    <button class="drawer-close-btn" onclick="toggleSidebar()">
      <i class="fa-solid fa-xmark"></i>
    </button>

    <div class="drawer-user-header">
      <div class="drawer-avatar-wrap" onclick="promptChangeUserAvatar()" style="cursor: pointer; position: relative;" title="اضغط لتغيير الصورة الشخصية">
        <img src="https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80" id="drawer-avatar" alt="User Avatar">
        <div style="position: absolute; bottom: 0; right: 0; background: #0284c7; color: #fff; border-radius: 50%; width: 22px; height: 22px; display: flex; align-items: center; justify-content: center; font-size: 10px; border: 1.5px solid #fff;">
          <i class="fa-solid fa-camera"></i>
        </div>
        <span class="drawer-rank-tag" id="side-user-rank">عضو</span>
      </div>
      <div class="drawer-name-title">
        <span id="side-user-name">زائر</span> 🇸🇾
      </div>
      <div class="drawer-email-sub" id="side-user-email" style="font-size:0.75rem;color:#94a3b8;margin-top:2px;"></div>
      <div class="drawer-balance-val" id="drawer-balance-text">0.000 $</div>

      <div class="drawer-action-icons">
        <button class="drawer-icon-btn" onclick="openDepositModal()" title="شحن الرصيد"><i class="fa-solid fa-dollar-sign"></i></button>
        <button class="drawer-icon-btn" onclick="openAuthModal()" title="الحساب"><i class="fa-regular fa-user"></i></button>
        <button class="drawer-icon-btn" onclick="logoutUser()" title="تسجيل الخروج"><i class="fa-solid fa-arrow-right-from-bracket"></i></button>
      </div>
    </div>

    <div class="drawer-links-menu">
      <div class="drawer-nav-row" onclick="showStore()" style="cursor:pointer;">
        <div class="drawer-nav-left"><i class="fa-solid fa-house c-green"></i> <span>الرئيسية</span></div>
      </div>
      <div class="drawer-nav-row" id="admin-panel-link" onclick="openAdminPanel()" style="cursor:pointer;">
        <div class="drawer-nav-left"><i class="fa-solid fa-gear c-orange"></i> <span>لوحة التحكم</span></div>
      </div>
      <div class="drawer-nav-row" onclick="openChangeEmailModal()" style="cursor:pointer;">
        <div class="drawer-nav-left"><i class="fa-regular fa-envelope c-blue"></i> <span>تغيير البريد الإلكتروني</span></div>
      </div>
      <div class="drawer-nav-row" onclick="promptChangeUserWhatsApp()" style="cursor:pointer;">
        <div class="drawer-nav-left"><i class="fa-brands fa-whatsapp c-green"></i> <span id="user-whatsapp-label">إضافة / تغيير رقم واتساب</span></div>
      </div>
      <div class="drawer-nav-row" onclick="openFeatureModal('levels')" style="cursor:pointer;">
        <div class="drawer-nav-left"><i class="fa-solid fa-crown c-gold"></i> <span>المستويات</span></div>
      </div>
      <div class="drawer-nav-row" onclick="openFeatureModal('security')" style="cursor:pointer;">
        <div class="drawer-nav-left"><i class="fa-solid fa-shield-halved c-gold"></i> <span>الحماية</span></div>
      </div>
      <div class="drawer-nav-row" onclick="openFeatureModal('sessions')" style="cursor:pointer;">
        <div class="drawer-nav-left"><i class="fa-solid fa-mobile-screen c-blue"></i> <span>الجلسات</span></div>
      </div>
      <div class="drawer-nav-row" onclick="openFeatureModal('favorites')" style="cursor:pointer;">
        <div class="drawer-nav-left"><i class="fa-regular fa-heart c-red"></i> <span>مفضلتي</span></div>
      </div>
      <div class="drawer-nav-row" onclick="openFeatureModal('notifications')" style="cursor:pointer;">
        <div class="drawer-nav-left"><i class="fa-regular fa-bell c-gold"></i> <span>الإشعارات</span></div>
      </div>
      <div class="drawer-nav-row" onclick="openDepositModal()" style="cursor:pointer;">
        <div class="drawer-nav-left"><i class="fa-solid fa-circle-plus c-green"></i> <span>إضافة رصيد</span></div>
      </div>

      <div class="drawer-theme-toggle" onclick="toggleTheme()" style="cursor:pointer;">
        <span id="theme-status-label" style="font-size: 0.85rem; font-weight: bold;">الوضع المظلم: مفعل</span>
        <i class="fa-solid fa-moon" id="theme-icon" style="font-size: 1.2rem; color: #38bdf8;"></i>
      </div>

      <div class="drawer-socials">
        <a href="#" class="social-circle-btn btn-facebook"><i class="fa-brands fa-facebook-f"></i></a>
        <a href="#" class="social-circle-btn btn-telegram"><i class="fa-brands fa-telegram"></i></a>
        <a href="https://wa.me/963957455972" id="drawer-whatsapp-link" target="_blank" class="social-circle-btn btn-whatsapp"><i class="fa-brands fa-whatsapp"></i></a>
      </div>
    </div>
  </aside>

  <!-- شريط التنقل السفلي -->
  <nav class="bottom-floating-bar">
    <button class="bottom-tab-btn" onclick="openDepositModal()">
      <i class="fa-solid fa-circle-arrow-up"></i>
      <span>إيداع</span>
    </button>
    <button class="bottom-tab-btn" onclick="openDepositModal()">
      <i class="fa-solid fa-wallet"></i>
      <span>المحفظة</span>
    </button>
    <button class="bottom-tab-btn home-center" onclick="showStore()">
      <div class="home-circle-icon">
        <i class="fa-solid fa-house"></i>
      </div>
    </button>
    <button class="bottom-tab-btn" onclick="openFeatureModal('orders')">
      <i class="fa-solid fa-cart-shopping"></i>
      <span>الطلبات</span>
    </button>
    <button class="bottom-tab-btn" onclick="openFeatureModal('notifications')">
      <i class="fa-regular fa-bell"></i>
      <span>الإشعارات</span>
    </button>
  </nav>

  <!-- نافذة تغيير البريد الإلكتروني من داخل الحساب -->
  <div id="change-email-modal" class="modal-overlay hidden">
    <div class="shawy-deposit-card" style="max-width: 380px;">
      <button class="auth-top-close" onclick="closeChangeEmailModal()">✕</button>
      <h3 style="font-size: 1.05rem; font-weight: 800; margin-bottom: 14px; text-align: center; color: #38bdf8;">
        <i class="fa-regular fa-envelope"></i> تغيير البريد الإلكتروني للحساب
      </h3>
      <form onsubmit="handleChangeEmailSubmit(event)">
        <div class="deposit-input-group">
          <label class="deposit-label">البريد الإلكتروني الحالي:</label>
          <input type="text" id="current-email-display" class="deposit-field" readonly dir="ltr">
        </div>
        <div class="deposit-input-group">
          <label class="deposit-label">البريد الإلكتروني الجديد:</label>
          <input type="email" id="new-email-input" class="deposit-field" placeholder="new-email@example.com" required dir="ltr">
        </div>
        <div class="deposit-input-group">
          <label class="deposit-label">كلمة المرور الحالية للتأكيد:</label>
          <input type="password" id="confirm-password-email" class="deposit-field" placeholder="••••••••" required>
        </div>
        <button type="submit" class="btn-send-deposit">
          <i class="fa-solid fa-check"></i> حفظ البريد الإلكتروني الجديد
        </button>
      </form>
    </div>
  </div>

  <!-- نافذة الميزات التفاعلية -->
  <div id="feature-modal" class="modal-overlay hidden">
    <div class="shawy-deposit-card" style="max-width: 420px;">
      <button class="auth-top-close" onclick="closeFeatureModal()">✕</button>
      <div style="display:flex; align-items:center; justify-content:center; gap:10px; margin-bottom:14px;">
        <i id="feature-modal-icon" class="fa-solid fa-crown" style="font-size:1.4rem; color:#38bdf8;"></i>
        <h3 id="feature-modal-title" style="font-size:1.15rem; font-weight:900; margin:0;">العنوان</h3>
      </div>
      <div id="feature-modal-body" style="max-height: 65vh; overflow-y: auto; text-align: right;"></div>
    </div>
  </div>

  <!-- نافذة وضع الصيانة -->
  <div id="maintenance-modal" class="modal-overlay hidden">
    <div class="maintenance-card">
      <i class="fa-solid fa-screwdriver-wrench maintenance-icon"></i>
      <h3 style="font-size: 1.3rem; font-weight: 800; margin-bottom: 8px; color: #f59e0b;">الموقع قيد الصيانة</h3>
      <p style="color: #cbd5e1; font-size: 0.9rem; line-height: 1.6; margin-bottom: 20px;">
        نقوم حالياً ببعض أعمال التحديث والصيانة وتطوير الخدمات لتقديم تجربة أفضل.<br>
        سنعود للعمل قريباً جداً!
      </p>
      <a href="https://wa.me/963957455972?text=مرحباً،%20أستفسر%20عن%20موعد%20انتهاء%20صيانة%20المتجر" id="maintenance-whatsapp-link" target="_blank" style="display: inline-flex; align-items: center; justify-content: center; gap: 8px; background: #25d366; color: #fff; text-decoration: none; padding: 10px 20px; border-radius: 20px; font-weight: bold; font-size: 0.85rem;">
        <i class="fa-brands fa-whatsapp"></i> تواصل مع الدعم الفني
      </a>
    </div>
  </div>

  <!-- نافذة الإيداع -->
  <div id="deposit-modal" class="modal-overlay hidden">
    <div class="shawy-deposit-card">
      <button class="auth-top-close" onclick="closeDepositModal()">✕</button>

      <h3 style="font-size: 1.05rem; font-weight: 800; margin-bottom: 12px; text-align: center; color: #fff;">
        اختر وسيلة الإيداع
      </h3>

      <div class="deposit-methods-pills" id="deposit-methods-selector"></div>

      <div class="deposit-method-header">
        <div class="deposit-method-top-row">
          <img src="https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=100&q=80" id="deposit-active-logo" class="deposit-method-logo" alt="وسيلة الدفع">
          <div class="deposit-method-title" id="deposit-active-name">شام كاش سوري</div>
        </div>

        <div class="deposit-qr-box" id="deposit-qr-wrapper">
          <img src="https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=b7a6624b69166fb60e741400cee2b8bd" id="deposit-active-qr" alt="باركود الدفع">
        </div>

        <div class="deposit-account-copy-bar">
          <span class="deposit-account-text" id="deposit-display-account" dir="ltr">b7a6624b69166fb60e741400cee2b8bd</span>
          <button type="button" class="btn-copy-wallet" onclick="copyDepositNumber()">
            <i class="fa-regular fa-copy"></i> نسخ
          </button>
        </div>
      </div>

      <div class="deposit-currency-switch">
        <button type="button" class="currency-tab active" id="tab-curr-usd" onclick="setDepositCurrency('USD')">
          إيداع بالدولار ($)
        </button>
        <button type="button" class="currency-tab" id="tab-curr-syp" onclick="setDepositCurrency('SYP')">
          إيداع بالليرة السورية (ل.س)
        </button>
      </div>

      <form onsubmit="handleDepositSubmit(event)">
        <div class="deposit-input-group">
          <label class="deposit-label" id="deposit-amount-label">المبلغ المطلوب شحنه (USD):</label>
          <input type="number" step="any" id="deposit-input-val" class="deposit-field" placeholder="0.00" required oninput="calculateDepositConversion()">
          <div class="deposit-rate-hint">
            <span>الرصيد الفعلي الذي سيُضاف: <strong id="deposit-converted-val" style="color: #38bdf8;">0.00 $</strong></span>
            <span id="deposit-rate-info" style="color: #94a3b8; font-size: 0.75rem;">(1$ = 155 ل.س)</span>
          </div>
        </div>

        <div class="deposit-input-group">
          <label class="deposit-label">اسم المرسل المحول منه:</label>
          <input type="text" id="deposit-sender-info" class="deposit-field" placeholder="أدخل اسم صاحب الحساب" required>
        </div>

        <div class="deposit-input-group">
          <label class="deposit-label">ملاحظة (اختياري):</label>
          <input type="text" id="deposit-note" class="deposit-field" placeholder="أي ملاحظة تود كتابتها...">
        </div>

        <div class="deposit-input-group">
          <label class="deposit-label">صورة إشعار التحويل:</label>
          <label class="deposit-file-label">
            <span id="deposit-file-text">اختيار ملف إشعار التحويل...</span>
            <i class="fa-solid fa-cloud-arrow-up" style="font-size: 1.1rem; color: #38bdf8;"></i>
            <input type="file" id="deposit-receipt-file" accept="image/*" style="display: none;" onchange="onDepositFileChosen(event)">
          </label>
        </div>

        <button type="submit" class="btn-send-deposit" id="btn-submit-dep">
          <i class="fa-solid fa-paper-plane"></i> إرسال طلب الشحن
        </button>
      </form>
    </div>
  </div>

  <!-- نافذة تسجيل الدخول وإنشاء الحساب -->
  <div id="auth-modal" class="modal-overlay hidden">
    <div class="shawy-auth-card">
      <button class="auth-top-close" onclick="closeAuthModal()">✕</button>

      <div class="auth-blue-header">
        <div class="auth-header-circle">
          <i class="fa-solid fa-arrow-right-to-bracket" id="auth-header-icon"></i>
        </div>
        <h2 id="auth-banner-title">أهلاً بعودتك</h2>
        <p id="auth-banner-desc">سجّل دخولك للوصول إلى حسابك وخدماتك</p>
      </div>

      <div class="auth-body-content">
        <h3 class="auth-main-title" id="auth-form-title">تسجيل الدخول</h3>
        <p class="auth-sub-title" id="auth-form-subtitle">مرحباً بك مجدداً!</p>

        <form onsubmit="handleAuthSubmit(event)">
          <div class="shawy-input-group hidden" id="group-signup-name">
            <label>الاسم الكامل</label>
            <div class="input-with-icon">
              <input type="text" id="auth-fullname" placeholder="أدخل اسمك الكامل">
              <i class="fa-regular fa-id-card"></i>
            </div>
          </div>

          <div class="shawy-input-group hidden" id="group-signup-email">
            <label>البريد الإلكتروني (Gmail)</label>
            <div class="input-with-icon">
              <input type="email" id="auth-email" placeholder="example@gmail.com" dir="ltr">
              <i class="fa-regular fa-envelope"></i>
            </div>
          </div>

          <div class="shawy-input-group">
            <label id="auth-identifier-label">اسم المستخدم أو البريد الإلكتروني</label>
            <div class="input-with-icon">
              <input type="text" id="auth-identifier" required placeholder="أدخل اسم المستخدم أو الإيميل">
              <i class="fa-regular fa-user"></i>
            </div>
          </div>

          <div class="shawy-input-group">
            <label>كلمة المرور</label>
            <div class="input-with-icon">
              <input type="password" id="auth-password" required placeholder="••••••••">
              <i class="fa-solid fa-lock"></i>
            </div>
          </div>

          <button type="submit" class="btn-shawy-auth" id="auth-action-btn">
            تسجيل الدخول
          </button>
        </form>

        <div class="forgot-pass-wrap" id="forgot-pass-container">
          <button type="button" class="btn-forgot-pass" onclick="handleForgotPassword()">
            نسيت كلمة السر؟
          </button>
        </div>

        <div class="auth-switch-box">
          <span id="auth-switch-text">ليس لديك حساب؟</span>
          <button type="button" class="btn-text-link" onclick="toggleAuthMode()" id="auth-switch-btn">
            إنشاء حساب جديد
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- نافذة تأكيد تسجيل الخروج -->
  <div id="logout-confirm-modal" class="modal-overlay hidden">
    <div class="shawy-logout-card">
      <div class="logout-icon-circle">
        <i class="fa-solid fa-arrow-right-from-bracket"></i>
      </div>
      <h3 class="logout-title">تسجيل الخروج</h3>
      <p class="logout-desc">هل أنت متأكد من تسجيل الخروج من حسابك؟</p>

      <div class="logout-actions-row">
        <button class="btn-logout-confirm" onclick="confirmLogoutAction()">تأكيد</button>
        <button class="btn-logout-cancel" onclick="closeLogoutModal()">إلغاء</button>
      </div>
    </div>
  </div>

  <!-- لوحة الإدارة -->
  <div id="admin-wrapper" class="admin-wrapper hidden">
    <div class="admin-header">
      <h3 style="font-size: 1rem;"><i class="fa-solid fa-shield"></i> لوحة إدارة النظام - Mohannad kard</h3>
      <div style="display: flex; gap: 8px; align-items: center;">
        <button id="admin-maintenance-btn" class="btn-back-pill" style="background:#10b981; border:none; color:#fff; font-weight: bold;" onclick="toggleMaintenanceMode()">
          <i class="fa-solid fa-power-off"></i> وضع الصيانة: معطل
        </button>
        <button class="btn-back-pill" style="background:#ef4444; border:none; color:#fff;" onclick="closeAdminPanel()">
          ✕ خروج من الإدارة
        </button>
      </div>
    </div>
    <div class="admin-layout">
      <nav class="admin-sidebar">
        <button class="admin-nav-item active" onclick="switchAdminSection('stats', event)">الإحصائيات</button>
        <button class="admin-nav-item" onclick="switchAdminSection('pricing-offers', event)">التسعير والعروض</button>
        <button class="admin-nav-item" onclick="switchAdminSection('site-settings', event)">إعدادات وهوية المتجر</button>
        <button class="admin-nav-item" onclick="switchAdminSection('users', event)">المستخدمين</button>
        <button class="admin-nav-item" onclick="switchAdminSection('upgrade-user', event)">رفع مستوى مستخدم</button>
        <button class="admin-nav-item" onclick="switchAdminSection('products', event)">المنتجات</button>
        <button class="admin-nav-item" onclick="switchAdminSection('add-product', event)">إضافة منتج</button>
        <button class="admin-nav-item" onclick="switchAdminSection('import-supplier', event)" style="color:#38bdf8; font-weight:800;">
          <i class="fa-solid fa-cloud-arrow-down"></i> ربط API للمواقع وجلب الخدمات
        </button>
        <button class="admin-nav-item" onclick="switchAdminSection('categories', event)">الأقسام الحالية</button>
        <button class="admin-nav-item" onclick="switchAdminSection('add-category', event)">إضافة قسم</button>
        <button class="admin-nav-item" onclick="switchAdminSection('deposit-requests', event)">طلبات الإيداع</button>
        <button class="admin-nav-item" onclick="switchAdminSection('deposit-methods', event)">طرق الإيداع</button>
        <button class="admin-nav-item" onclick="switchAdminSection('add-deposit-method', event)">إضافة طريقة إيداع</button>
      </nav>

      <div class="admin-content-area">
        <section id="sec-stats">
          <h4>الإحصائيات العامة</h4>
          <div class="stats-grid">
            <div class="stat-card"><span>المبيعات</span><p id="stat-sales">$0.00</p></div>
            <div class="stat-card"><span>عدد الطلبات</span><p id="stat-orders-count">0</p></div>
            <div class="stat-card"><span>إجمالي الإيداعات</span><p id="stat-total-deposits">$0.00</p></div>
          </div>
        </section>

        <section id="sec-pricing-offers" class="hidden">
          <h4>نظام التسعير التلقائي والعروض</h4>
          <div style="background:#0c1527; padding:16px; border-radius:14px; margin-bottom:16px; border:1px solid rgba(56,189,248,0.25);">
            <div class="form-group">
              <label>النسبة العامة لجميع الخدمات (%):</label>
              <input type="number" step="any" id="global-profit-percent" placeholder="مثال: 10">
            </div>
            <button type="button" class="btn-submit" onclick="saveGlobalProfitPercent()">
              <i class="fa-solid fa-percent"></i> حفظ وتطبيق النسبة العامة
            </button>
          </div>
          <div id="category-offers-list"></div>
        </section>

        <section id="sec-site-settings" class="hidden">
          <h4>إعدادات وهوية المتجر</h4>
          <form onsubmit="handleSiteSettingsUpdate(event)">
            <div class="form-group">
              <label>اسم المتجر:</label>
              <input type="text" id="setting-site-name" value="Mohannad kard" required>
            </div>
            <div class="form-group">
              <label>رقم واتساب الإدارة والدعم:</label>
              <input type="tel" id="setting-whatsapp-number" value="0957455972" dir="ltr" required>
            </div>
            <div class="form-group">
              <label>رابط قناة الواتساب:</label>
              <input type="url" id="setting-whatsapp-channel" placeholder="https://whatsapp.com/channel/..." dir="ltr">
            </div>
            <div class="form-group">
              <label>رابط لوجو الموقع:</label>
              <input type="text" id="setting-site-logo" placeholder="https://..." dir="ltr">
            </div>
            <div class="form-group">
              <label>روابط صور الإعلانات المتحركة (كل رابط في سطر):</label>
              <textarea id="setting-site-banner" rows="3" dir="ltr"></textarea>
            </div>
            <div class="form-group">
              <label>رابط صورة المعاينة (OG Image):</label>
              <input type="url" id="setting-og-image" placeholder="https://..." dir="ltr">
            </div>
            <div class="form-group">
              <label>وصف الموقع للمشاركة (OG Description):</label>
              <textarea id="setting-og-desc" rows="2"></textarea>
            </div>
            <button type="submit" class="btn-submit">حفظ التغييرات</button>
          </form>
        </section>

        <section id="sec-users" class="hidden"><div id="admin-users-list"></div></section>

        <section id="sec-upgrade-user" class="hidden">
          <h4>رفع مستوى مستخدم</h4>
          <div style="margin-top:12px; background:#0c1527; padding:16px; border-radius:12px;">
            <div class="form-group"><label>اسم أو بريد المستخدم:</label><input type="text" id="upgrade-search-input"></div>
            <div class="form-group"><label>المستوى:</label><select id="upgrade-role-select"><option value="VIP 1">VIP 1</option><option value="VIP 4">VIP 4</option><option value="الأسطورة">الأسطورة</option></select></div>
            <button class="btn-submit" onclick="submitUserUpgrade()">تأكيد الترقية</button>
          </div>
        </section>

        <section id="sec-products" class="hidden">
          <table class="data-table"><thead><tr><th>الاسم</th><th>القسم</th><th>المورد / النهائي</th><th>إجراء</th></tr></thead><tbody id="admin-products-table"></tbody></table>
        </section>

        <section id="sec-import-supplier" class="hidden">
          <h4><i class="fa-solid fa-cloud-arrow-down" style="color:#38bdf8;"></i> ربط API للمواقع وجلب الخدمات</h4>
          <div style="background:#0c1527; padding:16px; border-radius:14px; margin-bottom:16px; border:1px solid rgba(56,189,248,0.25);">
            <div class="form-group">
              <label>1. اختر القسم المستهدف في متجرك:</label>
              <select id="supplier-target-category"></select>
            </div>
            <div class="form-group">
              <label>2. رابط API الموقع / المورد:</label>
              <input type="text" id="supplier-api-url" placeholder="https://api.shams4store.com/client/api/products" dir="ltr">
            </div>
            <div class="form-group">
              <label>3. مفتاح الربط (API Key / Token):</label>
              <input type="text" id="supplier-api-key" placeholder="أدخل مفتاح API الخاص بالموقع" dir="ltr">
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
              <button type="button" class="btn-submit" style="background:#0284c7;" onclick="fetchFromExternalSupplierAPI()">
                <i class="fa-solid fa-link"></i> حفظ رابط API وجلب الخدمات
              </button>
            </div>
            <div class="form-group" style="margin-bottom:0;">
              <label>بحث داخل خدمات الموقع المرتبط:</label>
              <div style="display:flex; gap:8px;">
                <input type="text" id="supplier-search-input" placeholder="ابحث باسم الخدمة..." oninput="searchSupplierCatalog()">
                <button type="button" class="btn-submit" style="width:auto; padding:0 18px;" onclick="searchSupplierCatalog()">بحث</button>
              </div>
            </div>
          </div>
          <div id="supplier-results-info" style="font-size:0.82rem; color:#94a3b8; margin-bottom:10px;"></div>
          <div id="supplier-results-container" style="display:flex; flex-direction:column; gap:10px;"></div>
        </section>

        <section id="sec-add-product" class="hidden">
          <h4>إضافة منتج</h4>
          <form onsubmit="handleAddProduct(event)">
            <div class="form-group"><label>القسم:</label><select id="prod-category-select"></select></div>
            <div class="form-group"><label>الاسم:</label><input type="text" id="prod-name" required></div>
            <div class="form-group"><label>سعر المورد الأساسي ($):</label><input type="number" step="any" id="prod-price-usd" required></div>
            <button type="submit" class="btn-submit" style="margin: 12px 0; background: #10b981;">
              <i class="fa-solid fa-check"></i> حفظ المنتج
            </button>
            <div class="form-group"><label>نسبة عرض خاصة لهذا المنتج % (اختياري):</label><input type="number" step="any" id="prod-custom-percent"></div>
            <div class="form-group"><label>الوصف (اختياري):</label><textarea id="prod-desc"></textarea></div>
            <div class="form-group"><label>الصورة (اختياري):</label><input type="text" id="prod-image" dir="ltr"></div>
          </form>
        </section>

        <section id="sec-categories" class="hidden">
          <table class="data-table"><thead><tr><th>القسم</th><th>النوع</th><th>إجراء</th></tr></thead><tbody id="admin-categories-table"></tbody></table>
        </section>

        <section id="sec-add-category" class="hidden">
          <h4>إضافة قسم جديد</h4>
          <form onsubmit="handleAddCategory(event)">
            <div class="form-group"><label>اسم القسم:</label><input type="text" id="cat-name" required></div>
            <div class="form-group"><label>النوع:</label><select id="cat-parent-select"><option value="main">قسم رئيسي</option></select></div>
            <div class="form-group"><label>رابط صورة القسم:</label><input type="text" id="cat-image" dir="ltr"></div>
            <button type="submit" class="btn-submit">إضافة قسم</button>
          </form>
        </section>

        <section id="sec-deposit-requests" class="hidden"><div id="deposit-requests-container"></div></section>
        <section id="sec-deposit-methods" class="hidden"><div id="admin-methods-container"></div></section>

        <section id="sec-add-deposit-method" class="hidden">
          <h4>إضافة طريقة إيداع جديدة</h4>
          <form onsubmit="handleAddDepositMethod(event)">
            <div class="form-group"><label>اسم الطريقة:</label><input type="text" id="method-name" required></div>
            <div class="form-group"><label>رقم الحساب / المحفظة:</label><input type="text" id="method-account" required dir="ltr"></div>
            <div class="form-group"><label>العملة الأساسية:</label><input type="text" id="method-currency" required value="USD" dir="ltr"></div>
            <div class="form-group"><label>سعر الصرف (كم يساوي 1$):</label><input type="number" id="method-rate" required value="155"></div>
            <div class="form-group"><label>رابط صورة الباركود QR (اختياري):</label><input type="text" id="method-qr" dir="ltr"></div>
            <div class="form-group"><label>رابط أيقونة الوسيلة (اختياري):</label><input type="text" id="method-icon" dir="ltr"></div>
            <button type="submit" class="btn-submit">حفظ الطريقة</button>
          </form>
        </section>
      </div>
    </div>
  </div>

  <!-- مكتبات Firebase الرسمية -->
  <script src="https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js"></script>
  <script src="https://www.gstatic.com/firebasejs/10.8.0/firebase-auth-compat.js"></script>
  <script src="https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore-compat.js"></script>

  <script>
    const firebaseConfig = {
      apiKey: "AIzaSyDXKXC50f3zDImoNaBsOAo6Ie-CZHgpGs4",
      authDomain: "markaz-mohannad.firebaseapp.com",
      projectId: "markaz-mohannad",
      storageBucket: "markaz-mohannad.firebasestorage.app",
      messagingSenderId: "275163747312",
      appId: "1:275163747312:web:ec44ed369b228004678335"
    };
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
  </script>

  <!-- ملفات المشروع الجديد -->
  <script src="data.js?v=2026"></script>
  <script src="auth.js?v=2026"></script>
  <script src="store.js?v=2026"></script>
  <script src="admin.js?v=2026"></script>
</body>
</html>
