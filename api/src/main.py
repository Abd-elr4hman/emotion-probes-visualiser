"""FastAPI application entry point."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .generation import router as generation_router

app = FastAPI(
    title="Emotion Trajectory API",
    description="Real-time emotion scoring during LLM generation",
    version="0.1.0",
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
