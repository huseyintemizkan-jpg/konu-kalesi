#!/usr/bin/env python3
# -*- coding: utf-8 -*-
import json
import socket
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = 8080


def lan_ip():
    ip = "127.0.0.1"
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
    except OSError:
        pass
    return ip


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript",
        ".mjs": "application/javascript",
        ".json": "application/json",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".webp": "image/webp",
        ".css": "text/css",
        ".html": "text/html",
        ".webmanifest": "application/manifest+json",
    }

    def log_message(self, fmt, *args):
        sys_stdout = __import__("sys").stdout
        sys_stdout.write("[%s] %s\n" % (self.log_date_time_string(), fmt % args))
        sys_stdout.flush()

    def guess_type(self, path):
        if path.replace("\\", "/").endswith("manifest.json"):
            return "application/manifest+json"
        return SimpleHTTPRequestHandler.guess_type(self, path)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Access-Control-Allow-Origin", "*")
        SimpleHTTPRequestHandler.end_headers(self)

    def do_GET(self):
        if self.path.split("?", 1)[0] in ("/api/host", "/api/host/"):
            ip = lan_ip()
            body = json.dumps({
                "ip": ip,
                "url": "http://%s:%s" % (ip, PORT),
            }).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        return SimpleHTTPRequestHandler.do_GET(self)


if __name__ == "__main__":
    ip = lan_ip()
    print("")
    print("Konu Kalesi Android sunucusu")
    print("Bu bilgisayar:  http://localhost:%s" % PORT)
    print("Android telefon: http://%s:%s" % (ip, PORT))
    print("Ayni Wi-Fi, Chrome ile ac. Durdurmak icin Ctrl+C")
    print("")
    httpd = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nDurduruldu.")
        httpd.server_close()
