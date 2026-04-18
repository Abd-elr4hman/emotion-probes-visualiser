"""Core generation logic — pure sync, CPU-heavy work happens here."""
from pathlib import Path
from typing import Generator
import json

import torch
import numpy as np
from transformers import AutoModelForCausalLM, AutoTokenizer

# -----------------------------------------------------------------------------
# Config
# -----------------------------------------------------------------------------

MODEL_NAME = "TinyLlama/TinyLlama-1.1B-Chat-v1.0"
VECTORS_DIR = Path(__file__).parent.parent.parent.parent.parent / "emoj-poc" / "data" / "vectors"
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

# -----------------------------------------------------------------------------
# Cached model and vectors (loaded once)
# -----------------------------------------------------------------------------

_model = None
_tokenizer = None
_emotion_vectors = None
_layer = None


def _load_model():
    """Load model and tokenizer (cached)."""
    global _model, _tokenizer

    if _model is not None:
        return _model, _tokenizer

    print(f"Loading {MODEL_NAME}...")
    _model = AutoModelForCausalLM.from_pretrained(
        MODEL_NAME,
        torch_dtype=torch.float16 if DEVICE == "cuda" else torch.float32,
        device_map="auto" if DEVICE == "cuda" else None,
    )
    _tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME, padding_side="left")
    if _tokenizer.pad_token_id is None:
        _tokenizer.pad_token_id = _tokenizer.eos_token_id

    print(f"Model loaded on {DEVICE}. Layers: {_model.config.num_hidden_layers}")
    return _model, _tokenizer


def _load_emotion_vectors():
    """Load emotion vectors (cached)."""
    global _emotion_vectors, _layer

    if _emotion_vectors is not None:
        return _emotion_vectors, _layer

    print(f"Loading emotion vectors from {VECTORS_DIR}...")
    data = np.load(VECTORS_DIR / "emotion_vectors_cleaned.npz")
    with open(VECTORS_DIR / "metadata.json") as f:
        metadata = json.load(f)

    emotions = metadata["emotions"]
    _emotion_vectors = {e: torch.tensor(data[f"vec_{e}"]) for e in emotions}
    _layer = metadata["layer"]

    print(f"Loaded {len(_emotion_vectors)} emotion vectors for layer {_layer}")
    return _emotion_vectors, _layer


# -----------------------------------------------------------------------------
# Scoring
# -----------------------------------------------------------------------------

def _score_hidden_state(hidden_state: torch.Tensor, emotion_vectors: dict, emotions: list[str]) -> dict[str, float]:
    """Score a hidden state against emotion vectors via cosine similarity."""
    scores = {}
    for emotion in emotions:
        vec = emotion_vectors[emotion].to(hidden_state.device, dtype=hidden_state.dtype)
        score = torch.dot(hidden_state, vec) / (hidden_state.norm() * vec.norm() + 1e-8)
        scores[emotion] = round(score.item(), 4)
    return scores


# -----------------------------------------------------------------------------
# Generation
# -----------------------------------------------------------------------------

def generate_with_emotions_sync(
    prompt: str,
    max_tokens: int,
    temperature: float,
    top_p: float,
    emotions: list[str],
) -> Generator[dict, None, None]:
    """
    Generate tokens with emotion scores.

    Pure sync generator — runs in background thread.

    Yields dicts with:
        - token: str
        - position: int
        - scores: dict[str, float]
    """
    model, tokenizer = _load_model()
    emotion_vectors, layer = _load_emotion_vectors()

    # Filter to requested emotions
    available = set(emotion_vectors.keys())
    emotions_to_track = [e for e in emotions if e in available]

    # Tokenize prompt
    inputs = tokenizer(prompt, return_tensors="pt").to(model.device)
    input_ids = inputs.input_ids
    prompt_len = input_ids.shape[1]

    # Track previous decoded text to extract new token
    prev_text = ""

    for step in range(max_tokens):
        with torch.no_grad():
            outputs = model(input_ids, output_hidden_states=True)

        # Get hidden state at last token, target layer
        hidden_state = outputs.hidden_states[layer][0, -1, :]

        # Score against emotion vectors
        scores = _score_hidden_state(hidden_state, emotion_vectors, emotions_to_track)

        # Sample next token
        logits = outputs.logits[0, -1, :]

        if temperature > 0:
            logits = logits / temperature
            probs = torch.softmax(logits, dim=-1)

            # Top-p sampling
            sorted_probs, sorted_indices = torch.sort(probs, descending=True)
            cumsum = torch.cumsum(sorted_probs, dim=-1)
            mask = cumsum - sorted_probs > top_p
            sorted_probs[mask] = 0
            sorted_probs = sorted_probs / sorted_probs.sum()

            idx = torch.multinomial(sorted_probs, 1)
            next_token = sorted_indices[idx]
        else:
            next_token = logits.argmax().unsqueeze(0)

        # Append to sequence
        input_ids = torch.cat([input_ids, next_token.unsqueeze(0)], dim=1)

        # Decode full generated text and extract new token (preserves spaces)
        full_text = tokenizer.decode(input_ids[0, prompt_len:], skip_special_tokens=True)
        token_str = full_text[len(prev_text):]
        prev_text = full_text

        # Yield token
        yield {
            "token": token_str,
            "position": step,
            "scores": scores,
        }

        # Check for EOS
        if next_token.item() == tokenizer.eos_token_id:
            break
