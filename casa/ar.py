#!/usr/bin/env python3
"""Controla o ar-condicionado ja configurado no Smart Life, pela nuvem da Tuya.
   ar.py configurar     guarda o Access ID e o Access Secret (uma vez so)
   ar.py estado         mostra como o app acha que o ar esta
   ar.py ligar          ar.py desligar          ar.py temp 23
   ar.py bomba estado   ar.py bomba ligar       ar.py bomba desligar   (bomba da piscina; aqui NAO pede confirmacao)"""
import getpass, json, os, pathlib, subprocess, sys, time
import tinytuya

PASTA = pathlib.Path(__file__).resolve().parent
CHAVES = PASTA / "chaves_tuya.json"
APARELHOS = json.loads((PASTA / "devices.json").read_text())
HUB = next(d["id"] for d in APARELHOS if d["category"] == "wnykq")         # controle Philbra
BOMBA = os.environ.get("ZE_BOMBA", "pcina")   # nome do interruptor da bomba no Smart Life
AR = next(d["id"] for d in APARELHOS if d["category"] == "infrared_ac")    # "Ar"

def nuvem(c):
    return tinytuya.Cloud(apiRegion=c["regiao"], apiKey=c["id"], apiSecret=c["segredo"], apiDeviceID=HUB)

def janela(aviso):
    r = subprocess.run(["zenity", "--forms", "--title=Chaves da Tuya para o Ze", "--width=460", f"--text={aviso}",
                        "--separator=\n", "--add-entry=Access ID", "--add-password=Access Secret"],
                       capture_output=True, text=True)
    if r.returncode: sys.exit("janela fechada")
    a, b = (r.stdout.split("\n") + ["", ""])[:2]
    return {"id": a.strip(), "segredo": b.strip()}

def configurar(c=None):
    c = c or {"id": input("Cole o Access ID e aperte Enter: ").strip(),
              "segredo": getpass.getpass("Cole o Access Secret e aperte Enter (nao aparece nada): ").strip()}
    erro = "faltou uma das chaves"
    for c["regiao"] in ("us", "us-e", "eu", "eu-w") if c["id"] and c["segredo"] else ():
        n = nuvem(c)
        r = n.error or n.cloudrequest(f"/v1.0/devices/{HUB}")
        if r.get("success"):
            fd = os.open(CHAVES, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)   # so voce le
            with os.fdopen(fd, "w") as f: json.dump(c, f)
            print("PRONTO! Chaves guardadas."); return
        erro = str(r.get("Payload") or r.get("msg") or r).replace(c["id"], "***").replace(c["segredo"], "***")
    sys.exit(f"Nao deu: {erro[:200]}")

def pedir(url, corpo=None):
    if not CHAVES.exists():
        sys.exit("Falta configurar. Rode: ar.py configurar")
    n = nuvem(json.loads(CHAVES.read_text()))
    r = n.error or n.cloudrequest(url, post=corpo)
    if not r.get("success"):
        sys.exit(f"A Tuya recusou: {r.get('code', '')} {r.get('msg') or r.get('Payload') or r}"[:250])
    return r.get("result")

def comando(codigo, valor):
    return pedir(f"/v2.0/infrareds/{HUB}/air-conditioners/{AR}/command", {"code": codigo, "value": valor})

def bomba(acao):
    """Liga, desliga ou consulta a bomba da piscina e devolve o que o interruptor informa."""
    d = "/v1.0/iot-03/devices/" + next(x["id"] for x in APARELHOS if x["name"] == BOMBA)
    if not pedir(d).get("online"):
        sys.exit("o interruptor da bomba esta sem internet")
    def ligada(): return next(x["value"] for x in pedir(d + "/status") if x["code"] == "switch_1")
    if acao != "estado":
        quero = acao == "ligar"
        pedir(d + "/commands", {"commands": [{"code": "switch_1", "value": quero}]})
        for _ in range(4):                # confere se o interruptor obedeceu mesmo
            time.sleep(1)
            if ligada() == quero: break
        else: sys.exit("mandei o comando, mas o interruptor nao confirmou. Confira a bomba")
    return {"ok": True, "bomba": "ligada" if ligada() else "desligada"}

a = sys.argv[1:]
if a == ["configurar"]: configurar()
elif a == ["janela"]:                     # repete ate dar certo ou a pessoa fechar
    aviso = "Cole as duas chaves da aba Overview do projeto:"
    while True:
        try: configurar(janela(aviso)); break
        except SystemExit as e:
            if e.code == "janela fechada": raise
            aviso = f"{e.code}\nConfira e tente de novo:".replace("<", "").replace("&", "e")
    subprocess.run(["zenity", "--info", "--title=Ze", "--text=Deu certo! Avise o Claude: pronto"])
elif a == ["estado"]: print(pedir(f"/v2.0/infrareds/{HUB}/remotes/{AR}/ac/status"))
elif a == ["ligar"]: print("ligar ->", comando("power", 1))
elif a == ["desligar"]: print("desligar ->", comando("power", 0))
elif len(a) == 2 and a[0] == "temp" and a[1].isdigit() and 16 <= int(a[1]) <= 30: print("temp ->", comando("temp", int(a[1])))
elif len(a) == 2 and a[0] == "bomba" and a[1] in ("estado", "ligar", "desligar"): print(json.dumps(bomba(a[1])))
else: sys.exit(__doc__)
