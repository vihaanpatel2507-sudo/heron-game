"""Opens Heron Field in your browser. Serves only this folder, only to this computer."""
import functools, http.server, os, sys, threading, urllib.request, webbrowser

HERE = os.path.dirname(os.path.abspath(__file__))


class Quiet(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')  # an updated scene shows at once
        super().end_headers()

    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256  # the scene asks for its 80 files all at once


def serve(port):
    return Server(('127.0.0.1', port), functools.partial(Quiet, directory=HERE))


def already_open(port):
    """True when this same folder is being served there: the journey is saved per address, so use that one."""
    try:
        with urllib.request.urlopen(f'http://localhost:{port}/start.py', timeout=2) as page, open(__file__, 'rb') as mine:
            return page.read() == mine.read()
    except OSError:
        return False


wanted = int(sys.argv[sys.argv.index('--port') + 1]) if '--port' in sys.argv else 8138
page = 'game.html' if '--game' in sys.argv else ''
quiet = '--quiet' in sys.argv
try:
    server = serve(wanted)
except OSError:
    if already_open(wanted):
        print('Heron Field is already running in another window. Keep that one open; you can close this one.', flush=True)
        if not quiet:
            webbrowser.open(f'http://localhost:{wanted}/{page}')
        sys.exit()
    server = serve(0)  # something else uses that port: let the system pick a free one
    if page:
        print('Another program uses the usual address, so a journey you saved before will not show up this time.')
address = f'http://localhost:{server.server_port}/{page}'
print(f'Heron Field is open at {address}\nClose this window when you are finished.', flush=True)
if not quiet:
    threading.Timer(0.4, webbrowser.open, [address]).start()
try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
