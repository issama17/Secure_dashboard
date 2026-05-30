from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text
import datetime
from .database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    role = Column(String, default="analyst")  # analyst, admin
    is_active = Column(Boolean, default=True)

class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)
    source = Column(String, index=True)          # e.g., firewall, auth, ids, web
    severity = Column(String, index=True)        # INFO, LOW, MEDIUM, HIGH, CRITICAL
    event_type = Column(String, index=True)      # e.g., login_failed, intrusion, web_scan
    source_ip = Column(String, index=True)
    dest_ip = Column(String, index=True, nullable=True)
    user = Column(String, index=True, nullable=True)
    message = Column(Text)
    raw_log = Column(Text)
    risk_score = Column(Float, default=1.0)

class Rule(Base):
    __tablename__ = "rules"

    # We store the unique rule ID (e.g. "ssh_brute_force")
    id = Column(String, primary_key=True, index=True)
    name = Column(String)
    description = Column(Text)
    severity = Column(String)                    # Alert severity if rule matches
    is_active = Column(Boolean, default=True)
    # Stored as a serialized JSON string containing rule details (conditions, threshold, window)
    definition = Column(Text)

class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    rule_id = Column(String, index=True)
    rule_name = Column(String)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)
    severity = Column(String, index=True)
    description = Column(Text)
    affected_entity = Column(String, index=True) # e.g. the source IP or username that triggered it
    risk_score = Column(Float)
    events_involved = Column(Text)               # JSON serialized list of Event objects or IDs
    status = Column(String, default="OPEN")       # OPEN, INVESTIGATING, RESOLVED, DISMISSED
    notes = Column(Text, nullable=True)
