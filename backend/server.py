# Preview launcher: runs the existing Hono API (api/) via wrangler dev and proxies /api/* to it.
import asyncio
import socket
import subprocess
import time

import httpx
from fastapi import FastAPI, Request
from fastapi.responses import Response

WRANGLER_PORT = 8787
TARGET = f"http://127.0.0.1:{WRANGLER_PORT}"


def _port_open() -> bool:
    with socket.socket() as s:
        s.settimeout(0.5)
        return s.connect_ex(("127.0.0.1", WRANGLER_PORT)) == 0


def _ensure_wrangler():
    if _port_open():
        return
    log = open("/var/log/supervisor/wrangler.log", "a")
    subprocess.Popen(
        ["/app/node_modules/.bin/wrangler", "dev", "--config", "wrangler.api.jsonc",
         "--ip", "127.0.0.1", "--port", str(WRANGLER_PORT), "--local"],
        cwd="/app/api", stdout=log, stderr=log, start_new_session=True,
    )
    for _ in range(60):
        if _port_open():
            return
        time.sleep(1)


_ensure_wrangler()
app = FastAPI()
client = httpx.AsyncClient(base_url=TARGET, timeout=120)
HOP = {"host", "content-length", "transfer-encoding", "connection", "content-encoding"}


@app.api_route("/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"])
async def proxy(path: str, request: Request):
    headers = {k: v for k, v in request.headers.items() if k.lower() not in HOP}
    body = await request.body()
    try:
        r = await client.request(request.method, "/" + path, params=request.query_params,
                                 headers=headers, content=body)
    except httpx.ConnectError:
        await asyncio.to_thread(_ensure_wrangler)
        r = await client.request(request.method, "/" + path, params=request.query_params,
                                 headers=headers, content=body)
    out = [(k, v) for k, v in r.headers.multi_items() if k.lower() not in HOP]
    resp = Response(content=r.content, status_code=r.status_code)
    for k, v in out:
        resp.headers.append(k, v)
    return resp
