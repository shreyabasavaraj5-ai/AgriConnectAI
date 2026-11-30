from typing import Dict, List, Set
from fastapi import WebSocket


class ConnectionManager:
    """Manages WebSocket connections for live bidding rooms and global marketplace updates."""

    def __init__(self):
        self.product_rooms: Dict[int, Set[WebSocket]] = {}
        self.marketplace_connections: Set[WebSocket] = set()
        self.user_connections: Dict[int, Set[WebSocket]] = {}

    async def connect_product(self, product_id: int, websocket: WebSocket):
        await websocket.accept()
        self.product_rooms.setdefault(product_id, set()).add(websocket)

    def disconnect_product(self, product_id: int, websocket: WebSocket):
        if product_id in self.product_rooms:
            self.product_rooms[product_id].discard(websocket)
            if not self.product_rooms[product_id]:
                del self.product_rooms[product_id]

    async def connect_marketplace(self, websocket: WebSocket):
        await websocket.accept()
        self.marketplace_connections.add(websocket)

    def disconnect_marketplace(self, websocket: WebSocket):
        self.marketplace_connections.discard(websocket)

    async def connect_user(self, user_id: int, websocket: WebSocket):
        await websocket.accept()
        self.user_connections.setdefault(user_id, set()).add(websocket)

    def disconnect_user(self, user_id: int, websocket: WebSocket):
        if user_id in self.user_connections:
            self.user_connections[user_id].discard(websocket)
            if not self.user_connections[user_id]:
                del self.user_connections[user_id]

    async def broadcast_to_product(self, product_id: int, payload: dict):
        dead: List[WebSocket] = []
        for ws in list(self.product_rooms.get(product_id, set())):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect_product(product_id, ws)

        # Also broadcast to global marketplace listeners so live cards update automatically
        await self.broadcast_marketplace(payload)

    async def broadcast_marketplace(self, payload: dict):
        dead: List[WebSocket] = []
        for ws in list(self.marketplace_connections):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect_marketplace(ws)

    async def send_to_user(self, user_id: int, payload: dict):
        dead: List[WebSocket] = []
        for ws in list(self.user_connections.get(user_id, set())):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect_user(user_id, ws)


ws_manager = ConnectionManager()
