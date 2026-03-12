#!/usr/bin/env python3
"""Generate MarketingOs activation token. Usage:
  PAPERCLIP_MARKETING_ACTIVATION_PRIVATE_KEY="<pem>" python scripts/generate-marketing-activation-token.py <company_id>
  PAPERCLIP_MARKETING_ACTIVATION_PRIVATE_KEY="<pem>" python scripts/generate-marketing-activation-token.py <company_id> [YYYY-MM]

  Private key (Ed25519) must be provided via env; it matches the public key in config.json.
"""
import base64
import os
import sys
from datetime import datetime, timezone


def main():
    company_id = sys.argv[1] if len(sys.argv) > 1 else None
    if not company_id:
        print(__doc__, file=sys.stderr)
        sys.exit(1)

    period = sys.argv[2] if len(sys.argv) > 2 else datetime.now(timezone.utc).strftime("%Y-%m")
    if not (len(period) == 7 and period[4] == "-"):
        print("Period must be YYYY-MM", file=sys.stderr)
        sys.exit(1)

    try:
        from cryptography.hazmat.primitives import serialization
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
    except ImportError:
        print("pip install cryptography", file=sys.stderr)
        sys.exit(1)

    pem = os.environ.get("PAPERCLIP_MARKETING_ACTIVATION_PRIVATE_KEY", "").strip()
    if not pem:
        print("PAPERCLIP_MARKETING_ACTIVATION_PRIVATE_KEY env var required (Ed25519 PEM)", file=sys.stderr)
        sys.exit(1)

    key = serialization.load_pem_private_key(pem.encode(), password=None)
    if not isinstance(key, Ed25519PrivateKey):
        print("Key must be Ed25519", file=sys.stderr)
        sys.exit(1)

    msg = f"paperclip:marketing-activation:v1:{company_id}:{period}".encode()
    sig = key.sign(msg)
    sig_b64 = base64.urlsafe_b64encode(sig).rstrip(b"=").decode()
    print(f"MKT1.{period}.{sig_b64}")


if __name__ == "__main__":
    main()
