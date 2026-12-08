# ChatRoulette

A full-stack peer-to-peer learning platform that connects people who want to learn a skill with people who can teach it through real-time, one-to-one video calls. After a conversation, the application generates an AI-powered summary with key takeaways and next steps.

**Live demo:** [Open ChatRoulette](https://16.171.59.158/) · **Repository:** [GitHub](https://github.com/SergioVed/ChatRoulette)

[![CI](https://github.com/SergioVed/ChatRoulette/actions/workflows/ci.yaml/badge.svg)](https://github.com/SergioVed/ChatRoulette/actions/workflows/ci.yaml)
[![CD](https://github.com/SergioVed/ChatRoulette/actions/workflows/cd.yaml/badge.svg)](https://github.com/SergioVed/ChatRoulette/actions/workflows/cd.yaml)

## Features

- Registration and login with JWT authentication and Argon2id password hashing.
- Skill selection with teaching or learning roles for each selected skill.
- Real-time matchmaking based on compatible skills and complementary roles.
- One-to-one audio/video calls with camera and microphone controls, call termination and partner switching.
- WebSocket heartbeat and connection cleanup.
- Audio transcription using Whisper and AI-generated conversation summaries, available to both call participants.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| Backend | NestJS, TypeScript, REST API, WebSockets (`ws`) |
| Database | PostgreSQL, TypeORM, migrations |
| Real-time communication | WebRTC, WebSocket signaling, STUN |
| AI | Groq API, Whisper Large V3, GPT-OSS 20B |
| Testing | Jest, Supertest, Dockerized PostgreSQL |
| Deployment | AWS EC2, Docker Compose, Nginx, HTTPS, GitHub Actions |

## Architecture

The application uses a modular NestJS backend and a React frontend. REST handles authentication, skills and summaries; WebSockets handle matchmaking and WebRTC signaling. Audio and video are exchanged directly between browsers using WebRTC.

```mermaid
flowchart LR
    A[Browser A] <-->|WebRTC media| B[Browser B]
    A <-->|HTTPS / WSS| N[Nginx]
    B <-->|HTTPS / WSS| N
    N <-->|REST / WebSocket| S[NestJS]
    S <--> D[(PostgreSQL)]
    S <-->|Transcription / Summary| G[Groq API]
```

The backend maintains an in-memory matchmaking queue and persists user data, call metadata and summaries in PostgreSQL. Call identifiers associate signaling messages and summaries with the correct session. A unique database constraint prevents multiple summaries from being stored for the same call, and participant checks restrict summary access.

## Run locally

Prerequisites: Node.js 24, npm, Docker with Docker Compose, and a Groq API key.

```bash
git clone https://github.com/SergioVed/ChatRoulette.git
cd ChatRoulette
cp .env.example backend/.env
```

Update `backend/.env` with the following settings (replace the example secrets):

```dotenv
PORT=9000
DB_HOST=localhost
DB_PORT=5433
DB_USER=postgres
DB_PASSWORD=replace_me
DB_NAME=teacherstudent
JWT_SECRET=replace_with_a_random_secret
GROQ_API_KEY=your_groq_api_key
```

Start the database and backend:

```bash
docker compose --env-file backend/.env up -d db
cd backend
npm ci
npm run start:dev
```

Database migrations run automatically on backend startup. If the skill catalog is empty, insert sample skills in a separate terminal from the repository root:

```bash
docker compose --env-file backend/.env exec db psql -U postgres -d teacherstudent -c "INSERT INTO skills (name) VALUES ('Java'), ('JavaScript') ON CONFLICT (name) DO NOTHING;"
```

Start the frontend in another terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. The default API and WebSocket endpoints are `http://localhost:9000` and `ws://localhost:4321`. If overriding these in `frontend/.env`, use the corresponding `VITE_API_BASE_URL` and `VITE_WS_BASE_URL` values.

To try matchmaking, use two browser sessions with different accounts and select opposite roles for the same skill. Allow camera and microphone access. Use test conversations that both participants agree to record; the summary feature sends recorded audio to Groq for processing. Summaries require at least 60 transcribed words.

## Testing and deployment

The backend includes unit, integration and end-to-end tests for authentication, user/skill operations and matchmaking. CI builds both applications and runs backend tests against a dedicated PostgreSQL test database. CD automatically deploys successful pushes to `main` to AWS EC2 over SSH using Docker Compose.

See the [CI workflow](.github/workflows/ci.yaml), [CD workflow](.github/workflows/cd.yaml) and [production Compose configuration](compose.prod.yaml) for details. In production, Nginx serves the frontend and proxies API and WebSocket traffic over TLS.

## Current limitations

- WebRTC currently uses STUN without a TURN relay, so calls may fail on restrictive networks.
- Matchmaking state is stored in memory on a single backend instance.
- AI summaries depend on an external service and its audio upload limits.

