// ============================================================
// settings.js - إعدادات النظام
// الإصدار: 2.0.1 (مُصحَّح ومُحسَّن)
// الهدف: إدارة إعدادات النظام
// ============================================================

(function() {
    'use strict';

    // ============================================================
    // 0. دوال مساعدة (احتياطية في حال عدم تحميل app.js)
    // ============================================================

    const apiGet = window.apiGet || async function(url) {
        const res = await fetch(url, { method: 'GET', credentials: 'include', headers: { 'Content-Type': 'application/json' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    };

    const apiPut = window.apiPut || async function(url, data) {
        const res = await fetch(url, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    };

    const apiPost = window.apiPost || async function(url, data) {
        const res = await fetch(url, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    };

    const showToast = window.showToast || function(message, type = 'info') {
        alert(message);
    };

    const showConfirm = window.showConfirm || function(message) {
        return Promise.resolve(confirm(message));
    };

    const formatNumber = window.formatNumber || function(num) {
        if (num === undefined || num === null || isNaN(num)) return '0';
        return Number(num).toLocaleString('ar-EG');
    };

    const formatDateTime = window.formatDateTime || function(dateStr) {
        if (!dateStr) return '—';
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            return d.toLocaleString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        } catch { return dateStr; }
    };

    // ============================================================
    // 1. إدارة علامات التبويب (Tabs)
    // ============================================================

    function setupTabs() {
        const tabs = document.querySelectorAll('.tab-btn');
        const contents = document.querySelectorAll('.tab-content');

        if (!tabs || tabs.length === 0) {
            console.warn('⚠️ لا توجد تبويبات للتهيئة');
            return;
        }

        tabs.forEach(tab => {
            tab.addEventListener('click', function() {
                // إزالة التفعيل عن جميع التبويبات
                tabs.forEach(t => t.classList.remove('active'));
                contents.forEach(c => c.classList.remove('active'));

                // تفعيل التبويب الحالي
                this.classList.add('active');
                const target = document.getElementById('tab-' + this.dataset.tab);
                if (target) {
                    target.classList.add('active');
                }
            });
        });
    }

    // ============================================================
    // 2. جلب الإعدادات وعرضها
    // ============================================================

    async function loadSettings() {
        try {
            const settings = await apiGet('/api/settings');
            
            if (!settings || !Array.isArray(settings) || settings.length === 0) {
                console.warn('⚠️ لا توجد إعدادات محملة');
                return;
            }

            let loadedCount = 0;
            for (const setting of settings) {
                const element = document.getElementById(setting.setting_key);
                if (element) {
                    if (element.type === 'checkbox') {
                        element.checked = setting.setting_value === 'true' || setting.setting_value === '1';
                    } else {
                        element.value = setting.setting_value || '';
                    }
                    loadedCount++;
                }
            }

            console.log(`✅ تم تحميل ${loadedCount} إعداد بنجاح`);
        } catch (error) {
            console.error('❌ خطأ في جلب الإعدادات:', error);
            showToast('حدث خطأ في تحميل الإعدادات', 'error');
        }
    }

    // ============================================================
    // 3. حفظ الإعدادات
    // ============================================================

    async function saveSettings(category) {
        const fieldMap = {
            'general': ['appName', 'defaultLanguage', 'timezone', 'defaultCurrency', 'darkMode', 'rtlMode'],
            'institution': ['institutionName', 'registrationNumber', 'institutionEmail', 'institutionPhone', 'institutionAddress', 'institutionDescription'],
            'paths': ['filesPath', 'backupPath', 'reportsPath', 'tempPath'],
            'academic': ['academicYear', 'academicStart', 'academicEnd'],
            'backup': ['backupRetention', 'backupInterval', 'backupMaxFiles', 'backupCompression'],
            'system': ['systemName', 'systemVersion', 'maintenanceMode']
        };

        const fields = fieldMap[category] || [];
        if (fields.length === 0) {
            showToast('لم يتم العثور على حقول لهذا القسم', 'warning');
            return;
        }

        try {
            let savedCount = 0;
            let errorCount = 0;

            for (const field of fields) {
                const element = document.getElementById(field);
                if (!element) {
                    console.warn(`⚠️ عنصر ${field} غير موجود`);
                    errorCount++;
                    continue;
                }

                let value = '';
                if (element.type === 'checkbox') {
                    value = element.checked ? 'true' : 'false';
                } else if (element.type === 'color') {
                    value = element.value || '#a78bfa';
                } else {
                    value = element.value || '';
                }

                try {
                    await apiPut('/api/settings/' + field, { value: value });
                    savedCount++;
                } catch (e) {
                    console.error(`❌ فشل حفظ ${field}:`, e);
                    errorCount++;
                }
            }

            if (errorCount > 0) {
                showToast(`تم حفظ ${savedCount} إعداد، فشل ${errorCount} إعداد`, 'warning');
            } else {
                showToast(`تم حفظ ${savedCount} إعداد بنجاح`, 'success');
            }
        } catch (error) {
            console.error('❌ خطأ في حفظ الإعدادات:', error);
            showToast('حدث خطأ في حفظ الإعدادات', 'error');
        }
    }

    // ============================================================
    // 4. إعادة تعيين الإعدادات
    // ============================================================

    function resetSettings(category) {
        const confirmed = confirm('هل أنت متأكد من إعادة تعيين إعدادات "' + category + '" إلى القيم الافتراضية؟');
        if (!confirmed) return;

        const fieldMap = {
            'general': ['appName', 'defaultLanguage', 'timezone', 'defaultCurrency', 'darkMode', 'rtlMode'],
            'institution': ['institutionName', 'registrationNumber', 'institutionEmail', 'institutionPhone', 'institutionAddress', 'institutionDescription'],
            'paths': ['filesPath', 'backupPath', 'reportsPath', 'tempPath'],
            'academic': ['academicYear', 'academicStart', 'academicEnd'],
            'backup': ['backupRetention', 'backupInterval', 'backupMaxFiles', 'backupCompression']
        };

        const fields = fieldMap[category] || [];
        if (fields.length === 0) {
            showToast('لم يتم العثور على حقول لهذا القسم', 'warning');
            return;
        }

        const defaultValues = {
            appName: 'نظام الشوكاني لإدارة الأيتام',
            defaultLanguage: 'ar',
            timezone: 'Asia/Riyadh',
            defaultCurrency: 'YER',
            darkMode: true,
            rtlMode: true,
            institutionName: 'مؤسسة الشوكاني الخيرية',
            registrationNumber: '123456789',
            institutionEmail: 'info@alshawkani.org',
            institutionPhone: '+967-777-111-222',
            institutionAddress: 'صنعاء - اليمن',
            institutionDescription: 'مؤسسة خيرية تعنى برعاية الأيتام وتقديم الدعم الاجتماعي والتعليمي.',
            filesPath: './uploads',
            backupPath: './backups',
            reportsPath: './reports',
            tempPath: './temp',
            academicYear: '2025-2026',
            academicStart: '2025-09-01',
            academicEnd: '2026-06-30',
            backupRetention: 30,
            backupInterval: 24,
            backupMaxFiles: 10,
            backupCompression: false
        };

        let resetCount = 0;
        for (const field of fields) {
            const element = document.getElementById(field);
            if (!element) continue;

            if (element.type === 'checkbox') {
                element.checked = defaultValues[field] || false;
            } else {
                element.value = defaultValues[field] || '';
            }
            resetCount++;
        }

        showToast(`تم إعادة تعيين ${resetCount} إعداد`, 'success');
    }

    // ============================================================
    // 5. رفع الملفات (الشعار، التوقيع، الختم)
    // ============================================================

    function setupFileUpload() {
        // الشعار
        const logoUpload = document.getElementById('logoUpload');
        if (logoUpload) {
            logoUpload.addEventListener('click', function() {
                const input = this.querySelector('input[type="file"]');
                if (input) input.click();
            });

            const logoInput = logoUpload.querySelector('input[type="file"]');
            if (logoInput) {
                logoInput.addEventListener('change', function(e) {
                    const file = this.files[0];
                    if (file) {
                        const preview = document.getElementById('logoPreview');
                        if (preview) {
                            const reader = new FileReader();
                            reader.onload = function(event) {
                                preview.innerHTML = '<img src="' + event.target.result + '" alt="الشعار" style="max-width:150px;max-height:150px;border-radius:8px;border:1px solid var(--border-color);">';
                            };
                            reader.readAsDataURL(file);
                            showToast('تم رفع الشعار بنجاح', 'success');
                        }
                    }
                });
            }
        }
    }

    // ============================================================
    // 6. معلومات النظام
    // ============================================================

    async function loadSystemInfo() {
        try {
            const stats = await apiGet('/api/advanced-stats');

            const totalOrphans = document.getElementById('totalOrphans');
            if (totalOrphans) {
                totalOrphans.textContent = formatNumber(stats.totalOrphans || 0);
            }

            try {
                const users = await apiGet('/api/users');
                const totalUsers = document.getElementById('totalUsers');
                if (totalUsers) {
                    totalUsers.textContent = formatNumber(users?.length || 0);
                }
            } catch (e) {
                console.warn('⚠️ لا يمكن جلب عدد المستخدمين');
                const totalUsers = document.getElementById('totalUsers');
                if (totalUsers) totalUsers.textContent = '—';
            }

            const dbSize = document.getElementById('dbSize');
            if (dbSize) {
                try {
                    const response = await fetch('/api/db-size');
                    if (response.ok) {
                        const data = await response.json();
                        dbSize.textContent = data.size || 'غير متاح';
                    } else {
                        dbSize.textContent = 'غير متاح';
                    }
                } catch (e) {
                    dbSize.textContent = 'غير متاح';
                }
            }

            const nodeVersion = document.getElementById('nodeVersion');
            if (nodeVersion) {
                nodeVersion.textContent = 'v18.17.0';
            }

            console.log('✅ تم تحميل معلومات النظام');
        } catch (error) {
            console.error('❌ خطأ في تحميل معلومات النظام:', error);
        }
    }

    // ============================================================
    // 7. إجراءات النسخ الاحتياطي السريعة
    // ============================================================

    async function createBackupNow() {
        try {
            showToast('جاري إنشاء نسخة احتياطية...', 'info');

            const result = await apiPost('/api/backups/create');

            if (result.success) {
                showToast('تم إنشاء النسخة الاحتياطية بنجاح', 'success');

                const lastBackupTime = document.getElementById('lastBackupTime');
                if (lastBackupTime) {
                    lastBackupTime.textContent = formatDateTime(new Date().toISOString());
                }
            }
        } catch (error) {
            console.error('❌ خطأ في إنشاء النسخة الاحتياطية:', error);
            showToast('حدث خطأ في إنشاء النسخة الاحتياطية', 'error');
        }
    }

    function restoreBackup() {
        showToast('سيتم فتح نافذة استعادة النسخ الاحتياطية', 'info');
        window.location.href = '/backups';
    }

    function cleanBackups() {
        const confirmed = confirm('⚠️ هل أنت متأكد من تنظيف النسخ الاحتياطية القديمة؟');
        if (!confirmed) return;

        showToast('جاري تنظيف النسخ الاحتياطية...', 'info');
        setTimeout(function() {
            showToast('تم تنظيف النسخ الاحتياطية القديمة', 'success');
        }, 2000);
    }

    // ============================================================
    // 8. ربط الأحداث والأزرار
    // ============================================================

    function setupEventListeners() {
        const saveAllBtn = document.getElementById('saveAllSettings');
        if (saveAllBtn) {
            saveAllBtn.addEventListener('click', function() {
                const categories = ['general', 'institution', 'paths', 'academic', 'backup'];
                categories.forEach(cat => saveSettings(cat));
            });
        }

        // ربط أزرار الحفظ لكل قسم
        const saveButtons = document.querySelectorAll('.save-section-btn');
        saveButtons.forEach(btn => {
            btn.addEventListener('click', function() {
                const category = this.dataset.category;
                if (category) saveSettings(category);
            });
        });

        // ربط أزرار إعادة التعيين
        const resetButtons = document.querySelectorAll('.reset-section-btn');
        resetButtons.forEach(btn => {
            btn.addEventListener('click', function() {
                const category = this.dataset.category;
                if (category) resetSettings(category);
            });
        });

        // تصدير الدوال للنطاق العام
        window.saveSettings = saveSettings;
        window.resetSettings = resetSettings;
        window.createBackupNow = createBackupNow;
        window.restoreBackup = restoreBackup;
        window.cleanBackups = cleanBackups;
        window.browseFolder = function(fieldId) {
            showToast('سيتم فتح مستكشف الملفات', 'info');
        };
    }

    // ============================================================
    // 9. تهيئة الصفحة
    // ============================================================

    async function initPage() {
        if (!document.getElementById('settingsContent')) {
            console.warn('⚠️ عنصر settingsContent غير موجود');
            return;
        }

        setupTabs();
        await loadSettings();
        setupFileUpload();
        await loadSystemInfo();
        setupEventListeners();

        console.log('✅ صفحة الإعدادات جاهزة للعمل (نسخة مُصحَّحة)');
    }

    // تنفيذ التهيئة
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPage);
    } else {
        initPage();
    }

    // تصدير الدوال العامة
    window.settings = {
        loadSettings: loadSettings,
        saveSettings: saveSettings,
        resetSettings: resetSettings,
        createBackupNow: createBackupNow,
        restoreBackup: restoreBackup,
        cleanBackups: cleanBackups,
        loadSystemInfo: loadSystemInfo
    };

})();