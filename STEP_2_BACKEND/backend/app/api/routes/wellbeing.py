"""Wellbeing Radar, Research Insights Network, Notifications, and Real-time SSE/WS routes."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.events import event_broker
from app.core.security import decode_token
from app.models.intelligence import Notification, WellbeingEntry
from app.models.user import ConsentRecord, User
from app.services.wellbeing import compute_pressure_radar, get_insights_network_aggregates

router = APIRouter(tags=["Wellbeing, Notifications & Realtime"])


class WellbeingSurveyRequest(BaseModel):
    stress_level: int = Field(ge=1, le=5)
    workload_satisfaction: int = Field(ge=1, le=5)
    sleep_hours: float = Field(ge=2.0, le=14.0)
    break_frequency: str = Field(default="regular", pattern="^(none|minimal|regular|frequent)$")
    notes: str = Field(default="", max_length=500)


@router.get("/api/wellbeing/radar")
def get_wellbeing_radar(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return compute_pressure_radar(db, current_user.id)


@router.post("/api/wellbeing/survey", status_code=status.HTTP_201_CREATED)
def submit_wellbeing_survey(
    payload: WellbeingSurveyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    consent = db.query(ConsentRecord).filter(ConsentRecord.user_id == current_user.id).first()
    if consent and not consent.wellbeing_radar_opt_in:
        raise HTTPException(status_code=403, detail="Wellbeing Radar is currently opted out in your privacy settings.")

    entry = WellbeingEntry(
        user_id=current_user.id,
        stress_level=payload.stress_level,
        workload_satisfaction=payload.workload_satisfaction,
        sleep_hours=payload.sleep_hours,
        break_frequency=payload.break_frequency,
        notes=payload.notes.strip(),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return {"id": entry.id, "recorded_at": entry.recorded_at.isoformat()}


@router.delete("/api/wellbeing/records")
def delete_wellbeing_records(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    deleted = db.query(WellbeingEntry).filter(WellbeingEntry.user_id == current_user.id).delete()
    db.commit()
    return {"deleted_entries": deleted}


@router.get("/api/wellbeing/insights-network")
def get_research_network(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return get_insights_network_aggregates(db, current_user.id)


@router.get("/api/notifications")
def list_notifications(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    notifs = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(40)
        .all()
    )
    return [
        {
            "id": n.id,
            "category": n.category,
            "title": n.title,
            "message": n.message,
            "severity": n.severity,
            "is_read": n.is_read,
            "action_url": n.action_url,
            "created_at": n.created_at.isoformat(),
        }
        for n in notifs
    ]


@router.patch("/api/notifications/{notif_id}/read")
def mark_notification_read(notif_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    n = db.query(Notification).filter(Notification.id == notif_id, Notification.user_id == current_user.id).first()
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found.")
    n.is_read = True
    db.commit()
    return {"id": n.id, "is_read": True}


@router.post("/api/notifications/read-all")
def mark_all_notifications_read(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(Notification).filter(Notification.user_id == current_user.id, Notification.is_read.is_(False)).update({"is_read": True})
    db.commit()
    return {"ok": True}


@router.get("/api/realtime/events")
async def sse_events(token: str = Query(...)):
    payload = decode_token(token, expected_type="access")
    user_id = int(payload["sub"])
    return StreamingResponse(event_broker.subscribe_sse(user_id), media_type="text/event-stream")


@router.websocket("/ws/events")
async def websocket_events(websocket: WebSocket, token: str = Query(...)):
    try:
        payload = decode_token(token, expected_type="access")
        user_id = int(payload["sub"])
    except Exception:
        await websocket.close(code=1008)
        return

    await event_broker.connect_ws(user_id, websocket)
    try:
        while True:
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        await event_broker.disconnect_ws(user_id, websocket)
