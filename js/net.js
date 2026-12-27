// 서버 연결 (Firebase Realtime Database + 익명 로그인)
// 주소에 ?netmock=1 을 붙이면 서버 없이 같은 브라우저 탭끼리 시험 (개발용, 탭마다 다른 사람)
//
// 데이터 구조 (보안 규칙은 database.rules.json)
//   nums/{번호}            = uid        번호 → 사람 찾기 (번호를 알아야만 찾음, 목록은 못 봄)
//   users/{uid}/num        = 내 번호
//   profiles/{uid}         = 이름, 별명, 특기, 좌우명, 역할, 워리어스, 사진, 즈 목록 (나와 친구만 봄)
//   requests/{받는uid}/{보낸uid} = 친구 요청 (받는 사람이 허락하면 친구)
//   friends/{uid}/{친구uid} = true (서로 양쪽에 있음)
//   blocks/{uid}/{차단uid}  = true
//   dm/{uidA_uidB}/msgs    = 1:1 채팅 (친구일 때만)
//   groups/{방}/meta, members, msgs = 💬 단톡방 (방장이 친구를 초대, 방장만 내보내기)
//   mygroups/{uid}/{방}    = 내가 들어간 단톡방 목록
//   zrooms/{즈방}/members, msgs = 즈 단톡방 (같은 즈, 서로 모두 친구인 사람끼리 자동)
//   myzrooms/{uid}/{즈방}  = 내가 들어간 즈방 목록
//   posts/{uid}/{글}       = 게시물과 답글 (친구 모두 봄)
//   words/{uid}/{날짜}     = 저녁 9시 한마디 (친구 모두 봄)
//   pokes/{받는uid}/{id}   = 알림주기 (앱을 열면 화면 위에 뜸)
//   todos/{uid}, diary/{uid} = 투두와 일기 (나만 봄)
//   (dm|groups|zrooms)/{방}/read/{uid} = 어디까지 읽었는지 (방 사람만 봄, 카톡의 1)
//   push/{uid}/{토큰해시}  = 폰 알림 토큰 (나만 씀, 아무도 못 읽음. 서버 함수 functions/가 알림을 보냄)
import { FIREBASE_CONFIG } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/12.6.0/';

async function firebaseBackend() {
  const [appM, authM, db] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-database.js')]);
  const app = appM.initializeApp(FIREBASE_CONFIG);
  const auth = authM.getAuth(app);
  // 이미 로그인한 폰이면 그대로, 처음이면 익명 계정 만들기
  const user = await new Promise(res => { const off = authM.onAuthStateChanged(auth, u => { off(); res(u); }); });
  const uid = user ? user.uid : (await authM.signInAnonymously(auth)).user.uid;
  const d = db.getDatabase(app);
  const r = p => db.ref(d, p);
  return {
    uid,
    now: () => db.serverTimestamp(),
    key: p => db.push(r(p)).key,
    get: async p => (await db.get(r(p))).val(),
    set: (p, v) => db.set(r(p), v),
    update: (p, obj) => db.update(r(p), obj),
    push: (p, v) => db.push(r(p), v).then(x => x.key),
    remove: p => db.remove(r(p)),
    listen: (p, cb, err) => db.onValue(r(p), s => cb(s.val()), err || (() => cb(null))),
    listenLast: (p, n, cb, err) => db.onValue(db.query(r(p), db.limitToLast(n)), s => cb(s.val()), err || (() => cb(null))),
    online: cb => db.onValue(r('.info/connected'), s => cb(!!s.val())),
    // 폰 알림 토큰 (sw.js가 알림을 띄움)
    pushToken: async reg => {
      const m = await import(SDK + 'firebase-messaging.js');
      if (!(await m.isSupported())) return null;
      return m.getToken(m.getMessaging(app), { serviceWorkerRegistration: reg });
    },
  };
}

// ───────── 시험용 (같은 브라우저 탭끼리, 서버 없음, 규칙 검사 없음) ─────────
function mockBackend() {
  const KEY = 'ltmock.db', ch = new BroadcastChannel('ltmock');
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const parts = p => p.split('/').filter(Boolean);
  const at = (o, p) => parts(p).reduce((a, k) => a == null ? null : a[k], o) ?? null;
  const put = (o, p, v) => {
    const ks = parts(p); let a = o;
    ks.slice(0, -1).forEach(k => { if (typeof a[k] !== 'object' || a[k] === null) a[k] = {}; a = a[k]; });
    if (v === null || v === undefined) delete a[ks.at(-1)]; else a[ks.at(-1)] = JSON.parse(JSON.stringify(v));
  };
  const subs = new Set();
  const fire = () => subs.forEach(f => f());
  ch.onmessage = fire;
  const write = fn => { const o = read(); fn(o); localStorage.setItem(KEY, JSON.stringify(o)); fire(); ch.postMessage(1); };
  const fill = v => JSON.parse(JSON.stringify(v ?? null, (k, x) => x && x['.sv'] ? Date.now() : x));
  let uid = sessionStorage.getItem('ltmock.uid');
  if (!uid) { uid = 'm' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('ltmock.uid', uid); }
  let n = 0;
  const key = () => Date.now().toString(36) + (n++).toString(36).padStart(3, '0') + Math.random().toString(36).slice(2, 5);
  const watch = (p, pick, cb) => { let last; const f = () => { const v = JSON.stringify(pick(at(read(), p))); if (v !== last) { last = v; cb(JSON.parse(v)); } }; subs.add(f); f(); return () => subs.delete(f); };
  return {
    uid, mock: true,
    now: () => ({ '.sv': 'timestamp' }),
    key,
    get: async p => at(read(), p),
    set: async (p, v) => write(o => put(o, p, fill(v))),
    update: async (p, obj) => write(o => { for (const [k, v] of Object.entries(obj)) put(o, p + '/' + k, fill(v)); }),
    push: async (p, v) => { const k = key(); write(o => put(o, p + '/' + k, fill(v))); return k; },
    remove: async p => write(o => put(o, p, null)),
    listen: (p, cb) => watch(p, v => v, cb),
    listenLast: (p, n, cb) => watch(p, v => v ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1).slice(-n)) : null, cb),
    online: cb => cb(true),
    pushToken: async () => null,
  };
}

export async function connect() {
  const mock = new URLSearchParams(location.search).has('netmock');
  if (mock) return mockBackend();
  if (!FIREBASE_CONFIG) throw new Error('서버 설정이 아직 없어요 (js/firebase-config.js)');
  return firebaseBackend();
}

// 1:1 채팅방 이름 : 두 사람 uid를 순서대로 붙임
export const pairId = (a, b) => a < b ? a + '_' + b : b + '_' + a;

// 즈 이름 → 짧은 이름표 (FNV-1a). 글자와 띄어쓰기가 하나라도 다르면 다른 즈
export function zHash(name) {
  let h = 0x811c9dc5;
  for (const c of new TextEncoder().encode(name)) { h ^= c; h = Math.imul(h, 0x01000193) >>> 0; }
  return 'h' + h.toString(16).padStart(8, '0');
}

// 같은 즈를 가진 친구들 중 "서로 모두 친구인" 묶음 (나 포함, 가장 크게)
// cand : 같은 즈 친구 uid 목록, isFriend(a, b) : 두 친구가 서로 친구인지
export function zCliques(cand, isFriend) {
  const out = [];
  const bk = (R, P, X) => {
    if (!P.length && !X.length) { if (R.length) out.push(R); return; }
    const piv = [...P, ...X][0];
    for (const v of P.filter(v => v === piv || !isFriend(piv, v))) {
      bk([...R, v], P.filter(w => w !== v && isFriend(v, w)), X.filter(w => isFriend(v, w)));
      P = P.filter(w => w !== v); X = [...X, v];
    }
  };
  bk([], [...cand].sort(), []);
  return out;
}
export const zRoomId = (h, uids) => h + '_' + [...uids].sort().join('_');

// 저녁 9시 한마디 날짜 : 오늘 9시가 지났으면 오늘, 아니면 어제
export function wordDay(d = new Date()) {
  const x = new Date(d); if (x.getHours() < 21) x.setDate(x.getDate() - 1);
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
}

// 사진 줄이기 → JPEG 글자(dataURL). 무료 플랜이라 사진은 작게 DB에 넣음
export async function shrinkPhoto(file, maxSide, quality = 0.6, maxLen = 110000) {
  const bmp = await createImageBitmap(file);
  let s = Math.min(1, maxSide / Math.max(bmp.width, bmp.height)), url = '';
  for (let i = 0; i < 6; i++) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * s)); c.height = Math.max(1, Math.round(bmp.height * s));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    url = c.toDataURL('image/jpeg', quality);
    if (url.length <= maxLen) return url;
    s *= 0.75; quality = Math.max(0.4, quality - 0.05);
  }
  return url.length <= maxLen ? url : null;
}
