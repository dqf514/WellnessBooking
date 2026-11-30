from pathlib import Path

from .config import DOCUMENT_DIR, UPLOAD_DIR


def document_path(stored_name: str) -> Path:
    name = Path(stored_name).name
    private_path = DOCUMENT_DIR / name
    if private_path.is_file():
        return private_path
    return UPLOAD_DIR / name
