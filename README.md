# 달력 투두 키트 — Next · Express · MySQL 혼자 끝까지

**이 폴더가 레포 하나다.** 안에 `server/`(Express) 와 `client/`(Next) 를 네가 만든다.
디자인(`publish/`)과 기능 명세(`SPEC.md`)는 받은 것이다 — 손대지 않고 보고 만든다.

```
calendar-todo-kit/
  SPEC.md            ← 기능 명세 · API 약속 · 완주선. 먼저 읽는다
  publish/           ← 퍼블리싱(Tailwind). 브라우저로 바로 열린다
    login.html
    calendar.html
    next/            ← Next 로 옮길 때 통째로 바꿔 끼울 두 파일
      globals.css
      layout.tsx
  lib/calendar.ts    ← 달력 격자 계산. client/lib/ 로 복사해서 쓴다
  check/check.mjs    ← 채점기 (npm run check N)
  package.json       ← 채점기만 부른다. 설치할 것 없음
  server/            ← 네가 만든다 (포트 4000)
  client/            ← 네가 만든다 (포트 3000)
```

## 시작

**0. 레포** — 이 폴더에서 `git init`. `.gitignore` 는 들어 있다(`node_modules` · `.env` · `.next` · `generated`).

**1. server** — ORM 과목 그대로, DB 만 MySQL 이다.

```bash
mkdir server
cd server
npm init -y
npm pkg set type=module
npm i express@5 express-session joi bcrypt dotenv @prisma/client@7 @prisma/adapter-mariadb@7
npm i -D prisma@7
npx prisma init --datasource-provider mysql --no-skills
```

`.env` 의 주소는 내 MySQL 로 바꾸고, **끝에 `?allowPublicKeyRetrieval=true` 를 꼭 붙인다**(아래 막힘 A).

```text
DATABASE_URL="mysql://root:내비밀번호@localhost:3306/calendar_todo?allowPublicKeyRetrieval=true"
SESSION_SECRET="아무거나-길게-적은-글자"
PORT=4000
```

어댑터는 `PrismaMariaDb` 다. MySQL 주소를 그대로 받는다.

```js
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
const adapter = new PrismaMariaDb(process.env.DATABASE_URL);
```

`package.json` 의 `scripts` 에 `"dev": "node --watch --env-file=.env --experimental-strip-types app.js"`.

**2. client** — 키트 폴더로 돌아와서:

```bash
npx create-next-app@latest client --ts --tailwind --app --eslint --no-src-dir --import-alias "@/*" --use-npm --yes
```

- `client/app/globals.css` · `client/app/layout.tsx` 를 `publish/next/` 의 두 파일로 **통째로** 바꾼다(막힘 E)
- `lib/calendar.ts` 를 `client/lib/calendar.ts` 로 복사한다
- `client/next.config.ts` 의 `nextConfig` 안에 한 덩어리를 더한다(SPEC 규칙 3):

```ts
async rewrites() {
  const api = process.env.API_URL ?? "http://localhost:4000";
  return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
},
```

**3. 켜기** — 터미널 둘. `server` 에서 `npm run dev`, `client` 에서 `npm run dev`. 브라우저는 `http://localhost:3000` 만 연다.

## 채점 — 키트 폴더에서

```bash
npm run check 1        # ① 끝났으면. 2 · 3 · 4 · 5 도 같다
npm run check all      # 한 번에
npm run check 5 https://내주소.vercel.app    # 배포한 뒤
```

떨어지면 `✗` 밑의 `→` 줄이 고칠 곳이다. 채점기는 먼 미래 날짜(2100년대)에 할 일을 넣었다가 지운다 — 내 달력에는 안 남는다.

## 퍼블리싱을 JSX 로

- `class` → `className` · `for` → `htmlFor` · `novalidate` → `noValidate` · `<input …>` → `<input … />` · `<!-- -->` → `{/* */}`
- `<!-- ▼ 부품: 이름 -->` 자리에서 잘라 `components/이름.tsx` 로. 칸 42개는 `getMonthGrid(연, 월).map(…)` 하나가 된다
- 화면은 `"use client"` + `fetch("/api/…")`. 주소는 **언제나 `/api` 로 시작하는 상대 주소** — `http://localhost:4000` 을 직접 부르면 쿠키가 안 붙는다
- 오늘 날짜(`todayString()`)는 로그인을 확인한 **뒤에** 그리는 부품 안에서 부른다. 빌드할 때 계산되면 그 날짜로 굳는다

## 막힘 카드 — 실제로 나오는 문구

| # | 증상 | 원인 → 고치기 |
|---|---|---|
| A | `pool failed to retrieve a connection from pool` (PC 켠 직후 · MySQL 다시 켠 뒤) | MySQL 8 비밀번호 방식 → 주소 끝에 `?allowPublicKeyRetrieval=true` |
| B | `Unknown file extension ".ts" for …\generated\prisma\client.ts` | Node 22 는 `.ts` 를 못 읽는다 → 명령에 `--experimental-strip-types` |
| C | `Cannot find module …/generated/prisma/client.ts` | 클라이언트를 안 만들었다 → `npx prisma generate` |
| D | 3000 의 `/api` 가 500, Next 터미널에 `Failed to proxy … ECONNREFUSED` | Express 가 꺼졌거나 포트가 다르다 → `server` 에서 `npm run dev` |
| E | Next 에서 바탕이 흰색 · 검정, 글꼴이 Arial | 템플릿 `globals.css` 의 `body` 규칙이 Tailwind 를 이긴다 → `publish/next/globals.css` 로 통째로 |
| F | 서버 파일을 저장할 때마다 로그아웃된다 | `--watch` 가 서버를 다시 켜서 메모리 세션 장부가 비었다 → 정상. 다시 로그인 |
| G | ⑤ 단계 `migrate dev` 가 `Added the required column user_id … There are N rows` | 주인 없는 연습 할 일이 남았다 → 연습 데이터니까 `npx prisma migrate reset` 후 다시 |
| H | 할 일이 하루 전 날짜로 들어간다 | `Date` 로 바꿔 저장했다 → 날짜는 글자 그대로(SPEC 규칙 1) |

배포는 슈니버시티 레슨 「배포 — TiDB · Render · Vercel」 에 있다.
