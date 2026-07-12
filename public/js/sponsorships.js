// ============================================================
// sponsorships.js - إدارة الكفالات
// الإصدار: 2.0.1 (مُصحَّح ومُحسَّن)
// الهدف: عرض وإدارة قائمة الكفالات مع كافة الإجراءات
// ============================================================

(function() {
    'use strict';

    // ===== المتغيرات العامة =====
    let dataTable = null;
    const TABLE_ID = 'sponsorshipsTable';
    const TABLE_BODY = 'sponsorshipsTableBody';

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

    const formatDateTime = window.formatDateTime || function(dateStr) {
        if (!dateStr) return '—';
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            return d.toLocaleString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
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

    // تعبئة قائمة الجهات الداعمة
    async function populateSponsorsDropdown(selectId, placeholder) {
        const select = document.getElementById(selectId);
        if (!select) return;
        try {
            const sponsors = await apiGet('/api/sponsors');
            populateSelect(selectId, sponsors, 'id', 'name', placeholder);
        } catch (error) {
            console.error('❌ خطأ في تحميل قائمة الجهات الداعمة:', error);
            populateSelect(selectId, [], 'id', 'name', placeholder);
        }
    }

    // تعبئة قائمة الأيتام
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
    // 1. جلب البيانات وعرض الجدول
    // ============================================================

    async function loadSponsorships() {
        const tbody = document.getElementById(TABLE_BODY);
        if (!tbody) return;

        try {
            // الحصول على قيم الفلاتر
            const search = document.getElementById('searchSponsorships')?.value || '';
            const status = document.getElementById('filterStatus')?.value || '';
            const sponsor = document.getElementById('filterSponsor')?.value || '';

            // بناء Query String
            const params = new URLSearchParams();
            if (search) params.append('search', search);
            if (status) params.append('status', status);
            if (sponsor) params.append('sponsor_id', sponsor);

            const url = `/api/sponsorships?${params.toString()}`;
            const sponsorships = await apiGet(url);

            // إذا كان الجدول مُهيأ مسبقاً، قم بتدميره
            if (dataTable) {
                dataTable.destroy();
                dataTable = null;
            }

            // تعبئة الجدول
            if (!sponsorships || sponsorships.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="8" class="text-center text-muted py-4">
                            <i class="fas fa-inbox fa-2x d-block mb-2 opacity-25"></i>
                            لا توجد كفالات لعرضها
                        </td>
                    </tr>
                `;
                updateStats([]);
                return;
            }

            let html = '';
            for (let i = 0; i < sponsorships.length; i++) {
                const s = sponsorships[i];
                html += `
                    <tr>
                        <td><span class="badge bg-secondary bg-opacity-25">${s.code || '—'}</span></td>
                        <td>${s.orphan_name || '—'}</td>
                        <td>${s.sponsor_name || '—'}</td>
                        <td>${formatCurrency(s.monthly_amount || 0)}</td>
                        <td>${formatDate(s.start_date)}</td>
                        <td>${formatDate(s.end_date) || '—'}</td>
                        <td>${getStatusBadge(s.status)}</td>
                        <td>
                            <div class="btn-group btn-group-sm" role="group">
                                <button class="btn btn-outline-primary view-btn" data-id="${s.id}" title="عرض">
                                    <i class="fas fa-eye"></i>
                                </button>
                                <button class="btn btn-outline-warning status-btn" data-id="${s.id}" data-status="${s.status}" title="تغيير الحالة">
                                    <i class="fas fa-exchange-alt"></i>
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
                    order: [[0, 'desc']],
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

            updateStats(sponsorships);

        } catch (error) {
            console.error('❌ خطأ في جلب الكفالات:', error);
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
            showToast('حدث خطأ في تحميل قائمة الكفالات', 'error');
        }
    }

    // ============================================================
    // 2. دوال مساعدة
    // ============================================================

    function getStatusBadge(status) {
        const statusMap = {
            'نشطة': 'badge-active',
            'موقفة': 'badge-paused',
            'منتهية': 'badge-ended'
        };
        const badgeClass = statusMap[status] || 'badge-inactive';
        return `<span class="badge-status ${badgeClass}">${status || 'غير محدد'}</span>`;
    }

    async function updateStats(sponsorships) {
        try {
            const total = sponsorships?.length || 0;
            let active = 0, paused = 0, ended = 0;
            let totalAmount = 0;

            if (sponsorships && sponsorships.length > 0) {
                for (const s of sponsorships) {
                    if (s.status === 'نشطة') active++;
                    else if (s.status === 'موقفة') paused++;
                    else if (s.status === 'منتهية') ended++;
                    totalAmount += (s.monthly_amount || 0);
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

        document.querySelectorAll('.status-btn').forEach(btn => {
            btn.removeEventListener('click', handleStatusBtn);
            btn.addEventListener('click', handleStatusBtn);
        });

        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.removeEventListener('click', handleDeleteBtn);
            btn.addEventListener('click', handleDeleteBtn);
        });
    }

    function handleViewBtn(e) {
        const id = this.dataset.id;
        showSponsorshipDetails(id);
    }

    function handleStatusBtn(e) {
        const id = this.dataset.id;
        const currentStatus = this.dataset.status;
        openStatusChangeModal(id, currentStatus);
    }

    function handleDeleteBtn(e) {
        const id = this.dataset.id;
        deleteSponsorship(id);
    }

    // ============================================================
    // 4. دوال الحذف
    // ============================================================

    async function deleteSponsorship(id) {
        const confirmed = await showConfirm(
            '⚠️ هل أنت متأكد من حذف هذه الكفالة نهائياً؟',
            'تأكيد الحذف النهائي'
        );
        if (!confirmed) return;

        try {
            const result = await apiDelete(`/api/sponsorships/${id}`);
            if (result.success) {
                showToast('تم حذف الكفالة بنجاح', 'success');
                loadSponsorships();
            }
        } catch (error) {
            console.error('❌ خطأ في حذف الكفالة:', error);
            showToast('حدث خطأ في حذف الكفالة', 'error');
        }
    }

    // ============================================================
    // 5. عرض تفاصيل الكفالة (مودال)
    // ============================================================

    async function showSponsorshipDetails(id) {
        const modalBody = document.getElementById('sponsorshipDetailBody');
        if (!modalBody) {
            console.warn('⚠️ عنصر sponsorshipDetailBody غير موجود');
            return;
        }

        const modalElement = document.getElementById('sponsorshipDetailModal');
        if (!modalElement) {
            console.warn('⚠️ عنصر sponsorshipDetailModal غير موجود');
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
            // جلب الكفالات والبحث عن الكفالة المطلوبة
            const sponsorships = await apiGet('/api/sponsorships');
            let sponsorship = null;
            for (const s of sponsorships) {
                if (s.id == id) {
                    sponsorship = s;
                    break;
                }
            }

            if (!sponsorship) {
                modalBody.innerHTML = `
                    <div class="text-center text-danger py-4">
                        <i class="fas fa-exclamation-circle fa-2x"></i>
                        <p class="mt-2">الكفالة غير موجودة</p>
                    </div>
                `;
                return;
            }

            // جلب المدفوعات (محاولة)
            let payments = [];
            try {
                payments = await apiGet(`/api/payments/${id}`);
                if (!Array.isArray(payments)) payments = [];
            } catch (e) {
                console.warn('⚠️ لا توجد مدفوعات لهذه الكفالة أو API غير متاح');
                payments = [];
            }

            let paymentsHtml = '';
            if (payments && payments.length > 0) {
                paymentsHtml = `
                    <div class="table-responsive">
                        <table class="table table-sm table-bordered">
                            <thead>
                                <tr>
                                    <th>التاريخ</th>
                                    <th>المبلغ</th>
                                    <th>طريقة الدفع</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${payments.map(p => `
                                    <tr>
                                        <td>${formatDate(p.payment_date)}</td>
                                        <td>${formatCurrency(p.amount)}</td>
                                        <td>${p.payment_method || '—'}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                `;
            } else {
                paymentsHtml = `
                    <div class="text-muted text-center py-3">
                        <i class="fas fa-info-circle"></i> لا توجد مدفوعات مسجلة لهذه الكفالة
                    </div>
                `;
            }

            modalBody.innerHTML = `
                <div class="row g-3">
                    <div class="col-md-6">
                        <div class="section-title">معلومات الكفالة</div>
                        <div class="info-item"><strong>الكود:</strong> ${sponsorship.code || '—'}</div>
                        <div class="info-item"><strong>اليتيم:</strong> ${sponsorship.orphan_name || '—'}</div>
                        <div class="info-item"><strong>الجهة الداعمة:</strong> ${sponsorship.sponsor_name || '—'}</div>
                        <div class="info-item"><strong>المبلغ الشهري:</strong> ${formatCurrency(sponsorship.monthly_amount)}</div>
                        <div class="info-item"><strong>العملة:</strong> ${sponsorship.currency || 'YER'}</div>
                        <div class="info-item"><strong>طريقة الدفع:</strong> ${sponsorship.payment_method || '—'}</div>
                        <div class="info-item"><strong>نوع الكفالة:</strong> ${sponsorship.sponsorship_type || '—'}</div>
                        <div class="info-item"><strong>تاريخ البداية:</strong> ${formatDate(sponsorship.start_date)}</div>
                        <div class="info-item"><strong>تاريخ النهاية:</strong> ${formatDate(sponsorship.end_date) || '—'}</div>
                        <div class="info-item"><strong>الحالة:</strong> ${getStatusBadge(sponsorship.status)}</div>
                    </div>
                    <div class="col-md-6">
                        <div class="section-title">المدفوعات</div>
                        ${paymentsHtml}
                        <div class="mt-3">
                            <div class="info-item"><strong>ملاحظات:</strong></div>
                            <div class="p-2 bg-dark rounded">${sponsorship.notes || 'لا توجد ملاحظات'}</div>
                        </div>
                    </div>
                </div>
            `;

        } catch (error) {
            console.error('❌ خطأ في جلب بيانات الكفالة:', error);
            modalBody.innerHTML = `
                <div class="text-center text-danger py-4">
                    <i class="fas fa-exclamation-circle fa-2x"></i>
                    <p class="mt-2">حدث خطأ في تحميل البيانات</p>
                </div>
            `;
            showToast('حدث خطأ في تحميل بيانات الكفالة', 'error');
        }
    }

    // ============================================================
    // 6. تغيير حالة الكفالة
    // ============================================================

    function openStatusChangeModal(id, currentStatus) {
        const modalElement = document.getElementById('statusChangeModal');
        if (!modalElement) {
            showToast('عنصر المودال غير موجود', 'error');
            return;
        }

        const idField = document.getElementById('statusChangeId');
        if (idField) idField.value = id;

        const statusSelect = document.getElementById('statusChangeSelect');
        if (statusSelect) statusSelect.value = currentStatus;

        const reasonField = document.getElementById('statusChangeReason');
        if (reasonField) reasonField.value = '';

        const modal = new bootstrap.Modal(modalElement);
        modal.show();
    }

    async function confirmStatusChange() {
        const id = document.getElementById('statusChangeId')?.value;
        const newStatus = document.getElementById('statusChangeSelect')?.value;
        const reason = document.getElementById('statusChangeReason')?.value?.trim() || 'تم تغيير الحالة';

        if (!id || !newStatus) {
            showToast('حدث خطأ في تغيير الحالة', 'error');
            return;
        }

        try {
            const result = await apiPut(`/api/sponsorships/${id}`, {
                status: newStatus,
                notes: reason
            });

            if (result.success) {
                showToast(`تم تغيير حالة الكفالة إلى "${newStatus}" بنجاح`, 'success');
                const modal = bootstrap.Modal.getInstance(document.getElementById('statusChangeModal'));
                if (modal) modal.hide();
                loadSponsorships();
            }
        } catch (error) {
            console.error('❌ خطأ في تغيير حالة الكفالة:', error);
            showToast('حدث خطأ في تغيير حالة الكفالة', 'error');
        }
    }

    // ============================================================
    // 7. إضافة كفالة جديدة (مودال)
    // ============================================================

    async function openAddSponsorshipModal() {
        const modalElement = document.getElementById('sponsorshipModal');
        if (!modalElement) {
            showToast('عنصر المودال غير موجود', 'error');
            return;
        }

        // تعبئة القوائم المنسدلة
        await populateOrphansDropdown('orphanId', 'اختر يتيم');
        await populateSponsorsDropdown('sponsorId', 'اختر جهة داعمة');

        // تعيين تاريخ اليوم
        const today = new Date().toISOString().split('T')[0];
        const startDate = document.getElementById('startDate');
        if (startDate) startDate.value = today;

        // إعادة تعيين النموذج
        const form = document.getElementById('sponsorshipForm');
        if (form) form.reset();

        const idField = document.getElementById('sponsorshipId');
        if (idField) idField.value = '';

        const titleEl = document.getElementById('sponsorshipFormTitle');
        if (titleEl) titleEl.textContent = 'تسجيل كفالة جديدة';

        const submitBtn = document.getElementById('sponsorshipSubmitBtn');
        if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ الكفالة';

        const modal = new bootstrap.Modal(modalElement);
        modal.show();
    }

    // ============================================================
    // 8. معالج إرسال نموذج الكفالة
    // ============================================================

    async function handleSponsorshipSubmit(e) {
        e.preventDefault();

        const submitBtn = document.getElementById('sponsorshipSubmitBtn');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';
        }

        try {
            const form = document.getElementById('sponsorshipForm');
            if (!form) throw new Error('النموذج غير موجود');

            const formData = new FormData(form);
            const data = Object.fromEntries(formData);

            // تحويل المبلغ إلى رقم
            const monthlyAmount = parseFloat(data.monthlyAmount) || 0;

            // التحقق من الحقول المطلوبة
            if (!data.orphanId || data.orphanId === '') {
                showToast('يرجى اختيار اليتيم', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ الكفالة';
                }
                return;
            }

            if (!data.sponsorId || data.sponsorId === '') {
                showToast('يرجى اختيار الجهة الداعمة', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ الكفالة';
                }
                return;
            }

            if (!data.startDate || data.startDate === '') {
                showToast('يرجى تحديد تاريخ البداية', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ الكفالة';
                }
                return;
            }

            if (monthlyAmount <= 0) {
                showToast('يرجى إدخال مبلغ شهري صحيح', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ الكفالة';
                }
                return;
            }

            // بناء البيانات للإرسال
            const payload = {
                orphan_id: data.orphanId,
                sponsor_id: data.sponsorId,
                start_date: data.startDate,
                end_date: data.endDate || null,
                monthly_amount: monthlyAmount,
                currency: data.currency || 'YER',
                payment_method: data.paymentMethod || 'نقدي',
                sponsorship_type: data.sponsorshipType || 'شهرية',
                status: data.status || 'نشطة',
                notes: data.notes || ''
            };

            const response = await apiPost('/api/sponsorships', payload);

            if (response.success) {
                showToast('تم إضافة الكفالة بنجاح', 'success');
                const modal = bootstrap.Modal.getInstance(document.getElementById('sponsorshipModal'));
                if (modal) modal.hide();
                loadSponsorships();
            }
        } catch (error) {
            console.error('❌ خطأ في إضافة الكفالة:', error);
            showToast(error.message || 'حدث خطأ في إضافة الكفالة', 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ الكفالة';
            }
        }
    }

    // ============================================================
    // 9. الفلاتر والبحث
    // ============================================================

    function setupFilters() {
        const searchInput = document.getElementById('searchSponsorships');
        const statusFilter = document.getElementById('filterStatus');
        const sponsorFilter = document.getElementById('filterSponsor');
        const clearBtn = document.getElementById('clearFiltersBtn');

        const filters = [searchInput, statusFilter, sponsorFilter];
        filters.forEach(filter => {
            if (filter) {
                filter.addEventListener('change', loadSponsorships);
                filter.addEventListener('keyup', function(e) {
                    if (e.key === 'Enter') loadSponsorships();
                });
            }
        });

        if (clearBtn) {
            clearBtn.addEventListener('click', function() {
                if (searchInput) searchInput.value = '';
                if (statusFilter) statusFilter.value = '';
                if (sponsorFilter) sponsorFilter.value = '';
                loadSponsorships();
            });
        }

        // تعبئة قائمة الجهات الداعمة في الفلتر
        populateSponsorsDropdown('filterSponsor', 'جميع الكفلاء');
    }

    // ============================================================
    // 10. أزرار الإجراءات
    // ============================================================

    function setupActions() {
        // إضافة كفالة
        const addBtn = document.getElementById('addSponsorshipBtn');
        if (addBtn) {
            addBtn.removeEventListener('click', openAddSponsorshipModal);
            addBtn.addEventListener('click', openAddSponsorshipModal);
        }

        // تصدير
        const exportBtn = document.getElementById('exportSponsorshipsBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', function() {
                showToast('جاري تحضير ملف التصدير...', 'info');
            });
        }

        // طباعة
        const printBtn = document.getElementById('printSponsorshipsBtn');
        if (printBtn) {
            printBtn.addEventListener('click', function() {
                window.print();
            });
        }

        // تحديث
        const refreshBtn = document.getElementById('refreshSponsorshipsBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', function() {
                loadSponsorships();
                showToast('تم تحديث الجدول', 'success');
            });
        }

        // ربط نموذج الكفالة
        const form = document.getElementById('sponsorshipForm');
        if (form) {
            form.removeEventListener('submit', handleSponsorshipSubmit);
            form.addEventListener('submit', handleSponsorshipSubmit);
        }

        // ربط زر تأكيد تغيير الحالة
        const statusConfirmBtn = document.getElementById('statusChangeConfirmBtn');
        if (statusConfirmBtn) {
            statusConfirmBtn.removeEventListener('click', confirmStatusChange);
            statusConfirmBtn.addEventListener('click', confirmStatusChange);
        }
    }

    // ============================================================
    // 11. تهيئة الصفحة
    // ============================================================

    function initPage() {
        if (!document.getElementById(TABLE_ID)) {
            console.warn('⚠️ عنصر الجدول غير موجود، تخطي تهيئة sponsorships.js');
            return;
        }

        loadSponsorships();
        setupFilters();
        setupActions();

        console.log('✅ صفحة الكفالات جاهزة للعمل (نسخة مُصحَّحة)');
    }

    // تنفيذ التهيئة
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPage);
    } else {
        initPage();
    }

    // تصدير الدوال العامة
    window.sponsorships = {
        loadSponsorships: loadSponsorships,
        showSponsorshipDetails: showSponsorshipDetails,
        openStatusChangeModal: openStatusChangeModal,
        confirmStatusChange: confirmStatusChange,
        openAddSponsorshipModal: openAddSponsorshipModal,
        deleteSponsorship: deleteSponsorship
    };

})();