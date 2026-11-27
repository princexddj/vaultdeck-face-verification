import subprocess
import time
import sys
from pathlib import Path

URL_FILE = Path(__file__).resolve().parent / "tunnel_url.txt"

def main():
    while True:
        try:
            print("[Tunnel] Starting localtunnel on port 8000...", flush=True)
            proc = subprocess.Popen(
                ["cmd.exe", "/c", "npx", "--yes", "localtunnel", "--port", "8000"],
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1
            )
            for line in proc.stdout:
                sys.stdout.write(line)
                sys.stdout.flush()
                if "your url is:" in line:
                    url = line.split("your url is:")[1].strip()
                    URL_FILE.write_text(url, encoding="utf-8")
                    print(f"[Tunnel] SAVED URL: {url}", flush=True)
            proc.wait()
        except Exception as e:
            print(f"[Tunnel] Error: {e}", flush=True)
        print("[Tunnel] Reconnecting in 3s...", flush=True)
        time.sleep(3)

if __name__ == "__main__":
    main()
