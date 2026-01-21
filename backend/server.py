from fastapi import FastAPI, APIRouter, Depends
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List
import uuid
from datetime import datetime, timezone, timedelta
from zoneinfo import ZoneInfo
from passlib.context import CryptContext
from fastapi import Header, HTTPException

from fastapi import UploadFile, File
import hashlib
import aiofiles
from PIL import Image





ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI()

# Timezone

UPLOAD_DIR = ROOT_DIR / "uploads"
FRAMES_DIR = UPLOAD_DIR / "frames"
TMP_DIR = UPLOAD_DIR / "tmp"
FRAMES_DIR.mkdir(parents=True, exist_ok=True)
TMP_DIR.mkdir(parents=True, exist_ok=True)

FRAME_VARIANTS = {
    "r2": (750, 1050),
    "r4": (1200, 1800),
}


TZ = ZoneInfo("Asia/Jakarta")

# Password hashing for operator PIN
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def now_wib() -> datetime:
    return datetime.now(TZ)


def hash_pin(pin: str) -> str:
    return pwd_context.hash(pin)


def verify_pin(pin: str, pin_hash: str) -> bool:
    return pwd_context.verify(pin, pin_hash)


def new_id() -> str:
    return str(uuid.uuid4())


def parse_bearer(authorization: str | None) -> str | None:
    if not authorization:
        return None
    if not authorization.lower().startswith("bearer "):
        return None
    return authorization.split(" ", 1)[1].strip() or None


async def require_operator_token(authorization: str | None = Header(default=None)):
    token = parse_bearer(authorization)
    if not token:
        raise HTTPException(status_code=401, detail="Missing Bearer token")

    sess = await db.operator_sessions.find_one({"token": token})
    if not sess:
        raise HTTPException(status_code=401, detail="Invalid session")

    expires_at = sess.get("expires_at")
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at and expires_at < now_wib():
        raise HTTPException(status_code=401, detail="Session expired")

    op = await db.operators.find_one(
        {"id": sess.get("operator_id"), "active": True}, {"_id": 0}
    )
    if not op:
        raise HTTPException(status_code=401, detail="Operator not found")

    return {"token": token, "operator": op}


async def ensure_seed_data():
    # Seed packages
    existing_pkg = await db.packages.count_documents({})
    if existing_pkg == 0:
        await db.packages.insert_many(
            [
                {
                    "id": "p3",
                    "label": "Paket 3 Menit — Rp 25.000",
                    "duration_minutes": 3,
                    "price_idr": 25000,
                    "active": True,
                    "created_at": now_wib().isoformat(),
                    "updated_at": now_wib().isoformat(),
                },
                {
                    "id": "p5",
                    "label": "Paket 5 Menit — Rp 30.000",
                    "duration_minutes": 5,
                    "price_idr": 30000,
                    "active": True,
                    "created_at": now_wib().isoformat(),
                    "updated_at": now_wib().isoformat(),
                },
            ]
        )

    # Seed operator with provided PIN (170304)
    existing_op = await db.operators.find_one({"seed": True})
    if not existing_op:
        await db.operators.insert_one(
            {
                "id": new_id(),
                "display_name": "Operator Seed",
                "pin_hash": hash_pin("170304"),
                "active": True,
                "seed": True,
                "created_at": now_wib().isoformat(),
                "updated_at": now_wib().isoformat(),
            }
        )


@app.on_event("startup")
async def on_startup():
    await ensure_seed_data()


# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# Define Models
class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")  # Ignore MongoDB's _id field
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StatusCheckCreate(BaseModel):
    client_name: str

# --- Photobooth Models ---
class PackageOut(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    label: str
    duration_minutes: int
    price_idr: int
    active: bool = True


class PackageUpdate(BaseModel):
    label: str | None = None
    duration_minutes: int | None = None
    price_idr: int | None = None
    active: bool | None = None


class OperatorLoginIn(BaseModel):
    pin: str


class OperatorLoginOut(BaseModel):
    token: str
    operator: dict
    expires_at: str


class BookingCreate(BaseModel):
    name: str
    email: str
    whatsapp: str
    booking_date: str  # YYYY-MM-DD (WIB)
    package_id: str
    frame_id: str
    print_copies: int


class BookingOut(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    status: str
    name: str
    email: str
    whatsapp: str
    booking_date: str
    package_id: str
    frame_id: str
    print_copies: int
    start_at: str | None = None
    expires_at: str | None = None
    created_at: str
    updated_at: str



# --- Frame Upload Models ---
class FrameUploadInitIn(BaseModel):
    filename: str
    content_type: str
    total_bytes: int
    total_parts: int
    meta: dict


class FrameUploadInitOut(BaseModel):
    upload_id: str


class FrameUploadCompleteIn(BaseModel):
    upload_id: str


class FrameOut(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    tags: list[str] = []
    active: bool = True
    created_at: str
    urls: dict
class FrameUpdateIn(BaseModel):
    name: str | None = None
    tags: list[str] | None = None
    active: bool | None = None




class BookingSearchIn(BaseModel):
    booking_date: str
    whatsapp: str | None = None
    email: str | None = None


class MarkPaidIn(BaseModel):
    method: str = "offline"


class StartBoothIn(BaseModel):
    booking_id: str


# --- Photobooth API ---
@api_router.post("/operators/login", response_model=OperatorLoginOut)
async def operator_login(body: OperatorLoginIn):
    op = await db.operators.find_one({"active": True}, {"_id": 0})
    if not op:
        raise HTTPException(status_code=400, detail="No operators configured")

    # Allow multiple operators: check any matching pin
    ops = await db.operators.find({"active": True}, {"_id": 0}).to_list(100)
    matched = None
    for candidate in ops:
        if verify_pin(body.pin, candidate.get("pin_hash", "")):
            matched = candidate
            break

    if not matched:
        raise HTTPException(status_code=401, detail="PIN salah")

    token = new_id()
    expires_at = now_wib().replace(microsecond=0)  # start
    expires_at = (expires_at + timedelta(hours=12)).isoformat()

    await db.operator_sessions.insert_one(
        {
            "token": token,
            "operator_id": matched["id"],
            "created_at": now_wib().isoformat(),
            "expires_at": expires_at,
        }
    )

    safe_op = {k: v for k, v in matched.items() if k not in {"pin_hash"}}

    return {"token": token, "operator": safe_op, "expires_at": expires_at}


@api_router.get("/operators/me")
async def operator_me(ctx=Depends(require_operator_token)):
    op = ctx["operator"].copy()
    op.pop("pin_hash", None)
    return op


@api_router.get("/packages", response_model=list[PackageOut])
async def list_packages():
    pkgs = await db.packages.find({"active": True}, {"_id": 0}).to_list(100)
    return pkgs


@api_router.put("/packages/{package_id}")
async def update_package(package_id: str, body: PackageUpdate, ctx=Depends(require_operator_token)):
    update = {k: v for k, v in body.model_dump().items() if v is not None}
    if not update:
        return {"ok": True}
    update["updated_at"] = now_wib().isoformat()
    await db.packages.update_one({"id": package_id}, {"$set": update}, upsert=False)
    pkg = await db.packages.find_one({"id": package_id}, {"_id": 0})
    if not pkg:
        raise HTTPException(status_code=404, detail="Package not found")
    return pkg


def wib_today_str() -> str:
    return now_wib().date().isoformat()


@api_router.post("/bookings", response_model=BookingOut)
async def create_booking(body: BookingCreate):
    # Validate package exists
    pkg = await db.packages.find_one({"id": body.package_id, "active": True}, {"_id": 0})
    if not pkg:
        raise HTTPException(status_code=400, detail="Paket tidak ditemukan")

    # booking_date must be YYYY-MM-DD
    try:
        booking_date = datetime.fromisoformat(body.booking_date).date().isoformat()
    except Exception:
        # allow already YYYY-MM-DD
        booking_date = body.booking_date

    doc = {
        "id": new_id(),
        "status": "pending_payment",
        "name": body.name,
        "email": body.email,
        "whatsapp": body.whatsapp,
        "booking_date": booking_date,
        "package_id": body.package_id,
        "frame_id": body.frame_id,
        "print_copies": int(body.print_copies),
        "start_at": None,
        "expires_at": None,
        "created_at": now_wib().isoformat(),
        "updated_at": now_wib().isoformat(),
    }

    await db.bookings.insert_one(doc)
    return doc


@api_router.get("/admin/frames", response_model=list[FrameOut])
async def admin_list_frames(ctx=Depends(require_operator_token)):
    frames = await db.frames.find({}, {"_id": 0}).to_list(500)
    return frames


@api_router.patch("/admin/frames/{frame_id}", response_model=FrameOut)
async def admin_update_frame(
    frame_id: str, body: FrameUpdateIn, ctx=Depends(require_operator_token)
):
    update = {k: v for k, v in body.model_dump().items() if v is not None}
    if not update:
        f = await db.frames.find_one({"id": frame_id}, {"_id": 0})
        if not f:
            raise HTTPException(status_code=404, detail="Frame not found")
        return f

    await db.frames.update_one({"id": frame_id}, {"$set": update})
    f = await db.frames.find_one({"id": frame_id}, {"_id": 0})
    if not f:
        raise HTTPException(status_code=404, detail="Frame not found")
    return f


# --- Frames API ---
@api_router.get("/frames", response_model=list[FrameOut])
async def list_frames():
    frames = await db.frames.find({"active": True}, {"_id": 0}).to_list(500)
    return frames


@api_router.post("/frames/upload/init", response_model=FrameUploadInitOut)
async def frames_upload_init(body: FrameUploadInitIn, ctx=Depends(require_operator_token)):
    if body.content_type not in {"image/png", "image/x-png"}:
        raise HTTPException(status_code=400, detail="Only PNG allowed")

    upload_id = new_id()
    tmp_path = str(TMP_DIR / f"{upload_id}.part")

    await db.frame_uploads.insert_one(
        {
            "upload_id": upload_id,
            "filename": body.filename,
            "content_type": body.content_type,
            "total_bytes": body.total_bytes,
            "total_parts": body.total_parts,
            "received_parts": 0,
            "meta": body.meta,
            "tmp_path": tmp_path,
            "created_at": now_wib().isoformat(),
            "status": "uploading",
        }
    )

    # create empty file
    async with aiofiles.open(tmp_path, "wb") as f:
        await f.write(b"")

    return {"upload_id": upload_id}


@api_router.post("/frames/upload/part")
async def frames_upload_part(
    upload_id: str = File(...),
    part_number: str = File(...),
    chunk: UploadFile = File(...),
    ctx=Depends(require_operator_token),
):
    sess = await db.frame_uploads.find_one({"upload_id": upload_id})
    if not sess or sess.get("status") != "uploading":
        raise HTTPException(status_code=400, detail="Invalid upload session")

    # append chunk
    async with aiofiles.open(sess["tmp_path"], "ab") as f:
        data = await chunk.read()
        await f.write(data)

    await db.frame_uploads.update_one(
        {"upload_id": upload_id},
        {"$inc": {"received_parts": 1}},
    )

    return {"ok": True, "part": int(part_number)}


def _safe_slug(s: str) -> str:
    keep = []
    for ch in s.lower():
        if ch.isalnum() or ch in {"-", "_"}:
            keep.append(ch)
        elif ch.isspace():
            keep.append("-")
    out = "".join(keep).strip("-")
    return out or "frame"


async def _write_variant(src_path: str, out_path: str, size: tuple[int, int]):
    # PIL is sync; use minimal processing
    img = Image.open(src_path)
    img = img.convert("RGBA")
    target_w, target_h = size

    # Fit contain (do not crop), centered on transparent background
    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    img.thumbnail((target_w, target_h), Image.LANCZOS)
    x = (target_w - img.width) // 2
    y = (target_h - img.height) // 2
    canvas.paste(img, (x, y), img)
    canvas.save(out_path, format="PNG", optimize=True)


@api_router.post("/frames/upload/complete")
async def frames_upload_complete(body: FrameUploadCompleteIn, ctx=Depends(require_operator_token)):
    sess = await db.frame_uploads.find_one({"upload_id": body.upload_id})
    if not sess or sess.get("status") != "uploading":
        raise HTTPException(status_code=400, detail="Invalid upload session")

    tmp_path = sess["tmp_path"]

    # validate size
    stat = os.stat(tmp_path)
    if stat.st_size != int(sess.get("total_bytes", stat.st_size)):
        raise HTTPException(status_code=400, detail="Upload size mismatch")

    # verify PNG signature (first 8 bytes)
    async with aiofiles.open(tmp_path, "rb") as f:
        head = await f.read(8)
    if head != b"\x89PNG\r\n\x1a\n":
        raise HTTPException(status_code=400, detail="Invalid PNG")

    meta = sess.get("meta") or {}
    name = meta.get("name") or os.path.splitext(sess.get("filename") or "frame")[0]
    tags = meta.get("tags") or []
    active = bool(meta.get("active", True))

    frame_id = new_id()
    slug = _safe_slug(name)

    base_dir = FRAMES_DIR / frame_id
    base_dir.mkdir(parents=True, exist_ok=True)

    original_path = str(base_dir / f"{slug}-original.png")
    os.replace(tmp_path, original_path)

    urls = {}
    # generate variants
    for key, (w, h) in FRAME_VARIANTS.items():
        out_path = str(base_dir / f"{slug}-{key}.png")
        await _write_variant(original_path, out_path, (w, h))
        urls[key] = f"/api/files/frames/{frame_id}/{os.path.basename(out_path)}"

    urls["original"] = f"/api/files/frames/{frame_id}/{os.path.basename(original_path)}"

    doc = {
        "id": frame_id,
        "name": name,
        "tags": tags,
        "active": active,
        "created_at": now_wib().isoformat(),
        "urls": urls,
    }

    await db.frames.insert_one(doc)
    await db.frame_uploads.update_one(
        {"upload_id": body.upload_id},
        {"$set": {"status": "completed", "frame_id": frame_id}},
    )

    # Return the document without MongoDB's _id field
    result_doc = await db.frames.find_one({"id": frame_id}, {"_id": 0})
    return result_doc


@api_router.get("/files/frames/{frame_id}/{filename}")
async def get_frame_file(frame_id: str, filename: str):
    # Basic path safety
    file_path = FRAMES_DIR / frame_id / filename
    if not file_path.exists() or not file_path.is_file():
        raise HTTPException(status_code=404, detail="File not found")

    from fastapi.responses import FileResponse

    return FileResponse(str(file_path), media_type="image/png")




@api_router.get("/bookings/today", response_model=list[BookingOut])
async def bookings_today(ctx=Depends(require_operator_token)):
    today = wib_today_str()
    docs = await db.bookings.find(
        {
            "booking_date": today,
            "status": {"$in": ["pending_payment", "paid", "active"]},
        },
        {"_id": 0},
    ).to_list(500)
    return docs


@api_router.post("/bookings/search", response_model=list[BookingOut])
async def bookings_search(body: BookingSearchIn, ctx=Depends(require_operator_token)):
    q = {
        "booking_date": body.booking_date,
        "status": {"$in": ["pending_payment", "paid", "active"]},
    }
    or_list = []
    if body.whatsapp:
        or_list.append({"whatsapp": body.whatsapp})
    if body.email:
        or_list.append({"email": body.email})
    if or_list:
        q["$or"] = or_list

    docs = await db.bookings.find(q, {"_id": 0}).to_list(500)
    return docs


@api_router.post("/bookings/{booking_id}/mark_paid", response_model=BookingOut)
async def mark_paid(booking_id: str, body: MarkPaidIn, ctx=Depends(require_operator_token)):
    # Expire if not today
    b = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
    if not b:
        raise HTTPException(status_code=404, detail="Booking not found")

    if b.get("booking_date") != wib_today_str():
        await db.bookings.update_one({"id": booking_id}, {"$set": {"status": "expired", "updated_at": now_wib().isoformat()}})
        raise HTTPException(status_code=400, detail="Booking sudah hangus (bukan hari ini)")

    await db.bookings.update_one(
        {"id": booking_id},
        {"$set": {"status": "paid", "updated_at": now_wib().isoformat(), "payment_method": body.method}},
    )
    b2 = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
    return b2


@api_router.post("/booth/start", response_model=BookingOut)
async def booth_start(body: StartBoothIn, ctx=Depends(require_operator_token)):
    b = await db.bookings.find_one({"id": body.booking_id}, {"_id": 0})
    if not b:
        raise HTTPException(status_code=404, detail="Booking not found")

    if b.get("booking_date") != wib_today_str():
        await db.bookings.update_one({"id": body.booking_id}, {"$set": {"status": "expired", "updated_at": now_wib().isoformat()}})
        raise HTTPException(status_code=400, detail="Booking hangus (bukan hari ini)")

    if b.get("status") not in {"paid", "active"}:
        raise HTTPException(status_code=400, detail="Booking belum dibayar")

    pkg = await db.packages.find_one({"id": b.get("package_id")}, {"_id": 0})
    if not pkg:
        raise HTTPException(status_code=400, detail="Paket tidak ditemukan")

    start_at = now_wib().replace(microsecond=0)
    expires_at = (start_at + timedelta(minutes=int(pkg.get("duration_minutes", 3)))).isoformat()

    await db.bookings.update_one(
        {"id": body.booking_id},
        {"$set": {"status": "active", "start_at": start_at.isoformat(), "expires_at": expires_at, "updated_at": now_wib().isoformat()}},
    )

    b2 = await db.bookings.find_one({"id": body.booking_id}, {"_id": 0})
    return b2


# Add your routes to the router instead of directly to app
@api_router.get("/")
async def root():
    return {"message": "Hello World"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.model_dump()
    status_obj = StatusCheck(**status_dict)
    
    # Convert to dict and serialize datetime to ISO string for MongoDB
    doc = status_obj.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    
    _ = await db.status_checks.insert_one(doc)
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    # Exclude MongoDB's _id field from the query results
    status_checks = await db.status_checks.find({}, {"_id": 0}).to_list(1000)
    
    # Convert ISO string timestamps back to datetime objects
    for check in status_checks:
        if isinstance(check['timestamp'], str):
            check['timestamp'] = datetime.fromisoformat(check['timestamp'])
    
    return status_checks

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()