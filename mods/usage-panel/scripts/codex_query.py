"""Ask Codex for this account's rate limits once, print them as JSON, exit.

Runs `codex app-server` (Codex's own JSON-RPC server, over stdin/stdout) and
calls `account/rateLimits/read`. Codex contacts OpenAI with its existing login;
this script never reads Codex's credential files. Sends no prompts.
Used by the Herdr Usage Panel (mods/usage-panel), every 5 minutes.

Prints only what the Herdr Usage panel needs (no account ids):
  {"plan", "windows": [{"usedPercent", "windowDurationMins", "resetsAt"}...],
   "resetCredits": {"available", "nextExpiresAt"}}
Exit 0 on success; on failure prints {"error": "..."} and exits 1.
"""
import json
import shutil
import subprocess
import sys
import threading

TIMEOUT_S = 45


def fail(msg):
    print(json.dumps({"error": msg}, ensure_ascii=False))
    sys.exit(1)


def stop(p):
    # codex.cmd -> node -> codex.exe: end the whole tree, not just cmd.exe.
    try:
        p.stdin.close()
        p.wait(timeout=5)
    except Exception:
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(p.pid)], capture_output=True)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    codex = shutil.which("codex")
    if not codex:
        fail("codex not found on PATH")
    p = subprocess.Popen([codex, "app-server"], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                         stderr=subprocess.DEVNULL, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    timer = threading.Timer(TIMEOUT_S, lambda: subprocess.run(["taskkill", "/T", "/F", "/PID", str(p.pid)], capture_output=True))
    timer.start()
    result = None
    try:
        def send(o):
            p.stdin.write((json.dumps(o) + "\n").encode())
            p.stdin.flush()
        send({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"clientInfo": {"name": "herdr-usage", "version": "1.0.0"}}})
        send({"jsonrpc": "2.0", "method": "initialized"})
        send({"jsonrpc": "2.0", "id": 2, "method": "account/rateLimits/read"})
        for line in p.stdout:
            try:
                m = json.loads(line)
            except Exception:
                continue
            if m.get("id") == 1 and "error" in m:
                result = {"error": f"codex initialize failed: {m['error'].get('message', m['error'])}"}
                break
            if m.get("id") == 2:
                result = m
                break
    finally:
        timer.cancel()
        stop(p)
    if result is None:
        fail("codex did not answer (timed out or exited)")
    if "error" in result:
        err = result["error"]
        fail(err if isinstance(err, str) else f"codex error: {err.get('message', err)}")
    r = result.get("result") or {}
    limits = r.get("rateLimits") or {}
    windows = [w for w in (limits.get("primary"), limits.get("secondary")) if isinstance(w, dict)]
    credits = [c for c in ((r.get("rateLimitResetCredits") or {}).get("credits") or []) if c.get("status") == "available"]
    expiries = [c["expiresAt"] for c in credits if isinstance(c.get("expiresAt"), (int, float))]
    print(json.dumps({
        "plan": limits.get("planType"),
        "windows": [{k: w.get(k) for k in ("usedPercent", "windowDurationMins", "resetsAt")} for w in windows],
        "resetCredits": {"available": len(credits), "nextExpiresAt": min(expiries) if expiries else None},
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
