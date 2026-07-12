// ============================================================
// reports.js - نظام التقارير الشامل (النسخة النهائية 3.3 - مُصلحة)
// الإصدار: 2.3.4 (مُصحَّح ومُحسَّن)
// ============================================================

(function() {
    'use strict';

    // ============================================================
    // 1. دوال مساعدة احتياطية (في حال عدم تحميل app.js)
    // ============================================================

    const apiGet = window.apiGet || async function(url) {
        const res = await fetch(url, { method: 'GET', credentials: 'include', headers: { 'Content-Type': 'application/json' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    };

    const showToast = window.showToast || function(message, type = 'info') {
        alert(message);
    };

    const formatNumber = window.formatNumber || function(num) {
        if (num === undefined || num === null || isNaN(num)) return '0';
        return Number(num).toLocaleString('ar-EG');
    };

    const formatDate = window.formatDate || function(dateStr) {
        if (!dateStr) return '—';
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            return d.toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
        } catch { return dateStr; }
    };

    const formatCurrency = window.formatCurrency || function(amount) {
        if (!amount && amount !== 0) return '0 ريال';
        return `${Number(amount).toLocaleString('ar-EG')} ريال`;
    };

    const showConfirm = window.showConfirm || function(message) {
        return Promise.resolve(confirm(message));
    };

    // ============================================================
    // 2. المتغيرات العامة
    // ============================================================

    let dataTable = null;
    let currentReportData = [];
    let currentReportColumns = [];
    let selectedColumns = [];
    let reportTypeConfig = null;
    let isRendering = false;

    // ============================================================
    // 3. تعريف جميع أنواع التقارير (كاملة)
    // ============================================================

    const REPORT_TYPES = {
        'orphans-list': {
            name: 'كشف الأيتام (عام)',
            endpoint: '/api/orphans',
            columns: [
                { key: 'orphan_code', label: 'الرمز' },
                { key: 'full_name', label: 'الاسم الكامل' },
                { key: 'gender', label: 'الجنس' },
                { key: 'birth_date', label: 'تاريخ الميلاد' },
                { key: 'family_name', label: 'الأسرة' },
                { key: 'residence_type', label: 'نوع الإقامة' },
                { key: 'orphan_status', label: 'الحالة' },
                { key: 'admission_date', label: 'تاريخ التسجيل' }
            ]
        },
        'orphans-by-grade': {
            name: 'كشف حسب الصف',
            endpoint: '/api/orphans',
            columns: [
                { key: 'full_name', label: 'الاسم' },
                { key: 'grade', label: 'الصف' },
                { key: 'school_name', label: 'المدرسة' },
                { key: 'gender', label: 'الجنس' },
                { key: 'orphan_status', label: 'الحالة' }
            ]
        },
        'orphans-by-age': {
            name: 'كشف حسب العمر',
            endpoint: '/api/orphans',
            columns: [
                { key: 'full_name', label: 'الاسم' },
                { key: 'birth_date', label: 'تاريخ الميلاد' },
                { key: 'age', label: 'العمر' },
                { key: 'gender', label: 'الجنس' },
                { key: 'orphan_status', label: 'الحالة' }
            ]
        },
        'orphans-by-school': {
            name: 'كشف حسب المدرسة',
            endpoint: '/api/orphans',
            columns: [
                { key: 'full_name', label: 'الاسم' },
                { key: 'school_name', label: 'المدرسة' },
                { key: 'grade', label: 'الصف' },
                { key: 'gender', label: 'الجنس' },
                { key: 'orphan_status', label: 'الحالة' }
            ]
        },
        'orphans-by-residence': {
            name: 'كشف حسب القسم',
            endpoint: '/api/orphans',
            columns: [
                { key: 'full_name', label: 'الاسم' },
                { key: 'residence_type', label: 'القسم' },
                { key: 'family_name', label: 'الأسرة' },
                { key: 'orphan_status', label: 'الحالة' }
            ]
        },
        'orphans-internal': {
            name: 'كشف بالقسم الداخلي',
            endpoint: '/api/orphans?residence=داخلي',
            columns: [
                { key: 'full_name', label: 'الاسم' },
                { key: 'family_name', label: 'الأسرة' },
                { key: 'orphan_status', label: 'الحالة' },
                { key: 'admission_date', label: 'تاريخ التسجيل' }
            ]
        },
        'orphans-by-status': {
            name: 'كشف حسب الحالة',
            endpoint: '/api/orphans',
            columns: [
                { key: 'full_name', label: 'الاسم' },
                { key: 'orphan_status', label: 'الحالة' },
                { key: 'gender', label: 'الجنس' },
                { key: 'family_name', label: 'الأسرة' }
            ]
        },
        'orphans-incomplete-files': {
            name: 'كشف الملفات الناقصة',
            endpoint: '/api/orphans?file_status=ناقص',
            columns: [
                { key: 'full_name', label: 'الاسم' },
                { key: 'orphan_code', label: 'الرمز' },
                { key: 'family_name', label: 'الأسرة' },
                { key: 'orphan_status', label: 'الحالة' }
            ]
        },
        'orphans-graduates': {
            name: 'كشف الخريجين',
            endpoint: '/api/orphans?status=خريج',
            columns: [
                { key: 'full_name', label: 'الاسم' },
                { key: 'gender', label: 'الجنس' },
                { key: 'family_name', label: 'الأسرة' },
                { key: 'release_date', label: 'تاريخ التخرج' }
            ]
        },
        'orphans-dismissed': {
            name: 'كشف المفصولين',
            endpoint: '/api/orphans?status=مفصول',
            columns: [
                { key: 'full_name', label: 'الاسم' },
                { key: 'gender', label: 'الجنس' },
                { key: 'family_name', label: 'الأسرة' },
                { key: 'release_reason', label: 'سبب الفصل' }
            ]
        },
        'orphans-dropouts': {
            name: 'كشف المنسحبين',
            endpoint: '/api/orphans?status=منسحب',
            columns: [
                { key: 'full_name', label: 'الاسم' },
                { key: 'gender', label: 'الجنس' },
                { key: 'family_name', label: 'الأسرة' },
                { key: 'release_reason', label: 'سبب الانسحاب' }
            ]
        },
        'aid-report': {
            name: 'كشف المساعدات',
            endpoint: '/api/aid',
            columns: [
                { key: 'orphan_name', label: 'اليتيم' },
                { key: 'aid_type_name', label: 'نوع المساعدة' },
                { key: 'aid_date', label: 'التاريخ' },
                { key: 'amount', label: 'المبلغ' },
                { key: 'distribution_method', label: 'طريقة التوزيع' }
            ]
        },
        'clothing-report': {
            name: 'كشف الكسوة',
            endpoint: '/api/clothing',
            columns: [
                { key: 'orphan_name', label: 'اليتيم' },
                { key: 'distribution_date', label: 'تاريخ التوزيع' },
                { key: 'season', label: 'الموسم' },
                { key: 'clothing_type', label: 'نوع الملابس' },
                { key: 'quantity', label: 'الكمية' },
                { key: 'total_price', label: 'السعر الإجمالي' }
            ]
        },
        'orphans-by-sponsor': {
            name: 'كشف حسب الجهة الداعمة',
            endpoint: '/api/sponsorships',
            columns: [
                { key: 'orphan_name', label: 'اليتيم' },
                { key: 'sponsor_name', label: 'الجهة الداعمة' },
                { key: 'monthly_amount', label: 'المبلغ الشهري' },
                { key: 'status', label: 'حالة الكفالة' }
            ]
        }
    };

    // ============================================================
    // 4. دوال مساعدة
    // ============================================================

    function safeFormat(value) {
        if (value === undefined || value === null || value === '') return '—';
        if (typeof value === 'string' && value.match(/^\d{4}-\d{2}-\d{2}/)) {
            return formatDate(value);
        }
        if (typeof value === 'number') {
            return formatNumber(value);
        }
        return value;
    }

    function getColumnsFromConfig(config) {
        return config.columns.map(function(col) {
            return { key: col.key, label: col.label };
        });
    }

    // دالة آمنة لتدمير DataTable الحالي دون رمي استثناء
    function safeDestroyDataTable() {
        if (!dataTable) return;
        try {
            dataTable.destroy();
        } catch (e) {
            console.warn('⚠️ تم تجاهل خطأ عند تدمير DataTable:', e);
        }
        dataTable = null;
        window.dataTable = null;
    }

    // ============================================================
    // 5. جلب بيانات التقرير
    // ============================================================

    async function fetchReportData(reportType) {
        const config = REPORT_TYPES[reportType];
        if (!config) {
            showToast('نوع التقرير غير مدعوم', 'error');
            return null;
        }

        try {
            const data = await apiGet(config.endpoint);
            if (!Array.isArray(data)) {
                return [];
            }
            return data;
        } catch (error) {
            console.error('❌ خطأ في جلب بيانات التقرير:', error);
            showToast('فشل تحميل البيانات: ' + (error.message || ''), 'error');
            return null;
        }
    }

    // ============================================================
    // 6. عرض الجدول وتحديث المتغيرات العالمية
    // ============================================================

    function renderReportTable(data, columns, keepSelection) {
        if (isRendering) return;
        isRendering = true;

        const tbody = document.getElementById('reportTableBody');
        const thead = document.getElementById('reportTableHead');
        if (!tbody || !thead) {
            isRendering = false;
            return;
        }

        // بناء رأس الجدول
        let headerHtml = '<th style="width:40px;">#</th>';
        columns.forEach(function(col) {
            headerHtml += '<th>' + col.label + '</th>';
        });
        thead.innerHTML = '<tr>' + headerHtml + '</tr>';

        // بناء جسم الجدول
        if (!data || data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="' + (columns.length + 1) + '" class="text-center text-muted py-4">' +
                '<i class="fas fa-inbox fa-2x d-block mb-2 opacity-25"></i>لا توجد بيانات لعرضها' +
                '</td></tr>';
            safeDestroyDataTable();
            updateStats([]);
            isRendering = false;
            return;
        }

        let rows = '';
        data.forEach(function(row, index) {
            rows += '<tr><td>' + (index + 1) + '</td>';
            columns.forEach(function(col) {
                var val = row[col.key];
                rows += '<td>' + safeFormat(val) + '</td>';
            });
            rows += '</tr>';
        });
        tbody.innerHTML = rows;

        // تحديث المتغيرات العامة
        currentReportData = data;
        currentReportColumns = columns;
        if (!keepSelection) {
            selectedColumns = columns.map(function(col) { return col.key; });
        }

        // تصدير المتغيرات إلى window
        window.currentReportData = currentReportData;
        window.currentReportColumns = currentReportColumns;
        window.selectedColumns = selectedColumns;
        window.reportTypeConfig = reportTypeConfig;

        // إعادة تهيئة DataTables (بأمان)
        safeDestroyDataTable();

        var table = document.getElementById('reportTable');
        if (table && typeof $ !== 'undefined' && $.fn.DataTable) {
            try {
                dataTable = $(table).DataTable({
                    language: {
                        url: '//cdn.datatables.net/plug-ins/1.13.8/i18n/ar.json'
                    },
                    pageLength: 25,
                    order: [[0, 'asc']],
                    columnDefs: [
                        { orderable: false, targets: [0] }
                    ]
                });
                window.dataTable = dataTable;
            } catch (e) {
                console.warn('⚠️ DataTables تهيئة بديلة:', e);
                dataTable = null;
                window.dataTable = null;
            }
        } else {
            console.warn('⚠️ DataTables غير متاح، سيتم عرض الجدول بدون تنسيق متقدم');
            dataTable = null;
            window.dataTable = null;
        }

        updateStats(data);
        console.log('✅ تم عرض التقرير (' + data.length + ' سجل)');
        isRendering = false;
    }

    // ============================================================
    // 7. تحديث الإحصائيات
    // ============================================================

    function updateStats(data) {
        const total = (data && data.length) || 0;
        let active = 0;
        if (data && data.length > 0) {
            data.forEach(function(item) {
                if (item.orphan_status === 'نشط' || item.status === 'نشطة') active++;
            });
        }
        const statTotal = document.getElementById('statTotal');
        if (statTotal) statTotal.textContent = total;

        const statActive = document.getElementById('statActive');
        if (statActive) statActive.textContent = active;

        const statOther = document.getElementById('statOther');
        if (statOther) statOther.textContent = total - active;
    }

    // ============================================================
    // 8. اختيار الأعمدة
    // ============================================================

    function setupColumnSelector(columns) {
        var container = document.getElementById('columnsTags');
        if (!container) {
            console.warn('⚠️ عنصر columnsTags غير موجود');
            return;
        }

        var currentSelection = selectedColumns.length ? selectedColumns : columns.map(function(c) { return c.key; });

        container.innerHTML = columns.map(function(col) {
            var isActive = currentSelection.indexOf(col.key) !== -1;
            return '<span class="col-tag ' + (isActive ? 'active' : '') + '" data-key="' + col.key + '">' +
                '<i class="fas ' + (isActive ? 'fa-check-circle' : 'fa-circle') + '"></i> ' + col.label +
                '</span>';
        }).join('');

        selectedColumns = columns.filter(function(col) {
            return currentSelection.indexOf(col.key) !== -1;
        }).map(function(col) { return col.key; });
        window.selectedColumns = selectedColumns;

        // إزالة المستمعات القديمة ثم إضافة الجديدة
        container.removeEventListener('click', handleColumnTagClick);
        container.addEventListener('click', handleColumnTagClick);

        var selectAllBtn = document.getElementById('selectAllColumns');
        var deselectAllBtn = document.getElementById('deselectAllColumns');

        if (selectAllBtn) {
            var newSelectAll = selectAllBtn.cloneNode(true);
            selectAllBtn.parentNode.replaceChild(newSelectAll, selectAllBtn);
            newSelectAll.addEventListener('click', function(e) {
                e.preventDefault();
                selectAllColumns();
            });
        }

        if (deselectAllBtn) {
            var newDeselectAll = deselectAllBtn.cloneNode(true);
            deselectAllBtn.parentNode.replaceChild(newDeselectAll, deselectAllBtn);
            newDeselectAll.addEventListener('click', function(e) {
                e.preventDefault();
                deselectAllColumns();
            });
        }
    }

    function handleColumnTagClick(e) {
        var tag = e.target.closest('.col-tag');
        if (!tag) return;

        var key = tag.dataset.key;
        var isActive = tag.classList.contains('active');

        if (isActive) {
            tag.classList.remove('active');
            tag.querySelector('i').className = 'fas fa-circle';
            selectedColumns = selectedColumns.filter(function(k) { return k !== key; });
        } else {
            tag.classList.add('active');
            tag.querySelector('i').className = 'fas fa-check-circle';
            if (selectedColumns.indexOf(key) === -1) {
                selectedColumns.push(key);
            }
        }
        window.selectedColumns = selectedColumns;

        var filteredColumns = currentReportColumns.filter(function(col) {
            return selectedColumns.indexOf(col.key) !== -1;
        });
        renderReportTable(currentReportData, filteredColumns, true);
    }

    function selectAllColumns() {
        var container = document.getElementById('columnsTags');
        if (!container) return;

        container.querySelectorAll('.col-tag').forEach(function(tag) {
            tag.classList.add('active');
            tag.querySelector('i').className = 'fas fa-check-circle';
            var key = tag.dataset.key;
            if (selectedColumns.indexOf(key) === -1) {
                selectedColumns.push(key);
            }
        });
        window.selectedColumns = selectedColumns;

        var filteredColumns = currentReportColumns.filter(function(col) {
            return selectedColumns.indexOf(col.key) !== -1;
        });
        renderReportTable(currentReportData, filteredColumns, true);
    }

    function deselectAllColumns() {
        var container = document.getElementById('columnsTags');
        if (!container) return;

        container.querySelectorAll('.col-tag').forEach(function(tag) {
            tag.classList.remove('active');
            tag.querySelector('i').className = 'fas fa-circle';
            var key = tag.dataset.key;
            selectedColumns = selectedColumns.filter(function(k) { return k !== key; });
        });
        window.selectedColumns = selectedColumns;

        var filteredColumns = currentReportColumns.filter(function(col) {
            return selectedColumns.indexOf(col.key) !== -1;
        });
        renderReportTable(currentReportData, filteredColumns, true);
    }

    // ============================================================
    // 9. معالج تغيير نوع التقرير
    // ============================================================

    async function handleReportTypeChange() {
        var reportType = document.getElementById('reportType').value;
        if (!reportType) {
            showToast('يرجى اختيار نوع التقرير', 'warning');
            return;
        }

        var config = REPORT_TYPES[reportType];
        if (!config) {
            showToast('نوع التقرير غير مدعوم', 'error');
            return;
        }

        reportTypeConfig = config;
        window.reportTypeConfig = reportTypeConfig;

        var tbody = document.getElementById('reportTableBody');
        var colSpan = config.columns.length + 1;
        tbody.innerHTML = '<tr><td colspan="' + colSpan + '" class="text-center py-4">' +
            '<i class="fas fa-spinner fa-spin fa-2x"></i>' +
            '<p class="mt-2">جاري تحميل البيانات...</p>' +
            '</td></tr>';

        safeDestroyDataTable();

        var data = await fetchReportData(reportType);
        if (!data) {
            tbody.innerHTML = '<tr><td colspan="' + colSpan + '" class="text-center text-danger py-4">' +
                '<i class="fas fa-exclamation-circle fa-2x"></i>' +
                '<p>حدث خطأ في تحميل البيانات</p>' +
                '</td></tr>';
            return;
        }

        var columns = getColumnsFromConfig(config);
        renderReportTable(data, columns, false);
        setupColumnSelector(columns);
    }

    // ============================================================
    // 10. إعادة ضبط كاملة (تُستخدم من زر "مسح" في الصفحة)
    // ============================================================

    function resetReport() {
        safeDestroyDataTable();
        currentReportData = [];
        currentReportColumns = [];
        selectedColumns = [];
        reportTypeConfig = null;

        window.currentReportData = currentReportData;
        window.currentReportColumns = currentReportColumns;
        window.selectedColumns = selectedColumns;
        window.reportTypeConfig = reportTypeConfig;

        var columnsContainer = document.getElementById('columnsTags');
        if (columnsContainer) columnsContainer.innerHTML = '';

        var tbody = document.getElementById('reportTableBody');
        if (tbody) {
            tbody.innerHTML = '<tr><td colspan="10" class="text-center text-muted py-4">' +
                '<i class="fas fa-info-circle fa-2x d-block mb-2"></i>اختر نوع التقرير لعرض البيانات' +
                '</td></tr>';
        }

        var thead = document.getElementById('reportTableHead');
        if (thead) {
            thead.innerHTML = '';
        }

        updateStats([]);

        showToast('تم إعادة تعيين التقرير', 'info');
    }

    // ============================================================
    // 11. تهيئة الصفحة
    // ============================================================

    function initPage() {
        if (!document.getElementById('reportTable')) {
            console.warn('⚠️ صفحة التقارير غير موجودة');
            return;
        }

        // تهيئة المتغيرات العالمية
        window.currentReportData = currentReportData;
        window.currentReportColumns = currentReportColumns;
        window.selectedColumns = selectedColumns;
        window.reportTypeConfig = reportTypeConfig;
        window.dataTable = dataTable;

        // ربط الأحداث الأساسية
        var reportTypeSelect = document.getElementById('reportType');
        if (reportTypeSelect) {
            reportTypeSelect.addEventListener('change', handleReportTypeChange);
        }

        var resetBtn = document.getElementById('resetReportBtn');
        if (resetBtn) {
            resetBtn.addEventListener('click', resetReport);
        }

        console.log('✅ صفحة التقارير جاهزة (النسخة النهائية 3.4 - مُصلحة)');
    }

    // ============================================================
    // 12. التنفيذ
    // ============================================================

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPage);
    } else {
        initPage();
    }

    // تصدير الدوال والمتغيرات للاستخدام الخارجي
    window.reports = {
        handleReportTypeChange: handleReportTypeChange,
        fetchReportData: fetchReportData,
        renderReportTable: renderReportTable,
        setupColumnSelector: setupColumnSelector,
        selectAllColumns: selectAllColumns,
        deselectAllColumns: deselectAllColumns,
        resetReport: resetReport,
        get currentData() { return currentReportData; },
        get currentColumns() { return currentReportColumns; },
        get selectedCols() { return selectedColumns; },
        get config() { return reportTypeConfig; }
    };

})();