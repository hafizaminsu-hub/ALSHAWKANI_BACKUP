// ============================================================
// dashboard.js - لوحة التحكم الرئيسية (نسخة محسّنة ومتكاملة)
// الإصدار: 2.1.1 (مُصحَّح ومُحسَّن)
// الهدف: عرض الإحصائيات والمخططات والنشاطات بكفاءة عالية
// ============================================================

(function() {
    'use strict';

    // ============================================================
    // 0. دوال مساعدة احتياطية (في حال عدم تحميل app.js)
    // ============================================================

    const apiGet = window.apiGet || async function(url) {
        const res = await fetch(url, {
            method: 'GET',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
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
            return d.toLocaleString('ar-EG', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch { return dateStr; }
    };

    const showToast = window.showToast || function(message, type = 'info') {
        alert(message);
    };

    // ============================================================
    // 1. المتغيرات العامة
    // ============================================================

    let chartInstance = null;
    let refreshInterval = null;
    const STATS_REFRESH_INTERVAL = 60000; // 60 ثانية

    // ============================================================
    // 2. جلب الإحصائيات المتقدمة
    // ============================================================

    async function loadStats() {
        const container = document.getElementById('statsGrid');
        if (!container) return;

        try {
            // إظهار حالة التحميل
            container.innerHTML = `
                <div class="text-center text-muted py-4 col-12">
                    <i class="fas fa-spinner fa-spin fa-2x"></i>
                    <p class="mt-2">جاري تحميل الإحصائيات...</p>
                </div>
            `;

            const stats = await apiGet('/api/advanced-stats');

            // التحقق من صحة البيانات
            if (!stats || typeof stats !== 'object') {
                throw new Error('بيانات غير صالحة');
            }

            renderStats(stats);
        } catch (error) {
            console.error('❌ خطأ في جلب الإحصائيات:', error);
            container.innerHTML = `
                <div class="text-center text-danger py-4 col-12">
                    <i class="fas fa-exclamation-circle fa-2x"></i>
                    <p class="mt-2">حدث خطأ في تحميل الإحصائيات</p>
                    <button class="btn btn-sm btn-outline-secondary mt-2" onclick="dashboard.loadStats()">
                        <i class="fas fa-sync"></i> إعادة المحاولة
                    </button>
                </div>
            `;
            showToast('حدث خطأ في تحميل الإحصائيات', 'error');
        }
    }

    // ============================================================
    // 3. عرض الإحصائيات في البطاقات (مع تصنيفات ثابتة)
    // ============================================================

    function renderStats(stats) {
        const container = document.getElementById('statsGrid');
        if (!container) return;

        // بيانات افتراضية في حالة عدم وجود بيانات
        const data = {
            totalOrphans: stats?.totalOrphans ?? 0,
            internalOrphans: stats?.internalOrphans ?? 0,
            externalOrphans: stats?.externalOrphans ?? 0,
            completeFiles: stats?.completeFiles ?? 0,
            incompleteFiles: stats?.incompleteFiles ?? 0,
            graduates: stats?.graduates ?? 0,
            dismissed: stats?.dismissed ?? 0,
            dropouts: stats?.dropouts ?? 0,
            activeSponsorships: stats?.activeSponsorships ?? 0,
            pausedSponsorships: stats?.pausedSponsorships ?? 0,
            newRegistrations: stats?.newRegistrations ?? 0
        };

        // تعريف البطاقات مع تصنيفات ثابتة
        const cards = [
            { label: 'إجمالي الأيتام', value: data.totalOrphans, icon: 'fa-users', color: 'stat-primary', category: 'نظرة عامة' },
            { label: 'أيتام الداخلي', value: data.internalOrphans, icon: 'fa-home', color: 'stat-success', category: 'نظرة عامة' },
            { label: 'أيتام الخارجي', value: data.externalOrphans, icon: 'fa-globe', color: 'stat-info', category: 'نظرة عامة' },
            { label: 'الملفات المكتملة', value: data.completeFiles, icon: 'fa-check-circle', color: 'stat-gold', category: 'الملفات' },
            { label: 'الملفات الناقصة', value: data.incompleteFiles, icon: 'fa-exclamation-triangle', color: 'stat-warning', category: 'الملفات' },
            { label: 'الخريجين', value: data.graduates, icon: 'fa-graduation-cap', color: 'stat-purple', category: 'الحالة' },
            { label: 'المفصولين', value: data.dismissed, icon: 'fa-times-circle', color: 'stat-danger', category: 'الحالة' },
            { label: 'المنسحبين (هذا العام)', value: data.dropouts, icon: 'fa-sign-out-alt', color: 'stat-warning', category: 'الحالة' },
            { label: 'الكفالات النشطة', value: data.activeSponsorships, icon: 'fa-hand-holding-heart', color: 'stat-success', category: 'الكفالات' },
            { label: 'الكفالات المتوقفة', value: data.pausedSponsorships, icon: 'fa-pause-circle', color: 'stat-danger', category: 'الكفالات' },
            { label: 'المسجلين الجدد', value: data.newRegistrations, icon: 'fa-user-plus', color: 'stat-info', category: 'نظرة عامة' }
        ];

        // بناء البطاقات مع التحقق من وجود العناصر
        container.innerHTML = cards.map(card => `
            <div class="stat-card ${card.color}">
                <div class="stat-icon"><i class="fas ${card.icon}"></i></div>
                <div class="stat-number">${formatNumber(card.value)}</div>
                <div class="stat-label">${card.label}</div>
                <div class="stat-category-badge">${card.category}</div>
            </div>
        `).join('');
    }

    // ============================================================
    // 4. جلب بيانات المخطط البياني
    // ============================================================

    async function loadChartData() {
        try {
            const data = await apiGet('/api/chart-data');

            // التحقق من صحة البيانات
            if (!data || typeof data !== 'object') {
                throw new Error('بيانات غير صالحة');
            }

            renderChart(data);
        } catch (error) {
            console.error('❌ خطأ في جلب بيانات المخطط:', error);
            showToast('حدث خطأ في تحميل المخطط البياني', 'error');
            // عرض مخطط فارغ
            renderChart(null);
        }
    }

    // ============================================================
    // 5. عرض المخطط البياني
    // ============================================================

    function renderChart(data) {
        const ctx = document.getElementById('orphansChart');
        if (!ctx) {
            console.warn('⚠️ عنصر orphansChart غير موجود');
            return;
        }

        // التحقق من وجود Chart.js
        if (typeof Chart === 'undefined') {
            console.warn('⚠️ مكتبة Chart.js غير محملة');
            return;
        }

        // إلغاء المخطط السابق إن وجد
        if (chartInstance) {
            chartInstance.destroy();
            chartInstance = null;
        }

        // بيانات افتراضية في حالة عدم وجود بيانات
        const labels = data?.labels || ['نشط', 'منقطع', 'منتهي'];
        const values = data?.values || [0, 0, 0];

        // التأكد من أن المصفوفة تحتوي على أرقام صحيحة
        const safeValues = values.map(v => typeof v === 'number' ? v : 0);

        chartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'عدد الأيتام',
                    data: safeValues,
                    backgroundColor: [
                        'rgba(167, 139, 250, 0.8)',
                        'rgba(251, 191, 36, 0.8)',
                        'rgba(52, 211, 153, 0.8)'
                    ],
                    borderColor: ['#a78bfa', '#fbbf24', '#34d399'],
                    borderWidth: 2,
                    borderRadius: 8,
                    barPercentage: 0.5
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(255,255,255,0.05)'
                        },
                        ticks: {
                            color: 'rgba(255,255,255,0.5)',
                            stepSize: 1,
                            precision: 0
                        }
                    },
                    x: {
                        grid: { display: false },
                        ticks: {
                            color: 'rgba(255,255,255,0.7)'
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        rtl: true,
                        callbacks: {
                            label: function(context) {
                                return `${context.label}: ${context.parsed.y} يتيم`;
                            }
                        }
                    }
                },
                locale: 'ar-EG'
            }
        });
    }

    // ============================================================
    // 6. جلب آخر النشاطات
    // ============================================================

    async function loadRecentActivities() {
        const container = document.getElementById('recentActivities');
        if (!container) return;

        try {
            container.innerHTML = `
                <div class="text-center text-muted py-3">
                    <i class="fas fa-spinner fa-spin"></i> جاري التحميل...
                </div>
            `;

            const activities = await apiGet('/api/activities/recent?limit=8');

            // التحقق من صحة البيانات
            if (!Array.isArray(activities)) {
                throw new Error('بيانات غير صالحة');
            }

            renderActivities(activities);
        } catch (error) {
            console.error('❌ خطأ في جلب النشاطات:', error);
            container.innerHTML = `
                <div class="text-center text-danger py-3">
                    <i class="fas fa-exclamation-circle"></i> حدث خطأ في تحميل النشاطات
                    <br>
                    <button class="btn btn-sm btn-outline-secondary mt-2" onclick="dashboard.loadRecentActivities()">
                        <i class="fas fa-sync"></i> إعادة المحاولة
                    </button>
                </div>
            `;
        }
    }

    // ============================================================
    // 7. عرض النشاطات
    // ============================================================

    function renderActivities(activities) {
        const container = document.getElementById('recentActivities');
        if (!container) return;

        if (!activities || activities.length === 0) {
            container.innerHTML = `
                <div class="text-center text-muted py-3">
                    <i class="fas fa-inbox fa-2x d-block mb-2 opacity-25"></i>
                    لا توجد نشاطات حديثة
                </div>
            `;
            return;
        }

        // تعيين أيقونات لكل نوع إجراء
        const actionIcons = {
            'إضافة': 'fa-plus-circle',
            'تعديل': 'fa-edit',
            'حذف': 'fa-trash-alt',
            'حذف نهائي': 'fa-trash-alt',
            'تسجيل دخول': 'fa-sign-in-alt',
            'طباعة': 'fa-print',
            'تصدير': 'fa-file-export',
            'أرشفة': 'fa-archive',
            'استعادة': 'fa-undo',
            'تسجيل خروج': 'fa-sign-out-alt'
        };

        container.innerHTML = activities.map(activity => {
            const icon = actionIcons[activity.action] || 'fa-circle';
            const time = activity.created_at ? formatDateTime(activity.created_at) : 'الآن';
            const userName = activity.user_name || activity.user_id || 'مجهول';
            const actionText = activity.action || 'نشاط';

            let detail = '';
            if (activity.table_name) detail += ` في ${activity.table_name}`;
            if (activity.record_id) detail += ` #${activity.record_id}`;

            return `
                <div class="activity-item">
                    <div class="activity-icon">
                        <i class="fas ${icon}"></i>
                    </div>
                    <div class="activity-content">
                        <div class="title">
                            ${actionText}${detail}
                            <span class="text-muted">بواسطة ${userName}</span>
                        </div>
                        <div class="time">${time}</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // ============================================================
    // 8. تحديث التاريخ
    // ============================================================

    function updateDate() {
        const dateEl = document.getElementById('currentDate');
        if (!dateEl) return;

        const now = new Date();
        dateEl.textContent = now.toLocaleDateString('ar-EG', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            weekday: 'long'
        });
    }

    // ============================================================
    // 9. إدارة التحديث التلقائي
    // ============================================================

    function startAutoRefresh(interval = STATS_REFRESH_INTERVAL) {
        if (refreshInterval) {
            clearInterval(refreshInterval);
            refreshInterval = null;
        }

        refreshInterval = setInterval(() => {
            // تحديث البيانات في الخلفية
            loadStats();
            loadChartData();
            loadRecentActivities();
            updateDate();
        }, interval);

        console.log(`✅ بدأ التحديث التلقائي (كل ${interval/1000} ثانية)`);
    }

    function stopAutoRefresh() {
        if (refreshInterval) {
            clearInterval(refreshInterval);
            refreshInterval = null;
            console.log('⏹️ تم إيقاف التحديث التلقائي');
        }
    }

    // ============================================================
    // 10. تهيئة لوحة التحكم
    // ============================================================

    function initDashboard() {
        // التحقق من وجود العناصر الأساسية
        if (!document.getElementById('statsGrid')) {
            console.warn('⚠️ عناصر لوحة التحكم غير موجودة');
            return;
        }

        // تحديث التاريخ
        updateDate();

        // تحميل البيانات
        loadStats();
        loadChartData();
        loadRecentActivities();

        // بدء التحديث التلقائي
        startAutoRefresh();

        console.log('✅ Dashboard جاهز للعمل (نسخة مُصحَّحة)');
    }

    // ============================================================
    // 11. تنفيذ التهيئة عند تحميل الصفحة
    // ============================================================

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initDashboard);
    } else {
        initDashboard();
    }

    // ============================================================
    // 12. تصدير الدوال للاستخدام العام
    // ============================================================

    window.dashboard = {
        loadStats,
        loadChartData,
        loadRecentActivities,
        startAutoRefresh,
        stopAutoRefresh,
        renderStats,
        renderChart,
        renderActivities,
        updateDate
    };

})();