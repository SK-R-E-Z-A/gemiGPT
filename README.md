# GemiGPT

Ask once. Get both answers, then the one they agree on.

GemiGPT sends your prompt to OpenAI and Gemini at the same time, then merges the two replies into one. Where the models agree, you see the consensus. Where they don't, you see both sides. Every API key is encrypted at rest, and nothing leaves your machine except the calls to the models you configured.

![GemiGPT](frontend/src-tauri/icons/128x128@2x.png)

## Why

One model can be confidently wrong. Two models that reach the same answer independently are much harder to fool, and when they disagree you learn more from the disagreement than from either reply alone. GemiGPT makes that comparison automatic instead of something you do by hand in two browser tabs.

## Features

- **Parallel dispatch** to OpenAI and Gemini, with retries and backoff per provider
- **Deterministic synthesis**: consensus, differences, a confidence score, and a clear degraded mode when one provider fails
- **Zero-trust credentials**: keys encrypted with Fernet (PBKDF2-HMAC-SHA256) before they touch the database
- **Native desktop app** on Windows, macOS, and Linux via Tauri v2

## Download

Grab the installer for your OS from the [latest release](https://github.com/SK-R-E-Z-A/gemiGPT/releases/latest).

The v0.1.1 release has Windows and Linux installers. For macOS, use the [v0.1.0 release](https://github.com/SK-R-E-Z-A/gemiGPT/releases/tag/v0.1.0) until the macOS build is fixed.

The desktop app talks to a backend. For local use, run the backend yourself (below). To point the app at a hosted backend, set `VITE_API_BASE` before building.

## Run it yourself

**Backend**

```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python -m uvicorn app.main:app --reload --port 8000
```

**Desktop app**

```powershell
cd frontend
npm install
npm run tauri dev
```

Copy `backend/.env.example` to `backend/.env` and fill in `FERNET_KEY` and `SECRET_KEY` before anything else. Generate both with `python -c "import secrets; print(secrets.token_urlsafe(48))"`. The app refuses to start in production without them.

## Configuration

| Variable | Where | What |
| --- | --- | --- |
| `FERNET_KEY` | `backend/.env` | Encrypts stored API keys |
| `SECRET_KEY` | `backend/.env` | Signs login tokens |
| `DATABASE_URL` | `backend/.env` | SQLite by default, Postgres when you set it |
| `VITE_API_BASE` | build time | Backend URL baked into the desktop app |

Your OpenAI and Gemini keys are not environment variables. You enter them in the app, and they are encrypted before storage.

## How synthesis works

Both providers answer the same prompt concurrently. The synthesizer scores how much the replies overlap and returns four things: a single merged answer, the points both models share, the points they don't, and a confidence score from 0 to 100. If one provider errors, you still get the other reply, marked as degraded, instead of a failure.

## Contributing

Issues and pull requests are welcome. Bug reports go in the bug template, ideas in the feature template. Please don't open a public issue for a security problem. See [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
