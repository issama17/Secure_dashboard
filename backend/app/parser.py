import re
import datetime
from typing import Optional, Dict, Any

# Regex definitions for log formats
RE_SYSLOG_PRI = re.compile(r"^<(\d+)>(.*)")

# Auth log regexes
RE_AUTH_FAILED = re.compile(
    r"Failed (?:password|publickey) for (?:invalid user )?(\S+) from (\S+) port (\d+)?"
)
RE_AUTH_ACCEPTED = re.compile(
    r"Accepted (?:password|publickey) for (\S+) from (\S+) port (\d+)?"
)

# IDS Snort log regexes
# e.g., [1:100001:1] IDS Alert: SQL Injection Attempt [Classification: Web Attack] [Priority: 1]: {TCP} 192.168.1.100:54321 -> 192.168.1.10:80
RE_SNORT = re.compile(
    r"\[\d+:\d+:\d+\]\s*(.*?)\s*\[Classification:\s*(.*?)\]\s*\[Priority:\s*(\d+)\]:\s*\{(\w+)\}\s*([^:\s]+):?(\d+)?\s*->\s*([^:\s]+):?(\d+)?"
)

# Firewall log regexes
# e.g., firewall-01 BLOCK TCP src=192.168.2.1 dst=192.168.1.10 sport=44321 dport=22
RE_FIREWALL = re.compile(
    r"(BLOCK|ALLOW|PASS|DROP)\s+(\w+)\s+src=(\S+)\s+dst=(\S+)(?:\s+sport=(\d+))?\s+dport=(\d+)"
)

# Web access log regexes
# e.g., 192.168.1.20 - - [30/May/2026:17:55:00 +0000] "GET /admin/config.php HTTP/1.1" 404 234
RE_WEB = re.compile(
    r"(\S+)\s+-\s+-\s+\[(.*?)\]\s+\"(GET|POST|PUT|DELETE|HEAD)\s+(\S+)\s+HTTP\/[0-9\.]+\"\s+(\d+)\s+(\d+)"
)

def parse_syslog_pri(raw: str) -> tuple[int, int, str]:
    """Extracts PRI (Priority) and returns facility, severity, and remaining text."""
    match = RE_SYSLOG_PRI.match(raw)
    if match:
        pri = int(match.group(1))
        facility = pri // 8
        severity_val = pri % 8
        # Map syslog severity numeric code to our string severity
        # 0=Emergency, 1=Alert, 2=Critical, 3=Error, 4=Warning, 5=Notice, 6=Info, 7=Debug
        severity_map = {
            0: "CRITICAL", 1: "CRITICAL", 2: "CRITICAL",
            3: "HIGH", 4: "MEDIUM",
            5: "INFO", 6: "INFO", 7: "LOW"
        }
        severity = severity_map.get(severity_val, "INFO")
        return facility, severity, match.group(2).strip()
    return 1, "INFO", raw

def parse_raw_log(raw_log: str, source_type: Optional[str] = None) -> Dict[str, Any]:
    """
    Parses a raw log string and normalizes it into our schema.
    If source_type is not provided, it will attempt to auto-detect based on log contents.
    """
    raw_log = raw_log.strip()
    
    # Extract Syslog PRI if present
    facility, default_severity, clean_log = parse_syslog_pri(raw_log)
    
    # Default values
    parsed = {
        "timestamp": datetime.datetime.utcnow(),
        "source": "syslog",
        "severity": default_severity,
        "event_type": "generic_syslog",
        "source_ip": "127.0.0.1",
        "dest_ip": None,
        "user": None,
        "message": clean_log,
        "raw_log": raw_log,
        "risk_score": 1.0
    }

    # Clean up standard syslog headers (timestamp + host + process tag) if they exist
    # E.g., "May 30 17:55:00 hostname process[123]: message"
    # We can perform re.sub to get the actual payload for specific parsers
    payload = clean_log
    syslog_header_match = re.match(
        r"^(?:[A-Z][a-z]{2}\s+\d+\s+\d{2}:\d{2}:\d{2}|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?)\s+\S+\s+(?:[\w\-\(\/]+)(?:\[\d+\])?:?\s*(.*)$",
        clean_log
    )
    if syslog_header_match:
        payload = syslog_header_match.group(1)

    # Detect / override source_type if auto-detecting
    if not source_type:
        if "Failed password" in payload or "Accepted password" in payload or "sshd[" in clean_log:
            source_type = "auth"
        elif "Classification:" in payload and "Priority:" in payload:
            source_type = "ids"
        elif any(fw_kw in payload for fw_kw in ["BLOCK", "ALLOW", "DROP", "firewall"]):
            source_type = "firewall"
        elif any(web_kw in payload for web_kw in ["GET ", "POST ", "HTTP/1."]):
            source_type = "web"
        else:
            source_type = "syslog"

    parsed["source"] = source_type

    # Specific Parsers
    if source_type == "auth":
        failed_match = RE_AUTH_FAILED.search(payload)
        accepted_match = RE_AUTH_ACCEPTED.search(payload)
        
        if failed_match:
            parsed["event_type"] = "login_failed"
            parsed["user"] = failed_match.group(1)
            parsed["source_ip"] = failed_match.group(2)
            parsed["severity"] = "MEDIUM"
            parsed["risk_score"] = 3.0
            parsed["message"] = f"Failed SSH login attempt for user '{parsed['user']}' from {parsed['source_ip']}"
        elif accepted_match:
            parsed["event_type"] = "login_success"
            parsed["user"] = accepted_match.group(1)
            parsed["source_ip"] = accepted_match.group(2)
            parsed["severity"] = "INFO"
            parsed["risk_score"] = 0.0
            parsed["message"] = f"Successful SSH login for user '{parsed['user']}' from {parsed['source_ip']}"
        else:
            parsed["event_type"] = "auth_event"
            parsed["severity"] = "INFO"

    elif source_type == "ids":
        snort_match = RE_SNORT.search(payload)
        if snort_match:
            alert_msg = snort_match.group(1)
            classification = snort_match.group(2)
            priority = int(snort_match.group(3))
            protocol = snort_match.group(4)
            src_ip = snort_match.group(5)
            src_port = snort_match.group(6)
            dst_ip = snort_match.group(7)
            dst_port = snort_match.group(8)

            parsed["event_type"] = "intrusion_detected"
            parsed["source_ip"] = src_ip
            parsed["dest_ip"] = dst_ip
            parsed["message"] = f"IDS Alert: {alert_msg} ({protocol} {src_ip}:{src_port or ''} -> {dst_ip}:{dst_port or ''})"
            
            # Map snort priority (1 = high, 2 = medium, 3 = low) to our severities
            if priority == 1:
                parsed["severity"] = "CRITICAL"
                parsed["risk_score"] = 8.5
            elif priority == 2:
                parsed["severity"] = "HIGH"
                parsed["risk_score"] = 6.0
            else:
                parsed["severity"] = "MEDIUM"
                parsed["risk_score"] = 4.0

    elif source_type == "firewall":
        fw_match = RE_FIREWALL.search(payload)
        if fw_match:
            action = fw_match.group(1)
            protocol = fw_match.group(2)
            src_ip = fw_match.group(3)
            dst_ip = fw_match.group(4)
            sport = fw_match.group(5)
            dport = fw_match.group(6)

            parsed["source_ip"] = src_ip
            parsed["dest_ip"] = dst_ip
            
            if action in ["BLOCK", "DROP"]:
                parsed["event_type"] = "connection_blocked"
                parsed["severity"] = "LOW"
                parsed["risk_score"] = 2.0
                parsed["message"] = f"Firewall blocked {protocol} traffic from {src_ip}:{sport or ''} to {dst_ip}:{dport}"
            else:
                parsed["event_type"] = "connection_allowed"
                parsed["severity"] = "INFO"
                parsed["risk_score"] = 0.5
                parsed["message"] = f"Firewall allowed {protocol} traffic from {src_ip}:{sport or ''} to {dst_ip}:{dport}"

    elif source_type == "web":
        web_match = RE_WEB.search(payload)
        if web_match:
            src_ip = web_match.group(1)
            # Timestamp parsing is skipped for simplicity (defaults to current utc)
            method = web_match.group(3)
            path = web_match.group(4)
            status_code = int(web_match.group(5))
            
            parsed["source_ip"] = src_ip
            parsed["message"] = f"Web Request: {method} {path} returned status {status_code}"
            
            # Anomaly checks on web request paths (e.g. basic web application firewall rules)
            if any(vuln_path in path.lower() for vuln_path in ["admin", "wp-login", "config", "etc/passwd", ".env", "select+"]):
                parsed["event_type"] = "web_scan"
                parsed["severity"] = "HIGH"
                parsed["risk_score"] = 7.0
                parsed["message"] = f"Suspicious Web Request: {method} {path} from {src_ip} (potential scan)"
            elif status_code >= 500:
                parsed["event_type"] = "web_error"
                parsed["severity"] = "MEDIUM"
                parsed["risk_score"] = 4.0
            elif status_code >= 400:
                parsed["event_type"] = "web_client_error"
                parsed["severity"] = "LOW"
                parsed["risk_score"] = 1.5
            else:
                parsed["event_type"] = "web_request"
                parsed["severity"] = "INFO"
                parsed["risk_score"] = 0.1

    return parsed
