# Emotion Probes

Real-time emotion probes visualisation during LLM text generation.

## Requirements

- Python 3.11+
- Node.js 18+
- 8GB+ RAM (model loads ~4GB)
- GPU optional (CUDA supported, falls back to CPU)

## Setup

### 1. Clone the repo

```bash
git clone <repo-url>
cd emotion-probes-visualiser
```

### 2. Install API dependencies

```bash
cd api
pip install uv
uv sync
```

### 3. Install UI dependencies

```bash
cd ../ui
npm install
```

## Running

### 1. Start the API (terminal 1)

```bash
cd api
uv run uvicorn src.main:app --reload
```

Wait for "Ready to serve requests!" — the model loads on startup.

### 2. Start the UI (terminal 2)

```bash
cd ui
npm run dev
```

### 3. Open the app

Go to http://localhost:5173
