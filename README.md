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

> **Status:** being rebuilt. The new API is complete: accounts, doctor–patient linking, pregnancies, readings, appointments, documents and medical history. The web app's dashboard pages still show sample data until the redesigned web app lands.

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
  - A 30-day refresh token in an `HttpOnly`, `SameSite=Strict` cookie limited to the auth routes. It's replaced on every use, and reusing an old one ends the session.
  - Only hashes of tokens are stored.
- **Who sees what:** patients see only their own records. Doctors see a patient's records only while the patient has linked them, and the patient can see every time they looked. Anyone else gets "not found"; tests try every route as another patient, an unlinked doctor and a removed doctor.
- **Uploads:** PDF, JPEG and PNG up to 10 MB, checked by their contents rather than their names. They're stored under random names and only served after the same permission check.
- **Requests:** every input is validated, and the database also enforces key rules such as plausible reading ranges and one active pregnancy per patient. Security headers come from Helmet, only the web app's origin is allowed, and responses are never cached.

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
```

CI runs all of these on every pull request.

## 📜 History

This repo combines the original `Antenatogram-Frontend` and `Antenatogram-Backend` repositories, with their full commit history.
