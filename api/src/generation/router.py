"""Generation router with SSE streaming endpoint."""
import json
import uuid
from collections.abc import AsyncIterable

from fastapi import APIRouter, Request
from sse_starlette.sse import EventSourceResponse, ServerSentEvent

from .schemas import ChatRequest, ChatMessage
from .service import generate_with_emotions, AVAILABLE_EMOTIONS

router = APIRouter(prefix="/api", tags=["generation"])


def validate_messages(messages: list[ChatMessage]) -> None:
    """Validate message list structure."""
    if not messages:
        raise ValueError("Messages list cannot be empty")

    # Last message should be from user
    if messages[-1].role != "user":
        raise ValueError("Last message must be from user")

    # Validate roles
    valid_roles = {"user", "assistant", "system"}
    for msg in messages:
        if msg.role not in valid_roles:
            raise ValueError(f"Invalid role: {msg.role}. Must be one of {valid_roles}")

    # System message only allowed at start
    for i, msg in enumerate(messages):
        if msg.role == "system" and i != 0:
            raise ValueError("System message can only appear at the start")


def validate_emotions(emotions: list[str] | None, available: set[str]) -> list[str]:
    """Validate and return emotions to track."""
    if emotions is None:
        return list(available)

    invalid = set(emotions) - available
    if invalid:
        raise ValueError(f"Unknown emotions: {invalid}. Available: {available}")

    return emotions


async def sse_stream(request: ChatRequest) -> AsyncIterable[ServerSentEvent]:
    """Generate SSE stream matching AI SDK v6 protocol."""
    message_id = str(uuid.uuid4())
    text_part_id = str(uuid.uuid4())

    # Start message
    yield ServerSentEvent(data=json.dumps({"type": "start", "messageId": message_id}))

    # Start text part
    yield ServerSentEvent(data=json.dumps({"type": "text-start", "id": text_part_id}))

    try:
        async for token_data in generate_with_emotions(
            messages=request.messages,
            max_tokens=request.max_tokens,
            temperature=request.temperature,
            top_p=request.top_p,
            emotions=request.emotions,
        ):
            # Text delta (with id for v6)
            yield ServerSentEvent(
                data=json.dumps({
                    "type": "text-delta",
                    "id": text_part_id,
                    "delta": token_data["token"],
                }),
            )

            # Emotion scores (custom data part)
            yield ServerSentEvent(
                data=json.dumps({
                    "type": "data-emotion",
                    "data": {
                        "position": token_data["position"],
                        "token": token_data["token"],
                        "scores": token_data["scores"],
                    },
                }),
            )

    except Exception as e:
        yield ServerSentEvent(data=json.dumps({"type": "error", "error": str(e)}))
        return

    # End text part
    yield ServerSentEvent(data=json.dumps({"type": "text-end", "id": text_part_id}))

    # Finish message
    yield ServerSentEvent(data=json.dumps({"type": "finish"}))

    # Done signal
    yield ServerSentEvent(data="[DONE]")


@router.post("/chat")
async def chat(request: Request, body: ChatRequest):
    """
    Stream chat completion with emotion scores.

    Follows AI SDK UI Message Stream protocol.
    Returns SSE with text-delta and data-emotion events.
    """
    # Validate
    validate_messages(body.messages)
    body.emotions = validate_emotions(body.emotions, AVAILABLE_EMOTIONS)

    return EventSourceResponse(
        sse_stream(body),
        headers={"X-Vercel-AI-UI-Message-Stream": "v1"},
    )


@router.get("/emotions")
async def list_emotions():
    """List available emotions for tracking."""
    return {"emotions": list(AVAILABLE_EMOTIONS)}
