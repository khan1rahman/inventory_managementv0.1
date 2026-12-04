"""Export the FastAPI OpenAPI / Swagger schema to docs/openapi.json."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.app.main import app


def export_openapi(output: Path = ROOT / "docs" / "openapi.json") -> Path:
    output.parent.mkdir(parents=True, exist_ok=True)
    spec = app.openapi()
    output.write_text(json.dumps(spec, indent=2) + "\n", encoding="utf-8")
    return output


if __name__ == "__main__":
    out = export_openapi()
    print(f"Exported OpenAPI specification to {out}")
