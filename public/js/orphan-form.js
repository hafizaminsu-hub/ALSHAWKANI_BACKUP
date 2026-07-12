// ============================================================
// orphan-form.js - نموذج إضافة/تعديل يتيم
// الإصدار: 2.0.1 (مُصحَّح ومُحسَّن)
// الهدف: إدارة نموذج إضافة وتعديل الأيتام مع تكامل كامل
// ============================================================

(function() {
    'use strict';

    // ============================================================
    // 0. دوال مساعدة (احتياطية)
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

    const showToast = window.showToast || function(message, type = 'info') {
        alert(message);
    };

    const showConfirm = window.showConfirm || function(message) {
        return Promise.resolve(confirm(message));
    };

    // دوال تعبئة القوائم (إذا لم تكن موجودة)
    const populateFamiliesDropdown = window.populateFamiliesDropdown || async function(selectId, placeholder) {
        const select = document.getElementById(selectId);
        if (!select) return;
        try {
            const families = await apiGet('/api/families');
            populateSelect(selectId, families, 'id', 'family_name', placeholder);
        } catch (e) {
            console.error('❌ خطأ في تحميل قائمة الأسر:', e);
        }
    };

    const populateSchoolsDropdown = window.populateSchoolsDropdown || async function(selectId, placeholder) {
        const select = document.getElementById(selectId);
        if (!select) return;
        try {
            const schools = await apiGet('/api/schools');
            populateSelect(selectId, schools, 'id', 'name', placeholder);
        } catch (e) {
            console.error('❌ خطأ في تحميل قائمة المدارس:', e);
        }
    };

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
    // 1. المتغيرات العامة
    // ============================================================

    const FORM_ID = 'orphanForm';
    const ORPHAN_ID_FIELD = 'orphanId';
    const SUBMIT_BTN = 'submitBtn';
    const RESET_BTN = 'resetBtn';
    const FORM_TITLE = 'formTitle';

    let isEditMode = false;
    let editingOrphanId = null;

    // ============================================================
    // 2. جلب معرّف اليتيم من الرابط (URL)
    // ============================================================

    function getOrphanIdFromUrl() {
        const params = new URLSearchParams(window.location.search);
        const id = params.get('id');
        if (id && !isNaN(id) && parseInt(id) > 0) {
            editingOrphanId = parseInt(id);
            isEditMode = true;
            return editingOrphanId;
        }
        return null;
    }

    // ============================================================
    // 3. تعبئة القوائم المنسدلة
    // ============================================================

    async function populateDropdowns() {
        try {
            await populateFamiliesDropdown('orphanFamilyId', 'اختر الأسرة');
            await populateSchoolsDropdown('orphanSchoolId', 'اختر المدرسة');
            console.log('✅ تم تعبئة القوائم المنسدلة');
        } catch (error) {
            console.error('❌ خطأ في تعبئة القوائم:', error);
            showToast('حدث خطأ في تحميل القوائم المنسدلة', 'error');
        }
    }

    // ============================================================
    // 4. جلب بيانات اليتيم للتعديل
    // ============================================================

    async function loadOrphanData(id) {
        try {
            const orphan = await apiGet(`/api/orphans/${id}`);
            if (!orphan) {
                showToast('اليتيم غير موجود', 'error');
                return;
            }

            // تعبئة الحقول بالبيانات
            fillForm(orphan);

            // تحديث عنوان النموذج
            const titleEl = document.getElementById(FORM_TITLE);
            if (titleEl) {
                titleEl.textContent = `تعديل بيانات اليتيم: ${orphan.full_name || ''}`;
            }

            // إظهار الحقول المخفية المناسبة
            const status = document.getElementById('orphanStatus')?.value;
            toggleReleaseFields(status === 'منتهي');

            // تفعيل حالة التعديل
            isEditMode = true;
            editingOrphanId = id;

            console.log('✅ تم تحميل بيانات اليتيم للتعديل');

        } catch (error) {
            console.error('❌ خطأ في جلب بيانات اليتيم:', error);
            showToast('حدث خطأ في تحميل بيانات اليتيم', 'error');
        }
    }

    // ============================================================
    // 5. تعبئة النموذج بالبيانات
    // ============================================================

    function fillForm(orphan) {
        // تعيين الحقول حسب أسماء الـ IDs المتوقعة في الـ HTML
        const fieldMap = {
            'orphanId': orphan.id,
            'orphanCode': orphan.orphan_code || '',
            'fullName': orphan.full_name || '',
            'gender': orphan.gender || '',
            'birthDate': orphan.birth_date || '',
            'birthPlace': orphan.birth_place || '',
            'nationality': orphan.nationality || 'يمني',
            'idNumber': orphan.id_number || '',
            'healthStatus': orphan.health_status || 'سليم',
            'disabilityType': orphan.disability_type || '',
            'bloodType': orphan.blood_type || '',
            'orphanFamilyId': orphan.family_id || '',
            'residenceType': orphan.residence_type || 'خارجي',
            'fatherStatus': orphan.father_status || 'متوفي',
            'fatherDeathDate': orphan.father_death_date || '',
            'fatherDeathCause': orphan.father_death_cause || '',
            'motherStatus': orphan.mother_status || 'حية',
            'motherName': orphan.mother_name || '',
            'motherPhone': orphan.mother_phone || '',
            'orphanSchoolId': orphan.school_id || '',
            'educationLevel': orphan.education_level || '',
            'grade': orphan.grade || '',
            'academicYear': orphan.academic_year || '',
            'orphanStatus': orphan.orphan_status || 'نشط',
            'admissionDate': orphan.admission_date || '',
            'releaseDate': orphan.release_date || '',
            'releaseReason': orphan.release_reason || '',
            'notes': orphan.notes || ''
        };

        // تعبئة كل حقل
        for (const key in fieldMap) {
            if (fieldMap.hasOwnProperty(key)) {
                const element = document.getElementById(key);
                if (element) {
                    element.value = fieldMap[key] !== undefined ? fieldMap[key] : '';
                }
            }
        }

        // تعيين حالة الإعاقة
        const healthStatus = document.getElementById('healthStatus');
        const disabilityField = document.getElementById('disabilityField');
        if (healthStatus && disabilityField) {
            disabilityField.style.display = healthStatus.value === 'مصاب بإعاقة' ? 'block' : 'none';
        }
    }

    // ============================================================
    // 6. التحقق من صحة البيانات
    // ============================================================

    function validateForm(formData) {
        const requiredFields = ['fullName', 'gender', 'birthDate', 'orphanFamilyId'];
        const errors = [];

        for (const field of requiredFields) {
            const value = formData.get(field);
            if (!value || value.trim() === '') {
                const labels = {
                    'fullName': 'الاسم الكامل',
                    'gender': 'الجنس',
                    'birthDate': 'تاريخ الميلاد',
                    'orphanFamilyId': 'الأسرة'
                };
                errors.push('حقل ' + (labels[field] || field) + ' مطلوب');
            }
        }

        // التحقق من تاريخ الميلاد
        const birthDate = formData.get('birthDate');
        if (birthDate) {
            const date = new Date(birthDate);
            if (isNaN(date.getTime())) {
                errors.push('تاريخ الميلاد غير صحيح');
            }
        }

        return errors;
    }

    // ============================================================
    // 7. إرسال النموذج
    // ============================================================

    async function handleSubmit(e) {
        e.preventDefault();

        const form = document.getElementById(FORM_ID);
        if (!form) return;

        // تعطيل الزر أثناء المعالجة
        const submitBtn = document.getElementById(SUBMIT_BTN);
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';
        }

        try {
            const formData = new FormData(form);
            const data = Object.fromEntries(formData);

            // التحقق من صحة البيانات
            const validationErrors = validateForm(formData);
            if (validationErrors.length > 0) {
                showToast(validationErrors.join('<br>'), 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ';
                }
                return;
            }

            // إرسال البيانات
            let response;
            if (isEditMode && editingOrphanId) {
                response = await apiPut('/api/orphans/' + editingOrphanId, data);
                if (response.success) {
                    showToast('تم تحديث بيانات اليتيم بنجاح', 'success');
                    setTimeout(() => {
                        window.location.href = '/orphans';
                    }, 1000);
                }
            } else {
                response = await apiPost('/api/orphans', data);
                if (response.success) {
                    showToast('تم إضافة اليتيم بنجاح', 'success');
                    setTimeout(() => {
                        window.location.href = '/orphans';
                    }, 1000);
                }
            }

        } catch (error) {
            console.error('❌ خطأ في حفظ البيانات:', error);
            showToast(error.message || 'حدث خطأ في حفظ البيانات', 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ';
            }
        }
    }

    // ============================================================
    // 8. إظهار/إخفاء الحقول حسب الحالة
    // ============================================================

    function toggleReleaseFields(show) {
        const fields = document.querySelectorAll('.release-field');
        for (let i = 0; i < fields.length; i++) {
            fields[i].style.display = show ? 'block' : 'none';
        }
    }

    function setupStatusToggle() {
        const statusSelect = document.getElementById('orphanStatus');
        if (statusSelect) {
            statusSelect.addEventListener('change', function() {
                const isEnded = this.value === 'منتهي';
                toggleReleaseFields(isEnded);
            });
        }
    }

    // ============================================================
    // 9. إظهار/إخفاء حقل الإعاقة
    // ============================================================

    function setupHealthStatusToggle() {
        const healthSelect = document.getElementById('healthStatus');
        const disabilityField = document.getElementById('disabilityField');
        if (healthSelect && disabilityField) {
            healthSelect.addEventListener('change', function() {
                const isDisabled = this.value === 'مصاب بإعاقة';
                disabilityField.style.display = isDisabled ? 'block' : 'none';
            });
            // تشغيل الحدث عند التحميل
            healthSelect.dispatchEvent(new Event('change'));
        }
    }

    // ============================================================
    // 10. إعادة تعيين النموذج
    // ============================================================

    function setupReset() {
        const resetBtn = document.getElementById(RESET_BTN);
        if (resetBtn) {
            resetBtn.addEventListener('click', function(e) {
                e.preventDefault();
                // إذا كان في وضع التعديل، نعيد تحميل البيانات
                if (isEditMode && editingOrphanId) {
                    loadOrphanData(editingOrphanId);
                    showToast('تم إعادة تعيين النموذج', 'info');
                } else {
                    // إذا كان في وضع الإضافة، نعيد تعيين النموذج
                    const form = document.getElementById(FORM_ID);
                    if (form) form.reset();
                    // إعادة ضبط الحقول المخفية
                    toggleReleaseFields(false);
                    // تعيين تاريخ اليوم
                    const today = new Date().toISOString().split('T')[0];
                    const admissionDate = document.getElementById('admissionDate');
                    if (admissionDate) admissionDate.value = today;
                    showToast('تم إعادة تعيين النموذج', 'info');
                }
            });
        }
    }

    // ============================================================
    // 11. تهيئة النموذج
    // ============================================================

    async function initForm() {
        // التحقق من وجود النموذج
        const form = document.getElementById(FORM_ID);
        if (!form) {
            console.warn('⚠️ نموذج اليتيم غير موجود');
            return;
        }

        // تعبئة القوائم المنسدلة
        await populateDropdowns();

        // التحقق من وجود معرّف للتعديل
        const id = getOrphanIdFromUrl();

        if (id) {
            // وضع التعديل
            await loadOrphanData(id);
            const titleEl = document.getElementById(FORM_TITLE);
            if (titleEl) titleEl.textContent = 'تعديل بيانات يتيم';
        } else {
            // وضع الإضافة
            const titleEl = document.getElementById(FORM_TITLE);
            if (titleEl) titleEl.textContent = 'إضافة يتيم جديد';

            // تعيين تاريخ اليوم كتاريخ افتراضي للتسجيل
            const today = new Date().toISOString().split('T')[0];
            const admissionDate = document.getElementById('admissionDate');
            if (admissionDate) admissionDate.value = today;

            // إخفاء حقول الانتهاء
            toggleReleaseFields(false);
        }

        // إعداد الأحداث
        form.addEventListener('submit', handleSubmit);
        setupStatusToggle();
        setupHealthStatusToggle();
        setupReset();

        console.log('✅ نموذج اليتيم جاهز للعمل (نسخة مُصحَّحة)');
    }

    // ============================================================
    // 12. تنفيذ التهيئة عند تحميل الصفحة
    // ============================================================

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initForm);
    } else {
        initForm();
    }

    // تصدير الدوال للاستخدام العام
    window.orphanForm = {
        initForm: initForm,
        loadOrphanData: loadOrphanData,
        handleSubmit: handleSubmit,
        validateForm: validateForm,
        toggleReleaseFields: toggleReleaseFields,
        populateDropdowns: populateDropdowns
    };

})();