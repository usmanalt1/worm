import os
import pickle
from typing import Any, List, Optional


class RedisClient:
    def __init__(self, host: str = "redis", port: int = 6379):
        self.host = host
        self.port = port
        # Unset locally, where the compose service is reachable as plain redis:6379.
        self.url = os.getenv("REDIS_URL")
        self.client = None

    def connect(self):
        import redis

        if self.url:
            self.client = redis.Redis.from_url(self.url)
        else:
            self.client = redis.Redis(host=self.host, port=self.port)

    def set(self, key: str, value: Any, ex: Optional[int] = None):
        if not self.client:
            self.connect()
        self.client.set(key, pickle.dumps(value), ex=ex)

    def get(self, key: str) -> Optional[Any]:
        if not self.client:
            self.connect()
        raw = self.client.get(key)
        return pickle.loads(raw) if raw is not None else None

    def set_text(self, key: str, value: str, ex: Optional[int] = None):
        if not self.client:
            self.connect()
        self.client.set(key, value, ex=ex)

    def get_text(self, key: str) -> Optional[str]:
        if not self.client:
            self.connect()
        raw = self.client.get(key)
        return raw.decode("utf-8") if raw is not None else None

    def lock(self, name: str, timeout: int):
        if not self.client:
            self.connect()
        return self.client.lock(name, timeout=timeout)

    def keys(self, pattern: str) -> List[str]:
        if not self.client:
            self.connect()
        # SCAN, not KEYS: KEYS blocks the server for the whole sweep.
        return [key.decode("utf-8") for key in self.client.scan_iter(match=pattern)]