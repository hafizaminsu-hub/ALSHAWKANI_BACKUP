// ============================================================
// database/db.js - طبقة الاتصال بقاعدة البيانات (SQLite via sql.js)
// الإصدار: 2.1.0 (محسّن ومتكامل مع Render)
// ============================================================

const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const bcrypt = require('bcryptjs');

// ============================================================
// 0. تحديد مسار قاعدة البيانات (متوافق مع Render)
// ============================================================
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'alshawkani.db');
const DB_DIR = path.dirname(DB_PATH);

// التأكد من وجود المجلد
if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
}

console.log(`📁 [db.js] مسار قاعدة البيانات: ${DB_PATH}`);

let db = null;
let isReady = false;

// ============================================================
// 1. دوال حفظ وتهيئة قاعدة البيانات
// ============================================================

function saveDatabase() {
    if (db) {
        try {
            const data = db.export();
            const buffer = Buffer.from(data);
            fs.writeFileSync(DB_PATH, buffer);
        } catch (err) {
            console.error('❌ خطأ في حفظ قاعدة البيانات:', err);
        }
    }
}

function checkReady() {
    if (!isReady || !db) {
        throw new Error('قاعدة البيانات غير جاهزة');
    }
    return db;
}

// ============================================================
// 2. دوال تنفيذ الاستعلامات (محسّنة)
// ============================================================

function runQuery(sql, params = []) {
    try {
        const dbInstance = checkReady();
        const stmt = dbInstance.prepare(sql);
        const result = stmt.run(params);
        stmt.free();
        saveDatabase();
        return { lastID: result.lastInsertRowid, changes: result.changes };
    } catch (err) {
        console.error('❌ خطأ في تنفيذ الاستعلام:', err);
        throw err;
    }
}

function getQuery(sql, params = []) {
    try {
        const dbInstance = checkReady();
        const result = dbInstance.exec(sql, params);
        if (result && result.length > 0 && result[0].values && result[0].values.length > 0) {
            const columns = result[0].columns;
            const row = result[0].values[0];
            const obj = {};
            columns.forEach((col, index) => {
                obj[col] = row[index];
            });
            return obj;
        }
        return null;
    } catch (err) {
        console.error('❌ خطأ في جلب البيانات:', err);
        throw err;
    }
}

function allQuery(sql, params = []) {
    try {
        const dbInstance = checkReady();
        const result = dbInstance.exec(sql, params);
        if (result && result.length > 0) {
            const columns = result[0].columns;
            return result[0].values.map(row => {
                const obj = {};
                columns.forEach((col, index) => {
                    obj[col] = row[index];
                });
                return obj;
            });
        }
        return [];
    } catch (err) {
        console.error('❌ خطأ في جلب البيانات:', err);
        throw err;
    }
}

// دالة لتنفيذ معاملات (Transactions)
function runTransaction(queries) {
    const dbInstance = checkReady();
    try {
        dbInstance.exec('BEGIN TRANSACTION;');
        for (const { sql, params } of queries) {
            const stmt = dbInstance.prepare(sql);
            stmt.run(params || []);
            stmt.free();
        }
        dbInstance.exec('COMMIT;');
        saveDatabase();
        return { success: true };
    } catch (err) {
        dbInstance.exec('ROLLBACK;');
        console.error('❌ خطأ في المعاملة:', err);
        throw err;
    }
}

// ============================================================
// 3. تهيئة قاعدة البيانات (إنشاء الجداول والفهارس)
// ============================================================

async function initDatabase() {
    try {
        console.log('🔄 جاري تهيئة قاعدة البيانات...');
        const SQL = await initSqlJs();

        let dbData = null;
        if (fs.existsSync(DB_PATH)) {
            dbData = fs.readFileSync(DB_PATH);
            console.log('📁 تم تحميل قاعدة البيانات الموجودة');
        } else {
            console.log('📁 إنشاء قاعدة بيانات جديدة');
        }

        db = new SQL.Database(dbData);

        // ===== إنشاء جميع الجداول =====
        // الأدوار
        db.run(`CREATE TABLE IF NOT EXISTS roles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            permissions TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // المحافظات
        db.run(`CREATE TABLE IF NOT EXISTS governorates (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // المديريات
        db.run(`CREATE TABLE IF NOT EXISTS districts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            governorate_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (governorate_id) REFERENCES governorates(id) ON DELETE CASCADE,
            UNIQUE(governorate_id, name)
        )`);

        // القرى
        db.run(`CREATE TABLE IF NOT EXISTS villages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            district_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (district_id) REFERENCES districts(id) ON DELETE CASCADE,
            UNIQUE(district_id, name)
        )`);

        // المدارس
        db.run(`CREATE TABLE IF NOT EXISTS schools (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            address TEXT,
            village_id INTEGER,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (village_id) REFERENCES villages(id) ON DELETE SET NULL
        )`);

        // المستخدمين
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            full_name TEXT NOT NULL,
            email TEXT,
            phone TEXT,
            role_id INTEGER DEFAULT 3,
            is_active INTEGER DEFAULT 1,
            last_login DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE SET NULL
        )`);

        // الأسر
        db.run(`CREATE TABLE IF NOT EXISTS families (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            family_number TEXT UNIQUE,
            family_name TEXT NOT NULL,
            family_members_count INTEGER DEFAULT 1,
            address TEXT,
            village_id INTEGER,
            guardian_name TEXT NOT NULL,
            guardian_phone TEXT NOT NULL,
            guardian_phone_alt TEXT,
            guardian_id_number TEXT,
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
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (village_id) REFERENCES villages(id) ON DELETE SET NULL
        )`);

        // الأيتام
        db.run(`CREATE TABLE IF NOT EXISTS orphans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            orphan_code TEXT UNIQUE NOT NULL,
            full_name TEXT NOT NULL,
            gender TEXT,
            birth_date DATE,
            birth_place TEXT,
            nationality TEXT DEFAULT 'يمني',
            id_number TEXT,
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
            admission_date DATE,
            release_date DATE,
            release_reason TEXT,
            notes TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
            FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE SET NULL
        )`);

        // الجهات الداعمة
        db.run(`CREATE TABLE IF NOT EXISTS sponsors (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            type TEXT DEFAULT 'فرد',
            contact_person TEXT,
            phone TEXT,
            email TEXT,
            address TEXT,
            notes TEXT,
            is_active INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // الكفالات
        db.run(`CREATE TABLE IF NOT EXISTS sponsorships (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            code TEXT UNIQUE NOT NULL,
            orphan_id INTEGER NOT NULL,
            sponsor_id INTEGER NOT NULL,
            start_date DATE NOT NULL,
            end_date DATE,
            monthly_amount REAL NOT NULL,
            currency TEXT DEFAULT 'YER',
            payment_method TEXT DEFAULT 'نقدي',
            sponsorship_type TEXT DEFAULT 'شهرية',
            status TEXT DEFAULT 'نشطة',
            notes TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (orphan_id) REFERENCES orphans(id) ON DELETE CASCADE,
            FOREIGN KEY (sponsor_id) REFERENCES sponsors(id) ON DELETE CASCADE
        )`);

        // المدفوعات
        db.run(`CREATE TABLE IF NOT EXISTS payments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sponsorship_id INTEGER NOT NULL,
            amount REAL NOT NULL,
            payment_date DATE NOT NULL,
            payment_method TEXT,
            transaction_id TEXT,
            notes TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (sponsorship_id) REFERENCES sponsorships(id) ON DELETE CASCADE
        )`);

        // أنواع المساعدات
        db.run(`CREATE TABLE IF NOT EXISTS aid_types (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL,
            category TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // المساعدات
        db.run(`CREATE TABLE IF NOT EXISTS aid (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            orphan_id INTEGER NOT NULL,
            aid_type_id INTEGER,
            aid_date DATE NOT NULL,
            amount REAL,
            quantity REAL,
            unit TEXT,
            distribution_method TEXT,
            recipient_name TEXT,
            description TEXT,
            notes TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (orphan_id) REFERENCES orphans(id) ON DELETE CASCADE,
            FOREIGN KEY (aid_type_id) REFERENCES aid_types(id) ON DELETE SET NULL
        )`);

        // الكسوة
        db.run(`CREATE TABLE IF NOT EXISTS clothing (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            orphan_id INTEGER NOT NULL,
            distribution_date DATE NOT NULL,
            season TEXT,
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
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (orphan_id) REFERENCES orphans(id) ON DELETE CASCADE
        )`);

        // المقاسات (اختياري)
        db.run(`CREATE TABLE IF NOT EXISTS sizes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category TEXT NOT NULL,
            size_code TEXT NOT NULL,
            description TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // الوثائق
        db.run(`CREATE TABLE IF NOT EXISTS documents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            orphan_id INTEGER NOT NULL,
            doc_type TEXT NOT NULL,
            doc_status TEXT DEFAULT 'موجودة',
            file_path TEXT,
            notes TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (orphan_id) REFERENCES orphans(id) ON DELETE CASCADE
        )`);

        // سجل النشاطات
        db.run(`CREATE TABLE IF NOT EXISTS activities (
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
        )`);

        // الإعدادات
        db.run(`CREATE TABLE IF NOT EXISTS settings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            setting_key TEXT UNIQUE NOT NULL,
            setting_value TEXT,
            category TEXT,
            is_encrypted INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // التنبيهات
        db.run(`CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            title TEXT NOT NULL,
            message TEXT NOT NULL,
            type TEXT DEFAULT 'معلومة',
            link TEXT,
            is_read INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )`);

        // النسخ الاحتياطية
        db.run(`CREATE TABLE IF NOT EXISTS backups (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            file_name TEXT NOT NULL,
            file_path TEXT NOT NULL,
            file_size INTEGER,
            backup_type TEXT,
            created_by INTEGER,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
        )`);

        // ===== إنشاء الفهارس لتحسين الأداء =====
        db.run(`CREATE INDEX IF NOT EXISTS idx_orphans_family ON orphans(family_id)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_orphans_school ON orphans(school_id)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_orphans_status ON orphans(orphan_status)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_orphans_birthdate ON orphans(birth_date)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_orphans_code ON orphans(orphan_code)`);

        db.run(`CREATE INDEX IF NOT EXISTS idx_families_village ON families(village_id)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_families_number ON families(family_number)`);

        db.run(`CREATE INDEX IF NOT EXISTS idx_sponsorships_orphan ON sponsorships(orphan_id)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_sponsorships_sponsor ON sponsorships(sponsor_id)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_sponsorships_status ON sponsorships(status)`);

        db.run(`CREATE INDEX IF NOT EXISTS idx_aid_orphan ON aid(orphan_id)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_aid_type ON aid(aid_type_id)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_aid_date ON aid(aid_date)`);

        db.run(`CREATE INDEX IF NOT EXISTS idx_clothing_orphan ON clothing(orphan_id)`);

        db.run(`CREATE INDEX IF NOT EXISTS idx_users_role ON users(role_id)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_users_active ON users(is_active)`);

        db.run(`CREATE INDEX IF NOT EXISTS idx_activities_user ON activities(user_id)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_activities_date ON activities(created_at)`);

        db.run(`CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(is_read)`);

        db.run(`CREATE INDEX IF NOT EXISTS idx_documents_orphan ON documents(orphan_id)`);

        db.run(`CREATE INDEX IF NOT EXISTS idx_districts_governorate ON districts(governorate_id)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_villages_district ON villages(district_id)`);

        // ===== إدراج البيانات الأساسية =====
        // الأدوار الأساسية
        db.run(`INSERT OR IGNORE INTO roles (id, name, permissions) VALUES
            (1, 'مدير', '{"all": true}'),
            (2, 'مشرف', '{"orphans": "rw", "families": "rw", "sponsorships": "rw", "reports": "r", "aid": "rw", "clothing": "rw"}'),
            (3, 'مستخدم', '{"orphans": "r", "families": "r", "sponsorships": "r", "reports": "r", "aid": "r", "clothing": "r"}'),
            (4, 'زائر', '{"reports": "r"}')`);

        // المستخدم admin
        db.run("DELETE FROM users WHERE username = 'admin'");
        const hashedPassword = bcrypt.hashSync('123456', 10);
        db.run(`INSERT INTO users (id, username, password, full_name, email, role_id, is_active)
                VALUES (1, 'admin', ?, 'مدير النظام', 'admin@alshawkani.org', 1, 1)`, [hashedPassword]);
        console.log('✅ تم إضافة المستخدم admin');

        // إعدادات افتراضية
        db.run(`INSERT OR IGNORE INTO settings (setting_key, setting_value, category) VALUES
            ('app_name', 'نظام الشوكاني لإدارة الأيتام', 'عام'),
            ('app_version', '2.1.0', 'عام'),
            ('default_language', 'ar', 'عام'),
            ('default_currency', 'YER', 'عام')`);

        // جهة داعمة افتراضية
        db.run(`INSERT OR IGNORE INTO sponsors (id, name, type, contact_person, phone, email, is_active)
                VALUES (1, 'مؤسسة الشوكاني الخيرية', 'مؤسسة', 'أحمد الشوكاني', '777111222', 'info@alshawkani.org', 1)`);

        saveDatabase();
        isReady = true;
        console.log('✅ قاعدة البيانات جاهزة للاستخدام');
        console.log('🔑 اسم المستخدم: admin | كلمة المرور: 123456');

        return true;
    } catch (err) {
        console.error('❌ خطأ في تهيئة قاعدة البيانات:', err);
        throw err;
    }
}

// ============================================================
// 4. دوال المستخدمين (Users)
// ============================================================

async function getUserByUsername(username) {
    return getQuery('SELECT * FROM users WHERE username = ?', [username]);
}

async function getUsers(filters = {}) {
    let sql = `SELECT u.*, r.name as role_name 
               FROM users u
               LEFT JOIN roles r ON u.role_id = r.id
               WHERE 1=1`;
    const params = [];
    if (filters.role_id) { sql += ' AND u.role_id = ?'; params.push(filters.role_id); }
    if (filters.is_active !== undefined && filters.is_active !== '') { sql += ' AND u.is_active = ?'; params.push(filters.is_active); }
    if (filters.search) {
        sql += ' AND (u.username LIKE ? OR u.full_name LIKE ? OR u.email LIKE ?)';
        const s = `%${filters.search}%`;
        params.push(s, s, s);
    }
    sql += ' ORDER BY u.id DESC';
    return allQuery(sql, params);
}

async function createUser(data) {
    const hashedPassword = await bcrypt.hash(data.password, 10);
    return runQuery(
        `INSERT INTO users (username, password, full_name, email, phone, role_id, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [data.username, hashedPassword, data.fullName, data.email, data.phone, data.role_id, data.is_active || 1]
    );
}

async function updateUser(id, data) {
    const fields = [];
    const values = [];
    if (data.fullName) { fields.push('full_name = ?'); values.push(data.fullName); }
    if (data.email) { fields.push('email = ?'); values.push(data.email); }
    if (data.phone) { fields.push('phone = ?'); values.push(data.phone); }
    if (data.role_id) { fields.push('role_id = ?'); values.push(data.role_id); }
    if (data.is_active !== undefined) { fields.push('is_active = ?'); values.push(data.is_active); }
    if (data.password) {
        const hashed = await bcrypt.hash(data.password, 10);
        fields.push('password = ?');
        values.push(hashed);
    }
    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);
    return runQuery(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
}

async function deleteUser(id) {
    return runQuery('DELETE FROM users WHERE id = ?', [id]);
}

// ============================================================
// 5. دوال الأيتام (Orphans)
// ============================================================

async function getOrphans(filters = {}) {
    let sql = `SELECT o.*, f.family_name, s.name as school_name
               FROM orphans o
               LEFT JOIN families f ON o.family_id = f.id
               LEFT JOIN schools s ON o.school_id = s.id
               WHERE 1=1`;
    const params = [];
    if (filters.search) {
        sql += ' AND (o.full_name LIKE ? OR o.orphan_code LIKE ? OR o.id_number LIKE ?)';
        const s = `%${filters.search}%`;
        params.push(s, s, s);
    }
    if (filters.status) { sql += ' AND o.orphan_status = ?'; params.push(filters.status); }
    if (filters.gender) { sql += ' AND o.gender = ?'; params.push(filters.gender); }
    if (filters.family_id) { sql += ' AND o.family_id = ?'; params.push(filters.family_id); }
    if (filters.archived === '0') { sql += ' AND o.is_archived = 0'; }
    else if (filters.archived === '1') { sql += ' AND o.is_archived = 1'; }
    sql += ' ORDER BY o.id DESC';
    return allQuery(sql, params);
}

async function getOrphanById(id) {
    return getQuery('SELECT * FROM orphans WHERE id = ?', [id]);
}

async function createOrphan(data) {
    const code = data.orphan_code || `YTM-${Date.now().toString().slice(-6)}`;
    return runQuery(
        `INSERT INTO orphans (
            orphan_code, full_name, gender, birth_date, birth_place, nationality,
            id_number, health_status, disability_type, blood_type,
            residence_type, file_status, is_archived,
            family_id, father_status, father_death_date, father_death_cause,
            mother_status, mother_name, mother_phone,
            school_id, education_level, grade, academic_year,
            orphan_status, admission_date, release_date, release_reason,
            notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            code, data.full_name, data.gender, data.birth_date, data.birth_place, data.nationality,
            data.id_number, data.health_status, data.disability_type, data.blood_type,
            data.residence_type, data.file_status, data.is_archived || 0,
            data.family_id, data.father_status, data.father_death_date, data.father_death_cause,
            data.mother_status, data.mother_name, data.mother_phone,
            data.school_id, data.education_level, data.grade, data.academic_year,
            data.orphan_status, data.admission_date, data.release_date, data.release_reason,
            data.notes
        ]
    );
}

async function updateOrphan(id, data) {
    const fields = [];
    const values = [];
    const allowed = [
        'full_name', 'gender', 'birth_date', 'birth_place', 'nationality',
        'id_number', 'health_status', 'disability_type', 'blood_type',
        'residence_type', 'file_status', 'is_archived',
        'family_id', 'father_status', 'father_death_date', 'father_death_cause',
        'mother_status', 'mother_name', 'mother_phone',
        'school_id', 'education_level', 'grade', 'academic_year',
        'orphan_status', 'admission_date', 'release_date', 'release_reason',
        'notes'
    ];
    for (const field of allowed) {
        if (data[field] !== undefined) {
            fields.push(`${field} = ?`);
            values.push(data[field]);
        }
    }
    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);
    return runQuery(`UPDATE orphans SET ${fields.join(', ')} WHERE id = ?`, values);
}

async function archiveOrphan(id) {
    return runQuery('UPDATE orphans SET is_archived = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
}

async function deleteOrphan(id) {
    return runQuery('DELETE FROM orphans WHERE id = ?', [id]);
}

// ============================================================
// 6. دوال الأسر (Families)
// ============================================================

async function getFamilies(filters = {}) {
    let sql = `SELECT f.*, v.name as village_name
               FROM families f
               LEFT JOIN villages v ON f.village_id = v.id
               WHERE 1=1`;
    const params = [];
    if (filters.search) {
        sql += ' AND (f.family_name LIKE ? OR f.guardian_name LIKE ? OR f.family_number LIKE ?)';
        const s = `%${filters.search}%`;
        params.push(s, s, s);
    }
    if (filters.village) { sql += ' AND f.village_id = ?'; params.push(filters.village); }
    sql += ' ORDER BY f.id DESC';
    return allQuery(sql, params);
}

async function getFamilyById(id) {
    return getQuery('SELECT * FROM families WHERE id = ?', [id]);
}

async function createFamily(data) {
    const number = data.family_number || `FAM-${Date.now().toString().slice(-6)}`;
    return runQuery(
        `INSERT INTO families (
            family_number, family_name, family_members_count, address, village_id,
            guardian_name, guardian_phone, guardian_phone_alt, guardian_id_number,
            guardian_employment_status, guardian_workplace, guardian_education,
            mother_name, mother_phone, mother_status, mother_workplace, mother_education,
            housing_type, housing_condition, water_source, electricity_source, transportation,
            monthly_income, income_source, additional_income, government_aid, ngo_aid,
            notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            number, data.family_name, data.family_members_count, data.address, data.village_id,
            data.guardian_name, data.guardian_phone, data.guardian_phone_alt, data.guardian_id_number,
            data.guardian_employment_status, data.guardian_workplace, data.guardian_education,
            data.mother_name, data.mother_phone, data.mother_status, data.mother_workplace, data.mother_education,
            data.housing_type, data.housing_condition, data.water_source, data.electricity_source, data.transportation,
            data.monthly_income, data.income_source, data.additional_income, data.government_aid, data.ngo_aid,
            data.notes
        ]
    );
}

async function updateFamily(id, data) {
    const fields = [];
    const values = [];
    const allowed = [
        'family_name', 'family_members_count', 'address', 'village_id',
        'guardian_name', 'guardian_phone', 'guardian_phone_alt', 'guardian_id_number',
        'guardian_employment_status', 'guardian_workplace', 'guardian_education',
        'mother_name', 'mother_phone', 'mother_status', 'mother_workplace', 'mother_education',
        'housing_type', 'housing_condition', 'water_source', 'electricity_source', 'transportation',
        'monthly_income', 'income_source', 'additional_income', 'government_aid', 'ngo_aid',
        'notes'
    ];
    for (const field of allowed) {
        if (data[field] !== undefined) {
            fields.push(`${field} = ?`);
            values.push(data[field]);
        }
    }
    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);
    return runQuery(`UPDATE families SET ${fields.join(', ')} WHERE id = ?`, values);
}

async function deleteFamily(id) {
    return runQuery('DELETE FROM families WHERE id = ?', [id]);
}

// ============================================================
// 7. دوال الجهات الداعمة (Sponsors)
// ============================================================

async function getSponsors(filters = {}) {
    let sql = 'SELECT * FROM sponsors WHERE 1=1';
    const params = [];
    if (filters.search) {
        sql += ' AND (name LIKE ? OR contact_person LIKE ? OR phone LIKE ?)';
        const s = `%${filters.search}%`;
        params.push(s, s, s);
    }
    if (filters.type) { sql += ' AND type = ?'; params.push(filters.type); }
    if (filters.is_active !== undefined && filters.is_active !== '') { sql += ' AND is_active = ?'; params.push(filters.is_active); }
    sql += ' ORDER BY name ASC';
    return allQuery(sql, params);
}

async function createSponsor(data) {
    return runQuery(
        `INSERT INTO sponsors (name, type, contact_person, phone, email, address, notes, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [data.name, data.type, data.contact_person, data.phone, data.email, data.address, data.notes, data.is_active || 1]
    );
}

async function updateSponsor(id, data) {
    return runQuery(
        `UPDATE sponsors SET name=?, type=?, contact_person=?, phone=?, email=?, address=?, notes=?, is_active=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`,
        [data.name, data.type, data.contact_person, data.phone, data.email, data.address, data.notes, data.is_active || 1, id]
    );
}

async function deleteSponsor(id) {
    return runQuery('DELETE FROM sponsors WHERE id = ?', [id]);
}

// ============================================================
// 8. دوال الكفالات (Sponsorships)
// ============================================================

async function getSponsorships(filters = {}) {
    let sql = `SELECT s.*, o.full_name as orphan_name, sp.name as sponsor_name
               FROM sponsorships s
               LEFT JOIN orphans o ON s.orphan_id = o.id
               LEFT JOIN sponsors sp ON s.sponsor_id = sp.id
               WHERE 1=1`;
    const params = [];
    if (filters.search) {
        sql += ' AND (o.full_name LIKE ? OR sp.name LIKE ? OR s.code LIKE ?)';
        const s = `%${filters.search}%`;
        params.push(s, s, s);
    }
    if (filters.status) { sql += ' AND s.status = ?'; params.push(filters.status); }
    if (filters.orphan_id) { sql += ' AND s.orphan_id = ?'; params.push(filters.orphan_id); }
    if (filters.sponsor_id) { sql += ' AND s.sponsor_id = ?'; params.push(filters.sponsor_id); }
    sql += ' ORDER BY s.id DESC';
    return allQuery(sql, params);
}

async function createSponsorship(data) {
    const code = data.code || `KFL-${Date.now().toString().slice(-6)}`;
    return runQuery(
        `INSERT INTO sponsorships (
            code, orphan_id, sponsor_id, start_date, end_date,
            monthly_amount, currency, payment_method, sponsorship_type, status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            code, data.orphan_id, data.sponsor_id, data.start_date, data.end_date,
            data.monthly_amount, data.currency, data.payment_method, data.sponsorship_type, data.status, data.notes
        ]
    );
}

async function updateSponsorship(id, data) {
    const fields = [];
    const values = [];
    const allowed = ['end_date', 'monthly_amount', 'currency', 'payment_method', 'sponsorship_type', 'status', 'notes'];
    for (const field of allowed) {
        if (data[field] !== undefined) {
            fields.push(`${field} = ?`);
            values.push(data[field]);
        }
    }
    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);
    return runQuery(`UPDATE sponsorships SET ${fields.join(', ')} WHERE id = ?`, values);
}

async function deleteSponsorship(id) {
    return runQuery('DELETE FROM sponsorships WHERE id = ?', [id]);
}

// ============================================================
// 9. دوال المساعدات (Aid)
// ============================================================

async function getAidRecords(filters = {}) {
    let sql = `SELECT a.*, o.full_name as orphan_name, at.name as aid_type_name
               FROM aid a
               LEFT JOIN orphans o ON a.orphan_id = o.id
               LEFT JOIN aid_types at ON a.aid_type_id = at.id
               WHERE 1=1`;
    const params = [];
    if (filters.search) {
        sql += ' AND (o.full_name LIKE ? OR at.name LIKE ?)';
        const s = `%${filters.search}%`;
        params.push(s, s);
    }
    if (filters.aid_type_id) { sql += ' AND a.aid_type_id = ?'; params.push(filters.aid_type_id); }
    if (filters.orphan_id) { sql += ' AND a.orphan_id = ?'; params.push(filters.orphan_id); }
    if (filters.date_from) { sql += ' AND a.aid_date >= ?'; params.push(filters.date_from); }
    if (filters.date_to) { sql += ' AND a.aid_date <= ?'; params.push(filters.date_to); }
    sql += ' ORDER BY a.aid_date DESC';
    return allQuery(sql, params);
}

async function createAid(data) {
    return runQuery(
        `INSERT INTO aid (
            orphan_id, aid_type_id, aid_date, amount, quantity, unit,
            distribution_method, recipient_name, description, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            data.orphan_id, data.aid_type_id, data.aid_date, data.amount, data.quantity, data.unit,
            data.distribution_method, data.recipient_name, data.description, data.notes
        ]
    );
}

async function updateAid(id, data) {
    const fields = [];
    const values = [];
    const allowed = ['aid_type_id', 'aid_date', 'amount', 'quantity', 'unit', 'distribution_method', 'recipient_name', 'description', 'notes'];
    for (const field of allowed) {
        if (data[field] !== undefined) {
            fields.push(`${field} = ?`);
            values.push(data[field]);
        }
    }
    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);
    return runQuery(`UPDATE aid SET ${fields.join(', ')} WHERE id = ?`, values);
}

async function deleteAid(id) {
    return runQuery('DELETE FROM aid WHERE id = ?', [id]);
}

// ============================================================
// 10. دوال الكسوة (Clothing)
// ============================================================

async function getClothingRecords(filters = {}) {
    let sql = `SELECT c.*, o.full_name as orphan_name
               FROM clothing c
               LEFT JOIN orphans o ON c.orphan_id = o.id
               WHERE 1=1`;
    const params = [];
    if (filters.search) {
        sql += ' AND (o.full_name LIKE ? OR c.clothing_type LIKE ?)';
        const s = `%${filters.search}%`;
        params.push(s, s);
    }
    if (filters.season) { sql += ' AND c.season = ?'; params.push(filters.season); }
    if (filters.orphan_id) { sql += ' AND c.orphan_id = ?'; params.push(filters.orphan_id); }
    sql += ' ORDER BY c.distribution_date DESC';
    return allQuery(sql, params);
}

async function createClothing(data) {
    const total = (data.quantity || 1) * (data.unit_price || 0);
    return runQuery(
        `INSERT INTO clothing (
            orphan_id, distribution_date, season, clothing_type,
            shoe_size, boot_size, robe_size, pants_size, jacket_size, other_size,
            quantity, unit_price, total_price, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            data.orphan_id, data.distribution_date, data.season, data.clothing_type,
            data.shoe_size, data.boot_size, data.robe_size, data.pants_size, data.jacket_size, data.other_size,
            data.quantity, data.unit_price, total, data.notes
        ]
    );
}

async function updateClothing(id, data) {
    const fields = [];
    const values = [];
    const allowed = ['distribution_date', 'season', 'clothing_type', 'shoe_size', 'boot_size', 'robe_size', 'pants_size', 'jacket_size', 'other_size', 'quantity', 'unit_price', 'notes'];
    for (const field of allowed) {
        if (data[field] !== undefined) {
            fields.push(`${field} = ?`);
            values.push(data[field]);
        }
    }
    if (data.quantity !== undefined || data.unit_price !== undefined) {
        const qty = data.quantity || 1;
        const price = data.unit_price || 0;
        fields.push('total_price = ?');
        values.push(qty * price);
    }
    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);
    return runQuery(`UPDATE clothing SET ${fields.join(', ')} WHERE id = ?`, values);
}

async function deleteClothing(id) {
    return runQuery('DELETE FROM clothing WHERE id = ?', [id]);
}

// ============================================================
// 11. دوال الوثائق (Documents)
// ============================================================

async function getDocumentsByOrphan(orphanId) {
    return allQuery('SELECT * FROM documents WHERE orphan_id = ?', [orphanId]);
}

async function createDocument(data) {
    return runQuery(
        `INSERT INTO documents (orphan_id, doc_type, doc_status, file_path, notes)
         VALUES (?, ?, ?, ?, ?)`,
        [data.orphan_id, data.doc_type, data.doc_status, data.file_path, data.notes]
    );
}

async function updateDocumentStatus(id, status) {
    return runQuery('UPDATE documents SET doc_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [status, id]);
}

async function deleteDocument(id) {
    return runQuery('DELETE FROM documents WHERE id = ?', [id]);
}

// ============================================================
// 12. دوال التنبيهات (Notifications)
// ============================================================

async function getNotifications(userId) {
    return allQuery('SELECT * FROM notifications WHERE user_id = ? OR user_id IS NULL ORDER BY created_at DESC', [userId]);
}

async function getUnreadCount(userId) {
    const row = await getQuery('SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0', [userId]);
    return row ? row.count : 0;
}

async function markAsRead(id) {
    return runQuery('UPDATE notifications SET is_read = 1 WHERE id = ?', [id]);
}

async function markAllAsRead(userId) {
    return runQuery('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [userId]);
}

async function createNotification(data) {
    return runQuery(
        `INSERT INTO notifications (user_id, title, message, type, link)
         VALUES (?, ?, ?, ?, ?)`,
        [data.user_id || null, data.title, data.message, data.type, data.link]
    );
}

async function deleteNotification(id) {
    return runQuery('DELETE FROM notifications WHERE id = ?', [id]);
}

// ============================================================
// 13. دوال الإعدادات (Settings)
// ============================================================

async function getSetting(key) {
    const row = await getQuery('SELECT setting_value FROM settings WHERE setting_key = ?', [key]);
    return row ? row.setting_value : null;
}

async function getSettingsByCategory(category) {
    return allQuery('SELECT * FROM settings WHERE category = ?', [category]);
}

async function updateSetting(key, value) {
    return runQuery('UPDATE settings SET setting_value = ?, updated_at = CURRENT_TIMESTAMP WHERE setting_key = ?', [value, key]);
}

// ============================================================
// 14. دوال الجداول الإضافية (Governorates, Districts, Villages, Schools)
// ============================================================

async function getGovernorates() {
    return allQuery('SELECT * FROM governorates ORDER BY name');
}

async function getDistricts(governorateId = null) {
    let sql = 'SELECT * FROM districts';
    const params = [];
    if (governorateId) {
        sql += ' WHERE governorate_id = ?';
        params.push(governorateId);
    }
    sql += ' ORDER BY name';
    return allQuery(sql, params);
}

async function getVillages(districtId = null) {
    let sql = 'SELECT * FROM villages';
    const params = [];
    if (districtId) {
        sql += ' WHERE district_id = ?';
        params.push(districtId);
    }
    sql += ' ORDER BY name';
    return allQuery(sql, params);
}

async function getSchools() {
    return allQuery('SELECT * FROM schools ORDER BY name');
}

// ============================================================
// 15. دوال الإحصائيات (Dashboard)
// ============================================================

async function getAdvancedStats() {
    const stats = {};
    try {
        const total = getQuery('SELECT COUNT(*) as count FROM orphans WHERE is_archived = 0');
        stats.totalOrphans = total ? total.count : 0;
    } catch (e) { stats.totalOrphans = 0; }
    try {
        const internal = getQuery('SELECT COUNT(*) as count FROM orphans WHERE residence_type = "داخلي" AND is_archived = 0');
        stats.internalOrphans = internal ? internal.count : 0;
    } catch (e) { stats.internalOrphans = 0; }
    try {
        const external = getQuery('SELECT COUNT(*) as count FROM orphans WHERE residence_type = "خارجي" AND is_archived = 0');
        stats.externalOrphans = external ? external.count : 0;
    } catch (e) { stats.externalOrphans = 0; }
    try {
        const complete = getQuery('SELECT COUNT(*) as count FROM orphans WHERE file_status = "مكتمل" AND is_archived = 0');
        stats.completeFiles = complete ? complete.count : 0;
    } catch (e) { stats.completeFiles = 0; }
    try {
        const incomplete = getQuery('SELECT COUNT(*) as count FROM orphans WHERE file_status = "ناقص" AND is_archived = 0');
        stats.incompleteFiles = incomplete ? incomplete.count : 0;
    } catch (e) { stats.incompleteFiles = 0; }
    try {
        const graduates = getQuery('SELECT COUNT(*) as count FROM orphans WHERE orphan_status = "خريج" AND is_archived = 0');
        stats.graduates = graduates ? graduates.count : 0;
    } catch (e) { stats.graduates = 0; }
    try {
        const dismissed = getQuery('SELECT COUNT(*) as count FROM orphans WHERE orphan_status = "مفصول" AND is_archived = 0');
        stats.dismissed = dismissed ? dismissed.count : 0;
    } catch (e) { stats.dismissed = 0; }
    try {
        const dropouts = getQuery('SELECT COUNT(*) as count FROM orphans WHERE orphan_status = "منسحب" AND is_archived = 0');
        stats.dropouts = dropouts ? dropouts.count : 0;
    } catch (e) { stats.dropouts = 0; }
    try {
        const active = getQuery('SELECT COUNT(*) as count FROM sponsorships WHERE status = "نشطة"');
        stats.activeSponsorships = active ? active.count : 0;
    } catch (e) { stats.activeSponsorships = 0; }
    try {
        const paused = getQuery('SELECT COUNT(*) as count FROM sponsorships WHERE status = "موقفة"');
        stats.pausedSponsorships = paused ? paused.count : 0;
    } catch (e) { stats.pausedSponsorships = 0; }
    try {
        const newReg = getQuery('SELECT COUNT(*) as count FROM orphans WHERE strftime("%Y", admission_date) = strftime("%Y", "now")');
        stats.newRegistrations = newReg ? newReg.count : 0;
    } catch (e) { stats.newRegistrations = 0; }
    return stats;
}

async function getRecentActivities(limit = 8) {
    try {
        return allQuery('SELECT * FROM activities ORDER BY created_at DESC LIMIT ?', [limit]);
    } catch (e) {
        return [];
    }
}

async function getChartData() {
    try {
        const statuses = ['نشط', 'منقطع', 'منتهي'];
        const values = [];
        for (const status of statuses) {
            const row = getQuery('SELECT COUNT(*) as count FROM orphans WHERE orphan_status = ? AND is_archived = 0', [status]);
            values.push(row ? row.count : 0);
        }
        return { labels: statuses, values };
    } catch (e) {
        return { labels: ['نشط', 'منقطع', 'منتهي'], values: [0, 0, 0] };
    }
}

// ============================================================
// 16. تصدير جميع الدوال
// ============================================================

module.exports = {
    initDatabase,
    saveDatabase,
    runQuery,
    getQuery,
    allQuery,
    runTransaction,
    getUserByUsername,
    getUsers,
    createUser,
    updateUser,
    deleteUser,
    getOrphans,
    getOrphanById,
    createOrphan,
    updateOrphan,
    archiveOrphan,
    deleteOrphan,
    getFamilies,
    getFamilyById,
    createFamily,
    updateFamily,
    deleteFamily,
    getSponsors,
    createSponsor,
    updateSponsor,
    deleteSponsor,
    getSponsorships,
    createSponsorship,
    updateSponsorship,
    deleteSponsorship,
    getAidRecords,
    createAid,
    updateAid,
    deleteAid,
    getClothingRecords,
    createClothing,
    updateClothing,
    deleteClothing,
    getDocumentsByOrphan,
    createDocument,
    updateDocumentStatus,
    deleteDocument,
    getNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    createNotification,
    deleteNotification,
    getSetting,
    getSettingsByCategory,
    updateSetting,
    getGovernorates,
    getDistricts,
    getVillages,
    getSchools,
    getAdvancedStats,
    getRecentActivities,
    getChartData
};