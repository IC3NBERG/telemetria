import socket
import threading
import logging
from typing import Callable, Optional

log = logging.getLogger('telemetria.udp')


class UDPListener:
    def __init__(self, port: int = 20777, host: str = '0.0.0.0'):
        self.port = port
        self.host = host
        self._socket: Optional[socket.socket] = None
        self._thread: Optional[threading.Thread] = None
        self._running = False
        self._on_packet: Optional[Callable[[bytes], None]] = None

    def set_on_packet(self, callback: Callable[[bytes], None]):
        self._on_packet = callback

    def start(self):
        if self._running:
            log.warning('Listener UDP già avviato')
            return
        self._running = True
        self._thread = threading.Thread(target=self._listen, daemon=True, name='udp-listener')
        self._thread.start()
        log.info('Listener UDP avviato su %s:%d', self.host, self.port)

    def stop(self):
        self._running = False
        if self._socket:
            try:
                self._socket.close()
            except Exception:
                pass
            self._socket = None
        log.info('Listener UDP fermato')

    def _listen(self):
        self._socket = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self._socket.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            self._socket.bind((self.host, self.port))
            self._socket.settimeout(1.0)
        except Exception as e:
            log.error('Errore bind UDP su %s:%d — %s', self.host, self.port, e)
            self._running = False
            return

        while self._running:
            try:
                data, addr = self._socket.recvfrom(2048)
                if self._on_packet and data:
                    self._on_packet(data)
            except socket.timeout:
                continue
            except OSError:
                if self._running:
                    log.error('Errore socket UDP')
                break
            except Exception as e:
                log.error('Errore ricezione UDP: %s', e)

    @property
    def is_running(self) -> bool:
        return self._running
