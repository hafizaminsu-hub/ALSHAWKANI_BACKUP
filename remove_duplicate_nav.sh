#!/bin/bash

echo "🔧 إزالة الشريط العلوي المكرر من جميع الصفحات..."

PAGES=("aid" "backups" "clothing" "documents" "families" "import-excel" "logs" "notifications" "orphan-form" "orphan-print" "orphans" "reports" "settings" "sponsors" "sponsorships" "users")

for page in "${PAGES[@]}"; do
    FILE="pages/${page}.html"
    if [ -f "$FILE" ]; then
        echo "📝 معالجة: $FILE"
        
        # حذف الشريط العلوي المكرر (الذي يأتي بعد main-content مباشرة)
        # نبحث عن النمط: <nav class="navbar-top"> ... </nav> الذي يظهر بعد <div class="main-content">
        sed -i '/<div class="main-content" id="mainContent">/,/<\/div>/ {
            /<nav class="navbar-top">/,/<\/nav>/d
        }' "$FILE"
        
        # حذف أي سطر يحتوي على class="navbar-top" داخل main-content (احتياطي)
        sed -i '/<nav class="navbar-top">/,/<\/nav>/d' "$FILE"
        
        echo "✅ تم إصلاح: $FILE"
    else
        echo "⚠️ ملف غير موجود: $FILE"
    fi
done

echo ""
echo "✅ تم إزالة التكرار من جميع الصفحات!"
echo "🔄 أعد تشغيل الخادم: npm start"
