from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, desc
from typing import List, Optional, Dict, Any
import datetime
import json
import io

from .database import get_db
from . import models, schemas, auth, parser, engine

# Init routers
auth_router = APIRouter(prefix="/auth", tags=["auth"])
events_router = APIRouter(prefix="/events", tags=["events"])
alerts_router = APIRouter(prefix="/alerts", tags=["alerts"])
rules_router = APIRouter(prefix="/rules", tags=["rules"])
dashboard_router = APIRouter(prefix="/dashboard", tags=["dashboard"])

# =====================================================================
# AUTH ROUTER
# =====================================================================
@auth_router.post("/signup", response_model=schemas.UserResponse)
def signup(user_in: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.username == user_in.username).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Username already exists")
    hashed_pwd = auth.get_password_hash(user_in.password)
    new_user = models.User(
        username=user_in.username,
        hashed_password=hashed_pwd,
        role=user_in.role,
        is_active=True
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user

@auth_router.post("/login", response_model=schemas.Token)
def login(user_in: schemas.UserCreate, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.username == user_in.username).first()
    if not user or not auth.verify_password(user_in.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token = auth.create_access_token(data={"sub": user.username, "role": user.role})
    return {"access_token": access_token, "token_type": "bearer"}

@auth_router.get("/me", response_model=schemas.UserResponse)
def get_me(current_user: models.User = Depends(auth.get_current_user)):
    return current_user


# =====================================================================
# EVENTS ROUTER
# =====================================================================
@events_router.get("/", response_model=schemas.PaginatedEvents)
def get_events(
    page: int = 1,
    page_size: int = 50,
    severity: Optional[str] = None,
    source: Optional[str] = None,
    source_ip: Optional[str] = None,
    user: Optional[str] = None,
    search: Optional[str] = None,
    start_time: Optional[datetime.datetime] = None,
    end_time: Optional[datetime.datetime] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    query = db.query(models.Event)
    
    if severity:
        query = query.filter(models.Event.severity == severity.upper())
    if source:
        query = query.filter(models.Event.source == source)
    if source_ip:
        query = query.filter(models.Event.source_ip == source_ip)
    if user:
        query = query.filter(models.Event.user == user)
    if start_time:
        query = query.filter(models.Event.timestamp >= start_time)
    if end_time:
        query = query.filter(models.Event.timestamp <= end_time)
    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            models.Event.message.like(search_filter) | 
            models.Event.raw_log.like(search_filter)
        )
        
    total = query.count()
    events = query.order_by(desc(models.Event.timestamp)).offset((page - 1) * page_size).limit(page_size).all()
    
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "events": events
    }

@events_router.post("/ingest", response_model=schemas.EventResponse)
def ingest_event(
    payload: Dict[str, str], 
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    raw_log = payload.get("raw_log")
    if not raw_log:
        raise HTTPException(status_code=400, detail="Missing field: raw_log")
    
    source_type = payload.get("source_type")
    parsed_data = parser.parse_raw_log(raw_log, source_type)
    
    new_event = models.Event(**parsed_data)
    db.add(new_event)
    db.commit()
    db.refresh(new_event)
    
    # Process through correlation engine
    engine.check_event(new_event, db)
    
    return new_event

@events_router.post("/upload", response_model=Dict[str, Any])
def upload_log_file(
    file: UploadFile = File(...), 
    source_type: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    contents = file.file.read().decode("utf-8")
    lines = contents.splitlines()
    count = 0
    
    for line in lines:
        if line.strip():
            parsed_data = parser.parse_raw_log(line, source_type)
            new_event = models.Event(**parsed_data)
            db.add(new_event)
            db.commit()
            db.refresh(new_event)
            engine.check_event(new_event, db)
            count += 1
            
    return {"status": "success", "processed_lines": count}


# =====================================================================
# ALERTS ROUTER
# =====================================================================
@alerts_router.get("/", response_model=Dict[str, Any])
def get_alerts(
    page: int = 1,
    page_size: int = 20,
    status: Optional[str] = None,
    severity: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    query = db.query(models.Alert)
    if status:
        query = query.filter(models.Alert.status == status.upper())
    if severity:
        query = query.filter(models.Alert.severity == severity.upper())
        
    total = query.count()
    alerts = query.order_by(desc(models.Alert.timestamp)).offset((page - 1) * page_size).limit(page_size).all()
    
    # Unpack the JSON events_involved list for UI parsing convenience
    alert_list = []
    for alert in alerts:
        alert_dict = alert.__dict__.copy()
        try:
            alert_dict["events_involved"] = json.loads(alert.events_involved)
        except Exception:
            alert_dict["events_involved"] = []
        alert_list.append(alert_dict)
        
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "alerts": alert_list
    }

@alerts_router.put("/{alert_id}", response_model=schemas.AlertResponse)
def update_alert(
    alert_id: int,
    alert_in: schemas.AlertUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    alert = db.query(models.Alert).filter(models.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
        
    if alert_in.status:
        alert.status = alert_in.status.upper()
    if alert_in.notes is not None:
        alert.notes = alert_in.notes
        
    db.commit()
    db.refresh(alert)
    
    # Map raw field mapping for response schema
    alert_dict = alert.__dict__.copy()
    alert_dict["events_involved"] = json.loads(alert.events_involved)
    return alert_dict

@alerts_router.get("/{alert_id}/events", response_model=List[schemas.EventResponse])
def get_alert_events(
    alert_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    alert = db.query(models.Alert).filter(models.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
        
    try:
        event_ids = json.loads(alert.events_involved)
    except Exception:
        event_ids = []
        
    events = db.query(models.Event).filter(models.Event.id.in_(event_ids)).all()
    return events


# =====================================================================
# RULES ROUTER
# =====================================================================
@rules_router.get("/", response_model=List[schemas.RuleResponse])
def get_rules(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    rules = db.query(models.Rule).all()
    parsed_rules = []
    for r in rules:
        r_dict = r.__dict__.copy()
        r_dict["definition"] = json.loads(r.definition)
        parsed_rules.append(r_dict)
    return parsed_rules

@rules_router.post("/", response_model=schemas.RuleResponse)
def create_rule(
    rule_in: schemas.RuleCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_admin)
):
    existing = db.query(models.Rule).filter(models.Rule.id == rule_in.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Rule ID already exists")
        
    new_rule = models.Rule(
        id=rule_in.id,
        name=rule_in.name,
        description=rule_in.description,
        severity=rule_in.severity.upper(),
        is_active=rule_in.is_active,
        definition=json.dumps(rule_in.definition)
    )
    db.add(new_rule)
    db.commit()
    db.refresh(new_rule)
    
    r_dict = new_rule.__dict__.copy()
    r_dict["definition"] = json.loads(new_rule.definition)
    return r_dict

@rules_router.put("/{rule_id}", response_model=schemas.RuleResponse)
def update_rule(
    rule_id: str,
    rule_in: schemas.RuleBase,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_admin)
):
    rule = db.query(models.Rule).filter(models.Rule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found")
        
    rule.name = rule_in.name
    rule.description = rule_in.description
    rule.severity = rule_in.severity.upper()
    rule.is_active = rule_in.is_active
    rule.definition = json.dumps(rule_in.definition)
    
    db.commit()
    db.refresh(rule)
    
    r_dict = rule.__dict__.copy()
    r_dict["definition"] = json.loads(rule.definition)
    return r_dict

@rules_router.delete("/{rule_id}")
def delete_rule(
    rule_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_admin)
):
    rule = db.query(models.Rule).filter(models.Rule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found")
        
    db.delete(rule)
    db.commit()
    return {"status": "success", "message": f"Rule {rule_id} deleted"}


# =====================================================================
# DASHBOARD ROUTER
# =====================================================================
@dashboard_router.get("/stats", response_model=schemas.DashboardStats)
def get_dashboard_stats(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    total_events = db.query(models.Event).count()
    total_alerts = db.query(models.Alert).count()
    
    # Severity distribution
    sev_alerts = db.query(models.Alert.severity, func.count(models.Alert.id)).group_by(models.Alert.severity).all()
    alerts_by_severity = {sev: count for sev, count in sev_alerts}
    for s in ["INFO", "LOW", "MEDIUM", "HIGH", "CRITICAL"]:
        if s not in alerts_by_severity:
            alerts_by_severity[s] = 0
            
    sev_events = db.query(models.Event.severity, func.count(models.Event.id)).group_by(models.Event.severity).all()
    events_by_severity = {sev: count for sev, count in sev_events}
    for s in ["INFO", "LOW", "MEDIUM", "HIGH", "CRITICAL"]:
        if s not in events_by_severity:
            events_by_severity[s] = 0
            
    # Source distribution
    src_events = db.query(models.Event.source, func.count(models.Event.id)).group_by(models.Event.source).all()
    events_by_source = {src: count for src, count in src_events}
    
    # Recent alerts
    recent_alerts = db.query(models.Alert).order_by(desc(models.Alert.timestamp)).limit(5).all()
    parsed_recent = []
    for alert in recent_alerts:
        alert_dict = alert.__dict__.copy()
        alert_dict["events_involved"] = json.loads(alert.events_involved)
        parsed_recent.append(alert_dict)
        
    # Events over time (last 7 hours / intervals)
    # Group events in 10-minute bins for the last 2 hours
    events_over_time = []
    now = datetime.datetime.utcnow()
    for i in range(12, -1, -1):
        start = now - datetime.timedelta(minutes=(i+1)*10)
        end = now - datetime.timedelta(minutes=i*10)
        count = db.query(models.Event).filter(and_(models.Event.timestamp >= start, models.Event.timestamp < end)).count()
        events_over_time.append({
            "label": end.strftime("%H:%M"),
            "count": count
        })
        
    return {
        "total_events": total_events,
        "total_alerts": total_alerts,
        "alerts_by_severity": alerts_by_severity,
        "events_by_severity": events_by_severity,
        "events_by_source": events_by_source,
        "recent_alerts": parsed_recent,
        "events_over_time": events_over_time
    }

@dashboard_router.post("/generate-mock")
def generate_mock_logs(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    """
    Generates a burst of simulated cyber security events to showcase correlation
    rules and populate UI visualizations instantly.
    """
    import random
    
    mock_ips = ["192.168.1.45", "10.0.0.12", "172.16.5.99", "185.220.101.5", "192.168.1.18"]
    target_ips = ["192.168.1.10", "192.168.1.20"]
    users = ["admin", "root", "jdoe", "db_backup", "guest"]
    
    # Generate some background info/low severity events
    for _ in range(15):
        ip = random.choice(mock_ips)
        dest = random.choice(target_ips)
        port = random.choice([80, 443, 22, 3306])
        log = f"firewall-01 ALLOW TCP src={ip} dst={dest} sport={random.randint(1024, 65535)} dport={port}"
        parsed = parser.parse_raw_log(log, "firewall")
        event = models.Event(**parsed)
        db.add(event)
        db.commit()
        db.refresh(event)
        engine.check_event(event, db)
        
    # Trigger an SSH Brute Force Rule (5+ failed logins)
    attacker_ip = "185.220.101.5"
    attacker_user = "root"
    for i in range(6):
        log = f"May 30 17:55:00 soc-ssh sshd[{random.randint(1000,9999)}]: Failed password for {attacker_user} from {attacker_ip} port {random.randint(2000,60000)} ssh2"
        parsed = parser.parse_raw_log(log, "auth")
        # Offset times slightly backward to fit window
        parsed["timestamp"] = datetime.datetime.utcnow() - datetime.timedelta(seconds=(6-i)*5)
        event = models.Event(**parsed)
        db.add(event)
        db.commit()
        db.refresh(event)
        engine.check_event(event, db)

    # Trigger a Brute Force Followed by Success (3+ failed logins then 1 successful login)
    user_ip = "192.168.1.45"
    user_name = "admin"
    for i in range(4):
        log = f"May 30 17:55:10 soc-ssh sshd[{random.randint(1000,9999)}]: Failed password for {user_name} from {user_ip} port {random.randint(2000,60000)} ssh2"
        parsed = parser.parse_raw_log(log, "auth")
        parsed["timestamp"] = datetime.datetime.utcnow() - datetime.timedelta(seconds=(5-i)*10)
        event = models.Event(**parsed)
        db.add(event)
        db.commit()
        db.refresh(event)
        engine.check_event(event, db)
        
    # Successful login event
    log_success = f"May 30 17:55:20 soc-ssh sshd[4567]: Accepted password for {user_name} from {user_ip} port {random.randint(2000,60000)} ssh2"
    parsed_success = parser.parse_raw_log(log_success, "auth")
    event_success = models.Event(**parsed_success)
    db.add(event_success)
    db.commit()
    db.refresh(event_success)
    engine.check_event(event_success, db)

    # Trigger IDS SQL Injection Attempt
    web_attacker = "172.16.5.99"
    log_ids = f"[1:100001:1] IDS Alert: SQL Injection Attempt [Classification: Web Application Attack] [Priority: 1]: {{TCP}} {web_attacker}:54321 -> 192.168.1.10:80"
    parsed_ids = parser.parse_raw_log(log_ids, "ids")
    event_ids = models.Event(**parsed_ids)
    db.add(event_ids)
    db.commit()
    db.refresh(event_ids)
    engine.check_event(event_ids, db)

    # Trigger Port Scan (10+ blocked connections)
    scanner_ip = "192.168.1.18"
    for i in range(12):
        blocked_port = random.choice([21, 23, 25, 110, 143, 445, 1433, 1521, 3389, 5900, 8080])
        log_block = f"firewall BLOCK TCP src={scanner_ip} dst=192.168.1.10 sport={random.randint(1024,65535)} dport={blocked_port}"
        parsed_block = parser.parse_raw_log(log_block, "firewall")
        parsed_block["timestamp"] = datetime.datetime.utcnow() - datetime.timedelta(seconds=(12-i)*2)
        event_block = models.Event(**parsed_block)
        db.add(event_block)
        db.commit()
        db.refresh(event_block)
        engine.check_event(event_block, db)

    return {"status": "success", "message": "Successfully generated background logs, SSH brute force alert, sequence alert, IDS SQL injection alert, and firewall port scan alert."}
