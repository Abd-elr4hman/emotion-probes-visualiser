"""Generation service — async wrapper for streaming tokens."""
import asyncio
from concurrent.futures import ThreadPoolExecutor
from typing import AsyncGenerator

from .schemas import ChatMessage
from .core import generate_with_emotions_sync

# Emotions we have vectors for (from emoj-poc)
AVAILABLE_EMOTIONS: set[str] = {
    "desperate",
    "calm",
    "hopeful",
    "satisfied",
    "afraid",
    "loving",
    "confident",
    "grateful",
    "proud",
    "playful",
    "surprised",
    "reflective",
    "gloomy",
    "obstinate",
    "angry",
    "anxious",
    "frustrated",
    "guilty",
}

# Thread pool for running sync generation
_executor = ThreadPoolExecutor(max_workers=2)


async def generate_with_emotions(
    messages: list[ChatMessage],
    max_tokens: int,
    temperature: float,
    top_p: float,
    emotions: list[str] | None,
) -> AsyncGenerator[dict, None]:
    """
    Async wrapper for streaming token generation.

    Runs sync generation in a background thread, yields tokens via queue.

    Main thread (async event loop)          Background thread (sync generation)
             │                                         │
             │    ┌─────────────────────────────────── │ generate token 1
             │    │                                    │ queue.put(token1)
             │ ◄──┘ await queue.get() → token1         │
             │    yield token1 (SSE)                   │
             │                                         │ generate token 2
             │    ┌─────────────────────────────────── │ queue.put(token2)
             │ ◄──┘ await queue.get() → token2         │
             │    yield token2 (SSE)                   │
             │         ...                             │ ...
             │                                         │ queue.put(None) ← done
             │ ◄── await queue.get() → None            │
             │    break                                │
    """
    emotions_to_track = emotions or list(AVAILABLE_EMOTIONS)

    # Build simple prompt (single turn, no chat history)
    user_message = messages[-1].content if messages else ""
    prompt = f"<|user|>\n{user_message}\n<|assistant|>\n"

    loop = asyncio.get_event_loop()
    queue: asyncio.Queue[dict | None] = asyncio.Queue()

    def run_sync():
        try:
            for item in generate_with_emotions_sync(
                prompt=prompt,
                max_tokens=max_tokens,
                temperature=temperature,
                top_p=top_p,
                emotions=emotions_to_track,
            ):
                loop.call_soon_threadsafe(queue.put_nowait, item)
        except Exception as e:
            import traceback
            traceback.print_exc()
            loop.call_soon_threadsafe(queue.put_nowait, {"error": str(e)})
        finally:
            loop.call_soon_threadsafe(queue.put_nowait, None)

    _executor.submit(run_sync)

    while True:
        item = await queue.get()
        if item is None:
            break
        yield item
