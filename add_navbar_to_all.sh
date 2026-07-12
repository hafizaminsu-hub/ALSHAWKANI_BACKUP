#!/bin/bash

echo "🔧 إضافة الشريط العلوي إلى جميع الصفحات..."

# ===== 1. استخراج الشريط العلوي من dashboard.html =====
# نأخذ من <nav class="navbar-top" id="navbarTop"> حتى </nav>
sed -n '/<nav class="navbar-top" id="navbarTop">/,/<\/nav>/p' pages/dashboard.html > /tmp/navbar_top.txt

# ===== 2. استخراج القائمة الجانبية من dashboard.html =====
sed -n '/<nav class="sidebar" id="sidebar">/,/<\/nav>/p' pages/dashboard.html > /tmp/sidebar.txt

# ===== 3. استخراج سكريبت القائمة من dashboard.html =====
sed -n '/<script>/,/<\/script>/p' pages/dashboard.html | head -100 > /tmp/navbar_script.txt

echo "✅ تم استخراج المكونات من dashboard.html"

# ===== 4. إضافة إلى كل صفحة =====
PAGES=("aid" "backups" "clothing" "documents" "families" "import-excel" "logs" "notifications" "orphan-form" "orphan-print" "orphans" "reports" "settings" "sponsors" "sponsorships" "users")

for page in "${PAGES[@]}"; do
    FILE="pages/${page}.html"
    if [ -f "$FILE" ]; then
        echo "📝 معالجة: $FILE"
        
        # إزالة أي شريط علوي قديم (إن وجد)
        sed -i '/<nav class="navbar-top"/,/<\/nav>/d' "$FILE"
        
        # إزالة أي قائمة جانبية قديمة (إن وجدت)
        sed -i '/<nav class="sidebar"/,/<\/nav>/d' "$FILE"
        
        # إزالة سكريبت القائمة القديم (إن وجد)
        sed -i '/<script>/,/<\/script>/{ /function setPageTitle/,/^[[:space:]]*})();/d; }' "$FILE"
        
        # إضافة القائمة الجانبية بعد <body>
        sed -i "/<body>/a $(cat /tmp/sidebar.txt | sed 's/&/\\&/g' | sed 's/\//\\\//g' | tr '\n' ' ')" "$FILE"
        
        # إضافة الشريط العلوي بعد القائمة الجانبية
        sed -i "/<nav class=\"sidebar\"/a $(cat /tmp/navbar_top.txt | sed 's/&/\\&/g' | sed 's/\//\\\//g' | tr '\n' ' ')" "$FILE"
        
        # إضافة سكريبت القائمة
        sed -i "/<script src=\"\/js\/app.js\"/i $(cat /tmp/navbar_script.txt | sed 's/&/\\&/g' | sed 's/\//\\\//g' | tr '\n' ' ')" "$FILE"
        
        echo "✅ تم إصلاح: $FILE"
    else
        echo "⚠️ ملف غير موجود: $FILE"
    fi
done

# ===== 5. تنظيف =====
rm -f /tmp/navbar_top.txt /tmp/sidebar.txt /tmp/navbar_script.txt

echo ""
echo "✅ تم إضافة الشريط العلوي إلى جميع الصفحات!"
echo "🔄 أعد تشغيل الخادم: npm start"
