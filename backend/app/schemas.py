from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

# Token Schemas
class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    username: Optional[str] = None
    role: Optional[str] = None

# User Schemas
class UserBase(BaseModel):
    username: str

class UserCreate(UserBase):
    password: str
    role: Optional[str] = "analyst"

class UserResponse(UserBase):
    id: int
    role: str
    is_active: bool

    class Config:
        from_attributes = True

# Event Schemas
class EventBase(BaseModel):
    timestamp: datetime
    source: str
    severity: str
    event_type: str
    source_ip: str
    dest_ip: Optional[str] = None
    user: Optional[str] = None
    message: str
    raw_log: str
    risk_score: float = 1.0

class EventCreate(EventBase):
    pass

class EventResponse(EventBase):
    id: int

    class Config:
        from_attributes = True

class PaginatedEvents(BaseModel):
    total: int
    page: int
    page_size: int
    events: List[EventResponse]

# Rule Schemas
class RuleBase(BaseModel):
    id: str
    name: str
    description: str
    severity: str
    is_active: bool = True
    definition: Dict[str, Any]  # Stored as text/json in SQLite, parsed as dict here

class RuleCreate(RuleBase):
    pass

class RuleResponse(RuleBase):
    class Config:
        from_attributes = True

# Alert Schemas
class AlertBase(BaseModel):
    rule_id: str
    rule_name: str
    timestamp: datetime
    severity: str
    description: str
    affected_entity: str
    risk_score: float
    events_involved: List[int]  # List of event IDs involved
    status: str
    notes: Optional[str] = None

class AlertUpdate(BaseModel):
    status: Optional[str] = None
    notes: Optional[str] = None

class AlertResponse(AlertBase):
    id: int

    class Config:
        from_attributes = True

# Dashboard Stats Schemas
class DashboardStats(BaseModel):
    total_events: int
    total_alerts: int
    alerts_by_severity: Dict[str, int]
    events_by_severity: Dict[str, int]
    events_by_source: Dict[str, int]
    recent_alerts: List[AlertResponse]
    events_over_time: List[Dict[str, Any]]
