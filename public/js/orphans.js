// ============================================================
// orphans.js - إدارة الأيتام (القائمة الرئيسية)
// الإصدار: 2.0.1 (مُكتَب بالكامل)
// الهدف: عرض وإدارة قائمة الأيتام مع كافة الإجراءات
// ============================================================

(function() {
    'use strict';

    // ===== المتغيرات العامة =====
    let dataTable = null;
    const TABLE_ID = 'orphansTable';
    const TABLE_BODY = 'orphansTableBody';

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

    const apiPut = window.apiPut || async function(url, data) {
        const res = await fetch(url, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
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

    const formatDate = window.formatDate || function(dateStr) {
        if (!dateStr) return '—';
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            return d.toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
        } catch { return dateStr; }
    };

    const formatNumber = window.formatNumber || function(num) {
        if (num === undefined || num === null || isNaN(num)) return '0';
        return Number(num).toLocaleString('ar-EG');
    };

    // ============================================================
    // 1. جلب البيانات وعرض الجدول
    // ============================================================

    async function loadOrphans() {
        const tbody = document.getElementById(TABLE_BODY);
        if (!tbody) return;

        try {
            // قراءة الفلاتر
            const search = document.getElementById('searchOrphans')?.value || '';
            const status = document.getElementById('filterStatus')?.value || '';
            const gender = document.getElementById('filterGender')?.value || '';
            const archived = document.getElementById('filterArchived')?.value || '';

            const params = new URLSearchParams();
            if (search) params.append('search', search);
            if (status) params.append('status', status);
            if (gender) params.append('gender', gender);
            if (archived !== '') params.append('archived', archived);

            const url = `/api/orphans?${params.toString()}`;
            const orphans = await apiGet(url);

            // تدمير الجدول القديم
            if (dataTable) {
                dataTable.destroy();
                dataTable = null;
            }

            if (!orphans || orphans.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="9" class="text-center text-muted py-4">
                            <i class="fas fa-inbox fa-2x d-block mb-2 opacity-25"></i>
                            لا توجد أيتام لعرضهم
                        </td>
                    </tr>
                `;
                updateStats([]);
                return;
            }

            let html = '';
            for (let i = 0; i < orphans.length; i++) {
                const o = orphans[i];
                const statusBadge = getStatusBadge(o.orphan_status);
                const archivedBadge = o.is_archived ? '<span class="badge-status badge-archived">مؤرشف</span>' : '';
                html += `
                    <tr>
                        <td>${o.orphan_code || '—'}</td>
                        <td>${o.full_name || '—'}</td>
                        <td>${o.gender || '—'}</td>
                        <td>${formatDate(o.birth_date)}</td>
                        <td>${o.family_name || '—'}</td>
                        <td>${o.residence_type || '—'}</td>
                        <td>${statusBadge} ${archivedBadge}</td>
                        <td>
                            <div class="btn-group btn-group-sm" role="group">
                                <button class="btn btn-outline-primary view-btn" data-id="${o.id}" title="عرض">
                                    <i class="fas fa-eye"></i>
                                </button>
                                <button class="btn btn-outline-warning edit-btn" data-id="${o.id}" title="تعديل">
                                    <i class="fas fa-edit"></i>
                                </button>
                                ${!o.is_archived ? `
                                    <button class="btn btn-outline-secondary archive-btn" data-id="${o.id}" title="أرشفة">
                                        <i class="fas fa-archive"></i>
                                    </button>
                                ` : ''}
                                <button class="btn btn-outline-danger delete-btn" data-id="${o.id}" title="حذف نهائي">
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
                    order: [[0, 'asc']],
                    columnDefs: [
                        { orderable: false, targets: [7] }
                    ],
                    drawCallback: function() {
                        bindTableEvents();
                    }
                });
            } else {
                console.warn('⚠️ DataTables غير محمل، سيتم ربط الأحداث يدوياً');
                bindTableEvents();
            }

            updateStats(orphans);

        } catch (error) {
            console.error('❌ خطأ في جلب الأيتام:', error);
            tbody.innerHTML = `
                <tr>
                    <td colspan="9" class="text-center text-danger py-4">
                        <i class="fas fa-exclamation-circle fa-2x d-block mb-2"></i>
                        حدث خطأ في تحميل البيانات
                        <br>
                        <button class="btn btn-sm btn-outline-secondary mt-2" onclick="location.reload()">
                            <i class="fas fa-sync"></i> إعادة المحاولة
                        </button>
                    </td>
                </tr>
            `;
            showToast('حدث خطأ في تحميل قائمة الأيتام', 'error');
        }
    }

    // ============================================================
    // 2. دوال مساعدة
    // ============================================================

    function getStatusBadge(status) {
        const map = {
            'نشط': 'badge-active',
            'منقطع': 'badge-paused',
            'منتهي': 'badge-ended',
            'خريج': 'badge-graduate',
            'مفصول': 'badge-dismissed',
            'منسحب': 'badge-dropout'
        };
        const cls = map[status] || 'badge-inactive';
        return `<span class="badge-status ${cls}">${status || 'غير محدد'}</span>`;
    }

    function getResidenceBadge(type) {
        if (type === 'داخلي') return '<span class="badge-status badge-info">داخلي</span>';
        if (type === 'خارجي') return '<span class="badge-status badge-success">خارجي</span>';
        return '<span class="badge-status badge-secondary">غير محدد</span>';
    }

    async function updateStats(orphans) {
        try {
            const total = orphans?.length || 0;
            let active = 0, paused = 0, ended = 0;
            if (orphans) {
                for (const o of orphans) {
                    if (o.orphan_status === 'نشط') active++;
                    else if (o.orphan_status === 'منقطع') paused++;
                    else if (o.orphan_status === 'منتهي') ended++;
                }
            }
            const statTotal = document.getElementById('statTotal');
            if (statTotal) statTotal.textContent = formatNumber(total);
            const statActive = document.getElementById('statActive');
            if (statActive) statActive.textContent = formatNumber(active);
            const statPaused = document.getElementById('statPaused');
            if (statPaused) statPaused.textContent = formatNumber(paused);
            const statEnded = document.getElementById('statEnded');
            if (statEnded) statEnded.textContent = formatNumber(ended);
        } catch (error) {
            console.error('❌ خطأ في تحديث الإحصائيات:', error);
        }
    }

    // ============================================================
    // 3. ربط الأحداث
    // ============================================================

    function bindTableEvents() {
        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.removeEventListener('click', handleViewBtn);
            btn.addEventListener('click', handleViewBtn);
        });
        document.querySelectorAll('.edit-btn').forEach(btn => {
            btn.removeEventListener('click', handleEditBtn);
            btn.addEventListener('click', handleEditBtn);
        });
        document.querySelectorAll('.archive-btn').forEach(btn => {
            btn.removeEventListener('click', handleArchiveBtn);
            btn.addEventListener('click', handleArchiveBtn);
        });
        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.removeEventListener('click', handleDeleteBtn);
            btn.addEventListener('click', handleDeleteBtn);
        });
    }

    function handleViewBtn(e) {
        const id = this.dataset.id;
        showOrphanDetails(id);
    }

    function handleEditBtn(e) {
        const id = this.dataset.id;
        window.location.href = `/orphan-form?id=${id}`;
    }

    function handleArchiveBtn(e) {
        const id = this.dataset.id;
        archiveOrphan(id);
    }

    function handleDeleteBtn(e) {
        const id = this.dataset.id;
        deleteOrphan(id);
    }

    // ============================================================
    // 4. أرشفة يتيم
    // ============================================================

    async function archiveOrphan(id) {
        const confirmed = await showConfirm(
            '⚠️ هل أنت متأكد من أرشفة هذا اليتيم؟<br>يمكن استعادته لاحقاً.',
            'تأكيد الأرشفة'
        );
        if (!confirmed) return;

        try {
            const result = await apiDelete(`/api/orphans/${id}/archive`);
            if (result.success) {
                showToast('تمت أرشفة اليتيم بنجاح', 'success');
                loadOrphans();
            }
        } catch (error) {
            console.error('❌ خطأ في أرشفة اليتيم:', error);
            showToast('حدث خطأ في أرشفة اليتيم', 'error');
        }
    }

    // ============================================================
    // 5. حذف نهائي
    // ============================================================

    async function deleteOrphan(id) {
        const confirmed = await showConfirm(
            '⚠️ هل أنت متأكد من حذف هذا اليتيم نهائياً؟<br><strong>لا يمكن التراجع عن هذا الإجراء!</strong>',
            'تأكيد الحذف النهائي'
        );
        if (!confirmed) return;

        try {
            const result = await apiDelete(`/api/orphans/${id}`);
            if (result.success) {
                showToast('تم حذف اليتيم نهائياً', 'success');
                loadOrphans();
            }
        } catch (error) {
            console.error('❌ خطأ في حذف اليتيم:', error);
            showToast('حدث خطأ في حذف اليتيم', 'error');
        }
    }

    // ============================================================
    // 6. عرض تفاصيل اليتيم (مودال)
    // ============================================================

    async function showOrphanDetails(id) {
        const modalBody = document.getElementById('orphanDetailBody');
        if (!modalBody) {
            console.warn('⚠️ عنصر orphanDetailBody غير موجود');
            return;
        }

        const modalElement = document.getElementById('orphanDetailModal');
        if (!modalElement) {
            console.warn('⚠️ عنصر orphanDetailModal غير موجود');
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
            const orphan = await apiGet(`/api/orphans/${id}`);
            if (!orphan) {
                modalBody.innerHTML = `
                    <div class="text-center text-danger py-4">
                        <i class="fas fa-exclamation-circle fa-2x"></i>
                        <p class="mt-2">اليتيم غير موجود</p>
                    </div>
                `;
                return;
            }

            modalBody.innerHTML = `
                <div class="row g-3">
                    <div class="col-md-6">
                        <div class="section-title">معلومات شخصية</div>
                        <div class="info-item"><strong>الرمز:</strong> ${orphan.orphan_code || '—'}</div>
                        <div class="info-item"><strong>الاسم الكامل:</strong> ${orphan.full_name || '—'}</div>
                        <div class="info-item"><strong>الجنس:</strong> ${orphan.gender || '—'}</div>
                        <div class="info-item"><strong>تاريخ الميلاد:</strong> ${formatDate(orphan.birth_date)}</div>
                        <div class="info-item"><strong>مكان الميلاد:</strong> ${orphan.birth_place || '—'}</div>
                        <div class="info-item"><strong>الجنسية:</strong> ${orphan.nationality || '—'}</div>
                        <div class="info-item"><strong>رقم الهوية:</strong> ${orphan.id_number || '—'}</div>
                        <div class="info-item"><strong>الحالة الصحية:</strong> ${orphan.health_status || '—'}</div>
                        <div class="info-item"><strong>نوع الإعاقة:</strong> ${orphan.disability_type || '—'}</div>
                        <div class="info-item"><strong>فصيلة الدم:</strong> ${orphan.blood_type || '—'}</div>
                    </div>
                    <div class="col-md-6">
                        <div class="section-title">معلومات الأسرة</div>
                        <div class="info-item"><strong>الأسرة:</strong> ${orphan.family_name || '—'}</div>
                        <div class="info-item"><strong>حالة الأب:</strong> ${orphan.father_status || '—'}</div>
                        <div class="info-item"><strong>تاريخ وفاة الأب:</strong> ${formatDate(orphan.father_death_date)}</div>
                        <div class="info-item"><strong>سبب وفاة الأب:</strong> ${orphan.father_death_cause || '—'}</div>
                        <div class="info-item"><strong>حالة الأم:</strong> ${orphan.mother_status || '—'}</div>
                        <div class="info-item"><strong>اسم الأم:</strong> ${orphan.mother_name || '—'}</div>
                        <div class="info-item"><strong>هاتف الأم:</strong> ${orphan.mother_phone || '—'}</div>
                        
                        <div class="section-title mt-3">معلومات تعليمية</div>
                        <div class="info-item"><strong>المدرسة:</strong> ${orphan.school_name || '—'}</div>
                        <div class="info-item"><strong>المرحلة:</strong> ${orphan.education_level || '—'}</div>
                        <div class="info-item"><strong>الصف:</strong> ${orphan.grade || '—'}</div>
                        <div class="info-item"><strong>العام الدراسي:</strong> ${orphan.academic_year || '—'}</div>
                        
                        <div class="section-title mt-3">حالة اليتيم</div>
                        <div class="info-item"><strong>نوع الإقامة:</strong> ${getResidenceBadge(orphan.residence_type)}</div>
                        <div class="info-item"><strong>حالة الملف:</strong> ${orphan.file_status === 'مكتمل' ? '✅ مكتمل' : '⚠️ ناقص'}</div>
                        <div class="info-item"><strong>حالة اليتيم:</strong> ${getStatusBadge(orphan.orphan_status)}</div>
                        <div class="info-item"><strong>تاريخ التسجيل:</strong> ${formatDate(orphan.admission_date)}</div>
                        <div class="info-item"><strong>تاريخ الانتهاء:</strong> ${formatDate(orphan.release_date) || '—'}</div>
                        <div class="info-item"><strong>سبب الانتهاء:</strong> ${orphan.release_reason || '—'}</div>
                    </div>
                    <div class="col-12">
                        <div class="section-title">ملاحظات</div>
                        <div class="p-2 bg-dark rounded">${orphan.notes || 'لا توجد ملاحظات'}</div>
                    </div>
                </div>
            `;

        } catch (error) {
            console.error('❌ خطأ في جلب بيانات اليتيم:', error);
            modalBody.innerHTML = `
                <div class="text-center text-danger py-4">
                    <i class="fas fa-exclamation-circle fa-2x"></i>
                    <p class="mt-2">حدث خطأ في تحميل البيانات</p>
                </div>
            `;
            showToast('حدث خطأ في تحميل بيانات اليتيم', 'error');
        }
    }

    // ============================================================
    // 7. الفلاتر والبحث
    // ============================================================

    function setupFilters() {
        const searchInput = document.getElementById('searchOrphans');
        const statusFilter = document.getElementById('filterStatus');
        const genderFilter = document.getElementById('filterGender');
        const archivedFilter = document.getElementById('filterArchived');
        const clearBtn = document.getElementById('clearFiltersBtn');

        const filters = [searchInput, statusFilter, genderFilter, archivedFilter];
        filters.forEach(filter => {
            if (filter) {
                filter.addEventListener('change', loadOrphans);
                filter.addEventListener('keyup', function(e) {
                    if (e.key === 'Enter') loadOrphans();
                });
            }
        });

        if (clearBtn) {
            clearBtn.addEventListener('click', function() {
                if (searchInput) searchInput.value = '';
                if (statusFilter) statusFilter.value = '';
                if (genderFilter) genderFilter.value = '';
                if (archivedFilter) archivedFilter.value = '';
                loadOrphans();
            });
        }
    }

    // ============================================================
    // 8. أزرار الإجراءات
    // ============================================================

    function setupActions() {
        // زر إضافة يتيم
        const addBtn = document.getElementById('addOrphanBtn');
        if (addBtn) {
            addBtn.addEventListener('click', function() {
                window.location.href = '/orphan-form';
            });
        }

        // زر تصدير
        const exportBtn = document.getElementById('exportOrphansBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', function() {
                showToast('جاري تحضير ملف التصدير...', 'info');
            });
        }

        // زر طباعة
        const printBtn = document.getElementById('printOrphansBtn');
        if (printBtn) {
            printBtn.addEventListener('click', function() {
                window.print();
            });
        }

        // زر تحديث
        const refreshBtn = document.getElementById('refreshOrphansBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', function() {
                loadOrphans();
                showToast('تم تحديث الجدول', 'success');
            });
        }
    }

    // ============================================================
    // 9. تهيئة الصفحة
    // ============================================================

    function initPage() {
        if (!document.getElementById(TABLE_ID)) {
            console.warn('⚠️ عنصر الجدول غير موجود، تخطي تهيئة orphans.js');
            return;
        }

        loadOrphans();
        setupFilters();
        setupActions();

        console.log('✅ صفحة الأيتام جاهزة للعمل (نسخة مُكتملة)');
    }

    // تنفيذ التهيئة
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPage);
    } else {
        initPage();
    }

    // تصدير الدوال العامة
    window.orphans = {
        loadOrphans: loadOrphans,
        showOrphanDetails: showOrphanDetails,
        archiveOrphan: archiveOrphan,
        deleteOrphan: deleteOrphan
    };

})();