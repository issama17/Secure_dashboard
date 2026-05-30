import socket
import threading
import json
import os
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from .database import engine, Base, SessionLocal
from .api import auth_router, events_router, alerts_router, rules_router, dashboard_router
from . import models, parser, engine as correlation_engine, auth

# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="SIEM Dashboard API",
    description="Security Information and Event Management Dashboard API",
    version="1.0.0"
)

# CORS middleware config to allow React dev server to communicate with the API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, lock this down to frontend domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routers
app.include_router(auth_router, prefix="/api")
app.include_router(events_router, prefix="/api")
app.include_router(alerts_router, prefix="/api")
app.include_router(rules_router, prefix="/api")
app.include_router(dashboard_router, prefix="/api")

# =====================================================================
# UDP SYSLOG RECEIVER (BACKGROUND THREAD)
# =====================================================================
SYSLOG_HOST = "127.0.0.1"
SYSLOG_PORT = 1514

def syslog_receiver_thread():
    print(f"[SYSLOG] Starting UDP Syslog receiver on {SYSLOG_HOST}:{SYSLOG_PORT}...")
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.bind((SYSLOG_HOST, SYSLOG_PORT))
    except Exception as e:
        print(f"[SYSLOG] Error binding to {SYSLOG_HOST}:{SYSLOG_PORT}: {e}")
        return
        
    while True:
        try:
            data, addr = sock.recvfrom(4096)
            raw_log = data.decode("utf-8", errors="ignore").strip()
            if not raw_log:
                continue
                
            print(f"[SYSLOG] Received log from {addr[0]}: {raw_log[:100]}...")
            
            # Normalization and Storage in a new database session
            db = SessionLocal()
            try:
                parsed_data = parser.parse_raw_log(raw_log)
                # Override source_ip with receiver IP if none is parsed
                if parsed_data["source_ip"] == "127.0.0.1" and addr[0] != "127.0.0.1":
                    parsed_data["source_ip"] = addr[0]
                    
                new_event = models.Event(**parsed_data)
                db.add(new_event)
                db.commit()
                db.refresh(new_event)
                
                # Check rules
                correlation_engine.check_event(new_event, db)
            except Exception as ex:
                print(f"[SYSLOG] Error processing log: {ex}")
            finally:
                db.close()
                
        except Exception as e:
            print(f"[SYSLOG] Receiver error: {e}")
            break

# =====================================================================
# SEED DEFAULT USERS AND RULES
# =====================================================================
def seed_data():
    db = SessionLocal()
    try:
        # 1. Seed Default Admin User
        admin_user = db.query(models.User).filter(models.User.username == "admin").first()
        if not admin_user:
            hashed_pwd = auth.get_password_hash("admin123")
            admin = models.User(
                username="admin",
                hashed_password=hashed_pwd,
                role="admin",
                is_active=True
            )
            db.add(admin)
            db.commit()
            print("[SEED] Created default admin user (admin / admin123)")

        # 2. Seed Default Rules from rules.json
        rules_count = db.query(models.Rule).count()
        if rules_count == 0:
            rules_file_path = os.path.join(os.path.dirname(__file__), "rules.json")
            if os.path.exists(rules_file_path):
                with open(rules_file_path, "r") as f:
                    rules_data = json.load(f)
                    for rule_info in rules_data:
                        new_rule = models.Rule(
                            id=rule_info["id"],
                            name=rule_info["name"],
                            description=rule_info["description"],
                            severity=rule_info["severity"].upper(),
                            is_active=rule_info["is_active"],
                            definition=json.dumps(rule_info["definition"])
                        )
                        db.add(new_rule)
                db.commit()
                print(f"[SEED] Seeded {len(rules_data)} default rules into database.")
            else:
                print("[SEED] Warning: rules.json not found, skipping rule seeding.")
    except Exception as e:
        print(f"[SEED] Error seeding data: {e}")
    finally:
        db.close()

@app.on_event("startup")
def startup_event():
    seed_data()
    # Start syslog receiver in a background thread
    t = threading.Thread(target=syslog_receiver_thread, daemon=True)
    t.start()

@app.get("/")
def read_root():
    return {
        "status": "online",
        "service": "SIEM Dashboard Backend API",
        "endpoints": {
            "docs": "/docs",
            "redoc": "/redoc"
        }
    }
