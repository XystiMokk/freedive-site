/* ======================= КОНФИГУРАЦИЯ ======================= */
const API_URL = '/api';

/* ======================= СОСТОЯНИЕ ======================= */
let news = [], events = [], activities = [], aboutData = [], requests = [];
let currentNewsPage = 0;
const NEWS_PER_PAGE = 3;

/* ======================= ЗАГРУЗКА ======================= */
async function loadNews() { const res = await fetch(`${API_URL}/news`); news = await res.json(); renderNews(); renderAdminNews(); }
async function loadEvents() { const res = await fetch(`${API_URL}/events`); events = await res.json(); renderEvents(); renderAdminEvents(); }
async function loadActivities() { const res = await fetch(`${API_URL}/activities`); activities = await res.json(); renderActivities(); renderAdminActivities(); }
async function loadAbout() { const res = await fetch(`${API_URL}/about`); aboutData = await res.json(); renderAbout(); renderAdminAbout(); }
async function loadRequests() { const res = await fetch(`${API_URL}/requests`); requests = await res.json(); renderRequestsAdmin(); }

/* ======================= НАВИГАЦИЯ ======================= */
function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const page = document.getElementById('page-' + id);
  if (page) page.classList.add('active');
  document.querySelector('.nav').classList.remove('open');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (id === 'news') loadNews();
  if (id === 'events') loadEvents();
  if (id === 'activities') loadActivities();
  if (id === 'about') loadAbout();
  if (id === 'contact') resetForm();
}

/* ======================= МОДАЛЬНОЕ ОКНО ======================= */
function openModal(type, id) {
  let item = null;
  if (type === 'news') item = news.find(x => x.id === id);
  if (type === 'events') item = events.find(x => x.id === id);
  if (type === 'activities') item = activities.find(x => x.id === id);
  if (type === 'about') item = aboutData.find(x => x.id === id);
  
  if (!item) return;

  const modal = document.getElementById('modalOverlay');
  const img = document.getElementById('modalImg');
  const title = document.getElementById('modalTitle');
  const text = document.getElementById('modalText');

  if (item.image) {
    img.src = item.image;
    img.style.display = 'block';
  } else {
    img.style.display = 'none';
  }

  title.textContent = item.title || item.name;
  text.textContent = item.text || item.description;
  modal.classList.add('active');
}

function closeModal(e) {
  if (e && e.target !== document.getElementById('modalOverlay') && e.target.className !== 'modal-close') return;
  document.getElementById('modalOverlay').classList.remove('active');
}

/* ======================= ОТРИСОВКА (САЙТ) ======================= */
function renderNews() {
  const list = document.getElementById('newsList');
  if (!list) return;
  const pages = Math.max(1, Math.ceil(news.length / NEWS_PER_PAGE));
  currentNewsPage = Math.min(currentNewsPage, pages - 1);
  const start = currentNewsPage * NEWS_PER_PAGE;
  const slice = news.slice(start, start + NEWS_PER_PAGE);
  list.innerHTML = slice.map(n => `
    <article class="card" onclick="openModal('news', ${n.id})" style="cursor:pointer">
      ${n.image ? `<img src="${n.image}" class="card-img">` : ''}
      <div class="card-date">${formatDate(n.date)}</div>
      <h3>${escapeHtml(n.title)}</h3>
      <p>${escapeHtml(n.text)}</p>
      <span class="read-more">Читать далее →</span>
    </article>`).join('') || '<p style="color:#9fb8c2">Пока нет новостей.</p>';
  document.getElementById('pageInfo').textContent = `${currentNewsPage + 1} / ${pages}`;
}
function nextPage() { if (currentNewsPage > 0) { currentNewsPage--; renderNews(); } }
function prevPage() { const pages = Math.ceil(news.length / NEWS_PER_PAGE); if (currentNewsPage < pages - 1) { currentNewsPage++; renderNews(); } }

function renderEvents() {
  const list = document.getElementById('eventsList');
  if (!list) return;
  list.innerHTML = events.map(e => `
    <article class="card" onclick="openModal('events', ${e.id})" style="cursor:pointer">
      ${e.image ? `<img src="${e.image}" class="card-img">` : ''}
      <div class="card-date">${formatDate(e.date)}</div>
      <h3>${escapeHtml(e.title)}</h3>
      <p>${escapeHtml(e.text)}</p>
      <span class="read-more">Читать далее →</span>
    </article>`).join('') || '<p style="color:#9fb8c2">Событий пока нет.</p>';
}

function renderActivities() {
  const list = document.getElementById('activitiesList');
  if (!list) return;
  list.innerHTML = activities.map(a => `
    <article class="card" onclick="openModal('activities', ${a.id})" style="cursor:pointer">
      ${a.image ? `<img src="${a.image}" class="card-img">` : ''}
      <h3>${escapeHtml(a.title)}</h3>
      <p>${escapeHtml(a.text)}</p>
      <span class="read-more">Читать далее →</span>
    </article>`).join('') || '<p style="color:#9fb8c2">Активностей пока нет.</p>';
}

function renderAbout() {
  const list = document.getElementById('aboutList');
  if (!list) return;
  list.innerHTML = aboutData.map(p => `
    <article class="person" onclick="openModal('about', ${p.id})" style="cursor:pointer">
      ${p.image ? `<img src="${p.image}" class="person-img">` : `<div class="person-photo">📷</div>`}
      <h2>${escapeHtml(p.name)}</h2>
      <p>${escapeHtml(p.description)}</p>
      <span class="read-more">Подробнее →</span>
    </article>`).join('') || '<p style="color:#9fb8c2">Информация пока не добавлена.</p>';
}

/* ======================= ФОРМА ОБРАТНОЙ СВЯЗИ ======================= */
async function submitRequest(ev) {
  ev.preventDefault();
  const f = ev.target;
  const msg = document.getElementById('formMsg');
  msg.textContent = 'Отправляем...';
  try {
    const res = await fetch(`${API_URL}/requests`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fio: f.fio.value.trim(), contact: f.contact.value.trim(), message: f.message.value.trim() }) });
    if (!res.ok) throw new Error('Ошибка сервера');
    msg.textContent = '✅ Запрос отправлен!'; f.reset();
  } catch (err) { msg.textContent = '❌ ' + err.message; }
}
function resetForm() { const el = document.getElementById('formMsg'); if(el) el.textContent = ''; }

/* ======================= АДМИН-ПАНЕЛЬ ======================= */
function toggleAdmin() {
  const panel = document.getElementById('adminPanel');
  panel.classList.toggle('open');
  
  // Если закрываем панель — выходим из аккаунта (удаляем токен)
  if (!panel.classList.contains('open')) {
    localStorage.removeItem('adminToken');
    document.getElementById('adminLogin').style.display = 'block';
    document.getElementById('adminContent').style.display = 'none';
    document.getElementById('adminPass').value = '';
    document.getElementById('loginMsg').textContent = '';
  }
}

async function loginAdmin() {
  const pass = document.getElementById('adminPass').value;
  const msg = document.getElementById('loginMsg');
  msg.textContent = 'Проверяем...';
  
  try {
    const res = await fetch(`${API_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pass })
    });
    
    if (res.ok) {
      const data = await res.json();
      localStorage.setItem('adminToken', data.token); // Сохраняем токен
      
      document.getElementById('adminLogin').style.display = 'none';
      document.getElementById('adminContent').style.display = 'block';
      msg.textContent = '';
      loadNews(); loadEvents(); loadActivities(); loadAbout(); loadRequests();
    } else {
      msg.textContent = '❌ Неверный пароль';
    }
  } catch (err) {
    msg.textContent = '❌ Ошибка сервера';
  }
}

function adminTab(name) {
  document.querySelectorAll('.admin-section').forEach(s => s.style.display = 'none');
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.getElementById('admin-' + name).style.display = 'block';
  event.target.classList.add('active');
  if (name === 'news') loadNews();
  if (name === 'events') loadEvents();
  if (name === 'activities') loadActivities();
  if (name === 'about') loadAbout();
  if (name === 'requests') loadRequests();
}

// Вспомогательная функция для заголовков с токеном
function getAuthHeaders() {
  const token = localStorage.getItem('adminToken');
  return { 'Authorization': `Bearer ${token}` };
}

/* ======================= НОВОСТИ ======================= */
async function saveNews() {
  const id = document.getElementById('newsId').value;
  const title = document.getElementById('newsTitle').value.trim();
  const text = document.getElementById('newsText').value.trim();
  if (!title || !text) return alert('Заполните все поля');

  const formData = new FormData();
  formData.append('title', title); formData.append('text', text);
  formData.append('existingImage', document.getElementById('newsExistingImage').value);
  const fileInput = document.getElementById('newsImage');
  if (fileInput.files[0]) formData.append('image', fileInput.files[0]);

  if (id) {
    await fetch(`${API_URL}/news/${id}`, { method: 'PUT', headers: getAuthHeaders(), body: formData });
  } else {
    await fetch(`${API_URL}/news`, { method: 'POST', headers: getAuthHeaders(), body: formData });
  }
  resetNewsForm(); await loadNews(); alert('✅ Сохранено!');
}
function editNews(id) {
  const item = news.find(x => x.id === id);
  if (!item) return;
  document.getElementById('newsId').value = item.id;
  document.getElementById('newsExistingImage').value = item.image || '';
  document.getElementById('newsTitle').value = item.title;
  document.getElementById('newsText').value = item.text;
  document.getElementById('newsImage').value = '';
  document.getElementById('newsFormTitle').textContent = 'Редактировать новость';
  document.getElementById('newsSaveBtn').textContent = 'Сохранить';
  document.getElementById('newsCancelBtn').style.display = 'inline-block';
  document.getElementById('adminPanel').scrollTo({ top: 0, behavior: 'smooth' });
}
function resetNewsForm() {
  document.getElementById('newsId').value = ''; document.getElementById('newsExistingImage').value = '';
  document.getElementById('newsTitle').value = ''; document.getElementById('newsText').value = ''; document.getElementById('newsImage').value = '';
  document.getElementById('newsFormTitle').textContent = 'Добавить новость';
  document.getElementById('newsSaveBtn').textContent = 'Опубликовать';
  document.getElementById('newsCancelBtn').style.display = 'none';
}
async function deleteNews(id) {
  if (!confirm('Удалить?')) return; 
  await fetch(`${API_URL}/news/${id}`, { method: 'DELETE', headers: getAuthHeaders() }); 
  await loadNews();
}
function renderAdminNews() {
  document.getElementById('adminNewsList').innerHTML = news.map(n => `
    <div class="admin-item">
      <h4>${escapeHtml(n.title)}</h4><div class="meta">${formatDate(n.date)}</div><p>${escapeHtml(n.text)}</p>
      <button class="btn btn-primary" style="padding: 4px 10px; font-size: 12px;" onclick="editNews(${n.id})">Редактировать</button>
      <button class="del" onclick="deleteNews(${n.id})">Удалить</button>
    </div>`).join('') || '<p style="font-size:14px; color:#9fb8c2;">Новостей нет.</p>';
}

/* ======================= СОБЫТИЯ ======================= */
async function saveEvent() {
  const id = document.getElementById('eventId').value;
  const title = document.getElementById('eventTitle').value.trim();
  const text = document.getElementById('eventText').value.trim();
  const date = document.getElementById('eventDate').value;
  if (!title || !text) return alert('Заполните все поля');

  const formData = new FormData();
  formData.append('title', title); formData.append('text', text); formData.append('date', date);
  formData.append('existingImage', document.getElementById('eventExistingImage').value);
  const fileInput = document.getElementById('eventImage');
  if (fileInput.files[0]) formData.append('image', fileInput.files[0]);

  if (id) {
    await fetch(`${API_URL}/events/${id}`, { method: 'PUT', headers: getAuthHeaders(), body: formData });
  } else {
    await fetch(`${API_URL}/events`, { method: 'POST', headers: getAuthHeaders(), body: formData });
  }
  resetEventForm(); await loadEvents(); alert('✅ Сохранено!');
}
function editEvent(id) {
  const item = events.find(x => x.id === id);
  if (!item) return;
  document.getElementById('eventId').value = item.id;
  document.getElementById('eventExistingImage').value = item.image || '';
  document.getElementById('eventTitle').value = item.title;
  document.getElementById('eventText').value = item.text;
  document.getElementById('eventDate').value = item.date;
  document.getElementById('eventImage').value = '';
  document.getElementById('eventFormTitle').textContent = 'Редактировать событие';
  document.getElementById('eventSaveBtn').textContent = 'Сохранить';
  document.getElementById('eventCancelBtn').style.display = 'inline-block';
  document.getElementById('adminPanel').scrollTo({ top: 0, behavior: 'smooth' });
}
function resetEventForm() {
  document.getElementById('eventId').value = ''; document.getElementById('eventExistingImage').value = '';
  document.getElementById('eventTitle').value = ''; document.getElementById('eventText').value = ''; document.getElementById('eventDate').value = ''; document.getElementById('eventImage').value = '';
  document.getElementById('eventFormTitle').textContent = 'Добавить событие';
  document.getElementById('eventSaveBtn').textContent = 'Добавить';
  document.getElementById('eventCancelBtn').style.display = 'none';
}
async function deleteEvent(id) {
  if (!confirm('Удалить?')) return; 
  await fetch(`${API_URL}/events/${id}`, { method: 'DELETE', headers: getAuthHeaders() }); 
  await loadEvents();
}
function renderAdminEvents() {
  document.getElementById('adminEventsList').innerHTML = events.map(e => `
    <div class="admin-item">
      <h4>${escapeHtml(e.title)}</h4><div class="meta">${formatDate(e.date)}</div><p>${escapeHtml(e.text)}</p>
      <button class="btn btn-primary" style="padding: 4px 10px; font-size: 12px;" onclick="editEvent(${e.id})">Редактировать</button>
      <button class="del" onclick="deleteEvent(${e.id})">Удалить</button>
    </div>`).join('') || '<p style="font-size:14px; color:#9fb8c2;">Событий нет.</p>';
}

/* ======================= АКТИВНОСТИ ======================= */
async function saveActivity() {
  const id = document.getElementById('activityId').value;
  const title = document.getElementById('activityTitle').value.trim();
  const text = document.getElementById('activityText').value.trim();
  if (!title || !text) return alert('Заполните все поля');

  const formData = new FormData();
  formData.append('title', title); formData.append('text', text);
  formData.append('existingImage', document.getElementById('activityExistingImage').value);
  const fileInput = document.getElementById('activityImage');
  if (fileInput.files[0]) formData.append('image', fileInput.files[0]);

  if (id) {
    await fetch(`${API_URL}/activities/${id}`, { method: 'PUT', headers: getAuthHeaders(), body: formData });
  } else {
    await fetch(`${API_URL}/activities`, { method: 'POST', headers: getAuthHeaders(), body: formData });
  }
  resetActivityForm(); await loadActivities(); alert('✅ Сохранено!');
}
function editActivity(id) {
  const item = activities.find(x => x.id === id);
  if (!item) return;
  document.getElementById('activityId').value = item.id;
  document.getElementById('activityExistingImage').value = item.image || '';
  document.getElementById('activityTitle').value = item.title;
  document.getElementById('activityText').value = item.text;
  document.getElementById('activityImage').value = '';
  document.getElementById('activityFormTitle').textContent = 'Редактировать активность';
  document.getElementById('activitySaveBtn').textContent = 'Сохранить';
  document.getElementById('activityCancelBtn').style.display = 'inline-block';
  document.getElementById('adminPanel').scrollTo({ top: 0, behavior: 'smooth' });
}
function resetActivityForm() {
  document.getElementById('activityId').value = ''; document.getElementById('activityExistingImage').value = '';
  document.getElementById('activityTitle').value = ''; document.getElementById('activityText').value = ''; document.getElementById('activityImage').value = '';
  document.getElementById('activityFormTitle').textContent = 'Добавить активность';
  document.getElementById('activitySaveBtn').textContent = 'Добавить';
  document.getElementById('activityCancelBtn').style.display = 'none';
}
async function deleteActivity(id) {
  if (!confirm('Удалить?')) return; 
  await fetch(`${API_URL}/activities/${id}`, { method: 'DELETE', headers: getAuthHeaders() }); 
  await loadActivities();
}
function renderAdminActivities() {
  document.getElementById('adminActivitiesList').innerHTML = activities.map(a => `
    <div class="admin-item">
      <h4>${escapeHtml(a.title)}</h4><p>${escapeHtml(a.text)}</p>
      <button class="btn btn-primary" style="padding: 4px 10px; font-size: 12px;" onclick="editActivity(${a.id})">Редактировать</button>
      <button class="del" onclick="deleteActivity(${a.id})">Удалить</button>
    </div>`).join('') || '<p style="font-size:14px; color:#9fb8c2;">Активностей нет.</p>';
}

/* ======================= О НАС ======================= */
async function saveAbout() {
  const id = document.getElementById('aboutId').value;
  const name = document.getElementById('aboutName').value.trim();
  const description = document.getElementById('aboutText').value.trim();
  if (!name || !description) return alert('Заполните все поля');

  const formData = new FormData();
  formData.append('name', name); formData.append('description', description);
  formData.append('existingImage', document.getElementById('aboutExistingImage').value);
  const fileInput = document.getElementById('aboutImage');
  if (fileInput.files[0]) formData.append('image', fileInput.files[0]);

  if (id) {
    await fetch(`${API_URL}/about/${id}`, { method: 'PUT', headers: getAuthHeaders(), body: formData });
  } else {
    await fetch(`${API_URL}/about`, { method: 'POST', headers: getAuthHeaders(), body: formData });
  }
  resetAboutForm(); await loadAbout(); alert('✅ Сохранено!');
}
function editAbout(id) {
  const item = aboutData.find(x => x.id === id);
  if (!item) return;
  document.getElementById('aboutId').value = item.id;
  document.getElementById('aboutExistingImage').value = item.image || '';
  document.getElementById('aboutName').value = item.name;
  document.getElementById('aboutText').value = item.description;
  document.getElementById('aboutImage').value = '';
  document.getElementById('aboutFormTitle').textContent = 'Редактировать информацию';
  document.getElementById('aboutSaveBtn').textContent = 'Сохранить';
  document.getElementById('aboutCancelBtn').style.display = 'inline-block';
  document.getElementById('adminPanel').scrollTo({ top: 0, behavior: 'smooth' });
}
function resetAboutForm() {
  document.getElementById('aboutId').value = ''; document.getElementById('aboutExistingImage').value = '';
  document.getElementById('aboutName').value = ''; document.getElementById('aboutText').value = ''; document.getElementById('aboutImage').value = '';
  document.getElementById('aboutFormTitle').textContent = 'Добавить информацию о человеке';
  document.getElementById('aboutSaveBtn').textContent = 'Добавить';
  document.getElementById('aboutCancelBtn').style.display = 'none';
}
async function deleteAbout(id) {
  if (!confirm('Удалить?')) return; 
  await fetch(`${API_URL}/about/${id}`, { method: 'DELETE', headers: getAuthHeaders() }); 
  await loadAbout();
}
function renderAdminAbout() {
  document.getElementById('adminAboutList').innerHTML = aboutData.map(p => `
    <div class="admin-item">
      <h4>${escapeHtml(p.name)}</h4><p>${escapeHtml(p.description)}</p>
      <button class="btn btn-primary" style="padding: 4px 10px; font-size: 12px;" onclick="editAbout(${p.id})">Редактировать</button>
      <button class="del" onclick="deleteAbout(${p.id})">Удалить</button>
    </div>`).join('') || '<p style="font-size:14px; color:#9fb8c2;">Записей нет.</p>';
}

/* ======================= ЗАПРОСЫ ======================= */
function renderRequestsAdmin() {
  const el = document.getElementById('requestsList');
  if (!requests.length) { el.innerHTML = '<p style="color:#9fb8c2">Запросов пока нет.</p>'; return; }
  el.innerHTML = requests.map(r => `
    <div class="admin-item">
      <h4>${escapeHtml(r.fio)}</h4><div class="meta">${escapeHtml(r.contact)} · ${formatDate(r.date)}</div><p>${escapeHtml(r.message)}</p>
      ${r.reply ? `<div class="reply"><strong>Ваш ответ:</strong><br>${escapeHtml(r.reply)}</div>` : ''}
      <textarea rows="2" placeholder="Ответ..." id="reply-${r.id}">${r.reply ? escapeHtml(r.reply) : ''}</textarea>
      <button class="btn btn-primary" style="margin-top:6px" onclick="replyRequest(${r.id})">Ответить</button>
      <button class="del" onclick="deleteRequest(${r.id})">Удалить</button>
    </div>`).join('');
}
async function replyRequest(id) {
  const val = document.getElementById('reply-' + id).value.trim(); if (!val) return;
  await fetch(`${API_URL}/requests/${id}/reply`, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...getAuthHeaders() }, body: JSON.stringify({ reply: val }) });
  await loadRequests(); alert('Ответ сохранён!');
}
async function deleteRequest(id) {
  if (!confirm('Удалить запрос?')) return; 
  await fetch(`${API_URL}/requests/${id}`, { method: 'DELETE', headers: getAuthHeaders() }); 
  await loadRequests();
}

/* ======================= УТИЛИТЫ ======================= */
function escapeHtml(s) { return (s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function formatDate(d) { if (!d) return ''; return new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }); }

/* ======================= ИНИЦИАЛИЗАЦИЯ ======================= */
document.addEventListener('DOMContentLoaded', () => {
  loadNews(); loadEvents(); loadActivities(); loadAbout();
});