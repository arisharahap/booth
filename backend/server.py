from fastapi import FastAPI, APIRouter
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List
import uuid
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
from passlib.context import CryptContext
from fastapi import Header, HTTPException




ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI()

# Timezone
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


class BookingSearchIn(BaseModel):
    booking_date: str  # YYYY-MM-DD
    whatsapp: str | None = None
    email: str | None = None


class MarkPaidIn(BaseModel):
    method: str = "offline"


class StartBoothIn(BaseModel):
    booking_id: str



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