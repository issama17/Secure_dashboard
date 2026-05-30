# SECURE // SIEM Command Center Dashboard

An educational, enterprise-grade Security Information and Event Management (SIEM) dashboard that ingests logs from multiple sources, normalizes telemetry, matches events via a real-time correlation rule engine, and provides interactive visualizations for incident response.

---

## Core Architecture

```mermaid
graph TD
    A[Syslog Client UDP 1514] -->|Raw Syslog RFC 3164| B[Syslog Receiver Thread]
    C[Log Upload API] -->|Raw Log Files| D[Log Parsing & Normalization]
    B --> D
    D -->|Normalized JSON Event| E[SQLite Database / SQLAlchemy]
    E --> F[Event Correlation Engine]
    G[rules.json / Rules DB] --> F
    F -->|Match / Threshold / Sequence| H[Alerts Database]
    H -->|Active Push| I[FastAPI REST API]
    I -->|JSON Feeds| J[React + Vite Frontend SOC Dashboard]
```

### 1. Ingestion & Normalization
Logs from Firewalls, Web servers, Authentication logs (`sshd`), and Snort IDS alerts are parsed using regular expressions into a unified **Normalized Event Schema**:
- `timestamp`: Event creation date (UTC).
- `source`: Device or service category (`auth`, `firewall`, `ids`, `web`, `syslog`).
- `severity`: Standardized classification (`INFO`, `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`).
- `event_type`: Specific signature type (e.g. `login_failed`, `connection_blocked`, `intrusion_detected`, `web_scan`).
- `source_ip` / `dest_ip`: Tracking network addresses.
- `user`: Associated account identities.
- `message`: Human-readable summary.
- `raw_log`: Verbatim syslog string preserved for forensic verification.

### 2. Event Correlation Engine (`engine.py`)
Incoming normalized logs are continuously evaluated against configured patterns:
- **Threshold Rules**: Detects `X` events of type `Y` from the same `source_ip` within `T` seconds (e.g. *SSH Brute Force: 5 failed logins within 60s*).
- **Match Rules**: Triggers immediately when signature values are parsed (e.g. *IDS SQL Injection Signature detected*).
- **Sequence Rules**: Detects state changes indicating compromise (e.g. *3 failed logins followed by a successful login from the same IP within 300s*).

*To prevent alert fatigue, if an active alert for the same rule and attacker IP is already OPEN, the engine combines additional events into the existing ticket and increments the Risk Score dynamically.*

---

## Setup & Running Locally

### Prerequisites
- Python 3.10+
- Node.js v18+

### 1. Backend Installation & Startup
```bash
# Navigate to backend and activate virtual environment
cd backend
.venv\Scripts\activate

# Launch FastAPI development server
uvicorn app.main:app --reload --port 8000
```
- FastAPI API will be running on: `http://127.0.0.1:8000`
- API documentation (Swagger UI): `http://127.0.0.1:8000/docs`
- UDP Syslog Receiver will bind and listen on: `127.0.0.1:1514`

### 2. Frontend Installation & Startup
```bash
# Navigate to frontend
cd frontend

# Install node packages
npm install

# Start Vite dev server
npm run dev
```
- Frontend UI dashboard will be running on: `http://localhost:5173`

---

## Testing & Verifying Correlation Rules

You can test the ingestion pipeline and trigger the correlation engine in two ways:

### Method A: UI Simulation (Recommended)
1. Log in using the default analyst keys:
   - **Username**: `admin`
   - **Password**: `admin123`
2. Click the **Simulate Cyber Incident** button on the top right.
3. This triggers a multi-stage attack burst:
   - SSH brute force attack (triggers `ssh_brute_force`).
   - Bruteforce followed by login success (triggers sequence rule `brute_force_success`).
   - Snort SQL injection alert (triggers match rule `ids_sql_injection`).
   - Port scan activity (triggers `fw_port_scan`).

### Method B: Pipe Raw Syslog over UDP
You can run the helper script to send a raw Syslog packet directly to the receiver:
```bash
python backend/scripts/send_syslog.py "<34>May 30 18:00:00 server-01 sshd[1234]: Failed password for root from 185.220.101.5 port 4322 ssh2"
```
Or send a custom packet string as argument:
```bash
python backend/scripts/send_syslog.py "<34>IDS Alert: SQL Injection Attempt [Classification: Web Application Attack] [Priority: 1]: {TCP} 192.168.1.100:54321 -> 192.168.1.10:80"
```
Check the **Events Explorer** and **Alerts Manager** in the UI to see the live telemetry parse and alerts trigger.
