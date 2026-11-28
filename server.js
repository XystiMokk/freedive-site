require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const jwt = require('jsonwebtoken'); // Подключаем JWT
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = 'super-secret-key-change-me-later'; // Секретный ключ для токенов

const uploadDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadDir)) { fs.mkdirSync(uploadDir, { recursive: true }); }

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use((req, res, next) => { console.log(`${new Date().toISOString()} ${req.method} ${req.url}`); next(); });

/* ======================= JWT АВТОРИЗАЦИЯ ======================= */
// 1. Маршрут для входа (проверка пароля и выдача токена)
app.post('/api/login', (req, res) => {
  const { password } = req.body;
  
  // Ваш новый пароль
  if (password === 'kravcenko_112333_ui_02923_yeasfdczz') {
    const token = jwt.sign({ role: 'admin' }, JWT_SECRET, { expiresIn: '24h' }); // Токен живет 24 часа
    res.json({ token });
  } else {
    res.status(401).json({ error: 'Неверный пароль' });
  }
});

// 2. Функция-защитник (проверяет токен перед выполнением запроса)
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Ожидаем формат "Bearer <токен>"
  
  if (!token) return res.status(401).json({ error: 'Доступ запрещен. Нет токена.' });
  
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Недействительный или просроченный токен.' });
    req.user = user;
    next(); // Если токен верный — пропускаем запрос дальше
  });
};

/* ======================= НОВОСТИ ======================= */
app.get('/api/news', (req, res) => { db.all("SELECT * FROM news ORDER BY date DESC", [], (err, rows) => res.json(rows)); });

app.post('/api/news', authenticateToken, upload.single('image'), (req, res) => {
  const { title, text } = req.body;
  const date = new Date().toISOString().slice(0, 10);
  const image = req.file ? `/uploads/${req.file.filename}` : null;
  db.run("INSERT INTO news (title, text, date, image) VALUES (?, ?, ?, ?)", [title, text, date, image], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id: this.lastID });
  });
});

app.put('/api/news/:id', authenticateToken, upload.single('image'), (req, res) => {
  const { title, text, existingImage } = req.body;
  const image = req.file ? `/uploads/${req.file.filename}` : existingImage;
  db.run("UPDATE news SET title=?, text=?, image=? WHERE id=?", [title, text, image, req.params.id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

app.delete('/api/news/:id', authenticateToken, (req, res) => { 
  db.run("DELETE FROM news WHERE id=?", req.params.id, () => res.json({success:true})); 
});

/* ======================= СОБЫТИЯ ======================= */
app.get('/api/events', (req, res) => { db.all("SELECT * FROM events ORDER BY date DESC", [], (err, rows) => res.json(rows)); });

app.post('/api/events', authenticateToken, upload.single('image'), (req, res) => {
  const { title, text, date } = req.body;
  const eventDate = date || new Date().toISOString().slice(0, 10);
  const image = req.file ? `/uploads/${req.file.filename}` : null;
  db.run("INSERT INTO events (title, text, date, image) VALUES (?, ?, ?, ?)", [title, text, eventDate, image], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id: this.lastID });
  });
});

app.put('/api/events/:id', authenticateToken, upload.single('image'), (req, res) => {
  const { title, text, date, existingImage } = req.body;
  const eventDate = date || new Date().toISOString().slice(0, 10);
  const image = req.file ? `/uploads/${req.file.filename}` : existingImage;
  db.run("UPDATE events SET title=?, text=?, date=?, image=? WHERE id=?", [title, text, eventDate, image, req.params.id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

app.delete('/api/events/:id', authenticateToken, (req, res) => { 
  db.run("DELETE FROM events WHERE id=?", req.params.id, () => res.json({success:true})); 
});

/* ======================= АКТИВНОСТИ ======================= */
app.get('/api/activities', (req, res) => { db.all("SELECT * FROM activities", [], (err, rows) => res.json(rows)); });

app.post('/api/activities', authenticateToken, upload.single('image'), (req, res) => {
  const { title, text } = req.body;
  const image = req.file ? `/uploads/${req.file.filename}` : null;
  db.run("INSERT INTO activities (title, text, image) VALUES (?, ?, ?)", [title, text, image], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id: this.lastID });
  });
});

app.put('/api/activities/:id', authenticateToken, upload.single('image'), (req, res) => {
  const { title, text, existingImage } = req.body;
  const image = req.file ? `/uploads/${req.file.filename}` : existingImage;
  db.run("UPDATE activities SET title=?, text=?, image=? WHERE id=?", [title, text, image, req.params.id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

app.delete('/api/activities/:id', authenticateToken, (req, res) => { 
  db.run("DELETE FROM activities WHERE id=?", req.params.id, () => res.json({success:true})); 
});

/* ======================= О НАС ======================= */
app.get('/api/about', (req, res) => { db.all("SELECT * FROM about", [], (err, rows) => res.json(rows)); });

app.post('/api/about', authenticateToken, upload.single('image'), (req, res) => {
  const { name, description } = req.body;
  const image = req.file ? `/uploads/${req.file.filename}` : null;
  db.run("INSERT INTO about (name, description, image) VALUES (?, ?, ?)", [name, description, image], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id: this.lastID });
  });
});

app.put('/api/about/:id', authenticateToken, upload.single('image'), (req, res) => {
  const { name, description, existingImage } = req.body;
  const image = req.file ? `/uploads/${req.file.filename}` : existingImage;
  db.run("UPDATE about SET name=?, description=?, image=? WHERE id=?", [name, description, image, req.params.id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

app.delete('/api/about/:id', authenticateToken, (req, res) => { 
  db.run("DELETE FROM about WHERE id=?", req.params.id, () => res.json({success:true})); 
});

/* ======================= ЗАПРОСЫ ======================= */
app.get('/api/requests', (req, res) => { db.all("SELECT * FROM requests ORDER BY date DESC", [], (err, rows) => res.json(rows)); });
app.post('/api/requests', (req, res) => {
  const { fio, contact, message } = req.body;
  const date = new Date().toISOString().slice(0, 10);
  db.run("INSERT INTO requests (fio, contact, message, date) VALUES (?, ?, ?, ?)", [fio, contact, message, date], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id: this.lastID });
  });
});
app.put('/api/requests/:id/reply', authenticateToken, (req, res) => {
  db.run("UPDATE requests SET reply=? WHERE id=?", [req.body.reply, req.params.id], () => res.json({success:true}));
});
app.delete('/api/requests/:id', authenticateToken, (req, res) => { 
  db.run("DELETE FROM requests WHERE id=?", req.params.id, () => res.json({success:true})); 
});

app.listen(PORT, () => console.log(`\n🚀 Бэкенд запущен\n📍 http://localhost:${PORT}\n`));