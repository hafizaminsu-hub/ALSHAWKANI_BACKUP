// ============================================================
// notifications.js - إدارة التنبيهات
// الإصدار: 2.0.1 (مُصحَّح ومُحسَّن)
// الهدف: عرض وإدارة التنبيهات
// ============================================================

(function() {
    'use strict';

    // ===== المتغيرات العامة =====
    let dataTable = null;
    const TABLE_ID = 'notificationsTable';
    const TABLE_BODY = 'notificationsTableBody';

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

    const truncateText = window.truncateText || function(text, maxLength = 50) {
        if (!text) return '—';
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength) + '...';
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

    // تعبئة قائمة المستخدمين (إذا لم تكن موجودة في app.js)
    async function populateUsersDropdown(selectId, placeholder) {
        const select = document.getElementById(selectId);
        if (!select) return;

        try {
            const users = await apiGet('/api/users');
            if (Array.isArray(users)) {
                populateSelect(selectId, users, 'id', 'full_name', placeholder);
            } else {
                populateSelect(selectId, [], 'id', 'full_name', placeholder);
            }
        } catch (error) {
            console.error('❌ خطأ في تحميل قائمة المستخدمين:', error);
            populateSelect(selectId, [], 'id', 'full_name', placeholder);
        }
    }

    // ============================================================
    // 1. جلب البيانات وعرض الجدول
    // ============================================================

    async function loadNotifications() {
        const tbody = document.getElementById(TABLE_BODY);
        if (!tbody) return;

        try {
            // الحصول على قيم الفلاتر
            const search = document.getElementById('searchNotifications')?.value || '';
            const type = document.getElementById('filterNotificationType')?.value || '';
            const isRead = document.getElementById('filterRead')?.value || '';
            const dateFrom = document.getElementById('filterNotifDateFrom')?.value || '';
            const dateTo = document.getElementById('filterNotifDateTo')?.value || '';

            // بناء Query String
            const params = new URLSearchParams();
            if (search) params.append('search', search);
            if (type) params.append('type', type);
            if (isRead !== '') params.append('is_read', isRead);
            if (dateFrom) params.append('date_from', dateFrom);
            if (dateTo) params.append('date_to', dateTo);

            const url = `/api/notifications?${params.toString()}`;
            const notifications = await apiGet(url);

            // إذا كان الجدول مُهيأ مسبقاً، قم بتدميره
            if (dataTable) {
                dataTable.destroy();
                dataTable = null;
            }

            // تعبئة الجدول
            if (!notifications || notifications.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="6" class="text-center text-muted py-4">
                            <i class="fas fa-inbox fa-2x d-block mb-2 opacity-25"></i>
                            لا توجد تنبيهات لعرضها
                        </td>
                    </tr>
                `;
                updateStats([]);
                return;
            }

            let html = '';
            for (const notif of notifications) {
                html += `
                    <tr class="${notif.is_read ? '' : 'notification-unread'}">
                        <td>
                            <div class="fw-bold">${notif.title || '—'}</div>
                            ${notif.link ? `<a href="${notif.link}" class="text-primary small" target="_blank">${notif.link}</a>` : ''}
                        </td>
                        <td>${getTypeBadge(notif.type)}</td>
                        <td>${truncateText(notif.message || '—', 50)}</td>
                        <td>${notif.is_read ? '<span class="badge-status badge-active">مقروء</span>' : '<span class="badge-status badge-pending">غير مقروء</span>'}</td>
                        <td>${formatDateTime(notif.created_at)}</td>
                        <td>
                            <div class="btn-group btn-group-sm" role="group">
                                <button class="btn btn-outline-primary view-btn" data-id="${notif.id}" title="عرض">
                                    <i class="fas fa-eye"></i>
                                </button>
                                ${!notif.is_read ? `
                                    <button class="btn btn-outline-success mark-read-btn" data-id="${notif.id}" title="تحديد كمقروء">
                                        <i class="fas fa-check"></i>
                                    </button>
                                ` : ''}
                                <button class="btn btn-outline-danger delete-btn" data-id="${notif.id}" title="حذف">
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
                    order: [[4, 'desc']],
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

            updateStats(notifications);

        } catch (error) {
            console.error('❌ خطأ في جلب التنبيهات:', error);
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
            showToast('حدث خطأ في تحميل التنبيهات', 'error');
        }
    }

    // ============================================================
    // 2. دوال مساعدة
    // ============================================================

    function getTypeBadge(type) {
        const typeMap = {
            'معلومة': 'badge-info',
            'تحذير': 'badge-warning',
            'خطأ': 'badge-danger',
            'تذكير': 'badge-success'
        };
        const badgeClass = typeMap[type] || 'badge-info';
        return `<span class="badge-status ${badgeClass}">${type || 'معلومة'}</span>`;
    }

    async function updateStats(notifications) {
        try {
            const total = notifications?.length || 0;
            let unread = 0, read = 0, info = 0, warning = 0;

            if (notifications && notifications.length > 0) {
                for (const n of notifications) {
                    if (!n.is_read) unread++;
                    else read++;
                    if (n.type === 'معلومة') info++;
                    else if (n.type === 'تحذير' || n.type === 'خطأ') warning++;
                }
            }

            const statTotal = document.getElementById('statTotal');
            if (statTotal) statTotal.textContent = formatNumber(total);

            const statUnread = document.getElementById('statUnread');
            if (statUnread) statUnread.textContent = formatNumber(unread);

            const statRead = document.getElementById('statRead');
            if (statRead) statRead.textContent = formatNumber(read);

            const statInfo = document.getElementById('statInfo');
            if (statInfo) statInfo.textContent = formatNumber(info);

            const statWarning = document.getElementById('statWarning');
            if (statWarning) statWarning.textContent = formatNumber(warning);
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

        document.querySelectorAll('.mark-read-btn').forEach(btn => {
            btn.removeEventListener('click', handleMarkReadBtn);
            btn.addEventListener('click', handleMarkReadBtn);
        });

        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.removeEventListener('click', handleDeleteBtn);
            btn.addEventListener('click', handleDeleteBtn);
        });
    }

    function handleViewBtn(e) {
        const id = this.dataset.id;
        showNotificationDetails(id);
    }

    function handleMarkReadBtn(e) {
        const id = this.dataset.id;
        markAsRead(id);
    }

    function handleDeleteBtn(e) {
        const id = this.dataset.id;
        deleteNotification(id);
    }

    // ============================================================
    // 4. عرض تفاصيل التنبيه (مودال)
    // ============================================================

    async function showNotificationDetails(id) {
        const modalBody = document.getElementById('notifDetailBody');
        if (!modalBody) {
            console.warn('⚠️ عنصر notifDetailBody غير موجود');
            return;
        }

        const modalElement = document.getElementById('notifDetailModal');
        if (!modalElement) {
            console.warn('⚠️ عنصر notifDetailModal غير موجود');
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
            const notifications = await apiGet('/api/notifications');
            let notif = null;
            for (const n of notifications) {
                if (n.id == id) {
                    notif = n;
                    break;
                }
            }

            if (!notif) {
                modalBody.innerHTML = `
                    <div class="text-center text-danger py-4">
                        <i class="fas fa-exclamation-circle fa-2x"></i>
                        <p class="mt-2">التنبيه غير موجود</p>
                    </div>
                `;
                return;
            }

            // تحديد التنبيه كمقروء تلقائياً عند عرضه
            if (!notif.is_read) {
                await markAsRead(id, false); // لا نعيد تحميل الجدول
            }

            modalBody.innerHTML = `
                <div class="row g-3">
                    <div class="col-12">
                        <div class="section-title">${notif.title || 'تنبيه'}</div>
                        <div class="mb-3">
                            ${getTypeBadge(notif.type)}
                            <span class="text-muted me-2">|</span>
                            <span class="text-muted">${formatDateTime(notif.created_at)}</span>
                            <span class="text-muted me-2">|</span>
                            <span>${notif.is_read ? '✅ مقروء' : '📩 غير مقروء'}</span>
                        </div>
                        <div class="p-3 bg-dark rounded">
                            ${notif.message || 'لا توجد رسالة'}
                        </div>
                        ${notif.link ? `
                            <div class="mt-3">
                                <strong>الرابط:</strong>
                                <a href="${notif.link}" target="_blank" class="text-primary">${notif.link}</a>
                            </div>
                        ` : ''}
                    </div>
                </div>
            `;

        } catch (error) {
            console.error('❌ خطأ في جلب تفاصيل التنبيه:', error);
            modalBody.innerHTML = `
                <div class="text-center text-danger py-4">
                    <i class="fas fa-exclamation-circle fa-2x"></i>
                    <p class="mt-2">حدث خطأ في تحميل البيانات</p>
                </div>
            `;
            showToast('حدث خطأ في تحميل تفاصيل التنبيه', 'error');
        }
    }

    // ============================================================
    // 5. تحديد التنبيه كمقروء
    // ============================================================

    async function markAsRead(id, reload = true) {
        try {
            const result = await apiPost(`/api/notifications/${id}/read`);
            if (result.success) {
                if (reload) {
                    showToast('تم تحديد التنبيه كمقروء', 'success');
                    loadNotifications();
                }
                return true;
            }
        } catch (error) {
            console.error('❌ خطأ في تحديد التنبيه كمقروء:', error);
            if (reload) {
                showToast('حدث خطأ في تحديد التنبيه كمقروء', 'error');
            }
            return false;
        }
    }

    // ============================================================
    // 6. تحديد الكل كمقروء
    // ============================================================

    async function markAllAsRead() {
        const confirmed = await showConfirm(
            'هل أنت متأكد من تحديد جميع التنبيهات كمقروءة؟',
            'تأكيد'
        );
        if (!confirmed) return;

        try {
            const result = await apiPost('/api/notifications/mark-all-read');
            if (result.success) {
                showToast('تم تحديد جميع التنبيهات كمقروءة', 'success');
                loadNotifications();
            }
        } catch (error) {
            console.error('❌ خطأ في تحديد الكل كمقروء:', error);
            showToast('حدث خطأ في تحديد الكل كمقروء', 'error');
        }
    }

    // ============================================================
    // 7. حذف التنبيهات المقروءة
    // ============================================================

    async function deleteAllRead() {
        const confirmed = await showConfirm(
            '⚠️ هل أنت متأكد من حذف جميع التنبيهات المقروءة نهائياً؟',
            'تأكيد الحذف'
        );
        if (!confirmed) return;

        try {
            // جلب التنبيهات
            const notifications = await apiGet('/api/notifications');
            const readNotifications = notifications.filter(n => n.is_read);

            if (readNotifications.length === 0) {
                showToast('لا توجد تنبيهات مقروءة للحذف', 'info');
                return;
            }

            let deleted = 0;
            for (const n of readNotifications) {
                try {
                    await apiDelete(`/api/notifications/${n.id}`);
                    deleted++;
                } catch (e) {
                    console.warn('⚠️ فشل حذف التنبيه:', n.id);
                }
            }

            showToast(`تم حذف ${deleted} تنبيه مقروء`, 'success');
            loadNotifications();
        } catch (error) {
            console.error('❌ خطأ في حذف التنبيهات المقروءة:', error);
            showToast('حدث خطأ في حذف التنبيهات المقروءة', 'error');
        }
    }

    // ============================================================
    // 8. حذف تنبيه واحد
    // ============================================================

    async function deleteNotification(id) {
        const confirmed = await showConfirm(
            '⚠️ هل أنت متأكد من حذف هذا التنبيه نهائياً؟',
            'تأكيد الحذف'
        );
        if (!confirmed) return;

        try {
            const result = await apiDelete(`/api/notifications/${id}`);
            if (result.success) {
                showToast('تم حذف التنبيه بنجاح', 'success');
                loadNotifications();
            }
        } catch (error) {
            console.error('❌ خطأ في حذف التنبيه:', error);
            showToast('حدث خطأ في حذف التنبيه', 'error');
        }
    }

    // ============================================================
    // 9. إضافة تنبيه جديد (مودال)
    // ============================================================

    function resetNotificationForm() {
        const form = document.getElementById('addNotificationForm');
        if (form) form.reset();

        const titleField = document.getElementById('newNotifTitle');
        if (titleField) titleField.value = '';

        const typeField = document.getElementById('newNotifType');
        if (typeField) typeField.value = 'معلومة';

        const messageField = document.getElementById('newNotifMessage');
        if (messageField) messageField.value = '';

        const linkField = document.getElementById('newNotifLink');
        if (linkField) linkField.value = '';

        const userField = document.getElementById('newNotifUser');
        if (userField) userField.value = '';
    }

    async function openAddNotificationModal() {
        // تعبئة قائمة المستخدمين
        await populateUsersDropdown('newNotifUser', 'جميع المستخدمين');

        // إعادة تعيين النموذج
        resetNotificationForm();

        const modalElement = document.getElementById('addNotificationModal');
        if (!modalElement) {
            showToast('عنصر المودال غير موجود', 'error');
            return;
        }
        const modal = new bootstrap.Modal(modalElement);
        modal.show();
    }

    async function saveNewNotification() {
        const title = document.getElementById('newNotifTitle')?.value?.trim() || '';
        const type = document.getElementById('newNotifType')?.value || 'معلومة';
        const message = document.getElementById('newNotifMessage')?.value?.trim() || '';
        const link = document.getElementById('newNotifLink')?.value?.trim() || '';
        const userId = document.getElementById('newNotifUser')?.value || '';

        // التحقق من الحقول المطلوبة
        if (!title) {
            showToast('يرجى إدخال عنوان التنبيه', 'error');
            return;
        }

        if (!message) {
            showToast('يرجى إدخال رسالة التنبيه', 'error');
            return;
        }

        try {
            const data = {
                title: title,
                type: type,
                message: message,
                link: link || null
            };

            // إذا تم تحديد مستخدم معين
            if (userId && userId !== '') {
                data.user_id = parseInt(userId);
            }

            const result = await apiPost('/api/notifications', data);
            if (result.success) {
                showToast('تم إضافة التنبيه بنجاح', 'success');
                const modal = bootstrap.Modal.getInstance(document.getElementById('addNotificationModal'));
                if (modal) modal.hide();
                resetNotificationForm();
                loadNotifications();
            }
        } catch (error) {
            console.error('❌ خطأ في إضافة التنبيه:', error);
            showToast(error.message || 'حدث خطأ في إضافة التنبيه', 'error');
        }
    }

    // ============================================================
    // 10. الفلاتر والبحث
    // ============================================================

    function setupFilters() {
        const searchInput = document.getElementById('searchNotifications');
        const typeFilter = document.getElementById('filterNotificationType');
        const readFilter = document.getElementById('filterRead');
        const dateFrom = document.getElementById('filterNotifDateFrom');
        const dateTo = document.getElementById('filterNotifDateTo');
        const clearBtn = document.getElementById('clearNotifFiltersBtn');

        const filters = [searchInput, typeFilter, readFilter, dateFrom, dateTo];
        filters.forEach(filter => {
            if (filter) {
                filter.addEventListener('change', loadNotifications);
                filter.addEventListener('keyup', function(e) {
                    if (e.key === 'Enter') loadNotifications();
                });
            }
        });

        if (clearBtn) {
            clearBtn.addEventListener('click', function() {
                if (searchInput) searchInput.value = '';
                if (typeFilter) typeFilter.value = '';
                if (readFilter) readFilter.value = '';
                if (dateFrom) dateFrom.value = '';
                if (dateTo) dateTo.value = '';
                loadNotifications();
            });
        }
    }

    // ============================================================
    // 11. أزرار الإجراءات
    // ============================================================

    function setupActions() {
        // تحديد الكل كمقروء
        const markAllBtn = document.getElementById('markAllReadBtn');
        if (markAllBtn) {
            markAllBtn.removeEventListener('click', markAllAsRead);
            markAllBtn.addEventListener('click', markAllAsRead);
        }

        // حذف المقروءة
        const deleteReadBtn = document.getElementById('deleteAllReadBtn');
        if (deleteReadBtn) {
            deleteReadBtn.removeEventListener('click', deleteAllRead);
            deleteReadBtn.addEventListener('click', deleteAllRead);
        }

        // إضافة تنبيه
        const addBtn = document.getElementById('addNotificationBtn');
        if (addBtn) {
            addBtn.removeEventListener('click', openAddNotificationModal);
            addBtn.addEventListener('click', openAddNotificationModal);
        }

        // تصدير
        const exportBtn = document.getElementById('exportNotificationsBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', function() {
                showToast('جاري تحضير ملف التصدير...', 'info');
            });
        }

        // طباعة
        const printBtn = document.getElementById('printNotificationsBtn');
        if (printBtn) {
            printBtn.addEventListener('click', function() {
                window.print();
            });
        }

        // تحديث
        const refreshBtn = document.getElementById('refreshNotificationsBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', function() {
                loadNotifications();
                showToast('تم تحديث الجدول', 'success');
            });
        }

        // ربط زر حفظ التنبيه
        const saveBtn = document.getElementById('saveNotificationBtn');
        if (saveBtn) {
            saveBtn.removeEventListener('click', saveNewNotification);
            saveBtn.addEventListener('click', saveNewNotification);
        }
    }

    // ============================================================
    // 12. تهيئة الصفحة
    // ============================================================

    function initPage() {
        if (!document.getElementById(TABLE_ID)) {
            console.warn('⚠️ عنصر الجدول غير موجود، تخطي تهيئة notifications.js');
            return;
        }

        loadNotifications();
        setupFilters();
        setupActions();

        console.log('✅ صفحة التنبيهات جاهزة للعمل (نسخة مُصحَّحة)');
    }

    // تنفيذ التهيئة
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPage);
    } else {
        initPage();
    }

    // تصدير الدوال العامة
    window.notifications = {
        loadNotifications: loadNotifications,
        showNotificationDetails: showNotificationDetails,
        markAsRead: markAsRead,
        markAllAsRead: markAllAsRead,
        deleteAllRead: deleteAllRead,
        deleteNotification: deleteNotification,
        openAddNotificationModal: openAddNotificationModal,
        saveNewNotification: saveNewNotification,
        resetNotificationForm: resetNotificationForm
    };

})();