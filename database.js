const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const DB_PATH = path.join(__dirname, 'freediving.db');
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) { console.error('❌ Ошибка БД:', err.message); process.exit(1); }
  console.log('✅ База данных подключена');
});

// Функция для безопасного добавления колонки (если её еще нет)
const addColumn = (table, column, type) => {
  db.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`, (err) => {
    // Игнорируем ошибку, если колонка уже существует
  });
};

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS news (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, text TEXT, date TEXT, image TEXT)`);
  addColumn('news', 'image', 'TEXT');

  db.run(`CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, text TEXT, date TEXT, image TEXT)`);
  addColumn('events', 'image', 'TEXT');

  db.run(`CREATE TABLE IF NOT EXISTS activities (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, text TEXT, image TEXT)`);
  addColumn('activities', 'image', 'TEXT');

  db.run(`CREATE TABLE IF NOT EXISTS about (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, description TEXT, image TEXT)`);
  addColumn('about', 'image', 'TEXT');

  db.run(`CREATE TABLE IF NOT EXISTS requests (id INTEGER PRIMARY KEY AUTOINCREMENT, fio TEXT, contact TEXT, message TEXT, date TEXT, reply TEXT DEFAULT '')`);

  console.log('✅ Таблицы готовы');
});

module.exports = db;