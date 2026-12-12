# GemiGPT

Dual-Model Parallel AI Dispatch & Deterministic Synthesis Platform.

## Quick Start

### Backend
```bash
cd backend
python -m venv venv
venv\Scriptsctivate
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

### Frontend / Desktop (Tauri)
```bash
cd frontend
npm install
npm run tauri dev
```

## License

Distributed under the MIT License. See [LICENSE](LICENSE).
