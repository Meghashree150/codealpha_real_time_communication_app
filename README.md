# Real Time Communication App

A video conferencing and collaboration workspace built with React, Vite, Tailwind CSS, Node.js, Express, Socket.IO, WebRTC and MongoDB.

## Features

- Register, sign in and access protected workspace routes
- Create meeting rooms and invite people using a code or link
- Multi-user audio and video with microphone and camera controls
- Share a screen and switch back to the camera
- Upload and download files within a meeting
- Draw together on a persistent whiteboard with pen, eraser, colors and brush size
- Review recently opened meetings on the current browser
- Responsive interface for desktop and mobile

## Requirements

Install Node.js 20.19 or newer and npm. MongoDB is the default database mode. PostgreSQL is also supported for production. The setup command below supports local development without a database server.

## Quick start

Run these commands from the repository directory.

```sh
npm install
npm run setup
npm run dev
```

Open http://localhost:5173. Register an account, start a meeting and use **Copy invite** to share its link. Open the link in another browser or private window and register a second account to try the meeting. Allow camera and microphone access when prompted. The board and file sharing remain available if media permission is denied.

The setup command creates a git-ignored `.env` with random development secrets and enables single-process local storage. It preserves an existing `.env`. Local data is saved under `server/data` and encrypted uploads under `server/uploads`. Keep the encryption key safe because it is needed to read existing uploads.

## MongoDB development

Start MongoDB locally or with Docker Compose.

```sh
docker compose up -d
```

Set `STORAGE_MODE=mongo` and `MONGODB_URI=mongodb://127.0.0.1:27017/realtime_communication` in `.env`, then run `npm run dev`. The Compose service stores database data in a named volume.

## Configuration

| Variable | Purpose |
| --- | --- |
| `PORT` | Backend port, defaults to 5000 |
| `NODE_ENV` | Set to `production` to serve the built client |
| `STORAGE_MODE` | `mongo`, `postgres`, development-only `local`, or temporary `demo` |
| `DATABASE_URL` | PostgreSQL connection string when using `postgres` |
| `DEMO_NOTICE` | Optional public banner for temporary deployments |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | At least 32 random characters |
| `FILE_ENCRYPTION_KEY` | 32 random bytes encoded as 64 hex characters |
| `CLIENT_ORIGIN` | Allowed browser origin for Socket.IO and CORS |
| `TURN_URL`, `TURN_USERNAME`, `TURN_PASSWORD` | Optional TURN relay configuration |

The Vite development proxy targets port 5000. If you change the backend port, update `client/vite.config.js` as well. Use `.env.example` as a reference. Never commit secrets or upload data.

## Build and test

```sh
npm run build
npm test
npm run smoke
```

The test suite uses an isolated in-memory store to check authentication, room access, encrypted file handling and Socket.IO whiteboard synchronization. MongoDB connectivity and real browser media permissions require a running environment.

## Production

1. Configure MongoDB or PostgreSQL. Set `STORAGE_MODE=mongo` or `STORAGE_MODE=postgres` and `NODE_ENV=production`.
2. Set strong independent secrets and the exact public HTTPS origin in `CLIENT_ORIGIN`.
3. Run `npm run build` followed by `npm start`.
4. Place the server behind an HTTPS reverse proxy that forwards WebSocket upgrades. Camera, microphone and screen capture require a secure browser context, with localhost as a development exception.
5. Configure a TURN relay for users behind restrictive networks. The included public STUN server alone cannot guarantee connectivity.
6. Persist and back up the database. PostgreSQL stores encrypted uploads in the database. MongoDB mode also requires a persistent upload directory. Back up the file encryption key separately.

On Render, use a Node web service with build command `npm ci && npm run build` and start command `npm start`. Set `CLIENT_ORIGIN` to the public HTTPS URL, or leave it unset to use Render's external URL. Set independent random secrets in the service environment. Free Render Postgres databases expire after 30 days and have no managed backups. Use a paid database or another durable provider for real users. A free web service can spin down when idle.

For a temporary public preview, `STORAGE_MODE=demo` uses the server's ephemeral temporary directory. Set `DEMO_NOTICE` to warn users that accounts and files can disappear on restarts or idle shutdown. Never use this mode for important data. Configure MongoDB or PostgreSQL for durable use.

WebRTC encrypts media in transit using DTLS-SRTP. HTTPS protects application traffic, and uploaded files are encrypted at rest with AES-256-GCM. Meeting codes act as invitations, so share them privately. The application does not provide end-to-end encryption for stored whiteboard data or server-managed files. File uploads are limited to 10 MB and an extension allowlist. Add malware scanning and operational monitoring before broad public deployment.

The peer mesh is intended for small meetings. Larger deployments may need a selective forwarding unit and a shared Socket.IO adapter. The included server runs as a single instance.

## Project layout

```text
client/          React interface and WebRTC meeting controls
client/src/responsive.css  Media queries for phones, tablets and desktops
server/src/      Express API, authentication, storage and Socket.IO
server/test/     Backend and real-time integration tests
scripts/         Development configuration setup
compose.yaml     Optional local MongoDB service
```
