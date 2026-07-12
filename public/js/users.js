// ============================================================
// users.js - إدارة المستخدمين
// الإصدار: 2.0.1 (مُصحَّح ومُحسَّن)
// الهدف: عرض وإدارة مستخدمي النظام
// ============================================================

(function() {
    'use strict';

    // ===== المتغيرات العامة =====
    let dataTable = null;
    const TABLE_ID = 'usersTable';
    const TABLE_BODY = 'usersTableBody';
    let isEditMode = false;
    let editingUserId = null;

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

    // تعبئة قائمة الأدوار (إذا لم تكن موجودة في app.js)
    async function populateRolesDropdown(selectId, placeholder) {
        const select = document.getElementById(selectId);
        if (!select) return;

        try {
            // محاولة جلب الأدوار من الـ API (إذا كان متاحاً)
            let roles = [];
            try {
                const response = await apiGet('/api/roles');
                if (Array.isArray(response)) {
                    roles = response;
                }
            } catch (e) {
                console.warn('⚠️ تعذر جلب الأدوار من API، استخدام القيم الافتراضية');
            }

            // إذا لم يتم جلب الأدوار، استخدام القيم الافتراضية
            if (roles.length === 0) {
                roles = [
                    { id: 1, name: 'مدير' },
                    { id: 2, name: 'مشرف' },
                    { id: 3, name: 'مستخدم' },
                    { id: 4, name: 'زائر' }
                ];
            }

            populateSelect(selectId, roles, 'id', 'name', placeholder);
        } catch (error) {
            console.error('❌ خطأ في تحميل قائمة الأدوار:', error);
            // استخدام القيم الافتراضية في حالة الخطأ
            const roles = [
                { id: 1, name: 'مدير' },
                { id: 2, name: 'مشرف' },
                { id: 3, name: 'مستخدم' },
                { id: 4, name: 'زائر' }
            ];
            populateSelect(selectId, roles, 'id', 'name', placeholder);
        }
    }

    // ============================================================
    // 1. جلب البيانات وعرض الجدول
    // ============================================================

    async function loadUsers() {
        const tbody = document.getElementById(TABLE_BODY);
        if (!tbody) return;

        try {
            const search = document.getElementById('searchUsers')?.value || '';
            const roleId = document.getElementById('filterRole')?.value || '';
            const isActive = document.getElementById('filterActive')?.value || '';

            const params = new URLSearchParams();
            if (search) params.append('search', search);
            if (roleId) params.append('role_id', roleId);
            if (isActive !== '') params.append('is_active', isActive);

            const url = `/api/users?${params.toString()}`;
            const users = await apiGet(url);

            // تدمير الجدول القديم
            if (dataTable) {
                dataTable.destroy();
                dataTable = null;
            }

            if (!users || users.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="7" class="text-center text-muted py-4">
                            <i class="fas fa-inbox fa-2x d-block mb-2 opacity-25"></i>
                            لا توجد بيانات لعرضها
                        </td>
                    </tr>
                `;
                updateStats([]);
                return;
            }

            let html = '';
            for (const user of users) {
                const roleName = getRoleName(user.role_id, user.role_name);
                html += `
                    <tr>
                        <td><span class="fw-bold">${user.username || '—'}</span></td>
                        <td>${user.full_name || '—'}</td>
                        <td>${user.email || '—'}</td>
                        <td>${roleName}</td>
                        <td>${user.is_active ? '<span class="badge-status badge-active">نشط</span>' : '<span class="badge-status badge-inactive">غير نشط</span>'}</td>
                        <td>${formatDateTime(user.last_login)}</td>
                        <td>
                            <div class="btn-group btn-group-sm" role="group">
                                <button class="btn btn-outline-primary view-btn" data-id="${user.id}" title="عرض">
                                    <i class="fas fa-eye"></i>
                                </button>
                                <button class="btn btn-outline-warning edit-btn" data-id="${user.id}" title="تعديل">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="btn btn-outline-danger reset-btn" data-id="${user.id}" data-name="${user.full_name}" title="إعادة تعيين كلمة المرور">
                                    <i class="fas fa-key"></i>
                                </button>
                                ${user.id !== 1 ? `
                                    <button class="btn btn-outline-danger delete-btn" data-id="${user.id}" title="حذف">
                                        <i class="fas fa-trash"></i>
                                    </button>
                                ` : ''}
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

            updateStats(users);

        } catch (error) {
            console.error('❌ خطأ في جلب المستخدمين:', error);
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
            showToast('حدث خطأ في تحميل قائمة المستخدمين', 'error');
        }
    }

    // ============================================================
    // 2. دوال مساعدة
    // ============================================================

    function getRoleName(roleId, roleName) {
        if (roleName) return roleName;
        const roles = {
            1: 'مدير',
            2: 'مشرف',
            3: 'مستخدم',
            4: 'زائر'
        };
        return roles[roleId] || 'غير محدد';
    }

    async function updateStats(users) {
        try {
            const total = users?.length || 0;
            let active = 0, admins = 0;
            if (users && users.length > 0) {
                for (const u of users) {
                    if (u.is_active === 1 || u.is_active === true) active++;
                    if (u.role_id === 1) admins++;
                }
            }
            const inactive = total - active;

            const statTotal = document.getElementById('statTotal');
            if (statTotal) statTotal.textContent = formatNumber(total);

            const statActive = document.getElementById('statActive');
            if (statActive) statActive.textContent = formatNumber(active);

            const statInactive = document.getElementById('statInactive');
            if (statInactive) statInactive.textContent = formatNumber(inactive);

            const statAdmins = document.getElementById('statAdmins');
            if (statAdmins) statAdmins.textContent = formatNumber(admins);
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

        document.querySelectorAll('.reset-btn').forEach(btn => {
            btn.removeEventListener('click', handleResetBtn);
            btn.addEventListener('click', handleResetBtn);
        });

        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.removeEventListener('click', handleDeleteBtn);
            btn.addEventListener('click', handleDeleteBtn);
        });
    }

    function handleViewBtn(e) {
        const id = this.dataset.id;
        showUserDetails(id);
    }

    function handleEditBtn(e) {
        const id = this.dataset.id;
        openEditUserModal(id);
    }

    function handleResetBtn(e) {
        const id = this.dataset.id;
        const name = this.dataset.name;
        openResetPasswordModal(id, name);
    }

    function handleDeleteBtn(e) {
        const id = this.dataset.id;
        deleteUser(id);
    }

    // ============================================================
    // 4. عرض تفاصيل المستخدم (مودال)
    // ============================================================

    async function showUserDetails(id) {
        const modalBody = document.getElementById('userDetailBody');
        if (!modalBody) {
            console.warn('⚠️ عنصر userDetailBody غير موجود');
            return;
        }

        const modalElement = document.getElementById('userDetailModal');
        if (!modalElement) {
            console.warn('⚠️ عنصر userDetailModal غير موجود');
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
            const users = await apiGet('/api/users');
            let user = null;
            for (const u of users) {
                if (u.id == id) {
                    user = u;
                    break;
                }
            }

            if (!user) {
                modalBody.innerHTML = `
                    <div class="text-center text-danger py-4">
                        <i class="fas fa-exclamation-circle fa-2x"></i>
                        <p class="mt-2">المستخدم غير موجود</p>
                    </div>
                `;
                return;
            }

            modalBody.innerHTML = `
                <div class="row g-3">
                    <div class="col-md-6">
                        <div class="section-title">معلومات المستخدم</div>
                        <div class="info-item"><strong>اسم المستخدم:</strong> ${user.username || '—'}</div>
                        <div class="info-item"><strong>الاسم الكامل:</strong> ${user.full_name || '—'}</div>
                        <div class="info-item"><strong>البريد الإلكتروني:</strong> ${user.email || '—'}</div>
                        <div class="info-item"><strong>رقم الهاتف:</strong> ${user.phone || '—'}</div>
                        <div class="info-item"><strong>الدور:</strong> ${getRoleName(user.role_id, user.role_name)}</div>
                        <div class="info-item"><strong>الحالة:</strong> ${user.is_active ? 'نشط' : 'غير نشط'}</div>
                    </div>
                    <div class="col-md-6">
                        <div class="section-title">معلومات التسجيل</div>
                        <div class="info-item"><strong>تاريخ الإنشاء:</strong> ${formatDateTime(user.created_at)}</div>
                        <div class="info-item"><strong>آخر تحديث:</strong> ${formatDateTime(user.updated_at)}</div>
                        <div class="info-item"><strong>آخر تسجيل دخول:</strong> ${formatDateTime(user.last_login)}</div>
                    </div>
                </div>
            `;

        } catch (error) {
            console.error('❌ خطأ في جلب بيانات المستخدم:', error);
            modalBody.innerHTML = `
                <div class="text-center text-danger py-4">
                    <i class="fas fa-exclamation-circle fa-2x"></i>
                    <p class="mt-2">حدث خطأ في تحميل البيانات</p>
                </div>
            `;
            showToast('حدث خطأ في تحميل بيانات المستخدم', 'error');
        }
    }

    // ============================================================
    // 5. إضافة / تعديل مستخدم (مودال)
    // ============================================================

    function resetUserForm() {
        const form = document.getElementById('userForm');
        if (form) form.reset();

        const idField = document.getElementById('userId');
        if (idField) idField.value = '';

        const passwordField = document.getElementById('passwordField');
        if (passwordField) passwordField.style.display = 'block';

        const passwordInput = document.getElementById('password');
        if (passwordInput) {
            passwordInput.required = true;
            passwordInput.value = '';
        }

        const passwordReq = document.getElementById('passwordRequired');
        if (passwordReq) passwordReq.textContent = '*';

        const activeCheck = document.getElementById('isActive');
        if (activeCheck) activeCheck.checked = true;

        isEditMode = false;
        editingUserId = null;
    }

    async function openAddUserModal() {
        resetUserForm();

        await populateRolesDropdown('roleId', 'اختر الدور');

        const titleEl = document.getElementById('userFormTitle');
        if (titleEl) titleEl.textContent = 'إضافة مستخدم جديد';

        const submitBtn = document.getElementById('userSubmitBtn');
        if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ المستخدم';

        const modalElement = document.getElementById('userModal');
        if (!modalElement) {
            showToast('عنصر المودال غير موجود', 'error');
            return;
        }
        const modal = new bootstrap.Modal(modalElement);
        modal.show();
    }

    async function openEditUserModal(id) {
        try {
            const users = await apiGet('/api/users');
            let user = null;
            for (const u of users) {
                if (u.id == id) {
                    user = u;
                    break;
                }
            }

            if (!user) {
                showToast('المستخدم غير موجود', 'error');
                return;
            }

            isEditMode = true;
            editingUserId = id;

            await populateRolesDropdown('roleId', 'اختر الدور');

            const idField = document.getElementById('userId');
            if (idField) idField.value = user.id;

            const usernameField = document.getElementById('username');
            if (usernameField) usernameField.value = user.username || '';

            const fullNameField = document.getElementById('fullName');
            if (fullNameField) fullNameField.value = user.full_name || '';

            const emailField = document.getElementById('email');
            if (emailField) emailField.value = user.email || '';

            const phoneField = document.getElementById('phone');
            if (phoneField) phoneField.value = user.phone || '';

            const roleField = document.getElementById('roleId');
            if (roleField) roleField.value = user.role_id || '';

            const activeCheck = document.getElementById('isActive');
            if (activeCheck) activeCheck.checked = user.is_active === 1 || user.is_active === true;

            // إخفاء حقل كلمة المرور في وضع التعديل
            const passwordField = document.getElementById('passwordField');
            if (passwordField) passwordField.style.display = 'none';

            const passwordInput = document.getElementById('password');
            if (passwordInput) {
                passwordInput.required = false;
                passwordInput.value = '';
            }

            const passwordReq = document.getElementById('passwordRequired');
            if (passwordReq) passwordReq.textContent = '(اختياري)';

            const titleEl = document.getElementById('userFormTitle');
            if (titleEl) titleEl.textContent = 'تعديل مستخدم';

            const submitBtn = document.getElementById('userSubmitBtn');
            if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-save"></i> تحديث المستخدم';

            const modalElement = document.getElementById('userModal');
            if (!modalElement) {
                showToast('عنصر المودال غير موجود', 'error');
                return;
            }
            const modal = new bootstrap.Modal(modalElement);
            modal.show();
        } catch (error) {
            console.error('❌ خطأ في جلب بيانات المستخدم:', error);
            showToast('حدث خطأ في تحميل بيانات المستخدم', 'error');
        }
    }

    // ============================================================
    // 6. معالج إرسال النموذج
    // ============================================================

    async function handleUserSubmit(e) {
        e.preventDefault();

        const submitBtn = document.getElementById('userSubmitBtn');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';
        }

        try {
            const form = document.getElementById('userForm');
            if (!form) throw new Error('النموذج غير موجود');

            const formData = new FormData(form);
            const data = Object.fromEntries(formData);

            // التحقق من الحقول المطلوبة
            if (!data.username || data.username.trim() === '') {
                showToast('اسم المستخدم مطلوب', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ المستخدم';
                }
                return;
            }

            if (!data.fullName || data.fullName.trim() === '') {
                showToast('الاسم الكامل مطلوب', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ المستخدم';
                }
                return;
            }

            if (!data.roleId || data.roleId === '') {
                showToast('يرجى اختيار الدور', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ المستخدم';
                }
                return;
            }

            // في وضع الإضافة، كلمة المرور مطلوبة
            if (!isEditMode && (!data.password || data.password.length < 6)) {
                showToast('كلمة المرور يجب أن تكون 6 أحرف على الأقل', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ المستخدم';
                }
                return;
            }

            // تحويل isActive إلى قيمة رقمية
            data.isActive = data.isActive ? 1 : 0;

            // بناء البيانات للإرسال
            const payload = {
                username: data.username.trim(),
                fullName: data.fullName.trim(),
                email: data.email?.trim() || '',
                phone: data.phone?.trim() || '',
                role_id: parseInt(data.roleId),
                is_active: data.isActive
            };

            // إضافة كلمة المرور فقط إذا تم إدخالها (في وضع التعديل) أو في وضع الإضافة
            if (data.password && data.password.length >= 6) {
                payload.password = data.password;
            }

            let response;
            if (isEditMode && editingUserId) {
                response = await apiPut('/api/users/' + editingUserId, payload);
                if (response.success) {
                    showToast('تم تحديث المستخدم بنجاح', 'success');
                }
            } else {
                if (!payload.password) {
                    showToast('كلمة المرور مطلوبة للمستخدم الجديد', 'error');
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ المستخدم';
                    }
                    return;
                }
                response = await apiPost('/api/users', payload);
                if (response.success) {
                    showToast('تم إضافة المستخدم بنجاح', 'success');
                }
            }

            if (response && response.success) {
                const modal = bootstrap.Modal.getInstance(document.getElementById('userModal'));
                if (modal) modal.hide();
                resetUserForm();
                loadUsers();
            }
        } catch (error) {
            console.error('❌ خطأ في حفظ المستخدم:', error);
            showToast(error.message || 'حدث خطأ في حفظ المستخدم', 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ المستخدم';
            }
        }
    }

    // ============================================================
    // 7. إعادة تعيين كلمة المرور (مودال)
    // ============================================================

    function openResetPasswordModal(id, name) {
        const idField = document.getElementById('resetUserId');
        if (idField) idField.value = id;

        const nameField = document.getElementById('resetUserFullName');
        if (nameField) nameField.textContent = name || 'غير محدد';

        const passwordField = document.getElementById('resetNewPassword');
        if (passwordField) passwordField.value = '';

        const confirmField = document.getElementById('resetConfirmPassword');
        if (confirmField) confirmField.value = '';

        const errorDiv = document.getElementById('resetPasswordError');
        if (errorDiv) errorDiv.classList.add('d-none');

        const modalElement = document.getElementById('resetPasswordModal');
        if (!modalElement) {
            showToast('عنصر المودال غير موجود', 'error');
            return;
        }
        const modal = new bootstrap.Modal(modalElement);
        modal.show();
    }

    async function confirmResetPassword() {
        const userId = document.getElementById('resetUserId')?.value;
        const newPassword = document.getElementById('resetNewPassword')?.value;
        const confirmPassword = document.getElementById('resetConfirmPassword')?.value;
        const errorDiv = document.getElementById('resetPasswordError');
        const errorMsg = document.getElementById('resetPasswordErrorMsg');

        if (!userId) {
            showToast('حدث خطأ في إعادة تعيين كلمة المرور', 'error');
            return;
        }

        if (!newPassword || newPassword.length < 6) {
            if (errorMsg) errorMsg.textContent = 'كلمة المرور يجب أن تكون 6 أحرف على الأقل';
            if (errorDiv) errorDiv.classList.remove('d-none');
            return;
        }

        if (newPassword !== confirmPassword) {
            if (errorMsg) errorMsg.textContent = 'كلمة المرور وتأكيدها غير متطابقين';
            if (errorDiv) errorDiv.classList.remove('d-none');
            return;
        }

        if (errorDiv) errorDiv.classList.add('d-none');

        try {
            const result = await apiPut('/api/users/' + userId, { password: newPassword });
            if (result.success) {
                showToast('تم إعادة تعيين كلمة المرور بنجاح', 'success');
                const modal = bootstrap.Modal.getInstance(document.getElementById('resetPasswordModal'));
                if (modal) modal.hide();
            }
        } catch (error) {
            console.error('❌ خطأ في إعادة تعيين كلمة المرور:', error);
            showToast('حدث خطأ في إعادة تعيين كلمة المرور', 'error');
        }
    }

    // ============================================================
    // 8. حذف مستخدم
    // ============================================================

    async function deleteUser(id) {
        const confirmed = await showConfirm(
            '⚠️ هل أنت متأكد من حذف هذا المستخدم نهائياً؟',
            'تأكيد الحذف النهائي'
        );
        if (!confirmed) return;

        try {
            const result = await apiDelete('/api/users/' + id);
            if (result.success) {
                showToast('تم حذف المستخدم بنجاح', 'success');
                loadUsers();
            }
        } catch (error) {
            console.error('❌ خطأ في حذف المستخدم:', error);
            showToast('حدث خطأ في حذف المستخدم', 'error');
        }
    }

    // ============================================================
    // 9. الفلاتر والبحث
    // ============================================================

    function setupFilters() {
        const searchInput = document.getElementById('searchUsers');
        const roleFilter = document.getElementById('filterRole');
        const activeFilter = document.getElementById('filterActive');
        const clearBtn = document.getElementById('clearFiltersBtn');

        const filters = [searchInput, roleFilter, activeFilter];
        filters.forEach(filter => {
            if (filter) {
                filter.addEventListener('change', loadUsers);
                filter.addEventListener('keyup', function(e) {
                    if (e.key === 'Enter') loadUsers();
                });
            }
        });

        if (clearBtn) {
            clearBtn.addEventListener('click', function() {
                if (searchInput) searchInput.value = '';
                if (roleFilter) roleFilter.value = '';
                if (activeFilter) activeFilter.value = '';
                loadUsers();
            });
        }

        populateRolesDropdown('filterRole', 'جميع الأدوار');
    }

    // ============================================================
    // 10. أزرار الإجراءات
    // ============================================================

    function setupActions() {
        // إضافة مستخدم
        const addBtn = document.getElementById('addUserBtn');
        if (addBtn) {
            addBtn.removeEventListener('click', openAddUserModal);
            addBtn.addEventListener('click', openAddUserModal);
        }

        // تصدير
        const exportBtn = document.getElementById('exportUsersBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', function() {
                showToast('جاري تحضير ملف التصدير...', 'info');
            });
        }

        // طباعة
        const printBtn = document.getElementById('printUsersBtn');
        if (printBtn) {
            printBtn.addEventListener('click', function() {
                window.print();
            });
        }

        // تحديث
        const refreshBtn = document.getElementById('refreshUsersBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', function() {
                loadUsers();
                showToast('تم تحديث الجدول', 'success');
            });
        }

        // ربط نموذج المستخدم
        const form = document.getElementById('userForm');
        if (form) {
            form.removeEventListener('submit', handleUserSubmit);
            form.addEventListener('submit', handleUserSubmit);
        }

        // ربط زر تأكيد إعادة تعيين كلمة المرور
        const resetConfirmBtn = document.getElementById('resetPasswordConfirmBtn');
        if (resetConfirmBtn) {
            resetConfirmBtn.removeEventListener('click', confirmResetPassword);
            resetConfirmBtn.addEventListener('click', confirmResetPassword);
        }
    }

    // ============================================================
    // 11. تهيئة الصفحة
    // ============================================================

    function initPage() {
        if (!document.getElementById(TABLE_ID)) {
            console.warn('⚠️ عنصر الجدول غير موجود، تخطي تهيئة users.js');
            return;
        }

        loadUsers();
        setupFilters();
        setupActions();

        console.log('✅ صفحة المستخدمين جاهزة للعمل (نسخة مُصحَّحة)');
    }

    // تنفيذ التهيئة
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPage);
    } else {
        initPage();
    }

    // تصدير الدوال العامة
    window.users = {
        loadUsers: loadUsers,
        showUserDetails: showUserDetails,
        openAddUserModal: openAddUserModal,
        openEditUserModal: openEditUserModal,
        deleteUser: deleteUser,
        confirmResetPassword: confirmResetPassword,
        resetUserForm: resetUserForm
    };

})();