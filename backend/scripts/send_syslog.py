import socket
import sys

def send_syslog(message: str, host: str = "127.0.0.1", port: int = 1514):
    print(f"Sending syslog message to {host}:{port}...")
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.sendto(message.encode("utf-8"), (host, port))
        print("Message sent successfully.")
    except Exception as e:
        print(f"Error sending message: {e}")
    finally:
        sock.close()

if __name__ == "__main__":
    # If a message is passed as command-line arguments, use it; otherwise send a default login failure
    msg = " ".join(sys.argv[1:]) if len(sys.argv) > 1 else "<34>May 30 18:00:00 server-01 sshd[1234]: Failed password for root from 192.168.1.99 port 4322 ssh2"
    send_syslog(msg)
