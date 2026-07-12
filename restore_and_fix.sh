#!/bin/bash

echo "🔧 استعادة الملفات من النسخ الاحتياطية وإصلاح التكرار..."

# ===== 1. استعادة جميع الملفات من النسخ الاحتياطية =====
cp pages_backup/*.html pages/

echo "✅ تم استعادة جميع الملفات"

# ===== 2. إزالة الشريط العلوي المكرر من كل صفحة =====
PAGES=("aid" "backups" "clothing" "documents" "families" "import-excel" "logs" "notifications" "orphan-form" "orphan-print" "orphans" "reports" "settings" "sponsors" "sponsorships" "users")

for page in "${PAGES[@]}"; do
    FILE="pages/${page}.html"
    if [ -f "$FILE" ]; then
        echo "📝 إصلاح: $FILE"
        
        # استخدام awk لإزالة الشريط العلوي المكرر
        # نبحث عن <nav class="navbar-top"> الذي يقع بعد <div class="main-content">
        # ونحذفه مع محتواه حتى </nav>
        awk '
        BEGIN { in_main = 0; in_nav = 0; skip = 0; }
        /<div class="main-content"/ { in_main = 1; print; next; }
        in_main && /<nav class="navbar-top">/ { in_nav = 1; skip = 1; next; }
        in_main && in_nav && /<\/nav>/ { in_nav = 0; skip = 0; next; }
        in_main && skip { next; }
        { print; }
        ' "$FILE" > "$FILE.tmp"
        
        mv "$FILE.tmp" "$FILE"
        echo "✅ تم إصلاح: $FILE"
    else
        echo "⚠️ ملف غير موجود: $FILE"
    fi
done

echo ""
echo "✅ تم استعادة المحتوى وإزالة التكرار!"
echo "🔄 أعد تشغيل الخادم: npm start"

