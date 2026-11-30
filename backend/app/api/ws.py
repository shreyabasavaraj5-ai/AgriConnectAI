from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.websockets.manager import ws_manager

router = APIRouter(tags=["WebSockets"])


@router.websocket("/ws/bids/{product_id}")
async def product_bidding_ws(websocket: WebSocket, product_id: int):
    await ws_manager.connect_product(product_id, websocket)
    try:
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_json({"event": "pong"})
    except WebSocketDisconnect:
        ws_manager.disconnect_product(product_id, websocket)


@router.websocket("/ws/marketplace")
async def marketplace_ws(websocket: WebSocket):
    await ws_manager.connect_marketplace(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_json({"event": "pong"})
    except WebSocketDisconnect:
        ws_manager.disconnect_marketplace(websocket)
