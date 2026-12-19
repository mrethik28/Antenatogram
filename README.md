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

> **Status:** a work in progress. Sign-up, sign-in, token refresh, pregnancies and measurements are wired up end to end. Some dashboard pages, including appointments and the patient list, still show sample data.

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
  src/components/      auth and pregnancy routes and services
  database/            table schemas and queries; tables are created on startup
```

### API

| Method                  | Route                                                              | What it does                         |
| ----------------------- | ------------------------------------------------------------------ | ------------------------------------ |
| `POST`                  | `/auth/signup` · `/auth/signin` · `/auth/logout` · `/auth/refresh` | Accounts and sessions                |
| `POST`                  | `/pregnancy/addPregnancy` · `/pregnancy/currentPregnancy`          | Create or fetch the active pregnancy |
| `GET`                   | `/pregnancy/records/fetch`                                         | List measurements                    |
| `POST` `PATCH` `DELETE` | `/pregnancy/records/add` · `/update` · `/remove`                   | Manage measurements                  |

## 🛠️ Run it locally

You need [Node.js 24](https://nodejs.org) and [Docker](https://www.docker.com/products/docker-desktop/). MySQL runs in Docker, so you don't need to install it.

```sh
npm run setup   # creates .env with random passwords and secrets, then installs dependencies
npm run dev     # starts MySQL and the test inbox in Docker, then the API and the web app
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
npm test            # Vitest
npm run build
```

CI runs all of these on every pull request.

## 📜 History

This repo combines the original `Antenatogram-Frontend` and `Antenatogram-Backend` repositories, with their full commit history.
