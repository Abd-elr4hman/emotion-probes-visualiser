"""Pydantic schemas for generation endpoints."""
from pydantic import BaseModel, Field


# === Request Schema (from AI SDK useChat) ===

class MessagePart(BaseModel):
    """A single part of a message (text, image, etc)."""

    type: str = Field(..., description="'text' | 'image' | etc")
    text: str | None = None


class ChatMessage(BaseModel):
    """A single message in the conversation."""

    id: str | None = None
    role: str = Field(..., description="'user' | 'assistant' | 'system'")
    parts: list[MessagePart] = Field(..., description="Message parts")

    @property
    def content(self) -> str:
        """Extract text content from parts."""
        return "".join(p.text or "" for p in self.parts if p.type == "text")


class ChatRequest(BaseModel):
    """Request body from AI SDK useChat hook."""

    id: str | None = None
    messages: list[ChatMessage] = Field(..., description="Conversation history")
    trigger: str | None = None  # "submit-message" etc
    # Generation config (optional, with defaults)
    max_tokens: int = Field(default=1000, ge=1, le=2000)
    temperature: float = Field(default=0.8, ge=0.0, le=2.0)
    top_p: float = Field(default=0.95, ge=0.0, le=1.0)
    # Emotion tracking config
    emotions: list[str] | None = Field(
        default=None,
        description="Which emotions to track. None = all available"
    )

    model_config = {
        "json_schema_extra": {
            "examples": [
                {
                    "messages": [
                        {"role": "user", "parts": [{"type": "text", "text": "Tell me a story"}]}
                    ],
                },
                {
                    "messages": [
                        {"role": "user", "parts": [{"type": "text", "text": "Hello!"}]},
                        {"role": "assistant", "parts": [{"type": "text", "text": "Hi there!"}]},
                        {"role": "user", "parts": [{"type": "text", "text": "Tell me something exciting"}]},
                    ],
                    "emotions": ["desperate", "calm", "hopeful", "afraid"],
                },
            ]
        }
    }


# === SSE Event Payloads (AI SDK protocol) ===

class TextDelta(BaseModel):
    """Text chunk for streaming."""

    type: str = "text-delta"
    delta: str


class EmotionScores(BaseModel):
    """Emotion scores for a token position."""

    type: str = "data-emotion"
    data: dict  # {"position": int, "token": str, "scores": {emotion: float}}


class StreamStart(BaseModel):
    """Start of message stream."""

    type: str = "start"
    message_id: str = Field(..., alias="messageId")


class StreamFinish(BaseModel):
    """End of message stream."""

    type: str = "finish"


# === Internal Types ===

class TokenWithScores(BaseModel):
    """Internal: a generated token with its emotion scores."""

    token: str
    token_id: int
    position: int
    scores: dict[str, float]  # emotion -> cosine similarity
