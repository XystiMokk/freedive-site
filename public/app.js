const NEWS_PER_PAGE = 3;
let currentNewsPage = 0, totalNewsPages = 1;
let currentRequestsCount = -1; // Для автообновления заявок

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
  if(id==='contact') resetForm();
}

/* ================= НОВОСТИ ================= */
async function loadNews(page=0){
  try {
    const r = await fetch(`/api/news?page=${page}&per=${NEWS_PER_PAGE}`, { cache: 'no-store' });
    const d = await r.json();
    currentNewsPage = d.page; totalNewsPages = d.pages;
    const list = document.getElementById('newsList');
    if(!list) return;
    list.innerHTML = d.items.map(n=>`
      <article class="card">
        ${n.image ? `<img src="${n.image}" alt="">` : ''}
        <div class="card-date">${formatDate(n.date)}</div>
        <h3>${escapeHtml(n.title)}</h3>
        <p>${escapeHtml(n.text)}</p>
      </article>`).join('') || '<p style="color:#9fb8c2">Пока нет новостей.</p>';
    const pi = document.getElementById('pageInfo');
    if(pi) pi.textContent = `${d.page+1} / ${d.pages}`;
  } catch(e) { console.error(e); }
}

function nextPage(){ if(currentNewsPage > 0) loadNews(currentNewsPage-1); }
function prevPage(){ if(currentNewsPage < totalNewsPages-1) loadNews(currentNewsPage+1); }

/* ================= СОБЫТИЯ ================= */
async function loadEvents(){
  try {
    const r = await fetch('/api/events', { cache: 'no-store' });
    const d = await r.json();
    const list = document.getElementById('eventsList');
    if(!list) return;
    list.innerHTML = d.items.map(e=>`
      <article class="card">
        ${e.image ? `<img src="${e.image}" alt="">` : ''}
        <div class="card-date">${formatDate(e.date)}</div>
        <h3>${escapeHtml(e.title)}</h3>
        <p>${escapeHtml(e.text)}</p>
      </article>`).join('') || '<p style="color:#9fb8c2">Активных событий пока нет.</p>';
  } catch(e) { console.error(e); }
}

/* ================= ФОРМА ОБРАТНОЙ СВЯЗИ ================= */
async function submitRequest(ev){
  ev.preventDefault();
  const f = ev.target, msg = document.getElementById('formMsg');
  try {
    const r = await fetch('/api/requests', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ fio: f.fio.value.trim(), contact: f.contact.value.trim(), message: f.message.value.trim() })
    });
    if(!r.ok) throw new Error();
    msg.textContent = '✅ Спасибо! Запрос отправлен.';
    f.reset();
  } catch { msg.textContent = '❌ Ошибка отправки.'; }
}
function resetForm(){ const m=document.getElementById('formMsg'); if(m) m.textContent=''; }

/* ================= АДМИНКА ================= */
function toggleAdmin(){
  document.getElementById('adminPanel').classList.toggle('open');
  checkAuth();
}

async function checkAuth(){
  try {
    const { admin } = await (await fetch('/api/admin/me', { cache: 'no-store' })).json();
    document.getElementById('adminLogin').style.display   = admin ? 'none' : 'block';
    document.getElementById('adminContent').style.display = admin ? 'block' : 'none';
    if(admin) renderAdminAll();
  } catch(e) { console.error(e); }
}

async function loginAdmin(){
  const pass = document.getElementById('adminPass').value;
  const msg  = document.getElementById('loginMsg');
  try {
    const r = await fetch('/api/admin/login', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ password: pass })
    });
    if(!r.ok) throw new Error();
    msg.textContent = '';
    document.getElementById('adminPass').value = '';
    checkAuth(); 
  } catch { msg.textContent = '❌ Неверный пароль'; }
}

async function logoutAdmin(){
  await fetch('/api/admin/logout', { method:'POST' });
  checkAuth();
}

function adminTab(name){
  document.querySelectorAll('.admin-section').forEach(s=>s.style.display='none');
  document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
  document.getElementById('admin-'+name).style.display='block';
  if(event && event.target) event.target.classList.add('active');
  
  if(name==='news')     renderAdminNews();
  if(name==='events')   renderAdminEvents();
  if(name==='requests') renderRequestsAdmin();
}

function renderAdminAll(){ 
  renderAdminNews(); 
  renderAdminEvents(); 
  renderRequestsAdmin(); 
}

/* ================= АДМИН: НОВОСТИ ================= */
async function addNews(){
  const title = document.getElementById('newsTitle') ? document.getElementById('newsTitle').value.trim() : '';
  const text  = document.getElementById('newsText') ? document.getElementById('newsText').value.trim() : '';
  const file  = document.getElementById('newsImage') ? document.getElementById('newsImage').files[0] : null;
  const date  = document.getElementById('newsDate') ? document.getElementById('newsDate').value : '';
  
  if(!title || !text) return alert('Заполните заголовок и текст');

  const fd = new FormData();
  fd.append('title', title); fd.append('text', text); fd.append('date', date || '');
  if(file) fd.append('image', file);

  try {
    const r = await fetch('/api/admin/news', { method:'POST', body: fd });
    if(!r.ok) throw new Error();
    
    if(document.getElementById('newsTitle')) document.getElementById('newsTitle').value = '';
    if(document.getElementById('newsText')) document.getElementById('newsText').value = '';
    if(document.getElementById('newsImage')) document.getElementById('newsImage').value = '';
    
    loadNews(0); 
    renderAdminNews();
  } catch { alert('Ошибка при добавлении новости.'); }
}

async function deleteNews(id){
  if(!confirm('Удалить новость?')) return;
  await fetch('/api/admin/news/'+id, { method:'DELETE' });
  loadNews(0); renderAdminNews();
}

async function renderAdminNews(){
  try {
    const { items } = await (await fetch('/api/news?page=0&per=100', { cache: 'no-store' })).json();
    document.getElementById('adminNewsList').innerHTML = items.map(n=>`
      <div class="admin-item">
        ${n.image ? `<img src="${n.image}" style="max-width:100%;border-radius:6px;margin-bottom:6px">` : ''}
        <h4>${escapeHtml(n.title)}</h4><p>${escapeHtml(n.text)}</p>
        <button class="del" onclick="deleteNews(${n.id})">Удалить</button>
      </div>`).join('') || '<p>Пусто</p>';
  } catch(e) { console.error(e); }
}

/* ================= АДМИН: СОБЫТИЯ ================= */
async function addEvent(){
  const title = document.getElementById('eventTitle') ? document.getElementById('eventTitle').value.trim() : '';
  const text  = document.getElementById('eventText') ? document.getElementById('eventText').value.trim() : '';
  const file  = document.getElementById('eventImage') ? document.getElementById('eventImage').files[0] : null;
  const date  = document.getElementById('eventDate') ? document.getElementById('eventDate').value : '';

  if(!title || !text) return alert('Заполните данные');

  const fd = new FormData();
  fd.append('title', title); fd.append('text', text); fd.append('date', date || '');
  if(file) fd.append('image', file);

  try {
    const r = await fetch('/api/admin/events', { method:'POST', body: fd });
    if(!r.ok) throw new Error();
    if(document.getElementById('eventTitle')) document.getElementById('eventTitle').value = '';
    if(document.getElementById('eventText')) document.getElementById('eventText').value  = '';
    if(document.getElementById('eventImage')) document.getElementById('eventImage').value = '';
    loadEvents(); renderAdminEvents();
  } catch { alert('Ошибка при добавлении события.'); }
}

async function deleteEvent(id){
  if(!confirm('Удалить событие?')) return;
  await fetch('/api/admin/events/'+id, { method:'DELETE' });
  loadEvents(); renderAdminEvents();
}

async function renderAdminEvents(){
  try {
    const { items } = await (await fetch('/api/events', { cache: 'no-store' })).json();
    document.getElementById('adminEventsList').innerHTML = items.map(e=>`
      <div class="admin-item">
        ${e.image ? `<img src="${e.image}" style="max-width:100%;border-radius:6px;margin-bottom:6px">` : ''}
        <h4>${escapeHtml(e.title)}</h4><p>${escapeHtml(e.text)}</p>
        <button class="del" onclick="deleteEvent(${e.id})">Удалить</button>
      </div>`).join('') || '<p>Пусто</p>';
  } catch(e) { console.error(e); }
}

/* ================= АДМИН: ЗАПРОСЫ ================= */
async function renderRequestsAdmin(){
  const el = document.getElementById('requestsList');
  if (!el) return; 
  
  try {
    const r = await fetch('/api/admin/requests', { cache: 'no-store' });
    if (!r.ok) throw new Error('Auth error');
    const data = await r.json();
    const items = data.items || [];
    
    currentRequestsCount = items.length; // Запоминаем количество
    
    if(!items.length){ 
      el.innerHTML = '<p style="color:#9fb8c2">Запросов пока нет.</p>'; 
      return; 
    }
    
    el.innerHTML = items.map(rq=>`
      <div class="admin-item">
        <h4>${escapeHtml(rq.fio)}</h4>
        <div class="meta">${escapeHtml(rq.contact)} · ${formatDate(rq.created_at)}</div>
        <p>${escapeHtml(rq.message)}</p>
        ${rq.reply ? `<div class="reply"><strong>Ответ:</strong><br>${escapeHtml(rq.reply)}</div>` : ''}
        <textarea rows="2" id="reply-${rq.id}">${rq.reply ? escapeHtml(rq.reply) : ''}</textarea>
        <button class="btn btn-primary" style="margin-top:6px" onclick="replyRequest(${rq.id})">Сохранить ответ</button>
        <button class="del" onclick="deleteRequest(${rq.id})">Удалить</button>
      </div>`).join('');
  } catch (e) {
    console.error(e);
    el.innerHTML = '<p style="color:#e05a5a">Ошибка загрузки. Выйдите и зайдите заново.</p>';
  }
}

async function replyRequest(id){
  const val = document.getElementById('reply-'+id).value.trim();
  if(!val) return;
  try {
    await fetch(`/api/admin/requests/${id}/reply`, {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ reply: val })
    });
    renderRequestsAdmin();
    alert('Ответ сохранен в базе!');
  } catch (e) { alert('Ошибка при сохранении'); }
}

async function deleteRequest(id){
  if(!confirm('Удалить запрос?')) return;
  await fetch('/api/admin/requests/'+id, { method:'DELETE' });
  renderRequestsAdmin();
}

/* ================= УТИЛИТЫ ================= */
function escapeHtml(s){ return (s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function formatDate(d){ if(!d) return ''; const dt = new Date(d); return isNaN(dt) ? d : dt.toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'}); }

/* ================= ИНИЦИАЛИЗАЦИЯ И АВТООБНОВЛЕНИЕ ================= */
document.addEventListener('DOMContentLoaded', () => { 
  loadNews(0); 
  loadEvents(); 

  // Каждые 15 секунд проверяем новые заявки
  setInterval(async () => {
    const reqTab = document.getElementById('admin-requests');
    
    // Проверяем только если открыта вкладка "Запросы" в админке
    if (reqTab && reqTab.style.display === 'block') {
      // Если пользователь сейчас печатает ответ в поле ввода — не мешаем ему
      const activeEl = document.activeElement;
      if (activeEl && activeEl.tagName === 'TEXTAREA') return;

      try {
        const r = await fetch('/api/admin/requests', { cache: 'no-store' });
        if (r.ok) {
          const data = await r.json();
          const items = data.items || [];
          
          // Если количество заявок изменилось (пришла новая) — обновляем список
          if (items.length !== currentRequestsCount) {
            renderRequestsAdmin();
          }
        }
      } catch(e) {}
    }
  }, 15000); // 15 секунд
});
