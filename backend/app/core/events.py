"""Real-time WebSocket and SSE event broker scoped per authenticated user."""
from __future__ import annotations

import asyncio
import json
from collections import defaultdict
from datetime import datetime, timezone
from typing import Any, AsyncIterator, Dict, Set

from fastapi import WebSocket


class RealtimeEventBroker:
    def __init__(self) -> None:
        self._ws_connections: Dict[int, Set[WebSocket]] = defaultdict(set)
        self._sse_queues: Dict[int, Set[asyncio.Queue]] = defaultdict(set)
        self._lock = asyncio.Lock()

    async def connect_ws(self, user_id: int, ws: WebSocket) -> None:
        await ws.accept()
        async with self._lock:
            self._ws_connections[user_id].add(ws)

    async def disconnect_ws(self, user_id: int, ws: WebSocket) -> None:
        async with self._lock:
            self._ws_connections[user_id].discard(ws)

    async def subscribe_sse(self, user_id: int) -> AsyncIterator[str]:
        queue: asyncio.Queue = asyncio.Queue(maxsize=100)
        async with self._lock:
            self._sse_queues[user_id].add(queue)
        try:
            yield f"data: {json.dumps({'type': 'connected', 'timestamp': datetime.now(timezone.utc).isoformat()})}\n\n"
            while True:
                try:
                    payload = await asyncio.wait_for(queue.get(), timeout=20.0)
                    yield f"data: {json.dumps(payload)}\n\n"
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
        finally:
            async with self._lock:
                self._sse_queues[user_id].discard(queue)

    async def publish(self, user_id: int, event_type: str, data: Dict[str, Any]) -> None:
        payload = {
            "type": event_type,
            "data": data,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        async with self._lock:
            ws_list = list(self._ws_connections.get(user_id, set()))
            queues = list(self._sse_queues.get(user_id, set()))

        dead_ws: list[WebSocket] = []
        for ws in ws_list:
            try:
                await ws.send_json(payload)
            except Exception:
                dead_ws.append(ws)
        if dead_ws:
            async with self._lock:
                for ws in dead_ws:
                    self._ws_connections[user_id].discard(ws)

        for q in queues:
            try:
                q.put_nowait(payload)
            except asyncio.QueueFull:
                pass


event_broker = RealtimeEventBroker()
