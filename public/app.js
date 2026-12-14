const NEWS_PER_PAGE = 3;
let currentNewsPage = 0, totalNewsPages = 1;
let currentRequestsCount = -1;
let newsData = [], eventsData = [], aboutData = [], activitiesData = [], partnersData = [];

let editNewsId = null, editEventId = null, editAboutId = null, editActivityId = null, editPartnerId = null;

/* ================= NAV ================= */
function showPage(id){
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  const page = document.getElementById('page-'+id);
  if(page) page.classList.add('active');
  const nav = document.querySelector('.nav');
  if(nav) nav.classList.remove('open');
  window.scrollTo({top:0, behavior:'smooth'});
  if(id==='news')   loadNews(0);
  if(id==='events') loadEvents();
  if(id==='about')  loadAbout();
  if(id==='activities') loadActivities();
  if(id==='contact') resetForm();
  if(id==='home')   loadPartners();
}

/* ================= МОДАЛЬНОЕ ОКНО ================= */
function openModal(title, date, text, image) {
  document.getElementById('modalImage').src = image || '';
  document.getElementById('modalImage').style.display = image ? 'block' : 'none';
  const dateEl = document.getElementById('modalDate');
  if(date) { dateEl.textContent = date; dateEl.style.display = 'block'; } 
  else { dateEl.style.display = 'none'; }
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalText').textContent = text;
  document.getElementById('modalOverlay').classList.add('open');
}
function openNewsModal(index) { const n = newsData[index]; if(n) openModal(n.title, formatDate(n.date), n.text, n.image); }
function openEventModal(index) { 
  const e = eventsData[index]; 
  if(!e) return;
  let dateStr = formatDate(e.date);
  if (e.date_end && e.date_end !== e.date) {
    dateStr += ' — ' + formatDate(e.date_end);
  }
  openModal(e.title, dateStr, e.text, e.image); 
}
function openActivityModal(index) { const a = activitiesData[index]; if(a) openModal(a.title, null, a.text, a.image); }
function openAboutModal(index) { const a = aboutData[index]; if(a) openModal(a.name, null, a.text, a.image); }
function openPartnerModal(index) { const p = partnersData[index]; if(p) openModal(p.name, null, p.text, p.image); }

function closeModal(ev) {
  if (ev && ev.target && ev.target.id !== 'modalOverlay' && ev.target.className !== 'modal-close') return;
  document.getElementById('modalOverlay').classList.remove('open');
}

/* ================= ПАРТНЕРЫ ================= */
async function loadPartners() {
  try {
    const r = await fetch('/api/partners', { cache: 'no-store' });
    const d = await r.json();
    partnersData = d.items || [];
    const list = document.getElementById('publicPartnersList');
    if(!list) return;
    list.innerHTML = partnersData.map((p, i) => `
      <div class="partner" onclick="openPartnerModal(${i})" style="cursor:pointer;" title="Нажмите, чтобы узнать больше">
        ${p.image ? `<img src="${p.image}" alt="${escapeHtml(p.name)}">` : ''}
        <span>${escapeHtml(p.name)}</span>
      </div>
    `).join('') || '<p style="color:#9fb8c2">Партнёры пока не добавлены.</p>';
  } catch(e) { console.error("Error loading partners:", e); }
}

/* ================= НОВОСТИ ================= */
async function loadNews(page=0){
  try {
    const r = await fetch(`/api/news?page=${page}&per=${NEWS_PER_PAGE}`, { cache: 'no-store' });
    const d = await r.json();
    newsData = d.items || [];
    currentNewsPage = d.page || 0; totalNewsPages = d.pages || 1;
    const list = document.getElementById('newsList');
    if(!list) return;
    list.innerHTML = newsData.map((n, i)=>`
      <article class="card" onclick="openNewsModal(${i})" style="cursor:pointer;">
        ${n.image ? `<img src="${n.image}" alt="">` : ''}
        <div class="card-date">${formatDate(n.date)}</div>
        <h3>${escapeHtml(n.title)}</h3>
        <p>${escapeHtml(n.text)}</p>
        <div class="read-more-btn">Читать далее →</div>
      </article>`).join('') || '<p style="color:#9fb8c2">Пока нет новостей.</p>';
    const pi = document.getElementById('pageInfo'); 
    if(pi) pi.textContent = `${(d.page || 0)+1} / ${d.pages || 1}`;
  } catch(e) { console.error(e); }
}
function nextPage(){ if(currentNewsPage > 0) loadNews(currentNewsPage-1); }
function prevPage(){ if(currentNewsPage < totalNewsPages-1) loadNews(currentNewsPage+1); }

/* ================= УМНАЯ СОРТИРОВКА СОБЫТИЙ ================= */
async function loadEvents(){
  try {
    const r = await fetch('/api/events', { cache: 'no-store' });
    const d = await r.json();
    eventsData = d.items || [];
    
    // Получаем сегодняшнюю дату в формате YYYY-MM-DD
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;

    const current = [];
    const future = [];
    const past = [];

    eventsData.forEach(e => {
      if (!e.date) return;
      const start = e.date;
      const end = e.date_end || e.date;

      // Сравниваем строки YYYY-MM-DD (это самый надежный метод без багов с часовыми поясами)
      if (todayStr >= start && todayStr <= end) {
        current.push(e);
      } else if (todayStr < start) {
        future.push(e);
      } else {
        past.push(e);
      }
    });

    // Сортируем: будущие по возрастанию, прошедшие по убыванию
    future.sort((a, b) => a.date.localeCompare(b.date));
    past.sort((a, b) => b.date.localeCompare(a.date));

    renderEventCards(current, 'eventsCurrentList');
    renderEventCards(future, 'eventsFutureList');
    renderEventCards(past, 'eventsPastList');
  } catch(e) { console.error(e); }
}

function renderEventCards(items, containerId) {
  const list = document.getElementById(containerId);
  if(!list) return;
  if(items.length === 0) { list.innerHTML = '<p style="color:#9fb8c2">Здесь пока нет событий.</p>'; return; }
  list.innerHTML = items.map((e, i)=>{
    const globalIndex = eventsData.findIndex(ev => ev.id === e.id);
    let dateStr = formatDate(e.date);
    if (e.date_end && e.date_end !== e.date) {
        dateStr += ' — ' + formatDate(e.date_end);
    }
    return `
    <article class="card" onclick="openEventModal(${globalIndex})" style="cursor:pointer;">
      ${e.image ? `<img src="${e.image}" alt="">` : ''}
      <div class="card-date">${dateStr}</div>
      <h3>${escapeHtml(e.title)}</h3>
      <p>${escapeHtml(e.text)}</p>
      <div class="read-more-btn">Читать далее →</div>
    </article>`;
  }).join('');
}

/* ================= ОСТАЛЬНОЕ ================= */
async function loadAbout(){
  try {
    const r = await fetch('/api/about', { cache: 'no-store' });
    const d = await r.json();
    aboutData = d.items || [];
    const list = document.getElementById('aboutList');
    if(!list) return;
    list.innerHTML = aboutData.map((a, i)=>`
      <article class="person" onclick="openAboutModal(${i})" style="cursor:pointer;">
        ${a.image ? `<img src="${a.image}" class="about-img">` : '<div class="person-photo">📷</div>'}
        <h2>${escapeHtml(a.name)}</h2>
        <p>${escapeHtml(a.text)}</p>
        <div class="read-more-btn">Читать далее →</div>
      </article>`).join('') || '<p style="color:#9fb8c2">Информация появится позже.</p>';
  } catch(e) { console.error(e); }
}

async function loadActivities(){
  try {
    const r = await fetch('/api/activities', { cache: 'no-store' });
    const d = await r.json();
    activitiesData = d.items || [];
    const list = document.getElementById('activitiesList');
    if(!list) return;
    list.innerHTML = activitiesData.map((a, i)=>`
      <div class="list-item" onclick="openActivityModal(${i})" style="cursor:pointer;">
        ${a.image ? `<img src="${a.image}" class="activity-img">` : ''}
        <h3>${escapeHtml(a.title)}</h3>
        <p>${escapeHtml(a.text)}</p>
        <div class="read-more-btn">Читать далее →</div>
      </div>`).join('') || '<p style="color:#9fb8c2">Активности появятся позже.</p>';
  } catch(e) { console.error(e); }
}

/* ================= ФОРМА ================= */
async function submitRequest(ev){
  ev.preventDefault();
  const f = ev.target, msg = document.getElementById('formMsg');
  try {
    const r = await fetch('/api/requests', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ fio: f.fio.value, contact: f.contact.value, message: f.message.value }) });
    if(!r.ok) throw new Error();
    msg.textContent = '✅ Спасибо! Запрос отправлен.'; f.reset();
  } catch { msg.textContent = '❌ Ошибка отправки.'; }
}
function resetForm(){ const m=document.getElementById('formMsg'); if(m) m.textContent=''; }

/* ================= АДМИНКА ================= */
function toggleAdmin(){ document.getElementById('adminPanel').classList.toggle('open'); checkAuth(); }
async function checkAuth(){
  try {
    const { admin } = await (await fetch('/api/admin/me', { cache: 'no-store' })).json();
    document.getElementById('adminLogin').style.display   = admin ? 'none' : 'block';
    document.getElementById('adminContent').style.display = admin ? 'block' : 'none';
    if(admin) renderAdminAll();
  } catch(e) { console.error(e); }
}
async function loginAdmin(){
  try {
    const r = await fetch('/api/admin/login', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ password: document.getElementById('adminPass').value }) });
    if(!r.ok) throw new Error();
    document.getElementById('loginMsg').textContent = ''; document.getElementById('adminPass').value = ''; checkAuth(); 
  } catch { document.getElementById('loginMsg').textContent = '❌ Неверный пароль'; }
}
async function logoutAdmin(){ await fetch('/api/admin/logout', { method:'POST' }); checkAuth(); }
function adminTab(name){
  document.querySelectorAll('.admin-section').forEach(s=>s.style.display='none');
  document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
  document.getElementById('admin-'+name).style.display='block';
  if(event && event.target) event.target.classList.add('active');
  if(name==='news')     renderAdminNews();
  if(name==='events')   renderAdminEvents();
  if(name==='about')    renderAdminAbout();
  if(name==='activities') renderAdminActivities();
  if(name==='partners') renderAdminPartners();
  if(name==='requests') renderRequestsAdmin();
}
function renderAdminAll(){ renderAdminNews(); renderAdminEvents(); renderAdminAbout(); renderAdminActivities(); renderAdminPartners(); renderRequestsAdmin(); }

/* ================= АДМИН: НОВОСТИ ================= */
async function addNews(){
  const fd = new FormData();
  fd.append('title', document.getElementById('newsTitle').value); fd.append('text', document.getElementById('newsText').value); fd.append('date', document.getElementById('newsDate').value || '');
  if(document.getElementById('newsImage').files[0]) fd.append('image', document.getElementById('newsImage').files[0]);
  const url = editNewsId ? '/api/admin/news/' + editNewsId : '/api/admin/news';
  const method = editNewsId ? 'PUT' : 'POST';
  try {
    if(!(await fetch(url, { method: method, body: fd })).ok) throw new Error();
    cancelEditNews(); loadNews(0); renderAdminNews();
  } catch { alert('Ошибка сохранения.'); }
}
function editNews(id) {
  const n = newsData.find(x => x.id === id); if(!n) return;
  editNewsId = id;
  document.getElementById('newsTitle').value = n.title;
  document.getElementById('newsText').value = n.text;
  document.getElementById('newsDate').value = n.date;
  document.getElementById('newsImage').value = '';
  document.getElementById('newsSubmitBtn').textContent = 'Сохранить';
  document.getElementById('newsCancelBtn').style.display = 'inline-block';
}
function cancelEditNews() {
  editNewsId = null;
  document.getElementById('newsTitle').value = ''; document.getElementById('newsText').value = ''; document.getElementById('newsDate').value = ''; document.getElementById('newsImage').value = '';
  document.getElementById('newsSubmitBtn').textContent = 'Опубликовать'; document.getElementById('newsCancelBtn').style.display = 'none';
}
async function deleteNews(id){ if(confirm('Удалить?')) { await fetch('/api/admin/news/'+id, { method:'DELETE' }); loadNews(0); renderAdminNews(); } }
async function renderAdminNews(){
  const data = await (await fetch('/api/news?page=0&per=100', { cache: 'no-store' })).json();
  document.getElementById('adminNewsList').innerHTML = (data.items || []).map(n=>`
    <div class="admin-item">
      ${n.image ? `<img src="${n.image}" style="max-width:100%;border-radius:6px;margin-bottom:6px">` : ''}
      <h4>${escapeHtml(n.title)}</h4><p>${escapeHtml(n.text)}</p>
      <button class="btn" style="padding:4px 8px;font-size:12px;margin-right:5px;" onclick="editNews(${n.id})">Изменить</button>
      <button class="del" onclick="deleteNews(${n.id})">Удалить</button>
    </div>`).join('') || '<p>Пусто</p>';
}

/* ================= АДМИН: СОБЫТИЯ ================= */
async function addEvent(){
  const fd = new FormData();
  fd.append('title', document.getElementById('eventTitle').value); fd.append('text', document.getElementById('eventText').value); 
  fd.append('date', document.getElementById('eventDate').value || '');
  fd.append('date_end', document.getElementById('eventDateEnd').value || '');
  if(document.getElementById('eventImage').files[0]) fd.append('image', document.getElementById('eventImage').files[0]);
  
  const url = editEventId ? '/api/admin/events/' + editEventId : '/api/admin/events';
  const method = editEventId ? 'PUT' : 'POST';
  try {
    if(!(await fetch(url, { method: method, body: fd })).ok) throw new Error();
    cancelEditEvent(); loadEvents(); renderAdminEvents();
  } catch { alert('Ошибка сохранения.'); }
}
function editEvent(id) {
  const e = eventsData.find(x => x.id === id); if(!e) return;
  editEventId = id;
  document.getElementById('eventTitle').value = e.title;
  document.getElementById('eventText').value = e.text;
  document.getElementById('eventDate').value = e.date;
  document.getElementById('eventDateEnd').value = e.date_end || '';
  document.getElementById('eventImage').value = '';
  document.getElementById('eventSubmitBtn').textContent = 'Сохранить';
  document.getElementById('eventCancelBtn').style.display = 'inline-block';
}
function cancelEditEvent() {
  editEventId = null;
  document.getElementById('eventTitle').value = ''; document.getElementById('eventText').value = ''; document.getElementById('eventDate').value = ''; document.getElementById('eventDateEnd').value = ''; document.getElementById('eventImage').value = '';
  document.getElementById('eventSubmitBtn').textContent = 'Добавить'; document.getElementById('eventCancelBtn').style.display = 'none';
}
async function deleteEvent(id){ if(confirm('Удалить?')) { await fetch('/api/admin/events/'+id, { method:'DELETE' }); loadEvents(); renderAdminEvents(); } }
async function renderAdminEvents(){
  const data = await (await fetch('/api/events', { cache: 'no-store' })).json();
  document.getElementById('adminEventsList').innerHTML = (data.items || []).map(e=>`
    <div class="admin-item">
      ${e.image ? `<img src="${e.image}" style="max-width:100%;border-radius:6px;margin-bottom:6px">` : ''}
      <h4>${escapeHtml(e.title)}</h4>
      <div class="meta">${formatDate(e.date)} ${e.date_end && e.date_end !== e.date ? '— ' + formatDate(e.date_end) : ''}</div>
      <p>${escapeHtml(e.text)}</p>
      <button class="btn" style="padding:4px 8px;font-size:12px;margin-right:5px;" onclick="editEvent(${e.id})">Изменить</button>
      <button class="del" onclick="deleteEvent(${e.id})">Удалить</button>
    </div>`).join('') || '<p>Пусто</p>';
}

/* ================= АДМИН: АКТИВНОСТИ ================= */
async function addActivity(){
  const fd = new FormData();
  fd.append('title', document.getElementById('actTitle').value); fd.append('text', document.getElementById('actText').value);
  if(document.getElementById('actImage').files[0]) fd.append('image', document.getElementById('actImage').files[0]);
  const url = editActivityId ? '/api/admin/activities/' + editActivityId : '/api/admin/activities';
  const method = editActivityId ? 'PUT' : 'POST';
  try {
    if(!(await fetch(url, { method: method, body: fd })).ok) throw new Error();
    cancelEditActivity(); loadActivities(); renderAdminActivities();
  } catch { alert('Ошибка.'); }
}
function editActivity(id) {
  const a = activitiesData.find(x => x.id === id); if(!a) return;
  editActivityId = id;
  document.getElementById('actTitle').value = a.title;
  document.getElementById('actText').value = a.text;
  document.getElementById('actImage').value = '';
  document.getElementById('actSubmitBtn').textContent = 'Сохранить';
  document.getElementById('actCancelBtn').style.display = 'inline-block';
}
function cancelEditActivity() {
  editActivityId = null;
  document.getElementById('actTitle').value = ''; document.getElementById('actText').value = ''; document.getElementById('actImage').value = '';
  document.getElementById('actSubmitBtn').textContent = 'Добавить'; document.getElementById('actCancelBtn').style.display = 'none';
}
async function deleteActivity(id){ if(confirm('Удалить?')) { await fetch('/api/admin/activities/'+id, { method:'DELETE' }); loadActivities(); renderAdminActivities(); } }
async function renderAdminActivities(){
  const data = await (await fetch('/api/activities', { cache: 'no-store' })).json();
  document.getElementById('adminActivitiesList').innerHTML = (data.items || []).map(a=>`
    <div class="admin-item">
      ${a.image ? `<img src="${a.image}" style="max-width:100%;border-radius:6px;margin-bottom:6px">` : ''}
      <h4>${escapeHtml(a.title)}</h4><p>${escapeHtml(a.text)}</p>
      <button class="btn" style="padding:4px 8px;font-size:12px;margin-right:5px;" onclick="editActivity(${a.id})">Изменить</button>
      <button class="del" onclick="deleteActivity(${a.id})">Удалить</button>
    </div>`).join('') || '<p>Пусто</p>';
}

/* ================= АДМИН: О НАС ================= */
async function addAbout(){
  const fd = new FormData();
  fd.append('name', document.getElementById('aboutName').value); fd.append('text', document.getElementById('aboutText').value);
  if(document.getElementById('aboutImage').files[0]) fd.append('image', document.getElementById('aboutImage').files[0]);
  const url = editAboutId ? '/api/admin/about/' + editAboutId : '/api/admin/about';
  const method = editAboutId ? 'PUT' : 'POST';
  try {
    if(!(await fetch(url, { method: method, body: fd })).ok) throw new Error();
    cancelEditAbout(); loadAbout(); renderAdminAbout();
  } catch { alert('Ошибка.'); }
}
function editAbout(id) {
  const a = aboutData.find(x => x.id === id); if(!a) return;
  editAboutId = id;
  document.getElementById('aboutName').value = a.name;
  document.getElementById('aboutText').value = a.text;
  document.getElementById('aboutImage').value = '';
  document.getElementById('aboutSubmitBtn').textContent = 'Сохранить';
  document.getElementById('aboutCancelBtn').style.display = 'inline-block';
}
function cancelEditAbout() {
  editAboutId = null;
  document.getElementById('aboutName').value = ''; document.getElementById('aboutText').value = ''; document.getElementById('aboutImage').value = '';
  document.getElementById('aboutSubmitBtn').textContent = 'Добавить'; document.getElementById('aboutCancelBtn').style.display = 'none';
}
async function deleteAbout(id){ if(confirm('Удалить?')) { await fetch('/api/admin/about/'+id, { method:'DELETE' }); loadAbout(); renderAdminAbout(); } }
async function renderAdminAbout(){
  const data = await (await fetch('/api/about', { cache: 'no-store' })).json();
  document.getElementById('adminAboutList').innerHTML = (data.items || []).map(a=>`
    <div class="admin-item">
      ${a.image ? `<img src="${a.image}" style="max-width:100%;border-radius:6px;margin-bottom:6px">` : ''}
      <h4>${escapeHtml(a.name)}</h4><p>${escapeHtml(a.text)}</p>
      <button class="btn" style="padding:4px 8px;font-size:12px;margin-right:5px;" onclick="editAbout(${a.id})">Изменить</button>
      <button class="del" onclick="deleteAbout(${a.id})">Удалить</button>
    </div>`).join('') || '<p>Пусто</p>';
}

/* ================= АДМИН: ПАРТНЕРЫ ================= */
async function addPartner(){
  const fd = new FormData();
  fd.append('name', document.getElementById('partnerName').value); fd.append('text', document.getElementById('partnerText').value);
  if(document.getElementById('partnerImage').files[0]) fd.append('image', document.getElementById('partnerImage').files[0]);
  const url = editPartnerId ? '/api/admin/partners/' + editPartnerId : '/api/admin/partners';
  const method = editPartnerId ? 'PUT' : 'POST';
  try {
    if(!(await fetch(url, { method: method, body: fd })).ok) throw new Error();
    cancelEditPartner(); loadPartners(); renderAdminPartners();
  } catch { alert('Ошибка сохранения партнёра.'); }
}
function editPartner(id) {
  const p = partnersData.find(x => x.id === id); if(!p) return;
  editPartnerId = id;
  document.getElementById('partnerName').value = p.name;
  document.getElementById('partnerText').value = p.text || '';
  document.getElementById('partnerImage').value = '';
  document.getElementById('partnerSubmitBtn').textContent = 'Сохранить';
  document.getElementById('partnerCancelBtn').style.display = 'inline-block';
}
function cancelEditPartner() {
  editPartnerId = null;
  document.getElementById('partnerName').value = ''; document.getElementById('partnerText').value = ''; document.getElementById('partnerImage').value = '';
  document.getElementById('partnerSubmitBtn').textContent = 'Добавить'; document.getElementById('partnerCancelBtn').style.display = 'none';
}
async function deletePartner(id){ if(confirm('Удалить партнёра?')) { await fetch('/api/admin/partners/'+id, { method:'DELETE' }); loadPartners(); renderAdminPartners(); } }
async function renderAdminPartners(){
  const data = await (await fetch('/api/partners', { cache: 'no-store' })).json();
  document.getElementById('adminPartnersList').innerHTML = (data.items || []).map(p=>`
    <div class="admin-item">
      ${p.image ? `<img src="${p.image}" style="max-width:100px; border-radius:6px; margin-bottom:6px;">` : ''}
      <h4>${escapeHtml(p.name)}</h4><p>${escapeHtml(p.text || '')}</p>
      <button class="btn" style="padding:4px 8px;font-size:12px;margin-right:5px;" onclick="editPartner(${p.id})">Изменить</button>
      <button class="del" onclick="deletePartner(${p.id})">Удалить</button>
    </div>`).join('') || '<p>Пусто</p>';
}

/* ================= АДМИН: ЗАПРОСЫ ================= */
async function renderRequestsAdmin(){
  const el = document.getElementById('requestsList'); if (!el) return; 
  try {
    const r = await fetch('/api/admin/requests', { cache: 'no-store' }); if (!r.ok) throw new Error();
    const data = await r.json(); const items = data.items || []; currentRequestsCount = items.length;
    if(!items.length){ el.innerHTML = '<p style="color:#9fb8c2">Запросов пока нет.</p>'; return; }
    el.innerHTML = items.map(rq=>`<div class="admin-item"><h4>${escapeHtml(rq.fio)}</h4><div class="meta">${escapeHtml(rq.contact)} · ${formatDate(rq.created_at)}</div><p>${escapeHtml(rq.message)}</p>${rq.reply ? `<div class="reply"><strong>Ответ:</strong><br>${escapeHtml(rq.reply)}</div>` : ''}<textarea rows="2" id="reply-${rq.id}">${rq.reply ? escapeHtml(rq.reply) : ''}</textarea><button class="btn btn-primary" style="margin-top:6px" onclick="replyRequest(${rq.id})">Сохранить ответ</button><button class="del" onclick="deleteRequest(${rq.id})">Удалить</button></div>`).join('');
  } catch (e) { el.innerHTML = '<p style="color:#e05a5a">Ошибка загрузки.</p>'; }
}
async function replyRequest(id){
  const val = document.getElementById('reply-'+id).value.trim(); if(!val) return;
  await fetch(`/api/admin/requests/${id}/reply`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ reply: val }) });
  renderRequestsAdmin(); alert('Ответ сохранен!');
}
async function deleteRequest(id){ if(confirm('Удалить?')) { await fetch('/api/admin/requests/'+id, { method:'DELETE' }); renderRequestsAdmin(); } }

/* ================= УТИЛИТЫ ================= */
function escapeHtml(s){ return (s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function formatDate(d){ if(!d) return ''; const dt = new Date(d); return isNaN(dt) ? d : dt.toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'}); }

document.addEventListener('DOMContentLoaded', () => { 
  loadNews(0); loadEvents(); loadAbout(); loadActivities(); loadPartners(); 
  setInterval(async () => {
    const reqTab = document.getElementById('admin-requests');
    if (reqTab && reqTab.style.display === 'block') {
      if (document.activeElement && document.activeElement.tagName === 'TEXTAREA') return;
      try {
        const r = await fetch('/api/admin/requests', { cache: 'no-store' });
        if (r.ok) { const d = await r.json(); if ((d.items || []).length !== currentRequestsCount) renderRequestsAdmin(); }
      } catch(e) {}
    }
  }, 15000);
});
