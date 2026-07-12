// ============================================================
// app.js - الملف المشترك الأساسي لنظام الشوكاني
// الإصدار: 2.1.1 (مُصحَّح ومُحسَّن)
// الهدف: دوال مشتركة لجميع صفحات النظام مع معالجة متقدمة
// ============================================================

(function() {
    'use strict';

    // ============================================================
    // 1. دوال API المساعدة (مع credentials ودعم الإلغاء)
    // ============================================================

    // دالة موحدة للطلبات (لتقليل التكرار)
    async function apiRequest(url, options = {}) {
        const defaultOptions = {
            method: 'GET',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json'
            }
        };

        // دمج الخيارات
        const config = {
            ...defaultOptions,
            ...options,
            headers: {
                ...defaultOptions.headers,
                ...(options.headers || {})
            }
        };

        // إذا كانت البيانات FormData، لا نضيف Content-Type (سيتم تعيينه تلقائياً)
        if (config.body && config.body instanceof FormData) {
            delete config.headers['Content-Type'];
        }

        try {
            const response = await fetch(url, config);

            // إذا كان الاستجابة 204 No Content
            if (response.status === 204) {
                return null;
            }

            // إذا كان الاستجابة غير ناجحة، نحاول استخراج رسالة الخطأ
            if (!response.ok) {
                let errorMessage = `HTTP ${response.status}`;
                try {
                    const errorData = await response.json();
                    errorMessage = errorData.error || errorData.message || errorMessage;
                } catch (e) {
                    // إذا لم يكن JSON، نستخدم النص
                    try {
                        errorMessage = await response.text() || errorMessage;
                    } catch (e2) {
                        // تجاهل
                    }
                }
                throw new Error(errorMessage);
            }

            // محاولة parse JSON
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            }

            return await response.text();
        } catch (error) {
            console.error(`❌ خطأ في الطلب (${config.method}) ${url}:`, error);
            throw error;
        }
    }

    // دوال API السهلة
    window.apiGet = async function(url) {
        return apiRequest(url, { method: 'GET' });
    };

    window.apiPost = async function(url, data) {
        return apiRequest(url, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    };

    window.apiPut = async function(url, data) {
        return apiRequest(url, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    };

    window.apiDelete = async function(url) {
        return apiRequest(url, { method: 'DELETE' });
    };

    window.apiUpload = async function(url, formData) {
        return apiRequest(url, {
            method: 'POST',
            body: formData
        });
    };

    // ============================================================
    // 2. دوال التنسيق (Formatting) مع دعم القيم الفارغة
    // ============================================================

    window.formatDate = function(dateStr, locale = 'ar-EG') {
        if (!dateStr) return '—';
        try {
            const date = new Date(dateStr);
            if (isNaN(date.getTime())) return dateStr;
            return date.toLocaleDateString(locale, {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        } catch (e) {
            return dateStr;
        }
    };

    window.formatDateTime = function(dateStr, locale = 'ar-EG') {
        if (!dateStr) return '—';
        try {
            const date = new Date(dateStr);
            if (isNaN(date.getTime())) return dateStr;
            return date.toLocaleDateString(locale, {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch (e) {
            return dateStr;
        }
    };

    window.formatNumber = function(num) {
        if (num === undefined || num === null || isNaN(num)) return '0';
        return Number(num).toLocaleString('ar-EG');
    };

    window.formatCurrency = function(amount, currency = 'ريال') {
        if (amount === undefined || amount === null || isNaN(amount)) return `0 ${currency}`;
        return `${Number(amount).toLocaleString('ar-EG')} ${currency}`;
    };

    window.truncateText = function(text, maxLength = 50) {
        if (!text) return '—';
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength) + '...';
    };

    window.calculateAge = function(birthDate) {
        if (!birthDate) return null;
        try {
            const today = new Date();
            const birth = new Date(birthDate);
            if (isNaN(birth.getTime())) return null;
            let age = today.getFullYear() - birth.getFullYear();
            const m = today.getMonth() - birth.getMonth();
            if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
                age--;
            }
            return age;
        } catch (e) {
            return null;
        }
    };

    window.isValidDate = function(dateStr) {
        if (!dateStr) return false;
        try {
            const date = new Date(dateStr);
            return !isNaN(date.getTime());
        } catch {
            return false;
        }
    };

    window.getQueryParam = function(param) {
        const params = new URLSearchParams(window.location.search);
        return params.get(param);
    };

    // ============================================================
    // 3. التنبيهات (Toast Notifications) محسّنة
    // ============================================================

    window.showToast = function(message, type = 'info', duration = 4000, position = 'bottom-left') {
        const types = {
            success: { icon: 'fa-check-circle', color: '#34d399', bg: 'rgba(52,211,153,0.1)' },
            error: { icon: 'fa-exclamation-circle', color: '#f87171', bg: 'rgba(248,113,113,0.1)' },
            warning: { icon: 'fa-exclamation-triangle', color: '#fbbf24', bg: 'rgba(251,191,36,0.1)' },
            info: { icon: 'fa-info-circle', color: '#60a5fa', bg: 'rgba(96,165,250,0.1)' }
        };

        const config = types[type] || types.info;

        // إنشاء حاوية التنبيهات إذا لم تكن موجودة
        let container = document.getElementById('toastContainer');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toastContainer';
            const positionStyles = {
                'bottom-left': { bottom: '20px', left: '20px', top: 'auto', right: 'auto' },
                'bottom-right': { bottom: '20px', right: '20px', top: 'auto', left: 'auto' },
                'top-left': { top: '20px', left: '20px', bottom: 'auto', right: 'auto' },
                'top-right': { top: '20px', right: '20px', bottom: 'auto', left: 'auto' }
            };
            const pos = positionStyles[position] || positionStyles['bottom-left'];
            container.style.cssText = `
                position: fixed;
                ${pos.top !== undefined ? `top: ${pos.top};` : ''}
                ${pos.bottom !== undefined ? `bottom: ${pos.bottom};` : ''}
                ${pos.left !== undefined ? `left: ${pos.left};` : ''}
                ${pos.right !== undefined ? `right: ${pos.right};` : ''}
                z-index: 9999;
                display: flex;
                flex-direction: column;
                gap: 8px;
                max-width: 400px;
                width: 100%;
                pointer-events: none;
            `;
            document.body.appendChild(container);
        }

        // إنشاء عنصر التنبيه
        const toast = document.createElement('div');
        toast.className = 'toast-notification';
        toast.style.cssText = `
            background: rgba(26,26,46,0.95);
            color: #e5e7eb;
            padding: 12px 16px;
            border-radius: 8px;
            border-right: 4px solid ${config.color};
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
            <i class="fas ${config.icon}" style="color: ${config.color}; font-size: 1.1rem;"></i>
            <span style="flex:1;">${message}</span>
            <button class="toast-close" style="
                background: none;
                border: none;
                color: #9ca3af;
                cursor: pointer;
                font-size: 1.2rem;
                padding: 0 4px;
                line-height: 1;
                transition: color 0.2s;
            ">&times;</button>
        `;

        // إضافة إغلاق يدوي
        const closeBtn = toast.querySelector('.toast-close');
        closeBtn.addEventListener('click', function() {
            removeToast(toast);
        });

        // إغلاق عند النقر خارجياً (اختياري)
        toast.addEventListener('click', function(e) {
            if (e.target === toast) {
                removeToast(toast);
            }
        });

        container.appendChild(toast);

        // إزالة تلقائية بعد المدة
        const timeoutId = setTimeout(() => {
            removeToast(toast);
        }, duration);

        // حفظ timeout للإلغاء
        toast.dataset.timeoutId = timeoutId;

        function removeToast(element) {
            if (!element.parentNode) return;
            clearTimeout(element.dataset.timeoutId);
            element.style.animation = 'slideOutDown 0.3s ease forwards';
            setTimeout(() => {
                if (element.parentNode) {
                    element.parentNode.removeChild(element);
                }
                // إذا كانت الحاوية فارغة، نزيلها
                if (container && container.children.length === 0) {
                    container.remove();
                }
            }, 300);
        }

        // إضافة الـ Keyframes إذا لم تكن موجودة
        if (!document.getElementById('toastAnimations')) {
            const style = document.createElement('style');
            style.id = 'toastAnimations';
            style.textContent = `
                @keyframes slideInUp {
                    from { transform: translateY(100px); opacity: 0; }
                    to { transform: translateY(0); opacity: 1; }
                }
                @keyframes slideOutDown {
                    from { transform: translateY(0); opacity: 1; }
                    to { transform: translateY(100px); opacity: 0; }
                }
            `;
            document.head.appendChild(style);
        }

        // إرجاع كائن للتحكم (إلغاء، إلخ)
        return {
            remove: () => removeToast(toast),
            element: toast
        };
    };

    // ============================================================
    // 4. دوال القوائم المنسدلة (Dropdowns) محسّنة
    // ============================================================

    window.populateSelect = function(selectId, data, valueKey, textKey, placeholder, selectedValue = null) {
        const select = document.getElementById(selectId);
        if (!select) {
            console.warn(`⚠️ العنصر #${selectId} غير موجود`);
            return;
        }

        // حفظ القيمة المحددة حالياً (إن وجدت)
        const currentValue = selectedValue !== null ? selectedValue : select.value;

        // تنظيف القائمة
        select.innerHTML = '';

        // إضافة الخيار الافتراضي
        if (placeholder) {
            const option = document.createElement('option');
            option.value = '';
            option.textContent = placeholder;
            select.appendChild(option);
        }

        // إذا كانت البيانات فارغة أو غير مصفوفة
        if (!data || !Array.isArray(data) || data.length === 0) {
            const option = document.createElement('option');
            option.value = '';
            option.textContent = 'لا توجد بيانات';
            option.disabled = true;
            select.appendChild(option);
            return;
        }

        // تعبئة الخيارات
        data.forEach(item => {
            const option = document.createElement('option');
            option.value = item[valueKey] !== undefined && item[valueKey] !== null ? item[valueKey] : (item.id || '');
            option.textContent = item[textKey] || item.name || 'غير محدد';
            select.appendChild(option);
        });

        // استعادة القيمة المحددة
        if (currentValue) {
            select.value = currentValue;
        }
    };

    // دوال تعبئة القوائم الشائعة
    window.populateOrphansDropdown = async function(selectId, placeholder = 'اختر يتيم', selectedValue = null) {
        try {
            const orphans = await window.apiGet('/api/orphans');
            window.populateSelect(selectId, orphans, 'id', 'full_name', placeholder, selectedValue);
        } catch (e) {
            console.error('❌ خطأ في تحميل قائمة الأيتام:', e);
            window.showToast('حدث خطأ في تحميل قائمة الأيتام', 'error');
            window.populateSelect(selectId, [], 'id', 'full_name', placeholder);
        }
    };

    window.populateFamiliesDropdown = async function(selectId, placeholder = 'اختر أسرة', selectedValue = null) {
        try {
            const families = await window.apiGet('/api/families');
            window.populateSelect(selectId, families, 'id', 'family_name', placeholder, selectedValue);
        } catch (e) {
            console.error('❌ خطأ في تحميل قائمة الأسر:', e);
            window.showToast('حدث خطأ في تحميل قائمة الأسر', 'error');
            window.populateSelect(selectId, [], 'id', 'family_name', placeholder);
        }
    };

    window.populateSchoolsDropdown = async function(selectId, placeholder = 'اختر مدرسة', selectedValue = null) {
        try {
            const schools = await window.apiGet('/api/schools');
            window.populateSelect(selectId, schools, 'id', 'name', placeholder, selectedValue);
        } catch (e) {
            console.error('❌ خطأ في تحميل قائمة المدارس:', e);
            window.showToast('حدث خطأ في تحميل قائمة المدارس', 'error');
            window.populateSelect(selectId, [], 'id', 'name', placeholder);
        }
    };

    window.populateSponsorsDropdown = async function(selectId, placeholder = 'اختر جهة داعمة', selectedValue = null) {
        try {
            const sponsors = await window.apiGet('/api/sponsors');
            window.populateSelect(selectId, sponsors, 'id', 'name', placeholder, selectedValue);
        } catch (e) {
            console.error('❌ خطأ في تحميل قائمة الكفلاء:', e);
            window.showToast('حدث خطأ في تحميل قائمة الكفلاء', 'error');
            window.populateSelect(selectId, [], 'id', 'name', placeholder);
        }
    };

    window.populateRolesDropdown = async function(selectId, placeholder = 'اختر دور', selectedValue = null) {
        try {
            const roles = [
                { id: 1, name: 'مدير' },
                { id: 2, name: 'مشرف' },
                { id: 3, name: 'مستخدم' },
                { id: 4, name: 'زائر' }
            ];
            window.populateSelect(selectId, roles, 'id', 'name', placeholder, selectedValue);
        } catch (e) {
            console.error('❌ خطأ في تحميل قائمة الأدوار:', e);
            window.populateSelect(selectId, [], 'id', 'name', placeholder);
        }
    };

    window.populateGovernoratesDropdown = async function(selectId, placeholder = 'اختر محافظة', selectedValue = null) {
        try {
            const governorates = await window.apiGet('/api/governorates');
            window.populateSelect(selectId, governorates, 'id', 'name', placeholder, selectedValue);
        } catch (e) {
            console.error('❌ خطأ في تحميل قائمة المحافظات:', e);
            window.populateSelect(selectId, [], 'id', 'name', placeholder);
        }
    };

    window.populateDistrictsDropdown = async function(selectId, governorateId, placeholder = 'اختر مديرية', selectedValue = null) {
        try {
            const url = governorateId ? `/api/districts?governorate_id=${governorateId}` : '/api/districts';
            const districts = await window.apiGet(url);
            window.populateSelect(selectId, districts, 'id', 'name', placeholder, selectedValue);
        } catch (e) {
            console.error('❌ خطأ في تحميل قائمة المديريات:', e);
            window.populateSelect(selectId, [], 'id', 'name', placeholder);
        }
    };

    window.populateVillagesDropdown = async function(selectId, districtId, placeholder = 'اختر قرية', selectedValue = null) {
        try {
            const url = districtId ? `/api/villages?district_id=${districtId}` : '/api/villages';
            const villages = await window.apiGet(url);
            window.populateSelect(selectId, villages, 'id', 'name', placeholder, selectedValue);
        } catch (e) {
            console.error('❌ خطأ في تحميل قائمة القرى:', e);
            window.populateSelect(selectId, [], 'id', 'name', placeholder);
        }
    };

    window.populateAidTypesDropdown = async function(selectId, placeholder = 'اختر نوع المساعدة', selectedValue = null) {
        try {
            const aidTypes = await window.apiGet('/api/aid-types');
            window.populateSelect(selectId, aidTypes, 'id', 'name', placeholder, selectedValue);
        } catch (e) {
            console.error('❌ خطأ في تحميل قائمة أنواع المساعدات:', e);
            window.populateSelect(selectId, [], 'id', 'name', placeholder);
        }
    };

    // ============================================================
    // 5. دوال تأكيد (Confirm Dialogs) محسّنة
    // ============================================================

    window.showConfirm = function(message, title = 'تأكيد', options = {}) {
        return new Promise((resolve) => {
            // إزالة أي مودال سابق
            const oldModal = document.getElementById('confirmModal');
            if (oldModal) {
                oldModal.remove();
            }

            const confirmText = options.confirmText || 'تأكيد';
            const cancelText = options.cancelText || 'إلغاء';
            const confirmClass = options.confirmClass || 'btn-danger';

            // إنشاء المودال
            const modalHtml = `
                <div class="modal fade" id="confirmModal" tabindex="-1" aria-hidden="true">
                    <div class="modal-dialog modal-dialog-centered">
                        <div class="modal-content">
                            <div class="modal-header">
                                <h5 class="modal-title">${title}</h5>
                                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                            </div>
                            <div class="modal-body">
                                <p>${message}</p>
                            </div>
                            <div class="modal-footer">
                                <button type="button" class="btn btn-secondary" id="confirmNo">${cancelText}</button>
                                <button type="button" class="btn ${confirmClass}" id="confirmYes">${confirmText}</button>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            // إضافة المودال للصفحة
            const modalContainer = document.createElement('div');
            modalContainer.innerHTML = modalHtml;
            document.body.appendChild(modalContainer.firstElementChild);

            const modal = document.getElementById('confirmModal');
            // التحقق من وجود Bootstrap
            if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
                const modalInstance = new bootstrap.Modal(modal, {
                    backdrop: options.backdrop !== undefined ? options.backdrop : 'static',
                    keyboard: options.keyboard !== undefined ? options.keyboard : false
                });

                let resolved = false;

                function resolveOnce(value) {
                    if (resolved) return;
                    resolved = true;
                    modalInstance.hide();
                    resolve(value);
                }

                // معالجة الأزرار
                document.getElementById('confirmYes').addEventListener('click', function() {
                    resolveOnce(true);
                });

                document.getElementById('confirmNo').addEventListener('click', function() {
                    resolveOnce(false);
                });

                // عند إغلاق المودال بطريقة أخرى (مثل الضغط على ESC أو النقر خارجياً)
                modal.addEventListener('hidden.bs.modal', function() {
                    resolveOnce(false);
                    modal.remove();
                });

                modalInstance.show();
            } else {
                // إذا لم يكن Bootstrap متاحاً، نستخدم confirm الأصلي
                const result = confirm(message);
                modal.remove();
                resolve(result);
            }
        });
    };

    // ============================================================
    // 6. دوال مساعدة عامة
    // ============================================================

    window.loadDataWithLoading = async function(loaderId, fetchFn) {
        const loader = document.getElementById(loaderId);
        if (loader) loader.style.display = 'block';

        try {
            const result = await fetchFn();
            return result;
        } finally {
            if (loader) loader.style.display = 'none';
        }
    };

    window.copyToClipboard = function(text) {
        if (navigator.clipboard) {
            navigator.clipboard.writeText(text)
                .then(() => window.showToast('تم النسخ إلى الحافظة', 'success'))
                .catch(() => fallbackCopy(text));
        } else {
            fallbackCopy(text);
        }
    };

    function fallbackCopy(text) {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        textarea.style.pointerEvents = 'none';
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            window.showToast('تم النسخ إلى الحافظة', 'success');
        } catch (e) {
            window.showToast('فشل النسخ إلى الحافظة', 'error');
        }
        document.body.removeChild(textarea);
    }

    window.getCurrentUser = async function() {
        try {
            const response = await fetch('/api/session', {
                method: 'GET',
                credentials: 'include'
            });
            if (!response.ok) return null;
            const data = await response.json();
            return data.loggedIn ? data : null;
        } catch (e) {
            console.error('❌ خطأ في جلب بيانات المستخدم:', e);
            return null;
        }
    };

    // ============================================================
    // 7. تهيئة الصفحة الأساسية
    // ============================================================

    document.addEventListener('DOMContentLoaded', function() {
        // تعيين التاريخ الحالي في أي عنصر يحمل id="currentDate"
        const dateEl = document.getElementById('currentDate');
        if (dateEl) {
            dateEl.textContent = new Date().toLocaleDateString('ar-EG', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                weekday: 'long'
            });
        }

        // تأكد من وجود bootstrap.Modal (إذا كان محملاً)
        if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
            console.log('✅ Bootstrap Modal متاح');
        } else {
            console.warn('⚠️ Bootstrap Modal غير متاح، سيتم استخدام confirm() كبديل');
        }

        console.log('✅ app.js جاهز للعمل (الإصدار 2.1.1 مُصحَّح)');
    });

})();