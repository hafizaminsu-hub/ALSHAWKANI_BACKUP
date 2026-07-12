// ============================================================
// families.js - إدارة الأسر
// الإصدار: 2.0.1 (مُصحَّح ومُحسَّن)
// الهدف: عرض وإدارة قائمة الأسر مع مودال الإضافة والتعديل
// ============================================================

(function() {
    'use strict';

    // ===== المتغيرات العامة =====
    let dataTable = null;
    const TABLE_ID = 'familiesTable';
    const TABLE_BODY = 'familiesTableBody';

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

    const formatDate = window.formatDate || function(dateStr) {
        if (!dateStr) return '—';
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            return d.toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
        } catch { return dateStr; }
    };

    // ============================================================
    // 1. جلب البيانات وعرض الجدول
    // ============================================================

    async function loadFamilies() {
        const tbody = document.getElementById(TABLE_BODY);
        if (!tbody) return;

        try {
            const search = document.getElementById('searchFamilies')?.value || '';
            const village = document.getElementById('filterVillage')?.value || '';

            const params = new URLSearchParams();
            if (search) params.append('search', search);
            if (village) params.append('village', village);

            const url = `/api/families?${params.toString()}`;
            const families = await apiGet(url);

            // تدمير الجدول القديم
            if (dataTable) {
                dataTable.destroy();
                dataTable = null;
            }

            if (!families || families.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="6" class="text-center text-muted py-4">
                            <i class="fas fa-inbox fa-2x d-block mb-2 opacity-25"></i>
                            لا توجد أسر لعرضها
                        </td>
                    </tr>
                `;
                updateStats([]);
                return;
            }

            let html = '';
            for (let i = 0; i < families.length; i++) {
                const family = families[i];
                html += `
                    <tr>
                        <td><span class="badge bg-secondary bg-opacity-25">${family.family_number || '—'}</span></td>
                        <td>
                            <div class="fw-bold">${family.family_name || '—'}</div>
                            <small class="text-muted">${family.guardian_name || '—'}</small>
                        </td>
                        <td>${family.guardian_phone || '—'}</td>
                        <td>${formatCurrency(family.monthly_income || 0)}</td>
                        <td>
                            <span class="badge bg-info bg-opacity-25 text-light">
                                ${family.orphan_count || 0}
                            </span>
                        </td>
                        <td>
                            <div class="btn-group btn-group-sm" role="group">
                                <button class="btn btn-outline-primary view-btn" data-id="${family.id}" title="عرض">
                                    <i class="fas fa-eye"></i>
                                </button>
                                <button class="btn btn-outline-warning edit-btn" data-id="${family.id}" title="تعديل">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="btn btn-outline-danger delete-btn" data-id="${family.id}" title="حذف">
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
                    order: [[0, 'desc']],
                    columnDefs: [
                        { orderable: false, targets: [5] }
                    ],
                    drawCallback: function() {
                        bindTableEvents();
                    }
                });
            } else {
                console.warn('⚠️ DataTables غير محمل، سيتم ربط الأحداث يدوياً');
                bindTableEvents();
            }

            updateStats(families);

        } catch (error) {
            console.error('❌ خطأ في جلب الأسر:', error);
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center text-danger py-4">
                        <i class="fas fa-exclamation-circle fa-2x d-block mb-2"></i>
                        حدث خطأ في تحميل البيانات
                        <br>
                        <button class="btn btn-sm btn-outline-secondary mt-2" onclick="location.reload()">
                            <i class="fas fa-sync"></i> إعادة المحاولة
                        </button>
                    </td>
                </tr>
            `;
            showToast('حدث خطأ في تحميل قائمة الأسر', 'error');
        }
    }

    // ============================================================
    // 2. دوال مساعدة
    // ============================================================

    async function updateStats(families) {
        try {
            const total = families?.length || 0;
            let totalOrphans = 0;
            let totalIncome = 0;

            if (families && families.length > 0) {
                for (const f of families) {
                    totalOrphans += (f.orphan_count || 0);
                    totalIncome += (f.monthly_income || 0);
                }
            }
            const avgIncome = total > 0 ? totalIncome / total : 0;

            const statTotal = document.getElementById('statTotal');
            if (statTotal) statTotal.textContent = formatNumber(total);

            const statOrphans = document.getElementById('statOrphans');
            if (statOrphans) statOrphans.textContent = formatNumber(totalOrphans);

            const statAvgIncome = document.getElementById('statAvgIncome');
            if (statAvgIncome) statAvgIncome.textContent = formatCurrency(avgIncome);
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
        showFamilyDetails(id);
    }

    function handleEditBtn(e) {
        const id = this.dataset.id;
        // في الإصدارات القادمة سيتم تفعيل تعديل الأسرة
        showToast(`جاري تطوير نموذج تعديل الأسرة (ID: ${id})...`, 'info');
    }

    function handleDeleteBtn(e) {
        const id = this.dataset.id;
        deleteFamily(id);
    }

    // ============================================================
    // 4. دوال الحذف
    // ============================================================

    async function deleteFamily(id) {
        const confirmed = await showConfirm(
            '⚠️ هل أنت متأكد من حذف هذه الأسرة نهائياً؟<br><strong>سيتم حذف جميع الأيتام المرتبطين بها أيضاً.</strong>',
            'تأكيد الحذف النهائي'
        );
        if (!confirmed) return;

        try {
            const result = await apiDelete(`/api/families/${id}`);
            if (result.success) {
                showToast('تم حذف الأسرة بنجاح', 'success');
                loadFamilies();
            }
        } catch (error) {
            console.error('❌ خطأ في حذف الأسرة:', error);
            showToast('حدث خطأ في حذف الأسرة', 'error');
        }
    }

    // ============================================================
    // 5. عرض تفاصيل الأسرة (مودال)
    // ============================================================

    async function showFamilyDetails(id) {
        const modalBody = document.getElementById('familyDetailBody');
        if (!modalBody) {
            console.warn('⚠️ عنصر familyDetailBody غير موجود');
            return;
        }

        const modalElement = document.getElementById('familyDetailModal');
        if (!modalElement) {
            console.warn('⚠️ عنصر familyDetailModal غير موجود');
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
            const family = await apiGet(`/api/families/${id}`);
            if (!family) {
                modalBody.innerHTML = `
                    <div class="text-center text-danger py-4">
                        <i class="fas fa-exclamation-circle fa-2x"></i>
                        <p class="mt-2">الأسرة غير موجودة</p>
                    </div>
                `;
                return;
            }

            modalBody.innerHTML = `
                <div class="row g-3">
                    <div class="col-md-6">
                        <div class="section-title">معلومات أساسية</div>
                        <div class="info-item"><strong>رقم الأسرة:</strong> ${family.family_number || '—'}</div>
                        <div class="info-item"><strong>اسم الأسرة:</strong> ${family.family_name || '—'}</div>
                        <div class="info-item"><strong>عدد الأفراد:</strong> ${family.family_members_count || '—'}</div>
                        <div class="info-item"><strong>العنوان:</strong> ${family.address || '—'}</div>
                        <div class="info-item"><strong>القرية:</strong> ${family.village_name || '—'}</div>
                        
                        <div class="section-title mt-3">ولي الأمر (الأب/الوصي)</div>
                        <div class="info-item"><strong>الاسم:</strong> ${family.guardian_name || '—'}</div>
                        <div class="info-item"><strong>الهاتف:</strong> ${family.guardian_phone || '—'}</div>
                        <div class="info-item"><strong>هاتف بديل:</strong> ${family.guardian_phone_alt || '—'}</div>
                        <div class="info-item"><strong>رقم الهوية:</strong> ${family.guardian_id_number || '—'}</div>
                        <div class="info-item"><strong>الحالة الوظيفية:</strong> ${family.guardian_employment_status || '—'}</div>
                        <div class="info-item"><strong>جهة العمل:</strong> ${family.guardian_workplace || '—'}</div>
                        <div class="info-item"><strong>المؤهل العلمي:</strong> ${family.guardian_education || '—'}</div>
                    </div>
                    <div class="col-md-6">
                        <div class="section-title">معلومات الأم</div>
                        <div class="info-item"><strong>الاسم:</strong> ${family.mother_name || '—'}</div>
                        <div class="info-item"><strong>الهاتف:</strong> ${family.mother_phone || '—'}</div>
                        <div class="info-item"><strong>الحالة:</strong> ${family.mother_status || '—'}</div>
                        <div class="info-item"><strong>جهة العمل:</strong> ${family.mother_workplace || '—'}</div>
                        <div class="info-item"><strong>المؤهل العلمي:</strong> ${family.mother_education || '—'}</div>
                        
                        <div class="section-title mt-3">معلومات السكن والدخل</div>
                        <div class="info-item"><strong>نوع السكن:</strong> ${family.housing_type || '—'}</div>
                        <div class="info-item"><strong>حالة السكن:</strong> ${family.housing_condition || '—'}</div>
                        <div class="info-item"><strong>مصدر المياه:</strong> ${family.water_source || '—'}</div>
                        <div class="info-item"><strong>مصدر الكهرباء:</strong> ${family.electricity_source || '—'}</div>
                        <div class="info-item"><strong>وسائل النقل:</strong> ${family.transportation || '—'}</div>
                        <div class="info-item"><strong>الدخل الشهري:</strong> ${formatCurrency(family.monthly_income)}</div>
                        <div class="info-item"><strong>مصدر الدخل:</strong> ${family.income_source || '—'}</div>
                        <div class="info-item"><strong>دخل إضافي:</strong> ${formatCurrency(family.additional_income)}</div>
                        <div class="info-item"><strong>مساعدات حكومية:</strong> ${formatCurrency(family.government_aid)}</div>
                        <div class="info-item"><strong>مساعدات جمعيات:</strong> ${formatCurrency(family.ngo_aid)}</div>
                    </div>
                    <div class="col-12">
                        <div class="section-title">ملاحظات</div>
                        <div class="p-2 bg-dark rounded">${family.notes || 'لا توجد ملاحظات'}</div>
                    </div>
                </div>
            `;

        } catch (error) {
            console.error('❌ خطأ في جلب بيانات الأسرة:', error);
            modalBody.innerHTML = `
                <div class="text-center text-danger py-4">
                    <i class="fas fa-exclamation-circle fa-2x"></i>
                    <p class="mt-2">حدث خطأ في تحميل البيانات</p>
                </div>
            `;
            showToast('حدث خطأ في تحميل بيانات الأسرة', 'error');
        }
    }

    // ============================================================
    // 6. فتح مودال إضافة أسرة
    // ============================================================

    function openAddFamilyModal() {
        const modalElement = document.getElementById('addFamilyModal');
        if (!modalElement) {
            showToast('عنصر المودال غير موجود', 'error');
            return;
        }

        // إعادة تعيين النموذج
        const form = document.getElementById('addFamilyForm');
        if (form) form.reset();

        // تعيين القيم الافتراضية
        const membersCount = document.getElementById('familyMembersCount');
        if (membersCount) membersCount.value = 1;

        const monthlyIncome = document.getElementById('monthlyIncome');
        if (monthlyIncome) monthlyIncome.value = 0;

        const modal = new bootstrap.Modal(modalElement);
        modal.show();
    }

    // ============================================================
    // 7. معالج إرسال نموذج إضافة الأسرة
    // ============================================================

    async function handleFamilySubmit(e) {
        e.preventDefault();

        const submitBtn = document.getElementById('saveFamilyBtn');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';
        }

        try {
            // جمع البيانات من النموذج
            const data = {
                family_name: document.getElementById('familyName')?.value?.trim() || '',
                family_number: document.getElementById('familyNumber')?.value?.trim() || undefined,
                guardian_name: document.getElementById('guardianName')?.value?.trim() || '',
                guardian_phone: document.getElementById('guardianPhone')?.value?.trim() || '',
                guardian_phone_alt: document.getElementById('guardianPhoneAlt')?.value?.trim() || '',
                guardian_id_number: document.getElementById('guardianIdNumber')?.value?.trim() || '',
                address: document.getElementById('address')?.value?.trim() || '',
                monthly_income: parseFloat(document.getElementById('monthlyIncome')?.value) || 0,
                family_members_count: parseInt(document.getElementById('familyMembersCount')?.value) || 1,
                notes: document.getElementById('familyNotes')?.value?.trim() || ''
            };

            // التحقق من الحقول المطلوبة
            if (!data.family_name) {
                showToast('يرجى إدخال اسم الأسرة', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ الأسرة';
                }
                return;
            }

            if (!data.guardian_name) {
                showToast('يرجى إدخال اسم ولي الأمر', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ الأسرة';
                }
                return;
            }

            if (!data.guardian_phone) {
                showToast('يرجى إدخال هاتف ولي الأمر', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ الأسرة';
                }
                return;
            }

            // إرسال البيانات
            const response = await apiPost('/api/families', data);
            if (response.success) {
                showToast('تم إضافة الأسرة بنجاح', 'success');
                // إغلاق المودال
                const modal = bootstrap.Modal.getInstance(document.getElementById('addFamilyModal'));
                if (modal) modal.hide();
                // إعادة تعيين النموذج
                const form = document.getElementById('addFamilyForm');
                if (form) form.reset();
                // تحديث الجدول
                loadFamilies();
            }
        } catch (error) {
            console.error('❌ خطأ في إضافة الأسرة:', error);
            showToast(error.message || 'حدث خطأ في إضافة الأسرة', 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ الأسرة';
            }
        }
    }

    // ============================================================
    // 8. الفلاتر والبحث
    // ============================================================

    function setupFilters() {
        const searchInput = document.getElementById('searchFamilies');
        const villageFilter = document.getElementById('filterVillage');
        const clearBtn = document.getElementById('clearFiltersBtn');

        const filters = [searchInput, villageFilter];
        filters.forEach(filter => {
            if (filter) {
                filter.addEventListener('change', loadFamilies);
                filter.addEventListener('keyup', function(e) {
                    if (e.key === 'Enter') loadFamilies();
                });
            }
        });

        if (clearBtn) {
            clearBtn.addEventListener('click', function() {
                if (searchInput) searchInput.value = '';
                if (villageFilter) villageFilter.value = '';
                loadFamilies();
            });
        }

        // تعبئة قائمة القرى في الفلتر (اختياري)
        populateVillagesDropdown('filterVillage', 'جميع القرى');
    }

    // دالة مساعدة لتعبئة قائمة القرى (إذا كانت موجودة في الـ HTML)
    async function populateVillagesDropdown(selectId, placeholder) {
        const select = document.getElementById(selectId);
        if (!select) return;

        try {
            const villages = await apiGet('/api/villages');
            // استخدام دالة populateSelect إذا كانت موجودة، وإلا تنفيذ مخصص
            if (window.populateSelect) {
                window.populateSelect(selectId, villages, 'id', 'name', placeholder);
            } else {
                select.innerHTML = '';
                if (placeholder) {
                    const opt = document.createElement('option');
                    opt.value = '';
                    opt.textContent = placeholder;
                    select.appendChild(opt);
                }
                if (villages && villages.length > 0) {
                    villages.forEach(v => {
                        const opt = document.createElement('option');
                        opt.value = v.id;
                        opt.textContent = v.name;
                        select.appendChild(opt);
                    });
                }
            }
        } catch (error) {
            console.warn('⚠️ تعذر تحميل قائمة القرى:', error);
        }
    }

    // ============================================================
    // 9. أزرار الإجراءات
    // ============================================================

    function setupActions() {
        // إضافة أسرة
        const addBtn = document.getElementById('addFamilyBtn');
        if (addBtn) {
            addBtn.removeEventListener('click', openAddFamilyModal);
            addBtn.addEventListener('click', openAddFamilyModal);
        }

        // تصدير
        const exportBtn = document.getElementById('exportFamiliesBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', function() {
                showToast('جاري تحضير ملف التصدير...', 'info');
            });
        }

        // طباعة
        const printBtn = document.getElementById('printFamiliesBtn');
        if (printBtn) {
            printBtn.addEventListener('click', function() {
                window.print();
            });
        }

        // تحديث
        const refreshBtn = document.getElementById('refreshFamiliesBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', function() {
                loadFamilies();
                showToast('تم تحديث الجدول', 'success');
            });
        }

        // ربط نموذج الإضافة
        const addForm = document.getElementById('addFamilyForm');
        if (addForm) {
            addForm.removeEventListener('submit', handleFamilySubmit);
            addForm.addEventListener('submit', handleFamilySubmit);
        }
    }

    // ============================================================
    // 10. تهيئة الصفحة
    // ============================================================

    function initPage() {
        if (!document.getElementById(TABLE_ID)) {
            console.warn('⚠️ عنصر الجدول غير موجود، تخطي تهيئة families.js');
            return;
        }

        loadFamilies();
        setupFilters();
        setupActions();

        console.log('✅ صفحة الأسر جاهزة للعمل (نسخة مُصحَّحة)');
    }

    // تنفيذ التهيئة
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPage);
    } else {
        initPage();
    }

    // تصدير الدوال العامة
    window.families = {
        loadFamilies: loadFamilies,
        showFamilyDetails: showFamilyDetails,
        deleteFamily: deleteFamily,
        openAddFamilyModal: openAddFamilyModal,
        handleFamilySubmit: handleFamilySubmit
    };

})();