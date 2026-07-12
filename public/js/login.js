// ============================================================
// login.js - صفحة تسجيل الدخول
// الإصدار: 2.0.1 (مُكتَب بالكامل)
// الهدف: معالجة تسجيل الدخول إلى النظام
// ============================================================

(function() {
    'use strict';

    // ============================================================
    // 0. دوال مساعدة (احتياطية في حال عدم تحميل app.js)
    // ============================================================

    const showToast = window.showToast || function(message, type = 'info') {
        // إنشاء تنبيه بسيط بديل
        const container = document.getElementById('toastContainer') || (function() {
            const c = document.createElement('div');
            c.id = 'toastContainer';
            c.style.cssText = 'position:fixed;bottom:20px;left:20px;z-index:9999;max-width:400px;width:100%;display:flex;flex-direction:column;gap:8px;pointer-events:none;';
            document.body.appendChild(c);
            return c;
        })();

        const colors = {
            success: '#34d399',
            error: '#f87171',
            warning: '#fbbf24',
            info: '#60a5fa'
        };
        const color = colors[type] || colors.info;

        const toast = document.createElement('div');
        toast.style.cssText = `
            background: rgba(26,26,46,0.95);
            color: #e5e7eb;
            padding: 12px 16px;
            border-radius: 8px;
            border-right: 4px solid ${color};
            box-shadow: 0 8px 32px rgba(0,0,0,0.5);
            display: flex;
            align-items: center;
            gap: 12px;
            font-size: 0.9rem;
            animation: slideInUp 0.3s ease forwards;
            direction: rtl;
            pointer-events: auto;
            backdrop-filter: blur(8px);
        `;
        toast.innerHTML = `
            <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}" style="color:${color};"></i>
            <span style="flex:1;">${message}</span>
            <button class="toast-close" style="background:none;border:none;color:#9ca3af;cursor:pointer;font-size:1.2rem;padding:0 4px;">&times;</button>
        `;
        container.appendChild(toast);

        const closeBtn = toast.querySelector('.toast-close');
        closeBtn.addEventListener('click', function() {
            toast.remove();
        });

        setTimeout(() => {
            if (toast.parentNode) toast.remove();
        }, 4000);

        // إضافة keyframes إذا لم تكن موجودة
        if (!document.getElementById('toastAnimations')) {
            const style = document.createElement('style');
            style.id = 'toastAnimations';
            style.textContent = `
                @keyframes slideInUp {
                    from { transform: translateY(100px); opacity: 0; }
                    to { transform: translateY(0); opacity: 1; }
                }
            `;
            document.head.appendChild(style);
        }
    };

    // دالة بديلة للتنبيه (إذا لم تكن showConfirm موجودة)
    const showConfirm = window.showConfirm || function(message) {
        return Promise.resolve(confirm(message));
    };

    // ============================================================
    // 1. معالج تسجيل الدخول
    // ============================================================

    async function handleLogin(e) {
        e.preventDefault();

        const usernameInput = document.getElementById('username');
        const passwordInput = document.getElementById('password');
        const loginBtn = document.getElementById('loginBtn');
        const errorDiv = document.getElementById('loginError');

        // التحقق من وجود العناصر
        if (!usernameInput || !passwordInput) {
            console.error('❌ عناصر تسجيل الدخول غير موجودة');
            return;
        }

        const username = usernameInput.value.trim();
        const password = passwordInput.value;

        // التحقق من صحة الإدخال
        if (!username || !password) {
            if (errorDiv) {
                errorDiv.textContent = 'يرجى إدخال اسم المستخدم وكلمة المرور';
                errorDiv.style.display = 'block';
            } else {
                showToast('يرجى إدخال اسم المستخدم وكلمة المرور', 'error');
            }
            return;
        }

        // تعطيل الزر أثناء المعالجة
        if (loginBtn) {
            loginBtn.disabled = true;
            loginBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري تسجيل الدخول...';
        }

        try {
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ username, password })
            });

            const data = await response.json();

            if (response.ok && data.success) {
                // تسجيل الدخول ناجح
                if (errorDiv) {
                    errorDiv.style.display = 'none';
                }
                showToast('مرحباً بك، ' + (data.user?.fullName || username), 'success');
                // إعادة التوجيه إلى لوحة التحكم
                setTimeout(() => {
                    window.location.href = '/dashboard';
                }, 500);
            } else {
                // فشل تسجيل الدخول
                const errorMsg = data.error || 'بيانات الدخول غير صحيحة';
                if (errorDiv) {
                    errorDiv.textContent = errorMsg;
                    errorDiv.style.display = 'block';
                } else {
                    showToast(errorMsg, 'error');
                }
                // إعادة تمكين الزر
                if (loginBtn) {
                    loginBtn.disabled = false;
                    loginBtn.innerHTML = 'تسجيل الدخول <i class="fas fa-arrow-left"></i>';
                }
            }
        } catch (error) {
            console.error('❌ خطأ في تسجيل الدخول:', error);
            const errorMsg = 'حدث خطأ في الاتصال بالخادم';
            if (errorDiv) {
                errorDiv.textContent = errorMsg;
                errorDiv.style.display = 'block';
            } else {
                showToast(errorMsg, 'error');
            }
            if (loginBtn) {
                loginBtn.disabled = false;
                loginBtn.innerHTML = 'تسجيل الدخول <i class="fas fa-arrow-left"></i>';
            }
        }
    }

    // ============================================================
    // 2. التحقق من جلسة نشطة (إعادة توجيه تلقائي)
    // ============================================================

    async function checkActiveSession() {
        try {
            const response = await fetch('/api/session', {
                method: 'GET',
                credentials: 'include'
            });
            if (response.ok) {
                const data = await response.json();
                if (data.loggedIn) {
                    // المستخدم مسجل دخول بالفعل، نعيده إلى لوحة التحكم
                    window.location.href = '/dashboard';
                    return;
                }
            }
        } catch (e) {
            // تجاهل الخطأ، نبقى في صفحة تسجيل الدخول
            console.log('ℹ️ لا توجد جلسة نشطة');
        }
    }

    // ============================================================
    // 3. تهيئة الصفحة
    // ============================================================

    function initLoginPage() {
        // التحقق من وجود نموذج تسجيل الدخول
        const form = document.getElementById('loginForm');
        if (!form) {
            console.warn('⚠️ نموذج تسجيل الدخول غير موجود');
            return;
        }

        // التحقق من وجود جلسة نشطة
        checkActiveSession();

        // ربط حدث تقديم النموذج
        form.addEventListener('submit', handleLogin);

        // دعم الضغط على Enter في حقول الإدخال
        const usernameInput = document.getElementById('username');
        const passwordInput = document.getElementById('password');
        if (usernameInput) {
            usernameInput.addEventListener('keydown', function(e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    form.dispatchEvent(new Event('submit'));
                }
            });
        }
        if (passwordInput) {
            passwordInput.addEventListener('keydown', function(e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    form.dispatchEvent(new Event('submit'));
                }
            });
        }

        // إظهار رسالة إذا كان هناك خطأ في URL (مثل ?error=session)
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('error') === 'session') {
            const errorDiv = document.getElementById('loginError');
            if (errorDiv) {
                errorDiv.textContent = 'انتهت الجلسة، يرجى تسجيل الدخول مرة أخرى';
                errorDiv.style.display = 'block';
            }
        }

        console.log('✅ صفحة تسجيل الدخول جاهزة');
    }

    // ============================================================
    // 4. تنفيذ التهيئة عند تحميل الصفحة
    // ============================================================

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initLoginPage);
    } else {
        initLoginPage();
    }

    // تصدير الدوال للاستخدام الخارجي (اختياري)
    window.login = {
        handleLogin: handleLogin,
        checkActiveSession: checkActiveSession
    };

})();