<div align="center">

# Antenatogram

**A pregnancy record system for patients and doctors.**<br>
Track antenatal measurements, scans, reports and appointments in one place.

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-149ECA?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-5FA04E?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-4479A1?logo=mysql&logoColor=white)

</div>

---

## ✨ Features

|                               |                                                                                                                                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 👩‍⚕️ **Two roles**              | Patients own their records. Doctors see only the patients who invite them, with a one-time code, and patients can remove them at any time and see when they looked.                   |
| 📈 **Measurements over time** | Weight, blood pressure, blood sugar and temperature from the patient; head, abdomen, femur and BPD from scans by the doctor. Charted by week of pregnancy with typical ranges marked. |
| 🤰 **Pregnancy records**      | Week, trimester and due date from the LMP, with revised dating for scans or IVF, test results, and past pregnancies.                                                                  |
| 📁 **Scans and reports**      | Upload PDFs and images, or take a photo on a phone, and view them in the app.                                                                                                         |
| 📅 **Appointments**           | Doctors book visits and write notes afterwards; patients see what's next and can cancel.                                                                                              |
| 🗂️ **Medical history**        | Illnesses, surgeries, allergies, medicines and previous pregnancies, kept by the patient and read by their doctors.                                                                   |
| 🔐 **Auth**                   | Email confirmation and password reset, argon2id password hashing, and sessions you can end from any device.                                                                           |
| 📱 **Phones and desktops**    | A tab bar, bottom sheets and camera uploads on phones; a sidebar on larger screens. Every screen is checked against WCAG 2.2 AA.                                                      |

> **A portfolio project.** It runs locally with made-up demo data. It hasn't been through the reviews a real medical records system needs, so don't put real patient data in it.

## 🧰 How it's built

| Part     | Tech                                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------- |
| Web app  | React 19, TypeScript, React Router, TanStack Query, react-hook-form, Tailwind CSS 4, Radix UI, Recharts |
| API      | Node.js, Express 5, TypeScript, zod                                                                     |
| Database | MySQL 8.4 with Drizzle ORM and migrations                                                               |
| Auth     | argon2id; short-lived JWT access tokens and rotating refresh tokens in an `HttpOnly` cookie             |
| Shared   | One set of zod schemas validates forms in the browser and requests in the API                           |

```
shared/                validation schemas and types used by both the API and the web app
frontend/              React app (Vite), runs on :3000
  src/pages/           one file per screen; each loads when first visited
  src/features/        readings, visits, documents and the rest, shared by both roles
  src/components/      ui/ (buttons, fields, dialogs) and layout/ (app shell, navigation)
  src/lib/             API client and session handling
backend/               Express API, runs on :8008
  src/modules/         routes and services, one folder per feature
  src/db/              schema and database connection
  drizzle/             migrations, generated from the schema
e2e/                   Playwright tests of the whole app, on a phone and a desktop
```

### API

Every route lives under `/api/v1`. Errors always look like `{ "error": { "code", "message", "fields"? } }`.

| Method                        | Route                                                                      | What it does                                                 |
| ----------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `POST`                        | `/auth/register` · `/auth/verify-email` · `/auth/verify-email/resend`      | Sign up and confirm the email address                        |
| `POST`                        | `/auth/login` · `/auth/refresh` · `/auth/logout` · `/auth/logout-all`      | Sessions                                                     |
| `POST`                        | `/auth/password/forgot` · `/auth/password/reset` · `/auth/password/change` | Passwords                                                    |
| `GET` `PATCH`                 | `/me` · `/me/profile`                                                      | The signed-in user and their profile                         |
| `POST` `GET` `DELETE`         | `/me/invite-codes` · `/me/doctors` · `/care-links`                         | Link a doctor with a one-time code; remove them any time     |
| `GET`                         | `/patients` · `/me/access-log`                                             | A doctor's patients; when doctors viewed a patient's records |
| `GET`                         | `/patients/{id}/overview`                                                  | Pregnancy week, latest readings, next appointment            |
| `GET` `POST` `PATCH`          | `/patients/{id}/pregnancies` · `/pregnancies/{id}`                         | Pregnancies, due dates and outcomes                          |
| `GET` `POST` `PATCH` `DELETE` | `/pregnancies/{id}/measurements` · `/measurements/{id}`                    | Readings and ultrasound measurements                         |
| `GET` `POST` `PATCH`          | `/appointments` · `/patients/{id}/appointments`                            | Visits and their summaries                                   |
| `GET` `POST` `DELETE`         | `/patients/{id}/documents` · `/documents/{id}/file`                        | Scans, reports and prescriptions                             |
| `GET` `POST` `PATCH` `DELETE` | `/patients/{id}/history` · `/history/{id}`                                 | Medical history                                              |

The full reference, with request schemas, is at http://localhost:8008/api/v1/docs while the API runs.

### Security

- **Passwords:** hashed with argon2id. Log-in errors don't reveal whether an email has an account, and repeated failures are rate limited.
- **Sessions:**
  - A 15-minute access token, kept only in memory.
  - A 30-day refresh token in an `HttpOnly`, `SameSite=Strict` cookie limited to the auth routes. It's replaced on every use. An old one still works for 10 seconds, in case the browser lost the response carrying the new one; reusing it after that ends the session.
  - Only hashes of tokens are stored.
- **In the browser:** the access token never touches `localStorage` or a readable cookie. Tabs take turns refreshing (Web Locks), so a refresh token is never used twice by accident, and logging out in one tab logs out the others. Pages opened from email links send no `Referer`, so their one-time tokens can't leak.
- **Who sees what:** patients see only their own records. Doctors see a patient's records only while the patient has linked them, and the patient can see every time they looked. Anyone else gets "not found"; tests try every route as another patient, an unlinked doctor and a removed doctor.
- **Uploads:** PDF, JPEG and PNG up to 10 MB, checked by their contents rather than their names. They're stored under random names and only served after the same permission check.
- **Requests:** every input is validated, and the database also enforces key rules such as plausible reading ranges and one active pregnancy per patient. Security headers come from Helmet, only the web app's origin is allowed, and responses are never cached.
- **The web app:** the build ships a Content-Security-Policy that allows scripts only from the app itself, with no `eval` and no plugins. The end-to-end tests fail on any violation.
- **Known limits**, acceptable for a demo but worth knowing:
  - An access token keeps working until it expires (at most 15 minutes) after logging out or changing the password; the refresh token stops working at once.
  - Anyone can sign up as a doctor; there's no licence check. A doctor still sees nothing until a patient shares a code.
  - Rate limits are counted in memory, so they reset when the API restarts and assume a single API process.

## 🛠️ Run it locally

You need [Node.js 24](https://nodejs.org) and [Docker](https://www.docker.com/products/docker-desktop/). MySQL runs in Docker, so you don't need to install it.

```sh
npm run setup   # creates .env with random passwords and secrets, then installs dependencies
npm run dev     # starts MySQL and the test inbox in Docker, applies migrations, then starts the API and the web app
```

| What                              | Where                             |
| --------------------------------- | --------------------------------- |
| Web app                           | http://localhost:3000             |
| API                               | http://localhost:8008             |
| Test inbox (emails the app sends) | http://localhost:8025             |
| API reference                     | http://localhost:8008/api/v1/docs |

To fill the database with demo patients, a doctor and months of readings, run `npm run db:seed`. **This replaces everything in your local database.** Every demo account's password is `antenatogram-demo`:

| Email                | Role    | What's there                                                   |
| -------------------- | ------- | -------------------------------------------------------------- |
| `doctor@example.com` | Doctor  | Linked to Priya and Ananya                                     |
| `priya@example.com`  | Patient | 28 weeks: readings, scans, appointments, reports, history      |
| `ananya@example.com` | Patient | 11 weeks, IVF, second pregnancy                                |
| `kavya@example.com`  | Patient | Nothing yet; try linking her to the doctor with an invite code |

Every setting lives in `.env` at the repo root; `.env.example` explains each one. The API checks them when it starts and refuses to run if one is missing. To stop the Docker services, run `npm run db:down`; your data stays in a Docker volume until you remove it with `docker compose down -v`.

### Checks

```sh
npm run lint        # ESLint
npm run format      # Prettier
npm run typecheck   # TypeScript, in every workspace
npm test            # Vitest; the API's tests use their own database in the Docker MySQL
npm run build
npm run test:e2e    # Playwright, see below
```

The end-to-end tests drive the production build of the web app and the real API in Chromium, once at phone size and once at desktop size. They sign up and read the confirmation email from the test inbox, reset a password, take a patient and a doctor through sharing records, and check every screen with [axe](https://github.com/dequelabs/axe-core). They use their own database and ports, so they don't touch your data or a running `npm run dev`. They need the Docker services running (`npm run db:up`) and, the first time, a browser: `npx playwright install chromium`.

CI runs all of these on every pull request.

## 📜 History

This repo combines the original `Antenatogram-Frontend` and `Antenatogram-Backend` repositories, with their full commit history.
