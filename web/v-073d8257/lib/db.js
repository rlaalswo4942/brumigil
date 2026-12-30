// 슈퍼베이스 연결. 주소와 공개용(publishable) 키는 content/supabase.json에 있어요. secret 키는 절대 넣지 않아요
const SRC = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js', SUM = 'sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p';
let conf, lib; const made = {};
const loadLib = () => lib ??= window.supabase ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = SRC; s.integrity = SUM; s.crossOrigin = ''; s.onload = ok; s.onerror = () => { lib = null; s.remove(); no(new Error('채팅 도구를 못 받음')); }; document.head.append(s); });
// 시민('me')과 담당자('staff')는 따로 들어가요. 담당자는 창을 닫으면 나가져요. 아직 주소가 없으면 null
export const config = async () => conf ??= await fetch('v-073d8257/content/supabase.json').then(r => { if (!r.ok) throw new Error('supabase.json ' + r.status); return r.json(); });
export async function client(who) {
  await config();
  if (!conf.url || !conf.key) return null;
  await loadLib(); return made[who] ??= window.supabase.createClient(conf.url, conf.key, { auth: { storageKey: 'brumigil.sb.' + who, storage: who === 'staff' ? sessionStorage : localStorage, detectSessionInUrl: false } });
}
// 잠깐 끊긴 것을 '처음 온 사람'으로 보면 옛 채팅을 잃어요. 그래서 문제가 있으면 멈춰요
export const session = async sb => must(await sb.auth.getSession()).session;
// 시민은 가입 없이 써요. 처음 보낼 때만 이름 없는 손님 표를 받아요
let joining; export async function join(sb) { if (await session(sb)) return; joining ??= sb.auth.signInAnonymously().finally(() => { joining = null; }); must(await joining); }
export function must({ data, error }) { if (error) throw error; return data; }
// 우리가 쓴 한국어 안내만 그대로 보여 주고, 나머지는 기록에 남겨요
export function why(e) { if (/[가-힣]/.test(e?.message)) return e.message; console.warn(`채팅: ${e?.code || e?.status || ''} ${e?.message || e}`); return e?.status === 429 ? '지금 손님이 많아요. 잠시 뒤에 다시 해 주세요' : '채팅 서버에 닿지 못했어요. 잠시 뒤에 다시 해 주세요'; }
