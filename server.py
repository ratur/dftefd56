"""Server per provare GTO Trainer sul PC e sul telefono (stessa Wi-Fi).

Uso:  python server.py [porta]      (porta di default 8150)
Solo libreria standard. Serve la cartella in cui sta questo file.
Ferma con Ctrl+C.
"""
import functools
import http.server
import os
import socket
import sys

CARTELLA = os.path.dirname(os.path.abspath(__file__))


class Gestore(http.server.SimpleHTTPRequestHandler):
    # tipi giusti anche su Windows, dove il registro a volte dice text/plain per .js
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".webmanifest": "application/manifest+json; charset=utf-8",
        ".md": "text/markdown; charset=utf-8",
        ".png": "image/png",
        ".svg": "image/svg+xml",
        ".ico": "image/x-icon",
        ".woff2": "font/woff2",
        "": "application/octet-stream",
    }

    def end_headers(self):
        # sempre la versione nuova: il browser chiede ogni volta se il file e' cambiato
        self.send_header("Cache-Control", "no-cache")
        if self.path.split("?")[0].endswith("/sw.js"):
            self.send_header("Service-Worker-Allowed", "/")
        super().end_headers()

    def log_message(self, formato, *args):
        sys.stderr.write("[%s] %s\n" % (self.address_string(), formato % args))


def ip_rete():
    """L'indirizzo del PC nella rete di casa (quello da aprire col telefono)."""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.connect(("10.255.255.255", 1))  # non manda niente: serve solo a scegliere la scheda di rete
            ip = s.getsockname()[0]
        finally:
            s.close()
        if not ip.startswith("127."):
            return ip
    except OSError:
        pass
    try:
        for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
            if not ip.startswith("127."):
                return ip
    except OSError:
        pass
    return None


def main():
    porta = int(sys.argv[1]) if len(sys.argv) > 1 else 8150
    gestore = functools.partial(Gestore, directory=CARTELLA)
    try:
        server = http.server.ThreadingHTTPServer(("0.0.0.0", porta), gestore)
    except OSError as errore:
        print(f"Non riesco ad aprire la porta {porta}: {errore}")
        print("Forse il server e' gia' acceso, oppure prova un'altra porta: python server.py 8160")
        sys.exit(1)

    ip = ip_rete()
    print("GTO Trainer e' acceso.")
    print(f"  Sul PC:        http://localhost:{porta}")
    if ip:
        print(f"  Sul telefono:  http://{ip}:{porta}   (stessa Wi-Fi del PC)")
    else:
        print("  Non trovo l'indirizzo del PC nella rete: sei collegato al Wi-Fi?")
    print("Se il telefono non si collega, consenti Python nel Firewall di Windows (reti private).")
    print("Per spegnere: Ctrl+C")
    sys.stdout.flush()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nSpento.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
