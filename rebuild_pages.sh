#!/bin/bash

echo "🔧 إعادة بناء جميع الصفحات بهيكل موحد..."

# ===== 1. استخراج القالب من dashboard.html =====
# نأخذ كل شيء من <body> حتى <!-- ===== المحتوى الرئيسي ===== -->
# لكننا سنستخرج فقط الهيكل الخارجي (القائمة + الشريط العلوي)

cat > /tmp/page_template.txt << 'EOF'
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>PAGE_TITLE</title>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.rtl.min.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <link rel="stylesheet" href="/css/style.css">
    <link rel="stylesheet" href="/css/navbar.css">
    <link rel="stylesheet" href="/css/forms.css">
    <link rel="stylesheet" href="/css/tables.css">
    <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.1/jspdf.plugin.autotable.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"></script>
</head>
<body>

<!-- ===== القائمة الجانبية ===== -->
<nav class="sidebar" id="sidebar">
    <div class="sidebar-brand">
        <div class="brand-icon"><i class="fas fa-hands-helping"></i></div>
        <div class="brand-text">
            <h3>نظام <span>الشوكاني</span></h3>
            <span class="brand-sub">إدارة الأيتام والرعاية</span>
        </div>
    </div>
    <ul class="nav flex-column">
        <li class="nav-item"><a class="nav-link" href="/dashboard"><i class="fas fa-chart-pie"></i><span>لوحة التحكم</span></a></li>
        <li class="nav-group-title">إدارة البيانات</li>
        <li class="nav-item"><a class="nav-link" href="/orphans"><i class="fas fa-child"></i><span>سجل الأيتام</span></a></li>
        <li class="nav-item"><a class="nav-link" href="/families"><i class="fas fa-users"></i><span>بيانات الأسر</span></a></li>
        <li class="nav-item"><a class="nav-link" href="/sponsorships"><i class="fas fa-hand-holding-heart"></i><span>الكفالات</span></a></li>
        <li class="nav-item"><a class="nav-link" href="/sponsors"><i class="fas fa-hand-holding-heart"></i><span>الجهات الداعمة</span></a></li>
        <li class="nav-item"><a class="nav-link" href="/aid"><i class="fas fa-gift"></i><span>المساعدات</span></a></li>
        <li class="nav-item"><a class="nav-link" href="/clothing"><i class="fas fa-tshirt"></i><span>الكسوة</span></a></li>
        <li class="nav-item"><a class="nav-link" href="/documents"><i class="fas fa-file-archive"></i><span>الوثائق</span></a></li>
        <li class="nav-group-title">التقارير والإعدادات</li>
        <li class="nav-item"><a class="nav-link" href="/reports"><i class="fas fa-chart-line"></i><span>التقارير</span></a></li>
        <li class="nav-item"><a class="nav-link" href="/users"><i class="fas fa-user-shield"></i><span>المستخدمون</span></a></li>
        <li class="nav-item"><a class="nav-link" href="/settings"><i class="fas fa-cogs"></i><span>الإعدادات</span></a></li>
        <li class="nav-item"><a class="nav-link" href="/import-excel"><i class="fas fa-file-import"></i><span>استيراد إكسل</span></a></li>
        <li class="nav-item"><a class="nav-link" href="/backups"><i class="fas fa-database"></i><span>النسخ الاحتياطي</span></a></li>
        <li class="nav-item"><a class="nav-link" href="/logs"><i class="fas fa-history"></i><span>سجل العمليات</span></a></li>
        <li class="nav-item"><a class="nav-link" href="/notifications"><i class="fas fa-bell"></i><span>التنبيهات</span></a></li>
        <li class="nav-group-title">الحساب</li>
        <li class="nav-item"><a class="nav-link logout-link" href="/logout" id="logoutLink"><i class="fas fa-sign-out-alt"></i><span>تسجيل الخروج</span></a></li>
    </ul>
    <div class="sidebar-footer"><span>الإصدار 2.0.0</span><span>© 2026 الشوكاني</span></div>
</nav>

<!-- ===== الشريط العلوي ===== -->
<nav class="navbar-top" id="navbarTop">
    <div class="navbar-left">
        <button class="toggle-sidebar" id="toggleSidebar"><i class="fas fa-bars"></i></button>
        <div class="navbar-breadcrumb"><i class="fas fa-home"></i><span id="pageTitle">PAGE_TITLE</span></div>
    </div>
    <div class="navbar-right">
        <button class="nav-icon-btn" id="notifBtn"><i class="fas fa-bell"></i><span class="notif-badge" id="notifBadge">0</span></button>
        <div class="user-info">
            <div class="user-avatar" id="userAvatar">م</div>
            <div class="user-name-wrapper">
                <span class="user-name" id="userName">مدير النظام</span>
                <span class="user-role" id="userRole">صلاحيات كاملة</span>
            </div>
        </div>
    </div>
</nav>

<!-- ===== سكريبت القائمة ===== -->
<script>
(function(){
"use strict";
function setPageTitle(){var t=document.getElementById("pageTitle");if(!t)return;var p=window.location.pathname;var m={"/dashboard":"لوحة التحكم","/orphans":"سجل الأيتام","/orphan-form":"إضافة/تعديل يتيم","/orphan-print":"طباعة يتيم","/families":"بيانات الأسر","/sponsorships":"الكفالات","/sponsors":"الجهات الداعمة","/aid":"المساعدات","/clothing":"الكسوة","/documents":"الوثائق","/reports":"التقارير","/settings":"الإعدادات","/users":"المستخدمون","/logs":"سجل العمليات","/notifications":"التنبيهات","/backups":"النسخ الاحتياطي","/import-excel":"استيراد إكسل"};for(var k in m){if(p===k||p.startsWith(k)){t.textContent=m[k];return}}t.textContent=p.replace(/^\/+/,"")||"لوحة التحكم"}
async function loadUser(){try{var r=await fetch("/api/session",{credentials:"include"});if(r.ok){var d=await r.json();if(d.loggedIn){var n=document.getElementById("userName");if(n)n.textContent=d.fullName||d.username||"مدير النظام";var a=document.getElementById("userAvatar");if(a)a.textContent=(d.fullName||d.username||"م").charAt(0);var rl=document.getElementById("userRole");if(rl){var roles={1:"مدير",2:"مشرف",3:"مستخدم",4:"زائر"};rl.textContent=roles[d.role_id]||"مستخدم"}}}}catch(e){}}
async function loadNotif(){try{var r=await fetch("/api/notifications/unread-count",{credentials:"include"});if(r.ok){var d=await r.json();var b=document.getElementById("notifBadge");if(b){var c=d.count||0;b.textContent=c;b.className="notif-badge"+(c>0?" show":"")}}}catch(e){}}
function setupToggle(){var btn=document.getElementById("toggleSidebar");var side=document.getElementById("sidebar");var ov=document.getElementById("sidebarOverlay");if(btn&&side){btn.addEventListener("click",function(e){e.stopPropagation();if(window.innerWidth<992){side.classList.toggle("show");if(ov)ov.classList.toggle("show");document.body.style.overflow=side.classList.contains("show")?"hidden":""}else{var h=side.style.transform==="translateX(100%)";side.style.transform=h?"translateX(0)":"translateX(100%)";var mc=document.getElementById("mainContent");if(mc){mc.style.marginRight=h?"280px":"0";mc.style.width=h?"calc(100% - 280px)":"100%"}}});}if(ov){ov.addEventListener("click",function(){side.classList.remove("show");ov.classList.remove("show");document.body.style.overflow=""})}window.addEventListener("resize",function(){if(window.innerWidth>=992&&side){side.classList.remove("show");if(ov)ov.classList.remove("show");document.body.style.overflow="";side.style.transform="";var mc=document.getElementById("mainContent");if(mc){mc.style.marginRight="";mc.style.width=""}}})}
function highlight(){var cp=window.location.pathname;document.querySelectorAll(".sidebar .nav-link").forEach(function(l){var h=l.getAttribute("href");if(h){if(cp===h||(h!=="/dashboard"&&cp.startsWith(h))||(h==="/dashboard"&&(cp==="/"||cp==="/dashboard"))){l.classList.add("active")}else{l.classList.remove("active")}}})}
function setupLogout(){var btn=document.getElementById("logoutLink");if(!btn)return;btn.addEventListener("click",function(e){e.preventDefault();if(confirm("هل أنت متأكد من تسجيل الخروج؟")){fetch("/api/logout",{method:"POST",credentials:"include"}).then(function(){window.location.href="/login"}).catch(function(){window.location.href="/login"})}})}
function init(){setPageTitle();loadUser();loadNotif();setupToggle();highlight();setupLogout();setInterval(loadNotif,30000)}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
</script>

<!-- ===== المحتوى الرئيسي ===== -->
<div class="wrapper">
    <div class="sidebar-overlay" id="sidebarOverlay"></div>
    <div class="main-content" id="mainContent">
        <div class="page-content">
            <!-- CONTENT_PLACEHOLDER -->
        </div>
    </div>
</div>

<!-- ===== سكريبتات الصفحة ===== -->
<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
<script src="https://code.jquery.com/jquery-3.7.0.min.js"></script>
<script src="https://cdn.datatables.net/1.13.8/js/jquery.dataTables.min.js"></script>
<script src="https://cdn.datatables.net/1.13.8/js/dataTables.bootstrap5.min.js"></script>
<script src="/js/app.js"></script>
<!-- PAGE_SCRIPTS -->
</body>
</html>
EOF

echo "✅ تم إنشاء القالب"

# ===== 2. استخراج المحتوى والسكريبتات من كل صفحة =====
PAGES=("aid" "backups" "clothing" "documents" "families" "import-excel" "logs" "notifications" "orphan-form" "orphan-print" "orphans" "reports" "settings" "sponsors" "sponsorships" "users")

for page in "${PAGES[@]}"; do
    BACKUP="pages_backup/${page}.html"
    if [ -f "$BACKUP" ]; then
        echo "📝 معالجة: $page"
        
        # استخراج المحتوى الداخلي من backup (ما بين <div class="page-content"> و </div>)
        # نأخذ كل شيء بين <div class="page-content"> و </div> (أول ظهور)
        CONTENT=$(sed -n '/<div class="page-content">/,/<\/div>/p' "$BACKUP" | sed '1d;$d')
        
        # إذا لم نجد page-content، نأخذ كل شيء بعد </nav> الأخير
        if [ -z "$CONTENT" ]; then
            CONTENT=$(sed -n '/<\/nav>/,$p' "$BACKUP" | tail -n +2)
        fi
        
        # استخراج السكريبتات الخاصة بالصفحة (آخر script قبل </body>)
        # نبحث عن script src="/js/${page}.js" ونضيفها
        SCRIPTS=$(grep '<script src="/js/'"${page}"'\.js"' "$BACKUP" || echo "")
        
        # بناء الملف النهائي
        cp /tmp/page_template.txt "pages/${page}.html"
        
        # استبدال العنوان
        TITLE=$(echo "$page" | sed 's/-/ /g' | awk '{for(i=1;i<=NF;i++) $i=toupper(substr($i,1,1)) tolower(substr($i,2)); print}')
        sed -i "s/PAGE_TITLE/${TITLE} - نظام الشوكاني/g" "pages/${page}.html"
        
        # استبدال المحتوى
        sed -i "/<!-- CONTENT_PLACEHOLDER -->/c\\${CONTENT}" "pages/${page}.html"
        
        # استبدال السكريبتات
        if [ -n "$SCRIPTS" ]; then
            sed -i "/<!-- PAGE_SCRIPTS -->/c\\${SCRIPTS}" "pages/${page}.html"
        else
            sed -i "/<!-- PAGE_SCRIPTS -->/d" "pages/${page}.html"
        fi
        
        echo "✅ تم إنشاء: pages/${page}.html"
    else
        echo "⚠️ ملف غير موجود: $BACKUP"
    fi
done

# ===== 3. تنظيف =====
rm -f /tmp/page_template.txt

echo ""
echo "✅ تم إعادة بناء جميع الصفحات!"
echo "🔄 أعد تشغيل الخادم: npm start"
