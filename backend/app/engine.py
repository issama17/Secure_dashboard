import json
from sqlalchemy.orm import Session
from sqlalchemy import and_
import datetime
from . import models

def get_affected_entity_value(event: models.Event, group_by: str) -> str:
    """Helper to extract the value of the grouped field from an event."""
    if group_by == "source_ip":
        return event.source_ip
    elif group_by == "user":
        return event.user or "unknown_user"
    elif group_by == "dest_ip":
        return event.dest_ip or "unknown_dest"
    return event.source_ip

def trigger_alert(
    db: Session,
    rule: models.Rule,
    affected_entity: str,
    events: list[models.Event],
    description: str,
    risk_score: float
):
    """
    Creates a new alert or updates an existing open alert for fatigue prevention.
    """
    event_ids = [e.id for e in events]
    severity = rule.severity
    
    # Check if there is an active (OPEN or INVESTIGATING) alert for this rule and entity
    existing_alert = db.query(models.Alert).filter(
        and_(
            models.Alert.rule_id == rule.id,
            models.Alert.affected_entity == affected_entity,
            models.Alert.status.in_(["OPEN", "INVESTIGATING"])
        )
    ).order_by(models.Alert.timestamp.desc()).first()
    
    if existing_alert:
        # Update existing alert (append events, update timestamp, adjust risk score slightly)
        existing_event_ids = json.loads(existing_alert.events_involved)
        # Combine unique IDs
        combined_ids = list(set(existing_event_ids + event_ids))
        existing_alert.events_involved = json.dumps(combined_ids)
        existing_alert.timestamp = datetime.datetime.utcnow()
        # Cap risk score at 10.0
        existing_alert.risk_score = min(10.0, existing_alert.risk_score + (risk_score * 0.1))
        existing_alert.description = f"{description} (Updated: {len(combined_ids)} events involved)"
        db.commit()
        db.refresh(existing_alert)
        print(f"[ENGINE] Updated alert ID {existing_alert.id} for rule {rule.name}")
    else:
        # Create a new alert
        new_alert = models.Alert(
            rule_id=rule.id,
            rule_name=rule.name,
            timestamp=datetime.datetime.utcnow(),
            severity=severity,
            description=description,
            affected_entity=affected_entity,
            risk_score=risk_score,
            events_involved=json.dumps(event_ids),
            status="OPEN"
        )
        db.add(new_alert)
        db.commit()
        db.refresh(new_alert)
        print(f"[ENGINE] TRIGGERED NEW ALERT ID {new_alert.id}: {description}")
        # Here we could trigger a real webhook/email notification for HIGH/CRITICAL severities.

def check_event(event: models.Event, db: Session):
    """
    Called when a new event is ingested. Checks all active rules.
    """
    active_rules = db.query(models.Rule).filter(models.Rule.is_active == True).all()
    
    for rule in active_rules:
        try:
            definition = json.loads(rule.definition)
        except Exception:
            continue
        
        rule_type = definition.get("type")
        
        if rule_type == "match":
            # Match rules check the current event directly
            event_type = definition.get("event_type")
            match_field = definition.get("match_field")
            match_value = definition.get("match_value")
            
            if event.event_type == event_type:
                field_val = getattr(event, match_field, "")
                if field_val and match_value in str(field_val):
                    desc = f"Rule '{rule.name}' matched on event ID {event.id}: {event.message}"
                    trigger_alert(
                        db=db,
                        rule=rule,
                        affected_entity=event.source_ip,
                        events=[event],
                        description=desc,
                        risk_score=definition.get("risk_score", 5.0)
                    )

        elif rule_type == "threshold":
            # Threshold rules count matches in a time window
            event_type = definition.get("event_type")
            time_window = definition.get("time_window", 60)
            group_by = definition.get("group_by", "source_ip")
            threshold = definition.get("threshold", 5)
            
            if event.event_type == event_type:
                # Find group_by value
                group_val = get_affected_entity_value(event, group_by)
                
                # Query past events matching criteria
                cutoff_time = datetime.datetime.utcnow() - datetime.timedelta(seconds=time_window)
                
                # Check for source_ip grouping
                filter_cond = and_(
                    models.Event.event_type == event_type,
                    models.Event.timestamp >= cutoff_time
                )
                if group_by == "source_ip":
                    filter_cond = and_(filter_cond, models.Event.source_ip == group_val)
                elif group_by == "user":
                    filter_cond = and_(filter_cond, models.Event.user == group_val)
                
                matching_events = db.query(models.Event).filter(filter_cond).all()
                
                if len(matching_events) >= threshold:
                    desc = f"Threshold of {threshold} events of type '{event_type}' exceeded for {group_by}='{group_val}' within {time_window}s."
                    trigger_alert(
                        db=db,
                        rule=rule,
                        affected_entity=group_val,
                        events=matching_events,
                        description=desc,
                        risk_score=definition.get("risk_score", 5.0)
                    )

        elif rule_type == "sequence":
            # Sequence rules: first_event_type count >= threshold followed by second_event_type
            first_event_type = definition.get("first_event_type")
            second_event_type = definition.get("second_event_type")
            time_window = definition.get("time_window", 300)
            group_by = definition.get("group_by", "source_ip")
            threshold = definition.get("threshold", 3)
            
            # The trigger is the second event in the sequence
            if event.event_type == second_event_type:
                group_val = get_affected_entity_value(event, group_by)
                cutoff_time = datetime.datetime.utcnow() - datetime.timedelta(seconds=time_window)
                
                # Search for previous occurrences of the first event type
                filter_cond = and_(
                    models.Event.event_type == first_event_type,
                    models.Event.timestamp >= cutoff_time
                )
                if group_by == "source_ip":
                    filter_cond = and_(filter_cond, models.Event.source_ip == group_val)
                elif group_by == "user":
                    filter_cond = and_(filter_cond, models.Event.user == group_val)
                
                first_events = db.query(models.Event).filter(filter_cond).all()
                
                if len(first_events) >= threshold:
                    desc = f"Sequence violation: {len(first_events)} failed logins followed by successful login from {group_by}='{group_val}' within {time_window}s."
                    trigger_alert(
                        db=db,
                        rule=rule,
                        affected_entity=group_val,
                        events=first_events + [event],
                        description=desc,
                        risk_score=definition.get("risk_score", 7.0)
                    )
