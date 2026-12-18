// 익스프레스 세션+ bcrypt
import session from "express-session";
import bcrypt from "bcrypt";
// 조이 설정
import Joi from "joi";
// 불러오기
import express from "express";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "./generated/prisma/client.ts";

// DB 연결 만들기
const adapter = new PrismaMariaDb(process.env.DATABASE_URL);
const prisma = new PrismaClient({ adapter });

// Express 앱 + 로그인 장부 설정
const app = express();
//배포 환경이면 프록시를 믿는다
const prod = process.env.NODE_ENV === "production";
app.set("trust proxy", 1); // Render 앞단이 https 를 받고 서버엔 http 로 넘긴다

// (⑤ 추가) JSON 읽기
app.use(express.json()); // (⑤ 추가) 보낸 JSON 을 req.body 로 읽는다
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: prod,
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  }),
);

// 에러 응답
function fail(res, status, code, message, fields = {}) {
  res.status(status).json({ error: { code, message, fields } });
}

// 검사 문지기: 통과한 값만 req.valid 에 담아 길로 보낸다
const validate = (schema, where) => (req, res, next) => {
  const { value, error } = schema.validate(req[where] ?? {}, {
    abortEarly: false,
  });
  if (error) {
    const fields = {};
    for (const d of error.details) fields[d.path[0] ?? "body"] ??= d.message;
    return fail(res, 400, "VALIDATION_FAILED", "입력을 확인해 주세요", fields);
  }
  req.valid = { ...req.valid, [where]: value };
  next();
};

// (⑤ 추가) 로그인 문지기: 번호표가 없으면 401
function requireLogin(req, res, next) {
  if (!req.session.userId)
    return fail(res, 401, "UNAUTHORIZED", "로그인이 필요해요");
  next();
}

// GET 날짜 규칙: 2026-12-18 꼴이고, 달력에 실제로 있는 날
const dateString = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .custom((v, helpers) => {
    const d = new Date(`${v}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) {
      return helpers.error("any.invalid");
    }
    return v;
  })
  .messages({
    "string.empty": "날짜를 적어 주세요",
    "string.pattern.base": "날짜는 0000-00-00 꼴이에요",
    "any.invalid": "달력에 없는 날이에요",
    "any.required": "날짜가 필요해요",
  });

const listQuery = Joi.object({ date: dateString.required() });

// Post 할 일 제목 규칙: 1~100자
const titleString = Joi.string().trim().min(1).max(100).messages({
  "string.empty": "할 일을 적어 주세요",
  "string.min": "할 일을 적어 주세요",
  "string.max": "100자까지만 적을 수 있어요",
  "any.required": "할 일을 적어 주세요",
});
// Post 할 일 규칙: 날짜 + 제목
const createBody = Joi.object({
  date: dateString.required(),
  title: titleString.required(),
});

// Patch 할 일 규칙: 제목 + 완료 여부 + 날짜, 최소 1개 이상
const patchBody = Joi.object({
  title: titleString,
  done: Joi.boolean().strict(),
  date: dateString,
})
  .min(1)
  .messages({ "object.min": "고칠 칸을 하나 이상 보내 주세요" });

// summary 길(Summary 규칙): 2026-12 꼴이고, 달력에 실제로 있는 달
const monthString = Joi.string()
  .pattern(/^\d{4}-(0[1-9]|1[0-2])$/)
  .messages({
    "string.empty": "달을 적어 주세요",
    "string.pattern.base": "달은 2026-12 꼴이에요",
    "any.required": "달이 필요해요",
  });

const summaryQuery = Joi.object({ month: monthString.required() });

// (⑤ 추가) 가입 · 로그인 규칙: 이메일 + 비밀번호 8~72자
const authBody = Joi.object({
  email: Joi.string().trim().lowercase().email().required().messages({
    "string.empty": "이메일을 적어 주세요",
    "string.email": "이메일 꼴이 아니에요",
    "any.required": "이메일을 적어 주세요",
  }),
  password: Joi.string().min(8).max(72).required().messages({
    "string.empty": "비밀번호를 적어 주세요",
    "string.min": "비밀번호는 8자 이상이에요",
    "string.max": "비밀번호는 72자까지예요",
    "any.required": "비밀번호를 적어 주세요",
  }),
});

// (⑤ 추가) 응답에 실을 사람 정보: 비밀번호 해시는 절대 싣지 않는다
const publicUser = (u) => ({ id: u.id, email: u.email });

// (⑤ 추가) Post (가입): 가입하면 바로 로그인된 상태
app.post("/api/auth/signup", validate(authBody, "body"), async (req, res) => {
  const { email, password } = req.valid.body;
  // 이미 있는 이메일일 때
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) {
    return fail(res, 409, "EMAIL_TAKEN", "이미 가입된 이메일이에요", {
      email: "이미 가입된 이메일이에요",
    });
  }
  // 가입 할 때: 비밀번호는 해시로 바꿔서 저장
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({ data: { email, passwordHash } });
  req.session.userId = user.id;
  res.status(201).json({ data: publicUser(user) });
});

// (⑤ 추가) Post (로그인)
app.post("/api/auth/login", validate(authBody, "body"), async (req, res) => {
  const { email, password } = req.valid.body;
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
  // 없는 이메일과 틀린 비밀번호는 같은 문구 (어느 쪽이 틀렸는지 안 알려 준다)
  if (!ok)
    return fail(res, 401, "UNAUTHORIZED", "이메일이나 비밀번호가 맞지 않아요");
  req.session.userId = user.id;
  res.json({ data: publicUser(user) });
});

// (⑤ 추가) Post (로그아웃): 로그인 장부를 지운다
app.post("/api/auth/logout", requireLogin, (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.status(204).end();
  });
});

// (⑤ 추가) Get (내 정보)
app.get("/api/auth/me", requireLogin, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.session.userId },
  });
  if (!user) return fail(res, 401, "UNAUTHORIZED", "로그인이 필요해요");
  res.json({ data: publicUser(user) });
});

// Get (할 일 보기) — (⑤) 로그인 필요 + 내 것만
app.get(
  "/api/todos",
  requireLogin,
  validate(listQuery, "query"),
  async (req, res) => {
    const { date } = req.valid.query;
    const todos = await prisma.todo.findMany({
      where: { userId: req.session.userId, date },
      orderBy: { id: "asc" },
    });
    res.json({ data: todos });
  },
);
// 길 Get (할 일 요약 보기) — (⑤) 로그인 필요 + 내 것만
app.get(
  "/api/todos/summary",
  requireLogin,
  validate(summaryQuery, "query"),
  async (req, res) => {
    const { month } = req.valid.query;
    const todos = await prisma.todo.findMany({
      where: { userId: req.session.userId, date: { startsWith: month } },
      orderBy: { date: "asc" },
    });

    const days = {};
    for (const t of todos) {
      days[t.date] ??= { date: t.date, total: 0, done: 0 };
      days[t.date].total += 1;
      if (t.done) days[t.date].done += 1;
    }
    res.json({ data: Object.values(days) });
  },
);
// Post (할 일 추가) — (⑤) 로그인 필요 + 내 이름으로 저장
app.post(
  "/api/todos",
  requireLogin,
  validate(createBody, "body"),
  async (req, res) => {
    const { date, title } = req.valid.body;
    const todo = await prisma.todo.create({
      data: {
        date,
        title,
        userId: req.session.userId,
      },
    });
    res.status(201).location(`/api/todos/${todo.id}`).json({ data: todo });
  },
);

// Patch (할 일 수정, 완료 체크) — (⑤) 로그인 필요 + 남의 것은 403
app.patch(
  "/api/todos/:id",
  requireLogin,
  validate(patchBody, "body"),
  async (req, res) => {
    const id = Number(req.params.id);
    //수정 할 일 없을 때
    const found = Number.isInteger(id)
      ? await prisma.todo.findUnique({ where: { id } })
      : null;
    if (!found) return fail(res, 404, "TODO_NOT_FOUND", "그 할 일이 없어요");
    // (⑤ 추가) 남의 할 일일 때
    if (found.userId !== req.session.userId)
      return fail(res, 403, "FORBIDDEN", "남의 할 일은 건드릴 수 없어요");

    // 수정 할 때
    const { title, done, date } = req.valid.body;
    const todo = await prisma.todo.update({
      where: { id },
      data: { title, done, date },
    });
    res.json({ data: todo });
  },
);

// Delete (할 일 삭제) — (⑤) 로그인 필요 + 남의 것은 403
app.delete("/api/todos/:id", requireLogin, async (req, res) => {
  const id = Number(req.params.id);

  // 삭제 할 일 없을 때
  const found = Number.isInteger(id)
    ? await prisma.todo.findUnique({ where: { id } })
    : null;
  if (!found) return fail(res, 404, "TODO_NOT_FOUND", "그 할 일이 없어요");
  // (⑤ 추가) 남의 할 일일 때
  if (found.userId !== req.session.userId)
    return fail(res, 403, "FORBIDDEN", "남의 할 일은 건드릴 수 없어요");
  // 삭제 할 때
  await prisma.todo.delete({ where: { id } });
  res.status(204).end();
});

// 에러 처리 미들웨어

app.use((req, res) => fail(res, 404, "ROUTE_NOT_FOUND", "없는 길이에요"));

app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return fail(res, 400, "INVALID_JSON", "JSON 이 깨졌어요");
  }
  console.error(err);
  fail(res, 500, "SERVER_ERROR", "서버에 문제가 생겼어요");
});

app.listen(process.env.PORT);
