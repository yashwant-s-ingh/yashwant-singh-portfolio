#!/usr/bin/env python3
"""
Generate browser-safe js/env-config.js from a local .env file.

Safety guarantees:
  - Reads ONLY SUPABASE_URL, SUPABASE_ANON_KEY, and CONTACT_FUNCTION_URL
  - Refuses to proceed if a value looks like a service_role secret key
  - Never copies server-side secrets (SUPABASE_SERVICE_ROLE_KEY, RATE_LIMIT_SALT)
"""

from __future__ import annotations

import base64
import json
import pathlib
import sys


def parse_env_file(path: pathlib.Path) -> dict[str, str]:
    values: dict[str, str] = {}
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        values[key] = val
    return values


def looks_like_service_role_jwt(token: str) -> bool:
    if "service_role" in token.lower() or token.startswith("sb_secret_"):
        return True
    parts = token.split(".")
    if len(parts) == 3:
        payload_b64 = parts[1] + "=" * (-len(parts[1]) % 4)
        try:
            payload = json.loads(base64.urlsafe_b64decode(payload_b64.encode("ascii")))
            if payload.get("role") == "service_role":
                return True
        except Exception:
            pass
    return False


def main() -> int:
    root = pathlib.Path(__file__).resolve().parent.parent
    env_path = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else root / ".env"
    out_path = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else root / "js" / "env-config.js"

    if not env_path.exists():
        print(f"ERROR: Environment file not found: {env_path}", file=sys.stderr)
        print("Copy .env.example to .env and add your Supabase URL and anon key.", file=sys.stderr)
        return 1

    env = parse_env_file(env_path)
    supabase_url = (env.get("VITE_SUPABASE_URL") or env.get("SUPABASE_URL") or "").rstrip("/")
    anon_key = env.get("VITE_SUPABASE_ANON_KEY") or env.get("SUPABASE_ANON_KEY") or ""
    contact_fn_url = env.get("CONTACT_FUNCTION_URL", "").rstrip("/")

    if not supabase_url or "YOUR_PROJECT_REF" in supabase_url:
        print("ERROR: VITE_SUPABASE_URL / SUPABASE_URL is missing or still uses the placeholder.", file=sys.stderr)
        return 1
    if not supabase_url.startswith(("https://", "http://127.0.0.1", "http://localhost")):
        print("ERROR: VITE_SUPABASE_URL / SUPABASE_URL must start with https:// (or localhost for local dev).", file=sys.stderr)
        return 1
    if not anon_key or "YOUR_SUPABASE_ANON" in anon_key:
        print("ERROR: VITE_SUPABASE_ANON_KEY / SUPABASE_ANON_KEY is missing or still uses the placeholder.", file=sys.stderr)
        return 1
    if looks_like_service_role_jwt(anon_key):
        print(
            "SECURITY ERROR: SUPABASE_ANON_KEY appears to be a service_role / secret key! "
            "Refusing to write it to frontend code.",
            file=sys.stderr,
        )
        return 2

    if not contact_fn_url:
        contact_fn_url = f"{supabase_url}/functions/v1/submit-contact"

    config_obj = {
        "SUPABASE_URL": supabase_url,
        "SUPABASE_ANON_KEY": anon_key,
        "CONTACT_FUNCTION_URL": contact_fn_url,
    }

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(
        "// Auto-generated from .env by scripts/generate_config.py — DO NOT COMMIT\n"
        f"window.__PORTFOLIO_CONFIG__ = {json.dumps(config_obj, indent=2)};\n",
        encoding="utf-8",
    )
    print(f"OK: Generated public config at {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
