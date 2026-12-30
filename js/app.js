// 리틀 데프 오버 더 월 : 화면과 동작
// 폰(세로) : 위 = 내 프로필, 즈, 게시물, 투두 / 아래 = 채팅
// 넓은 화면(가로) : 왼쪽 = 위 내용 / 오른쪽 = 채팅
import { connect, pairId, zHash, zCliques, zRoomId, wordDay, shrinkPhoto } from './net.js';
import { clean, cleanText, cleanName } from './filter.js';
import { ic } from './icons.js';

const $ = s => document.querySelector(s);
const THEMES = { yellow: '노랑', green: '연초록', black: '검정', pink: '연핑크', sky: '하늘색' };
const WEATHER = ['☀️ 맑음', '⛅ 구름', '☁️ 흐림', '🌧️ 비', '❄️ 눈', '🌈 무지개', '💨 바람'];
const MAX_Z = 10;
const READ_SINCE = new Date(2026, 11, 27).getTime(); // 이 날부터 보낸 메시지에만 안 읽은 사람 수(1) 표시
let b, me;
const S = {
  num: null, profile: null, friends: {}, fp: {}, ff: {}, requests: {}, blocks: {},
  posts: {}, words: {}, polls: {}, dms: {}, groups: {}, mygroups: {}, myz: {}, zr: {}, todos: {}, reads: {}, tab: 'home', ready: false, loaded: {},
};
const T = window.__T = { S }; // 시험용

// ───────── 작은 도구 ─────────
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(9)) if (c != null && c !== false) e.append(c instanceof Node ? c : String(c));
  return e;
}
const okImg = s => typeof s === 'string' && s.startsWith('data:image/jpeg;base64,');
const img = (src, cls, zoom) => okImg(src) ? h('img', { src, class: cls, alt: '', onclick: zoom ? e => { e.stopPropagation(); viewPhoto(src); } : null }) : null;
function viewPhoto(src) { const v = h('div', { class: 'viewer', onclick: () => v.remove() }, h('img', { src, alt: '' })); document.body.append(v); }
const LS = k => 'lt.' + k + '.' + me;
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(LS(k))) ?? d; } catch { return d; } };
const lsSet = (k, v) => localStorage.setItem(LS(k), JSON.stringify(v));
const pad = n => String(n).padStart(2, '0');
function when(t) {
  if (typeof t !== 'number') return '';
  const d = new Date(t), n = new Date();
  return d.toDateString() === n.toDateString() ? pad(d.getHours()) + ':' + pad(d.getMinutes()) : (d.getMonth() + 1) + '/' + d.getDate();
}
const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const myName = () => cleanName(S.profile?.name || '나');
const nameOf = uid => uid === me ? myName() : cleanName(S.fp[uid]?.name || '친구');
const isFriend = uid => !!S.friends[uid] && !S.blocks[uid];
const friendIds = () => Object.keys(S.friends).filter(isFriend);
const tri = async (fn, msg) => { try { return await fn(); } catch (e) { console.warn(e); toast(msg || '잘 안 됐어요. 다시 해 주세요'); return undefined; } };

function avatar(uid, onTap, big) {
  const p = uid === me ? S.profile : S.fp[uid];
  const name = uid === me ? myName() : nameOf(uid);
  const hue = [...(uid || 'x')].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  const el = h('button', { class: 'av' + (big ? ' big' : ''), style: `--h:${hue}`, title: name, onclick: onTap ? e => { e.stopPropagation(); onTap(); } : null },
    img(p?.photo) || h('span', { text: [...name][0] || '?' }));
  if (!onTap) el.disabled = true;
  return el;
}

// ───────── 알림 띠, 토스트, 창 ─────────
function toast(text, ms = 2600) {
  const t = h('div', { class: 'toast', text });
  $('#toasts').append(t); setTimeout(() => t.remove(), ms);
}
function banner(text, onTap) {
  const el = h('div', { class: 'banner', onclick: () => { el.remove(); onTap?.(); } }, h('span', { text }), h('b', {}, ic('x')));
  $('#banners').append(el); setTimeout(() => el.remove(), 9000);
}
function modal(title, body, actions = []) {
  const close = () => wrap.remove();
  const wrap = h('div', { class: 'overlay', onclick: e => { if (e.target === wrap) close(); } },
    h('div', { class: 'modal' },
      h('div', { class: 'mhead' }, h('b', { text: title }), h('button', { class: 'x', title: '닫기', onclick: close }, ic('x'))),
      h('div', { class: 'mbody' }, body),
      actions.length ? h('div', { class: 'mact' }, actions.map(([label, fn, cls]) => h('button', { class: cls || '', text: label, onclick: async () => { if (await fn() !== false) close(); } }))) : null));
  document.body.append(wrap);
  wrap.querySelector('input,textarea')?.focus();
  return close;
}
function ask(title, { value = '', placeholder = '', max = 30, multi = false, ok = '완료' } = {}) {
  return new Promise(res => {
    const inp = h(multi ? 'textarea' : 'input', { maxlength: max, placeholder, rows: multi ? 5 : null });
    inp.value = value;
    let done = false;
    const close = modal(title, inp, [[ok, () => { done = true; res(inp.value.trim()); }, 'pri']]);
    if (!multi) inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { done = true; res(inp.value.trim()); close(); } });
    const obs = new MutationObserver(() => { if (!document.body.contains(inp)) { obs.disconnect(); if (!done) res(null); } });
    obs.observe(document.body, { childList: true });
  });
}
const sure = (text, ok = '네') => new Promise(res => {
  let done = false;
  modal(text, h('p', { text: '' }), [['아니요', () => { done = true; res(false); }], [ok, () => { done = true; res(true); }, 'pri']]);
  const last = document.body.lastChild;
  const obs = new MutationObserver(() => { if (!document.body.contains(last)) { obs.disconnect(); if (!done) res(false); } });
  obs.observe(document.body, { childList: true });
});
function pickPhoto() {
  return new Promise(res => {
    const f = h('input', { type: 'file', accept: 'image/*' });
    f.onchange = () => res(f.files[0] || null);
    f.click();
  });
}

// ───────── 바탕색 ─────────
function applyTheme(t) { document.body.dataset.theme = THEMES[t] ? t : 'sky'; }
function chooseTheme(first) {
  return new Promise(res => {
    const body = h('div', { class: 'themes' }, Object.entries(THEMES).map(([k, label]) =>
      h('button', { class: 'theme t-' + k, text: label, onclick: () => { lsSet('color', k); applyTheme(k); close(); res(k); } })));
    const close = modal(first ? '바탕색을 골라요' : '바탕색 바꾸기', body);
  });
}

// ───────── 시작 ─────────
async function start() {
  try { b = await connect(); } catch (e) { $('#loading').textContent = '연결이 안 돼요 : ' + e.message; return; }
  me = b.uid; T.b = b;
  applyTheme(lsGet('color', 'sky'));
  if (!lsGet('color', null)) { $('#loading').hidden = true; await chooseTheme(true); }
  $('#loading').hidden = false; $('#loading').textContent = '내 번호 확인 중…';
  S.num = await b.get('users/' + me + '/num');
  if (!S.num) S.num = await makeNumber();
  if (!S.num) { $('#loading').textContent = '번호를 못 만들었어요. 인터넷을 확인하고 다시 열어 주세요'; return; }
  S.profile = await b.get('profiles/' + me);
  if (!S.profile?.name) {
    $('#loading').hidden = true;
    let name = '';
    while (!name) name = cleanName(await ask('내 이름을 적어요', { placeholder: '이름 (10글자까지)', max: 10 }) || '');
    S.profile = { name, num: S.num, at: Date.now() };
    await tri(() => b.set('profiles/' + me, S.profile));
  }
  $('#loading').hidden = true; $('#app').hidden = false;
  wire(); listenAll(); pushInit();
  setTimeout(() => { S.ready = true; welcome(); render(); openLink(location.href); history.replaceState(null, '', location.pathname + (b.mock ? '?netmock=1' : '')); }, b.mock ? 600 : 2500);
  navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.open) openLink(e.data.open); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') render(); });
  setInterval(render, 60000); // 9시 지나면 한마디 표시
}

async function makeNumber() {
  for (let i = 0; i < 15; i++) {
    const n = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    if (await b.get('nums/' + n)) continue;
    try { await b.update('/', { ['nums/' + n]: me, ['users/' + me + '/num']: n }); return n; } catch (e) { console.warn(e); }
  }
  return null;
}

// 앱에 들어왔을 때 : 새로 온 연락, 알림주기, 친구 요청
function welcome() {
  const rs = rooms().filter(r => r.unread > 0);
  const n = rs.reduce((a, r) => a + r.unread, 0);
  if (n) banner(`새 연락 ${n}개 (${rs.map(r => r.title).slice(0, 3).join(', ')}${rs.length > 3 ? ' …' : ''})`);
  const q = Object.keys(S.requests).length;
  if (q) banner(`친구 요청 ${q}개가 와 있어요`);
  if (new Date().getHours() >= 21 && !S.words[me]) banner('저녁 9시! 한마디 쓰기', openWords);
  if (pushState() === 'ask' && lsGet('pushAsk', '') !== today()) { lsSet('pushAsk', today()); banner('폰 알림을 켜면 앱을 안 열어도 새 연락을 알려줘요 (여기 누르기)', pushButton); }
}
// 알림을 눌러 들어왔을 때 : ?room=방 / ?tab=feed / ?word=1
function openLink(href) {
  const q = new URL(href, location.href).searchParams;
  if (q.get('room') && rooms().some(r => r.id === q.get('room'))) { setTab('home'); openChat(q.get('room')); }
  else if (q.get('tab') === 'feed') { closeChat(); setTab('feed'); }
  else if (q.get('word')) openWords();
}

// ───────── 서버 듣기 ─────────
const subs = new Map();
function sub(key, make) { if (!subs.has(key)) subs.set(key, make()); }
function syncSubs(prefix, keys, make) {
  const want = new Set(keys.map(k => prefix + k));
  for (const [k, off] of [...subs]) if (k.startsWith(prefix) && !want.has(k)) { off?.(); subs.delete(k); }
  for (const k of want) sub(k, () => make(k.slice(prefix.length)));
}
let rq = 0;
function render() { if (!rq) rq = requestAnimationFrame(() => { rq = 0; renderAll(); }); }
const seen = new Set();
function noteMsgs(roomId, title, msgs) {
  for (const [k, m] of Object.entries(msgs || {})) {
    const key = roomId + '/' + k;
    if (seen.has(key)) continue;
    seen.add(key);
    if (S.ready && m.from !== me && openRoom?.id !== roomId) toast(`${title()} : ${m.photo ? '사진' : clean(m.text)}`);
  }
}

function listenAll() {
  const W = (p, fn) => b.listen(p, v => { fn(v); render(); });
  sub('me/p', () => W('profiles/' + me, v => { if (v) S.profile = v; recompute(); }));
  sub('me/req', () => W('requests/' + me, v => { const old = S.requests; S.requests = v || {}; if (S.ready) for (const k in S.requests) if (!old[k]) toast(cleanName(S.requests[k].name) + ' 친구 요청'); }));
  sub('me/blk', () => W('blocks/' + me, v => { S.blocks = v || {}; S.loaded.blk = 1; recompute(); }));
  sub('me/fr', () => W('friends/' + me, v => { S.friends = v || {}; S.loaded.fr = 1; syncFriends(); recompute(); }));
  sub('me/posts', () => b.listenLast('posts/' + me, 20, v => { S.posts[me] = v || {}; render(); }));
  sub('me/word', () => W('words/' + me + '/' + wordDay(), v => { S.words[me] = v; }));
  sub('me/poll', () => W('polls/' + me, v => { S.polls[me] = v; }));
  sub('me/todo', () => W('todos/' + me, v => { S.todos = v || {}; }));
  sub('me/grp', () => W('mygroups/' + me, v => { S.mygroups = v || {}; syncGroups(); }));
  sub('me/z', () => W('myzrooms/' + me, v => { S.myz = v || {}; S.loaded.z = 1; syncZ(); recompute(); }));
  sub('me/poke', () => W('pokes/' + me, v => {
    for (const [k, p] of Object.entries(v || {})) {
      banner(`알림 ${cleanName(p.name)} : ${clean(p.title, 30)}`);
      b.remove('pokes/' + me + '/' + k);
    }
  }));
}
function syncFriends() {
  const ids = Object.keys(S.friends);
  for (const k of Object.keys(S.fp)) if (!S.friends[k]) { delete S.fp[k]; delete S.ff[k]; delete S.posts[k]; delete S.words[k]; delete S.polls[k]; delete S.dms[k]; }
  const W = (p, fn) => b.listen(p, v => { fn(v); render(); });
  syncSubs('fp/', ids, f => W('profiles/' + f, v => { S.fp[f] = v || {}; recompute(); }));
  syncSubs('ff/', ids, f => W('friends/' + f, v => { S.ff[f] = v || {}; recompute(); }));
  syncSubs('fpo/', ids, f => b.listenLast('posts/' + f, 20, v => { S.posts[f] = v || {}; render(); }));
  syncSubs('fw/', ids, f => W('words/' + f + '/' + wordDay(), v => { S.words[f] = v; }));
  syncSubs('fpl/', ids, f => W('polls/' + f, v => { S.polls[f] = v; }));
  syncSubs('dm/', ids, f => b.listenLast('dm/' + pairId(me, f) + '/msgs', 80, v => { S.dms[f] = v || {}; noteMsgs('d:' + f, () => nameOf(f), v); render(); }));
  syncSubs('dr/', ids, f => b.listen('dm/' + pairId(me, f) + '/read', v => { S.reads['d:' + f] = v || {}; render(); }, () => {}));
}
function syncGroups() {
  const ids = Object.keys(S.mygroups);
  for (const g of Object.keys(S.groups)) if (!S.mygroups[g]) delete S.groups[g];
  const G = g => (S.groups[g] ||= {});
  syncSubs('gm/', ids, g => b.listen('groups/' + g + '/meta', v => { G(g).meta = v; render(); }, () => { G(g).meta = null; render(); }));
  syncSubs('gu/', ids, g => b.listen('groups/' + g + '/members', v => { G(g).members = v || {}; render(); }, () => { G(g).members = {}; render(); }));
  syncSubs('gx/', ids, g => b.listenLast('groups/' + g + '/msgs', 80, v => { G(g).msgs = v || {}; noteMsgs('g:' + g, () => G(g).meta?.name || '단톡방', v); render(); }));
  syncSubs('gr/', ids, g => b.listen('groups/' + g + '/read', v => { S.reads['g:' + g] = v || {}; render(); }, () => {}));
}
function syncZ() {
  const ids = Object.keys(S.myz);
  for (const z of Object.keys(S.zr)) if (!S.myz[z]) delete S.zr[z];
  syncSubs('zx/', ids, z => b.listenLast('zrooms/' + z + '/msgs', 80, v => { S.zr[z] = v || {}; noteMsgs('z:' + z, () => zTitle(z), v); render(); }, () => { S.zr[z] = {}; }));
  syncSubs('zr/', ids, z => b.listen('zrooms/' + z + '/read', v => { S.reads['z:' + z] = v || {}; render(); }, () => {}));
}

// ───────── 즈 단톡방 : 같은 즈, 서로 모두 친구인 사람끼리 ─────────
let zt = 0;
function recompute() { clearTimeout(zt); zt = setTimeout(zSync, 400); render(); }
async function zSync() {
  const fs = friendIds();
  if (!S.profile || !S.loaded.fr || !S.loaded.z || !S.loaded.blk || fs.some(f => S.fp[f] === undefined || S.ff[f] === undefined)) return; // 아직 다 못 받음
  const want = new Set();
  for (const hsh of Object.keys(S.profile.zs || {})) {
    const cand = fs.filter(f => S.fp[f]?.zs?.[hsh] === S.profile.zs[hsh]);
    const mutual = (a, c) => !!(S.ff[a]?.[c] || S.ff[c]?.[a]);
    for (const cl of zCliques(cand, mutual)) want.add(zRoomId(hsh, [me, ...cl]));
  }
  for (const z of want) if (!S.myz[z]) await tri(async () => { await b.set('zrooms/' + z + '/members/' + me, true); await b.set('myzrooms/' + me + '/' + z, true); });
  for (const z of Object.keys(S.myz)) if (!want.has(z)) await tri(async () => { await b.remove('zrooms/' + z + '/members/' + me); await b.remove('myzrooms/' + me + '/' + z); });
}
const zUids = z => z.split('_').slice(1);
const zTitle = z => S.profile?.zs?.[z.split('_')[0]] || '즈';

// ───────── 채팅방 목록 ─────────
function rooms() {
  const read = lsGet('read', {});
  const out = [];
  const add = r => {
    const ms = Object.values(r.msgs || {}).sort((a, c) => (a.at || 0) - (c.at || 0));
    r.list = ms; r.last = ms.at(-1);
    r.myRead = Math.max(read[r.id] || 0, S.reads[r.id]?.[me] || 0);
    r.unread = ms.filter(m => m.from !== me && (m.at || 0) > r.myRead).length;
    out.push(r);
  };
  for (const f of friendIds()) add({ id: 'd:' + f, kind: 'dm', path: 'dm/' + pairId(me, f), title: nameOf(f), who: f, uids: [me, f], msgs: S.dms[f] });
  for (const [g, x] of Object.entries(S.groups)) if (x.meta && x.members?.[me]) add({ id: 'g:' + g, kind: 'group', gid: g, path: 'groups/' + g, title: clean(x.meta.name, 20), owner: x.meta.owner, members: x.members, uids: Object.keys(x.members), msgs: x.msgs });
  for (const z of Object.keys(S.myz)) add({ id: 'z:' + z, kind: 'z', path: 'zrooms/' + z, title: clean(zTitle(z), 21) + ' 단톡방', members: Object.fromEntries(zUids(z).map(u => [u, nameOf(u)])), uids: zUids(z), msgs: S.zr[z] });
  return out.sort((a, c) => (c.last?.at || 0) - (a.last?.at || 0) || a.title.localeCompare(c.title));
}

// ───────── 그리기 ─────────
function renderAll() {
  if (!S.profile) return;
  // 내 프로필, 즈
  $('#me-btn').replaceChildren(h('span', { class: 'avwrap' }, avatar(me, openMyProfile), h('i', { class: 'online' })), h('span', { class: 'myname', text: myName() }));
  $('#zs').replaceChildren(...Object.values(S.profile.zs || {}).map(z => h('span', { class: 'chip', text: clean(z, 21) })),
    h('button', { class: 'chip add', text: '+즈', onclick: openZs }));
  $('#my-num').replaceChildren(h('span', { text: '내 번호' }), h('b', { text: S.num }));
  // 한마디
  const day = wordDay(), ws = [me, ...friendIds()].filter(u => S.words[u]?.text);
  const night = new Date().getHours() >= 21;
  $('#word-strip').replaceChildren(ic('moon', 'wicon'), h('span', { text: `${+day.slice(5, 7)}/${+day.slice(8)} 저녁 한마디 : ` + (ws.length ? ws.map(nameOf).join(', ') + ' 적었어요' : '아직 아무도 안 적었어요') }),
    ...(S.words[me] ? [] : [h('b', { class: night ? 'hot' : '' }, ic('pen'), '한마디 쓰기')]));
  // 게시물 (탭) : 바뀐 게 있을 때만 다시 그림 (사진이 커서)
  const posts = [];
  for (const [u, ps] of Object.entries(S.posts)) if (u === me || isFriend(u)) for (const [k, p] of Object.entries(ps || {})) posts.push({ u, k, ...p });
  posts.sort((a, c) => (c.at || 0) - (a.at || 0));
  const shown = posts.slice(0, 40);
  const sig = JSON.stringify(shown.map(p => [p.u, p.k, nameOf(p.u), !!S.fp[p.u]?.photo, Object.keys(p.replies || {}).join(), vaultLeft(p)]));
  if (sig !== postSig) { postSig = sig; $('#posts').replaceChildren(...(shown.length ? shown.map(postCard) : [h('p', { class: 'empty', text: '아직 게시물이 없어요. + 글쓰기로 올려 봐요' })])); }
  const newest = posts.filter(p => p.u !== me).reduce((a, p) => Math.max(a, p.at || 0), 0);
  if (S.tab === 'feed' && newest > lsGet('feedSeen', 0)) lsSet('feedSeen', newest);
  const nNew = posts.filter(p => p.u !== me && (p.at || 0) > lsGet('feedSeen', 0)).length;
  tabBadge('#tab-feed', S.tab === 'feed' ? 0 : nNew);
  // 속닥투표
  drawPoll();
  // 투두
  const td = Object.entries(S.todos).sort(([, a], [, c]) => (a.done - c.done) || (a.at - c.at));
  $('#todos').replaceChildren(...(td.length ? td.map(([k, t]) => h('li', { class: t.done ? 'done' : '' },
    h('label', {}, h('input', { type: 'checkbox', checked: t.done || null, onchange: e => tri(() => b.set('todos/' + me + '/' + k + '/done', e.target.checked)) }), h('span', { text: t.text })),
    h('button', { class: 'mini ibtn', title: '지우기', onclick: () => tri(() => b.remove('todos/' + me + '/' + k)) }, ic('x')))) : [h('li', { class: 'empty', text: '할 일을 +로 적어요' })]));
  $('#todo-count').textContent = td.length ? td.filter(([, t]) => t.done).length + '/' + td.length : '';
  // 친구 요청
  $('#requests').replaceChildren(...Object.entries(S.requests).map(([u, r]) => h('div', { class: 'req' },
    h('span', { text: `${cleanName(r.name)} (${r.num})` }),
    h('button', { class: 'pri', text: '허락', onclick: () => accept(u) }), h('button', { text: '거절', onclick: () => tri(() => b.remove('requests/' + me + '/' + u)) }))));
  // 채팅 목록
  const rs = rooms();
  tabBadge('#tab-home', S.tab === 'home' ? 0 : rs.reduce((a, r) => a + r.unread, 0));
  $('#rooms').replaceChildren(...(rs.length ? rs.map(r => h('li', { onclick: () => openChat(r.id) },
    r.kind === 'dm' ? avatar(r.who, () => openFriend(r.who)) : h('span', { class: 'av grp' + (r.kind === 'z' ? ' z' : '') }, ic(r.kind === 'z' ? 'star' : 'users')),
    h('div', { class: 'rmain' }, h('b', { text: r.title + (r.kind !== 'dm' ? ` (${Object.keys(r.members || {}).length})` : '') }),
      h('small', { text: r.last ? (r.kind !== 'dm' ? nameOf2(r.last) + ' : ' : '') + (r.last.photo ? '사진' : clean(r.last.text)) : '대화를 시작해 봐요' })),
    h('div', { class: 'rside' }, h('small', { text: when(r.last?.at) }), r.unread ? h('span', { class: 'badge', text: r.unread }) : null)))
    : [h('li', { class: 'empty', text: '+ 친구 버튼으로 친구 번호를 넣어 봐요' })]));
  if (openRoom) drawChat();
}
let postSig = '';
function tabBadge(sel, n) { const e = $(sel + ' .badge'); e.hidden = !n; e.textContent = n > 99 ? '99+' : n; }
function setTab(t) {
  S.tab = t;
  $('#home').hidden = t !== 'home'; $('#feed').hidden = t !== 'feed';
  $('#tab-home').classList.toggle('on', t === 'home'); $('#tab-feed').classList.toggle('on', t === 'feed');
  render();
}
const nameOf2 = m => m.from === me ? '나' : S.fp[m.from] ? nameOf(m.from) : cleanName(m.name);

// 금고 게시물 : 올린 뒤 24시간이 지나면 봉인 (지우지 않고 흐리게)
const VAULT_MS = 24 * 3600 * 1000;
function vaultLeft(p) {
  if (!p.vault || typeof p.at !== 'number') return null;
  const left = p.at + VAULT_MS - Date.now();
  return left <= 0 ? 'sealed' : left >= 3600000 ? Math.floor(left / 3600000) + '시간 남음' : Math.max(1, Math.ceil(left / 60000)) + '분 남음';
}
function postCard(p) {
  const reps = Object.entries(p.replies || {}).sort(([, a], [, c]) => a.at - c.at);
  const vl = vaultLeft(p), sealed = vl === 'sealed';
  const seal = sealed ? h('div', { class: 'seal' }, ic('lock'), h('span', { text: '24시간이 지나 금고에 봉인된 엽사입니다' })) : null;
  return h('article', { class: 'post' + (sealed ? ' sealed' : '') },
    vl && !sealed ? h('div', { class: 'vtimer' }, ic('hourglass'), h('span', { text: vl })) : null,
    h('div', { class: 'phead' }, avatar(p.u, p.u === me ? openMyProfile : () => openFriend(p.u)), h('div', { class: 'pwho' }, h('b', { text: nameOf(p.u) }), h('small', { text: when(p.at) })),
      p.u === me ? h('button', { class: 'mini', text: '지우기', onclick: async () => { if (await sure('이 게시물을 지울까요?')) tri(() => b.remove('posts/' + me + '/' + p.k)); } }) : null),
    p.text ? h('p', { class: 'ptext', text: cleanText(p.text, 500) }) : null,
    sealed ? h('div', { class: 'sealbox' + (okImg(p.photo) ? '' : ' noimg') }, img(p.photo, 'pimg'), seal) : img(p.photo, 'pimg', true),
    h('div', { class: 'reps' }, reps.map(([rk, r]) => h('div', { class: 'rep' }, h('b', { text: (r.from === me ? myName() : S.fp[r.from] ? nameOf(r.from) : cleanName(r.name)) + ' ' }), h('span', { text: clean(r.text, 200) }),
      (r.from === me || p.u === me) ? h('button', { class: 'mini ibtn', title: '지우기', onclick: () => tri(() => b.remove(`posts/${p.u}/${p.k}/replies/${rk}`)) }, ic('x')) : null)),
      h('button', { class: 'mini rbtn', onclick: async () => {
        const t = clean(await ask('답글 달기', { max: 200 }) || '', 200);
        if (t) tri(() => b.push(`posts/${p.u}/${p.k}/replies`, { from: me, name: myName(), text: t, at: b.now() }));
      } }, ic('reply'), '답글')));
}

// ───────── 버튼 연결 ─────────
function wire() {
  $('#color-btn').onclick = () => chooseTheme(false);
  $('#word-strip').onclick = openWords;
  $('#diary-btn').onclick = openDiary;
  $('#friend-add').onclick = addFriend;
  $('#group-new').onclick = newGroup;
  $('#post-new').onclick = newPost;
  $('#todo-add').onclick = async () => {
    const t = clean(await ask('할 일 적기', { max: 60, placeholder: '예 : 숙제하기' }) || '', 60);
    if (t) tri(() => b.push('todos/' + me, { text: t, done: false, at: Date.now() }));
  };
  $('#chat-back').onclick = closeChat;
  $('#chat-send').onclick = sendText;
  $('#chat-input').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendText(); } });
  $('#chat-photo').onclick = sendPhoto;
  $('#chat-menu').onclick = roomMenu;
  $('#tab-home').onclick = () => setTab('home');
  $('#tab-feed').onclick = () => setTab('feed');
  $('#push-btn').onclick = pushButton;
}

// ───────── 친구 ─────────
async function addFriend() {
  const n = (await ask('친구 번호 6자리', { max: 6, placeholder: '예 : 123456', ok: '요청 보내기' }) || '').replace(/\D/g, '');
  if (!n) return;
  if (n.length !== 6) return toast('번호는 숫자 6자리예요');
  if (n === S.num) return toast('내 번호예요');
  const uid = await tri(() => b.get('nums/' + n));
  if (!uid) return toast('그 번호인 친구가 없어요');
  if (S.friends[uid]) return toast('이미 친구예요');
  if (S.blocks[uid]) return toast('차단한 친구예요. 내 프로필에서 차단을 풀 수 있어요');
  if (S.requests[uid]) return accept(uid);
  try {
    await b.set('requests/' + uid + '/' + me, { name: myName(), num: S.num, at: b.now() });
    toast('요청을 보냈어요. 친구가 허락하면 채팅 목록에 나와요', 4000);
  } catch { toast('이미 요청을 보냈거나 지금은 보낼 수 없어요'); }
}
async function accept(u) {
  await tri(async () => {
    await b.update('/', { ['friends/' + me + '/' + u]: true, ['friends/' + u + '/' + me]: true });
    await b.remove('requests/' + me + '/' + u);
    toast('친구가 됐어요!');
  });
}
async function unfriend(u, block) {
  const name = nameOf(u);
  if (!await sure(block ? `${name}을(를) 차단할까요? 서로 연락할 수 없고 다시 친구 요청도 못 해요` : `${name}와(과) 친구를 끊을까요?`, block ? '차단' : '끊기')) return false;
  await tri(async () => {
    const up = { ['friends/' + me + '/' + u]: null, ['friends/' + u + '/' + me]: null, ['requests/' + me + '/' + u]: null };
    if (block) up['blocks/' + me + '/' + u] = name;
    await b.update('/', up);
    if (openRoom?.id === 'd:' + u) closeChat();
    toast(block ? '차단했어요' : '친구를 끊었어요');
  });
}

function profileView(p, uid) {
  const rows = [['번호', p.num], ['별명', p.nick], ['특기', p.skill], ['좌우명', p.motto], ['역할', p.role], ['워리어스', p.warrior]];
  return h('div', { class: 'prof' },
    h('div', { class: 'pbig' }, avatar(uid, null, true), h('b', { text: cleanName(p.name) })),
    Object.values(p.zs || {}).length ? h('div', { class: 'zrow' }, Object.values(p.zs).map(z => h('span', { class: 'chip', text: clean(z, 21) }))) : null,
    h('dl', {}, rows.filter(([, v]) => v).map(([k, v]) => [h('dt', { text: k }), h('dd', { text: clean(v, 40) })])));
}
function openFriend(u) {
  if (u === me) return openMyProfile();
  if (!isFriend(u)) return toast('친구만 프로필을 볼 수 있어요');
  const close = modal(nameOf(u) + ' 프로필', profileView(S.fp[u] || {}, u), [
    ['채팅', () => { openChat('d:' + u); }],
    ['알림주기', async () => {
      const t = clean(await ask(nameOf(u) + '에게 알림주기', { max: 30, placeholder: '알림 제목' }) || '', 30);
      if (t) await tri(async () => { await b.push('pokes/' + u, { from: me, name: myName(), title: t, at: b.now() }); toast('알림을 보냈어요. 친구가 앱을 열면 보여요'); });
      return false;
    }],
    ['친구 끊기', async () => { const r = await unfriend(u, false); if (r !== false) close(); return false; }, 'warn'],
    ['차단', async () => { const r = await unfriend(u, true); if (r !== false) close(); return false; }, 'warn'],
  ]);
}
function openMyProfile() {
  const p = { ...S.profile };
  const F = [['name', '이름', 10], ['nick', '별명', 20], ['skill', '특기', 30], ['motto', '좌우명', 40], ['role', '역할 (예 : 순찰조, 사냥조)', 20], ['warrior', '워리어스 (전사 이름)', 30]];
  const inputs = {};
  let photo = p.photo || null;
  const pv = h('div', { class: 'photo-pick' });
  const drawPhoto = () => pv.replaceChildren(img(photo, 'pp') || h('span', { class: 'pp none', text: '사진 없음' }),
    h('button', { text: '사진 고르기', onclick: async () => { const f = await pickPhoto(); if (!f) return; const u = await tri(() => shrinkPhoto(f, 200, 0.7, 40000)); if (u) { photo = u; drawPhoto(); } else if (u === null) toast('사진이 너무 커요'); } }),
    ...(photo ? [h('button', { class: 'mini', text: '빼기', onclick: () => { photo = null; drawPhoto(); } })] : []));
  drawPhoto();
  const blocked = Object.entries(S.blocks);
  const body = h('div', { class: 'form' },
    h('p', { class: 'num', text: '내 번호 : ' + S.num + ' (친구에게 알려 주세요)' }), pv,
    F.map(([k, label, max]) => { const i = h('input', { maxlength: max }); i.value = p[k] || ''; inputs[k] = i; return h('label', {}, h('span', { text: label }), i); }),
    blocked.length ? h('div', { class: 'blocked' }, h('b', { text: '차단한 친구' }), blocked.map(([u, n]) => h('div', {}, h('span', { text: cleanName(n) + ' ' }),
      h('button', { class: 'mini', text: '차단 풀기', onclick: async e => { await tri(() => b.remove('blocks/' + me + '/' + u)); e.target.parentNode.remove(); } })))) : null);
  modal('내 프로필', body, [['저장', async () => {
    const np = { ...S.profile, num: S.num, at: Date.now() };
    for (const [k, , max] of F) { const v = k === 'name' ? cleanName(inputs[k].value) : clean(inputs[k].value, max); if (v) np[k] = v; else delete np[k]; }
    if (photo) np.photo = photo; else delete np.photo;
    await tri(() => b.set('profiles/' + me, np)); toast('저장했어요');
  }, 'pri']]);
}

// ───────── 즈 ─────────
function openZs() {
  const list = h('div', { class: 'zlist' });
  const draw = () => list.replaceChildren(...(Object.entries(S.profile.zs || {}).map(([k, z]) => h('div', { class: 'zitem' }, h('span', { class: 'chip', text: clean(z, 21) }),
    h('button', { class: 'mini', text: '빼기', onclick: async () => { await tri(() => b.remove('profiles/' + me + '/zs/' + k)); setTimeout(draw, 200); } })))), h('p', { class: 'hint', text: '같은 즈인 친구들 중 서로 모두 친구인 사람끼리 즈 단톡방이 생겨요. 글자와 띄어쓰기까지 똑같아야 같은 즈예요' }));
  draw();
  const inp = h('input', { maxlength: 20, placeholder: '예 : 고양이' });
  const prev = h('b', { class: 'zprev', text: '' });
  inp.oninput = () => { prev.textContent = inp.value ? '→ ' + inp.value.trimStart() + '즈' : ''; };
  modal('내가 속한 즈', h('div', {}, list, h('div', { class: 'zin' }, inp, h('span', { text: '즈' })), prev), [['＋ 즈 넣기', async () => {
    const raw = inp.value.trimStart().slice(0, 20), tail = raw.match(/\s*$/)[0] ? ' ' : '';
    const name = clean(raw, 20) + tail + '즈'; // "고양이 " → "고양이 즈" (띄어쓰기도 그대로)
    if (name.length < 2) { toast('즈 이름을 적어요'); return false; }
    if (Object.keys(S.profile.zs || {}).length >= MAX_Z) { toast(`즈는 ${MAX_Z}개까지예요`); return false; }
    await tri(() => b.set('profiles/' + me + '/zs/' + zHash(name), name));
    toast(name + '에 들어갔어요');
  }, 'pri']]);
}

// ───────── 게시물, 한마디, 일기 ─────────
function newPost() {
  const ta = h('textarea', { maxlength: 500, rows: 5, placeholder: '친구들에게 이야기해요' });
  let photo = null;
  const pv = h('div', { class: 'photo-pick' });
  const draw = () => pv.replaceChildren(img(photo, 'pimg') || '', h('button', { text: photo ? '사진 바꾸기' : '사진 넣기', onclick: async () => { const f = await pickPhoto(); if (!f) return; const u = await tri(() => shrinkPhoto(f, 720, 0.6, 110000)); if (u) { photo = u; draw(); } else if (u === null) toast('사진이 너무 커요'); } }));
  draw();
  const vt = h('input', { type: 'checkbox', id: 'vault-toggle' });
  const vlab = h('label', { class: 'switch', for: 'vault-toggle' }, h('span', { class: 'swtext' }, ic('lock'), '24시간 뒤 자동 잠금 (금고 모드)'), vt, h('i', { class: 'knob' }));
  modal('게시물 올리기', h('div', { class: 'form' }, ta, pv, vlab), [['올리기', async () => {
    const t = cleanText(ta.value, 500);
    if (!t && !photo) { toast('글이나 사진을 넣어요'); return false; }
    const post = { at: b.now() }; if (t) post.text = t; if (photo) post.photo = photo; if (vt.checked) post.vault = true;
    await tri(() => b.push('posts/' + me, post));
  }, 'pri']]);
}
// ───────── 속닥투표 : 사람마다 투표 1개 (새로 만들면 바뀜), 나와 친구가 투표 ─────────
const POLL_EX = { q: '다음에 만나면 떡볶이 vs 마라탕?', a: '떡볶이', b: '마라탕' };
let pollAt = null; // 지금 보고 있는 투표 주인
function pollList() {
  return [me, ...friendIds()].filter(u => S.polls[u]?.q).map(u => ({ u, ...S.polls[u] })).sort((x, y) => (y.at || 0) - (x.at || 0));
}
function drawPoll() {
  const list = pollList();
  let i = Math.max(0, list.findIndex(x => x.u === pollAt));
  const pl = list[i];
  pollAt = pl?.u ?? null;
  const go = d => { pollAt = list[(i + d + list.length) % list.length].u; drawPoll(); };
  const head = h('div', { class: 'stitle' }, ic('vote', 'sic'), '속닥투표',
    list.length > 1 ? h('span', { class: 'pnav' }, h('button', { class: 'mini ibtn', title: '앞 투표', onclick: () => go(-1) }, ic('back')), h('small', { class: 'num', text: (i + 1) + '/' + list.length }), h('button', { class: 'mini ibtn fwd', title: '다음 투표', onclick: () => go(1) }, ic('back'))) : null,
    h('span', { class: 'sp' }), h('button', { id: 'poll-new', class: 'pill butter mini-pill', text: '+ 새 투표', onclick: () => newPoll() }));
  if (!pl) {
    $('#poll-wrap').replaceChildren(head, h('p', { class: 'pq', text: POLL_EX.q }),
      h('div', { class: 'popts' }, ['a', 'b'].map(k => h('button', { class: 'popt', onclick: () => newPoll(POLL_EX) }, h('span', { class: 'plabel', text: POLL_EX[k] })))),
      h('small', { class: 'phint', text: '눌러서 첫 투표를 만들어 봐요' }));
    return;
  }
  const v = Object.entries(pl.v || {}).filter(([, x]) => x === 'a' || x === 'b'); // 투표는 주인의 친구만 할 수 있음 (규칙)
  const n = { a: v.filter(([, x]) => x === 'a').length, b: v.filter(([, x]) => x === 'b').length };
  const tot = n.a + n.b, mine = pl.v?.[me];
  $('#poll-wrap').replaceChildren(head,
    h('p', { class: 'pq' }, h('b', { class: 'pwho', text: nameOf(pl.u) }), h('span', { text: clean(pl.q, 60) })),
    h('div', { class: 'popts' + (mine ? ' voted' : '') }, ['a', 'b'].map(k => {
      const pct = tot ? Math.round(n[k] * 100 / tot) : 0;
      return h('button', { class: 'popt' + (mine === k ? ' mine' : ''), style: `--pct:${mine ? pct : 0}%`, onclick: () => mine === k || tri(() => b.set(`polls/${pl.u}/v/${me}`, k)) },
        h('span', { class: 'plabel', text: clean(pl[k], 20) }), mine ? h('span', { class: 'pres num', text: `${n[k]}표 · ${pct}%` }) : null);
    })));
}
function newPoll(ex = {}) {
  const q = h('input', { maxlength: 60, placeholder: '질문 (예 : ' + POLL_EX.q + ')' }), a = h('input', { maxlength: 20, placeholder: '선택지 A' }), c = h('input', { maxlength: 20, placeholder: '선택지 B' });
  q.value = ex.q || ''; a.value = ex.a || ''; c.value = ex.b || '';
  modal('새 투표 만들기', h('div', { class: 'form' }, h('label', {}, h('span', { text: '질문' }), q), h('label', {}, h('span', { text: 'A' }), a), h('label', {}, h('span', { text: 'B' }), c),
    S.polls[me]?.q ? h('small', { class: 'phint', text: '내 예전 투표는 이걸로 바뀌어요' }) : null), [['만들기', async () => {
    const pq = clean(q.value.trim(), 60), pa = clean(a.value.trim(), 20), pb = clean(c.value.trim(), 20);
    if (!pq || !pa || !pb) { toast('질문과 선택지 두 개를 모두 적어요'); return false; }
    await tri(() => b.set('polls/' + me, { q: pq, a: pa, b: pb, at: b.now() }));
    pollAt = me;
  }, 'pri']]);
}
function openWords() {
  const day = wordDay();
  const night = new Date().getHours() >= 21;
  const list = [me, ...friendIds()].filter(u => S.words[u]?.text).map(u => h('div', { class: 'word' }, avatar(u), h('b', { text: nameOf(u) }), h('span', { text: clean(S.words[u].text, 60) })));
  const inp = h('input', { maxlength: 60, placeholder: '오늘의 한마디' }); inp.value = S.words[me]?.text || '';
  modal(`한마디 (${+day.slice(5, 7)}/${+day.slice(8)} 저녁 9시)`, h('div', {},
    h('p', { class: 'hint', text: night ? '저녁 9시가 지났어요. 오늘의 한마디를 적어요' : '내일 저녁 9시가 되기 전까지 적을 수 있어요' }),
    list.length ? list : h('p', { class: 'empty', text: '아직 아무도 안 적었어요' }), inp), [[S.words[me] ? '고치기' : '적기', async () => {
    const t = clean(inp.value, 60); if (!t) { toast('한마디를 적어요'); return false; }
    await tri(() => b.set('words/' + me + '/' + day, { text: t, at: b.now() }));
  }, 'pri']]);
}
async function openDiary() {
  const all = (await tri(() => b.get('diary/' + me))) || {};
  const list = Object.entries(all).sort(([, a], [, c]) => (c.date || '').localeCompare(a.date || '') || c.at - a.at);
  const close = modal('내 일기 (나만 봐요)', h('div', { class: 'dlist' }, list.length ? list.map(([k, d]) => h('button', { class: 'ditem', onclick: () => { close(); editDiary(k, d); } },
    h('b', { text: d.title }), h('small', { text: d.date + ' ' + (d.weather || '') }))) : h('p', { class: 'empty', text: '아직 일기가 없어요' })), [['＋ 새 일기', () => editDiary(null, null), 'pri']]);
}
function editDiary(k, d) {
  d = d || { title: '', date: today(), weather: WEATHER[0], body: '' };
  const title = h('input', { maxlength: 30, placeholder: '제목' }); title.value = d.title;
  const date = h('input', { type: 'date' }); date.value = d.date;
  const wsel = h('select', {}, WEATHER.map(w => h('option', { value: w, text: w })));
  if (d.weather && !WEATHER.includes(d.weather)) wsel.append(h('option', { value: d.weather, text: d.weather }));
  wsel.value = d.weather || WEATHER[0];
  const body = h('textarea', { maxlength: 3000, rows: 9, placeholder: '오늘 있었던 일' }); body.value = d.body || '';
  const acts = [['저장', async () => {
    const t = title.value.trim().slice(0, 30); if (!t) { toast('제목을 적어요'); return false; }
    const v = { title: t, date: date.value || today(), weather: wsel.value, body: body.value.slice(0, 3000), at: Date.now() };
    await tri(() => k ? b.set('diary/' + me + '/' + k, v) : b.push('diary/' + me, v)); toast('일기를 저장했어요');
  }, 'pri']];
  if (k) acts.unshift(['지우기', async () => { if (!await sure('이 일기를 지울까요?')) return false; await tri(() => b.remove('diary/' + me + '/' + k)); }, 'warn']);
  modal(k ? '일기 고치기' : '새 일기', h('div', { class: 'form' }, h('label', {}, h('span', { text: '제목' }), title), h('label', {}, h('span', { text: '날짜' }), date),
    h('label', {}, h('span', { text: '날씨' }), wsel), body), acts);
}

// ───────── 단톡방 만들기 ─────────
function friendChecks(exclude = {}) {
  const fs = friendIds().filter(f => !exclude[f]);
  const boxes = {};
  const el = h('div', { class: 'checks' }, fs.length ? fs.map(f => { boxes[f] = h('input', { type: 'checkbox' }); return h('label', {}, boxes[f], avatar(f), h('span', { text: nameOf(f) })); }) : h('p', { class: 'empty', text: '초대할 친구가 없어요' }));
  return { el, picked: () => fs.filter(f => boxes[f].checked) };
}
function newGroup() {
  const name = h('input', { maxlength: 20, placeholder: '단톡방 이름' });
  const fc = friendChecks();
  modal('단톡방 만들기', h('div', { class: 'form' }, name, h('p', { class: 'hint', text: '초대할 친구 (내가 방장이 돼요)' }), fc.el), [['만들기', async () => {
    const n = clean(name.value, 20) || '단톡방', fs = fc.picked();
    if (!fs.length) { toast('친구를 한 명 이상 골라요'); return false; }
    await tri(async () => {
      const g = b.key('groups');
      await b.set('groups/' + g + '/meta', { owner: me, name: n, at: b.now() });
      await b.set('groups/' + g + '/members/' + me, myName());
      for (const f of fs) { await b.set('groups/' + g + '/members/' + f, nameOf(f)); await b.set('mygroups/' + f + '/' + g, true); }
      await b.set('mygroups/' + me + '/' + g, true);
      setTimeout(() => openChat('g:' + g), 300);
    });
  }, 'pri']]);
}

// ───────── 채팅 화면 ─────────
let openRoom = null;
function openChat(id) {
  openRoom = { id };
  document.querySelectorAll('.overlay').forEach(o => o.remove());
  $('#chat').hidden = false;
  drawChat(true);
  setTimeout(() => $('#chat-input').focus(), 50);
}
function closeChat() { openRoom = null; $('#chat').hidden = true; render(); }
function drawChat(scroll) {
  const r = rooms().find(x => x.id === openRoom.id);
  if (!r) { toast('이 방은 이제 없어요'); return closeChat(); }
  openRoom = r;
  if (r.last && typeof r.last.at === 'number' && document.visibilityState === 'visible') {
    const read = lsGet('read', {}); if ((read[r.id] || 0) < r.last.at) { read[r.id] = r.last.at; lsSet('read', read); }
    r.myRead = Math.max(r.myRead, r.last.at);
    markRead(r, r.last.at);
  }
  const readOf = u => u === me ? r.myRead : (S.reads[r.id]?.[u] || 0);
  $('#chat-title').textContent = r.title + (r.kind !== 'dm' ? ` (${Object.keys(r.members || {}).length})` : '');
  $('#chat-menu').hidden = false;
  const box = $('#chat-list');
  const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  box.replaceChildren(...(r.list.length ? r.list.map(m => {
    const mine = m.from === me;
    const n = (m.at || 0) >= READ_SINCE ? r.uids.filter(u => u !== m.from && readOf(u) < m.at).length : 0;
    return h('div', { class: 'msg' + (mine ? ' mine' : '') },
      mine ? null : avatar(m.from, () => openFriend(m.from)),
      h('div', { class: 'mrow' },
        h('div', { class: 'bub' }, mine || r.kind === 'dm' ? null : h('small', { class: 'who', text: nameOf2(m) }),
          m.photo ? img(m.photo, 'cimg', true) : h('span', { text: clean(m.text) }), h('small', { class: 'tm', text: when(m.at) })),
        n ? h('span', { class: 'unr', text: n }) : null));
  }) : [h('p', { class: 'empty', text: '첫 메시지를 보내 봐요' })]));
  if (scroll || atBottom) box.scrollTop = box.scrollHeight;
}
// 내가 어디까지 읽었는지 서버에 적기 (친구 화면의 1이 지워짐)
const readSent = {};
function markRead(r, at) {
  if ((readSent[r.id] || 0) >= at || (S.reads[r.id]?.[me] || 0) >= at) return;
  readSent[r.id] = at;
  b.set(r.path + '/read/' + me, at).catch(e => { console.warn(e); readSent[r.id] = 0; });
}
async function send(extra) {
  const r = openRoom; if (!r) return;
  await tri(() => b.push(r.path + '/msgs', { from: me, name: myName(), at: b.now(), ...extra }), '못 보냈어요. 친구가 아니거나 방에서 나갔을 수 있어요');
}
function sendText() {
  const i = $('#chat-input'), t = clean(i.value, 300);
  if (!t) return;
  i.value = ''; send({ text: t });
}
async function sendPhoto() {
  const f = await pickPhoto(); if (!f) return;
  const u = await tri(() => shrinkPhoto(f, 720, 0.6, 110000));
  if (u) send({ photo: u }); else if (u === null) toast('사진이 너무 커요');
}
function roomMenu() {
  const r = openRoom;
  if (r.kind === 'dm') return openFriend(r.who);
  const owner = r.kind === 'group' && r.owner === me;
  const list = h('div', { class: 'checks' }, Object.entries(r.members || {}).map(([u, n]) => h('div', { class: 'mem' },
    avatar(u, isFriend(u) ? () => openFriend(u) : null), h('span', { text: (u === me ? myName() : S.fp[u] ? nameOf(u) : cleanName(n)) + (r.owner === u ? ' (방장)' : '') }),
    owner && u !== me ? h('button', { class: 'mini warn', text: '내보내기', onclick: async () => {
      if (!await sure(cleanName(n) + '을(를) 내보낼까요?', '내보내기')) return;
      await tri(async () => { await b.remove(`groups/${r.gid}/members/${u}`); await b.remove(`mygroups/${u}/${r.gid}`); toast('내보냈어요'); });
    } }) : null)));
  const acts = [];
  if (owner) acts.push(['친구 초대', () => {
    const fc = friendChecks(r.members);
    modal('친구 초대', fc.el, [['초대', async () => {
      await tri(async () => { for (const f of fc.picked()) { await b.set(`groups/${r.gid}/members/${f}`, nameOf(f)); await b.set(`mygroups/${f}/${r.gid}`, true); } });
    }, 'pri']]);
  }]);
  if (r.kind === 'group') acts.push(['방 나가기', async () => {
    if (!await sure('이 단톡방에서 나갈까요?' + (owner ? ' 방장이 나가면 아무도 내보내기를 못 해요' : ''), '나가기')) return false;
    await tri(async () => { await b.remove(`groups/${r.gid}/members/${me}`); await b.remove(`mygroups/${me}/${r.gid}`); closeChat(); });
  }, 'warn']);
  modal(r.title, h('div', {}, r.kind === 'z' ? h('p', { class: 'hint', text: '즈 단톡방은 자동으로 생겨요. 즈를 빼거나 친구를 끊으면 나가져요' }) : null, list), acts);
}

// ───────── 폰 알림 (Firebase Cloud Messaging) ─────────
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushSupported = () => window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
// on : 켜짐 / ask : 아직 안 물어봄 / denied : 거절함 / ios-home : 아이폰은 홈 화면 앱으로 / none : 이 폰은 안 됨 / off : 내가 끔
function pushState() {
  if (b.mock) return 'none';
  if (isIOS && !standalone()) return 'ios-home';
  if (!pushSupported()) return 'none';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission === 'granted') return lsGet('pushOff', false) ? 'off' : 'on';
  return 'ask';
}
function pushIcon() { const st = pushState(); const btn = $('#push-btn'); btn.hidden = st === 'none'; btn.replaceChildren(ic(st === 'on' ? 'bell' : 'bell-off')); btn.classList.toggle('lit', st === 'on'); }
async function sha256(t) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function pushOn(quiet) {
  try {
    const reg = await navigator.serviceWorker.ready;
    const token = await b.pushToken(reg);
    if (!token) throw new Error('no token');
    const key = await sha256(token);
    const old = lsGet('pushKey', null);
    if (old && old !== key) await b.remove('push/' + me + '/' + old).catch(() => {});
    await b.set('push/' + me + '/' + key, { t: token, at: b.now() });
    lsSet('pushKey', key); lsSet('pushOff', false);
    if (!quiet) toast('폰 알림을 켰어요');
  } catch (e) { console.warn(e); if (!quiet) toast('알림을 못 켰어요. 잠시 뒤 다시 해 주세요'); }
  pushIcon();
}
async function pushOff() {
  const key = lsGet('pushKey', null);
  if (key) await tri(() => b.remove('push/' + me + '/' + key));
  lsSet('pushOff', true); lsSet('pushKey', null); pushIcon(); toast('폰 알림을 껐어요');
}
function pushInit() { pushIcon(); if (pushState() === 'on') pushOn(true); }
async function pushButton() {
  const st = pushState();
  if (st === 'ios-home') return modal('아이폰 알림 켜기', h('div', {}, h('p', { text: '아이폰은 앱을 홈 화면에 놓아야 알림이 와요.' }),
    h('p', { text: '1. 사파리 아래 공유 버튼(□↑)을 눌러요' }), h('p', { text: '2. "홈 화면에 추가"를 눌러요' }), h('p', { text: '3. 홈 화면의 리틀 데프로 열고 위의 종 버튼을 눌러요' })));
  if (st === 'none') return toast('이 폰(브라우저)에서는 알림이 안 돼요');
  if (st === 'denied') return modal('알림이 막혀 있어요', h('p', { text: '폰 설정 → 앱(브라우저) → 알림에서 이 사이트 알림을 허용해 주세요' }));
  if (st === 'on') return modal('폰 알림이 켜져 있어요', h('p', { class: 'hint', text: '새 대화, 게시물, 친구 요청, 알림주기, 저녁 9시 한마디를 알려줘요' }), [['알림 끄기', pushOff, 'warn']]);
  if (st === 'off') return pushOn(false);
  const p = await Notification.requestPermission();
  if (p === 'granted') return pushOn(false);
  pushIcon(); toast('알림을 허용하지 않았어요');
}

start();
