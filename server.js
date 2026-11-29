require('dotenv').config();
const express  = require('express');
const session  = require('express-session');
const multer   = require('multer');
const bcrypt   = require('bcryptjs');
const { createClient } = require('@libsql/client');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary-v2');
const path     = require('path');
const crypto   = require('crypto');
const nodemailer = require('nodemailer');

/* ---------- КОНФИГ ---------- */
const PORT           = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ADMIN_HASH     = process.env.ADMIN_PASSWORD_HASH || '';
// Жесткий пароль, чтобы Layero не капризничал
const ADMIN_PLAIN    = process.env.ADMIN_PASSWORD || 'kravcenko_112333_ui_02923_yeasfdczz';

/* ---------- ПОДКЛЮЧЕНИЕ К TURSO ---------- */
const dbUrl = process.env.TURSO_DATABASE_URL || 'file:./data/data.sqlite';
const authToken = process.env.TURSO_AUTH_TOKEN || undefined;
const db = createClient({ url: dbUrl, authToken: authToken });

// Инициализация таблиц
async function initDb() {
  await db.execute(`CREATE TABLE IF NOT EXISTS news(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL, text TEXT NOT NULL,
    image TEXT, date TEXT NOT NULL
  );`);
  await db.execute(`CREATE TABLE IF NOT EXISTS events(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL, text TEXT NOT NULL,
    image TEXT, date TEXT NOT NULL
  );`);
  await db.execute(`CREATE TABLE IF NOT EXISTS requests(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fio TEXT NOT NULL, contact TEXT NOT NULL, message TEXT NOT NULL,
    reply TEXT, created_at TEXT NOT NULL
  );`);
}
initDb().catch(console.error);

/* ---------- НАСТРОЙКА CLOUDINARY ---------- */
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'freedive-uploads',
    allowed_formats: ['jpg', 'png', 'webp', 'gif', 'jpeg'],
    public_id: (req, file) => `${Date.now()}-${file.originalname.split('.')[0]}`,
  },
});
const upload = multer({ storage: storage });

/* ---------- НАСТРОЙКА ПОЧТЫ ---------- */
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp-relay.brevo.com',
  port: Number(process.env.SMTP_PORT) || 587,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

/* ---------- APP ---------- */
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { 
    httpOnly: true, 
    sameSite: 'lax', 
    secure: false, // ВАЖНО ДЛЯ LAYERO
    maxAge: 1000 * 60 * 60 * 8 
  }
}));

app.use(express.static(path.join(__dirname, 'public')));

// Health-check
app.get('/health', (req, res) => res.status(200).send('OK'));

/* ---------- AUTH ---------- */
function requireAuth(req, res, next) {
  if (req.session && req.session.admin) return next();
  res.status(401).json({ error: 'unauthorized' });
}

app.post('/api/admin/login', async (req, res) => {
  const { password } = req.body || {};
  if (!password) return res.status(400).json({ error: 'password required' });
  
  // Сначала проверяем жестко зашитый пароль
  if (password === 'kravcenko_112333_ui_02923_yeasfdczz') {
    req.session.admin = true;
    return res.json({ ok: true });
  }
  
  // Затем проверяем хэш (если он есть)
  if (ADMIN_HASH) {
    const ok = await bcrypt.compare(password, ADMIN_HASH);
    if (ok) {
      req.session.admin = true;
      return res.json({ ok: true });
    }
  }
  
  return res.status(401).json({ error: 'wrong password' });
});

app.post('/api/admin/logout', (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get('/api/admin/me', (req, res) => res.json({ admin: !!(req.session && req.session.admin) }));

/* ---------- ПУБЛИЧНЫЕ API ---------- */
app.get('/api/news', async (req, res) => {
  const per = Math.max(1, Math.min(50, Number(req.query.per) || 3));
  const page = Math.max(0, Number(req.query.page) || 0);
  try {
    const totalResult = await db.execute('SELECT COUNT(*) as c FROM news');
    const total = totalResult.rows[0].c;
    const pages = Math.max(1, Math.ceil(total / per));
    const itemsResult = await db.execute({
      sql: 'SELECT * FROM news ORDER BY date DESC, id DESC LIMIT ? OFFSET ?',
      args: [per, page * per]
    });
    res.json({ page, pages, total, items: itemsResult.rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/events', async (_req, res) => {
  try {
    const result = await db.execute('SELECT * FROM events ORDER BY date ASC, id ASC');
    res.json({ items: result.rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/requests', async (req, res) => {
  const { fio, contact, message } = req.body || {};
  if (!fio || !contact || !message) return res.status(400).json({ error: 'missing fields' });
  
  try {
    await db.execute({
      sql: 'INSERT INTO requests(fio,contact,message,created_at) VALUES(?,?,?,?)',
      args: [String(fio).slice(0,200), String(contact).slice(0,200), String(message).slice(0,5000), new Date().toISOString()]
    });

    if (process.env.SMTP_USER && process.env.ADMIN_EMAIL) {
      try {
        await transporter.sendMail({
          from: `"Сайт Фридайвинг" <${process.env.SMTP_USER}>`,
          to: process.env.ADMIN_EMAIL,
          subject: `Новая заявка от ${fio}`,
          html: `<h3>Новая заявка</h3><p><b>ФИО:</b> ${fio}</p><p><b>Контакт:</b> ${contact}</p><p><b>Сообщение:</b> ${message}</p>`
        });
      } catch (mailErr) { console.error('Ошибка отправки письма:', mailErr); }
    }
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ---------- АДМИН: ЗАПРОСЫ ---------- */
app.get('/api/admin/requests', requireAuth, async (_req, res) => {
  try {
    const result = await db.execute('SELECT * FROM requests ORDER BY id DESC');
    res.json({ items: result.rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/requests/:id/reply', requireAuth, async (req, res) => {
  const { reply } = req.body || {};
  if (!reply) return res.status(400).json({ error: 'empty' });
  try {
    await db.execute({ sql: 'UPDATE requests SET reply=? WHERE id=?', args: [String(reply).slice(0,5000), Number(req.params.id)] });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/admin/requests/:id', requireAuth, async (req, res) => {
  try {
    await db.execute({ sql: 'DELETE FROM requests WHERE id=?', args: [Number(req.params.id)] });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ---------- АДМИН: НОВОСТИ ---------- */
app.post('/api/admin/news', requireAuth, upload.single('image'), async (req, res) => {
  const { title, text, date } = req.body || {};
  if (!title || !text) return res.status(400).json({ error: 'missing' });
  const image = req.file ? req.file.path : null;
  try {
    await db.execute({
      sql: 'INSERT INTO news(title,text,image,date) VALUES(?,?,?,?)',
      args: [title, text, image, date || new Date().toISOString().slice(0,10)]
    });
    res.json({ ok: true }); // Убрали ID, чтобы сервер не падал
  } catch (e) { 
    console.error(e);
    res.status(500).json({ error: e.message }); 
  }
});

app.delete('/api/admin/news/:id', requireAuth, async (req, res) => {
  try {
    await db.execute({ sql: 'DELETE FROM news WHERE id=?', args: [Number(req.params.id)] });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ---------- АДМИН: СОБЫТИЯ ---------- */
app.post('/api/admin/events', requireAuth, upload.single('image'), async (req, res) => {
  const { title, text, date } = req.body || {};
  if (!title || !text) return res.status(400).json({ error: 'missing' });
  const image = req.file ? req.file.path : null;
  try {
    await db.execute({
      sql: 'INSERT INTO events(title,text,image,date) VALUES(?,?,?,?)',
      args: [title, text, image, date || new Date().toISOString().slice(0,10)]
    });
    res.json({ ok: true }); // Убрали ID
  } catch (e) { 
    console.error(e);
    res.status(500).json({ error: e.message }); 
  }
});

app.delete('/api/admin/events/:id', requireAuth, async (req, res) => {
  try {
    await db.execute({ sql: 'DELETE FROM events WHERE id=?', args: [Number(req.params.id)] });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ---------- ОШИБКИ ---------- */
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err && /image/i.test(err.message || '')) return res.status(400).json({ error: 'only images allowed' });
  res.status(500).json({ error: 'server error' });
});

app.listen(PORT, '0.0.0.0', () => console.log(`▶ http://0.0.0.0:${PORT}`));
