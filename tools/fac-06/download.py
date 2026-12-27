"""Anonymous, data-only acquisition. No redirects, retries or package imports."""

import http.client
import json
import os
import re
import resource
import signal
import socket
import ssl
import struct
import sys
from contextlib import closing
from urllib.parse import unquote, urlsplit


# Linux x86-64 UAPI struct tcp_info: tcpi_bytes_received at 128 and
# tcpi_bytes_sent at 200. A short kernel result fails, never a payload estimate.
def tcp_bytes(counter):
    info = counter.getsockopt(socket.IPPROTO_TCP, socket.TCP_INFO, 208)
    return sum(struct.unpack_from('=Q64xQ', info, 128))


def fetch(file, context, remaining):
    url = urlsplit(file['url'])
    filename = file['filename']
    if not (url.scheme == 'https' and not url.query and not url.fragment and (
        (url.netloc == 'files.pythonhosted.org' and url.path.startswith('/packages/')) or
        (url.netloc == 'download-r2.pytorch.org' and url.path.startswith('/whl/cpu/'))
    ) and unquote(url.path.rsplit('/', 1)[-1]) == filename
            and re.fullmatch(r'[\w.+-]+\.(whl|tar\.gz)', filename, re.ASCII)):
        raise ValueError('unexpected package origin or filename')

    expected = int(file['bytes'])
    limit = remaining - (1 << 20)  # headroom for in-flight records
    if expected > limit:
        raise ValueError('transfer limit')
    # HTTPSConnection owns DNS, TCP, TLS and shutdown. Duplicate the descriptor
    # only for counters: the HTTP layer can release its socket at the last read.
    with closing(http.client.HTTPSConnection(url.netloc, timeout=120, context=context)) as client:
        client.request('GET', url.path, headers={'Connection': 'close'})
        sock = client.sock
        with socket.fromfd(sock.fileno(), sock.family, sock.type) as counter, client.getresponse() as response:
            if (response.status != 200 or response.getheader('Content-Length') != str(expected)
                    or response.getheader('Transfer-Encoding') is not None):
                raise ValueError(f'unexpected HTTP status or length: {response.status}')
            with open('/out/' + filename, 'xb') as output:
                while chunk := response.read(128 * 1024):
                    if tcp_bytes(counter) > limit:
                        raise ValueError('transfer limit')
                    output.write(chunk)
                if output.tell() != expected:
                    raise ValueError('incomplete body')
            used = tcp_bytes(counter)
            if not expected <= used <= limit:
                raise ValueError('invalid TCP byte count')
            return used


if __name__ == '__main__':
    os.umask(0o077)
    plan = json.load(sys.stdin)
    context = ssl.create_default_context(cafile='/ca.pem')
    total = 0
    for file in plan['files']:
        print(f"acquiring {plan['packet']} {file['filename']}", file=sys.stderr, flush=True)
        signal.alarm(120)
        total += fetch(file, context, plan['remaining'] - total)
        signal.alarm(0)
    print(json.dumps({'tcpBytes': total, 'maxRSSKiB': resource.getrusage(resource.RUSAGE_SELF).ru_maxrss}))
