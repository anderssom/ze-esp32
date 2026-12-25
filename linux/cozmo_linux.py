#!/usr/bin/env python3
"""Ponte Cozmo -> Linux. So executa acoes de uma lista fixa; nunca roda comando livre.

Uso:  python3 linux/cozmo_linux.py        (Ctrl+C para parar)

Reaproveita o servidor e as travas de mac/cozmo_mac.py e troca so o que era do macOS.
O envio de WhatsApp fica desligado: no Linux ele dependeria de simular o teclado.
"""
import json
import shutil
import subprocess
import sys
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote_plus, urlparse

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent / "mac"))
import cozmo_mac as base  # noqa: E402

# So a pagina deste endereco pode pedir acoes. Mude se o IP do Cozmo mudar.
base.COZMO_ORIGIN = "http://192.168.0.201"
# O Cozmo escreve sempre neste arquivo, e em nenhum outro.
base.PAGE = AQUI / "pagina" / "index.html"

NAVEGADOR = next((n for n in ("google-chrome", "chromium", "xdg-open") if shutil.which(n)), "xdg-open")
APPS = {"vscode": ["code"]}
SITES = {
    "agenda": "https://calendar.google.com",
    "gmail": "https://mail.google.com",
    "drive": "https://drive.google.com",
    "instagram": "https://www.instagram.com",
    "youtube": "https://www.youtube.com",
    "whatsapp": "https://web.whatsapp.com",   # so abre; nao escreve nem envia
    "claude": "https://claude.ai",
}


# Ar-condicionado pela conta Tuya (as chaves nunca entram no repositorio)
CASA = next((p for p in (AQUI.parent.parent / "luz", AQUI.parent / "casa") if (p / "chaves_tuya.json").exists()), AQUI.parent / "casa")


def ar(qs):
    acao, v = qs.get("c", [""])[0], qs.get("v", [""])[0]
    if acao in ("ligar", "desligar"):
        args = [acao]
    elif acao == "temp" and v in {str(n) for n in range(16, 31)}:
        args = ["temp", v]
    else:
        raise ValueError("no ar eu so sei ligar, desligar e por de 16 a 30 graus")
    if not (CASA / "chaves_tuya.json").exists():
        raise ValueError("o ar ainda nao foi configurado neste computador")
    return [str(CASA / "venv/bin/python"), str(CASA / "ar.py"), *args], "ar: " + " ".join(args)


def bomba(qs):
    """Bomba da piscina. Quem exige o "sim" da pessoa e a pagina do Ze, antes de chamar aqui."""
    acao = qs.get("c", [""])[0]
    if acao not in ("estado", "ligar", "desligar"):
        raise ValueError("na bomba eu so sei ligar, desligar e ver o estado")
    if not (CASA / "chaves_tuya.json").exists():
        raise ValueError("a bomba ainda nao foi configurada neste computador")
    try:
        r = subprocess.run([str(CASA / "venv/bin/python"), str(CASA / "ar.py"), "bomba", acao],
                           capture_output=True, text=True, timeout=30)
    except subprocess.TimeoutExpired:
        raise ValueError("a Tuya demorou demais. Confira a bomba antes de tentar de novo")
    if r.returncode:
        raise ValueError((r.stderr.strip().splitlines() or ["falhou"])[-1][:200])
    print("-> bomba:", acao, flush=True)
    return json.loads(r.stdout)


class Ponte(base.Handler):
    """A ponte original so responde "ok"; a bomba precisa devolver o estado lido."""
    def do_GET(self):
        u = urlparse(self.path)
        if u.path != "/bomba":
            return super().do_GET()
        if self.headers.get("Origin") != base.COZMO_ORIGIN:
            return self.reply(403, {"erro": "origem nao autorizada"})
        try:
            self.reply(200, bomba(parse_qs(u.query)))
        except ValueError as e:
            print("-> bomba: ERRO:", e, flush=True)
            self.reply(400, {"erro": str(e)})


def abrir(*argv):
    """Abre o programa solto da ponte, para ela nao ficar esperando a janela fechar.

    O texto do sh e fixo; os argumentos entram por "$@", entao nada neles vira comando.
    """
    if not shutil.which(argv[0]):
        raise ValueError(f"{argv[0]} nao esta instalado neste computador")
    return ["sh", "-c", 'exec setsid -f "$@" </dev/null >/dev/null 2>&1', "sh", *argv]


def plan(path, qs):
    """Traduz o pedido num comando da lista fixa, ou levanta ValueError."""
    if path == "/open":
        alvo = qs.get("t", [""])[0]
        if alvo in APPS:
            return abrir(*APPS[alvo]), f"app {alvo}"
        if alvo in SITES:
            return abrir(NAVEGADOR, SITES[alvo]), f"site {alvo}"
        raise ValueError(f"nao sei abrir isto no Linux: {alvo}")
    if path == "/page/open":
        onde = qs.get("where", [""])[0]
        if not base.PAGE.exists():
            base.page_write(base.EMPTY)
        if onde == "vscode":
            return abrir("code", str(base.PAGE)), "pagina no VS Code"
        if onde == "chrome":
            return abrir(NAVEGADOR, base.PAGE_URL), "pagina no navegador"
        raise ValueError(f"onde abrir? {onde}")
    if path == "/ar":
        return ar(qs)
    if path == "/search":
        site, q = qs.get("site", [""])[0], qs.get("q", [""])[0].strip()
        if site not in base.SEARCH:
            raise ValueError(f"busca desconhecida: {site}")
        if not q or len(q) > 200:
            raise ValueError("busca vazia ou longa demais")
        return abrir(NAVEGADOR, base.SEARCH[site] + quote_plus(q)), f"busca {site}: {q}"
    raise ValueError("rota desconhecida")


def sem_whatsapp(*_):
    raise ValueError("escrever no WhatsApp nao esta disponivel no Linux")


base.plan = plan
base.wa_draft = base.wa_send = base.wa_cancel = sem_whatsapp

if __name__ == "__main__":
    # 127.0.0.1: ninguem da rede acessa, so este computador
    print(f"Ponte do Cozmo em http://127.0.0.1:{base.PORT}  (Ctrl+C para parar)", flush=True)
    try:
        ThreadingHTTPServer(("127.0.0.1", base.PORT), Ponte).serve_forever()
    except KeyboardInterrupt:
        print("\nPonte encerrada.")
