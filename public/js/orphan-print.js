// ============================================================
// orphan-print.js - طباعة بيانات يتيم
// الإصدار: 2.0.1 (مُصحَّح ومُحسَّن)
// الهدف: عرض وطباعة بيانات اليتيم بشكل منظم
// ============================================================

(function() {
    'use strict';

    // ============================================================
    // 0. دوال مساعدة (احتياطية في حال عدم تحميل app.js)
    // ============================================================

    const formatDate = window.formatDate || function(dateStr) {
        if (!dateStr) return '—';
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            return d.toLocaleDateString('ar-EG', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        } catch { return dateStr; }
    };

    const formatNumber = window.formatNumber || function(num) {
        if (num === undefined || num === null || isNaN(num)) return '0';
        return Number(num).toLocaleString('ar-EG');
    };

    const showToast = window.showToast || function(message, type = 'info') {
        alert(message);
    };

    // ============================================================
    // 1. جلب بيانات اليتيم من localStorage
    // ============================================================

    function getOrphanData() {
        try {
            const data = localStorage.getItem('orphanPrintData');
            if (!data) {
                throw new Error('لا توجد بيانات للعرض');
            }
            const parsed = JSON.parse(data);
            if (!parsed || typeof parsed !== 'object') {
                throw new Error('بيانات غير صالحة');
            }
            return parsed;
        } catch (e) {
            console.error('❌ خطأ في قراءة البيانات:', e);
            return null;
        }
    }

    // ============================================================
    // 2. عرض البيانات في الصفحة
    // ============================================================

    function displayOrphanData(orphan) {
        if (!orphan) {
            showError('لا توجد بيانات للعرض. يرجى العودة إلى قائمة الأيتام واختيار "طباعة".');
            return;
        }

        // تعيين تاريخ اليوم
        const printDateEl = document.getElementById('printDate');
        if (printDateEl) {
            printDateEl.textContent = new Date().toLocaleDateString('ar-EG', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        }

        // تعيين اسم المؤسسة (إذا كان موجوداً)
        const institutionNameEl = document.getElementById('institutionName');
        if (institutionNameEl) {
            institutionNameEl.textContent = 'مؤسسة الشوكاني الخيرية';
        }

        // تعيين البيانات في العناصر
        const fields = {
            'orphanFullName': orphan.FullName || orphan.full_name || '—',
            'orphanCode': orphan.OrphanCode || orphan.orphan_code || '—',
            'gender': orphan.Gender || orphan.gender || '—',
            'birthDate': formatDate(orphan.BirthDate || orphan.birth_date),
            'birthPlace': orphan.BirthPlace || orphan.birth_place || '—',
            'nationality': orphan.Nationality || orphan.nationality || '—',
            'idNumber': orphan.IDNumber || orphan.id_number || '—',
            'healthStatus': orphan.HealthStatus || orphan.health_status || '—',
            'disabilityType': orphan.DisabilityType || orphan.disability_type || '—',
            'bloodType': orphan.BloodType || orphan.blood_type || '—',
            'familyName': orphan.FamilyName || orphan.family_name || orphan.FamilyID || orphan.family_id || '—',
            'fatherStatus': orphan.FatherStatus || orphan.father_status || '—',
            'fatherDeathDate': formatDate(orphan.FatherDeathDate || orphan.father_death_date),
            'fatherDeathCause': orphan.FatherDeathCause || orphan.father_death_cause || '—',
            'motherStatus': orphan.MotherStatus || orphan.mother_status || '—',
            'motherName': orphan.MotherName || orphan.mother_name || '—',
            'motherPhone': orphan.MotherPhone || orphan.mother_phone || '—',
            'schoolName': orphan.SchoolName || orphan.school_name || orphan.SchoolID || orphan.school_id || '—',
            'educationLevel': orphan.EducationLevel || orphan.education_level || '—',
            'grade': orphan.Grade || orphan.grade || '—',
            'academicYear': orphan.AcademicYear || orphan.academic_year || '—',
            'orphanStatus': orphan.OrphanStatus || orphan.orphan_status || '—',
            'admissionDate': formatDate(orphan.AdmissionDate || orphan.admission_date),
            'releaseDate': formatDate(orphan.ReleaseDate || orphan.release_date),
            'releaseReason': orphan.ReleaseReason || orphan.release_reason || '—',
            'residenceType': orphan.ResidenceType || orphan.residence_type || '—',
            'notes': orphan.Notes || orphan.notes || '—'
        };

        // تعبئة الحقول
        let filledCount = 0;
        for (const key in fields) {
            if (fields.hasOwnProperty(key)) {
                const element = document.getElementById(key);
                if (element) {
                    element.textContent = fields[key];
                    filledCount++;
                }
            }
        }

        // تعيين حالة اليتيم مع اللون المناسب
        const statusBadge = document.getElementById('statusBadge');
        const status = orphan.OrphanStatus || orphan.orphan_status || 'غير محدد';
        if (statusBadge) {
            statusBadge.textContent = status;
            statusBadge.className = 'status-badge';
            if (status === 'نشط') {
                statusBadge.classList.add('status-active');
            } else if (status === 'منقطع') {
                statusBadge.classList.add('status-inactive');
            } else if (status === 'منتهي' || status === 'خريج') {
                statusBadge.classList.add('status-ended');
            } else if (status === 'مفصول') {
                statusBadge.classList.add('status-dismissed');
            } else if (status === 'منسحب') {
                statusBadge.classList.add('status-dropout');
            } else {
                statusBadge.classList.add('status-unknown');
            }
        }

        console.log(`✅ تم عرض بيانات اليتيم (${filledCount} حقل)`);
    }

    // ============================================================
    // 3. عرض رسالة خطأ
    // ============================================================

    function showError(message) {
        const container = document.getElementById('printContainer');
        if (container) {
            container.innerHTML = `
                <div class="text-center py-5">
                    <i class="fas fa-exclamation-triangle fa-3x text-danger mb-3"></i>
                    <h5 class="text-danger">${message}</h5>
                    <a href="/orphans" class="btn btn-gold mt-3">
                        <i class="fas fa-arrow-right"></i> العودة لقائمة الأيتام
                    </a>
                </div>
            `;
        } else {
            // إذا لم يكن هناك حاوية، نعرض تنبيه
            alert('خطأ: ' + message);
        }
    }

    // ============================================================
    // 4. تحضير الطباعة
    // ============================================================

    function preparePrint() {
        // يمكن إضافة أي تحضيرات إضافية هنا
        // مثل إخفاء بعض العناصر أو تغيير التنسيق
        console.log('🖨️ جاري تحضير صفحة الطباعة...');
    }

    // ============================================================
    // 5. تهيئة الصفحة
    // ============================================================

    function initPage() {
        // جلب البيانات
        const orphanData = getOrphanData();

        // عرض البيانات
        displayOrphanData(orphanData);

        // تحضير الطباعة
        preparePrint();

        console.log('✅ صفحة طباعة اليتيم جاهزة');
    }

    // ============================================================
    // 6. تنفيذ التهيئة عند تحميل الصفحة
    // ============================================================

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPage);
    } else {
        initPage();
    }

    // عند الطباعة، يمكن إضافة تحضيرات إضافية
    window.addEventListener('beforeprint', function() {
        console.log('🖨️ جاري الطباعة...');
        // يمكن إضافة أي تحضيرات قبل الطباعة هنا
    });

    // تصدير الدوال للاستخدام العام
    window.orphanPrint = {
        getOrphanData: getOrphanData,
        displayOrphanData: displayOrphanData,
        formatDate: formatDate,
        preparePrint: preparePrint,
        showError: showError
    };

})();