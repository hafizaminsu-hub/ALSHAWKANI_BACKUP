-- ============================================================
-- seed_fixed.sql - بيانات متوافقة مع جداول db.js
-- ============================================================

-- 1. الأدوار
INSERT OR IGNORE INTO roles (id, name, permissions) VALUES
(1, 'مدير', '{"all": true}'),
(2, 'مشرف', '{"orphans": "rw", "families": "rw", "sponsorships": "rw", "reports": "r", "aid": "rw", "clothing": "rw"}'),
(3, 'مستخدم', '{"orphans": "r", "families": "r", "sponsorships": "r", "reports": "r", "aid": "r", "clothing": "r"}');

-- 2. المستخدم admin
INSERT OR IGNORE INTO users (id, username, password, full_name, email, role_id, is_active)
VALUES (1, 'admin', '$2a$10$N9qo8uLOickgx2ZMRZoMy.Mr/.cZxqVw6YzS1QRr8XgZ6LqZ5Q8Ku', 'مدير النظام', 'admin@alshawkani.org', 1, 1);

-- 3. المحافظات
INSERT OR IGNORE INTO governorates (id, name) VALUES
(1, 'صنعاء'), (2, 'عدن'), (3, 'تعز'), (4, 'حضرموت'), (5, 'الحديدة'),
(6, 'إب'), (7, 'المحويت'), (8, 'ذمار'), (9, 'مأرب'), (10, 'صعدة'),
(11, 'حجة'), (12, 'عمران'), (13, 'البيضاء'), (14, 'شبوة'), (15, 'الضالع');

-- 4. مديريات
INSERT OR IGNORE INTO districts (id, governorate_id, name) VALUES
(1, 1, 'مديرية صنعاء القديمة'), (2, 1, 'مديرية الثورة'), (3, 1, 'مديرية معين'),
(4, 1, 'مديرية السبعين'), (5, 1, 'مديرية شعوب'), (6, 1, 'مديرية الوحدة'),
(7, 1, 'مديرية الصافية'), (8, 2, 'مديرية خور مكسر'), (9, 2, 'مديرية كريتر'),
(10, 2, 'مديرية المعلا'), (11, 3, 'مديرية القاهرة'), (12, 3, 'مديرية المظفر'),
(13, 4, 'مديرية المكلا');

-- 5. قرى
INSERT OR IGNORE INTO villages (id, district_id, name) VALUES
(1, 1, 'حي القاع'), (2, 2, 'حي الثورة'), (3, 3, 'حي معين'),
(4, 4, 'حي السبعين'), (5, 5, 'حي شعوب'), (6, 6, 'حي الوحدة'),
(7, 8, 'حي خور مكسر');

-- 6. مدارس
INSERT OR IGNORE INTO schools (id, name, address, village_id) VALUES
(1, 'مدرسة القاع الأساسية', 'صنعاء - حي القاع', 1),
(2, 'مدرسة الثورة الثانوية', 'صنعاء - حي الثورة', 2),
(3, 'مدرسة معين الابتدائية', 'صنعاء - حي معين', 3),
(4, 'مدرسة السبعين النموذجية', 'صنعاء - حي السبعين', 4);

-- 7. أنواع المساعدات
INSERT OR IGNORE INTO aid_types (id, name, category) VALUES
(1, 'سلة غذائية', 'غذائية'),
(2, 'حقيبة مدرسية', 'تعليمية'),
(3, 'مساعدات نقدية', 'مالية'),
(4, 'ملابس شتوية', 'كسوة'),
(5, 'ملابس صيفية', 'كسوة'),
(6, 'أدوية ومستلزمات طبية', 'طبية');

-- 8. جهات داعمة
INSERT OR IGNORE INTO sponsors (id, name, type, contact_person, phone, email, address, is_active) VALUES
(1, 'مؤسسة الشوكاني الخيرية', 'مؤسسة', 'أحمد الشوكاني', '777111222', 'info@alshawkani.org', 'صنعاء', 1),
(2, 'الجمعية الخيرية لرعاية الأيتام', 'جمعية', 'محمد العبسي', '777333444', 'info@orphancare.org', 'عدن', 1);

-- 9. إعدادات (بدون setting_type)
INSERT OR IGNORE INTO settings (setting_key, setting_value, category) VALUES
('app_name', 'نظام الشوكاني لإدارة الأيتام', 'عام'),
('app_version', '2.1.0', 'عام'),
('default_language', 'ar', 'عام'),
('default_currency', 'YER', 'مالي'),
('backup_auto_enabled', 'true', 'نسخ احتياطي'),
('academic_year', '2025-2026', 'أكاديمي');

-- 10. أسرة نموذجية
INSERT OR IGNORE INTO families (
    family_number, family_name, family_members_count, address, village_id,
    guardian_name, guardian_phone, guardian_employment_status, guardian_education,
    mother_name, mother_phone, mother_status,
    housing_type, housing_condition, water_source, electricity_source,
    monthly_income, income_source, notes
) VALUES (
    'FAM-2025-001', 'آل العبسي', 5, 'صنعاء - حي القاع', 1,
    'أحمد العبسي', '777123456', 'موظف حكومي', 'جامعي',
    'فاطمة العبسي', '777654321', 'حية',
    'ملك', 'جيد', 'عام', 'عام',
    250000, 'راتب', 'أسرة نموذجية'
);

-- 11. أيتام
INSERT OR IGNORE INTO orphans (
    orphan_code, full_name, gender, birth_date, birth_place, nationality, id_number,
    health_status, blood_type, residence_type, file_status,
    family_id, father_status, father_death_date, father_death_cause,
    mother_status, mother_name, mother_phone,
    school_id, education_level, grade, academic_year,
    orphan_status, admission_date, notes
) VALUES (
    'YTM-2025-001', 'محمد أحمد العبسي', 'ذكر', '2015-03-15', 'صنعاء', 'يمني', '123456789',
    'سليم', 'O+', 'خارجي', 'مكتمل',
    1, 'متوفي', '2020-05-10', 'حادث سير',
    'حية', 'فاطمة العبسي', '777654321',
    1, 'ابتدائي', 'الصف الرابع', '2025-2026',
    'نشط', '2025-01-01', 'يتيم الأب'
);

INSERT OR IGNORE INTO orphans (
    orphan_code, full_name, gender, birth_date, birth_place, nationality,
    family_id, father_status, mother_status,
    school_id, education_level, grade,
    orphan_status, admission_date
) VALUES (
    'YTM-2025-002', 'سارة أحمد العبسي', 'أنثى', '2017-08-22', 'صنعاء', 'يمنية',
    1, 'متوفي', 'حية',
    1, 'ابتدائي', 'الصف الثاني',
    'نشط', '2025-01-01'
);

-- 12. كفالات
INSERT OR IGNORE INTO sponsorships (
    code, orphan_id, sponsor_id, start_date, end_date,
    monthly_amount, currency, payment_method, sponsorship_type, status
) VALUES (
    'KFL-2025-001', 1, 1, '2025-01-01', '2026-12-31',
    50000, 'YER', 'تحويل بنكي', 'شهرية', 'نشطة'
);

INSERT OR IGNORE INTO sponsorships (
    code, orphan_id, sponsor_id, start_date,
    monthly_amount, currency, payment_method, sponsorship_type, status
) VALUES (
    'KFL-2025-002', 2, 2, '2025-03-01',
    30000, 'YER', 'نقدي', 'شهرية', 'نشطة'
);

-- 13. دفعات مالية
INSERT OR IGNORE INTO payments (
    sponsorship_id, amount, payment_date, payment_method, transaction_id, notes
) VALUES
(1, 50000, '2025-01-01', 'تحويل بنكي', 'TRX-001', 'دفعة يناير'),
(1, 50000, '2025-02-01', 'تحويل بنكي', 'TRX-002', 'دفعة فبراير'),
(1, 50000, '2025-03-01', 'تحويل بنكي', 'TRX-003', 'دفعة مارس'),
(2, 30000, '2025-03-01', 'نقدي', NULL, 'دفعة أولى'),
(2, 30000, '2025-04-01', 'نقدي', NULL, 'دفعة ثانية');

-- 14. مساعدات
INSERT OR IGNORE INTO aid (
    orphan_id, aid_type_id, aid_date, amount, quantity, unit,
    distribution_method, recipient_name, description
) VALUES
(1, 1, '2025-01-15', NULL, 2, 'سلة', 'يدوي', 'فاطمة العبسي', 'سلة غذائية'),
(1, 4, '2025-01-20', 25000, NULL, NULL, 'يدوي', 'محمد العبسي', 'ملابس شتوية'),
(2, 2, '2025-02-01', 15000, 1, 'حقيبة', 'يدوي', 'سارة العبسي', 'حقيبة مدرسية');

-- 15. كسوة
INSERT OR IGNORE INTO clothing (
    orphan_id, distribution_date, season, clothing_type,
    shoe_size, robe_size, pants_size, jacket_size,
    quantity, unit_price, total_price, notes
) VALUES
(1, '2025-01-20', 'شتوي', 'معطف', '38', 'M', '32', 'M', 1, 15000, 15000, 'معطف شتوي'),
(1, '2025-01-20', 'شتوي', 'حذاء', '38', NULL, NULL, NULL, 1, 10000, 10000, 'حذاء رياضي'),
(2, '2025-01-20', 'شتوي', 'عباءة', NULL, 'S', NULL, NULL, 1, 12000, 12000, 'عباءة');

-- 16. تنبيه ترحيبي
INSERT OR IGNORE INTO notifications (user_id, title, message, type) VALUES
(1, 'مرحباً في نظام الشوكاني', 'تم إعداد النظام بنجاح، يمكنك البدء.', 'معلومة');

-- 17. نشاطات
INSERT OR IGNORE INTO activities (user_id, action, table_name, record_id, ip_address) VALUES
(1, 'تسجيل دخول', 'users', 1, '127.0.0.1'),
(1, 'إضافة', 'orphans', 1, '127.0.0.1'),
(1, 'إضافة', 'families', 1, '127.0.0.1');
