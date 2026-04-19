"""FastAPI application entry point."""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .generation import router as generation_router
from .generation.core import _load_model, _load_emotion_vectors


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load models on startup."""
    print("🚀 Starting up...")
    print("📦 Loading model and emotion vectors...")
    _load_model()
    _load_emotion_vectors()
    print("✅ Ready to serve requests!")
    yield
    print("👋 Shutting down...")


app = FastAPI(
    title="Emotion Trajectory API",
    description="Real-time emotion scoring during LLM generation",
    version="0.1.0",
    lifespan=lifespan,
)

# CORS for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(generation_router)


@app.get("/health")
async def health():
    """Health check endpoint."""
    return {"status": "ok"}
