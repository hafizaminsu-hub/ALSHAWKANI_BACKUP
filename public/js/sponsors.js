// ============================================================
// sponsors.js - إدارة الجهات الداعمة
// الإصدار: 2.0.1 (مُصحَّح ومُحسَّن)
// الهدف: عرض وإدارة قائمة الجهات الداعمة (الكفلاء)
// ============================================================

(function() {
    'use strict';

    // ===== المتغيرات العامة =====
    let dataTable = null;
    const TABLE_ID = 'sponsorsTable';
    const TABLE_BODY = 'sponsorsTableBody';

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

    const formatNumber = window.formatNumber || function(num) {
        if (num === undefined || num === null || isNaN(num)) return '0';
        return Number(num).toLocaleString('ar-EG');
    };

    const formatCurrency = window.formatCurrency || function(amount) {
        if (!amount && amount !== 0) return '0 ريال';
        return `${Number(amount).toLocaleString('ar-EG')} ريال`;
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
    // 1. جلب البيانات وعرض الجدول
    // ============================================================

    async function loadSponsors() {
        const tbody = document.getElementById(TABLE_BODY);
        if (!tbody) return;

        try {
            // الحصول على قيم الفلاتر
            const search = document.getElementById('searchSponsors')?.value || '';
            const type = document.getElementById('filterType')?.value || '';
            const active = document.getElementById('filterActive')?.value || '';

            // بناء Query String
            const params = new URLSearchParams();
            if (search) params.append('search', search);
            if (type) params.append('type', type);
            if (active !== '') params.append('is_active', active);

            const url = `/api/sponsors?${params.toString()}`;
            const sponsors = await apiGet(url);

            // إذا كان الجدول مُهيأ مسبقاً، قم بتدميره
            if (dataTable) {
                dataTable.destroy();
                dataTable = null;
            }

            // تعبئة الجدول
            if (!sponsors || sponsors.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="7" class="text-center text-muted py-4">
                            <i class="fas fa-inbox fa-2x d-block mb-2 opacity-25"></i>
                            لا توجد جهات داعمة
                        </td>
                    </tr>
                `;
                updateStats([]);
                return;
            }

            let html = '';
            for (let i = 0; i < sponsors.length; i++) {
                const s = sponsors[i];
                html += `
                    <tr>
                        <td><span class="fw-bold">${s.name || '—'}</span></td>
                        <td><span class="badge bg-secondary bg-opacity-25">${s.type || '—'}</span></td>
                        <td>${s.contact_person || '—'}</td>
                        <td>${s.phone || '—'}</td>
                        <td>${s.email || '—'}</td>
                        <td>${s.is_active ? '<span class="badge-status badge-active">نشط</span>' : '<span class="badge-status badge-inactive">غير نشط</span>'}</td>
                        <td>
                            <div class="btn-group btn-group-sm" role="group">
                                <button class="btn btn-outline-primary view-btn" data-id="${s.id}" title="عرض">
                                    <i class="fas fa-eye"></i>
                                </button>
                                <button class="btn btn-outline-warning edit-btn" data-id="${s.id}" title="تعديل">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="btn btn-outline-danger delete-btn" data-id="${s.id}" title="حذف">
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

            updateStats(sponsors);

        } catch (error) {
            console.error('❌ خطأ في جلب الجهات الداعمة:', error);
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
            showToast('حدث خطأ في تحميل الجهات الداعمة', 'error');
        }
    }

    // ============================================================
    // 2. دوال مساعدة
    // ============================================================

    async function updateStats(sponsors) {
        try {
            const total = sponsors?.length || 0;
            let active = 0, inactive = 0, orgs = 0;

            if (sponsors && sponsors.length > 0) {
                for (const s of sponsors) {
                    if (s.is_active === 1 || s.is_active === true) active++;
                    else inactive++;
                    if (s.type === 'مؤسسة' || s.type === 'شركة' || s.type === 'جمعية') orgs++;
                }
            }

            const statTotal = document.getElementById('statTotal');
            if (statTotal) statTotal.textContent = formatNumber(total);

            const statActive = document.getElementById('statActive');
            if (statActive) statActive.textContent = formatNumber(active);

            const statInactive = document.getElementById('statInactive');
            if (statInactive) statInactive.textContent = formatNumber(inactive);

            const statOrgs = document.getElementById('statOrgs');
            if (statOrgs) statOrgs.textContent = formatNumber(orgs);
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

        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.removeEventListener('click', handleDeleteBtn);
            btn.addEventListener('click', handleDeleteBtn);
        });
    }

    function handleViewBtn(e) {
        const id = this.dataset.id;
        showSponsorDetails(id);
    }

    function handleEditBtn(e) {
        const id = this.dataset.id;
        openEditSponsor(id);
    }

    function handleDeleteBtn(e) {
        const id = this.dataset.id;
        deleteSponsor(id);
    }

    // ============================================================
    // 4. دوال الحذف
    // ============================================================

    async function deleteSponsor(id) {
        const confirmed = await showConfirm(
            '⚠️ هل أنت متأكد من حذف هذه الجهة الداعمة نهائياً؟',
            'تأكيد الحذف النهائي'
        );
        if (!confirmed) return;

        try {
            const result = await apiDelete(`/api/sponsors/${id}`);
            if (result.success) {
                showToast('تم حذف الجهة الداعمة بنجاح', 'success');
                loadSponsors();
            }
        } catch (error) {
            console.error('❌ خطأ في حذف الجهة الداعمة:', error);
            showToast('حدث خطأ في حذف الجهة الداعمة', 'error');
        }
    }

    // ============================================================
    // 5. عرض تفاصيل الجهة الداعمة (مودال)
    // ============================================================

    async function showSponsorDetails(id) {
        const modalBody = document.getElementById('sponsorDetailBody');
        if (!modalBody) {
            console.warn('⚠️ عنصر sponsorDetailBody غير موجود');
            return;
        }

        const modalElement = document.getElementById('sponsorDetailModal');
        if (!modalElement) {
            console.warn('⚠️ عنصر sponsorDetailModal غير موجود');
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
            // جلب جميع الجهات ثم البحث عن الجهة المطلوبة (بدلاً من استدعاء API منفصل)
            const sponsors = await apiGet('/api/sponsors');
            let sponsor = null;
            for (const s of sponsors) {
                if (s.id == id) {
                    sponsor = s;
                    break;
                }
            }

            if (!sponsor) {
                modalBody.innerHTML = `
                    <div class="text-center text-danger py-4">
                        <i class="fas fa-exclamation-circle fa-2x"></i>
                        <p class="mt-2">الجهة غير موجودة</p>
                    </div>
                `;
                return;
            }

            modalBody.innerHTML = `
                <div class="row g-3">
                    <div class="col-md-6">
                        <div class="section-title">معلومات الجهة</div>
                        <div class="info-item"><strong>الاسم:</strong> ${sponsor.name || '—'}</div>
                        <div class="info-item"><strong>النوع:</strong> ${sponsor.type || '—'}</div>
                        <div class="info-item"><strong>الشخص المسؤول:</strong> ${sponsor.contact_person || '—'}</div>
                        <div class="info-item"><strong>الهاتف:</strong> ${sponsor.phone || '—'}</div>
                        <div class="info-item"><strong>البريد الإلكتروني:</strong> ${sponsor.email || '—'}</div>
                        <div class="info-item"><strong>العنوان:</strong> ${sponsor.address || '—'}</div>
                        <div class="info-item"><strong>الحالة:</strong> ${sponsor.is_active ? 'نشط' : 'غير نشط'}</div>
                    </div>
                    <div class="col-md-6">
                        <div class="section-title">معلومات إضافية</div>
                        <div class="info-item"><strong>تاريخ الإنشاء:</strong> ${formatDateTime(sponsor.created_at)}</div>
                        <div class="info-item"><strong>آخر تحديث:</strong> ${formatDateTime(sponsor.updated_at)}</div>
                        <div class="info-item"><strong>الملاحظات:</strong></div>
                        <div class="p-2 bg-dark rounded">${sponsor.notes || 'لا توجد ملاحظات'}</div>
                    </div>
                </div>
            `;

        } catch (error) {
            console.error('❌ خطأ في جلب بيانات الجهة الداعمة:', error);
            modalBody.innerHTML = `
                <div class="text-center text-danger py-4">
                    <i class="fas fa-exclamation-circle fa-2x"></i>
                    <p class="mt-2">حدث خطأ في تحميل البيانات</p>
                </div>
            `;
            showToast('حدث خطأ في تحميل بيانات الجهة الداعمة', 'error');
        }
    }

    // ============================================================
    // 6. إعادة تعيين النموذج
    // ============================================================

    function resetSponsorForm() {
        const form = document.getElementById('sponsorForm');
        if (form) form.reset();

        const idField = document.getElementById('sponsorId');
        if (idField) idField.value = '';

        const titleEl = document.getElementById('sponsorFormTitle');
        if (titleEl) titleEl.textContent = 'إضافة جهة داعمة';

        const submitBtn = document.getElementById('sponsorSubmitBtn');
        if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ';

        const activeCheck = document.getElementById('sponsorActive');
        if (activeCheck) activeCheck.checked = true;
    }

    // ============================================================
    // 7. إضافة / تعديل جهة داعمة (مودال)
    // ============================================================

    function openAddSponsor() {
        resetSponsorForm();

        const modalElement = document.getElementById('sponsorModal');
        if (!modalElement) {
            showToast('عنصر المودال غير موجود', 'error');
            return;
        }
        const modal = new bootstrap.Modal(modalElement);
        modal.show();
    }

    async function openEditSponsor(id) {
        try {
            const sponsors = await apiGet('/api/sponsors');
            let sponsor = null;
            for (const s of sponsors) {
                if (s.id == id) {
                    sponsor = s;
                    break;
                }
            }

            if (!sponsor) {
                showToast('الجهة غير موجودة', 'error');
                return;
            }

            // تعبئة الحقول
            const idField = document.getElementById('sponsorId');
            if (idField) idField.value = sponsor.id;

            const nameField = document.getElementById('sponsorName');
            if (nameField) nameField.value = sponsor.name || '';

            const typeField = document.getElementById('sponsorType');
            if (typeField) typeField.value = sponsor.type || 'فرد';

            const contactField = document.getElementById('contactPerson');
            if (contactField) contactField.value = sponsor.contact_person || '';

            const phoneField = document.getElementById('sponsorPhone');
            if (phoneField) phoneField.value = sponsor.phone || '';

            const emailField = document.getElementById('sponsorEmail');
            if (emailField) emailField.value = sponsor.email || '';

            const addressField = document.getElementById('sponsorAddress');
            if (addressField) addressField.value = sponsor.address || '';

            const notesField = document.getElementById('sponsorNotes');
            if (notesField) notesField.value = sponsor.notes || '';

            const activeCheck = document.getElementById('sponsorActive');
            if (activeCheck) activeCheck.checked = sponsor.is_active === 1 || sponsor.is_active === true;

            const titleEl = document.getElementById('sponsorFormTitle');
            if (titleEl) titleEl.textContent = 'تعديل جهة داعمة';

            const submitBtn = document.getElementById('sponsorSubmitBtn');
            if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-save"></i> تحديث';

            const modalElement = document.getElementById('sponsorModal');
            if (!modalElement) {
                showToast('عنصر المودال غير موجود', 'error');
                return;
            }
            const modal = new bootstrap.Modal(modalElement);
            modal.show();
        } catch (error) {
            console.error('❌ خطأ في تحميل بيانات الجهة:', error);
            showToast('حدث خطأ في تحميل بيانات الجهة الداعمة', 'error');
        }
    }

    // ============================================================
    // 8. معالج إرسال النموذج
    // ============================================================

    async function handleSponsorSubmit(e) {
        e.preventDefault();

        const submitBtn = document.getElementById('sponsorSubmitBtn');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';
        }

        try {
            const form = document.getElementById('sponsorForm');
            if (!form) throw new Error('النموذج غير موجود');

            const formData = new FormData(form);
            const data = Object.fromEntries(formData);

            // تحويل isActive إلى قيمة رقمية
            data.is_active = data.isActive ? 1 : 0;

            // التحقق من الحقول المطلوبة
            if (!data.name || data.name.trim() === '') {
                showToast('الاسم مطلوب', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ';
                }
                return;
            }

            if (!data.type || data.type.trim() === '') {
                showToast('النوع مطلوب', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ';
                }
                return;
            }

            const sponsorId = document.getElementById('sponsorId')?.value || '';

            let response;
            if (sponsorId) {
                // تعديل
                response = await apiPut(`/api/sponsors/${sponsorId}`, data);
                if (response.success) {
                    showToast('تم تحديث الجهة الداعمة بنجاح', 'success');
                }
            } else {
                // إضافة
                response = await apiPost('/api/sponsors', data);
                if (response.success) {
                    showToast('تم إضافة الجهة الداعمة بنجاح', 'success');
                }
            }

            if (response && response.success) {
                const modal = bootstrap.Modal.getInstance(document.getElementById('sponsorModal'));
                if (modal) modal.hide();
                resetSponsorForm();
                loadSponsors();
            }
        } catch (error) {
            console.error('❌ خطأ في حفظ الجهة الداعمة:', error);
            showToast(error.message || 'حدث خطأ في حفظ الجهة الداعمة', 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ';
            }
        }
    }

    // ============================================================
    // 9. الفلاتر والبحث
    // ============================================================

    function setupFilters() {
        const searchInput = document.getElementById('searchSponsors');
        const typeFilter = document.getElementById('filterType');
        const activeFilter = document.getElementById('filterActive');
        const clearBtn = document.getElementById('clearFiltersBtn');

        const filters = [searchInput, typeFilter, activeFilter];
        filters.forEach(filter => {
            if (filter) {
                filter.addEventListener('change', loadSponsors);
                filter.addEventListener('keyup', function(e) {
                    if (e.key === 'Enter') loadSponsors();
                });
            }
        });

        if (clearBtn) {
            clearBtn.addEventListener('click', function() {
                if (searchInput) searchInput.value = '';
                if (typeFilter) typeFilter.value = '';
                if (activeFilter) activeFilter.value = '';
                loadSponsors();
            });
        }
    }

    // ============================================================
    // 10. أزرار الإجراءات
    // ============================================================

    function setupActions() {
        // إضافة جهة داعمة
        const addBtn = document.getElementById('addSponsorBtn');
        if (addBtn) {
            addBtn.removeEventListener('click', openAddSponsor);
            addBtn.addEventListener('click', openAddSponsor);
        }

        // تحديث
        const refreshBtn = document.getElementById('refreshSponsorsBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', function() {
                loadSponsors();
                showToast('تم تحديث الجدول', 'success');
            });
        }

        // ربط نموذج الإضافة/التعديل
        const form = document.getElementById('sponsorForm');
        if (form) {
            form.removeEventListener('submit', handleSponsorSubmit);
            form.addEventListener('submit', handleSponsorSubmit);
        }
    }

    // ============================================================
    // 11. تهيئة الصفحة
    // ============================================================

    function initPage() {
        if (!document.getElementById(TABLE_ID)) {
            console.warn('⚠️ عنصر الجدول غير موجود، تخطي تهيئة sponsors.js');
            return;
        }

        loadSponsors();
        setupFilters();
        setupActions();

        console.log('✅ صفحة الجهات الداعمة جاهزة للعمل (نسخة مُصحَّحة)');
    }

    // تنفيذ التهيئة
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPage);
    } else {
        initPage();
    }

    // تصدير الدوال العامة
    window.sponsors = {
        loadSponsors: loadSponsors,
        showSponsorDetails: showSponsorDetails,
        openAddSponsor: openAddSponsor,
        openEditSponsor: openEditSponsor,
        deleteSponsor: deleteSponsor,
        resetSponsorForm: resetSponsorForm
    };

})();