# Emotion Probes

Real-time emotion probes visualisation during LLM text generation.

Emotion vectors are extracted by comparing hidden state activations between emotionally-charged and neutral text at a target layer, based on the approach described in Anthropic's [Emotion Concepts and their Function in a Large Language Model](https://transformer-circuits.pub/2026/emotions/index.html) research. During generation, each token's hidden state is scored against these vectors using cosine similarity, producing a real-time emotional trajectory. Currently limited to TinyLlama (~2GB VRAM) — larger models require re-extracting the emotion vectors.

![alt text](resources/image.png)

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

## Todo

- [x] Extract emotion vectors from TinyLlama
- [x] Real-time token-by-token generation with SSE streaming
- [x] Score hidden states against emotion vectors (cosine similarity)
- [x] Visualise emotion trajectory in interactive chart
- [x] Click chart to highlight corresponding token in response
- [x] Emotion toggle selection (choose which emotions to track)
- [x] Preset colors per emotion
- [x] Model preloading on startup
- [ ] Support larger models (Llama 2, Mistral, etc.)
- [ ] Emotion steering (modify generation based on target emotion)
- [ ] Export trajectory data
- [ ] Dark mode

## More Information

For details on the research replication — how emotion concept vectors were extracted, steering, and scoring — visit [emotion-concepts](https://github.com/Abd-elr4hman/emotion-concepts).
