"""Background delivery of traffic updates to the backend."""

import logging
import queue
import threading

try:
    import requests
except ImportError:
    requests = None

logger = logging.getLogger(__name__)


class TelemetrySender:
    """
    Posts updates from a background thread, so a slow or offline backend never delays video processing.

    Updates are sent in order. If the backend can not keep up, the oldest waiting updates are dropped.
    """

    MAX_WAITING = 20

    def __init__(self, backend_url: str, api_key: str = "", timeout: float = 2.0):
        self.url = f"{backend_url.rstrip('/')}/api/internal/updateTraffic"
        self.headers = {"X-API-Key": api_key}
        self.timeout = timeout
        self.queued = 0
        self.sent = 0
        self._problem = None  # Last reported problem, so an outage is logged once and not per update
        self._queue = queue.Queue(maxsize=self.MAX_WAITING)
        self._stop = threading.Event()
        self._thread = threading.Thread(target=self._run, name="telemetry", daemon=True)

        if requests is None:
            logger.warning("The requests package is missing. Updates are not sent to the backend.")
        else:
            self._thread.start()

    def send(self, payload: dict):
        """Queue an update and return immediately."""
        if requests is None:
            return
        self.queued += 1
        while True:
            try:
                self._queue.put_nowait(payload)
                return
            except queue.Full:
                try:
                    self._queue.get_nowait()
                except queue.Empty:
                    pass

    def close(self, wait_sec: float = 5.0):
        """Deliver what is still waiting, for at most `wait_sec` seconds, then report the totals."""
        if requests is None:
            return
        self._stop.set()
        self._thread.join(wait_sec)
        logger.info(f"Backend updates: {self.sent} sent, {self.queued - self.sent} not delivered.")

    def _run(self):
        with requests.Session() as session:
            while not (self._stop.is_set() and self._queue.empty()):
                try:
                    payload = self._queue.get(timeout=0.1)
                except queue.Empty:
                    continue
                self._post(session, payload)

    def _post(self, session, payload: dict):
        try:
            res = session.post(self.url, json=payload, headers=self.headers, timeout=self.timeout)
        except requests.RequestException as e:
            self._report(f"Cannot reach the backend at {self.url} ({type(e).__name__}).")
            return

        if res.status_code == 200:
            self.sent += 1
            if self._problem or self.sent == 1:
                logger.info("Connected to the backend. Sending live updates.")
            self._problem = None
        elif res.status_code == 401:
            self._report("Backend rejected the API key. AI_API_KEY must match in ai/.env and backend/.env.")
        else:
            self._report(f"Backend refused an update with status {res.status_code}: {res.text[:200]}")

    def _report(self, problem: str):
        if problem != self._problem:
            logger.error(problem)
            self._problem = problem
