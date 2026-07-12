// ============================================================
// server.js - خادم نظام الشوكاني (Express) - نسخة Render
// الإصدار: 2.1.1 (مع إصلاح مشكلة الجلسة)
// ============================================================

require('dotenv').config();
const express = require('express');
const path = require('path');
const session = require('express-session');
const bodyParser = require('body-parser');
const cors = require('cors');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const XLSX = require('xlsx');

// ============================================================
// 0. إعداد مسار قاعدة البيانات (لـ Render)
// ============================================================
const DB_DIR = process.env.DB_DIR || path.join(__dirname, 'database');
const DB_PATH = path.join(DB_DIR, 'alshawkani.db');

// التأكد من وجود مجلد database
if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
}

// تمرير مسار قاعدة البيانات إلى db.js عبر متغير بيئة
process.env.DB_PATH = DB_PATH;

console.log(`📁 مسار قاعدة البيانات: ${DB_PATH}`);

// ============================================================
// 1. إعدادات التطبيق
// ============================================================
const app = express();
const PORT = process.env.PORT || 3000;

// ============================================================
// 2. الميدلوير (Middleware)
// ============================================================
app.use(cors({ 
    origin: true, 
    credentials: true 
}));

app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/pages', express.static(path.join(__dirname, 'pages')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/backups', express.static(path.join(__dirname, 'backups')));

// ============================================================
// 3. إعداد الجلسات (Session) - تم إصلاحها
// ============================================================
app.use(session({
  secret: process.env.SESSION_SECRET || 'شوكاني_سري_آمن_جدا_2026',
  resave: false,
  saveUninitialized: false,
  cookie: { 
    secure: false,  // تم التعطيل لإصلاح مشكلة Render
    maxAge: 1000 * 60 * 60 * 24, // 24 ساعة
    sameSite: 'lax',
    httpOnly: true
  }
}));

// ============================================================
// 4. إعداد رفع الملفات (Multer)
// ============================================================
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, uuidv4() + ext);
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// ============================================================
// 5. دوال مساعدة
// ============================================================
const isAuthenticated = (req, res, next) => {
  if (req.session.user) return next();
  res.status(401).json({ error: 'غير مصرح' });
};

const isAdmin = (req, res, next) => {
  if (req.session.user && req.session.user.role_id === 1) return next();
  res.status(403).json({ error: 'صلاحيات مدير مطلوبة' });
};

async function logActivity(userId, action, tableName, recordId, oldValue, newValue, req) {
  try {
    const ip = req?.headers['x-forwarded-for'] || req?.socket?.remoteAddress || 'unknown';
    const userAgent = req?.headers['user-agent'] || 'unknown';
    const db = require('./database/db.js');
    await db.runQuery(
      `INSERT INTO activities (user_id, action, table_name, record_id, old_value, new_value, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, action, tableName, recordId, oldValue, newValue, ip, userAgent]
    );
  } catch (e) {
    console.error('❌ خطأ في تسجيل النشاط:', e);
  }
}

// دوال مساعدة لجلب البيانات القديمة
async function getOldUser(id) {
  const db = require('./database/db.js');
  return db.getQuery('SELECT * FROM users WHERE id = ?', [id]);
}
async function getOldSponsor(id) {
  const db = require('./database/db.js');
  return db.getQuery('SELECT * FROM sponsors WHERE id = ?', [id]);
}
async function getOldSponsorship(id) {
  const db = require('./database/db.js');
  return db.getQuery('SELECT * FROM sponsorships WHERE id = ?', [id]);
}
async function getOldAid(id) {
  const db = require('./database/db.js');
  return db.getQuery('SELECT * FROM aid WHERE id = ?', [id]);
}
async function getOldClothing(id) {
  const db = require('./database/db.js');
  return db.getQuery('SELECT * FROM clothing WHERE id = ?', [id]);
}
async function getOldDocument(id) {
  const db = require('./database/db.js');
  return db.getQuery('SELECT * FROM documents WHERE id = ?', [id]);
}
async function getOldNotification(id) {
  const db = require('./database/db.js');
  return db.getQuery('SELECT * FROM notifications WHERE id = ?', [id]);
}

// ============================================================
// 6. تهيئة قاعدة البيانات
// ============================================================
(async () => {
  try {
    const db = require('./database/db.js');
    await db.initDatabase();
    console.log('✅ قاعدة البيانات جاهزة');
  } catch (err) {
    console.error('❌ فشل تهيئة قاعدة البيانات:', err);
    process.exit(1);
  }
})();

// ============================================================
// 7. مسارات المصادقة (Auth)
// ============================================================
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'اسم المستخدم وكلمة المرور مطلوبان' });
  }
  try {
    const db = require('./database/db.js');
    const user = await db.getUserByUsername(username);
    if (!user) {
      await logActivity(null, 'تسجيل دخول فاشل', 'users', null, null, null, req);
      return res.status(401).json({ error: 'بيانات غير صحيحة' });
    }
    if (user.is_active === 0) {
      return res.status(401).json({ error: 'الحساب غير نشط' });
    }
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      await logActivity(user.id, 'تسجيل دخول فاشل', 'users', user.id, null, null, req);
      return res.status(401).json({ error: 'بيانات غير صحيحة' });
    }
    await db.runQuery('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?', [user.id]);
    req.session.user = {
      id: user.id,
      username: user.username,
      fullName: user.full_name,
      role_id: user.role_id
    };
    await logActivity(user.id, 'تسجيل دخول', 'users', user.id, null, null, req);
    res.json({ success: true, user: req.session.user });
  } catch (err) {
    console.error('❌ خطأ في تسجيل الدخول:', err);
    res.status(500).json({ error: 'خطأ في الخادم' });
  }
});

app.post('/api/logout', (req, res) => {
  const userId = req.session.user?.id;
  req.session.destroy(async (err) => {
    if (err) return res.status(500).json({ error: 'فشل تسجيل الخروج' });
    if (userId) {
      await logActivity(userId, 'تسجيل خروج', 'users', userId, null, null, req);
    }
    res.json({ success: true });
  });
});

app.get('/api/session', (req, res) => {
  if (req.session.user) {
    res.json({ loggedIn: true, ...req.session.user });
  } else {
    res.json({ loggedIn: false });
  }
});

// ============================================================
// 8. مسارات المستخدمين (Users)
// ============================================================
app.get('/api/users', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const users = await db.getUsers(req.query);
    res.json(users);
  } catch (err) {
    console.error('❌ خطأ في جلب المستخدمين:', err);
    res.status(500).json({ error: 'فشل جلب المستخدمين' });
  }
});

app.get('/api/roles', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const roles = await db.allQuery('SELECT * FROM roles ORDER BY id');
    res.json(roles);
  } catch (err) {
    console.error('❌ خطأ في جلب الأدوار:', err);
    res.status(500).json({ error: 'فشل جلب الأدوار' });
  }
});

app.post('/api/users', isAdmin, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const { username, password, fullName, email, phone, role_id, is_active } = req.body;
    if (!username || !password || !fullName || !role_id) {
      return res.status(400).json({ error: 'الحقول المطلوبة ناقصة' });
    }
    const result = await db.createUser({
      username, password, fullName, email, phone, role_id, is_active: is_active !== undefined ? is_active : 1
    });
    await logActivity(req.session.user.id, 'إضافة', 'users', result.lastID, null, JSON.stringify(req.body), req);
    res.json({ success: true, id: result.lastID });
  } catch (err) {
    console.error('❌ خطأ في إضافة مستخدم:', err);
    res.status(500).json({ error: 'فشل إضافة المستخدم' });
  }
});

app.put('/api/users/:id', isAdmin, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const oldUser = await getOldUser(req.params.id);
    const result = await db.updateUser(req.params.id, req.body);
    if (result.changes === 0) return res.status(404).json({ error: 'المستخدم غير موجود' });
    await logActivity(req.session.user.id, 'تعديل', 'users', req.params.id, JSON.stringify(oldUser), JSON.stringify(req.body), req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في تحديث المستخدم:', err);
    res.status(500).json({ error: 'فشل تحديث المستخدم' });
  }
});

app.delete('/api/users/:id', isAdmin, async (req, res) => {
  try {
    const db = require('./database/db.js');
    if (parseInt(req.params.id) === 1) {
      return res.status(403).json({ error: 'لا يمكن حذف المستخدم admin' });
    }
    const oldUser = await getOldUser(req.params.id);
    const result = await db.deleteUser(req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: 'المستخدم غير موجود' });
    await logActivity(req.session.user.id, 'حذف', 'users', req.params.id, JSON.stringify(oldUser), null, req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في حذف المستخدم:', err);
    res.status(500).json({ error: 'فشل حذف المستخدم' });
  }
});

// ============================================================
// 9. مسارات الأيتام (Orphans)
// ============================================================
app.get('/api/orphans', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const orphans = await db.getOrphans(req.query);
    res.json(orphans);
  } catch (err) {
    console.error('❌ خطأ في جلب الأيتام:', err);
    res.status(500).json({ error: 'فشل جلب الأيتام' });
  }
});

app.get('/api/orphans/:id', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const orphan = await db.getOrphanById(req.params.id);
    if (!orphan) return res.status(404).json({ error: 'اليتيم غير موجود' });
    res.json(orphan);
  } catch (err) {
    console.error('❌ خطأ في جلب اليتيم:', err);
    res.status(500).json({ error: 'فشل جلب اليتيم' });
  }
});

app.post('/api/orphans', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const result = await db.createOrphan(req.body);
    await logActivity(req.session.user.id, 'إضافة', 'orphans', result.lastID, null, JSON.stringify(req.body), req);
    res.json({ success: true, id: result.lastID });
  } catch (err) {
    console.error('❌ خطأ في إضافة يتيم:', err);
    res.status(500).json({ error: 'فشل إضافة اليتيم' });
  }
});

app.put('/api/orphans/:id', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const oldOrphan = await db.getOrphanById(req.params.id);
    const result = await db.updateOrphan(req.params.id, req.body);
    if (result.changes === 0) return res.status(404).json({ error: 'اليتيم غير موجود' });
    await logActivity(req.session.user.id, 'تعديل', 'orphans', req.params.id, JSON.stringify(oldOrphan), JSON.stringify(req.body), req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في تحديث اليتيم:', err);
    res.status(500).json({ error: 'فشل تحديث اليتيم' });
  }
});

app.delete('/api/orphans/:id/archive', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const oldOrphan = await db.getOrphanById(req.params.id);
    const result = await db.archiveOrphan(req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: 'اليتيم غير موجود' });
    await logActivity(req.session.user.id, 'أرشفة', 'orphans', req.params.id, JSON.stringify(oldOrphan), null, req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في أرشفة اليتيم:', err);
    res.status(500).json({ error: 'فشل أرشفة اليتيم' });
  }
});

app.delete('/api/orphans/:id', isAdmin, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const oldOrphan = await db.getOrphanById(req.params.id);
    const result = await db.deleteOrphan(req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: 'اليتيم غير موجود' });
    await logActivity(req.session.user.id, 'حذف نهائي', 'orphans', req.params.id, JSON.stringify(oldOrphan), null, req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في حذف اليتيم:', err);
    res.status(500).json({ error: 'فشل حذف اليتيم' });
  }
});

// ============================================================
// 10. مسارات الأسر (Families)
// ============================================================
app.get('/api/families', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const families = await db.getFamilies(req.query);
    res.json(families);
  } catch (err) {
    console.error('❌ خطأ في جلب الأسر:', err);
    res.status(500).json({ error: 'فشل جلب الأسر' });
  }
});

app.get('/api/families/:id', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const family = await db.getFamilyById(req.params.id);
    if (!family) return res.status(404).json({ error: 'الأسرة غير موجودة' });
    res.json(family);
  } catch (err) {
    console.error('❌ خطأ في جلب الأسرة:', err);
    res.status(500).json({ error: 'فشل جلب الأسرة' });
  }
});

app.post('/api/families', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const result = await db.createFamily(req.body);
    await logActivity(req.session.user.id, 'إضافة', 'families', result.lastID, null, JSON.stringify(req.body), req);
    res.json({ success: true, id: result.lastID });
  } catch (err) {
    console.error('❌ خطأ في إضافة أسرة:', err);
    res.status(500).json({ error: 'فشل إضافة الأسرة' });
  }
});

app.put('/api/families/:id', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const oldFamily = await db.getFamilyById(req.params.id);
    const result = await db.updateFamily(req.params.id, req.body);
    if (result.changes === 0) return res.status(404).json({ error: 'الأسرة غير موجودة' });
    await logActivity(req.session.user.id, 'تعديل', 'families', req.params.id, JSON.stringify(oldFamily), JSON.stringify(req.body), req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في تحديث الأسرة:', err);
    res.status(500).json({ error: 'فشل تحديث الأسرة' });
  }
});

app.delete('/api/families/:id', isAdmin, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const oldFamily = await db.getFamilyById(req.params.id);
    const result = await db.deleteFamily(req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: 'الأسرة غير موجودة' });
    await logActivity(req.session.user.id, 'حذف', 'families', req.params.id, JSON.stringify(oldFamily), null, req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في حذف الأسرة:', err);
    res.status(500).json({ error: 'فشل حذف الأسرة' });
  }
});

// ============================================================
// 11. مسارات الجهات الداعمة (Sponsors)
// ============================================================
app.get('/api/sponsors', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const sponsors = await db.getSponsors(req.query);
    res.json(sponsors);
  } catch (err) {
    console.error('❌ خطأ في جلب الجهات الداعمة:', err);
    res.status(500).json({ error: 'فشل جلب الجهات الداعمة' });
  }
});

app.post('/api/sponsors', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const result = await db.createSponsor(req.body);
    await logActivity(req.session.user.id, 'إضافة', 'sponsors', result.lastID, null, JSON.stringify(req.body), req);
    res.json({ success: true, id: result.lastID });
  } catch (err) {
    console.error('❌ خطأ في إضافة جهة داعمة:', err);
    res.status(500).json({ error: 'فشل إضافة الجهة الداعمة' });
  }
});

app.put('/api/sponsors/:id', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const oldSponsor = await getOldSponsor(req.params.id);
    const result = await db.updateSponsor(req.params.id, req.body);
    if (result.changes === 0) return res.status(404).json({ error: 'الجهة غير موجودة' });
    await logActivity(req.session.user.id, 'تعديل', 'sponsors', req.params.id, JSON.stringify(oldSponsor), JSON.stringify(req.body), req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في تحديث الجهة الداعمة:', err);
    res.status(500).json({ error: 'فشل تحديث الجهة الداعمة' });
  }
});

app.delete('/api/sponsors/:id', isAdmin, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const oldSponsor = await getOldSponsor(req.params.id);
    const result = await db.deleteSponsor(req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: 'الجهة غير موجودة' });
    await logActivity(req.session.user.id, 'حذف', 'sponsors', req.params.id, JSON.stringify(oldSponsor), null, req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في حذف الجهة الداعمة:', err);
    res.status(500).json({ error: 'فشل حذف الجهة الداعمة' });
  }
});

// ============================================================
// 12. مسارات الكفالات (Sponsorships)
// ============================================================
app.get('/api/sponsorships', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const sponsorships = await db.getSponsorships(req.query);
    res.json(sponsorships);
  } catch (err) {
    console.error('❌ خطأ في جلب الكفالات:', err);
    res.status(500).json({ error: 'فشل جلب الكفالات' });
  }
});

app.post('/api/sponsorships', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const result = await db.createSponsorship(req.body);
    await logActivity(req.session.user.id, 'إضافة', 'sponsorships', result.lastID, null, JSON.stringify(req.body), req);
    res.json({ success: true, id: result.lastID });
  } catch (err) {
    console.error('❌ خطأ في إضافة كفالة:', err);
    res.status(500).json({ error: 'فشل إضافة الكفالة' });
  }
});

app.put('/api/sponsorships/:id', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const oldSponsorship = await getOldSponsorship(req.params.id);
    const result = await db.updateSponsorship(req.params.id, req.body);
    if (result.changes === 0) return res.status(404).json({ error: 'الكفالة غير موجودة' });
    await logActivity(req.session.user.id, 'تعديل', 'sponsorships', req.params.id, JSON.stringify(oldSponsorship), JSON.stringify(req.body), req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في تحديث الكفالة:', err);
    res.status(500).json({ error: 'فشل تحديث الكفالة' });
  }
});

app.delete('/api/sponsorships/:id', isAdmin, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const oldSponsorship = await getOldSponsorship(req.params.id);
    const result = await db.deleteSponsorship(req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: 'الكفالة غير موجودة' });
    await logActivity(req.session.user.id, 'حذف', 'sponsorships', req.params.id, JSON.stringify(oldSponsorship), null, req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في حذف الكفالة:', err);
    res.status(500).json({ error: 'فشل حذف الكفالة' });
  }
});

// ============================================================
// 13. مسارات المدفوعات (Payments)
// ============================================================
app.get('/api/payments/:sponsorshipId', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const payments = await db.allQuery('SELECT * FROM payments WHERE sponsorship_id = ? ORDER BY payment_date DESC', [req.params.sponsorshipId]);
    res.json(payments);
  } catch (err) {
    console.error('❌ خطأ في جلب المدفوعات:', err);
    res.status(500).json({ error: 'فشل جلب المدفوعات' });
  }
});

// ============================================================
// 14. مسارات المساعدات (Aid)
// ============================================================
app.get('/api/aid', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const aid = await db.getAidRecords(req.query);
    res.json(aid);
  } catch (err) {
    console.error('❌ خطأ في جلب المساعدات:', err);
    res.status(500).json({ error: 'فشل جلب المساعدات' });
  }
});

app.get('/api/aid-types', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const aidTypes = await db.allQuery('SELECT * FROM aid_types ORDER BY name');
    res.json(aidTypes);
  } catch (err) {
    console.error('❌ خطأ في جلب أنواع المساعدات:', err);
    res.status(500).json({ error: 'فشل جلب أنواع المساعدات' });
  }
});

app.post('/api/aid', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const result = await db.createAid(req.body);
    await logActivity(req.session.user.id, 'إضافة', 'aid', result.lastID, null, JSON.stringify(req.body), req);
    res.json({ success: true, id: result.lastID });
  } catch (err) {
    console.error('❌ خطأ في إضافة مساعدة:', err);
    res.status(500).json({ error: 'فشل إضافة المساعدة' });
  }
});

app.put('/api/aid/:id', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const oldAid = await getOldAid(req.params.id);
    const result = await db.updateAid(req.params.id, req.body);
    if (result.changes === 0) return res.status(404).json({ error: 'المساعدة غير موجودة' });
    await logActivity(req.session.user.id, 'تعديل', 'aid', req.params.id, JSON.stringify(oldAid), JSON.stringify(req.body), req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في تحديث المساعدة:', err);
    res.status(500).json({ error: 'فشل تحديث المساعدة' });
  }
});

app.delete('/api/aid/:id', isAdmin, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const oldAid = await getOldAid(req.params.id);
    const result = await db.deleteAid(req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: 'المساعدة غير موجودة' });
    await logActivity(req.session.user.id, 'حذف', 'aid', req.params.id, JSON.stringify(oldAid), null, req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في حذف المساعدة:', err);
    res.status(500).json({ error: 'فشل حذف المساعدة' });
  }
});

// ============================================================
// 15. مسارات الكسوة (Clothing)
// ============================================================
app.get('/api/clothing', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const clothing = await db.getClothingRecords(req.query);
    res.json(clothing);
  } catch (err) {
    console.error('❌ خطأ في جلب الكسوة:', err);
    res.status(500).json({ error: 'فشل جلب الكسوة' });
  }
});

app.post('/api/clothing', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const result = await db.createClothing(req.body);
    await logActivity(req.session.user.id, 'إضافة', 'clothing', result.lastID, null, JSON.stringify(req.body), req);
    res.json({ success: true, id: result.lastID });
  } catch (err) {
    console.error('❌ خطأ في إضافة كسوة:', err);
    res.status(500).json({ error: 'فشل إضافة الكسوة' });
  }
});

app.put('/api/clothing/:id', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const oldClothing = await getOldClothing(req.params.id);
    const result = await db.updateClothing(req.params.id, req.body);
    if (result.changes === 0) return res.status(404).json({ error: 'سجل الكسوة غير موجود' });
    await logActivity(req.session.user.id, 'تعديل', 'clothing', req.params.id, JSON.stringify(oldClothing), JSON.stringify(req.body), req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في تحديث الكسوة:', err);
    res.status(500).json({ error: 'فشل تحديث الكسوة' });
  }
});

app.delete('/api/clothing/:id', isAdmin, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const oldClothing = await getOldClothing(req.params.id);
    const result = await db.deleteClothing(req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: 'سجل الكسوة غير موجود' });
    await logActivity(req.session.user.id, 'حذف', 'clothing', req.params.id, JSON.stringify(oldClothing), null, req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في حذف الكسوة:', err);
    res.status(500).json({ error: 'فشل حذف الكسوة' });
  }
});

// ============================================================
// 16. مسارات الوثائق (Documents)
// ============================================================
app.get('/api/documents/:orphanId', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const docs = await db.getDocumentsByOrphan(req.params.orphanId);
    res.json(docs);
  } catch (err) {
    console.error('❌ خطأ في جلب الوثائق:', err);
    res.status(500).json({ error: 'فشل جلب الوثائق' });
  }
});

app.post('/api/documents', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const result = await db.createDocument(req.body);
    await logActivity(req.session.user.id, 'إضافة', 'documents', result.lastID, null, JSON.stringify(req.body), req);
    res.json({ success: true, id: result.lastID });
  } catch (err) {
    console.error('❌ خطأ في إضافة وثيقة:', err);
    res.status(500).json({ error: 'فشل إضافة الوثيقة' });
  }
});

app.put('/api/documents/:id/status', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const { status } = req.body;
    if (!status) return res.status(400).json({ error: 'الحالة مطلوبة' });
    const oldDoc = await getOldDocument(req.params.id);
    const result = await db.updateDocumentStatus(req.params.id, status);
    if (result.changes === 0) return res.status(404).json({ error: 'الوثيقة غير موجودة' });
    await logActivity(req.session.user.id, 'تعديل', 'documents', req.params.id, JSON.stringify(oldDoc), JSON.stringify({ status }), req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في تحديث حالة الوثيقة:', err);
    res.status(500).json({ error: 'فشل تحديث حالة الوثيقة' });
  }
});

app.delete('/api/documents/:id', isAdmin, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const oldDoc = await getOldDocument(req.params.id);
    const result = await db.deleteDocument(req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: 'الوثيقة غير موجودة' });
    await logActivity(req.session.user.id, 'حذف', 'documents', req.params.id, JSON.stringify(oldDoc), null, req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في حذف الوثيقة:', err);
    res.status(500).json({ error: 'فشل حذف الوثيقة' });
  }
});

// ============================================================
// 17. مسارات التنبيهات (Notifications)
// ============================================================
app.get('/api/notifications', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const notifs = await db.getNotifications(req.session.user.id);
    res.json(notifs);
  } catch (err) {
    console.error('❌ خطأ في جلب التنبيهات:', err);
    res.status(500).json({ error: 'فشل جلب التنبيهات' });
  }
});

app.get('/api/notifications/unread-count', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const count = await db.getUnreadCount(req.session.user.id);
    res.json({ count });
  } catch (err) {
    console.error('❌ خطأ في جلب عدد التنبيهات غير المقروءة:', err);
    res.status(500).json({ error: 'فشل جلب العدد' });
  }
});

app.post('/api/notifications/:id/read', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const result = await db.markAsRead(req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: 'التنبيه غير موجود' });
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في تحديد التنبيه كمقروء:', err);
    res.status(500).json({ error: 'فشل تحديد التنبيه كمقروء' });
  }
});

app.post('/api/notifications/mark-all-read', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    await db.markAllAsRead(req.session.user.id);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في تحديد الكل كمقروء:', err);
    res.status(500).json({ error: 'فشل تحديد الكل كمقروء' });
  }
});

app.post('/api/notifications', isAdmin, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const result = await db.createNotification(req.body);
    await logActivity(req.session.user.id, 'إضافة', 'notifications', result.lastID, null, JSON.stringify(req.body), req);
    res.json({ success: true, id: result.lastID });
  } catch (err) {
    console.error('❌ خطأ في إضافة تنبيه:', err);
    res.status(500).json({ error: 'فشل إضافة التنبيه' });
  }
});

app.delete('/api/notifications/:id', isAdmin, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const oldNotif = await getOldNotification(req.params.id);
    const result = await db.deleteNotification(req.params.id);
    if (result.changes === 0) return res.status(404).json({ error: 'التنبيه غير موجود' });
    await logActivity(req.session.user.id, 'حذف', 'notifications', req.params.id, JSON.stringify(oldNotif), null, req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في حذف التنبيه:', err);
    res.status(500).json({ error: 'فشل حذف التنبيه' });
  }
});

// ============================================================
// 18. مسارات الإعدادات (Settings)
// ============================================================
app.get('/api/settings', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const settings = await db.getSettingsByCategory(req.query.category || 'عام');
    res.json(settings);
  } catch (err) {
    console.error('❌ خطأ في جلب الإعدادات:', err);
    res.status(500).json({ error: 'فشل جلب الإعدادات' });
  }
});

app.put('/api/settings/:key', isAdmin, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const { value } = req.body;
    if (value === undefined) return res.status(400).json({ error: 'القيمة مطلوبة' });
    const oldSetting = await db.getSetting(req.params.key);
    const result = await db.updateSetting(req.params.key, value);
    if (result.changes === 0) return res.status(404).json({ error: 'الإعداد غير موجود' });
    await logActivity(req.session.user.id, 'تعديل', 'settings', null, JSON.stringify({ [req.params.key]: oldSetting }), JSON.stringify({ [req.params.key]: value }), req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في تحديث الإعداد:', err);
    res.status(500).json({ error: 'فشل تحديث الإعداد' });
  }
});

// ============================================================
// 19. مسارات البيانات الجغرافية
// ============================================================
app.get('/api/governorates', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const governorates = await db.getGovernorates();
    res.json(governorates);
  } catch (err) {
    console.error('❌ خطأ في جلب المحافظات:', err);
    res.status(500).json({ error: 'فشل جلب المحافظات' });
  }
});

app.get('/api/districts', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const districts = await db.getDistricts(req.query.governorate_id);
    res.json(districts);
  } catch (err) {
    console.error('❌ خطأ في جلب المديريات:', err);
    res.status(500).json({ error: 'فشل جلب المديريات' });
  }
});

app.get('/api/villages', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const villages = await db.getVillages(req.query.district_id);
    res.json(villages);
  } catch (err) {
    console.error('❌ خطأ في جلب القرى:', err);
    res.status(500).json({ error: 'فشل جلب القرى' });
  }
});

app.get('/api/schools', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const schools = await db.getSchools();
    res.json(schools);
  } catch (err) {
    console.error('❌ خطأ في جلب المدارس:', err);
    res.status(500).json({ error: 'فشل جلب المدارس' });
  }
});

// ============================================================
// 20. مسارات الإحصائيات والنشاطات (Dashboard)
// ============================================================
app.get('/api/advanced-stats', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const stats = await db.getAdvancedStats();
    res.json(stats);
  } catch (err) {
    console.error('❌ خطأ في جلب الإحصائيات:', err);
    res.status(500).json({ error: 'فشل جلب الإحصائيات' });
  }
});

app.get('/api/activities/recent', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const limit = parseInt(req.query.limit) || 8;
    const activities = await db.getRecentActivities(limit);
    res.json(activities);
  } catch (err) {
    console.error('❌ خطأ في جلب النشاطات:', err);
    res.status(500).json({ error: 'فشل جلب النشاطات' });
  }
});

app.get('/api/chart-data', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const data = await db.getChartData();
    res.json(data);
  } catch (err) {
    console.error('❌ خطأ في جلب بيانات المخطط:', err);
    res.status(500).json({ error: 'فشل جلب بيانات المخطط' });
  }
});

// ============================================================
// 21. مسارات النسخ الاحتياطي (Backups)
// ============================================================
app.get('/api/backups', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const backups = await db.allQuery('SELECT * FROM backups ORDER BY created_at DESC');
    res.json(backups);
  } catch (err) {
    console.error('❌ خطأ في جلب النسخ الاحتياطية:', err);
    res.status(500).json({ error: 'فشل جلب النسخ الاحتياطية' });
  }
});

app.post('/api/backups/create', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const backupDir = path.join(__dirname, 'backups');
    if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `backup-${timestamp}.db`;
    const filePath = path.join(backupDir, fileName);

    const dbPath = DB_PATH;
    if (fs.existsSync(dbPath)) {
      fs.copyFileSync(dbPath, filePath);
    } else {
      db.saveDatabase();
      fs.copyFileSync(dbPath, filePath);
    }

    const stats = fs.statSync(filePath);
    await db.runQuery(
      `INSERT INTO backups (file_name, file_path, file_size, backup_type, created_by)
       VALUES (?, ?, ?, ?, ?)`,
      [fileName, filePath, stats.size, 'يدوي', req.session.user.id]
    );

    await logActivity(req.session.user.id, 'إضافة', 'backups', null, null, JSON.stringify({ fileName }), req);
    res.json({ success: true, fileName });
  } catch (err) {
    console.error('❌ خطأ في إنشاء النسخة الاحتياطية:', err);
    res.status(500).json({ error: 'فشل إنشاء النسخة الاحتياطية' });
  }
});

app.get('/api/backups/download/:id', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const backup = await db.getQuery('SELECT * FROM backups WHERE id = ?', [req.params.id]);
    if (!backup) return res.status(404).json({ error: 'النسخة غير موجودة' });
    if (!fs.existsSync(backup.file_path)) {
      return res.status(404).json({ error: 'الملف غير موجود' });
    }
    res.download(backup.file_path, backup.file_name);
  } catch (err) {
    console.error('❌ خطأ في تحميل النسخة الاحتياطية:', err);
    res.status(500).json({ error: 'فشل تحميل النسخة الاحتياطية' });
  }
});

app.post('/api/backups/restore/:id', isAdmin, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const backup = await db.getQuery('SELECT * FROM backups WHERE id = ?', [req.params.id]);
    if (!backup) return res.status(404).json({ error: 'النسخة غير موجودة' });
    if (!fs.existsSync(backup.file_path)) {
      return res.status(404).json({ error: 'الملف غير موجود' });
    }

    const dbPath = DB_PATH;
    const backupCurrent = path.join(path.dirname(dbPath), 'alshawkani_backup_current.db');
    if (fs.existsSync(dbPath)) {
      fs.copyFileSync(dbPath, backupCurrent);
    }
    fs.copyFileSync(backup.file_path, dbPath);

    await logActivity(req.session.user.id, 'استعادة', 'backups', req.params.id, null, JSON.stringify({ restored: backup.file_name }), req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في استعادة النسخة الاحتياطية:', err);
    res.status(500).json({ error: 'فشل استعادة النسخة الاحتياطية' });
  }
});

app.delete('/api/backups/:id', isAdmin, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const backup = await db.getQuery('SELECT * FROM backups WHERE id = ?', [req.params.id]);
    if (!backup) return res.status(404).json({ error: 'النسخة غير موجودة' });
    if (fs.existsSync(backup.file_path)) {
      fs.unlinkSync(backup.file_path);
    }
    await db.runQuery('DELETE FROM backups WHERE id = ?', [req.params.id]);
    await logActivity(req.session.user.id, 'حذف', 'backups', req.params.id, JSON.stringify(backup), null, req);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في حذف النسخة الاحتياطية:', err);
    res.status(500).json({ error: 'فشل حذف النسخة الاحتياطية' });
  }
});

// ============================================================
// 22. مسارات رفع الملفات (Uploads)
// ============================================================
app.post('/api/upload', isAuthenticated, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'لم يتم رفع أي ملف' });
    const filePath = `/uploads/${req.file.filename}`;
    res.json({ success: true, filePath, fileName: req.file.filename });
  } catch (err) {
    console.error('❌ خطأ في رفع الملف:', err);
    res.status(500).json({ error: 'فشل رفع الملف' });
  }
});

app.post('/api/upload-logo', isAdmin, upload.single('logo'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'لم يتم رفع أي ملف' });
    const filePath = `/uploads/${req.file.filename}`;
    const db = require('./database/db.js');
    await db.updateSetting('logo_path', filePath);
    await logActivity(req.session.user.id, 'تعديل', 'settings', null, null, JSON.stringify({ logo_path: filePath }), req);
    res.json({ success: true, path: filePath });
  } catch (err) {
    console.error('❌ خطأ في رفع الشعار:', err);
    res.status(500).json({ error: 'فشل رفع الشعار' });
  }
});

app.get('/api/logo', isAuthenticated, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const logoPath = await db.getSetting('logo_path');
    if (logoPath) {
      const fullPath = path.join(__dirname, 'public', logoPath);
      if (fs.existsSync(fullPath)) {
        return res.json({ exists: true, path: logoPath });
      }
    }
    res.json({ exists: false });
  } catch (err) {
    console.error('❌ خطأ في جلب الشعار:', err);
    res.status(500).json({ error: 'فشل جلب الشعار' });
  }
});

app.delete('/api/logo', isAdmin, async (req, res) => {
  try {
    const db = require('./database/db.js');
    const logoPath = await db.getSetting('logo_path');
    if (logoPath) {
      const fullPath = path.join(__dirname, 'public', logoPath);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
      await db.updateSetting('logo_path', '');
      await logActivity(req.session.user.id, 'حذف', 'settings', null, null, JSON.stringify({ logo_path: 'تم الحذف' }), req);
    }
    res.json({ success: true });
  } catch (err) {
    console.error('❌ خطأ في حذف الشعار:', err);
    res.status(500).json({ error: 'فشل حذف الشعار' });
  }
});

// ============================================================
// 23. مسارات الاستيراد (Import Excel)
// ============================================================
app.post('/api/import-excel', isAuthenticated, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'لم يتم رفع ملف' });
    const type = req.body.type;
    if (!type) return res.status(400).json({ error: 'نوع البيانات مطلوب' });

    const workbook = XLSX.readFile(req.file.path);
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet);

    let imported = 0;
    let errors = [];
    const db = require('./database/db.js');

    if (type === 'orphans') {
      for (const row of rows) {
        try {
          const data = {
            full_name: row['الاسم الكامل'] || row['full_name'],
            gender: row['الجنس'] || row['gender'],
            birth_date: row['تاريخ الميلاد'] || row['birth_date'],
            family_id: row['الأسرة'] || row['family_id'],
          };
          if (data.full_name && data.gender && data.birth_date) {
            await db.createOrphan(data);
            imported++;
          } else {
            errors.push(`صف ${rows.indexOf(row)+2}: بيانات ناقصة`);
          }
        } catch (err) {
          errors.push(`صف ${rows.indexOf(row)+2}: ${err.message}`);
        }
      }
    } else if (type === 'families') {
      for (const row of rows) {
        try {
          const data = {
            family_name: row['اسم الأسرة'] || row['family_name'],
            guardian_name: row['ولي الأمر'] || row['guardian_name'],
            guardian_phone: row['الهاتف'] || row['guardian_phone'],
          };
          if (data.family_name && data.guardian_name) {
            await db.createFamily(data);
            imported++;
          } else {
            errors.push(`صف ${rows.indexOf(row)+2}: بيانات ناقصة`);
          }
        } catch (err) {
          errors.push(`صف ${rows.indexOf(row)+2}: ${err.message}`);
        }
      }
    } else {
      errors.push('نوع البيانات غير مدعوم');
    }

    fs.unlinkSync(req.file.path);

    await logActivity(req.session.user.id, 'تصدير', 'import', null, null, JSON.stringify({ type, imported, errors }), req);
    res.json({
      success: true,
      imported,
      errors,
      message: `تم استيراد ${imported} سجل بنجاح${errors.length ? `، ${errors.length} خطأ` : ''}`
    });
  } catch (err) {
    console.error('❌ خطأ في استيراد Excel:', err);
    res.status(500).json({ error: 'فشل الاستيراد' });
  }
});

// ============================================================
// 24. مسار حجم قاعدة البيانات
// ============================================================
app.get('/api/db-size', isAuthenticated, async (req, res) => {
  try {
    const dbPath = DB_PATH;
    if (fs.existsSync(dbPath)) {
      const stats = fs.statSync(dbPath);
      const size = (stats.size / (1024 * 1024)).toFixed(2) + ' MB';
      res.json({ size });
    } else {
      res.json({ size: 'غير متاح' });
    }
  } catch (err) {
    console.error('❌ خطأ في جلب حجم قاعدة البيانات:', err);
    res.status(500).json({ error: 'فشل جلب حجم قاعدة البيانات' });
  }
});

// ============================================================
// 25. مسارات الصفحات (Frontend)
// ============================================================
app.get('/', (req, res) => {
  if (req.session.user) {
    res.redirect('/dashboard');
  } else {
    res.sendFile(path.join(__dirname, 'pages', 'login.html'));
  }
});

app.get('/dashboard', isAuthenticated, (req, res) => {
  res.sendFile(path.join(__dirname, 'pages', 'dashboard.html'));
});

// جميع صفحات HTML
const pages = [
  'aid', 'backups', 'clothing', 'documents', 'families',
  'import-excel', 'logs', 'notifications', 'orphan-form',
  'orphan-print', 'orphans', 'reports', 'settings',
  'sponsors', 'sponsorships', 'users',
  'data-viewer'
];
pages.forEach(page => {
  app.get(`/${page}`, isAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, 'pages', `${page}.html`));
  });
});

// ============================================================
// 26. معالجة الأخطاء (Error Handling)
// ============================================================
app.use((err, req, res, next) => {
  console.error('❌ خطأ في الخادم:', err);
  res.status(500).json({ error: 'حدث خطأ في الخادم' });
});

// ============================================================
// 27. تشغيل الخادم
// ============================================================
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🟢 خادم الشوكاني يعمل على http://localhost:${PORT}`);
  console.log(`📱 للدخول من المتصفح: http://127.0.0.1:${PORT}`);
  console.log(`🔑 اسم المستخدم: admin | كلمة المرور: 123456`);
  console.log(`📊 صفحة عرض البيانات: http://localhost:${PORT}/data-viewer`);
  console.log(`📁 مسار قاعدة البيانات: ${DB_PATH}`);
});