// ============================================================
// logs.js - سجل العمليات
// الإصدار: 2.0.1 (مُصحَّح ومُحسَّن)
// الهدف: عرض وتصفية سجل العمليات
// ============================================================

(function() {
    'use strict';

    // ===== المتغيرات العامة =====
    let dataTable = null;
    const TABLE_ID = 'logsTable';
    const TABLE_BODY = 'logsTableBody';
    let allLogs = [];

    // ============================================================
    // 0. دوال مساعدة (احتياطية في حال عدم تحميل app.js)
    // ============================================================

    const apiGet = window.apiGet || async function(url) {
        const res = await fetch(url, { method: 'GET', credentials: 'include', headers: { 'Content-Type': 'application/json' } });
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
    // 1. دوال مساعدة خاصة بالسجلات
    // ============================================================

    function getActionBadge(action) {
        const actionMap = {
            'إضافة': 'badge-add',
            'تعديل': 'badge-edit',
            'حذف': 'badge-delete',
            'حذف نهائي': 'badge-delete',
            'تسجيل دخول': 'badge-login',
            'طباعة': 'badge-print',
            'تصدير': 'badge-export',
            'أرشفة': 'badge-archive',
            'استعادة': 'badge-restore',
            'تسجيل خروج': 'badge-login'
        };
        const badgeClass = actionMap[action] || 'badge-export';
        return '<span class="badge-status ' + badgeClass + '">' + (action || 'غير محدد') + '</span>';
    }

    function formatJSON(jsonString) {
        if (!jsonString) return '—';
        try {
            const parsed = typeof jsonString === 'string' ? JSON.parse(jsonString) : jsonString;
            return JSON.stringify(parsed, null, 2);
        } catch (e) {
            return jsonString;
        }
    }

    // ============================================================
    // 2. جلب البيانات وعرض الجدول
    // ============================================================

    async function loadLogs() {
        const tbody = document.getElementById(TABLE_BODY);
        if (!tbody) return;

        try {
            // الحصول على قيم الفلاتر
            const search = document.getElementById('searchLogs')?.value || '';
            const action = document.getElementById('filterAction')?.value || '';
            const table = document.getElementById('filterTable')?.value || '';
            const userId = document.getElementById('filterUser')?.value || '';
            const dateFrom = document.getElementById('filterDateFrom')?.value || '';
            const dateTo = document.getElementById('filterDateTo')?.value || '';

            // بناء Query String
            const params = new URLSearchParams();
            if (search) params.append('search', search);
            if (action) params.append('action', action);
            if (table) params.append('table', table);
            if (userId) params.append('user_id', userId);
            if (dateFrom) params.append('date_from', dateFrom);
            if (dateTo) params.append('date_to', dateTo);

            const url = `/api/activities?${params.toString()}`;
            const logs = await apiGet(url);
            allLogs = logs || [];

            // إذا كان الجدول مُهيأ مسبقاً، قم بتدميره
            if (dataTable) {
                dataTable.destroy();
                dataTable = null;
            }

            // تعبئة الجدول
            if (!logs || logs.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="7" class="text-center text-muted py-4">
                            <i class="fas fa-inbox fa-2x d-block mb-2 opacity-25"></i>
                            لا توجد سجلات لعرضها
                        </td>
                    </tr>
                `;
                updateStats([]);
                return;
            }

            let html = '';
            for (const log of logs) {
                html += `
                    <tr>
                        <td>${formatDateTime(log.created_at)}</td>
                        <td>${log.user_name || log.user_id || 'مجهول'}</td>
                        <td>${getActionBadge(log.action)}</td>
                        <td>${log.table_name || '—'}</td>
                        <td>${log.record_id || '—'}</td>
                        <td><span class="text-muted small">${log.ip_address || '—'}</span></td>
                        <td>
                            <button class="btn btn-sm btn-outline-primary view-log-btn" data-id="${log.id}" title="عرض التفاصيل">
                                <i class="fas fa-eye"></i>
                            </button>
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
                    order: [[0, 'desc']],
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

            updateStats(logs);

        } catch (error) {
            console.error('❌ خطأ في جلب سجل العمليات:', error);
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
            showToast('حدث خطأ في تحميل سجل العمليات', 'error');
        }
    }

    // ============================================================
    // 3. دوال مساعدة
    // ============================================================

    async function updateStats(logs) {
        try {
            const total = logs?.length || 0;
            let add = 0, edit = 0, del = 0, login = 0;

            if (logs && logs.length > 0) {
                for (const log of logs) {
                    if (log.action === 'إضافة') add++;
                    else if (log.action === 'تعديل') edit++;
                    else if (log.action === 'حذف' || log.action === 'حذف نهائي') del++;
                    else if (log.action === 'تسجيل دخول') login++;
                }
            }

            const statTotal = document.getElementById('statTotal');
            if (statTotal) statTotal.textContent = formatNumber(total);

            const statAdd = document.getElementById('statAdd');
            if (statAdd) statAdd.textContent = formatNumber(add);

            const statEdit = document.getElementById('statEdit');
            if (statEdit) statEdit.textContent = formatNumber(edit);

            const statDelete = document.getElementById('statDelete');
            if (statDelete) statDelete.textContent = formatNumber(del);

            const statLogin = document.getElementById('statLogin');
            if (statLogin) statLogin.textContent = formatNumber(login);
        } catch (error) {
            console.error('❌ خطأ في تحديث الإحصائيات:', error);
        }
    }

    // ============================================================
    // 4. ربط الأحداث
    // ============================================================

    function bindTableEvents() {
        document.querySelectorAll('.view-log-btn').forEach(btn => {
            btn.removeEventListener('click', handleViewLogBtn);
            btn.addEventListener('click', handleViewLogBtn);
        });
    }

    function handleViewLogBtn(e) {
        const id = this.dataset.id;
        showLogDetails(id);
    }

    // ============================================================
    // 5. عرض تفاصيل السجل (مودال)
    // ============================================================

    async function showLogDetails(id) {
        const modalBody = document.getElementById('logDetailBody');
        if (!modalBody) {
            console.warn('⚠️ عنصر logDetailBody غير موجود');
            return;
        }

        const modalElement = document.getElementById('logDetailModal');
        if (!modalElement) {
            console.warn('⚠️ عنصر logDetailModal غير موجود');
            return;
        }

        const modal = new bootstrap.Modal(modalElement);
        modal.show();

        modalBody.innerHTML = `
            <div class="text-center py-4">
                <i class="fas fa-spinner fa-spin fa-2x"></i>
                <p class="mt-2">جاري تحميل البيانات...</p>
            </div>
        `;

        try {
            // جلب السجل المطلوب من allLogs
            let log = null;
            for (const l of allLogs) {
                if (l.id == id) {
                    log = l;
                    break;
                }
            }

            if (!log) {
                modalBody.innerHTML = `
                    <div class="text-center text-danger py-4">
                        <i class="fas fa-exclamation-circle fa-2x"></i>
                        <p class="mt-2">السجل غير موجود</p>
                    </div>
                `;
                return;
            }

            const oldValueHtml = log.old_value ? `<pre style="color: #f87171; margin-bottom: 10px;">${formatJSON(log.old_value)}</pre>` : '—';
            const newValueHtml = log.new_value ? `<pre style="color: #34d399; margin-bottom: 10px;">${formatJSON(log.new_value)}</pre>` : '—';

            modalBody.innerHTML = `
                <div class="row g-3">
                    <div class="col-md-6">
                        <div class="section-title">معلومات السجل</div>
                        <div class="info-item"><strong>التاريخ:</strong> ${formatDateTime(log.created_at)}</div>
                        <div class="info-item"><strong>المستخدم:</strong> ${log.user_name || log.user_id || 'مجهول'}</div>
                        <div class="info-item"><strong>نوع الإجراء:</strong> ${getActionBadge(log.action)}</div>
                        <div class="info-item"><strong>الجدول:</strong> ${log.table_name || '—'}</div>
                        <div class="info-item"><strong>معرف السجل:</strong> ${log.record_id || '—'}</div>
                        <div class="info-item"><strong>عنوان IP:</strong> ${log.ip_address || '—'}</div>
                        <div class="info-item"><strong>نظام التشغيل:</strong> ${log.user_agent || '—'}</div>
                    </div>
                    <div class="col-md-6">
                        <div class="section-title">التفاصيل</div>
                        ${(log.old_value || log.new_value) ? `
                            <div class="log-detail-json">
                                <strong style="color: #f87171;">البيانات القديمة:</strong>
                                ${oldValueHtml}
                                <strong style="color: #34d399;">البيانات الجديدة:</strong>
                                ${newValueHtml}
                            </div>
                        ` : `
                            <div class="text-muted text-center py-3">
                                <i class="fas fa-info-circle"></i> لا توجد تفاصيل إضافية لهذا السجل
                            </div>
                        `}
                    </div>
                </div>
            `;

        } catch (error) {
            console.error('❌ خطأ في جلب تفاصيل السجل:', error);
            modalBody.innerHTML = `
                <div class="text-center text-danger py-4">
                    <i class="fas fa-exclamation-circle fa-2x"></i>
                    <p class="mt-2">حدث خطأ في تحميل البيانات</p>
                </div>
            `;
            showToast('حدث خطأ في تحميل تفاصيل السجل', 'error');
        }
    }

    // ============================================================
    // 6. تعبئة قوائم الفلاتر
    // ============================================================

    async function populateTableFilter() {
        const tableFilter = document.getElementById('filterTable');
        if (!tableFilter) return;

        try {
            const tables = [
                { value: '', label: 'جميع الجداول' },
                { value: 'orphans', label: 'الأيتام' },
                { value: 'families', label: 'الأسر' },
                { value: 'sponsorships', label: 'الكفالات' },
                { value: 'aid', label: 'المساعدات' },
                { value: 'clothing', label: 'الكسوة' },
                { value: 'documents', label: 'الوثائق' },
                { value: 'users', label: 'المستخدمين' },
                { value: 'settings', label: 'الإعدادات' },
                { value: 'backups', label: 'النسخ الاحتياطي' }
            ];

            // حفظ القيمة المحددة حالياً
            const currentValue = tableFilter.value;

            tableFilter.innerHTML = '';
            for (const t of tables) {
                const option = document.createElement('option');
                option.value = t.value;
                option.textContent = t.label;
                if (t.value === currentValue) {
                    option.selected = true;
                }
                tableFilter.appendChild(option);
            }
        } catch (error) {
            console.error('❌ خطأ في تعبئة قائمة الجداول:', error);
        }
    }

    async function populateUserFilter() {
        const userFilter = document.getElementById('filterUser');
        if (!userFilter) return;

        try {
            const users = await apiGet('/api/users');
            if (!users || !Array.isArray(users)) {
                console.warn('⚠️ لا توجد بيانات مستخدمين لعرضها');
                return;
            }

            // حفظ القيمة المحددة حالياً
            const currentValue = userFilter.value;

            userFilter.innerHTML = '';
            const allOption = document.createElement('option');
            allOption.value = '';
            allOption.textContent = 'جميع المستخدمين';
            userFilter.appendChild(allOption);

            for (const user of users) {
                const option = document.createElement('option');
                option.value = user.id;
                option.textContent = user.full_name || user.username || 'مستخدم';
                if (option.value == currentValue) {
                    option.selected = true;
                }
                userFilter.appendChild(option);
            }
        } catch (error) {
            console.error('❌ خطأ في تعبئة قائمة المستخدمين:', error);
        }
    }

    // ============================================================
    // 7. الفلاتر والبحث
    // ============================================================

    function setupFilters() {
        const searchInput = document.getElementById('searchLogs');
        const actionFilter = document.getElementById('filterAction');
        const tableFilter = document.getElementById('filterTable');
        const userFilter = document.getElementById('filterUser');
        const dateFrom = document.getElementById('filterDateFrom');
        const dateTo = document.getElementById('filterDateTo');
        const clearBtn = document.getElementById('clearFiltersBtn');

        const filters = [searchInput, actionFilter, tableFilter, userFilter, dateFrom, dateTo];
        filters.forEach(filter => {
            if (filter) {
                filter.addEventListener('change', loadLogs);
                filter.addEventListener('keyup', function(e) {
                    if (e.key === 'Enter') loadLogs();
                });
            }
        });

        if (clearBtn) {
            clearBtn.addEventListener('click', function() {
                if (searchInput) searchInput.value = '';
                if (actionFilter) actionFilter.value = '';
                if (tableFilter) tableFilter.value = '';
                if (userFilter) userFilter.value = '';
                if (dateFrom) dateFrom.value = '';
                if (dateTo) dateTo.value = '';
                loadLogs();
            });
        }

        populateTableFilter();
        populateUserFilter();
    }

    // ============================================================
    // 8. أزرار الإجراءات
    // ============================================================

    function setupActions() {
        // تصدير
        const exportBtn = document.getElementById('exportLogsBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', function() {
                showToast('جاري تحضير ملف التصدير...', 'info');
            });
        }

        // طباعة
        const printBtn = document.getElementById('printLogsBtn');
        if (printBtn) {
            printBtn.addEventListener('click', function() {
                window.print();
            });
        }

        // تحديث
        const refreshBtn = document.getElementById('refreshLogsBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', function() {
                loadLogs();
                showToast('تم تحديث الجدول', 'success');
            });
        }
    }

    // ============================================================
    // 9. تهيئة الصفحة
    // ============================================================

    function initPage() {
        if (!document.getElementById(TABLE_ID)) {
            console.warn('⚠️ عنصر الجدول غير موجود، تخطي تهيئة logs.js');
            return;
        }

        loadLogs();
        setupFilters();
        setupActions();

        console.log('✅ صفحة سجل العمليات جاهزة للعمل (نسخة مُصحَّحة)');
    }

    // تنفيذ التهيئة
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPage);
    } else {
        initPage();
    }

    // تصدير الدوال العامة
    window.logs = {
        loadLogs: loadLogs,
        showLogDetails: showLogDetails,
        formatJSON: formatJSON,
        getActionBadge: getActionBadge
    };

})();