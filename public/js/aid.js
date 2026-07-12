// ============================================================
// aid.js - إدارة المساعدات
// الإصدار: 2.0.1 (مُصحَّح)
// الهدف: عرض وإدارة قائمة المساعدات
// ============================================================

(function() {
    'use strict';

    // ===== المتغيرات العامة =====
    let dataTable = null;
    const TABLE_ID = 'aidTable';
    const TABLE_BODY = 'aidTableBody';

    // ============================================================
    // 0. دوال مساعدة محلية (ضمان التوافق)
    // ============================================================

    // استخدام apiGet من النطاق العام، أو تعريفها إذا لم تكن موجودة
    const apiGet = window.apiGet || async function(url) {
        const response = await fetch(url, {
            method: 'GET',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
    };

    const apiPost = window.apiPost || async function(url, data) {
        const response = await fetch(url, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
    };

    const apiPut = window.apiPut || async function(url, data) {
        const response = await fetch(url, {
            method: 'PUT',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
    };

    const apiDelete = window.apiDelete || async function(url) {
        const response = await fetch(url, {
            method: 'DELETE',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
    };

    // دالتا التنسيق المحلي
    function formatCurrency(amount) {
        if (!amount && amount !== 0) return '0 ريال';
        return `${Number(amount).toLocaleString('ar-EG')} ريال`;
    }

    function formatNumber(num) {
        if (num === undefined || num === null || isNaN(num)) return '0';
        return Number(num).toLocaleString('ar-EG');
    }

    // دالة formatDate من app.js (إذا لم تكن موجودة)
    const formatDate = window.formatDate || function(dateStr) {
        if (!dateStr) return '—';
        try {
            const date = new Date(dateStr);
            if (isNaN(date.getTime())) return dateStr;
            return date.toLocaleDateString('ar-EG', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        } catch { return dateStr; }
    };

    // دالة showToast من app.js (إذا لم تكن موجودة)
    const showToast = window.showToast || function(message, type = 'info') {
        alert(message);
    };

    // دالة showConfirm من app.js (إذا لم تكن موجودة)
    const showConfirm = window.showConfirm || function(message) {
        return Promise.resolve(confirm(message));
    };

    // ============================================================
    // 1. جلب البيانات وعرض الجدول
    // ============================================================

    async function loadAid() {
        const tbody = document.getElementById(TABLE_BODY);
        if (!tbody) return;

        try {
            const search = document.getElementById('searchAid')?.value || '';
            const typeId = document.getElementById('filterType')?.value || '';
            const dateFrom = document.getElementById('filterDateFrom')?.value || '';
            const dateTo = document.getElementById('filterDateTo')?.value || '';

            const params = new URLSearchParams();
            if (search) params.append('search', search);
            if (typeId) params.append('aid_type_id', typeId);
            if (dateFrom) params.append('date_from', dateFrom);
            if (dateTo) params.append('date_to', dateTo);

            const url = `/api/aid?${params.toString()}`;
            const aidRecords = await apiGet(url);

            if (dataTable) {
                dataTable.destroy();
                dataTable = null;
            }

            if (!aidRecords || aidRecords.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="8" class="text-center text-muted py-4">
                            <i class="fas fa-inbox fa-2x d-block mb-2 opacity-25"></i>
                            لا توجد مساعدات لعرضها
                        </td>
                    </tr>
                `;
                return;
            }

            let html = '';
            for (let i = 0; i < aidRecords.length; i++) {
                const aid = aidRecords[i];
                html += `
                    <tr>
                        <td>${aid.orphan_name || '—'}</td>
                        <td>${aid.aid_type_name || '—'}</td>
                        <td>${formatDate(aid.aid_date)}</td>
                        <td>${aid.amount ? formatCurrency(aid.amount) : '—'}</td>
                        <td>${aid.quantity ? `${aid.quantity} ${aid.unit || ''}` : '—'}</td>
                        <td>${aid.distribution_method || '—'}</td>
                        <td>${aid.recipient_name || '—'}</td>
                        <td>
                            <div class="btn-group btn-group-sm" role="group">
                                <button class="btn btn-outline-primary view-btn" data-id="${aid.id}" title="عرض">
                                    <i class="fas fa-eye"></i>
                                </button>
                                <button class="btn btn-outline-warning edit-btn" data-id="${aid.id}" title="تعديل">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="btn btn-outline-danger delete-btn" data-id="${aid.id}" title="حذف">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            }
            tbody.innerHTML = html;

            // التأكد من وجود jQuery و DataTables
            if (typeof $ !== 'undefined' && $.fn.DataTable) {
                dataTable = $(`#${TABLE_ID}`).DataTable({
                    language: {
                        url: '//cdn.datatables.net/plug-ins/1.13.8/i18n/ar.json'
                    },
                    pageLength: 25,
                    order: [[2, 'desc']],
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

            updateStats(aidRecords);

        } catch (error) {
            console.error('❌ خطأ في جلب المساعدات:', error);
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="text-center text-danger py-4">
                        <i class="fas fa-exclamation-circle fa-2x d-block mb-2"></i>
                        حدث خطأ في تحميل البيانات
                        <br>
                        <button class="btn btn-sm btn-outline-secondary mt-2" onclick="location.reload()">
                            <i class="fas fa-sync"></i> إعادة المحاولة
                        </button>
                    </td>
                </tr>
            `;
            showToast('حدث خطأ في تحميل قائمة المساعدات', 'error');
        }
    }

    // ============================================================
    // 2. دوال مساعدة
    // ============================================================

    async function updateStats(aidRecords) {
        try {
            const total = aidRecords?.length || 0;
            let financial = 0, food = 0, clothing = 0, educational = 0;
            let totalAmount = 0;

            if (aidRecords) {
                for (let i = 0; i < aidRecords.length; i++) {
                    const aid = aidRecords[i];
                    if (aid.amount) totalAmount += parseFloat(aid.amount);
                    const category = aid.aid_type_name || '';
                    if (category.includes('مالية')) financial++;
                    else if (category.includes('غذائية')) food++;
                    else if (category.includes('كسوة')) clothing++;
                    else if (category.includes('تعليمية')) educational++;
                }
            }

            const statTotal = document.getElementById('statTotal');
            if (statTotal) statTotal.textContent = formatNumber(total);
            
            const statFinancial = document.getElementById('statFinancial');
            if (statFinancial) statFinancial.textContent = formatNumber(financial);
            
            const statFood = document.getElementById('statFood');
            if (statFood) statFood.textContent = formatNumber(food);
            
            const statClothing = document.getElementById('statClothing');
            if (statClothing) statClothing.textContent = formatNumber(clothing);
            
            const statEducational = document.getElementById('statEducational');
            if (statEducational) statEducational.textContent = formatNumber(educational);
            
            const statTotalAmount = document.getElementById('statTotalAmount');
            if (statTotalAmount) statTotalAmount.textContent = formatCurrency(totalAmount);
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
        showAidDetails(id);
    }

    function handleEditBtn(e) {
        const id = this.dataset.id;
        openEditAidModal(id);
    }

    function handleDeleteBtn(e) {
        const id = this.dataset.id;
        deleteAid(id);
    }

    // ============================================================
    // 4. دوال الحذف
    // ============================================================

    async function deleteAid(id) {
        const confirmed = await showConfirm(
            '⚠️ هل أنت متأكد من حذف هذه المساعدة نهائياً؟',
            'تأكيد الحذف النهائي'
        );
        if (!confirmed) return;

        try {
            const result = await apiDelete(`/api/aid/${id}`);
            if (result.success) {
                showToast('تم حذف المساعدة بنجاح', 'success');
                loadAid();
            }
        } catch (error) {
            console.error('❌ خطأ في حذف المساعدة:', error);
            showToast('حدث خطأ في حذف المساعدة', 'error');
        }
    }

    // ============================================================
    // 5. عرض تفاصيل المساعدة (مودال)
    // ============================================================

    async function showAidDetails(id) {
        const modalBody = document.getElementById('aidDetailBody');
        if (!modalBody) {
            console.warn('⚠️ عنصر aidDetailBody غير موجود');
            return;
        }

        const modalElement = document.getElementById('aidDetailModal');
        if (!modalElement) {
            console.warn('⚠️ عنصر aidDetailModal غير موجود');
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
            const aidRecords = await apiGet('/api/aid');
            let aid = null;
            for (let i = 0; i < aidRecords.length; i++) {
                if (aidRecords[i].id == id) {
                    aid = aidRecords[i];
                    break;
                }
            }
            
            if (!aid) {
                modalBody.innerHTML = `
                    <div class="text-center text-danger py-4">
                        <i class="fas fa-exclamation-circle fa-2x"></i>
                        <p class="mt-2">المساعدة غير موجودة</p>
                    </div>
                `;
                return;
            }

            modalBody.innerHTML = `
                <div class="row g-3">
                    <div class="col-md-6">
                        <div class="section-title">معلومات المساعدة</div>
                        <div class="info-item"><strong>اليتيم:</strong> ${aid.orphan_name || '—'}</div>
                        <div class="info-item"><strong>نوع المساعدة:</strong> ${aid.aid_type_name || '—'}</div>
                        <div class="info-item"><strong>التاريخ:</strong> ${formatDate(aid.aid_date)}</div>
                        <div class="info-item"><strong>طريقة التوزيع:</strong> ${aid.distribution_method || '—'}</div>
                        <div class="info-item"><strong>المبلغ:</strong> ${aid.amount ? formatCurrency(aid.amount) : '—'}</div>
                        <div class="info-item"><strong>الكمية:</strong> ${aid.quantity ? `${aid.quantity} ${aid.unit || ''}` : '—'}</div>
                        <div class="info-item"><strong>المستلم:</strong> ${aid.recipient_name || '—'}</div>
                    </div>
                    <div class="col-md-6">
                        <div class="section-title">وصف المساعدة</div>
                        <div class="p-2 bg-dark rounded">${aid.description || 'لا يوجد وصف'}</div>
                        
                        <div class="section-title mt-3">ملاحظات</div>
                        <div class="p-2 bg-dark rounded">${aid.notes || 'لا توجد ملاحظات'}</div>
                    </div>
                </div>
            `;

        } catch (error) {
            console.error('❌ خطأ في جلب بيانات المساعدة:', error);
            modalBody.innerHTML = `
                <div class="text-center text-danger py-4">
                    <i class="fas fa-exclamation-circle fa-2x"></i>
                    <p class="mt-2">حدث خطأ في تحميل البيانات</p>
                </div>
            `;
            showToast('حدث خطأ في تحميل بيانات المساعدة', 'error');
        }
    }

    // ============================================================
    // 6. إضافة / تعديل مساعدة (مودال)
    // ============================================================

    async function openAddAidModal() {
        const modalElement = document.getElementById('aidModal');
        if (!modalElement) {
            showToast('عنصر المودال غير موجود', 'error');
            return;
        }
        const modal = new bootstrap.Modal(modalElement);
        
        await populateOrphansDropdown('aidOrphanId', 'اختر يتيم');
        await populateAidTypesDropdown('aidTypeId', 'اختر نوع المساعدة');
        
        const today = new Date().toISOString().split('T')[0];
        const dateInput = document.getElementById('aidDate');
        if (dateInput) dateInput.value = today;
        
        const form = document.getElementById('aidForm');
        if (form) form.reset();
        
        const recordIdInput = document.getElementById('aidRecordId');
        if (recordIdInput) recordIdInput.value = '';
        
        const titleEl = document.getElementById('aidFormTitle');
        if (titleEl) titleEl.textContent = 'تسجيل مساعدة جديدة';
        
        const submitBtn = document.getElementById('aidSubmitBtn');
        if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ المساعدة';
        
        modal.show();
    }

    async function openEditAidModal(id) {
        try {
            const aidRecords = await apiGet('/api/aid');
            let aid = null;
            for (let i = 0; i < aidRecords.length; i++) {
                if (aidRecords[i].id == id) {
                    aid = aidRecords[i];
                    break;
                }
            }
            
            if (!aid) {
                showToast('المساعدة غير موجودة', 'error');
                return;
            }

            const modalElement = document.getElementById('aidModal');
            if (!modalElement) {
                showToast('عنصر المودال غير موجود', 'error');
                return;
            }
            const modal = new bootstrap.Modal(modalElement);
            
            await populateOrphansDropdown('aidOrphanId', 'اختر يتيم');
            await populateAidTypesDropdown('aidTypeId', 'اختر نوع المساعدة');
            
            const recordIdInput = document.getElementById('aidRecordId');
            if (recordIdInput) recordIdInput.value = aid.id;
            
            const orphanSelect = document.getElementById('aidOrphanId');
            if (orphanSelect) orphanSelect.value = aid.orphan_id || '';
            
            const typeSelect = document.getElementById('aidTypeId');
            if (typeSelect) typeSelect.value = aid.aid_type_id || '';
            
            const dateInput = document.getElementById('aidDate');
            if (dateInput) dateInput.value = aid.aid_date || '';
            
            const methodSelect = document.getElementById('distributionMethod');
            if (methodSelect) methodSelect.value = aid.distribution_method || 'يدوي';
            
            const amountInput = document.getElementById('aidAmount');
            if (amountInput) amountInput.value = aid.amount || '';
            
            const quantityInput = document.getElementById('aidQuantity');
            if (quantityInput) quantityInput.value = aid.quantity || '';
            
            const unitInput = document.getElementById('aidUnit');
            if (unitInput) unitInput.value = aid.unit || '';
            
            const recipientInput = document.getElementById('recipientName');
            if (recipientInput) recipientInput.value = aid.recipient_name || '';
            
            const descInput = document.getElementById('aidDescription');
            if (descInput) descInput.value = aid.description || '';
            
            const notesInput = document.getElementById('aidNotes');
            if (notesInput) notesInput.value = aid.notes || '';
            
            const titleEl = document.getElementById('aidFormTitle');
            if (titleEl) titleEl.textContent = 'تعديل مساعدة';
            
            const submitBtn = document.getElementById('aidSubmitBtn');
            if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-save"></i> تحديث المساعدة';
            
            modal.show();
        } catch (error) {
            console.error('❌ خطأ في جلب بيانات المساعدة:', error);
            showToast('حدث خطأ في تحميل بيانات المساعدة', 'error');
        }
    }

    async function handleAidSubmit(e) {
        e.preventDefault();
        
        const submitBtn = document.getElementById('aidSubmitBtn');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';
        }

        try {
            const form = document.getElementById('aidForm');
            if (!form) throw new Error('النموذج غير موجود');
            
            const formData = new FormData(form);
            const data = Object.fromEntries(formData);
            const recordId = document.getElementById('aidRecordId')?.value || '';

            // تحويل الأسماء من الـ HTML إلى الأسماء المتوقعة من الـ API
            const payload = {
                orphan_id: data.orphanId || data.aidOrphanId,
                aid_type_id: data.aidTypeId || data.typeId,
                aid_date: data.aidDate || data.date,
                amount: data.amount || data.aidAmount,
                quantity: data.quantity || data.aidQuantity,
                unit: data.unit || data.aidUnit,
                distribution_method: data.distributionMethod || data.method,
                recipient_name: data.recipientName || data.recipient,
                description: data.description || data.aidDescription,
                notes: data.notes || data.aidNotes
            };

            // التحقق من الحقول المطلوبة
            if (!payload.orphan_id || !payload.aid_type_id || !payload.aid_date) {
                showToast('يرجى ملء جميع الحقول المطلوبة', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ المساعدة';
                }
                return;
            }

            let response;
            if (recordId) {
                response = await apiPut(`/api/aid/${recordId}`, payload);
                if (response.success) {
                    showToast('تم تحديث المساعدة بنجاح', 'success');
                }
            } else {
                response = await apiPost('/api/aid', payload);
                if (response.success) {
                    showToast('تم إضافة المساعدة بنجاح', 'success');
                }
            }
            
            if (response && response.success) {
                const modal = bootstrap.Modal.getInstance(document.getElementById('aidModal'));
                if (modal) modal.hide();
                loadAid();
            }
        } catch (error) {
            console.error('❌ خطأ في حفظ المساعدة:', error);
            showToast(error.message || 'حدث خطأ في حفظ المساعدة', 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ المساعدة';
            }
        }
    }

    // ============================================================
    // 7. تعبئة قائمة أنواع المساعدات
    // ============================================================

    async function populateAidTypesDropdown(selectId, placeholder) {
        const select = document.getElementById(selectId);
        if (!select) return;

        try {
            const aidTypes = await apiGet('/api/aid-types');
            // إذا كانت النتيجة مصفوفة، نعبيها، وإلا نترك القائمة فارغة
            if (Array.isArray(aidTypes)) {
                populateSelect(selectId, aidTypes, 'id', 'name', placeholder);
            } else {
                console.warn('⚠️ بيانات أنواع المساعدات غير متوقعة:', aidTypes);
                populateSelect(selectId, [], 'id', 'name', placeholder);
            }
        } catch (error) {
            console.error('❌ خطأ في تحميل أنواع المساعدات:', error);
            populateSelect(selectId, [], 'id', 'name', placeholder);
        }
    }

    // دالة populateSelect مساعدة (إذا لم تكن موجودة في app.js)
    function populateSelect(selectId, data, valueKey, textKey, placeholder) {
        const select = document.getElementById(selectId);
        if (!select) return;
        
        select.innerHTML = '';
        if (placeholder) {
            const opt = document.createElement('option');
            opt.value = '';
            opt.textContent = placeholder;
            select.appendChild(opt);
        }
        
        if (!data || data.length === 0) {
            const opt = document.createElement('option');
            opt.value = '';
            opt.textContent = 'لا توجد بيانات';
            opt.disabled = true;
            select.appendChild(opt);
            return;
        }
        
        data.forEach(item => {
            const opt = document.createElement('option');
            opt.value = item[valueKey] !== undefined ? item[valueKey] : item.id;
            opt.textContent = item[textKey] || item.name || 'غير محدد';
            select.appendChild(opt);
        });
    }

    // تعبئة قائمة الأيتام (إذا لم تكن موجودة في app.js)
    async function populateOrphansDropdown(selectId, placeholder) {
        const select = document.getElementById(selectId);
        if (!select) return;
        
        try {
            const orphans = await apiGet('/api/orphans');
            populateSelect(selectId, orphans, 'id', 'full_name', placeholder);
        } catch (error) {
            console.error('❌ خطأ في تحميل قائمة الأيتام:', error);
            populateSelect(selectId, [], 'id', 'full_name', placeholder);
        }
    }

    // ============================================================
    // 8. الفلاتر والبحث
    // ============================================================

    function setupFilters() {
        const searchInput = document.getElementById('searchAid');
        const typeFilter = document.getElementById('filterType');
        const dateFrom = document.getElementById('filterDateFrom');
        const dateTo = document.getElementById('filterDateTo');
        const clearBtn = document.getElementById('clearFiltersBtn');

        const filters = [searchInput, typeFilter, dateFrom, dateTo];
        for (let i = 0; i < filters.length; i++) {
            const filter = filters[i];
            if (filter) {
                filter.addEventListener('change', loadAid);
                filter.addEventListener('keyup', function(e) {
                    if (e.key === 'Enter') loadAid();
                });
            }
        }

        if (clearBtn) {
            clearBtn.addEventListener('click', function() {
                if (searchInput) searchInput.value = '';
                if (typeFilter) typeFilter.value = '';
                if (dateFrom) dateFrom.value = '';
                if (dateTo) dateTo.value = '';
                loadAid();
            });
        }

        populateAidTypesDropdown('filterType', 'جميع الأنواع');
    }

    // ============================================================
    // 9. أزرار الإجراءات
    // ============================================================

    function setupActions() {
        const addBtn = document.getElementById('addAidBtn');
        if (addBtn) {
            addBtn.removeEventListener('click', openAddAidModal);
            addBtn.addEventListener('click', openAddAidModal);
        }

        const exportBtn = document.getElementById('exportAidBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', function() {
                showToast('جاري تحضير ملف التصدير...', 'info');
            });
        }

        const printBtn = document.getElementById('printAidBtn');
        if (printBtn) {
            printBtn.addEventListener('click', function() {
                window.print();
            });
        }

        const refreshBtn = document.getElementById('refreshAidBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', function() {
                loadAid();
                showToast('تم تحديث الجدول', 'success');
            });
        }

        const form = document.getElementById('aidForm');
        if (form) {
            form.removeEventListener('submit', handleAidSubmit);
            form.addEventListener('submit', handleAidSubmit);
        }

        const addTypeBtn = document.getElementById('addAidTypeBtn');
        if (addTypeBtn) {
            addTypeBtn.addEventListener('click', function() {
                showToast('سيتم إضافة نوع مساعدة جديد في الإصدار القادم', 'info');
            });
        }
    }

    // ============================================================
    // 10. تهيئة الصفحة
    // ============================================================

    function initPage() {
        if (!document.getElementById(TABLE_ID)) {
            console.warn('⚠️ عنصر الجدول غير موجود، تخطي تهيئة aid.js');
            return;
        }

        loadAid();
        setupFilters();
        setupActions();

        console.log('✅ صفحة المساعدات جاهزة للعمل (نسخة مُصحَّحة)');
    }

    // تنفيذ التهيئة بعد تحميل DOM
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPage);
    } else {
        initPage();
    }

    // تصدير الدوال العامة
    window.aid = {
        loadAid: loadAid,
        showAidDetails: showAidDetails,
        openAddAidModal: openAddAidModal,
        openEditAidModal: openEditAidModal,
        deleteAid: deleteAid,
        populateAidTypesDropdown: populateAidTypesDropdown,
        populateOrphansDropdown: populateOrphansDropdown
    };

})();