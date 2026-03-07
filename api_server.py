"""
Voicebot Admin Dashboard — FastAPI Backend
==========================================
Serves call data, config management, test-call triggers,
and live transcript streaming for the admin frontend.

Usage:
    uvicorn api_server:app --reload --port 8000
"""

import asyncio
import glob
import json
import os
import re
import time
import yaml
from datetime import datetime
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

# ==========================================
# PATHS
# ==========================================

BASE_DIR = Path(__file__).parent
CALL_LOGS_DIR = BASE_DIR / "call_logs"
REMARKS_DIR = BASE_DIR / "remarks"
CONFIG_PATH = BASE_DIR / "config.yaml"
ENV_PATH = BASE_DIR / ".env"
TRANSCRIPT_PATTERN = str(BASE_DIR / "transcript_*.json")

# Known environment variable keys the voicebot uses
ENV_KEYS = [
    "LIVEKIT_URL",
    "LIVEKIT_API_KEY",
    "LIVEKIT_API_SECRET",
    "GROQ_API_KEY",
    "OPENAI_API_KEY",
    "SARVAM_API_KEY",
    "DATABASE_URL",
]

REMARKS_DIR.mkdir(exist_ok=True)

# ==========================================
# APP SETUP
# ==========================================

app = FastAPI(title="Voicebot Admin API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def verify_token_middleware(request, call_next):
    """Simple middleware to protect /api/ routes with a dummy token."""
    if request.method == "OPTIONS":
        return await call_next(request)
        
    path = request.url.path
    if path.startswith("/api/") and path != "/api/login":
        auth = request.headers.get("Authorization")
        if not auth or auth != "Bearer voicebot-admin-session-token":
            from fastapi.responses import JSONResponse
            return JSONResponse(status_code=401, content={"detail": "Unauthorized"})
    return await call_next(request)


# ==========================================
# MODELS
# ==========================================

class TestCallRequest(BaseModel):
    phone_number: str

class RemarkRequest(BaseModel):
    rating: Optional[int] = None
    remarks: str
    tags: list[str] = []

class ConfigUpdateRequest(BaseModel):
    config: dict

class EnvUpdateRequest(BaseModel):
    env: dict  # {"LIVEKIT_URL": "wss://...", "GROQ_API_KEY": "gsk_..."}

class LoginRequest(BaseModel):
    username: str
    password: str


# ==========================================
# HELPERS
# ==========================================

def load_config() -> dict:
    """Load config.yaml, skipping commented-out sections."""
    try:
        with open(CONFIG_PATH, "r", encoding="utf-8") as f:
            return yaml.safe_load(f) or {}
    except FileNotFoundError:
        return {}


def save_config(cfg: dict):
    """Save config dict back to YAML."""
    with open(CONFIG_PATH, "w", encoding="utf-8") as f:
        yaml.dump(cfg, f, default_flow_style=False, allow_unicode=True, sort_keys=False, width=120)


def get_effective_env() -> dict:
    """Load env vars from .env and override with UI-configured config.yaml 'secrets'."""
    env_vals = {}
    # Read raw .env first
    if ENV_PATH.exists():
        with open(ENV_PATH, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, _, value = line.partition("=")
                key = key.strip()
                value = value.strip().strip('"').strip("'")
                env_vals[key] = value

    # Override with config.yaml secrets
    cfg = load_config()
    secrets = cfg.get("secrets", {})
    if isinstance(secrets, dict):
        for k, v in secrets.items():
            if str(v).strip():  # Only override if non-empty string in UI
                env_vals[k] = str(v).strip()

    # Fill missing keys from os environment if available
    for k in ENV_KEYS:
        if k not in env_vals:
            env_vals[k] = os.getenv(k, "")
            
    # Inject effective keys back into current process environment so dial.py and other parts see them
    for k, v in env_vals.items():
        os.environ[k] = v

    return env_vals

def load_env_vars() -> dict:
    """Wrapper used by API to return current effective environment variables."""
    return get_effective_env()


def save_env_vars(env_dict: dict):
    """Save env vars specifically edited from UI into config.yaml 'secrets'."""
    cfg = load_config()
    existing_secrets = cfg.get("secrets", {})
    
    # Update config.yaml with new values from UI
    if not isinstance(existing_secrets, dict):
        existing_secrets = {}
        
    for key in ENV_KEYS:
        # If UI provides a non-empty value, save it to secrets. Else clear it to fall back to .env
        val = str(env_dict.get(key, "")).strip()
        if val:
            existing_secrets[key] = val
        elif key in existing_secrets:
            del existing_secrets[key]

    cfg["secrets"] = existing_secrets
    save_config(cfg)
    
    # Re-evaluate effective env
    get_effective_env()


def parse_call_log(filepath: str) -> dict:
    """Parse a call log JSON file."""
    with open(filepath, "r", encoding="utf-8") as f:
        data = json.load(f)

    meta = data.get("call_metadata", {})
    transcript = data.get("transcript", [])

    # Load remarks if they exist
    remarks_file = REMARKS_DIR / (Path(filepath).stem + ".json")
    remarks = None
    if remarks_file.exists():
        with open(remarks_file, "r", encoding="utf-8") as f:
            remarks = json.load(f)

    # Compute per-service token breakdown
    cfg = load_config()
    service_tokens = compute_service_tokens(transcript, cfg)

    return {
        "filename": Path(filepath).name,
        "phone_number": meta.get("phone_number", "unknown"),
        "room_name": meta.get("room_name", ""),
        "start_time": meta.get("start_time", ""),
        "end_time": meta.get("end_time", ""),
        "duration_seconds": meta.get("duration_seconds", 0),
        "total_turns": meta.get("total_turns", len([t for t in transcript if t.get("role") in ("agent", "assistant")])),
        "avg_response_latency_ms": meta.get("avg_response_latency_ms", 0),
        "latencies_ms": meta.get("latencies_ms", []),
        "transcript": transcript,
        "message_count": len(transcript),
        "user_messages": len([t for t in transcript if t.get("role") == "user"]),
        "agent_messages": len([t for t in transcript if t.get("role") in ("agent", "assistant")]),
        "remarks": remarks,
        **service_tokens,
    }


def estimate_tokens(text: str) -> int:
    """Rough token estimation: ~1 token per 4 characters for English, ~1 per 2 for Hindi."""
    if not text:
        return 0
    # Check if predominantly Hindi (Devanagari)
    devanagari_count = sum(1 for c in text if '\u0900' <= c <= '\u097F')
    total_chars = len(text)
    if devanagari_count > total_chars * 0.3:
        return max(1, total_chars // 2)
    return max(1, total_chars // 4)


def compute_service_tokens(transcript: list, config: dict = None) -> dict:
    """Compute per-service token breakdown for a call.
    
    - STT tokens: user speech text that STT transcribed
    - LLM input tokens: system prompt + all user messages sent to LLM
    - LLM output tokens: agent/assistant responses generated by LLM
    - TTS tokens: agent response text converted to speech (character count based)
    """
    stt_tokens = 0
    llm_input_tokens = 0
    llm_output_tokens = 0
    tts_tokens = 0

    for entry in transcript:
        text = entry.get("text", "")
        tokens = estimate_tokens(text)
        if entry.get("role") == "user":
            stt_tokens += tokens        # STT produced this text
            llm_input_tokens += tokens  # This text is sent to LLM as input
        elif entry.get("role") in ("agent", "assistant"):
            llm_output_tokens += tokens  # LLM generated this response
            tts_tokens += tokens         # This text is sent to TTS

    # Add system prompt to LLM input
    if config:
        prompt = config.get("agent", {}).get("prompt", "")
        llm_input_tokens += estimate_tokens(prompt)

    return {
        "stt_tokens": stt_tokens,
        "llm_input_tokens": llm_input_tokens,
        "llm_output_tokens": llm_output_tokens,
        "llm_total_tokens": llm_input_tokens + llm_output_tokens,
        "tts_tokens": tts_tokens,
        "total_tokens": stt_tokens + llm_input_tokens + llm_output_tokens + tts_tokens,
    }


# ==========================================
# API ENDPOINTS
# ==========================================

# NOTE: /api/calls/live/active MUST be defined before /api/calls/{filename}
# to prevent FastAPI from matching 'live' as a filename parameter.

@app.get("/api/calls/live/active")
async def get_active_calls():
    """Query LiveKit for active rooms/participants."""
    try:
        from livekit import api as lk_api

        lk = lk_api.LiveKitAPI(
            url=os.getenv("LIVEKIT_URL"),
            api_key=os.getenv("LIVEKIT_API_KEY"),
            api_secret=os.getenv("LIVEKIT_API_SECRET"),
        )

        rooms_response = await lk.room.list_rooms(lk_api.ListRoomsRequest())
        rooms = rooms_response.rooms if hasattr(rooms_response, 'rooms') else []

        active_calls = []
        for room in rooms:
            participants_resp = await lk.room.list_participants(
                lk_api.ListParticipantsRequest(room=room.name)
            )
            participants = participants_resp.participants if hasattr(participants_resp, 'participants') else []

            active_calls.append({
                "room_name": room.name,
                "room_sid": room.sid,
                "num_participants": room.num_participants,
                "created_at": room.creation_time,
                "participants": [
                    {
                        "identity": p.identity,
                        "name": p.name,
                        "state": str(p.state),
                        "joined_at": p.joined_at,
                    }
                    for p in participants
                ],
            })

        await lk.aclose()

        return {"active_calls": active_calls, "total": len(active_calls)}

    except ImportError:
        return {"active_calls": [], "total": 0, "error": "LiveKit SDK not available"}
    except Exception as e:
        return {"active_calls": [], "total": 0, "error": str(e)}


@app.get("/api/dashboard/stats")
async def get_dashboard_stats():
    """Aggregated dashboard statistics."""
    calls = []
    all_latencies = []
    total_duration = 0

    if CALL_LOGS_DIR.exists():
        for fp in sorted(glob.glob(str(CALL_LOGS_DIR / "*.json"))):
            try:
                with open(fp, "r", encoding="utf-8") as f:
                    data = json.load(f)
                meta = data.get("call_metadata", {})
                calls.append(meta)
                latencies = meta.get("latencies_ms", [])
                all_latencies.extend([l for l in latencies if l > 0])
                total_duration += meta.get("duration_seconds", 0)
            except Exception:
                pass

    avg_latency = sum(all_latencies) / len(all_latencies) if all_latencies else 0
    avg_duration = total_duration / len(calls) if calls else 0

    # Calls by date (last 30 days)
    calls_by_date = {}
    for call in calls:
        start = call.get("start_time", "")
        if start:
            try:
                date = datetime.fromisoformat(start).strftime("%Y-%m-%d")
                calls_by_date[date] = calls_by_date.get(date, 0) + 1
            except (ValueError, TypeError):
                pass

    return {
        "total_calls": len(calls),
        "total_duration_seconds": total_duration,
        "avg_duration_seconds": round(avg_duration),
        "avg_latency_ms": round(avg_latency),
        "latency_target_ms": 800,
        "calls_by_date": dict(sorted(calls_by_date.items())),
        "recent_calls_count": len([c for c in calls if c.get("start_time", "") > (datetime.now().isoformat()[:10] + "T00:00:00")]),
    }


@app.get("/api/calls")
async def list_calls(
    search: Optional[str] = Query(None),
    sort_by: str = Query("start_time"),
    sort_order: str = Query("desc"),
    limit: int = Query(100),
    offset: int = Query(0),
):
    """List all calls with metadata."""
    calls = []

    # Load from call_logs directory
    if CALL_LOGS_DIR.exists():
        for fp in sorted(glob.glob(str(CALL_LOGS_DIR / "*.json")), reverse=True):
            try:
                call = parse_call_log(fp)
                # Don't include full transcript in list view
                call_summary = {k: v for k, v in call.items() if k != "transcript"}
                calls.append(call_summary)
            except Exception as e:
                print(f"⚠️ Skip {fp}: {e}")

    # Load from root transcript files
    for fp in sorted(glob.glob(TRANSCRIPT_PATTERN), reverse=True):
        try:
            with open(fp, "r", encoding="utf-8") as f:
                data = json.load(f)

            if isinstance(data, dict) and "call_metadata" in data:
                call = parse_call_log(fp)
            elif isinstance(data, list):
                basename = Path(fp).stem
                phone = basename.replace("transcript_", "")
                call = {
                    "filename": Path(fp).name,
                    "phone_number": phone,
                    "room_name": "",
                    "start_time": data[0].get("timestamp", "") if data else "",
                    "end_time": data[-1].get("timestamp", "") if data else "",
                    "duration_seconds": 0,
                    "total_turns": len([t for t in data if t.get("role") in ("agent", "assistant")]),
                    "avg_response_latency_ms": 0,
                    "message_count": len(data),
                    "user_messages": len([t for t in data if t.get("role") == "user"]),
                    "agent_messages": len([t for t in data if t.get("role") in ("agent", "assistant")]),
                    "remarks": None,
                }
            else:
                continue

            call_summary = {k: v for k, v in call.items() if k not in ("transcript", "latencies_ms")}
            calls.append(call_summary)
        except Exception:
            pass

    # Filter by search
    if search:
        search_lower = search.lower()
        calls = [c for c in calls if search_lower in c.get("phone_number", "").lower()
                 or search_lower in c.get("room_name", "").lower()
                 or search_lower in c.get("filename", "").lower()]

    # Sort
    reverse = sort_order == "desc"
    calls.sort(key=lambda c: c.get(sort_by, ""), reverse=reverse)

    total = len(calls)
    calls = calls[offset:offset + limit]

    return {"total": total, "calls": calls}


@app.get("/api/calls/{filename}")
async def get_call_detail(filename: str):
    """Get full call detail with transcript."""
    # Check call_logs directory
    filepath = CALL_LOGS_DIR / filename
    if not filepath.exists():
        # Check root directory
        filepath = BASE_DIR / filename
        if not filepath.exists():
            raise HTTPException(status_code=404, detail="Call log not found")

    try:
        call = parse_call_log(str(filepath))
        return call
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/test-call")
async def trigger_test_call(req: TestCallRequest):
    """Trigger a test call via LiveKit API."""
    phone = req.phone_number.strip()
    if not phone.startswith("+"):
        phone = f"+91{phone}" if not phone.startswith("91") else f"+{phone}"

    try:
        from livekit import api as lk_api

        lk = lk_api.LiveKitAPI(
            url=os.getenv("LIVEKIT_URL"),
            api_key=os.getenv("LIVEKIT_API_KEY"),
            api_secret=os.getenv("LIVEKIT_API_SECRET"),
        )

        room_name = f"test-call-{phone.replace('+', '')}-{int(time.time())}"

        dispatch = await lk.agent_dispatch.create_dispatch(
            lk_api.CreateAgentDispatchRequest(
                agent_name="sip-human-agent",
                room=room_name,
                metadata=json.dumps({"phone_number": phone}),
            )
        )

        await lk.aclose()

        return {
            "status": "dispatched",
            "phone_number": phone,
            "room_name": room_name,
            "agent_name": dispatch.agent_name,
        }
    except ImportError:
        raise HTTPException(status_code=500, detail="LiveKit SDK not available")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/calls/{filename}/remarks")
async def save_remarks(filename: str, req: RemarkRequest):
    """Save admin remarks/feedback for a call."""
    stem = Path(filename).stem

    remarks_file = REMARKS_DIR / f"{stem}.json"

    remarks_data = {
        "call_filename": filename,
        "rating": req.rating,
        "remarks": req.remarks,
        "tags": req.tags,
        "created_at": datetime.now().isoformat(),
        "updated_at": datetime.now().isoformat(),
    }

    # If exists, update
    if remarks_file.exists():
        with open(remarks_file, "r", encoding="utf-8") as f:
            existing = json.load(f)
        remarks_data["created_at"] = existing.get("created_at", remarks_data["created_at"])

    with open(remarks_file, "w", encoding="utf-8") as f:
        json.dump(remarks_data, f, ensure_ascii=False, indent=2)

    return {"status": "saved", "filename": f"{stem}.json"}


@app.get("/api/config")
async def get_config():
    """Return current config.yaml as structured JSON."""
    cfg = load_config()
    return {
        "config": cfg,
        "sections": list(cfg.keys()),
        "raw_path": str(CONFIG_PATH),
    }


@app.put("/api/config")
async def update_config(req: ConfigUpdateRequest):
    """Update config.yaml sections."""
    current = load_config()

    # Deep merge: update only provided sections
    for section, values in req.config.items():
        if isinstance(values, dict) and isinstance(current.get(section), dict):
            current[section].update(values)
        else:
            current[section] = values

    # Backup current config
    backup_path = CONFIG_PATH.with_suffix(f".yaml.bak.{int(time.time())}")
    with open(CONFIG_PATH, "r", encoding="utf-8") as f:
        backup_content = f.read()
    with open(backup_path, "w", encoding="utf-8") as f:
        f.write(backup_content)

    save_config(current)

    return {
        "status": "updated",
        "backup": str(backup_path),
        "config": current,
    }


# ==========================================
# ENV VARS MANAGEMENT
# ==========================================

@app.get("/api/env")
async def get_env_vars():
    """Return current environment variables (masked for secrets)."""
    env = load_env_vars()
    # Return masked values for display, full values for editing
    masked = {}
    for key, val in env.items():
        if val and ("KEY" in key or "SECRET" in key) and len(val) > 8:
            masked[key] = val[:4] + "•" * (len(val) - 8) + val[-4:]
        else:
            masked[key] = val

    return {
        "env": env,          # Full values (for form pre-fill)
        "masked": masked,    # Masked values (for display)
        "keys": ENV_KEYS,    # Ordered list of known keys
    }


@app.put("/api/env")
async def update_env_vars(req: EnvUpdateRequest):
    """Update .env file with new values."""
    # Only update non-empty values (don't overwrite with blanks unless intended)
    current = load_env_vars()
    for key, val in req.env.items():
        current[key] = val

    save_env_vars(current)

    return {
        "status": "updated",
        "env_path": str(ENV_PATH),
    }


# ==========================================
# AUTHENTICATION
# ==========================================

@app.post("/api/login")
async def login(req: LoginRequest):
    """Authenticate admin user against config.yaml."""
    cfg = load_config()
    admin_cfg = cfg.get("admin", {"username": "admin", "password": "password"})
    
    if req.username == admin_cfg.get("username") and req.password == admin_cfg.get("password"):
        return {"token": "voicebot-admin-session-token", "status": "success"}
        
    raise HTTPException(status_code=401, detail="Invalid username or password")


@app.get("/api/tokens")
async def get_token_consumption():
    """Calculate estimated token consumption from call logs with per-service breakdown."""
    cfg = load_config()
    per_call_tokens = []
    total_stt = 0
    total_llm_input = 0
    total_llm_output = 0
    total_tts = 0

    if CALL_LOGS_DIR.exists():
        for fp in sorted(glob.glob(str(CALL_LOGS_DIR / "*.json")), reverse=True):
            try:
                with open(fp, "r", encoding="utf-8") as f:
                    data = json.load(f)

                transcript = data.get("transcript", [])
                meta = data.get("call_metadata", {})

                svc = compute_service_tokens(transcript, cfg)

                total_stt += svc["stt_tokens"]
                total_llm_input += svc["llm_input_tokens"]
                total_llm_output += svc["llm_output_tokens"]
                total_tts += svc["tts_tokens"]

                per_call_tokens.append({
                    "filename": Path(fp).name,
                    "phone_number": meta.get("phone_number", "unknown"),
                    "start_time": meta.get("start_time", ""),
                    **svc,
                })

            except Exception:
                pass

    # Estimate costs
    llm_provider = cfg.get("llm", {}).get("provider", "groq")

    if llm_provider == "groq":
        input_cost_per_m = 0.05
        output_cost_per_m = 0.08
    else:  # openai
        input_cost_per_m = 0.15
        output_cost_per_m = 0.60

    estimated_llm_cost = (total_llm_input * input_cost_per_m / 1_000_000) + \
                          (total_llm_output * output_cost_per_m / 1_000_000)

    total_all = total_stt + total_llm_input + total_llm_output + total_tts

    return {
        "summary": {
            "total_calls": len(per_call_tokens),
            "total_stt_tokens": total_stt,
            "total_llm_input_tokens": total_llm_input,
            "total_llm_output_tokens": total_llm_output,
            "total_llm_tokens": total_llm_input + total_llm_output,
            "total_tts_tokens": total_tts,
            "total_tokens": total_all,
            "estimated_llm_cost_usd": round(estimated_llm_cost, 4),
            "llm_provider": llm_provider,
            "llm_model": cfg.get("llm", {}).get("model", "unknown"),
        },
        "per_call": per_call_tokens[:50],
    }


# get_active_calls and get_dashboard_stats are defined above /api/calls/{filename}
# to prevent route conflicts


# ==========================================
# WEBSOCKET — Live Transcript
# ==========================================

@app.websocket("/ws/live/{room_name}")
async def websocket_live_transcript(websocket: WebSocket, room_name: str):
    """Stream live transcript for an active call room."""
    await websocket.accept()

    try:
        # For now, poll the latest transcript file for this room
        # In production, this would connect to LiveKit room events
        last_length = 0
        while True:
            # Check if there's a matching call log being written
            matching_files = []
            if CALL_LOGS_DIR.exists():
                for fp in glob.glob(str(CALL_LOGS_DIR / "*.json")):
                    try:
                        with open(fp, "r", encoding="utf-8") as f:
                            data = json.load(f)
                        if data.get("call_metadata", {}).get("room_name") == room_name:
                            matching_files.append((fp, data))
                    except Exception:
                        pass

            # Also check root transcript files
            for fp in glob.glob(TRANSCRIPT_PATTERN):
                try:
                    with open(fp, "r", encoding="utf-8") as f:
                        data = json.load(f)
                    if isinstance(data, dict) and data.get("call_metadata", {}).get("room_name") == room_name:
                        matching_files.append((fp, data))
                except Exception:
                    pass

            if matching_files:
                # Use the most recently modified file
                latest_fp, latest_data = max(matching_files, key=lambda x: os.path.getmtime(x[0]))
                transcript = latest_data.get("transcript", [])

                if len(transcript) > last_length:
                    new_entries = transcript[last_length:]
                    for entry in new_entries:
                        await websocket.send_json({
                            "type": "transcript_update",
                            "entry": entry,
                        })
                    last_length = len(transcript)

            await asyncio.sleep(1)  # Poll every second

    except WebSocketDisconnect:
        pass
    except Exception as e:
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except Exception:
            pass


# ==========================================
# SERVE FRONTEND (production)
# ==========================================

frontend_dist = BASE_DIR / "frontend" / "dist"
if frontend_dist.exists():
    app.mount("/assets", StaticFiles(directory=str(frontend_dist / "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        """Serve React SPA for all non-API routes."""
        if full_path.startswith("api/") or full_path.startswith("ws/"):
            raise HTTPException(status_code=404)
        file_path = frontend_dist / full_path
        if file_path.exists() and file_path.is_file():
            return FileResponse(str(file_path))
        return FileResponse(str(frontend_dist / "index.html"))


# ==========================================
# RUN
# ==========================================

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("api_server:app", host="0.0.0.0", port=8000, reload=True)
