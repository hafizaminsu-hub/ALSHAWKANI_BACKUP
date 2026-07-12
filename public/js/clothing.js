// ============================================================
// clothing.js - إدارة الكسوة
// الإصدار: 2.0.1 (مُصحَّح ومُحسَّن)
// الهدف: عرض وإدارة قائمة الكسوة
// ============================================================

(function() {
    'use strict';

    // ===== المتغيرات العامة =====
    let dataTable = null;
    const TABLE_ID = 'clothingTable';
    const TABLE_BODY = 'clothingTableBody';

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

    // دالة populateSelect مساعدة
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
            if (Array.isArray(orphans)) {
                populateSelect(selectId, orphans, 'id', 'full_name', placeholder);
            } else {
                populateSelect(selectId, [], 'id', 'full_name', placeholder);
            }
        } catch (error) {
            console.error('❌ خطأ في تحميل قائمة الأيتام:', error);
            populateSelect(selectId, [], 'id', 'full_name', placeholder);
        }
    }

    // ============================================================
    // 1. جلب البيانات وعرض الجدول
    // ============================================================

    async function loadClothing() {
        const tbody = document.getElementById(TABLE_BODY);
        if (!tbody) return;

        try {
            // الحصول على قيم الفلاتر
            const search = document.getElementById('searchClothing')?.value || '';
            const season = document.getElementById('filterSeason')?.value || '';
            const dateFrom = document.getElementById('filterDateFrom')?.value || '';
            const dateTo = document.getElementById('filterDateTo')?.value || '';

            // بناء Query String
            const params = new URLSearchParams();
            if (search) params.append('search', search);
            if (season) params.append('season', season);
            if (dateFrom) params.append('date_from', dateFrom);
            if (dateTo) params.append('date_to', dateTo);

            const url = `/api/clothing?${params.toString()}`;
            const clothingRecords = await apiGet(url);

            // إذا كان الجدول مُهيأ مسبقاً، قم بتدميره
            if (dataTable) {
                dataTable.destroy();
                dataTable = null;
            }

            // تعبئة الجدول
            if (!clothingRecords || clothingRecords.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="8" class="text-center text-muted py-4">
                            <i class="fas fa-inbox fa-2x d-block mb-2 opacity-25"></i>
                            لا توجد سجلات كسوة لعرضها
                        </td>
                    </tr>
                `;
                updateStats([]);
                return;
            }

            let html = '';
            for (const c of clothingRecords) {
                html += `
                    <tr>
                        <td>${c.orphan_name || '—'}</td>
                        <td>${formatDate(c.distribution_date)}</td>
                        <td>${c.season || '—'}</td>
                        <td>${c.clothing_type || '—'}</td>
                        <td>${getSizesDisplay(c)}</td>
                        <td>${c.quantity || 1}</td>
                        <td>${formatCurrency(c.total_price || 0)}</td>
                        <td>
                            <div class="btn-group btn-group-sm" role="group">
                                <button class="btn btn-outline-primary view-btn" data-id="${c.id}" title="عرض">
                                    <i class="fas fa-eye"></i>
                                </button>
                                <button class="btn btn-outline-warning edit-btn" data-id="${c.id}" title="تعديل">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="btn btn-outline-danger delete-btn" data-id="${c.id}" title="حذف">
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
                    order: [[1, 'desc']],
                    columnDefs: [
                        { orderable: false, targets: [4, 7] }
                    ],
                    drawCallback: function() {
                        bindTableEvents();
                    }
                });
            } else {
                console.warn('⚠️ DataTables غير محمل، سيتم ربط الأحداث يدوياً');
                bindTableEvents();
            }

            updateStats(clothingRecords);

        } catch (error) {
            console.error('❌ خطأ في جلب الكسوة:', error);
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
            showToast('حدث خطأ في تحميل قائمة الكسوة', 'error');
        }
    }

    // ============================================================
    // 2. دوال مساعدة
    // ============================================================

    function getSizesDisplay(clothing) {
        const sizes = [];
        if (clothing.shoe_size) sizes.push('حذاء: ' + clothing.shoe_size);
        if (clothing.boot_size) sizes.push('بوت: ' + clothing.boot_size);
        if (clothing.robe_size) sizes.push('ثوب: ' + clothing.robe_size);
        if (clothing.pants_size) sizes.push('بنطال: ' + clothing.pants_size);
        if (clothing.jacket_size) sizes.push('جاكيت: ' + clothing.jacket_size);
        if (clothing.other_size) sizes.push('أخرى: ' + clothing.other_size);
        return sizes.length > 0 ? sizes.join(' • ') : '—';
    }

    async function updateStats(clothingRecords) {
        try {
            const total = clothingRecords?.length || 0;
            let winter = 0, summer = 0, shoes = 0, clothes = 0;

            if (clothingRecords && clothingRecords.length > 0) {
                for (const c of clothingRecords) {
                    if (c.season === 'شتوي') winter++;
                    else if (c.season === 'صيفي') summer++;
                    if (c.clothing_type === 'حذاء' || c.clothing_type === 'بوت') shoes++;
                    else clothes++;
                }
            }

            const statTotal = document.getElementById('statTotal');
            if (statTotal) statTotal.textContent = formatNumber(total);

            const statWinter = document.getElementById('statWinter');
            if (statWinter) statWinter.textContent = formatNumber(winter);

            const statSummer = document.getElementById('statSummer');
            if (statSummer) statSummer.textContent = formatNumber(summer);

            const statShoes = document.getElementById('statShoes');
            if (statShoes) statShoes.textContent = formatNumber(shoes);

            const statClothes = document.getElementById('statClothes');
            if (statClothes) statClothes.textContent = formatNumber(clothes);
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
        showClothingDetails(id);
    }

    function handleEditBtn(e) {
        const id = this.dataset.id;
        openEditClothingModal(id);
    }

    function handleDeleteBtn(e) {
        const id = this.dataset.id;
        deleteClothing(id);
    }

    // ============================================================
    // 4. دوال الحذف
    // ============================================================

    async function deleteClothing(id) {
        const confirmed = await showConfirm(
            '⚠️ هل أنت متأكد من حذف سجل الكسوة هذا نهائياً؟',
            'تأكيد الحذف النهائي'
        );
        if (!confirmed) return;

        try {
            const result = await apiDelete(`/api/clothing/${id}`);
            if (result.success) {
                showToast('تم حذف سجل الكسوة بنجاح', 'success');
                loadClothing();
            }
        } catch (error) {
            console.error('❌ خطأ في حذف سجل الكسوة:', error);
            showToast('حدث خطأ في حذف سجل الكسوة', 'error');
        }
    }

    // ============================================================
    // 5. عرض تفاصيل الكسوة (مودال)
    // ============================================================

    async function showClothingDetails(id) {
        const modalBody = document.getElementById('clothingDetailBody');
        if (!modalBody) {
            console.warn('⚠️ عنصر clothingDetailBody غير موجود');
            return;
        }

        const modalElement = document.getElementById('clothingDetailModal');
        if (!modalElement) {
            console.warn('⚠️ عنصر clothingDetailModal غير موجود');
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
            const clothingRecords = await apiGet('/api/clothing');
            let clothing = null;
            for (const c of clothingRecords) {
                if (c.id == id) {
                    clothing = c;
                    break;
                }
            }

            if (!clothing) {
                modalBody.innerHTML = `
                    <div class="text-center text-danger py-4">
                        <i class="fas fa-exclamation-circle fa-2x"></i>
                        <p class="mt-2">سجل الكسوة غير موجود</p>
                    </div>
                `;
                return;
            }

            modalBody.innerHTML = `
                <div class="row g-3">
                    <div class="col-md-6">
                        <div class="section-title">معلومات الكسوة</div>
                        <div class="info-item"><strong>اليتيم:</strong> ${clothing.orphan_name || '—'}</div>
                        <div class="info-item"><strong>تاريخ التوزيع:</strong> ${formatDate(clothing.distribution_date)}</div>
                        <div class="info-item"><strong>الموسم:</strong> ${clothing.season || '—'}</div>
                        <div class="info-item"><strong>نوع الملابس:</strong> ${clothing.clothing_type || '—'}</div>
                        <div class="info-item"><strong>الكمية:</strong> ${clothing.quantity || 1}</div>
                        <div class="info-item"><strong>سعر الوحدة:</strong> ${formatCurrency(clothing.unit_price || 0)}</div>
                        <div class="info-item"><strong>السعر الإجمالي:</strong> ${formatCurrency(clothing.total_price || 0)}</div>
                    </div>
                    <div class="col-md-6">
                        <div class="section-title">المقاسات</div>
                        <div class="info-item"><strong>مقاس الحذاء:</strong> ${clothing.shoe_size || '—'}</div>
                        <div class="info-item"><strong>مقاس البوت:</strong> ${clothing.boot_size || '—'}</div>
                        <div class="info-item"><strong>مقاس الثوب:</strong> ${clothing.robe_size || '—'}</div>
                        <div class="info-item"><strong>مقاس البنطال:</strong> ${clothing.pants_size || '—'}</div>
                        <div class="info-item"><strong>مقاس الجاكيت:</strong> ${clothing.jacket_size || '—'}</div>
                        <div class="info-item"><strong>مقاس آخر:</strong> ${clothing.other_size || '—'}</div>
                    </div>
                    <div class="col-12">
                        <div class="section-title">ملاحظات</div>
                        <div class="p-2 bg-dark rounded">${clothing.notes || 'لا توجد ملاحظات'}</div>
                    </div>
                </div>
            `;

        } catch (error) {
            console.error('❌ خطأ في جلب بيانات الكسوة:', error);
            modalBody.innerHTML = `
                <div class="text-center text-danger py-4">
                    <i class="fas fa-exclamation-circle fa-2x"></i>
                    <p class="mt-2">حدث خطأ في تحميل البيانات</p>
                </div>
            `;
            showToast('حدث خطأ في تحميل بيانات الكسوة', 'error');
        }
    }

    // ============================================================
    // 6. عرض سجل المقاسات السابقة
    // ============================================================

    async function loadSizeHistory(orphanId) {
        const container = document.getElementById('sizeHistoryContainer');
        if (!container) return;

        if (!orphanId || orphanId === '') {
            const emptyEl = document.getElementById('sizeHistoryEmpty');
            if (emptyEl) emptyEl.classList.remove('d-none');
            const wrapper = document.getElementById('sizeHistoryTableWrapper');
            if (wrapper) wrapper.classList.add('d-none');
            return;
        }

        try {
            const clothingRecords = await apiGet('/api/clothing?orphan_id=' + orphanId);

            const emptyEl = document.getElementById('sizeHistoryEmpty');
            const wrapper = document.getElementById('sizeHistoryTableWrapper');

            if (!clothingRecords || clothingRecords.length === 0) {
                if (emptyEl) emptyEl.classList.remove('d-none');
                if (wrapper) wrapper.classList.add('d-none');
                return;
            }

            if (emptyEl) emptyEl.classList.add('d-none');
            if (wrapper) wrapper.classList.remove('d-none');

            const tbody = document.getElementById('sizeHistoryBody');
            if (!tbody) return;

            let html = '';
            for (const c of clothingRecords) {
                html += `
                    <tr>
                        <td>${formatDate(c.distribution_date)}</td>
                        <td>${c.shoe_size || '—'}</td>
                        <td>${c.boot_size || '—'}</td>
                        <td>${c.robe_size || '—'}</td>
                        <td>${c.pants_size || '—'}</td>
                        <td>${c.jacket_size || '—'}</td>
                        <td>${c.other_size || '—'}</td>
                    </tr>
                `;
            }
            tbody.innerHTML = html;

        } catch (error) {
            console.error('❌ خطأ في جلب سجل المقاسات:', error);
            const emptyEl = document.getElementById('sizeHistoryEmpty');
            if (emptyEl) emptyEl.classList.remove('d-none');
            const wrapper = document.getElementById('sizeHistoryTableWrapper');
            if (wrapper) wrapper.classList.add('d-none');
        }
    }

    // ============================================================
    // 7. إعادة تعيين نموذج الكسوة
    // ============================================================

    function resetClothingForm() {
        const form = document.getElementById('clothingForm');
        if (form) form.reset();

        const idField = document.getElementById('clothingId');
        if (idField) idField.value = '';

        const totalPrice = document.getElementById('totalPrice');
        if (totalPrice) totalPrice.value = 0;

        const today = new Date().toISOString().split('T')[0];
        const dateField = document.getElementById('distributionDate');
        if (dateField) dateField.value = today;

        const titleEl = document.getElementById('clothingFormTitle');
        if (titleEl) titleEl.textContent = 'تسجيل كسوة جديدة';

        const submitBtn = document.getElementById('clothingSubmitBtn');
        if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ الكسوة';

        const emptyEl = document.getElementById('sizeHistoryEmpty');
        if (emptyEl) emptyEl.classList.remove('d-none');
        const wrapper = document.getElementById('sizeHistoryTableWrapper');
        if (wrapper) wrapper.classList.add('d-none');
    }

    // ============================================================
    // 8. إضافة / تعديل كسوة (مودال)
    // ============================================================

    async function openAddClothingModal() {
        const modalElement = document.getElementById('clothingModal');
        if (!modalElement) {
            showToast('عنصر المودال غير موجود', 'error');
            return;
        }

        await populateOrphansDropdown('clothingOrphanId', 'اختر يتيم');

        resetClothingForm();

        const modal = new bootstrap.Modal(modalElement);
        modal.show();
    }

    async function openEditClothingModal(id) {
        try {
            const clothingRecords = await apiGet('/api/clothing');
            let clothing = null;
            for (const c of clothingRecords) {
                if (c.id == id) {
                    clothing = c;
                    break;
                }
            }

            if (!clothing) {
                showToast('سجل الكسوة غير موجود', 'error');
                return;
            }

            const modalElement = document.getElementById('clothingModal');
            if (!modalElement) {
                showToast('عنصر المودال غير موجود', 'error');
                return;
            }

            await populateOrphansDropdown('clothingOrphanId', 'اختر يتيم');

            const idField = document.getElementById('clothingId');
            if (idField) idField.value = clothing.id;

            const orphanSelect = document.getElementById('clothingOrphanId');
            if (orphanSelect) orphanSelect.value = clothing.orphan_id || '';

            const dateField = document.getElementById('distributionDate');
            if (dateField) dateField.value = clothing.distribution_date || '';

            const seasonField = document.getElementById('season');
            if (seasonField) seasonField.value = clothing.season || 'شتوي';

            const typeField = document.getElementById('clothingType');
            if (typeField) typeField.value = clothing.clothing_type || '';

            const shoeSize = document.getElementById('shoeSize');
            if (shoeSize) shoeSize.value = clothing.shoe_size || '';

            const bootSize = document.getElementById('bootSize');
            if (bootSize) bootSize.value = clothing.boot_size || '';

            const robeSize = document.getElementById('robeSize');
            if (robeSize) robeSize.value = clothing.robe_size || '';

            const pantsSize = document.getElementById('pantsSize');
            if (pantsSize) pantsSize.value = clothing.pants_size || '';

            const jacketSize = document.getElementById('jacketSize');
            if (jacketSize) jacketSize.value = clothing.jacket_size || '';

            const otherSize = document.getElementById('otherSize');
            if (otherSize) otherSize.value = clothing.other_size || '';

            const quantityField = document.getElementById('clothingQuantity');
            if (quantityField) quantityField.value = clothing.quantity || 1;

            const unitPriceField = document.getElementById('unitPrice');
            if (unitPriceField) unitPriceField.value = clothing.unit_price || 0;

            const totalPriceField = document.getElementById('totalPrice');
            if (totalPriceField) totalPriceField.value = clothing.total_price || 0;

            const notesField = document.getElementById('clothingNotes');
            if (notesField) notesField.value = clothing.notes || '';

            const titleEl = document.getElementById('clothingFormTitle');
            if (titleEl) titleEl.textContent = 'تعديل كسوة';

            const submitBtn = document.getElementById('clothingSubmitBtn');
            if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-save"></i> تحديث الكسوة';

            // تحميل سجل المقاسات
            if (clothing.orphan_id) {
                await loadSizeHistory(clothing.orphan_id);
            }

            const modal = new bootstrap.Modal(modalElement);
            modal.show();
        } catch (error) {
            console.error('❌ خطأ في جلب بيانات الكسوة:', error);
            showToast('حدث خطأ في تحميل بيانات الكسوة', 'error');
        }
    }

    // ============================================================
    // 9. معالج إرسال النموذج
    // ============================================================

    async function handleClothingSubmit(e) {
        e.preventDefault();

        const submitBtn = document.getElementById('clothingSubmitBtn');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';
        }

        try {
            const form = document.getElementById('clothingForm');
            if (!form) throw new Error('النموذج غير موجود');

            const formData = new FormData(form);
            const data = Object.fromEntries(formData);

            // تحويل الأرقام
            const quantity = parseFloat(data.quantity) || 1;
            const unitPrice = parseFloat(data.unitPrice) || 0;
            const totalPrice = quantity * unitPrice;

            // التحقق من الحقول المطلوبة
            if (!data.orphanId || data.orphanId === '') {
                showToast('يرجى اختيار اليتيم', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ الكسوة';
                }
                return;
            }

            if (!data.distributionDate || data.distributionDate === '') {
                showToast('يرجى تحديد تاريخ التوزيع', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ الكسوة';
                }
                return;
            }

            if (!data.clothingType || data.clothingType.trim() === '') {
                showToast('يرجى إدخال نوع الملابس', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ الكسوة';
                }
                return;
            }

            // بناء البيانات للإرسال
            const payload = {
                orphan_id: data.orphanId,
                distribution_date: data.distributionDate,
                season: data.season || 'شتوي',
                clothing_type: data.clothingType.trim(),
                shoe_size: data.shoeSize || '',
                boot_size: data.bootSize || '',
                robe_size: data.robeSize || '',
                pants_size: data.pantsSize || '',
                jacket_size: data.jacketSize || '',
                other_size: data.otherSize || '',
                quantity: quantity,
                unit_price: unitPrice,
                total_price: totalPrice,
                notes: data.notes || ''
            };

            const recordId = document.getElementById('clothingId')?.value || '';

            let response;
            if (recordId) {
                response = await apiPut(`/api/clothing/${recordId}`, payload);
                if (response.success) {
                    showToast('تم تحديث الكسوة بنجاح', 'success');
                }
            } else {
                response = await apiPost('/api/clothing', payload);
                if (response.success) {
                    showToast('تم إضافة الكسوة بنجاح', 'success');
                }
            }

            if (response && response.success) {
                const modal = bootstrap.Modal.getInstance(document.getElementById('clothingModal'));
                if (modal) modal.hide();
                resetClothingForm();
                loadClothing();
            }
        } catch (error) {
            console.error('❌ خطأ في حفظ الكسوة:', error);
            showToast(error.message || 'حدث خطأ في حفظ الكسوة', 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ الكسوة';
            }
        }
    }

    // ============================================================
    // 10. حساب السعر الإجمالي تلقائياً
    // ============================================================

    function setupPriceCalculation() {
        const quantityInput = document.getElementById('clothingQuantity');
        const unitPriceInput = document.getElementById('unitPrice');
        const totalPriceInput = document.getElementById('totalPrice');

        function calculateTotal() {
            const quantity = parseFloat(quantityInput?.value) || 0;
            const unitPrice = parseFloat(unitPriceInput?.value) || 0;
            const total = quantity * unitPrice;
            if (totalPriceInput) {
                totalPriceInput.value = total.toFixed(2);
            }
        }

        if (quantityInput) {
            quantityInput.removeEventListener('input', calculateTotal);
            quantityInput.addEventListener('input', calculateTotal);
        }
        if (unitPriceInput) {
            unitPriceInput.removeEventListener('input', calculateTotal);
            unitPriceInput.addEventListener('input', calculateTotal);
        }
    }

    // ============================================================
    // 11. ربط تغيير اليتيم لعرض سجل المقاسات
    // ============================================================

    function setupOrphanChangeListener() {
        const orphanSelect = document.getElementById('clothingOrphanId');
        if (orphanSelect) {
            orphanSelect.removeEventListener('change', handleOrphanChange);
            orphanSelect.addEventListener('change', handleOrphanChange);
        }
    }

    function handleOrphanChange(e) {
        const orphanId = this.value;
        if (orphanId && orphanId !== '') {
            loadSizeHistory(orphanId);
        } else {
            const emptyEl = document.getElementById('sizeHistoryEmpty');
            if (emptyEl) emptyEl.classList.remove('d-none');
            const wrapper = document.getElementById('sizeHistoryTableWrapper');
            if (wrapper) wrapper.classList.add('d-none');
        }
    }

    // ============================================================
    // 12. الفلاتر والبحث
    // ============================================================

    function setupFilters() {
        const searchInput = document.getElementById('searchClothing');
        const seasonFilter = document.getElementById('filterSeason');
        const dateFrom = document.getElementById('filterDateFrom');
        const dateTo = document.getElementById('filterDateTo');
        const clearBtn = document.getElementById('clearFiltersBtn');

        const filters = [searchInput, seasonFilter, dateFrom, dateTo];
        filters.forEach(filter => {
            if (filter) {
                filter.addEventListener('change', loadClothing);
                filter.addEventListener('keyup', function(e) {
                    if (e.key === 'Enter') loadClothing();
                });
            }
        });

        if (clearBtn) {
            clearBtn.addEventListener('click', function() {
                if (searchInput) searchInput.value = '';
                if (seasonFilter) seasonFilter.value = '';
                if (dateFrom) dateFrom.value = '';
                if (dateTo) dateTo.value = '';
                loadClothing();
            });
        }
    }

    // ============================================================
    // 13. أزرار الإجراءات
    // ============================================================

    function setupActions() {
        // إضافة كسوة
        const addBtn = document.getElementById('addClothingBtn');
        if (addBtn) {
            addBtn.removeEventListener('click', openAddClothingModal);
            addBtn.addEventListener('click', openAddClothingModal);
        }

        // تصدير
        const exportBtn = document.getElementById('exportClothingBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', function() {
                showToast('جاري تحضير ملف التصدير...', 'info');
            });
        }

        // طباعة
        const printBtn = document.getElementById('printClothingBtn');
        if (printBtn) {
            printBtn.addEventListener('click', function() {
                window.print();
            });
        }

        // تحديث
        const refreshBtn = document.getElementById('refreshClothingBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', function() {
                loadClothing();
                showToast('تم تحديث الجدول', 'success');
            });
        }

        // ربط نموذج الكسوة
        const form = document.getElementById('clothingForm');
        if (form) {
            form.removeEventListener('submit', handleClothingSubmit);
            form.addEventListener('submit', handleClothingSubmit);
        }

        // إضافة نوع ملابس (مؤقت)
        const addTypeBtn = document.getElementById('addClothingTypeBtn');
        if (addTypeBtn) {
            addTypeBtn.addEventListener('click', function() {
                showToast('سيتم إضافة نوع ملابس جديد في الإصدار القادم', 'info');
            });
        }

        // إعداد حساب السعر التلقائي
        setupPriceCalculation();
        setupOrphanChangeListener();
    }

    // ============================================================
    // 14. تهيئة الصفحة
    // ============================================================

    function initPage() {
        if (!document.getElementById(TABLE_ID)) {
            console.warn('⚠️ عنصر الجدول غير موجود، تخطي تهيئة clothing.js');
            return;
        }

        loadClothing();
        setupFilters();
        setupActions();

        console.log('✅ صفحة الكسوة جاهزة للعمل (نسخة مُصحَّحة)');
    }

    // تنفيذ التهيئة
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPage);
    } else {
        initPage();
    }

    // تصدير الدوال العامة
    window.clothing = {
        loadClothing: loadClothing,
        showClothingDetails: showClothingDetails,
        openAddClothingModal: openAddClothingModal,
        openEditClothingModal: openEditClothingModal,
        deleteClothing: deleteClothing,
        loadSizeHistory: loadSizeHistory,
        resetClothingForm: resetClothingForm
    };

})();