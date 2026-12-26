# GemiGPT

Ask once. Get both answers, then the one they agree on.

GemiGPT sends your prompt to OpenAI and Gemini at the same time, then merges the two replies into one. Where the models agree, you see the consensus. Where they don't, you see both sides. It's a standalone desktop app — no server, no account. Your API keys and chat history stay on your machine, and nothing leaves it except the calls to the models you configured.

![GemiGPT](frontend/src-tauri/icons/128x128@2x.png)

## Why

One model can be confidently wrong. Two models that reach the same answer independently are much harder to fool, and when they disagree you learn more from the disagreement than from either reply alone. GemiGPT makes that comparison automatic instead of something you do by hand in two browser tabs.

## Features

- **Parallel dispatch** to OpenAI and Gemini, answered concurrently
- **Deterministic synthesis**: consensus, differences, a confidence score, and a clear degraded mode when one provider fails
- **Standalone**: calls the providers directly from the app (via Tauri's native HTTP), so there's nothing to host and no login
- **Local only**: your API keys and conversations live on your device, never on a server
- **Native desktop app** built with Tauri v2

## Download

Grab the installer from the [latest release](https://github.com/SK-R-E-Z-A/gemiGPT/releases/latest). Windows (64-bit) is the published build.

The installer is unsigned, so Windows SmartScreen may warn "unknown publisher" — click **More info → Run anyway**.

## Setup

1. Install and launch GemiGPT.
2. Settings opens on first run — paste your [OpenAI key](https://platform.openai.com/api-keys), your [Gemini key](https://aistudio.google.com/apikey), or both.
3. Start chatting.

Your keys are billed to your own provider accounts. They're stored locally on this device and sent only to the provider they belong to.

## Run it yourself

Needs [Node.js](https://nodejs.org/) and the [Rust toolchain](https://www.rust-lang.org/tools/install).

```powershell
cd frontend
npm install
npm run tauri dev
```

To build installers: `npm run tauri build`. Tauri can target macOS and Linux as well as Windows; only Windows is released here.

## How synthesis works

Both providers answer the same prompt concurrently. The synthesizer scores how much the replies overlap and returns four things: a single merged answer, the points both models share, the points they don't, and a confidence score from 0 to 100. If one provider errors, you still get the other reply, marked as degraded, instead of a failure.

## Contributing

Issues and pull requests are welcome. Bug reports go in the bug template, ideas in the feature template. Please don't open a public issue for a security problem. See [SECURITY.md](SECURITY.md).

## License

Licensed under the [Apache License 2.0](LICENSE). Copyright 2026 Saiful Kabir Reza.
If you share this project or something built from it, keep the [NOTICE](NOTICE) file, which credits the author.
