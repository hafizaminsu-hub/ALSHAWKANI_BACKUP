-- ============================================================
-- نظام إدارة الأيتام - مؤسسة الشوكاني
-- قاعدة البيانات (SQLite) - النسخة المتكاملة 2.1.0
-- ============================================================

PRAGMA foreign_keys = ON;

-- ============================================================
-- 1. جداول المواقع الجغرافية (التسلسل الهرمي)
-- ============================================================

CREATE TABLE IF NOT EXISTS governorates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS districts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    governorate_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (governorate_id) REFERENCES governorates(id) ON DELETE CASCADE,
    UNIQUE(governorate_id, name)
);

CREATE TABLE IF NOT EXISTS villages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    district_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (district_id) REFERENCES districts(id) ON DELETE CASCADE,
    UNIQUE(district_id, name)
);

-- ============================================================
-- 2. جدول المدارس
-- ============================================================

CREATE TABLE IF NOT EXISTS schools (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    type TEXT DEFAULT 'عام',
    address TEXT,
    phone TEXT,
    village_id INTEGER,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (village_id) REFERENCES villages(id) ON DELETE SET NULL
);

-- ============================================================
-- 3. جدول الأسر (العوائل)
-- ============================================================

CREATE TABLE IF NOT EXISTS families (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_number TEXT UNIQUE NOT NULL,
    family_name TEXT NOT NULL,
    family_members_count INTEGER DEFAULT 1,
    address TEXT,
    village_id INTEGER,
    guardian_name TEXT NOT NULL,
    guardian_phone TEXT NOT NULL,
    guardian_phone_alt TEXT,
    guardian_id_number TEXT UNIQUE,
    guardian_employment_status TEXT,
    guardian_workplace TEXT,
    guardian_education TEXT,
    mother_name TEXT,
    mother_phone TEXT,
    mother_status TEXT DEFAULT 'حية',
    mother_workplace TEXT,
    mother_education TEXT,
    housing_type TEXT,
    housing_condition TEXT,
    water_source TEXT,
    electricity_source TEXT,
    transportation TEXT,
    monthly_income REAL DEFAULT 0,
    income_source TEXT,
    additional_income REAL DEFAULT 0,
    government_aid REAL DEFAULT 0,
    ngo_aid REAL DEFAULT 0,
    notes TEXT,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (village_id) REFERENCES villages(id) ON DELETE SET NULL
);

-- ============================================================
-- 4. جدول الأيتام (المحور الرئيسي)
-- ============================================================

CREATE TABLE IF NOT EXISTS orphans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orphan_code TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    gender TEXT CHECK (gender IN ('ذكر', 'أنثى')) NOT NULL,
    birth_date DATE NOT NULL,
    birth_place TEXT,
    nationality TEXT DEFAULT 'يمني',
    id_number TEXT UNIQUE,
    health_status TEXT DEFAULT 'سليم',
    disability_type TEXT,
    blood_type TEXT,
    residence_type TEXT DEFAULT 'خارجي',
    file_status TEXT DEFAULT 'ناقص',
    is_archived INTEGER DEFAULT 0,
    family_id INTEGER,
    father_status TEXT DEFAULT 'متوفي',
    father_death_date DATE,
    father_death_cause TEXT,
    mother_status TEXT DEFAULT 'حية',
    mother_name TEXT,
    mother_phone TEXT,
    school_id INTEGER,
    education_level TEXT,
    grade TEXT,
    academic_year TEXT,
    orphan_status TEXT DEFAULT 'نشط',
    admission_date DATE DEFAULT CURRENT_DATE,
    release_date DATE,
    release_reason TEXT,
    notes TEXT,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE SET NULL
);

-- ============================================================
-- 5. جدول السجل التعليمي للأيتام
-- ============================================================

CREATE TABLE IF NOT EXISTS education (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orphan_id INTEGER NOT NULL,
    school_id INTEGER,
    academic_year TEXT NOT NULL,
    grade TEXT NOT NULL,
    class_name TEXT,
    average REAL,
    is_promoted INTEGER DEFAULT 1,
    notes TEXT,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (orphan_id) REFERENCES orphans(id) ON DELETE CASCADE,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE SET NULL
);

-- ============================================================
-- 6. جدول السجلات الصحية للأيتام
-- ============================================================

CREATE TABLE IF NOT EXISTS health_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orphan_id INTEGER NOT NULL,
    record_date DATE DEFAULT CURRENT_DATE,
    weight REAL,
    height REAL,
    blood_pressure TEXT,
    diagnosis TEXT,
    treatment TEXT,
    doctor_name TEXT,
    hospital_name TEXT,
    cost REAL DEFAULT 0,
    is_critical INTEGER DEFAULT 0,
    notes TEXT,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (orphan_id) REFERENCES orphans(id) ON DELETE CASCADE
);

-- ============================================================
-- 7. جدول سجل تحفيظ القرآن
-- ============================================================

CREATE TABLE IF NOT EXISTS quran_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orphan_id INTEGER NOT NULL,
    record_date DATE DEFAULT CURRENT_DATE,
    surah_name TEXT NOT NULL,
    verses_from INTEGER,
    verses_to INTEGER,
    memorization_level TEXT CHECK (memorization_level IN ('حفظ جديد', 'مراجعة', 'إتقان')) DEFAULT 'حفظ جديد',
    evaluation TEXT,
    teacher_name TEXT,
    notes TEXT,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (orphan_id) REFERENCES orphans(id) ON DELETE CASCADE
);

-- ============================================================
-- 8. جدول التقييم السنوي للأيتام
-- ============================================================

CREATE TABLE IF NOT EXISTS annual_assessments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orphan_id INTEGER NOT NULL,
    year TEXT NOT NULL,
    academic_rating INTEGER CHECK (academic_rating BETWEEN 1 AND 5),
    behavioral_rating INTEGER CHECK (behavioral_rating BETWEEN 1 AND 5),
    health_rating INTEGER CHECK (health_rating BETWEEN 1 AND 5),
    social_rating INTEGER CHECK (social_rating BETWEEN 1 AND 5),
    general_notes TEXT,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (orphan_id) REFERENCES orphans(id) ON DELETE CASCADE,
    UNIQUE(orphan_id, year)
);

-- ============================================================
-- 9. جدول الكفلاء (الجهات الداعمة)
-- ============================================================

CREATE TABLE IF NOT EXISTS sponsors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT DEFAULT 'فرد',
    contact_person TEXT,
    phone TEXT,
    email TEXT UNIQUE,
    address TEXT,
    notes TEXT,
    is_active INTEGER DEFAULT 1,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 10. جدول الكفالات (ربط الكفيل باليتيم)
-- ============================================================

CREATE TABLE IF NOT EXISTS sponsorships (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    orphan_id INTEGER NOT NULL,
    sponsor_id INTEGER NOT NULL,
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    end_date DATE,
    monthly_amount REAL NOT NULL DEFAULT 0,
    currency TEXT DEFAULT 'YER',
    payment_method TEXT CHECK (payment_method IN ('نقدي', 'تحويل بنكي', 'كي كارد', 'تحويل جوال')) DEFAULT 'نقدي',
    sponsorship_type TEXT CHECK (sponsorship_type IN ('شهرية', 'سنوية', 'مرة واحدة')) DEFAULT 'شهرية',
    status TEXT CHECK (status IN ('نشطة', 'موقفة', 'منتهية')) DEFAULT 'نشطة',
    notes TEXT,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (orphan_id) REFERENCES orphans(id) ON DELETE CASCADE,
    FOREIGN KEY (sponsor_id) REFERENCES sponsors(id) ON DELETE CASCADE,
    UNIQUE(orphan_id, sponsor_id, start_date)
);

-- ============================================================
-- 11. جدول المدفوعات المالية
-- ============================================================

CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sponsorship_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    payment_date DATE NOT NULL,
    payment_method TEXT,
    transaction_id TEXT,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sponsorship_id) REFERENCES sponsorships(id) ON DELETE CASCADE
);

-- ============================================================
-- 12. جدول أنواع المساعدات
-- ============================================================

CREATE TABLE IF NOT EXISTS aid_types (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    category TEXT CHECK (category IN ('مالية', 'غذائية', 'طبية', 'تعليمية', 'كسوة', 'أخرى')) DEFAULT 'مالية',
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 13. جدول سجل المساعدات
-- ============================================================

CREATE TABLE IF NOT EXISTS aid (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orphan_id INTEGER NOT NULL,
    aid_type_id INTEGER,
    aid_date DATE DEFAULT CURRENT_DATE,
    amount REAL DEFAULT 0,
    quantity REAL DEFAULT 0,
    unit TEXT,
    description TEXT,
    distribution_method TEXT CHECK (distribution_method IN ('يدوي', 'بريد', 'تحويل')) DEFAULT 'يدوي',
    recipient_name TEXT,
    notes TEXT,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (orphan_id) REFERENCES orphans(id) ON DELETE CASCADE,
    FOREIGN KEY (aid_type_id) REFERENCES aid_types(id) ON DELETE SET NULL
);

-- ============================================================
-- 14. جدول الكسوة (الملابس)
-- ============================================================

CREATE TABLE IF NOT EXISTS clothing (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orphan_id INTEGER NOT NULL,
    distribution_date DATE DEFAULT CURRENT_DATE,
    season TEXT CHECK (season IN ('صيفي', 'شتوي', 'ربيعي', 'خريفي')) DEFAULT 'شتوي',
    clothing_type TEXT NOT NULL,
    shoe_size TEXT,
    boot_size TEXT,
    robe_size TEXT,
    pants_size TEXT,
    jacket_size TEXT,
    other_size TEXT,
    quantity INTEGER DEFAULT 1,
    unit_price REAL DEFAULT 0,
    total_price REAL DEFAULT 0,
    notes TEXT,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (orphan_id) REFERENCES orphans(id) ON DELETE CASCADE
);

-- ============================================================
-- 15. جدول المقاسات (للإسناد)
-- ============================================================

CREATE TABLE IF NOT EXISTS sizes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    size_code TEXT NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 16. جدول الوثائق العامة
-- ============================================================

CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orphan_id INTEGER,
    family_id INTEGER,
    doc_type TEXT NOT NULL,
    doc_status TEXT DEFAULT 'موجودة',
    file_path TEXT,
    notes TEXT,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (orphan_id) REFERENCES orphans(id) ON DELETE CASCADE,
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
    CHECK ((orphan_id IS NOT NULL) OR (family_id IS NOT NULL))
);

-- ============================================================
-- 17. جدول المرفقات (الملفات الفعلية)
-- ============================================================

CREATE TABLE IF NOT EXISTS attachments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    document_id INTEGER NOT NULL,
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL UNIQUE,
    file_size INTEGER,
    mime_type TEXT,
    upload_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    uploaded_by INTEGER,
    notes TEXT,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
);

-- ============================================================
-- 18. جدول تاريخ حالة اليتيم (تتبع التغييرات)
-- ============================================================

CREATE TABLE IF NOT EXISTS orphan_status_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orphan_id INTEGER NOT NULL,
    old_status TEXT CHECK (old_status IN ('نشط', 'منقطع', 'منتهي')),
    new_status TEXT CHECK (new_status IN ('نشط', 'منقطع', 'منتهي')) NOT NULL,
    change_reason TEXT,
    changed_by INTEGER,
    change_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (orphan_id) REFERENCES orphans(id) ON DELETE CASCADE
);

-- ============================================================
-- 19. جدول الصلاحيات (الأدوار)
-- ============================================================

CREATE TABLE IF NOT EXISTS roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    description TEXT,
    permissions TEXT,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 20. جدول المستخدمين
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE,
    phone TEXT,
    role_id INTEGER,
    is_active INTEGER DEFAULT 1,
    last_login DATETIME,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE SET NULL
);

-- ============================================================
-- 21. جدول الإعدادات العامة
-- ============================================================

CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    setting_key TEXT UNIQUE NOT NULL,
    setting_value TEXT,
    category TEXT DEFAULT 'عام',
    setting_type TEXT CHECK (setting_type IN ('نص', 'رقم', 'منطقي', 'JSON', 'تاريخ')) DEFAULT 'نص',
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 22. جدول سجل العمليات (Audit Log)
-- ============================================================

CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    action TEXT NOT NULL,
    table_name TEXT,
    record_id INTEGER,
    old_value TEXT,
    new_value TEXT,
    ip_address TEXT,
    user_agent TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================
-- 23. جدول التنبيهات
-- ============================================================

CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT DEFAULT 'معلومة',
    link TEXT,
    is_read INTEGER DEFAULT 0,
    expiry_date DATETIME,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ============================================================
-- 24. جدول النسخ الاحتياطية
-- ============================================================

CREATE TABLE IF NOT EXISTS backups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL UNIQUE,
    file_size INTEGER,
    backup_type TEXT CHECK (backup_type IN ('يدوي', 'آلي', 'استعادة')) DEFAULT 'يدوي',
    created_by INTEGER,
    notes TEXT,
    is_deleted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================
-- إنشاء الفهارس (Indexes) لتحسين الأداء
-- ============================================================

-- فهارس الأيتام
CREATE INDEX IF NOT EXISTS idx_orphans_family ON orphans(family_id);
CREATE INDEX IF NOT EXISTS idx_orphans_school ON orphans(school_id);
CREATE INDEX IF NOT EXISTS idx_orphans_status ON orphans(orphan_status);
CREATE INDEX IF NOT EXISTS idx_orphans_birthdate ON orphans(birth_date);
CREATE INDEX IF NOT EXISTS idx_orphans_code ON orphans(orphan_code);
CREATE INDEX IF NOT EXISTS idx_orphans_archived_status ON orphans(is_archived, orphan_status);

-- فهارس الأسر
CREATE INDEX IF NOT EXISTS idx_families_village ON families(village_id);
CREATE INDEX IF NOT EXISTS idx_families_number ON families(family_number);
CREATE INDEX IF NOT EXISTS idx_families_guardian ON families(guardian_name, guardian_phone);

-- فهارس الكفالات
CREATE INDEX IF NOT EXISTS idx_sponsorships_orphan ON sponsorships(orphan_id);
CREATE INDEX IF NOT EXISTS idx_sponsorships_sponsor ON sponsorships(sponsor_id);
CREATE INDEX IF NOT EXISTS idx_sponsorships_status ON sponsorships(status);
CREATE INDEX IF NOT EXISTS idx_sponsorships_dates ON sponsorships(start_date, end_date);

-- فهارس المساعدات
CREATE INDEX IF NOT EXISTS idx_aid_orphan ON aid(orphan_id);
CREATE INDEX IF NOT EXISTS idx_aid_type ON aid(aid_type_id);
CREATE INDEX IF NOT EXISTS idx_aid_date ON aid(aid_date);

-- فهارس الكسوة
CREATE INDEX IF NOT EXISTS idx_clothing_orphan ON clothing(orphan_id);
CREATE INDEX IF NOT EXISTS idx_clothing_date ON clothing(distribution_date);

-- فهارس المستخدمين
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role_id);
CREATE INDEX IF NOT EXISTS idx_users_active ON users(is_active);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);

-- فهارس النشاطات
CREATE INDEX IF NOT EXISTS idx_activities_user ON activities(user_id);
CREATE INDEX IF NOT EXISTS idx_activities_date ON activities(created_at);
CREATE INDEX IF NOT EXISTS idx_activities_table ON activities(table_name);

-- فهارس التنبيهات
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_date ON notifications(created_at);

-- فهارس الوثائق
CREATE INDEX IF NOT EXISTS idx_documents_orphan ON documents(orphan_id);
CREATE INDEX IF NOT EXISTS idx_documents_family ON documents(family_id);

-- فهارس التعليم والصحة والقرآن
CREATE INDEX IF NOT EXISTS idx_education_orphan ON education(orphan_id);
CREATE INDEX IF NOT EXISTS idx_health_orphan ON health_records(orphan_id);
CREATE INDEX IF NOT EXISTS idx_quran_orphan ON quran_records(orphan_id);

-- فهارس المواقع الجغرافية
CREATE INDEX IF NOT EXISTS idx_districts_governorate ON districts(governorate_id);
CREATE INDEX IF NOT EXISTS idx_villages_district ON villages(district_id);

-- ============================================================
-- إدخال بيانات أولية (Seed Data)
-- ============================================================

-- الأدوار الأساسية
INSERT OR IGNORE INTO roles (id, name, description, permissions) VALUES
(1, 'مدير', 'صلاحية كاملة على جميع وحدات النظام', '{"all":"rw"}'),
(2, 'مشرف', 'صلاحية إدارة الأيتام والكفالات والمساعدات', '{"orphans":"rw","sponsorships":"rw","aid":"rw","families":"rw","clothing":"rw"}'),
(3, 'مستخدم', 'صلاحية عرض البيانات فقط', '{"orphans":"r","families":"r","sponsorships":"r","aid":"r","clothing":"r"}'),
(4, 'زائر', 'صلاحية عرض التقارير العامة فقط', '{"reports":"r"}');

-- المستخدم admin
INSERT OR IGNORE INTO users (id, username, password, full_name, email, role_id, is_active)
VALUES (1, 'admin', '$2a$10$N9qo8uLOickgx2ZMRZoMy.Mr/.cZxqVw6YzS1QRr8XgZ6LqZ5Q8Ku', 'مدير النظام', 'admin@alshawkani.org', 1, 1);

-- المحافظات اليمنية
INSERT OR IGNORE INTO governorates (id, name) VALUES
(1, 'صنعاء'), (2, 'عدن'), (3, 'تعز'), (4, 'حضرموت'), (5, 'الحديدة'),
(6, 'إب'), (7, 'المحويت'), (8, 'ذمار'), (9, 'مأرب'), (10, 'صعدة'),
(11, 'حجة'), (12, 'عمران'), (13, 'البيضاء'), (14, 'شبوة'), (15, 'الضالع');

-- مديريات نموذجية
INSERT OR IGNORE INTO districts (id, governorate_id, name) VALUES
(1, 1, 'مديرية صنعاء القديمة'), (2, 1, 'مديرية الثورة'), (3, 1, 'مديرية معين'),
(4, 1, 'مديرية السبعين'), (5, 1, 'مديرية شعوب'), (6, 1, 'مديرية الوحدة'),
(7, 1, 'مديرية الصافية'), (8, 2, 'مديرية خور مكسر'), (9, 2, 'مديرية كريتر'),
(10, 2, 'مديرية المعلا'), (11, 3, 'مديرية القاهرة'), (12, 3, 'مديرية المظفر'),
(13, 4, 'مديرية المكلا');

-- قرى نموذجية
INSERT OR IGNORE INTO villages (id, district_id, name) VALUES
(1, 1, 'حي القاع'), (2, 2, 'حي الثورة'), (3, 3, 'حي معين'),
(4, 4, 'حي السبعين'), (5, 5, 'حي شعوب'), (6, 6, 'حي الوحدة'),
(7, 8, 'حي خور مكسر');

-- مدارس نموذجية
INSERT OR IGNORE INTO schools (id, name, address, village_id) VALUES
(1, 'مدرسة القاع الأساسية', 'صنعاء - حي القاع', 1),
(2, 'مدرسة الثورة الثانوية', 'صنعاء - حي الثورة', 2),
(3, 'مدرسة معين الابتدائية', 'صنعاء - حي معين', 3),
(4, 'مدرسة السبعين النموذجية', 'صنعاء - حي السبعين', 4);

-- أنواع المساعدات
INSERT OR IGNORE INTO aid_types (id, name, category) VALUES
(1, 'سلة غذائية', 'غذائية'),
(2, 'حقيبة مدرسية', 'تعليمية'),
(3, 'مساعدات نقدية', 'مالية'),
(4, 'ملابس شتوية', 'كسوة'),
(5, 'ملابس صيفية', 'كسوة'),
(6, 'أدوية ومستلزمات طبية', 'طبية'),
(7, 'دعم تعليمي (رسوم دراسية)', 'تعليمية'),
(8, 'أجهزة تعليمية', 'تعليمية'),
(9, 'مواد بناء', 'أخرى'),
(10, 'أثاث منزلي', 'أخرى');

-- جهات داعمة نموذجية
INSERT OR IGNORE INTO sponsors (id, name, type, contact_person, phone, email, address, is_active) VALUES
(1, 'مؤسسة الشوكاني الخيرية', 'مؤسسة', 'الأستاذ أحمد الشوكاني', '777111222', 'info@alshawkani.org', 'صنعاء - اليمن', 1),
(2, 'الجمعية الخيرية لرعاية الأيتام', 'جمعية', 'الدكتور محمد العبسي', '777333444', 'info@orphancare.org', 'عدن - اليمن', 1),
(3, 'شركة الاتصالات اليمنية', 'شركة', 'المهندس خالد صالح', '777555666', 'cs@yemen.telecom', 'صنعاء', 1);

-- الإعدادات العامة
INSERT OR IGNORE INTO settings (setting_key, setting_value, category, setting_type) VALUES
('app_name', 'نظام الشوكاني لإدارة الأيتام', 'عام', 'نص'),
('app_version', '2.1.0', 'عام', 'نص'),
('default_language', 'ar', 'عام', 'نص'),
('default_currency', 'YER', 'مالي', 'نص'),
('monthly_sponsorship_default', '15000', 'مالي', 'رقم'),
('backup_auto_enabled', 'true', 'نسخ احتياطي', 'منطقي'),
('backup_auto_interval', '24', 'نسخ احتياطي', 'رقم'),
('school_year_start', '2024-09-01', 'تعليمي', 'تاريخ'),
('academic_year', '2025-2026', 'أكاديمي', 'نص'),
('session_timeout', '30', 'أمان', 'رقم'),
('login_attempts', '5', 'أمان', 'رقم');

-- ============================================================
-- نهاية schema.sql
-- ============================================================