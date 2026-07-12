// ============================================================
// documents.js - إدارة الوثائق
// الإصدار: 2.0.1 (مُصحَّح ومُحسَّن)
// الهدف: عرض وإدارة وثائق الأيتام
// ============================================================

(function() {
    'use strict';

    // ===== المتغيرات العامة =====
    let dataTable = null;
    const TABLE_ID = 'documentsTable';
    const TABLE_BODY = 'documentsTableBody';
    let currentOrphanId = null;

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

    const apiUpload = window.apiUpload || async function(url, formData) {
        const res = await fetch(url, {
            method: 'POST',
            credentials: 'include',
            body: formData
            // لا نضيف Content-Type هنا، سيتم تعيينه تلقائياً مع FormData
        });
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

    // ============================================================
    // 1. دوال مساعدة خاصة بالوثائق
    // ============================================================

    function getFileStatusBadge(status) {
        if (status === 'مكتمل') {
            return '<span class="badge-status badge-success">مكتمل</span>';
        } else {
            return '<span class="badge-status badge-danger">ناقص</span>';
        }
    }

    function getDocumentStatusBadge(status) {
        if (status === 'موجودة') {
            return '<span class="badge-status badge-success">موجودة</span>';
        } else {
            return '<span class="badge-status badge-danger">غير موجودة</span>';
        }
    }

    // ============================================================
    // 2. جلب البيانات وعرض الجدول
    // ============================================================

    async function loadDocuments() {
        const tbody = document.getElementById(TABLE_BODY);
        if (!tbody) return;

        try {
            // الحصول على قيم الفلاتر
            const search = document.getElementById('searchDocuments')?.value || '';
            const status = document.getElementById('filterStatus')?.value || '';

            // بناء Query String
            const params = new URLSearchParams();
            if (search) params.append('search', search);
            if (status) params.append('file_status', status);

            const url = `/api/orphans?${params.toString()}`;
            const orphans = await apiGet(url);

            // إذا كان الجدول مُهيأ مسبقاً، قم بتدميره
            if (dataTable) {
                dataTable.destroy();
                dataTable = null;
            }

            // تعبئة الجدول
            if (!orphans || orphans.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="6" class="text-center text-muted py-4">
                            <i class="fas fa-inbox fa-2x d-block mb-2 opacity-25"></i>
                            لا توجد بيانات لعرضها
                        </td>
                    </tr>
                `;
                updateStats([]);
                return;
            }

            let html = '';
            for (const orphan of orphans) {
                const available = orphan.documents_available || 0;
                const missing = orphan.documents_missing || 0;
                html += `
                    <tr>
                        <td>${orphan.full_name || '—'}</td>
                        <td>${getFileStatusBadge(orphan.file_status)}</td>
                        <td>
                            <span class="badge bg-success bg-opacity-25 text-light">
                                ${available}
                            </span>
                        </td>
                        <td>
                            <span class="badge bg-danger bg-opacity-25 text-light">
                                ${missing}
                            </span>
                        </td>
                        <td>${available + missing}</td>
                        <td>
                            <div class="btn-group btn-group-sm" role="group">
                                <button class="btn btn-outline-primary manage-btn" data-id="${orphan.id}" data-name="${orphan.full_name}" title="إدارة الوثائق">
                                    <i class="fas fa-file-archive"></i>
                                </button>
                                <button class="btn btn-outline-info view-btn" data-id="${orphan.id}" title="عرض الوثائق">
                                    <i class="fas fa-eye"></i>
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

            updateStats(orphans);

        } catch (error) {
            console.error('❌ خطأ في جلب البيانات:', error);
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
            showToast('حدث خطأ في تحميل قائمة الوثائق', 'error');
        }
    }

    // ============================================================
    // 3. دوال مساعدة
    // ============================================================

    async function updateStats(orphans) {
        try {
            const total = orphans?.length || 0;
            let complete = 0, incomplete = 0, totalDocs = 0;

            if (orphans && orphans.length > 0) {
                for (const o of orphans) {
                    if (o.file_status === 'مكتمل') complete++;
                    else incomplete++;
                    totalDocs += (o.documents_available || 0) + (o.documents_missing || 0);
                }
            }

            const statTotal = document.getElementById('statTotal');
            if (statTotal) statTotal.textContent = formatNumber(total);

            const statComplete = document.getElementById('statComplete');
            if (statComplete) statComplete.textContent = formatNumber(complete);

            const statIncomplete = document.getElementById('statIncomplete');
            if (statIncomplete) statIncomplete.textContent = formatNumber(incomplete);

            const statTotalDocs = document.getElementById('statTotalDocs');
            if (statTotalDocs) statTotalDocs.textContent = formatNumber(totalDocs);
        } catch (error) {
            console.error('❌ خطأ في تحديث الإحصائيات:', error);
        }
    }

    // ============================================================
    // 4. ربط الأحداث
    // ============================================================

    function bindTableEvents() {
        document.querySelectorAll('.manage-btn').forEach(btn => {
            btn.removeEventListener('click', handleManageBtn);
            btn.addEventListener('click', handleManageBtn);
        });

        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.removeEventListener('click', handleViewBtn);
            btn.addEventListener('click', handleViewBtn);
        });
    }

    function handleManageBtn(e) {
        const id = this.dataset.id;
        const name = this.dataset.name;
        openDocumentsModal(id, name);
    }

    function handleViewBtn(e) {
        const id = this.dataset.id;
        showToast('سيتم عرض جميع وثائق اليتيم في الإصدار القادم', 'info');
    }

    // ============================================================
    // 5. إعادة تعيين مودال الوثائق
    // ============================================================

    function resetDocumentsModal() {
        const form = document.getElementById('documentsForm');
        if (form) form.reset();

        const docType = document.getElementById('newDocType');
        if (docType) docType.value = 'شهادة الميلاد';

        const docStatus = document.getElementById('newDocStatus');
        if (docStatus) docStatus.value = 'موجودة';

        const notesField = document.getElementById('newDocNotes');
        if (notesField) notesField.value = '';

        const fileInput = document.getElementById('newDocFile');
        if (fileInput) fileInput.value = '';
    }

    // ============================================================
    // 6. مودال إدارة الوثائق
    // ============================================================

    async function openDocumentsModal(orphanId, orphanName) {
        currentOrphanId = orphanId;

        const modalElement = document.getElementById('documentsModal');
        if (!modalElement) {
            showToast('عنصر المودال غير موجود', 'error');
            return;
        }

        // تعيين معلومات اليتيم
        const idField = document.getElementById('docOrphanId');
        if (idField) idField.value = orphanId;

        const nameField = document.getElementById('docOrphanName');
        if (nameField) nameField.value = orphanName;

        const fullNameField = document.getElementById('docOrphanFullName');
        if (fullNameField) fullNameField.textContent = orphanName;

        // جلب بيانات اليتيم لتحديد حالة الملف
        try {
            const orphan = await apiGet('/api/orphans/' + orphanId);
            if (orphan) {
                const statusBadge = document.getElementById('docOrphanFileStatus');
                if (statusBadge) {
                    statusBadge.textContent = orphan.file_status || 'ناقص';
                    statusBadge.className = 'badge-status ' + (orphan.file_status === 'مكتمل' ? 'badge-success' : 'badge-danger');
                }
            }
        } catch (error) {
            console.error('❌ خطأ في جلب حالة اليتيم:', error);
        }

        // جلب وثائق اليتيم
        await loadOrphanDocuments(orphanId);

        // إعادة تعيين نموذج الإضافة
        resetDocumentsModal();

        const modal = new bootstrap.Modal(modalElement);
        modal.show();
    }

    // ============================================================
    // 7. جلب وعرض وثائق اليتيم
    // ============================================================

    async function loadOrphanDocuments(orphanId) {
        const container = document.getElementById('documentsList');
        if (!container) return;

        try {
            container.innerHTML = `
                <div class="text-center py-3 text-muted">
                    <i class="fas fa-spinner fa-spin"></i> جاري التحميل...
                </div>
            `;

            const documents = await apiGet('/api/documents/' + orphanId);

            if (!documents || documents.length === 0) {
                container.innerHTML = `
                    <div class="text-center text-muted py-3">
                        <i class="fas fa-info-circle"></i> لا توجد وثائق مسجلة لهذا اليتيم
                    </div>
                `;
                return;
            }

            // عرض الوثائق في قائمة منظمة
            let html = '';
            for (const doc of documents) {
                const fileLink = doc.file_path ? '<a href="/' + doc.file_path + '" target="_blank" class="text-primary ms-2" title="فتح الملف"><i class="fas fa-external-link-alt"></i></a>' : '';
                html += `
                    <div class="doc-item" data-id="${doc.id}">
                        <div class="doc-name">
                            <i class="fas fa-file-${doc.doc_type === 'صور شخصية' ? 'image' : 'alt'}"></i>
                            <span>${doc.doc_type || 'غير محدد'}</span>
                            ${fileLink}
                        </div>
                        <div class="doc-status">
                            <div class="form-check form-switch">
                                <input class="form-check-input doc-status-switch" type="checkbox" 
                                       data-id="${doc.id}" 
                                       ${doc.doc_status === 'موجودة' ? 'checked' : ''}>
                                <label class="form-check-label">${getDocumentStatusBadge(doc.doc_status)}</label>
                            </div>
                            <button class="btn btn-sm btn-outline-danger delete-doc-btn ms-2" data-id="${doc.id}" title="حذف الوثيقة">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                `;
            }
            container.innerHTML = html;

            // ربط أحداث التبديل
            document.querySelectorAll('.doc-status-switch').forEach(switchBtn => {
                switchBtn.removeEventListener('change', handleStatusSwitch);
                switchBtn.addEventListener('change', handleStatusSwitch);
            });

            // ربط أحداث الحذف
            document.querySelectorAll('.delete-doc-btn').forEach(btn => {
                btn.removeEventListener('click', handleDeleteDocBtn);
                btn.addEventListener('click', handleDeleteDocBtn);
            });

        } catch (error) {
            console.error('❌ خطأ في جلب وثائق اليتيم:', error);
            container.innerHTML = `
                <div class="text-center text-danger py-3">
                    <i class="fas fa-exclamation-circle"></i> حدث خطأ في تحميل الوثائق
                </div>
            `;
            showToast('حدث خطأ في تحميل وثائق اليتيم', 'error');
        }
    }

    function handleStatusSwitch(e) {
        const docId = this.dataset.id;
        const status = this.checked ? 'موجودة' : 'غير موجودة';
        updateDocumentStatus(docId, status);
    }

    function handleDeleteDocBtn(e) {
        const docId = this.dataset.id;
        deleteDocument(docId);
    }

    // ============================================================
    // 8. دوال إدارة الوثائق
    // ============================================================

    async function updateDocumentStatus(docId, status) {
        try {
            const result = await apiPut('/api/documents/' + docId + '/status', { status: status });
            if (result.success) {
                showToast('تم تحديث حالة الوثيقة بنجاح', 'success');
                // تحديث قائمة الوثائق
                if (currentOrphanId) {
                    await loadOrphanDocuments(currentOrphanId);
                }
                // تحديث الجدول الرئيسي
                loadDocuments();
            }
        } catch (error) {
            console.error('❌ خطأ في تحديث حالة الوثيقة:', error);
            showToast('حدث خطأ في تحديث حالة الوثيقة', 'error');
        }
    }

    async function deleteDocument(docId) {
        const confirmed = await showConfirm(
            '⚠️ هل أنت متأكد من حذف هذه الوثيقة نهائياً؟',
            'تأكيد الحذف النهائي'
        );
        if (!confirmed) return;

        try {
            const result = await apiDelete('/api/documents/' + docId);
            if (result.success) {
                showToast('تم حذف الوثيقة بنجاح', 'success');
                if (currentOrphanId) {
                    await loadOrphanDocuments(currentOrphanId);
                }
                loadDocuments();
            }
        } catch (error) {
            console.error('❌ خطأ في حذف الوثيقة:', error);
            showToast('حدث خطأ في حذف الوثيقة', 'error');
        }
    }

    // ============================================================
    // 9. إضافة وثيقة جديدة
    // ============================================================

    async function addNewDocument() {
        const orphanId = document.getElementById('docOrphanId')?.value;
        const docType = document.getElementById('newDocType')?.value;
        const docStatus = document.getElementById('newDocStatus')?.value;
        const notes = document.getElementById('newDocNotes')?.value || '';
        const fileInput = document.getElementById('newDocFile');

        if (!orphanId) {
            showToast('يرجى اختيار يتيم أولاً', 'error');
            return;
        }

        if (!docType) {
            showToast('يرجى تحديد نوع الوثيقة', 'error');
            return;
        }

        try {
            const data = {
                orphan_id: orphanId,
                doc_type: docType,
                doc_status: docStatus,
                notes: notes
            };

            // إذا كان هناك ملف مرفوع
            if (fileInput && fileInput.files && fileInput.files[0]) {
                const formData = new FormData();
                formData.append('file', fileInput.files[0]);
                formData.append('orphan_id', orphanId);
                formData.append('doc_type', docType);
                formData.append('doc_status', docStatus);
                formData.append('notes', notes);

                const uploadResult = await apiUpload('/api/upload', formData);
                if (uploadResult.success) {
                    data.file_path = uploadResult.filePath;
                } else {
                    showToast('فشل رفع الملف، سيتم حفظ الوثيقة بدون ملف', 'warning');
                }
            }

            const result = await apiPost('/api/documents', data);
            if (result.success) {
                showToast('تم إضافة الوثيقة بنجاح', 'success');
                // إعادة تعيين النموذج
                resetDocumentsModal();
                // تحديث القائمة
                if (currentOrphanId) {
                    await loadOrphanDocuments(currentOrphanId);
                }
                loadDocuments();
            }
        } catch (error) {
            console.error('❌ خطأ في إضافة الوثيقة:', error);
            showToast(error.message || 'حدث خطأ في إضافة الوثيقة', 'error');
        }
    }

    // ============================================================
    // 10. الفلاتر والبحث
    // ============================================================

    function setupFilters() {
        const searchInput = document.getElementById('searchDocuments');
        const statusFilter = document.getElementById('filterStatus');
        const clearBtn = document.getElementById('clearFiltersBtn');

        const filters = [searchInput, statusFilter];
        filters.forEach(filter => {
            if (filter) {
                filter.addEventListener('change', loadDocuments);
                filter.addEventListener('keyup', function(e) {
                    if (e.key === 'Enter') loadDocuments();
                });
            }
        });

        if (clearBtn) {
            clearBtn.addEventListener('click', function() {
                if (searchInput) searchInput.value = '';
                if (statusFilter) statusFilter.value = '';
                loadDocuments();
            });
        }
    }

    // ============================================================
    // 11. أزرار الإجراءات
    // ============================================================

    function setupActions() {
        // تحديث
        const refreshBtn = document.getElementById('refreshDocumentsBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', function() {
                loadDocuments();
                showToast('تم تحديث الجدول', 'success');
            });
        }

        // زر إضافة وثيقة
        const addDocBtn = document.getElementById('addDocBtn');
        if (addDocBtn) {
            addDocBtn.removeEventListener('click', addNewDocument);
            addDocBtn.addEventListener('click', addNewDocument);
        }

        // زر حفظ التغييرات (إغلاق المودال وحفظ التغييرات)
        const saveBtn = document.getElementById('saveDocumentsBtn');
        if (saveBtn) {
            saveBtn.addEventListener('click', function() {
                const modal = bootstrap.Modal.getInstance(document.getElementById('documentsModal'));
                if (modal) modal.hide();
                showToast('تم حفظ التغييرات', 'success');
            });
        }

        // دعم رفع الملفات بالضغط على الحقل
        const fileInput = document.getElementById('newDocFile');
        if (fileInput) {
            fileInput.addEventListener('change', function() {
                if (this.files && this.files[0]) {
                    showToast('تم اختيار الملف: ' + this.files[0].name, 'success');
                }
            });
        }
    }

    // ============================================================
    // 12. تهيئة الصفحة
    // ============================================================

    function initPage() {
        if (!document.getElementById(TABLE_ID)) {
            console.warn('⚠️ عنصر الجدول غير موجود، تخطي تهيئة documents.js');
            return;
        }

        loadDocuments();
        setupFilters();
        setupActions();

        console.log('✅ صفحة الوثائق جاهزة للعمل (نسخة مُصحَّحة)');
    }

    // تنفيذ التهيئة
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPage);
    } else {
        initPage();
    }

    // تصدير الدوال العامة
    window.documents = {
        loadDocuments: loadDocuments,
        openDocumentsModal: openDocumentsModal,
        loadOrphanDocuments: loadOrphanDocuments,
        addNewDocument: addNewDocument,
        updateDocumentStatus: updateDocumentStatus,
        deleteDocument: deleteDocument,
        resetDocumentsModal: resetDocumentsModal
    };

})();