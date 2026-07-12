// ============================================================
// backups.js - إدارة النسخ الاحتياطي
// الإصدار: 2.0.1 (مُصحَّح ومُحسَّن)
// الهدف: عرض وإدارة النسخ الاحتياطية
// ============================================================

(function() {
    'use strict';

    // ===== المتغيرات العامة =====
    let dataTable = null;
    const TABLE_ID = 'backupsTable';
    const TABLE_BODY = 'backupsTableBody';
    let scheduleInterval = null;
    let isScheduleActive = false;

    // ============================================================
    // 0. دوال مساعدة (احتياطية في حال عدم تحميل app.js)
    // ============================================================

    const apiGet = window.apiGet || async function(url) {
        const res = await fetch(url, { method: 'GET', credentials: 'include', headers: { 'Content-Type': 'application/json' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    };

    const apiPost = window.apiPost || async function(url, data) {
        const res = await fetch(url, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    };

    const apiDelete = window.apiDelete || async function(url) {
        const res = await fetch(url, { method: 'DELETE', credentials: 'include', headers: { 'Content-Type': 'application/json' } });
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

    const formatDate = window.formatDate || function(dateStr) {
        if (!dateStr) return '—';
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            return d.toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
        } catch { return dateStr; }
    };

    // ============================================================
    // 1. دوال مساعدة خاصة بالنسخ الاحتياطي
    // ============================================================

    function formatFileSize(bytes) {
        if (!bytes || bytes === 0) return '—';
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(1024));
        return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
    }

    function getBackupTypeBadge(type) {
        if (type === 'يدوي') {
            return '<span class="badge-status badge-info">يدوي</span>';
        } else if (type === 'آلي') {
            return '<span class="badge-status badge-success">آلي</span>';
        }
        return '<span class="badge-status badge-secondary">غير محدد</span>';
    }

    function getStatusBadge(status) {
        if (status === 'صالح') {
            return '<span class="badge-status badge-success">صالح</span>';
        } else if (status === 'تالف') {
            return '<span class="badge-status badge-danger">تالف</span>';
        }
        return '<span class="badge-status badge-secondary">غير محدد</span>';
    }

    // ============================================================
    // 2. جلب البيانات وعرض الجدول
    // ============================================================

    async function loadBackups() {
        const tbody = document.getElementById(TABLE_BODY);
        if (!tbody) return;

        try {
            // الحصول على قيم الفلاتر
            const search = document.getElementById('searchBackups')?.value || '';
            const type = document.getElementById('filterBackupType')?.value || '';
            const dateFrom = document.getElementById('filterDateFrom')?.value || '';
            const dateTo = document.getElementById('filterDateTo')?.value || '';

            // بناء Query String
            const params = new URLSearchParams();
            if (search) params.append('search', search);
            if (type) params.append('type', type);
            if (dateFrom) params.append('date_from', dateFrom);
            if (dateTo) params.append('date_to', dateTo);

            const url = `/api/backups?${params.toString()}`;
            const backups = await apiGet(url);

            // إذا كان الجدول مُهيأ مسبقاً، قم بتدميره
            if (dataTable) {
                dataTable.destroy();
                dataTable = null;
            }

            // تعبئة الجدول
            if (!backups || backups.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="7" class="text-center text-muted py-4">
                            <i class="fas fa-inbox fa-2x d-block mb-2 opacity-25"></i>
                            لا توجد نسخ احتياطية
                        </td>
                    </tr>
                `;
                updateStats([]);
                return;
            }

            let html = '';
            for (const backup of backups) {
                html += `
                    <tr>
                        <td>${backup.file_name || '—'}</td>
                        <td>${getBackupTypeBadge(backup.backup_type)}</td>
                        <td>${formatDateTime(backup.created_at)}</td>
                        <td>${formatFileSize(backup.file_size)}</td>
                        <td>${backup.status ? getStatusBadge(backup.status) : '<span class="badge-status badge-active">صالح</span>'}</td>
                        <td>${backup.created_by_name || 'مجهول'}</td>
                        <td>
                            <div class="btn-group btn-group-sm" role="group">
                                <button class="btn btn-outline-success restore-btn" data-id="${backup.id}" data-name="${backup.file_name}" title="استعادة">
                                    <i class="fas fa-undo"></i>
                                </button>
                                <button class="btn btn-outline-primary download-btn" data-id="${backup.id}" title="تحميل">
                                    <i class="fas fa-download"></i>
                                </button>
                                <button class="btn btn-outline-danger delete-btn" data-id="${backup.id}" title="حذف">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            }
            tbody.innerHTML = html;

            // تهيئة DataTables
            if (typeof $ !== 'undefined' && $.fn.DataTable) {
                dataTable = $(`#${TABLE_ID}`).DataTable({
                    language: {
                        url: '//cdn.datatables.net/plug-ins/1.13.8/i18n/ar.json'
                    },
                    pageLength: 25,
                    order: [[2, 'desc']],
                    columnDefs: [
                        { orderable: false, targets: [6] }
                    ],
                    drawCallback: function() {
                        bindTableEvents();
                    }
                });
            } else {
                console.warn('⚠️ DataTables غير محمل، سيتم ربط الأحداث يدوياً');
                bindTableEvents();
            }

            updateStats(backups);

        } catch (error) {
            console.error('❌ خطأ في جلب النسخ الاحتياطية:', error);
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center text-danger py-4">
                        <i class="fas fa-exclamation-circle fa-2x d-block mb-2"></i>
                        حدث خطأ في تحميل البيانات
                        <br>
                        <button class="btn btn-sm btn-outline-secondary mt-2" onclick="location.reload()">
                            <i class="fas fa-sync"></i> إعادة المحاولة
                        </button>
                    </td>
                </tr>
            `;
            showToast('حدث خطأ في تحميل النسخ الاحتياطية', 'error');
        }
    }

    // ============================================================
    // 3. دوال مساعدة
    // ============================================================

    async function updateStats(backups) {
        try {
            const total = backups?.length || 0;
            let manual = 0, auto = 0;
            let totalSize = 0;

            if (backups && backups.length > 0) {
                for (const b of backups) {
                    if (b.backup_type === 'يدوي') manual++;
                    else if (b.backup_type === 'آلي') auto++;
                    totalSize += b.file_size || 0;
                }
            }

            const statTotal = document.getElementById('statTotal');
            if (statTotal) statTotal.textContent = formatNumber(total);

            const statManual = document.getElementById('statManual');
            if (statManual) statManual.textContent = formatNumber(manual);

            const statAuto = document.getElementById('statAuto');
            if (statAuto) statAuto.textContent = formatNumber(auto);

            const statTotalSize = document.getElementById('statTotalSize');
            if (statTotalSize) statTotalSize.textContent = formatFileSize(totalSize);
        } catch (error) {
            console.error('❌ خطأ في تحديث الإحصائيات:', error);
        }
    }

    // ============================================================
    // 4. ربط الأحداث
    // ============================================================

    function bindTableEvents() {
        document.querySelectorAll('.restore-btn').forEach(btn => {
            btn.removeEventListener('click', handleRestoreBtn);
            btn.addEventListener('click', handleRestoreBtn);
        });

        document.querySelectorAll('.download-btn').forEach(btn => {
            btn.removeEventListener('click', handleDownloadBtn);
            btn.addEventListener('click', handleDownloadBtn);
        });

        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.removeEventListener('click', handleDeleteBtn);
            btn.addEventListener('click', handleDeleteBtn);
        });
    }

    function handleRestoreBtn(e) {
        const id = this.dataset.id;
        const name = this.dataset.name;
        openRestoreModal(id, name);
    }

    function handleDownloadBtn(e) {
        const id = this.dataset.id;
        downloadBackup(id);
    }

    function handleDeleteBtn(e) {
        const id = this.dataset.id;
        deleteBackup(id);
    }

    // ============================================================
    // 5. إنشاء نسخة احتياطية
    // ============================================================

    async function createBackup() {
        const progressBar = document.getElementById('backupProgress');
        const progressText = document.getElementById('backupProgressText');

        try {
            // تحديث واجهة التقدم
            if (progressBar) progressBar.style.width = '30%';
            if (progressText) progressText.textContent = 'جاري إنشاء النسخة الاحتياطية...';

            const result = await apiPost('/api/backups/create');

            if (progressBar) progressBar.style.width = '100%';
            if (progressText) progressText.textContent = '✅ تم الإنشاء بنجاح';

            if (result.success) {
                showToast('تم إنشاء النسخة الاحتياطية بنجاح', 'success');

                // تحديث وقت آخر نسخة
                const lastBackupTime = document.getElementById('lastBackupTime');
                if (lastBackupTime) {
                    lastBackupTime.textContent = new Date().toLocaleString('ar-EG');
                }

                // إعادة تحميل الجدول
                loadBackups();
            }

            // إعادة شريط التقدم بعد 3 ثوان
            setTimeout(() => {
                if (progressBar) progressBar.style.width = '0%';
                if (progressText) progressText.textContent = 'في انتظار...';
            }, 3000);

        } catch (error) {
            console.error('❌ خطأ في إنشاء النسخة الاحتياطية:', error);
            if (progressBar) progressBar.style.width = '0%';
            if (progressText) progressText.textContent = '❌ فشل الإنشاء';
            showToast('حدث خطأ في إنشاء النسخة الاحتياطية', 'error');
        }
    }

    // ============================================================
    // 6. استعادة نسخة احتياطية
    // ============================================================

    function openRestoreModal(id, name) {
        const idField = document.getElementById('restoreBackupId');
        if (idField) idField.value = id;

        const nameField = document.getElementById('restoreBackupName');
        if (nameField) nameField.textContent = name || 'غير محدد';

        const modalElement = document.getElementById('restoreConfirmModal');
        if (!modalElement) {
            showToast('عنصر المودال غير موجود', 'error');
            return;
        }
        const modal = new bootstrap.Modal(modalElement);
        modal.show();
    }

    async function confirmRestore() {
        const id = document.getElementById('restoreBackupId')?.value;
        if (!id) {
            showToast('حدث خطأ في استعادة النسخة الاحتياطية', 'error');
            return;
        }

        try {
            const result = await apiPost(`/api/backups/restore/${id}`);
            if (result.success) {
                showToast('تم استعادة النسخة الاحتياطية بنجاح', 'success');
                const modal = bootstrap.Modal.getInstance(document.getElementById('restoreConfirmModal'));
                if (modal) modal.hide();
                loadBackups();
                // إعادة تحميل الصفحة بعد 2 ثانية لتحديث جميع البيانات
                setTimeout(() => {
                    window.location.reload();
                }, 2000);
            }
        } catch (error) {
            console.error('❌ خطأ في استعادة النسخة الاحتياطية:', error);
            showToast('حدث خطأ في استعادة النسخة الاحتياطية', 'error');
        }
    }

    // ============================================================
    // 7. تحميل نسخة احتياطية
    // ============================================================

    async function downloadBackup(id) {
        try {
            showToast('جاري تحضير الملف للتحميل...', 'info');
            // توجيه المستخدم إلى رابط التحميل
            window.location.href = '/api/backups/download/' + id;
        } catch (error) {
            console.error('❌ خطأ في تحميل النسخة الاحتياطية:', error);
            showToast('حدث خطأ في تحميل النسخة الاحتياطية', 'error');
        }
    }

    // ============================================================
    // 8. حذف نسخة احتياطية
    // ============================================================

    async function deleteBackup(id) {
        const confirmed = await showConfirm(
            '⚠️ هل أنت متأكد من حذف هذه النسخة الاحتياطية نهائياً؟',
            'تأكيد الحذف'
        );
        if (!confirmed) return;

        try {
            const result = await apiDelete(`/api/backups/${id}`);
            if (result.success) {
                showToast('تم حذف النسخة الاحتياطية بنجاح', 'success');
                loadBackups();
            }
        } catch (error) {
            console.error('❌ خطأ في حذف النسخة الاحتياطية:', error);
            showToast('حدث خطأ في حذف النسخة الاحتياطية', 'error');
        }
    }

    // ============================================================
    // 9. إدارة الجدولة التلقائية
    // ============================================================

    function resetScheduleUI() {
        const toggleBtn = document.getElementById('scheduleToggleBtn');
        const statusDot = document.getElementById('scheduleDot');
        const statusText = document.getElementById('scheduleStatus');

        if (toggleBtn) toggleBtn.innerHTML = '<i class="fas fa-clock"></i> تفعيل';
        if (statusDot) {
            statusDot.className = 'status-dot inactive';
        }
        if (statusText) statusText.textContent = 'غير مفعلة';
        isScheduleActive = false;
    }

    function toggleSchedule() {
        const toggleBtn = document.getElementById('scheduleToggleBtn');
        const statusDot = document.getElementById('scheduleDot');
        const statusText = document.getElementById('scheduleStatus');

        if (isScheduleActive) {
            // إيقاف الجدولة
            if (scheduleInterval) {
                clearInterval(scheduleInterval);
                scheduleInterval = null;
            }
            isScheduleActive = false;
            if (toggleBtn) toggleBtn.innerHTML = '<i class="fas fa-clock"></i> تفعيل';
            if (statusDot) statusDot.className = 'status-dot inactive';
            if (statusText) statusText.textContent = 'غير مفعلة';
            showToast('تم إيقاف الجدولة التلقائية', 'info');
        } else {
            // تفعيل الجدولة - فتح المودال لإعداد الفاصل الزمني
            const modalElement = document.getElementById('scheduleModal');
            if (!modalElement) {
                showToast('عنصر المودال غير موجود', 'error');
                return;
            }
            const modal = new bootstrap.Modal(modalElement);
            modal.show();
        }
    }

    function startSchedule(interval, unit) {
        let milliseconds = interval * 60 * 60 * 1000; // ساعات افتراضياً
        if (unit === 'days') milliseconds = interval * 24 * 60 * 60 * 1000;
        else if (unit === 'weeks') milliseconds = interval * 7 * 24 * 60 * 60 * 1000;

        if (scheduleInterval) {
            clearInterval(scheduleInterval);
            scheduleInterval = null;
        }

        scheduleInterval = setInterval(() => {
            createBackup();
        }, milliseconds);

        isScheduleActive = true;

        const toggleBtn = document.getElementById('scheduleToggleBtn');
        const statusDot = document.getElementById('scheduleDot');
        const statusText = document.getElementById('scheduleStatus');

        if (toggleBtn) toggleBtn.innerHTML = '<i class="fas fa-stop"></i> إيقاف';
        if (statusDot) statusDot.className = 'status-dot active pulse';
        const unitText = unit === 'hours' ? 'ساعة' : unit === 'days' ? 'يوم' : 'أسبوع';
        if (statusText) statusText.textContent = 'مفعلة (كل ' + interval + ' ' + unitText + ')';

        showToast('تم تفعيل الجدولة التلقائية (كل ' + interval + ' ' + unitText + ')', 'success');
    }

    function handleScheduleSubmit(e) {
        e.preventDefault();
        const interval = parseInt(document.getElementById('scheduleInterval')?.value) || 24;
        const unit = document.getElementById('scheduleUnit')?.value || 'hours';

        if (interval < 1) {
            showToast('الفاصل الزمني يجب أن يكون 1 على الأقل', 'error');
            return;
        }

        const modal = bootstrap.Modal.getInstance(document.getElementById('scheduleModal'));
        if (modal) modal.hide();

        startSchedule(interval, unit);
    }

    // ============================================================
    // 10. الفلاتر والبحث
    // ============================================================

    function setupFilters() {
        const searchInput = document.getElementById('searchBackups');
        const typeFilter = document.getElementById('filterBackupType');
        const dateFrom = document.getElementById('filterDateFrom');
        const dateTo = document.getElementById('filterDateTo');
        const clearBtn = document.getElementById('clearFiltersBtn');

        const filters = [searchInput, typeFilter, dateFrom, dateTo];
        filters.forEach(filter => {
            if (filter) {
                filter.addEventListener('change', loadBackups);
                filter.addEventListener('keyup', function(e) {
                    if (e.key === 'Enter') loadBackups();
                });
            }
        });

        if (clearBtn) {
            clearBtn.addEventListener('click', function() {
                if (searchInput) searchInput.value = '';
                if (typeFilter) typeFilter.value = '';
                if (dateFrom) dateFrom.value = '';
                if (dateTo) dateTo.value = '';
                loadBackups();
            });
        }
    }

    // ============================================================
    // 11. أزرار الإجراءات
    // ============================================================

    function setupActions() {
        // إنشاء نسخة احتياطية
        const createBtn = document.getElementById('createBackupBtn');
        if (createBtn) {
            createBtn.removeEventListener('click', createBackup);
            createBtn.addEventListener('click', createBackup);
        }

        // تحديث
        const refreshBtn = document.getElementById('refreshBackupsBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', function() {
                loadBackups();
                showToast('تم تحديث الجدول', 'success');
            });
        }

        // تبديل الجدولة
        const scheduleToggleBtn = document.getElementById('scheduleToggleBtn');
        if (scheduleToggleBtn) {
            scheduleToggleBtn.removeEventListener('click', toggleSchedule);
            scheduleToggleBtn.addEventListener('click', toggleSchedule);
        }

        // ربط نموذج الجدولة
        const scheduleForm = document.getElementById('scheduleForm');
        if (scheduleForm) {
            scheduleForm.removeEventListener('submit', handleScheduleSubmit);
            scheduleForm.addEventListener('submit', handleScheduleSubmit);
        }

        // ربط زر تأكيد الاستعادة
        const restoreConfirmBtn = document.getElementById('restoreConfirmBtn');
        if (restoreConfirmBtn) {
            restoreConfirmBtn.removeEventListener('click', confirmRestore);
            restoreConfirmBtn.addEventListener('click', confirmRestore);
        }
    }

    // ============================================================
    // 12. تهيئة الصفحة
    // ============================================================

    function initPage() {
        if (!document.getElementById(TABLE_ID)) {
            console.warn('⚠️ عنصر الجدول غير موجود، تخطي تهيئة backups.js');
            return;
        }

        loadBackups();
        setupFilters();
        setupActions();
        resetScheduleUI();

        console.log('✅ صفحة النسخ الاحتياطي جاهزة للعمل (نسخة مُصحَّحة)');
    }

    // تنفيذ التهيئة
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPage);
    } else {
        initPage();
    }

    // تصدير الدوال العامة
    window.backups = {
        loadBackups: loadBackups,
        createBackup: createBackup,
        confirmRestore: confirmRestore,
        downloadBackup: downloadBackup,
        deleteBackup: deleteBackup,
        toggleSchedule: toggleSchedule,
        startSchedule: startSchedule,
        handleScheduleSubmit: handleScheduleSubmit,
        resetScheduleUI: resetScheduleUI,
        openRestoreModal: openRestoreModal
    };

})();