/* =====================================================================
   LMS Bồi dưỡng HSG Toán — Cô Nguyễn Yến Thy · Tâm Trí Education
   Chạy hoàn toàn trên trình duyệt (GitHub Pages) + Supabase (tài khoản,
   phân quyền, kho tài liệu riêng tư).
   ===================================================================== */
(() => {
'use strict';
const CFG = window.LMS_CONFIG || {};
const app = document.getElementById('app'), nav = document.getElementById('nav'), whoEl = document.getElementById('who');
document.getElementById('brand').textContent = CFG.BRAND || '';
document.getElementById('sitetitle').textContent = CFG.SITE_TITLE || 'Bồi dưỡng HSG Toán';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KIND = {cd:'Chuyên đề', de:'Đề thi'};
const KHOI = ['6','7','8','9','10','11','12'];
const GROUPS = ['Số học','Đại số','Hình học','Bất đẳng thức','Tổ hợp – Rời rạc','Thống kê – Xác suất','Tổng hợp'];
const LV = ['Khóa','Đề','Đề + Đáp án'];
const LOCK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const OPEN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';

function toast(m, ms = 3200) { const n = document.createElement('div'); n.className = 'toast'; n.textContent = m; document.body.appendChild(n); setTimeout(() => n.remove(), ms); }
function fail(e) { console.error(e); toast('Lỗi: ' + (e && (e.message || e.error_description) || e)); }

// ---------- Supabase ----------
const configured = CFG.SUPABASE_URL && !/XXXX/.test(CFG.SUPABASE_URL) && CFG.SUPABASE_ANON_KEY && !/DAN_ANON/.test(CFG.SUPABASE_ANON_KEY);
if (!configured) {
  app.innerHTML = '<div class="pane"><h2>Chưa cấu hình</h2><p>Mở tệp <b>config.js</b> và điền <b>SUPABASE_URL</b> cùng <b>SUPABASE_ANON_KEY</b> của dự án Supabase (xem README.md).</p></div>';
  return;
}
const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {auth: {persistSession: true, detectSessionInUrl: true}});

// ---------- state ----------
const S = {
  user: null, profile: null, teacher: false,
  items: [], grants: {}, progress: {},             // student view: grants[item]=level
  students: [], allGrants: [], allProgress: [],    // teacher view
  view: 'lib', f: {set: '', khoi: '', grp: '', q: '', st: ''}, open: null, dtab: 'de',
  sel: null, stu: null, recovery: false
};

// ---------- math rendering of imported documents ----------
const KM = {'\\iddots': '\\cdot^{\\cdot^{\\cdot}}'};
function km(el) { try { katex.render(el.dataset.tex, el, {throwOnError: false, macros: KM, strict: false}); } catch (e) { el.textContent = el.dataset.tex; } }
function rich(arr, img, host) {
  for (const b of arr) {
    if (b.h != null) { const h = document.createElement('h4'); h.textContent = b.h; host.appendChild(h); continue; }
    if (b.tb) {
      const t = document.createElement('table'); t.className = 'rt';
      for (const row of b.tb) { const tr = t.insertRow(); for (const cell of row) { const td = tr.insertCell(); rich(cell, img, td); } }
      const w = document.createElement('div'); w.className = 'scroll'; w.appendChild(t); host.appendChild(w); continue;
    }
    const p = document.createElement('p'); if (b.c) p.className = 'ctr';
    for (const x of b.p || []) {
      if (typeof x === 'string') { x.replace(/\t/g, '  ').split('\n').forEach((t, i) => { if (i) p.appendChild(document.createElement('br')); if (t) p.appendChild(document.createTextNode(t)); }); }
      else if (x.b != null) { const e = document.createElement('b'); e.textContent = x.b; p.appendChild(e); }
      else if (x.m != null) { const e = document.createElement('span'); e.className = 'mx'; e.dataset.tex = String(x.m); km(e); p.appendChild(e); }
      else if (x.i) { const src = img && img[x.i]; if (typeof src === 'string' && src.startsWith('data:image/')) { const e = document.createElement('img'); e.src = src; e.alt = 'Hình vẽ'; e.loading = 'lazy'; e.style.width = Math.min(+x.w || 200, 860) + 'px'; p.appendChild(e); } }
    }
    host.appendChild(p);
  }
}
const fcache = new Map(); let loadTok = 0;
async function loadParts(paths, host) {
  const tok = ++loadTok; host.innerHTML = '<p class="muted">Đang tải tài liệu…</p>';
  const bar = document.createElement('div'); bar.className = 'prog'; bar.innerHTML = '<i style="width:0"></i>';
  host.appendChild(bar);
  let first = true;
  try {
    for (let k = 0; k < paths.length; k++) {
      const p = paths[k]; if (!/^c\/[A-Za-z0-9_-]+\/(de|da)-\d+\.json$/.test(p)) continue;
      let d = fcache.get(p);
      if (!d) {
        const {data, error} = await sb.storage.from('content').download(p);
        if (error) throw error;
        d = JSON.parse(await data.text()); if (fcache.size > 12) fcache.clear(); fcache.set(p, d);
      }
      if (tok !== loadTok) return;
      if (first) { host.innerHTML = ''; first = false; }
      rich(d.b || [], d.img || {}, host);
      await new Promise(r => setTimeout(r, 0));
    }
    if (first) host.innerHTML = '<p class="muted">Phần này chưa có nội dung.</p>';
  } catch (e) {
    if (tok === loadTok) host.innerHTML = '<div class="note err">Không tải được tài liệu (' + esc(e.message || e.error || e) + '). Có thể cô chưa cấp quyền phần này.</div>';
  }
}

// ---------- auth ----------
function authView(mode = 'in', msg = '') {
  nav.innerHTML = ''; whoEl.innerHTML = '';
  const tabs = [['in','Đăng nhập'],['up','Đăng ký'],['fg','Quên mật khẩu']];
  app.innerHTML = '<div class="auth pane"><div class="tabsx">' + tabs.map(([k, v]) => '<button data-m="' + k + '" class="' + (mode === k ? 'on' : '') + '">' + v + '</button>').join('') + '</div>' +
    (msg ? '<div class="note">' + esc(msg) + '</div>' : '') +
    '<form id="af">' +
    (mode === 'up' ? '<label for="fn">Họ và tên học sinh</label><input id="fn" required autocomplete="name">' : '') +
    '<label for="em">Email</label><input id="em" type="email" required autocomplete="email">' +
    (mode !== 'fg' ? '<label for="pw">Mật khẩu' + (mode === 'up' ? ' (ít nhất 6 ký tự)' : '') + '</label><input id="pw" type="password" required minlength="6" autocomplete="' + (mode === 'up' ? 'new-password' : 'current-password') + '">' : '') +
    '<div class="acts"><button type="submit">' + (mode === 'in' ? 'Đăng nhập' : mode === 'up' ? 'Tạo tài khoản' : 'Gửi email đặt lại mật khẩu') + '</button></div></form>' +
    (mode === 'up' ? '<p class="small muted">Sau khi đăng ký, em mở email để xác nhận (nếu có), rồi chờ cô duyệt tài khoản.</p>' : '') + '</div>';
  app.querySelectorAll('[data-m]').forEach(b => b.onclick = () => authView(b.dataset.m));
  document.getElementById('af').onsubmit = async e => {
    e.preventDefault(); const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
    const em = document.getElementById('em').value.trim(), pw = document.getElementById('pw')?.value;
    try {
      if (mode === 'in') { const {error} = await sb.auth.signInWithPassword({email: em, password: pw}); if (error) throw error; }
      else if (mode === 'up') {
        const fn = document.getElementById('fn').value.trim();
        const {data, error} = await sb.auth.signUp({email: em, password: pw, options: {data: {full_name: fn}, emailRedirectTo: location.origin + location.pathname}});
        if (error) throw error;
        if (!data.session) authView('in', 'Đã tạo tài khoản. Em mở email để xác nhận, sau đó đăng nhập và chờ cô duyệt.');
      } else {
        const {error} = await sb.auth.resetPasswordForEmail(em, {redirectTo: location.origin + location.pathname});
        if (error) throw error; authView('in', 'Đã gửi email đặt lại mật khẩu. Em mở email và bấm vào đường dẫn.');
      }
    } catch (err) { btn.disabled = false; toast(viErr(err)); }
  };
}
function viErr(e) {
  const m = (e && e.message) || String(e);
  if (/Invalid login/i.test(m)) return 'Sai email hoặc mật khẩu.';
  if (/Email not confirmed/i.test(m)) return 'Email chưa được xác nhận. Em mở hộp thư để xác nhận trước.';
  if (/already registered/i.test(m)) return 'Email này đã có tài khoản. Em hãy đăng nhập.';
  if (/rate limit/i.test(m)) return 'Thao tác quá nhanh, em thử lại sau ít phút.';
  return m;
}
function newPasswordView() {
  app.innerHTML = '<div class="auth pane"><h2>Đặt mật khẩu mới</h2><form id="np"><label for="p1">Mật khẩu mới</label><input id="p1" type="password" minlength="6" required autocomplete="new-password"><div class="acts"><button>Lưu mật khẩu</button></div></form></div>';
  document.getElementById('np').onsubmit = async e => {
    e.preventDefault();
    const {error} = await sb.auth.updateUser({password: document.getElementById('p1').value});
    if (error) return toast(viErr(error));
    S.recovery = false; toast('Đã đổi mật khẩu.'); boot();
  };
}

sb.auth.onAuthStateChange((ev, session) => {
  if (ev === 'PASSWORD_RECOVERY') { S.recovery = true; newPasswordView(); return; }
  if (ev === 'SIGNED_IN' && !S.user) boot();
  if (ev === 'SIGNED_OUT') { S.user = null; authView(); }
});

async function boot() {
  if (S.recovery) return;
  const {data: {session}} = await sb.auth.getSession();
  if (!session) return authView();
  S.user = session.user;
  const [{data: t}, {data: p}] = await Promise.all([sb.rpc('is_teacher'), sb.from('profiles').select('*').eq('id', S.user.id).maybeSingle()]);
  S.teacher = !!t; S.profile = p || {full_name: '', status: 'pending'};
  whoEl.innerHTML = '<span><b>' + esc(S.profile.full_name || S.user.email) + '</b>' + (S.teacher ? 'Giáo viên' : 'Học sinh' + (S.profile.cls ? ' · ' + esc(S.profile.cls) : '')) + '</span><button id="lo">Đăng xuất</button>';
  document.getElementById('lo').onclick = () => sb.auth.signOut();
  if (S.teacher) { S.view = 'dash'; await loadTeacher(); }
  else if (S.profile.status !== 'active') return pendingView();
  else { S.view = 'lib'; await loadStudent(); }
  render();
}
function pendingView() {
  nav.innerHTML = '';
  const blocked = S.profile.status === 'blocked';
  app.innerHTML = '<div class="pane auth"><h2>' + (blocked ? 'Tài khoản đang bị khóa' : 'Chờ cô duyệt tài khoản') + '</h2><p>' +
    (blocked ? 'Em liên hệ cô để được mở lại.' : 'Cô sẽ duyệt và cấp quyền từng chuyên đề cho em. Em quay lại sau nhé.') + '</p>' +
    '<label for="nm">Họ và tên (để cô nhận ra em)</label><input id="nm" value="' + esc(S.profile.full_name || '') + '"><div class="acts"><button id="sv">Lưu họ tên</button><button class="ghost" id="rl">Kiểm tra lại</button></div></div>';
  document.getElementById('sv').onclick = async () => { const {error} = await sb.rpc('update_my_name', {n: document.getElementById('nm').value.trim()}); error ? fail(error) : toast('Đã lưu.'); };
  document.getElementById('rl').onclick = () => { S.user = null; boot(); };
}

// ---------- data ----------
async function all(q) { // page through results (PostgREST returns max 1000 rows)
  let out = [], from = 0;
  for (;;) { const {data, error} = await q().range(from, from + 999); if (error) throw error; out = out.concat(data); if (data.length < 1000) return out; from += 1000; }
}
async function loadStudent() {
  try {
    const [items, gr, pr] = await Promise.all([
      all(() => sb.from('items').select('id,title,kind,khoi,grp,set_name,ord,descr,token,de_files,da_files').order('ord')),
      all(() => sb.from('grants').select('item_id,level').eq('student_id', S.user.id)),
      all(() => sb.from('progress').select('item_id,opened_at,done_at').eq('student_id', S.user.id))]);
    S.items = items; S.grants = Object.fromEntries(gr.map(g => [g.item_id, g.level])); S.progress = Object.fromEntries(pr.map(p => [p.item_id, p]));
  } catch (e) { fail(e); }
}
async function loadTeacher() {
  try {
    const [items, st, gr, pr] = await Promise.all([
      all(() => sb.from('items').select('*').order('ord')),
      all(() => sb.from('profiles').select('*').order('created_at', {ascending: false})),
      all(() => sb.from('grants').select('student_id,item_id,level')),
      all(() => sb.from('progress').select('student_id,item_id,opened_at,done_at'))]);
    S.items = items; S.students = st.filter(s => s.id !== S.user.id); S.allGrants = gr; S.allProgress = pr;
  } catch (e) { fail(e); }
}

// ---------- shared helpers ----------
const sets = () => [...new Set(S.items.map(i => i.set_name).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
const sortItems = a => a.sort((x, y) => String(x.set_name).localeCompare(String(y.set_name), 'vi') || (x.ord - y.ord) || String(x.title).localeCompare(y.title, 'vi'));
function filterBar(extra = '') {
  const f = S.f;
  return '<div class="bar">' +
    '<select data-f="set" aria-label="Bộ tài liệu"><option value="">Tất cả bộ tài liệu</option>' + sets().map(x => '<option' + (f.set === x ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select>' +
    '<select data-f="khoi" aria-label="Khối"><option value="">Tất cả các khối</option>' + KHOI.map(k => '<option value="' + k + '"' + (f.khoi === k ? ' selected' : '') + '>Khối ' + k + '</option>').join('') + '</select>' +
    '<select data-f="grp" aria-label="Mảng kiến thức"><option value="">Tất cả mảng</option>' + GROUPS.map(g => '<option' + (f.grp === g ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select>' +
    '<input data-f="q" placeholder="Tìm theo tên…" value="' + esc(f.q) + '">' + extra + '</div>';
}
function applyF(list) {
  const f = S.f, q = f.q.trim().toLowerCase();
  return list.filter(i => (!f.set || i.set_name === f.set) && (!f.khoi || i.khoi === f.khoi) && (!f.grp || i.grp === f.grp) && (!q || String(i.title).toLowerCase().includes(q)));
}
function tags(i) {
  return (i.set_name ? '<span class="tag">' + esc(i.set_name) + '</span>' : '') + (i.grp ? '<span class="tag">' + esc(i.grp) + '</span>' : '') + (i.khoi ? '<span class="tag">Khối ' + esc(i.khoi) + '</span>' : '');
}
function setNav(list) {
  nav.innerHTML = list.map(([k, v]) => '<button data-v="' + k + '" class="' + (S.view === k ? 'on' : '') + '">' + v + '</button>').join('');
  nav.querySelectorAll('button').forEach(b => b.onclick = () => { S.view = b.dataset.v; S.open = null; loadTok++; render(); });
}

function render() {
  if (S.teacher) { setNav([['dash','Tổng quan'],['stu','Học sinh & quyền'],['lib','Kho tài liệu'],['imp','Nhập tài liệu'],['help','Hướng dẫn']]); tRender(); }
  else { setNav([['lib','Thư viện của em'],['me','Tiến độ']]); sRender(); }
  bindFilters();
}
function bindFilters() {
  app.querySelectorAll('[data-f]').forEach(el => {
    const ev = el.tagName === 'INPUT' ? 'input' : 'change';
    el.addEventListener(ev, () => {
      S.f[el.dataset.f] = el.value;
      if (el.tagName === 'INPUT') { clearTimeout(bindFilters.t); bindFilters.t = setTimeout(() => { render(); const n = app.querySelector('[data-f=' + el.dataset.f + ']'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 300); }
      else render();
    });
  });
}

// ===================== STUDENT =====================
function sRender() {
  if (S.open) return reader(S.items.find(i => i.id === S.open), S.grants[S.open] || 0, false);
  if (S.view === 'me') return sProgress();
  const st = S.f.st;
  let list = applyF(S.items.slice());
  if (st === 'open') list = list.filter(i => S.grants[i.id]); else if (st === 'lock') list = list.filter(i => !S.grants[i.id]); else if (st === 'done') list = list.filter(i => S.progress[i.id]?.done_at);
  list = sortItems(list).sort((a, b) => (!!S.grants[b.id]) - (!!S.grants[a.id]));
  const nOpen = Object.keys(S.grants).length;
  app.innerHTML = '<div class="note">Chào <b>' + esc(S.profile.full_name || '') + '</b>! Em đang được mở <b>' + nOpen + '</b> tài liệu. Phần có ổ khóa sẽ mở khi cô cấp quyền.</div>' +
    filterBar('<select data-f="st" aria-label="Trạng thái"><option value="">Tất cả</option><option value="open"' + (st === 'open' ? ' selected' : '') + '>Đã mở</option><option value="lock"' + (st === 'lock' ? ' selected' : '') + '>Đang khóa</option><option value="done"' + (st === 'done' ? ' selected' : '') + '>Đã học xong</option></select>') +
    (list.length ? '<div class="grid">' + list.map(sCard).join('') + '</div>' : '<div class="empty">Không có tài liệu nào ở mục này.</div>');
  app.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openItem(b.dataset.open));
}
function sCard(i) {
  const lv = S.grants[i.id] || 0, pr = S.progress[i.id];
  const body = '<h3>' + esc(i.title) + '</h3><div>' + tags(i) + '</div>' + (i.descr ? '<div class="small muted">' + esc(i.descr) + '</div>' : '');
  if (!lv) return '<div class="card lock">' + body + '<div class="st">' + LOCK + 'Chưa mở</div></div>';
  return '<button class="card" data-open="' + esc(i.id) + '">' + body + '<div class="st ok">' + OPEN + (lv === 2 ? 'Đề + Đáp án' : 'Đề') + (pr?.done_at ? ' · Đã học xong' : pr?.opened_at ? ' · Đã xem' : '') + '</div></button>';
}
async function openItem(id) {
  S.open = id; S.dtab = 'de'; render(); scrollTo(0, 0);
  if (!S.teacher && !S.progress[id]) {
    const row = {student_id: S.user.id, item_id: id, opened_at: new Date().toISOString()};
    S.progress[id] = row; const {error} = await sb.from('progress').upsert(row); if (error) console.warn(error);
  }
}
function reader(it, lv, asTeacher) {
  if (!it) { S.open = null; return render(); }
  const hasDa = (it.da_files || []).length > 0, canDa = asTeacher || lv === 2;
  const pr = S.progress[it.id];
  app.innerHTML = '<div class="sheet"><div class="bar noprint"><button class="ghost" id="bk">← Quay lại</button><button class="ghost" id="pp">In / lưu PDF</button>' +
    (!asTeacher ? '<button class="' + (pr?.done_at ? 'ghost' : '') + '" id="dn">' + (pr?.done_at ? 'Đã học xong ✓' : 'Đánh dấu đã học xong') + '</button>' : '') + '</div>' +
    '<div>' + tags(it) + '</div><h2>' + esc(it.title) + '</h2><div class="small muted">' + esc(CFG.BRAND || '') + '</div>' +
    '<div class="dtabs"><button data-d="de" class="' + (S.dtab === 'de' ? 'on' : '') + '">Đề</button>' +
    (hasDa ? (canDa ? '<button data-d="da" class="' + (S.dtab === 'da' ? 'on' : '') + '">Đáp án</button>' : '<button disabled title="Cô chưa mở đáp án">' + LOCK + ' Đáp án</button>') : '') + '</div>' +
    '<div class="doc" id="rd"></div></div>';
  document.getElementById('bk').onclick = () => { S.open = null; loadTok++; render(); };
  document.getElementById('pp').onclick = () => window.print();
  app.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { S.dtab = b.dataset.d; reader(it, lv, asTeacher); });
  const dn = document.getElementById('dn');
  if (dn) dn.onclick = async () => {
    const row = {student_id: S.user.id, item_id: it.id, opened_at: pr?.opened_at || new Date().toISOString(), done_at: pr?.done_at ? null : new Date().toISOString()};
    const {error} = await sb.from('progress').upsert(row); if (error) return fail(error);
    S.progress[it.id] = row; reader(it, lv, asTeacher);
  };
  loadParts(S.dtab === 'da' && canDa ? it.da_files : it.de_files, document.getElementById('rd'));
}
function sProgress() {
  const opened = S.items.filter(i => S.grants[i.id]);
  const done = opened.filter(i => S.progress[i.id]?.done_at).length, seen = opened.filter(i => S.progress[i.id]).length;
  const pct = opened.length ? Math.round(done * 100 / opened.length) : 0;
  const bySet = {};
  for (const i of opened) { const k = i.set_name || 'Khác'; (bySet[k] = bySet[k] || [0, 0])[0]++; if (S.progress[i.id]?.done_at) bySet[k][1]++; }
  app.innerHTML = '<div class="stats"><div class="stat"><b>' + opened.length + '</b>tài liệu được mở</div><div class="stat"><b>' + seen + '</b>đã xem</div><div class="stat"><b>' + done + '</b>đã học xong</div><div class="stat"><b>' + pct + '%</b>hoàn thành</div></div>' +
    '<div class="pane"><h3 class="sec" style="margin-top:0">Theo bộ tài liệu</h3>' + (Object.keys(bySet).length ? Object.entries(bySet).map(([k, [n, d]]) => '<div class="prow"><div style="flex:1 1 220px">' + esc(k) + '<div class="bar-prog" style="margin-top:6px"><i style="width:' + Math.round(d * 100 / n) + '%"></i></div></div><div class="small">' + d + '/' + n + '</div></div>').join('') : '<p class="muted">Chưa có tài liệu nào được mở.</p>') + '</div>';
}

// ===================== TEACHER =====================
const gmap = () => { const m = {}; for (const g of S.allGrants) (m[g.student_id] = m[g.student_id] || {})[g.item_id] = g.level; return m; };
const pmap = () => { const m = {}; for (const p of S.allProgress) (m[p.student_id] = m[p.student_id] || {})[p.item_id] = p; return m; };
const sname = s => s.full_name || s.email || 'Học sinh';
function tRender() {
  if (S.open) return reader(S.items.find(i => i.id === S.open), 2, true);
  ({dash: tDash, stu: tStu, lib: tLib, imp: tImport, help: tHelp}[S.view] || tDash)();
}
function tDash() {
  const act = S.students.filter(s => s.status === 'active').length, pend = S.students.filter(s => s.status === 'pending');
  const pm = pmap(), gm = gmap();
  app.innerHTML = '<div class="stats"><div class="stat"><b>' + S.items.length + '</b>tài liệu</div><div class="stat"><b>' + act + '</b>học sinh đang học</div><div class="stat"><b>' + pend.length + '</b>chờ duyệt</div><div class="stat"><b>' + S.allGrants.length + '</b>lượt cấp quyền</div></div>' +
    (pend.length ? '<div class="pane" style="margin-bottom:18px"><h3 class="sec" style="margin-top:0">Học sinh chờ duyệt</h3>' + pend.map(s => '<div class="prow"><div><b>' + esc(sname(s)) + '</b><div class="small muted">' + esc(s.email || '') + '</div></div><div class="acts" style="margin:0"><button data-ap="' + s.id + '">Duyệt</button><button class="ghost" data-bl="' + s.id + '">Từ chối</button></div></div>').join('') + '</div>' : '') +
    '<div class="pane"><h3 class="sec" style="margin-top:0">Tiến độ học sinh</h3>' + (S.students.filter(s => s.status === 'active').length ? '<div class="scroll"><table class="tb"><thead><tr><th>Học sinh</th><th>Lớp</th><th>Được mở</th><th>Đã xem</th><th>Đã xong</th></tr></thead><tbody>' +
      S.students.filter(s => s.status === 'active').map(s => { const g = Object.keys(gm[s.id] || {}).length, p = Object.values(pm[s.id] || {}); return '<tr><td><button class="ghost" data-go="' + s.id + '">' + esc(sname(s)) + '</button></td><td>' + esc(s.cls || '') + '</td><td>' + g + '</td><td>' + p.length + '</td><td>' + p.filter(x => x.done_at).length + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="muted">Chưa có học sinh nào được duyệt. Gửi đường link trang này cho học sinh để các em đăng ký.</p>') + '</div>';
  app.querySelectorAll('[data-ap]').forEach(b => b.onclick = () => setStatus(b.dataset.ap, 'active'));
  app.querySelectorAll('[data-bl]').forEach(b => b.onclick = () => setStatus(b.dataset.bl, 'blocked'));
  app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { S.view = 'stu'; S.stu = b.dataset.go; render(); });
}
async function setStatus(id, status) {
  const {error} = await sb.from('profiles').update({status}).eq('id', id); if (error) return fail(error);
  S.students.find(s => s.id === id).status = status; toast(status === 'active' ? 'Đã duyệt.' : status === 'blocked' ? 'Đã khóa tài khoản.' : 'Đã cập nhật.'); render();
}

function tStu() {
  const fs = S.f.st || '';
  const list = S.students.filter(s => !fs || s.status === fs).sort((a, b) => String(a.cls).localeCompare(String(b.cls), 'vi') || sname(a).localeCompare(sname(b), 'vi'));
  const gm = gmap();
  const left = '<div><div class="bar"><select id="sst" aria-label="Lọc trạng thái"><option value="">Tất cả học sinh</option><option value="active"' + (fs === 'active' ? ' selected' : '') + '>Đang học</option><option value="pending"' + (fs === 'pending' ? ' selected' : '') + '>Chờ duyệt</option><option value="blocked"' + (fs === 'blocked' ? ' selected' : '') + '>Đã khóa</option></select></div><div class="list">' +
    (list.length ? list.map(s => '<button data-s="' + s.id + '" class="' + (S.stu === s.id ? 'on' : '') + '">' + esc(sname(s)) + '<small>' + esc(s.cls || 'Chưa xếp lớp') + ' · ' + ({active: 'đang học', pending: 'chờ duyệt', blocked: 'đã khóa'}[s.status]) + ' · mở ' + Object.keys(gm[s.id] || {}).length + '</small></button>').join('') : '<div class="empty">Chưa có học sinh. Học sinh tự đăng ký bằng đường link trang này.</div>') + '</div></div>';
  const s = S.students.find(x => x.id === S.stu);
  let right = '<p class="muted">Chọn một học sinh để duyệt và cấp quyền từng chuyên đề.</p>';
  if (s) {
    const g = gm[s.id] || {}, pm = pmap()[s.id] || {};
    const items = sortItems(applyF(S.items.slice()));
    right = '<h2 style="font-size:24px">' + esc(sname(s)) + '</h2><p class="small muted">' + esc(s.email || '') + '</p>' +
      '<div class="row2"><div><label for="ecl">Lớp / nhóm</label><input id="ecl" list="cls" value="' + esc(s.cls || '') + '"><datalist id="cls">' + [...new Set(S.students.map(x => x.cls).filter(Boolean))].map(c => '<option value="' + esc(c) + '">').join('') + '</datalist></div><div><label for="eno">Ghi chú</label><input id="eno" value="' + esc(s.note || '') + '"></div><div><label for="efn">Họ tên</label><input id="efn" value="' + esc(s.full_name || '') + '"></div></div>' +
      '<div class="acts"><button class="ghost" id="svs">Lưu thông tin</button>' + (s.status !== 'active' ? '<button id="apv">Duyệt cho học</button>' : '<button class="ghost" id="blk">Khóa tài khoản</button>') + '<button class="ghost" id="del">' + (S.delArm ? 'Bấm lần nữa để xóa hẳn' : 'Xóa học sinh') + '</button></div>' +
      '<h3 class="sec">Cấp quyền tài liệu</h3>' + filterBar() +
      '<div class="bar"><span class="small muted">' + items.length + ' tài liệu đang lọc:</span><button class="ghost" data-bulk="1">Mở Đề tất cả</button><button class="ghost" data-bulk="2">Mở Đề + Đáp án tất cả</button><button class="ghost" data-bulk="0">Khóa tất cả</button></div>' +
      '<div class="pane" style="padding:4px 14px">' + (items.map(i => '<div class="prow"><div style="flex:1 1 260px">' + esc(i.title) + '<div class="small muted">' + [esc(i.set_name || ''), esc(i.grp || ''), pm[i.id]?.done_at ? 'đã học xong' : pm[i.id] ? 'đã xem' : ''].filter(Boolean).join(' · ') + '</div></div>' + seg(s.id, i.id, g[i.id] || 0) + '</div>').join('') || '<p class="muted">Không có tài liệu.</p>') + '</div>';
  }
  app.innerHTML = '<div class="two">' + left + '<div class="pane">' + right + '</div></div>';
  document.getElementById('sst').onchange = e => { S.f.st = e.target.value; render(); };
  app.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { S.stu = b.dataset.s; S.delArm = false; render(); });
  if (s) {
    document.getElementById('svs').onclick = async () => {
      const upd = {cls: document.getElementById('ecl').value.trim(), note: document.getElementById('eno').value.trim(), full_name: document.getElementById('efn').value.trim()};
      const {error} = await sb.from('profiles').update(upd).eq('id', s.id); if (error) return fail(error); Object.assign(s, upd); toast('Đã lưu.'); render();
    };
    const ap = document.getElementById('apv'); if (ap) ap.onclick = () => setStatus(s.id, 'active');
    const bl = document.getElementById('blk'); if (bl) bl.onclick = () => setStatus(s.id, 'blocked');
    document.getElementById('del').onclick = async () => {
      if (!S.delArm) { S.delArm = true; return render(); }
      S.delArm = false;
      const {error} = await sb.from('profiles').delete().eq('id', s.id); if (error) return fail(error);
      S.students = S.students.filter(x => x.id !== s.id); S.allGrants = S.allGrants.filter(x => x.student_id !== s.id); S.stu = null;
      toast('Đã xóa hồ sơ học sinh (tài khoản đăng nhập vẫn còn nhưng không xem được gì).'); render();
    };
    bindSeg();
    app.querySelectorAll('[data-bulk]').forEach(b => b.onclick = () => setLevels([s.id], sortItems(applyF(S.items.slice())).map(i => i.id), +b.dataset.bulk));
  }
}
function seg(uid, iid, lv) { return '<div class="seg">' + LV.map((x, k) => '<button data-u="' + uid + '" data-i="' + esc(iid) + '" data-l="' + k + '" class="' + (lv === k ? 'on' : '') + '">' + x + '</button>').join('') + '</div>'; }
function bindSeg() { app.querySelectorAll('.seg [data-l]').forEach(b => b.onclick = () => setLevels([b.dataset.u], [b.dataset.i], +b.dataset.l)); }
async function setLevels(uids, iids, lv) {
  if (!uids.length || !iids.length) return;
  const gm = gmap(); const up = [], del = [];
  for (const u of uids) for (const i of iids) { const cur = gm[u]?.[i] || 0; if (cur === lv) continue; if (lv) up.push({student_id: u, item_id: i, level: lv, granted_at: new Date().toISOString()}); else del.push([u, i]); }
  if (!up.length && !del.length) return toast('Không có gì thay đổi.');
  try {
    for (let k = 0; k < up.length; k += 500) { const {error} = await sb.from('grants').upsert(up.slice(k, k + 500)); if (error) throw error; }
    const byU = {}; for (const [u, i] of del) (byU[u] = byU[u] || []).push(i);
    for (const [u, ids] of Object.entries(byU)) for (let k = 0; k < ids.length; k += 200) { const {error} = await sb.from('grants').delete().eq('student_id', u).in('item_id', ids.slice(k, k + 200)); if (error) throw error; }
    const key = g => g.student_id + '|' + g.item_id; const m = new Map(S.allGrants.map(g => [key(g), g]));
    for (const r of up) m.set(key(r), r); for (const [u, i] of del) m.delete(u + '|' + i);
    S.allGrants = [...m.values()];
    toast('Đã cập nhật quyền ' + (up.length + del.length) + ' mục.'); render();
  } catch (e) { fail(e); }
}

function tLib() {
  const list = sortItems(applyF(S.items.slice()));
  const gm = gmap(); const cnt = id => S.students.filter(s => gm[s.id]?.[id]).length;
  let last = null;
  const left = '<div>' + filterBar() + '<div class="small muted" style="margin:-4px 0 8px">' + list.length + ' tài liệu</div><div class="list">' +
    (list.map(i => { const k = i.set_name || 'Khác'; return (k !== last ? (last = k, '<div class="kh">' + esc(k) + '</div>') : '') + '<button data-it="' + esc(i.id) + '" class="' + (S.sel === i.id ? 'on' : '') + '">' + esc(i.title) + '<small>' + [i.khoi ? 'Khối ' + esc(i.khoi) : '', esc(i.grp || ''), cnt(i.id) + ' học sinh', i.hidden ? 'ẩn' : ''].filter(Boolean).join(' · ') + '</small></button>'; }).join('') || '<div class="empty">Chưa có tài liệu. Vào “Nhập tài liệu”.</div>') + '</div></div>';
  const it = S.items.find(i => i.id === S.sel);
  let right = '<p class="muted">Chọn một tài liệu để xem, sửa thông tin hoặc cấp quyền theo lớp.</p>';
  if (it) {
    const classes = [...new Set(S.students.map(s => s.cls).filter(Boolean))].sort();
    const act = S.students.filter(s => s.status === 'active');
    right = '<h2 style="font-size:22px">' + esc(it.title) + '</h2><div class="acts"><button data-pv="de">Xem Đề</button>' + ((it.da_files || []).length ? '<button class="ghost" data-pv="da">Xem Đáp án</button>' : '') + '</div>' +
      '<form id="ie"><div class="row2"><div><label>Khối</label><select name="khoi">' + KHOI.map(k => '<option value="' + k + '"' + (it.khoi === k ? ' selected' : '') + '>Khối ' + k + '</option>').join('') + '</select></div>' +
      '<div><label>Mảng</label><select name="grp">' + GROUPS.map(g => '<option' + (it.grp === g ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select></div>' +
      '<div><label>Loại</label><select name="kind">' + Object.entries(KIND).map(([k, v]) => '<option value="' + k + '"' + (it.kind === k ? ' selected' : '') + '>' + v + '</option>').join('') + '</select></div>' +
      '<div><label>Thứ tự</label><input name="ord" type="number" value="' + esc(it.ord) + '"></div></div>' +
      '<label>Tiêu đề</label><input name="title" required value="' + esc(it.title) + '">' +
      '<label>Bộ tài liệu</label><input name="set_name" list="sets" value="' + esc(it.set_name || '') + '"><datalist id="sets">' + sets().map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>' +
      '<label>Mô tả ngắn (học sinh thấy cả khi chưa mở)</label><input name="descr" value="' + esc(it.descr || '') + '">' +
      '<label><input type="checkbox" name="hidden" style="width:auto;margin-right:8px"' + (it.hidden ? ' checked' : '') + '>Ẩn hẳn với học sinh chưa được cấp quyền</label>' +
      '<div class="acts"><button>Lưu thông tin</button></div></form>' +
      '<h3 class="sec">Cấp quyền tài liệu này</h3>' +
      (act.length ? '<div class="bar"><select id="bcl"><option value="">Tất cả học sinh đang học</option>' + classes.map(c => '<option>' + esc(c) + '</option>').join('') + '</select><button class="ghost" data-cl="1">Mở Đề</button><button class="ghost" data-cl="2">Mở Đề + Đáp án</button><button class="ghost" data-cl="0">Khóa</button></div>' +
        act.sort((a, b) => sname(a).localeCompare(sname(b), 'vi')).map(s => '<div class="prow"><div>' + esc(sname(s)) + '<div class="small muted">' + esc(s.cls || '') + '</div></div>' + seg(s.id, it.id, gm[s.id]?.[it.id] || 0) + '</div>').join('') : '<p class="muted small">Chưa có học sinh đang học.</p>');
  }
  app.innerHTML = '<div class="two">' + left + '<div class="pane">' + right + '</div></div>';
  app.querySelectorAll('[data-it]').forEach(b => b.onclick = () => { S.sel = b.dataset.it; render(); });
  if (it) {
    app.querySelectorAll('[data-pv]').forEach(b => b.onclick = () => { S.open = it.id; S.dtab = b.dataset.pv; render(); scrollTo(0, 0); });
    document.getElementById('ie').onsubmit = async e => {
      e.preventDefault(); const f = new FormData(e.target);
      const upd = {title: f.get('title').trim(), khoi: f.get('khoi'), grp: f.get('grp'), kind: f.get('kind'), ord: +f.get('ord') || 0, set_name: f.get('set_name').trim(), descr: f.get('descr').trim(), hidden: !!f.get('hidden'), updated_at: new Date().toISOString()};
      const {error} = await sb.from('items').update(upd).eq('id', it.id); if (error) return fail(error); Object.assign(it, upd); toast('Đã lưu.'); render();
    };
    bindSeg();
    app.querySelectorAll('[data-cl]').forEach(b => b.onclick = () => { const c = document.getElementById('bcl').value; setLevels(act.filter(s => !c || s.cls === c).map(s => s.id), [it.id], +b.dataset.cl); });
  }
}

function tImport() {
  app.innerHTML = '<div class="pane" style="max-width:820px"><h2 style="font-size:24px">Nhập tài liệu vào kho</h2>' +
    '<p>Giải nén tệp <b>noi-dung.zip</b> trên máy, rồi chọn thư mục <b>noi-dung</b> (thư mục có tệp <code>manifest.json</code> và thư mục <code>c</code>). Trang sẽ tải toàn bộ Đề / Đáp án lên kho riêng tư và tạo danh sách chuyên đề. Làm lại nhiều lần cũng không bị trùng.</p>' +
    '<label for="dir">Thư mục nội dung</label><input id="dir" type="file" webkitdirectory multiple>' +
    '<div class="acts"><button id="go" disabled>Bắt đầu nhập</button></div><div id="log" class="small" style="margin-top:14px"></div>' +
    '<div class="bar-prog" style="margin-top:10px"><i id="pb" style="width:0"></i></div></div>';
  const inp = document.getElementById('dir'), go = document.getElementById('go'), log = document.getElementById('log'), pb = document.getElementById('pb');
  let files = [], manifest = null;
  inp.onchange = async () => {
    files = [...inp.files]; manifest = null;
    const mf = files.find(f => /(^|\/)manifest\.json$/.test(f.webkitRelativePath || f.name));
    if (!mf) { log.textContent = 'Không thấy manifest.json trong thư mục đã chọn.'; go.disabled = true; return; }
    try { manifest = JSON.parse(await mf.text()); } catch (e) { log.textContent = 'manifest.json bị lỗi.'; return; }
    const n = files.filter(f => /\/c\/[^/]+\/(de|da)-\d+\.json$/.test(f.webkitRelativePath)).length;
    log.textContent = 'Tìm thấy ' + manifest.items.length + ' chuyên đề và ' + n + ' tệp nội dung.'; go.disabled = false;
  };
  go.onclick = async () => {
    go.disabled = true; inp.disabled = true;
    const cf = files.filter(f => /\/c\/[^/]+\/(de|da)-\d+\.json$/.test(f.webkitRelativePath));
    let done = 0, bad = 0; const q = cf.slice();
    const worker = async () => {
      while (q.length) {
        const f = q.shift(); const path = f.webkitRelativePath.slice(f.webkitRelativePath.indexOf('/c/') + 1);
        let ok = false;
        for (let t = 0; t < 3 && !ok; t++) {
          const {error} = await sb.storage.from('content').upload(path, f, {upsert: true, contentType: 'application/json', cacheControl: '3600'});
          ok = !error; if (error && t === 2) { bad++; console.warn(path, error); }
        }
        done++; pb.style.width = Math.round(done * 90 / cf.length) + '%'; log.textContent = 'Đang tải tệp ' + done + '/' + cf.length + (bad ? ' (lỗi ' + bad + ')' : '') + '…';
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    const rows = manifest.items.map(m => ({id: m.id, title: m.title, kind: m.kind || 'cd', khoi: m.khoi || '9', grp: m.grp || '', set_name: m.set_name || '', ord: m.ord || 0, descr: m.descr || '', hidden: !!m.hidden, token: m.token, de_files: m.de_files || [], da_files: m.da_files || [], updated_at: new Date().toISOString()}));
    for (let k = 0; k < rows.length; k += 200) {
      const {error} = await sb.from('items').upsert(rows.slice(k, k + 200)); if (error) { log.textContent = 'Lỗi khi tạo danh sách: ' + error.message; return; }
    }
    pb.style.width = '100%';
    log.innerHTML = '<b>Xong!</b> Đã nhập ' + rows.length + ' chuyên đề, ' + (cf.length - bad) + ' tệp nội dung' + (bad ? ', <span style="color:var(--r)">' + bad + ' tệp lỗi — bấm nhập lại để thử tiếp</span>' : '') + '.';
    await loadTeacher(); inp.disabled = false; go.disabled = false;
  };
}
function tHelp() {
  app.innerHTML = '<div class="pane doc" style="max-width:860px"><h4>Quy trình hằng ngày</h4>' +
    '<p><b>1. Học sinh đăng ký:</b> gửi đường link trang này cho các em. Các em bấm “Đăng ký”, nhập họ tên, email, mật khẩu.</p>' +
    '<p><b>2. Duyệt:</b> ở “Tổng quan” hoặc “Học sinh & quyền”, bấm “Duyệt” cho đúng học sinh của cô và ghi lớp/nhóm.</p>' +
    '<p><b>3. Cấp quyền:</b> chọn học sinh → với từng chuyên đề chọn <b>Khóa</b> / <b>Đề</b> / <b>Đề + Đáp án</b>. Lọc theo bộ tài liệu rồi bấm “Mở … tất cả” để mở nhanh cả bộ. Hoặc vào “Kho tài liệu” → chọn chuyên đề → mở cho cả lớp.</p>' +
    '<p><b>4. Theo dõi:</b> “Tổng quan” cho biết mỗi em đã xem và đã học xong bao nhiêu chuyên đề.</p>' +
    '<h4>Bảo mật</h4><p>Nội dung nằm trong kho riêng tư của Supabase, không nằm trên GitHub. Học sinh chưa được duyệt hoặc chưa được cấp quyền không tải được tệp nào, kể cả khi biết đường dẫn. Khóa lại một chuyên đề là thu hồi ngay.</p></div>';
}

boot().catch(fail);
})();
