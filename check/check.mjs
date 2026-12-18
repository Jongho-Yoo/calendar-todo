// 달력 투두 채점기 — SPEC.md 의 「완주선」 을 HTTP 로 직접 쳐 본다.
//
//   npm run check 1                       ① 할 일 네 길          (Express 4000)
//   npm run check 2                       ② 검사 + 응답 약속
//   npm run check 3                       ③ Next 연결            (Next 3000 + Express 4000)
//   npm run check 4                       ④ 달력 숫자 summary
//   npm run check 5                       ⑤ 로그인 + 내 할 일만
//   npm run check all                     ① ② ④ ⑤ (+ ③ 은 3000 이 켜져 있으면)
//   npm run check 5 https://내주소.vercel.app   배포한 곳을 채점 (Vercel 주소 하나면 된다)
//
// 포트가 다르면: API_URL=http://localhost:5000 WEB_URL=http://localhost:3001 npm run check 1
// 이 파일은 고치지 않는다. 읽는 건 좋다 — 무엇을 보내고 무엇을 기대하는지 전부 여기 있다.

const args = process.argv.slice(2);
const step = args.find((a) => /^([1-5]|all)$/.test(a));
const base = args.find((a) => /^https?:\/\//.test(a))?.replace(/\/+$/, "");
const API = base ?? process.env.API_URL ?? "http://localhost:4000";
const WEB = base ?? process.env.WEB_URL ?? "http://localhost:3000";

if (!step) {
  console.log("단계 번호를 붙인다: npm run check 1   (1~5 또는 all)");
  process.exit(1);
}

// ───────── 작은 도구 ─────────

const G = (s) => `\x1b[32m${s}\x1b[0m`;
const R = (s) => `\x1b[31m${s}\x1b[0m`;
const D = (s) => `\x1b[2m${s}\x1b[0m`;

let pass = 0;
let failCount = 0;

function ok(name) {
  pass++;
  console.log(`  ${G("✓")} ${name}`);
}

function bad(name, why, hint) {
  failCount++;
  console.log(`  ${R("✗")} ${name}`);
  console.log(`      ${why}`);
  if (hint) console.log(`      ${D("→ " + hint)}`);
}

const short = (v) => {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s === undefined ? "(본문 없음)" : s.length > 160 ? s.slice(0, 160) + "…" : s;
};

/** 쿠키를 기억하는 손님 한 명. 브라우저 하나라고 보면 된다. */
function client(root) {
  const jar = new Map();
  return {
    jar,
    async call(method, path, body, { raw, timeout = 20000 } = {}) {
      const headers = {};
      if (jar.size) headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
      if (body !== undefined || raw !== undefined) headers["content-type"] = "application/json";
      let res;
      try {
        res = await fetch(root + path, {
          method,
          headers,
          body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
          redirect: "manual",
          signal: AbortSignal.timeout(timeout),
        });
      } catch (e) {
        return { status: 0, body: null, text: "", headers: new Headers(), error: e };
      }
      for (const line of res.headers.getSetCookie?.() ?? []) {
        const [pair] = line.split(";");
        const i = pair.indexOf("=");
        const k = pair.slice(0, i).trim();
        const v = pair.slice(i + 1).trim();
        if (!v || /expires=thu, 01 jan 1970/i.test(line) || /max-age=0/i.test(line)) jar.delete(k);
        else jar.set(k, v);
      }
      const text = await res.text();
      let json = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {}
      return { status: res.status, body: json, text, headers: res.headers };
    },
  };
}

/** 상태 번호 + (있으면) 에러 code 를 한 번에 본다. */
function expectError(name, r, status, code, field) {
  if (r.status !== status) return bad(name, `${status} 이어야 하는데 ${r.status || "응답 없음"} · ${short(r.text)}`);
  const e = r.body?.error;
  if (!e || typeof e !== "object") return bad(name, `본문이 { error: { code, message } } 모양이 아니다 · ${short(r.text)}`, "실패는 전부 onError 한 곳에서 보낸다");
  if (code && e.code !== code) return bad(name, `code 가 ${code} 여야 하는데 ${e.code}`);
  if (typeof e.message !== "string") return bad(name, "error.message 가 글자가 아니다");
  if (field && !(e.fields && field in e.fields)) return bad(name, `fields.${field} 가 없다 · fields = ${short(e.fields)}`, "validate 가 Joi 에러를 칸 이름별로 모은다(toFields)");
  ok(name);
}

const pad = (n) => String(n).padStart(2, "0");
// 진짜 달력과 안 섞이게 먼 미래의 아무 달을 쓴다.
function testMonth() {
  const y = 2100 + Math.floor(Math.random() * 800);
  const m = 2 + Math.floor(Math.random() * 10); // 2~11월: 앞뒤 달이 같은 해
  return { y, m, month: `${y}-${pad(m)}`, day: (d) => `${y}-${pad(m)}-${pad(d)}` };
}
const lastDayOf = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

// ───────── 준비: 서버 깨우기 · 로그인 ─────────

async function wake(root, label) {
  const c = client(root);
  for (let i = 0; i < 4; i++) {
    const r = await c.call("GET", "/api/auth/me", undefined, { timeout: 90000 });
    if (r.status && r.status < 500) return true;
    if (i === 0 && base) console.log(D(`  ${label} 깨우는 중… (무료 서버는 잠들어 있으면 1분쯤 걸린다)`));
    if (r.status === 0 && !base) return false;
    await new Promise((s) => setTimeout(s, 3000));
  }
  return false;
}

let authReady = false; // ⑤ 의 가입 길이 있으면 true — 그때부터는 로그인한 손님으로 친다

async function newUser(c, tag = "a") {
  const email = `check-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  const password = "check-pass-1234";
  const r = await c.call("POST", "/api/auth/signup", { email, password });
  return { r, email, password };
}

async function loggedIn(root) {
  const c = client(root);
  const { r } = await newUser(c);
  if (r.status === 201) authReady = true;
  return c;
}

async function cleanup(c, ids) {
  for (const id of ids) await c.call("DELETE", `/api/todos/${id}`);
}

// ───────── ① 할 일 네 길 ─────────

async function step1() {
  console.log("\n① 할 일 네 길 — 넣고 · 읽고 · 고치고 · 지운다");
  const c = await loggedIn(API);
  const t = testMonth();
  const D1 = t.day(18);
  const D2 = t.day(24);
  const made = [];

  const a = await c.call("POST", "/api/todos", { date: D1, title: "우유 사기" });
  if (a.status !== 201) {
    bad("POST /api/todos → 201", `${a.status || "응답 없음"} · ${short(a.text)}`, a.status === 404 ? "길이 /api/todos 인지, app.use 순서를 본다" : a.status === 401 ? "⑤ 를 했다면 로그인이 필요한 게 맞다 — 채점기는 /api/auth/signup 으로 로그인해서 친다" : "서버 터미널의 에러를 본다");
    return;
  }
  ok("POST /api/todos → 201");
  const A = a.body?.data;
  if (A && typeof A.id === "number" && A.date === D1 && A.title === "우유 사기" && A.done === false) ok("만든 할 일이 { data: { id, date, title, done:false } }");
  else bad("만든 할 일이 { data: { id, date, title, done:false } }", short(a.body), A && A.date !== D1 ? "date 는 글자 그대로 돌려준다 — DateTime 으로 저장하면 시각이 붙는다" : undefined);
  if (!A?.id) return;
  made.push(A.id);

  const loc = a.headers.get("location");
  if (loc && new RegExp(`/api/todos/${A.id}$`).test(loc)) ok(`Location: /api/todos/${A.id}`);
  else bad("Location 머리글", `/api/todos/${A.id} 이어야 하는데 ${loc ?? "없음"}`, "res.location(`/api/todos/${todo.id}`)");

  const b = await c.call("POST", "/api/todos", { date: D1, title: "빵 사기" });
  const B = b.body?.data;
  if (B?.id) made.push(B.id);
  const other = await c.call("POST", "/api/todos", { date: D2, title: "편지 쓰기" });
  if (other.body?.data?.id) made.push(other.body.data.id);

  const list = await c.call("GET", `/api/todos?date=${D1}`);
  const items = list.body?.data;
  if (list.status === 200 && Array.isArray(items)) {
    const titles = items.map((x) => x.title);
    if (titles.join("|") === "우유 사기|빵 사기") ok(`GET ?date=${D1} → 그날 것만, 넣은 순서대로`);
    else bad(`GET ?date=${D1} → 그날 것만, 넣은 순서대로`, `["우유 사기","빵 사기"] 여야 하는데 ${short(titles)}`, titles.includes("편지 쓰기") ? "where 에 date 를 안 걸었다" : "orderBy: { id: \"asc\" }");
  } else bad(`GET ?date=${D1} → 200 { data: [...] }`, `${list.status} · ${short(list.text)}`);

  const p1 = await c.call("PATCH", `/api/todos/${A.id}`, { done: true });
  if (p1.status === 200 && p1.body?.data?.done === true && p1.body.data.title === "우유 사기") ok("PATCH { done:true } → 200, 제목은 그대로");
  else bad("PATCH { done:true } → 200, 제목은 그대로", `${p1.status} · ${short(p1.text)}`);

  const p2 = await c.call("PATCH", `/api/todos/${A.id}`, { title: "두유 사기" });
  if (p2.status === 200 && p2.body?.data?.title === "두유 사기" && p2.body.data.done === true) ok("PATCH { title } → 200, done 은 그대로");
  else bad("PATCH { title } → 200, done 은 그대로", `${p2.status} · ${short(p2.text)}`, "보낸 칸만 바꾼다 — 안 보낸 done 을 기본값으로 덮지 않는다");

  if (B?.id) {
    const d = await c.call("DELETE", `/api/todos/${B.id}`);
    if (d.status === 204 && d.text === "") ok("DELETE → 204, 본문 없음");
    else bad("DELETE → 204, 본문 없음", `${d.status} · ${short(d.text)}`, "res.status(204).end()");
    made.splice(made.indexOf(B.id), 1);
  }

  const again = await c.call("GET", `/api/todos?date=${D1}`);
  const left = again.body?.data;
  if (Array.isArray(left) && left.length === 1 && left[0].title === "두유 사기" && left[0].done === true) ok("다시 읽으면 고친 것 하나만 남았다");
  else bad("다시 읽으면 고친 것 하나만 남았다", short(again.body));

  await cleanup(c, made);
  console.log(D("  눈으로: 서버를 껐다 켜도 할 일이 남아 있는지 — MySQL 에 들어갔다는 뜻이다"));
}

// ───────── ② 검사 + 응답 약속 ─────────

async function step2() {
  console.log("\n② 검사 + 응답 약속 — 틀린 입력은 400, 모양은 { error: { code, message, fields } }");
  const c = await loggedIn(API);
  const t = testMonth();
  const D1 = t.day(10);
  const made = [];

  expectError("날짜 없이 GET → 400 fields.date", await c.call("GET", "/api/todos"), 400, "VALIDATION_FAILED", "date");
  expectError("?date=2026-02-30 (없는 날) → 400", await c.call("GET", "/api/todos?date=2026-02-30"), 400, "VALIDATION_FAILED", "date");
  expectError("?date=2026-13-01 → 400", await c.call("GET", "/api/todos?date=2026-13-01"), 400, "VALIDATION_FAILED", "date");
  expectError("?date=12/18 → 400", await c.call("GET", `/api/todos?date=${encodeURIComponent("12/18")}`), 400, "VALIDATION_FAILED", "date");

  expectError("빈 제목 → 400 fields.title", await c.call("POST", "/api/todos", { date: D1, title: "" }), 400, "VALIDATION_FAILED", "title");
  expectError("공백만 있는 제목 → 400", await c.call("POST", "/api/todos", { date: D1, title: "   " }), 400, "VALIDATION_FAILED", "title");
  expectError("101자 제목 → 400", await c.call("POST", "/api/todos", { date: D1, title: "가".repeat(101) }), 400, "VALIDATION_FAILED", "title");
  expectError("날짜 없이 POST → 400 fields.date", await c.call("POST", "/api/todos", { title: "날짜 없음" }), 400, "VALIDATION_FAILED", "date");
  expectError("모르는 칸 color → 400", await c.call("POST", "/api/todos", { date: D1, title: "색", color: "red" }), 400, "VALIDATION_FAILED");

  const hundred = await c.call("POST", "/api/todos", { date: D1, title: "가".repeat(100) });
  if (hundred.status === 201) ok("100자 제목은 된다 → 201");
  else bad("100자 제목은 된다 → 201", `${hundred.status} · ${short(hundred.text)}`, "max(100) 이고 MySQL 칸도 VARCHAR(100) 이상인지");
  if (hundred.body?.data?.id) made.push(hundred.body.data.id);

  const trimmed = await c.call("POST", "/api/todos", { date: D1, title: "  우유  " });
  if (trimmed.status === 201 && trimmed.body?.data?.title === "우유") ok('" 우유 " → "우유" 로 저장');
  else bad('" 우유 " → "우유" 로 저장', `${trimmed.status} · ${short(trimmed.body)}`, "Joi .trim() 을 걸고, 검사가 돌려준 값(req.valid.body)을 저장한다");
  const id = trimmed.body?.data?.id;
  if (id) made.push(id);

  if (id) {
    expectError("빈 PATCH {} → 400", await c.call("PATCH", `/api/todos/${id}`, {}), 400, "VALIDATION_FAILED");
    expectError('PATCH { done:"yes" } → 400 fields.done', await c.call("PATCH", `/api/todos/${id}`, { done: "yes" }), 400, "VALIDATION_FAILED", "done");
    expectError("PATCH { date:\"2026-02-30\" } → 400", await c.call("PATCH", `/api/todos/${id}`, { date: "2026-02-30" }), 400, "VALIDATION_FAILED", "date");
  }
  expectError("없는 할 일 PATCH → 404 TODO_NOT_FOUND", await c.call("PATCH", "/api/todos/99999999", { done: true }), 404, "TODO_NOT_FOUND");
  expectError("없는 할 일 DELETE → 404 TODO_NOT_FOUND", await c.call("DELETE", "/api/todos/99999999"), 404, "TODO_NOT_FOUND");
  expectError("깨진 JSON → 400 INVALID_JSON", await c.call("POST", "/api/todos", undefined, { raw: '{"title":' }), 400, "INVALID_JSON");
  expectError("없는 길 → 404 ROUTE_NOT_FOUND", await c.call("GET", "/api/nope"), 404, "ROUTE_NOT_FOUND");

  await cleanup(c, made);
}

// ───────── ③ Next 연결 ─────────

async function step3() {
  console.log("\n③ Next 연결 — 브라우저는 3000 만 안다, /api 는 rewrites 로 4000 에");
  const page = await client(WEB).call("GET", "/");
  if (page.status === 0) return bad(`${WEB} 가 켜져 있다`, "응답 없음", "client 폴더에서 npm run dev");
  if (page.status === 200 && /text\/html/.test(page.headers.get("content-type") ?? "")) ok(`GET ${WEB}/ → 200 화면`);
  else if (page.status >= 300 && page.status < 400) ok(`GET ${WEB}/ → ${page.status} (로그인 화면으로 넘김)`);
  else bad(`GET ${WEB}/ → 200 화면`, `${page.status} · ${short(page.text)}`);

  // 같은 쿠키로 두 문을 두드린다: 3000/api 와 4000/api 가 같은 서버면 답이 같다.
  const c = await loggedIn(API);
  const t = testMonth();
  const D1 = t.day(5);
  const viaWeb = client(WEB);
  for (const [k, v] of c.jar) viaWeb.jar.set(k, v);

  const made = await viaWeb.call("POST", "/api/todos", { date: D1, title: "3000 으로 넣음" });
  if (made.status === 404 && !made.body?.error) {
    return bad("POST 3000/api/todos 가 Express 에 닿는다", "Next 가 404 화면을 돌려줬다", "next.config 의 rewrites: /api/:path* → http://localhost:4000/api/:path*");
  }
  if (made.status !== 201) return bad("POST 3000/api/todos → 201", `${made.status} · ${short(made.text)}`);
  ok("POST 3000/api/todos → 201 (rewrites 가 Express 로 넘김)");

  const direct = await c.call("GET", `/api/todos?date=${D1}`);
  const proxied = await viaWeb.call("GET", `/api/todos?date=${D1}`);
  if (direct.status === 200 && JSON.stringify(direct.body) === JSON.stringify(proxied.body)) ok("3000/api 와 4000/api 의 답이 같다");
  else bad("3000/api 와 4000/api 의 답이 같다", `4000: ${short(direct.body)}\n      3000: ${short(proxied.body)}`);

  if (made.body?.data?.id) await cleanup(c, [made.body.data.id]);

  if (authReady) {
    const fresh = client(WEB);
    const { r } = await newUser(fresh, "web");
    if (r.status === 201 && fresh.jar.size) ok("3000 으로 가입하면 쿠키가 브라우저에 온다");
    else bad("3000 으로 가입하면 쿠키가 브라우저에 온다", `${r.status} · 쿠키 ${fresh.jar.size}개`);
    const me = await fresh.call("GET", "/api/auth/me");
    if (me.status === 200) ok("그 쿠키로 3000/api/auth/me → 200");
    else bad("그 쿠키로 3000/api/auth/me → 200", `${me.status} · ${short(me.text)}`, "Express 의 cookie 에 domain 을 적지 않는다");
  }

  console.log(D("  눈으로: 날짜를 누르면 목록이 바뀐다 · 추가하면 달력 숫자도 바뀐다 · 새로고침해도 남는다 · 빈 제목이면 fields.title 문구가 빨갛게"));
}

// ───────── ④ 달력 숫자 ─────────

async function step4() {
  console.log("\n④ 달력 숫자 — GET /api/todos/summary?month=YYYY-MM");
  const c = await loggedIn(API);
  const t = testMonth();
  const D1 = t.day(3);
  const D2 = t.day(21);
  const prevLast = `${t.y}-${pad(t.m - 1)}-${pad(lastDayOf(t.y, t.m - 1))}`;
  const nextFirst = `${t.y}-${pad(t.m + 1)}-01`;
  const made = [];
  const add = async (date, title) => {
    const r = await c.call("POST", "/api/todos", { date, title });
    if (r.body?.data?.id) made.push(r.body.data.id);
    return r.body?.data;
  };

  const first = await add(D1, "하나");
  await add(D1, "둘");
  await add(D1, "셋");
  await add(D2, "넷");
  await add(prevLast, "지난달 끝날");
  await add(nextFirst, "다음 달 첫날");
  if (made.length !== 6) return bad("할 일 여섯 개를 넣는다", `${made.length}개만 들어갔다`, "① ② 부터 통과시킨다");
  await c.call("PATCH", `/api/todos/${first.id}`, { done: true });

  const s = await c.call("GET", `/api/todos/summary?month=${t.month}`);
  if (s.status === 404) {
    bad("GET /api/todos/summary → 200", `404 · ${short(s.text)}`, "길을 만들었는지, /:id 길보다 먼저 적었는지");
  } else if (s.status !== 200 || !Array.isArray(s.body?.data)) {
    bad("GET /api/todos/summary → 200 { data: [...] }", `${s.status} · ${short(s.text)}`);
  } else {
    ok("GET /api/todos/summary → 200 { data: [...] }");
    const got = s.body.data.map(({ date, total, done }) => ({ date, total, done }));
    const want = [
      { date: D1, total: 3, done: 1 },
      { date: D2, total: 1, done: 0 },
    ];
    if (JSON.stringify(got) === JSON.stringify(want)) ok("날짜별 total · done 이 맞고, 날짜 순이다");
    else {
      const hint = got.some((x) => x.date === prevLast || x.date === nextFirst)
        ? "앞뒤 달이 섞였다 — month 로 시작하는 날만(startsWith 또는 gte · lt)"
        : got.some((x) => typeof x.total !== "number")
          ? "개수는 숫자로 — groupBy 의 _count 를 꺼내 담는다"
          : "할 일 있는 날만, date 오름차순, done 은 끝낸 개수";
      bad("날짜별 total · done 이 맞고, 날짜 순이다", `기대 ${short(want)}\n      받음 ${short(got)}`, hint);
    }
  }

  const empty = await c.call("GET", `/api/todos/summary?month=${t.y}-${pad(t.m === 11 ? 1 : 12)}`);
  if (empty.status === 200 && Array.isArray(empty.body?.data) && empty.body.data.length === 0) ok("할 일 없는 달 → 빈 배열 []");
  else bad("할 일 없는 달 → 빈 배열 []", `${empty.status} · ${short(empty.text)}`);

  expectError("month=2026-13 → 400 fields.month", await c.call("GET", "/api/todos/summary?month=2026-13"), 400, "VALIDATION_FAILED", "month");
  expectError("month=2026-1 → 400", await c.call("GET", "/api/todos/summary?month=2026-1"), 400, "VALIDATION_FAILED", "month");
  expectError("month 없이 → 400", await c.call("GET", "/api/todos/summary"), 400, "VALIDATION_FAILED", "month");

  await cleanup(c, made);
}

// ───────── ⑤ 로그인 + 내 할 일만 ─────────

const hasSecret = (v) => /hash|password/i.test(JSON.stringify(v ?? {}));

async function step5() {
  console.log("\n⑤ 로그인 + 내 할 일만");
  const a = client(API);
  const { r: su, email, password } = await newUser(a, "a");
  if (su.status !== 201) return bad("POST /api/auth/signup → 201", `${su.status} · ${short(su.text)}`);
  ok("가입 → 201");
  if (su.body?.data?.email === email && typeof su.body.data.id === "number") ok("가입 답이 { data: { id, email } }");
  else bad("가입 답이 { data: { id, email } }", short(su.body), "이메일은 소문자 · 앞뒤 공백 없이 저장된다");
  if (hasSecret(su.body)) bad("답에 비밀번호 · 해시가 없다", short(su.body), "응답에 실을 칸만 골라 보낸다");
  else ok("답에 비밀번호 · 해시가 없다");
  if (a.jar.size) ok("가입하면 바로 로그인 쿠키가 온다");
  else bad("가입하면 바로 로그인 쿠키가 온다", "Set-Cookie 없음", "가입 끝에 req.session.userId = user.id");

  const me = await a.call("GET", "/api/auth/me");
  if (me.status === 200 && me.body?.data?.email === email && !hasSecret(me.body)) ok("GET /api/auth/me → 200 내 이메일");
  else bad("GET /api/auth/me → 200 내 이메일", `${me.status} · ${short(me.text)}`);

  expectError("같은 이메일로 또 가입 → 409 EMAIL_TAKEN", await client(API).call("POST", "/api/auth/signup", { email, password }), 409, "EMAIL_TAKEN");
  expectError("이메일 꼴이 아님 → 400 fields.email", await client(API).call("POST", "/api/auth/signup", { email: "not-mail", password }), 400, "VALIDATION_FAILED", "email");
  expectError("비밀번호 7자 → 400 fields.password", await client(API).call("POST", "/api/auth/signup", { email: `x${Date.now()}@example.com`, password: "1234567" }), 400, "VALIDATION_FAILED", "password");

  const wrongPw = await client(API).call("POST", "/api/auth/login", { email, password: "wrong-pass-999" });
  expectError("틀린 비밀번호 → 401 UNAUTHORIZED", wrongPw, 401, "UNAUTHORIZED");
  const noUser = await client(API).call("POST", "/api/auth/login", { email: `nobody-${Date.now()}@example.com`, password });
  expectError("없는 이메일 → 401 UNAUTHORIZED", noUser, 401, "UNAUTHORIZED");
  if (wrongPw.body?.error?.message && wrongPw.body.error.message === noUser.body?.error?.message) ok("두 경우 문구가 같다 (어느 쪽이 틀렸는지 안 알려 준다)");
  else bad("두 경우 문구가 같다", `「${wrongPw.body?.error?.message}」 vs 「${noUser.body?.error?.message}」`);

  const a2 = client(API);
  const li = await a2.call("POST", "/api/auth/login", { email, password });
  if (li.status === 200 && a2.jar.size && li.body?.data?.email === email) ok("맞게 로그인 → 200 + 쿠키");
  else bad("맞게 로그인 → 200 + 쿠키", `${li.status} · ${short(li.text)}`);

  const anon = client(API);
  const t = testMonth();
  const D1 = t.day(12);
  expectError("로그인 없이 GET /api/todos → 401", await anon.call("GET", `/api/todos?date=${D1}`), 401, "UNAUTHORIZED");
  expectError("로그인 없이 POST /api/todos → 401", await anon.call("POST", "/api/todos", { date: D1, title: "몰래" }), 401, "UNAUTHORIZED");
  expectError("로그인 없이 summary → 401", await anon.call("GET", `/api/todos/summary?month=${t.month}`), 401, "UNAUTHORIZED");
  expectError("로그인 없이 /api/auth/me → 401", await anon.call("GET", "/api/auth/me"), 401, "UNAUTHORIZED");

  const mine = await a.call("POST", "/api/todos", { date: D1, title: "가영의 할 일" });
  const id = mine.body?.data?.id;
  if (!id) return bad("로그인하고 할 일 넣기 → 201", `${mine.status} · ${short(mine.text)}`);
  ok("로그인하고 할 일 넣기 → 201");

  const b = client(API);
  await newUser(b, "b");
  const bList = await b.call("GET", `/api/todos?date=${D1}`);
  if (bList.status === 200 && Array.isArray(bList.body?.data) && bList.body.data.length === 0) ok("다른 사람 목록에는 안 보인다");
  else bad("다른 사람 목록에는 안 보인다", `${bList.status} · ${short(bList.body)}`, "where 에 userId: req.user.id");
  const bSum = await b.call("GET", `/api/todos/summary?month=${t.month}`);
  if (bSum.status === 200 && Array.isArray(bSum.body?.data) && bSum.body.data.length === 0) ok("다른 사람 달력 숫자에도 안 잡힌다");
  else bad("다른 사람 달력 숫자에도 안 잡힌다", `${bSum.status} · ${short(bSum.body)}`, "summary 의 where 에도 userId");
  expectError("남의 할 일 PATCH → 403 FORBIDDEN", await b.call("PATCH", `/api/todos/${id}`, { done: true }), 403, "FORBIDDEN");
  expectError("남의 할 일 DELETE → 403 FORBIDDEN", await b.call("DELETE", `/api/todos/${id}`), 403, "FORBIDDEN");
  const still = await a.call("GET", `/api/todos?date=${D1}`);
  if (still.body?.data?.length === 1 && still.body.data[0].done === false) ok("내 할 일은 그대로 남아 있다");
  else bad("내 할 일은 그대로 남아 있다", short(still.body));

  await a.call("DELETE", `/api/todos/${id}`);
  const out = await a.call("POST", "/api/auth/logout");
  if (out.status === 204) ok("로그아웃 → 204");
  else bad("로그아웃 → 204", `${out.status} · ${short(out.text)}`);
  // 브라우저가 쿠키를 안 지웠다고 쳐도, 서버 장부에서 지워졌으면 401 이다.
  const ghost = client(API);
  for (const [k, v] of a2.jar) ghost.jar.set(k, v);
  await a2.call("POST", "/api/auth/logout");
  const after = await ghost.call("GET", "/api/auth/me");
  expectError("로그아웃한 번호표로 me → 401", after, 401, "UNAUTHORIZED");
}

// ───────── 실행 ─────────

const STEPS = { 1: step1, 2: step2, 3: step3, 4: step4, 5: step5 };

console.log(D(`API ${API}${step === "3" || step === "all" ? `  ·  화면 ${WEB}` : ""}`));
if (!(await wake(API, "서버"))) {
  console.log(R(`\n${API} 에 닿지 않는다.`));
  console.log(D(base ? "주소를 확인한다 (Vercel 주소, 끝에 / 없이)" : "server 폴더에서 npm run dev 를 켰는지, 포트가 4000 인지"));
  process.exit(1);
}

const order = step === "all" ? [1, 2, 3, 4, 5] : [Number(step)];
for (const n of order) {
  if (n === 3 && step === "all" && !base) {
    const up = await client(WEB).call("GET", "/", undefined, { timeout: 5000 });
    if (!up.status) {
      console.log(D("\n③ 은 건너뜀 — 3000 이 꺼져 있다"));
      continue;
    }
  }
  await STEPS[n]();
}

const total = pass + failCount;
console.log("");
if (failCount === 0) console.log(G(`통과 ${pass}/${total} — 다음 단계로 간다`));
else console.log(R(`${failCount}개 떨어짐 (통과 ${pass}/${total}) — 위의 → 줄을 본다`));
process.exit(failCount ? 1 : 0);
