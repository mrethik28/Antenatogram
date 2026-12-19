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

|                               |                                                                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 👩‍⚕️ **Two roles**              | Separate patient and doctor accounts, with pages restricted by role. Doctors see their patient list; patients upload their own reports.          |
| 📈 **Measurements over time** | Weight, blood sugar, temperature and blood pressure, plus foetal growth measurements (HC, AC, FL, BPD), charted across the pregnancy.            |
| 🤰 **Pregnancy records**      | LMP, expected delivery date, IVF and ultrasound dating, glucose tolerance and HbA1c.                                                             |
| 📁 **Scans and reports**      | Upload and view scans, reports and prescriptions.                                                                                                |
| 📅 **Appointments**           | Appointment history with visit summaries.                                                                                                        |
| 🗂️ **Medical history**        | Past illnesses, surgeries, deliveries, discharge details and lifestyle factors.                                                                  |
| 🔐 **Auth**                   | Bcrypt password hashing, short-lived access tokens, and refresh tokens in an `HttpOnly` cookie, stored server-side so each login can be revoked. |

> **Status:** being rebuilt. Accounts (sign-up, email confirmation, log-in, password reset) work end to end on the new API. The dashboard pages still show sample data until the features and the redesigned web app land.

## 🧰 How it's built

| Part     | Tech                                                                          |
| -------- | ----------------------------------------------------------------------------- |
| Frontend | React 18, React Router, Tailwind CSS + Flowbite, Chart.js and Nivo for graphs |
| Backend  | Node.js + Express REST API                                                    |
| Database | MySQL 8, with UUIDs stored as `BINARY(16)`                                    |
| Auth     | JWT access and refresh tokens, bcrypt                                         |

```
shared/                validation schemas and types used by both the API and the web app
frontend/              React app (Vite), runs on :3000
  src/pages/           dashboard, patient history, files, appointments, auth pages
  src/components/      charts, cards, modals, navigation
backend/               Express API, runs on :8008
  src/modules/         routes and services, one folder per feature
  src/db/              schema and database connection
  drizzle/             migrations, generated from the schema
```

### API

Every route lives under `/api/v1`. Errors always look like `{ "error": { "code", "message", "fields"? } }`.

| Method | Route                                                                      | What it does                                    |
| ------ | -------------------------------------------------------------------------- | ----------------------------------------------- |
| `POST` | `/auth/register`                                                           | Create an account and email a confirmation link |
| `POST` | `/auth/verify-email` · `/auth/verify-email/resend`                         | Confirm an email address, or send a new link    |
| `POST` | `/auth/login` · `/auth/refresh` · `/auth/logout` · `/auth/logout-all`      | Sessions                                        |
| `POST` | `/auth/password/forgot` · `/auth/password/reset` · `/auth/password/change` | Passwords                                       |
| `GET`  | `/me`                                                                      | The signed-in user                              |

Pregnancies, measurements, appointments, documents and medical history are being rebuilt on the new schema.

### Security

- **Passwords:** hashed with argon2id. Log-in errors don't reveal whether an email has an account, and repeated failures are rate limited.
- **Sessions:**
  - A 15-minute access token, kept only in memory.
  - A 30-day refresh token in an `HttpOnly`, `SameSite=Strict` cookie limited to the auth routes. It's replaced on every use, and reusing an old one ends the session.
  - Only hashes of tokens are stored.
- **Requests:** every input is validated, security headers come from Helmet, only the web app's origin is allowed, and responses are never cached.

## 🛠️ Run it locally

You need [Node.js 24](https://nodejs.org) and [Docker](https://www.docker.com/products/docker-desktop/). MySQL runs in Docker, so you don't need to install it.

```sh
npm run setup   # creates .env with random passwords and secrets, then installs dependencies
npm run dev     # starts MySQL and the test inbox in Docker, applies migrations, then starts the API and the web app
```

| What                              | Where                 |
| --------------------------------- | --------------------- |
| Web app                           | http://localhost:3000 |
| API                               | http://localhost:8008 |
| Test inbox (emails the app sends) | http://localhost:8025 |

Every setting lives in `.env` at the repo root; `.env.example` explains each one. The API checks them when it starts and refuses to run if one is missing. To stop the Docker services, run `npm run db:down`; your data stays in a Docker volume until you remove it with `docker compose down -v`.

### Checks

```sh
npm run lint        # ESLint
npm run format      # Prettier
npm run typecheck   # TypeScript, in every workspace
npm test            # Vitest; the API's tests use their own database in the Docker MySQL
npm run build
```

CI runs all of these on every pull request.

## 📜 History

This repo combines the original `Antenatogram-Frontend` and `Antenatogram-Backend` repositories, with their full commit history.
