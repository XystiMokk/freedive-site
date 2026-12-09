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

const PORT           = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ADMIN_HASH     = process.env.ADMIN_PASSWORD_HASH || '';
const ADMIN_PLAIN    = process.env.ADMIN_PASSWORD || 'kravcenko_112333_ui_02923_yeasfdczz';

const dbUrl = process.env.TURSO_DATABASE_URL || 'file:./data/data.sqlite';
const authToken = process.env.TURSO_AUTH_TOKEN || undefined;
const db = createClient({ url: dbUrl, authToken: authToken });

async function initDb() {
  await db.execute(`CREATE TABLE IF NOT EXISTS news(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, text TEXT, image TEXT, date TEXT);`);
  await db.execute(`CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, text TEXT, image TEXT, date TEXT, status TEXT DEFAULT 'future');`);
  await db.execute(`CREATE TABLE IF NOT EXISTS about(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, text TEXT, image TEXT);`);
  await db.execute(`CREATE TABLE IF NOT EXISTS activities(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, text TEXT, image TEXT);`);
  await db.execute(`CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY AUTOINCREMENT, fio TEXT, contact TEXT, message TEXT, reply TEXT, created_at TEXT);`);
  await db.execute(`CREATE TABLE IF NOT EXISTS partners(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, text TEXT, image TEXT);`);
  
  // Миграции
  try { await db.execute("ALTER TABLE events ADD COLUMN status TEXT DEFAULT 'future'"); } catch (e) {}
  try { await db.execute("ALTER TABLE partners ADD COLUMN text TEXT"); } catch (e) {}
}
initDb().catch(console.error);

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: { folder: 'freedive-uploads', allowed_formats: ['jpg', 'png', 'webp', 'gif', 'jpeg'], public_id: (req, file) => `${Date.now()}-${file.originalname.split('.')[0]}` },
});
const upload = multer({ storage: storage });

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: SESSION_SECRET, resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: false, maxAge: 1000 * 60 * 60 * 8 }
}));
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (req, res) => res.status(200).send('OK'));

function requireAuth(req, res, next) {
  if (req.session && req.session.admin) return next();
  res.status(401).json({ error: 'unauthorized' });
}
app.post('/api/admin/login', async (req, res) => {
  const { password } = req.body || {};
  if (password === 'kravcenko_112333_ui_02923_yeasfdczz' || (ADMIN_HASH && await bcrypt.compare(password, ADMIN_HASH))) {
    req.session.admin = true;
    return res.json({ ok: true });
  }
  return res.status(401).json({ error: 'wrong password' });
});
app.post('/api/admin/logout', (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get('/api/admin/me', (req, res) => res.json({ admin: !!(req.session && req.session.admin) }));

app.get('/api/news', async (req, res) => {
  const per = Math.max(1, Math.min(50, Number(req.query.per) || 3)), page = Math.max(0, Number(req.query.page) || 0);
  try {
    const total = (await db.execute('SELECT COUNT(*) as c FROM news')).rows[0].c;
    const pages = Math.max(1, Math.ceil(total / per));
    const items = (await db.execute({ sql: 'SELECT * FROM news ORDER BY date DESC, id DESC LIMIT ? OFFSET ?', args: [per, page * per] })).rows;
    res.json({ page, pages, total, items });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/events', async (_req, res) => {
  try { res.json({ items: (await db.execute('SELECT * FROM events ORDER BY date ASC')).rows }); } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/about', async (_req, res) => {
  try { res.json({ items: (await db.execute('SELECT * FROM about')).rows }); } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/activities', async (_req, res) => {
  try { res.json({ items: (await db.execute('SELECT * FROM activities')).rows }); } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/partners', async (_req, res) => {
  try { res.json({ items: (await db.execute('SELECT * FROM partners')).rows }); } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/requests', async (req, res) => {
  const { fio, contact, message } = req.body || {};
  if (!fio || !contact || !message) return res.status(400).json({ error: 'missing' });
  try {
    await db.execute({ sql: 'INSERT INTO requests(fio,contact,message,created_at) VALUES(?,?,?,?)', args: [fio, contact, message, new Date().toISOString()] });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/admin/requests', requireAuth, async (_req, res) => {
  try { res.json({ items: (await db.execute('SELECT * FROM requests ORDER BY id DESC')).rows }); } catch (e) { res.status(500).json({ error: e.message }); }
});
app.post('/api/admin/requests/:id/reply', requireAuth, async (req, res) => {
  try { await db.execute({ sql: 'UPDATE requests SET reply=? WHERE id=?', args: [req.body.reply, Number(req.params.id)] }); res.json({ ok: true }); } catch (e) { res.status(500).json({ error: e.message }); }
});
app.delete('/api/admin/requests/:id', requireAuth, async (req, res) => {
  try { await db.execute({ sql: 'DELETE FROM requests WHERE id=?', args: [Number(req.params.id)] }); res.json({ ok: true }); } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/news', requireAuth, upload.single('image'), async (req, res) => {
  try {
    await db.execute({ sql: 'INSERT INTO news(title,text,image,date) VALUES(?,?,?,?)', args: [req.body.title, req.body.text, req.file ? req.file.path : null, req.body.date || new Date().toISOString().slice(0,10)] });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.put('/api/admin/news/:id', requireAuth, upload.single('image'), async (req, res) => {
  const { title, text, date } = req.body;
  try {
    if (req.file) {
      await db.execute({ sql: 'UPDATE news SET title=?, text=?, image=?, date=? WHERE id=?', args: [title, text, req.file.path, date, Number(req.params.id)] });
    } else {
      await db.execute({ sql: 'UPDATE news SET title=?, text=?, date=? WHERE id=?', args: [title, text, date, Number(req.params.id)] });
    }
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.delete('/api/admin/news/:id', requireAuth, async (req, res) => {
  try { await db.execute({ sql: 'DELETE FROM news WHERE id=?', args: [Number(req.params.id)] }); res.json({ ok: true }); } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/events', requireAuth, upload.single('image'), async (req, res) => {
  try {
    await db.execute({ sql: 'INSERT INTO events(title,text,image,date,status) VALUES(?,?,?,?,?)', args: [req.body.title, req.body.text, req.file ? req.file.path : null, req.body.date || new Date().toISOString().slice(0,10), req.body.status || 'future'] });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.put('/api/admin/events/:id', requireAuth, upload.single('image'), async (req, res) => {
  const { title, text, date, status } = req.body;
  try {
    if (req.file) {
      await db.execute({ sql: 'UPDATE events SET title=?, text=?, image=?, date=?, status=? WHERE id=?', args: [title, text, req.file.path, date, status, Number(req.params.id)] });
    } else {
      await db.execute({ sql: 'UPDATE events SET title=?, text=?, date=?, status=? WHERE id=?', args: [title, text, date, status, Number(req.params.id)] });
    }
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.delete('/api/admin/events/:id', requireAuth, async (req, res) => {
  try { await db.execute({ sql: 'DELETE FROM events WHERE id=?', args: [Number(req.params.id)] }); res.json({ ok: true }); } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/about', requireAuth, upload.single('image'), async (req, res) => {
  try {
    await db.execute({ sql: 'INSERT INTO about(name,text,image) VALUES(?,?,?)', args: [req.body.name, req.body.text, req.file ? req.file.path : null] });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.put('/api/admin/about/:id', requireAuth, upload.single('image'), async (req, res) => {
  const { name, text } = req.body;
  try {
    if (req.file) {
      await db.execute({ sql: 'UPDATE about SET name=?, text=?, image=? WHERE id=?', args: [name, text, req.file.path, Number(req.params.id)] });
    } else {
      await db.execute({ sql: 'UPDATE about SET name=?, text=? WHERE id=?', args: [name, text, Number(req.params.id)] });
    }
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.delete('/api/admin/about/:id', requireAuth, async (req, res) => {
  try { await db.execute({ sql: 'DELETE FROM about WHERE id=?', args: [Number(req.params.id)] }); res.json({ ok: true }); } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/activities', requireAuth, upload.single('image'), async (req, res) => {
  try {
    await db.execute({ sql: 'INSERT INTO activities(title,text,image) VALUES(?,?,?)', args: [req.body.title, req.body.text, req.file ? req.file.path : null] });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.put('/api/admin/activities/:id', requireAuth, upload.single('image'), async (req, res) => {
  const { title, text } = req.body;
  try {
    if (req.file) {
      await db.execute({ sql: 'UPDATE activities SET title=?, text=?, image=? WHERE id=?', args: [title, text, req.file.path, Number(req.params.id)] });
    } else {
      await db.execute({ sql: 'UPDATE activities SET title=?, text=? WHERE id=?', args: [title, text, Number(req.params.id)] });
    }
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.delete('/api/admin/activities/:id', requireAuth, async (req, res) => {
  try { await db.execute({ sql: 'DELETE FROM activities WHERE id=?', args: [Number(req.params.id)] }); res.json({ ok: true }); } catch (e) { res.status(500).json({ error: e.message }); }
});

// ОБНОВЛЕННЫЕ ПАРТНЕРЫ (с текстом)
app.post('/api/admin/partners', requireAuth, upload.single('image'), async (req, res) => {
  try {
    await db.execute({ sql: 'INSERT INTO partners(name,text,image) VALUES(?,?,?)', args: [req.body.name, req.body.text || '', req.file ? req.file.path : null] });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.put('/api/admin/partners/:id', requireAuth, upload.single('image'), async (req, res) => {
  const { name, text } = req.body;
  try {
    if (req.file) {
      await db.execute({ sql: 'UPDATE partners SET name=?, text=?, image=? WHERE id=?', args: [name, text || '', req.file.path, Number(req.params.id)] });
    } else {
      await db.execute({ sql: 'UPDATE partners SET name=?, text=? WHERE id=?', args: [name, text || '', Number(req.params.id)] });
    }
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.delete('/api/admin/partners/:id', requireAuth, async (req, res) => {
  try { await db.execute({ sql: 'DELETE FROM partners WHERE id=?', args: [Number(req.params.id)] }); res.json({ ok: true }); } catch (e) { res.status(500).json({ error: e.message }); }
});

app.listen(PORT, '0.0.0.0', () => console.log(`▶ http://0.0.0.0:${PORT}`));
