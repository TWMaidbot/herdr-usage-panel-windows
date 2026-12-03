"""Antigravity CLI (agy) statusLine hook: save the session JSON agy pipes in.

agy runs this on every status update with a JSON payload on stdin. We keep:
  latest.json  the whole latest payload (to learn the fields on this agy version)
  quota.json   just the quota part plus when it was captured (for the Herdr panel)
Both go to ~/.config/agy-usage/, where the Herdr Usage Panel reads them.
Then print one short ASCII line, so agy's status bar never breaks. Never raises.
No network; writes only inside ~/.config/agy-usage/.
"""
import json
import os
import sys
import time

HERE = os.path.join(os.path.expanduser("~"), ".config", "agy-usage")


def write(name, obj):
    path = os.path.join(HERE, name)
    tmp = f"{path}.{os.getpid()}.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
    os.replace(tmp, path)


def main():
    os.makedirs(HERE, exist_ok=True)
    try:
        raw = sys.stdin.buffer.read().decode("utf-8", "replace")
        payload = json.loads(raw) if raw.strip() else {}
    except Exception:
        payload = {}
    if not isinstance(payload, dict):
        payload = {}
    line = "agy-usage"
    try:
        if payload:
            write("latest.json", {k: v for k, v in payload.items() if k != "email"})
        quota = payload.get("quota")
        if quota:
            plan = payload.get("plan_tier")
            if not plan:  # early payloads carry the quota before the plan: keep the last one
                try:
                    with open(os.path.join(HERE, "quota.json"), encoding="utf-8") as f:
                        plan = json.load(f).get("plan_tier")
                except Exception:
                    plan = None
            write("quota.json", {"captured_at": int(time.time()), "plan_tier": plan, "quota": quota})
            parts = []
            if isinstance(quota, dict):
                for key, q in quota.items():
                    frac = q.get("remaining_fraction") if isinstance(q, dict) else None
                    if isinstance(frac, (int, float)):
                        parts.append(f"{key} {round((1 - frac) * 100)}% used")
            if parts:
                line = " | ".join(parts)
    except Exception:
        pass
    sys.stdout.write(line + "\n")


if __name__ == "__main__":
    main()
