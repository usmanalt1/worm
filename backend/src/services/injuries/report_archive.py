"""Every downloaded injury report PDF, so a parser fix can re-read them without the network."""

import fsspec

from config.settings import settings

FILE_PREFIX = "Injury-Report_"


class ReportArchive:
    def __init__(self, root: str = None):
        self.root = (root or settings.INJURY_REPORT_ARCHIVE).rstrip("/")
        options = {}
        if self.root.startswith("gs://"):
            options = {"project": settings.GCS_PROJECT_NAME, "token": settings.GCS_SERVICE_ACCOUNT_JSON}
        self.fs, _ = fsspec.core.url_to_fs(self.root, **options)

    def read(self, file_name: str) -> bytes:
        path = self._path(file_name)
        if not self.fs.exists(path):
            return None
        with self.fs.open(path, "rb") as f:
            return f.read()

    def write(self, file_name: str, content: bytes) -> None:
        path = self._path(file_name)
        self.fs.makedirs(path.rsplit("/", 1)[0], exist_ok=True)
        with self.fs.open(path, "wb") as f:
            f.write(content)

    def _path(self, file_name: str) -> str:
        """Filed by year, e.g. <root>/2024/Injury-Report_2024-01-08_05PM.pdf."""
        year = file_name.removeprefix(FILE_PREFIX)[:4]
        return f"{self.root}/{year}/{file_name}"
