"""Testes da ponte Linux. Nao abrem nenhuma janela.  Uso: python3 linux/test_cozmo_linux.py"""
import json, tempfile, threading, urllib.error, urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path
import cozmo_linux as c

b = c.base
b.PAGE = Path(tempfile.mkdtemp()) / "pagina" / "index.html"
srv = ThreadingHTTPServer(("127.0.0.1", 0), c.Ponte)
threading.Thread(target=srv.serve_forever, daemon=True).start()


def req(path, origin=b.COZMO_ORIGIN, body=None):
    r = urllib.request.Request(f"http://127.0.0.1:{srv.server_port}{path}",
                               data=None if body is None else json.dumps(body).encode(),
                               headers={"Origin": origin} if origin else {})
    try:
        with urllib.request.urlopen(r, timeout=5) as x:
            return x.status, x.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


# origem: so a pagina do Cozmo
assert req("/ping")[0] == 200
for ruim in (None, "http://192.168.15.201", "https://site-ruim.com", "http://192.168.0.201.ruim.com"):
    assert req("/ping", ruim)[0] == 403, ruim
    assert req("/open?t=vscode", ruim)[0] == 403, ruim
    assert req("/page/write", ruim, {"html": "x"})[0] == 403, ruim
assert not b.PAGE.exists()
# lista fixa: alvo fora dela e recusado
for alvo in ("terminal", "code; ls", "../../bin/sh", ""):
    assert req("/open?t=" + urllib.request.quote(alvo))[0] == 400, alvo
assert req("/shell?c=ls")[0] == 400
# a busca vira um unico argumento, com os caracteres especiais codificados
argv, _ = c.plan("/search", {"site": ["google"], "q": ['"; touch /tmp/x; $(id) #']})
assert argv[-1].startswith("https://www.google.com/search?q=") and not set(argv[-1]) & set(' ";$()')
# pagina: grava, le e recusa vazio ou grande demais
assert req("/page/write", body={"html": "<body>olá</body>"})[0] == 200
assert "olá" in json.loads(req("/page/read")[1])["html"] and "olá" in req("/pagina", None)[1]
assert req("/page/write", body={"html": ""})[0] == 400
assert req("/page/write", body={"html": "x" * 200_001})[0] == 400
# WhatsApp desligado
for r in ("draft", "send", "cancel"):
    assert req("/wa/" + r, body={"text": "oi", "draft_id": "1"})[0] == 400, r
# ar-condicionado: so monta o comando, nao envia nada
for ruim in ({}, {"c": ["temp"]}, {"c": ["temp"], "v": ["7"]}, {"c": ["temp"], "v": ["31"]}, {"c": ["configurar"]}, {"c": ["ligar; ls"]}):
    try:
        c.ar(ruim)
        raise SystemExit(f"aceitou pedido invalido: {ruim}")
    except ValueError:
        pass
c.CASA = Path(tempfile.mkdtemp())
(c.CASA / "chaves_tuya.json").write_text("{}")
assert c.plan("/ar", {"c": ["ligar"]})[0][-1] == "ligar"
assert c.plan("/ar", {"c": ["temp"], "v": ["23"]})[0][-2:] == ["temp", "23"]
# bomba: um programa falso no lugar do ar.py, para nada chegar na bomba de verdade
import os
(c.CASA / "venv/bin").mkdir(parents=True)
falso = c.CASA / "venv/bin/python"
falso.write_text('#!/bin/sh\necho "$3" >> "$(dirname "$0")/log"\n[ "$3" = desligar ] && { echo "sem internet" >&2; exit 1; }\necho \'{"ok": true, "bomba": "ligada"}\'\n')
os.chmod(falso, 0o700)
for ruim in (None, "https://site-ruim.com"):
    assert req("/bomba?c=ligar", ruim)[0] == 403
for ruim in ("", "ligar;ls", "configurar"):
    assert req("/bomba?c=" + urllib.request.quote(ruim))[0] == 400
assert not (falso.parent / "log").exists()      # nenhum pedido recusado chegou ao programa
assert json.loads(req("/bomba?c=estado")[1])["bomba"] == "ligada"
assert req("/bomba?c=desligar") == (400, '{"erro": "sem internet"}')
print("todos os testes passaram")
