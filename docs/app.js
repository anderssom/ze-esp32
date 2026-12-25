"use strict";
const $ = (s) => document.querySelector(s);
const aviso = (t) => { $('#aviso').textContent = t; };
const txt = new TextEncoder(), ler = new TextDecoder();
let acesso = null, chave = null, ws = null, pronto = false, resto = new Uint8Array(0), espera = 2000;
const pend = new Map();
function entender(t) {
    const p = t.toLowerCase().normalize('NFD').replace(/[^a-z0-9? ]/g, '').replace(/ +/g, ' ').trim()
        .replace(/^ze /, '').replace(/^por favor /, '').replace(/^pode /, '').replace(/ por favor$/, '').replace(/ agora$/, '');
    let m = /^(ligu?|acend|deslig|desligu|apag|apagu)(?:a|e|ar|er) (?:a |o )?(luz|ventilador|ar|ar condicionado|bomba|bomba da piscina)$/.exec(p);
    if (m)
        return { d: m[2].split(' ')[0], c: /^(des|ap)/.test(m[1]) ? 'desligar' : 'ligar' };
    m = /^(?:(?:coloca|coloque|poe|bota|deixa) )?o? ?ar (?:condicionado )?(?:em|no|para|pra|a) (\d\d)(?: graus)?$/.exec(p);
    return m && +m[1] >= 16 && +m[1] <= 30 ? { d: 'ar', c: 'temp', v: m[1] } : null;
}
function junta(...a) { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) {
    o.set(x, i);
    i += x.length;
} return o; }
function campo(s) { const b = txt.encode(s); return junta(new Uint8Array([b.length >> 8, b.length & 255]), b); }
function pacote(tipo, corpo) {
    const n = [];
    let x = corpo.length;
    do {
        let b = x % 128;
        x = x >> 7;
        if (x)
            b |= 128;
        n.push(b);
    } while (x);
    return junta(new Uint8Array([tipo, ...n]), corpo);
}
const manda = (p) => { if (ws && ws.readyState === 1)
    ws.send(p); };
function conectar() {
    if (!acesso || (ws && ws.readyState < 2))
        return;
    const a = acesso, w = ws = new WebSocket('wss://' + a.h + ':8084/mqtt', 'mqtt');
    w.binaryType = 'arraybuffer';
    resto = new Uint8Array(0);
    w.onopen = () => manda(pacote(0x10, junta(campo('MQTT'), new Uint8Array([4, 0xC2, 0, 60]), campo('app-' + hex(crypto.getRandomValues(new Uint8Array(8)))), campo(a.u), campo(a.s))));
    w.onmessage = e => {
        resto = junta(resto, new Uint8Array(e.data));
        for (;;) {
            let n = 0, i = 1, m = 1, b = 128;
            while (b & 128) {
                if (i >= resto.length)
                    return;
                b = resto[i++];
                n += (b & 127) * m;
                m *= 128;
            }
            if (resto.length < i + n)
                return;
            const tipo = resto[0], c = resto.slice(i, i + n);
            resto = resto.slice(i + n);
            if (tipo === 0x20) {
                if (c[1]) {
                    aviso('O mensageiro recusou o acesso. Libere este aparelho de novo, em casa.');
                    espera = 60000;
                    w.close();
                    return;
                }
                manda(pacote(0x82, junta(new Uint8Array([0, 1]), campo('ze/' + a.c + '/responde'), new Uint8Array([0]))));
            }
            else if (tipo === 0x90) {
                if (c[2] & 128) {
                    aviso('O mensageiro nao deixou ouvir o Zé.');
                    continue;
                }
                pronto = true;
                espera = 2000;
                aviso('conectado');
                atualizar();
            }
            else if ((tipo & 0xF0) === 0x30) {
                const t = (c[0] << 8) | c[1];
                chegou(ler.decode(c.slice(2 + t)));
            }
        }
    };
    w.onclose = () => {
        if (ws !== w)
            return;
        ws = null;
        if (pronto)
            aviso('conexao caiu, voltando...');
        pronto = false;
        setTimeout(() => { if (!document.hidden)
            conectar(); }, espera);
        espera = Math.min(60000, espera * 2);
    };
}
setInterval(() => { if (pronto)
    manda(pacote(0xC0, new Uint8Array(0))); }, 25000);
const hex = (b) => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const assina = async (s) => hex(new Uint8Array(await crypto.subtle.sign('HMAC', chave, txt.encode(s))));
async function pedir(d, c, v = '') {
    if (!pronto || !acesso)
        return { erro: 'ainda sem conexao. Espere um instante' };
    const id = hex(crypto.getRandomValues(new Uint8Array(8)));
    const j = JSON.stringify({ t: Date.now(), id, d, c, v });
    const s = await assina('pede|' + j);
    return new Promise(ok => {
        const fim = setTimeout(() => {
            pend.delete(id);
            ok({ erro: 'o Zé nao respondeu. Veja se ele esta ligado' + (c === 'estado' ? '' : ' e confira o aparelho antes de tentar de novo') });
        }, 25000);
        pend.set(id, r => { clearTimeout(fim); pend.delete(id); ok(r); });
        manda(pacote(0x30, junta(campo('ze/' + acesso.c + '/pede'), txt.encode(s + '.' + j))));
    });
}
async function chegou(m) {
    const j = m.slice(65);
    if (m.length > 2000 || m[64] !== '.' || await assina('resp|' + j) !== m.slice(0, 64))
        return;
    try {
        const r = JSON.parse(j);
        pend.get(r.id)?.(r);
    }
    catch (e) { }
}
const FALA = {
    luz: r => 'A luz esta ' + (r.ligado ? 'acesa' : 'apagada') + '.',
    ventilador: r => 'O ventilador esta ' + (r.ligado ? 'ligado' : 'desligado') + '.',
    ar: (r, v) => 'Pronto, mandei o ar ' + (v ? 'para ' + v + ' graus' : r.pedido) + '.',
    bomba: r => 'A bomba esta ' + r.bomba + '.'
};
function pintar(d, r) {
    if (d === 'luz' || d === 'ventilador') {
        const b = $('[data-liga=' + d + ']');
        b.classList.toggle('ligado', !!r.ligado);
        b.setAttribute('aria-pressed', String(!!r.ligado));
        b.querySelector('small').textContent = r.erro ? 'sem resposta' : d === 'luz' ? (r.ligado ? 'acesa' : 'apagada') : r.ligado ? 'ligado' : 'desligado';
    }
    if (d === 'bomba')
        $('#ebomba').textContent = r.erro ? 'sem resposta' : r.bomba || '';
    if (d === 'ar')
        $('#ear').textContent = r.erro ? 'sem resposta' : r.ligado ? 'ligado, ' + r.temp + '\u00b0' : 'desligado';
}
let vendo = false;
async function atualizar() {
    if (vendo)
        return;
    vendo = true;
    for (const d of ['luz', 'ventilador', 'bomba', 'ar'])
        pintar(d, await pedir(d, 'estado'));
    vendo = false;
}
async function fazer(d, c, v = '') {
    aviso('...');
    const r = await pedir(d, c, v);
    aviso(r.erro ? 'Nao consegui: ' + r.erro : FALA[d]({ ...r, pedido: c }, v));
    if (!r.erro && d !== 'ar')
        pintar(d, r);
    if (!r.erro && d === 'ar')
        pintar('ar', await pedir('ar', 'estado'));
}
let conf = null;
function pedido(d, c, v = '') {
    conf = null;
    $('#conf').hidden = true;
    if (d !== 'bomba')
        return fazer(d, c, v);
    conf = { c, em: Date.now() };
    $('#conf').hidden = false;
    aviso('Posso ' + c + ' a bomba da piscina?');
}
$('#sim').onclick = () => {
    const x = conf;
    conf = null;
    $('#conf').hidden = true;
    if (x && Date.now() - x.em < 60000)
        fazer('bomba', x.c);
    else
        aviso('Demorou demais. Peca de novo.');
};
$('#nao').onclick = () => { conf = null; $('#conf').hidden = true; aviso('Tudo bem, nao mexi na bomba.'); };
document.querySelectorAll('[data-liga]').forEach(b => b.onclick = async () => { b.disabled = true; await fazer(b.dataset.liga, 'alternar'); b.disabled = false; });
document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => pedido(b.dataset.d, b.dataset.c));
const temp = $('#temp');
for (let g = 16; g <= 30; g++)
    temp.add(new Option(g + '\u00b0', String(g)));
temp.onchange = () => { const g = temp.value; temp.value = ''; if (g)
    pedido('ar', 'temp', g); };
$('#ver').onclick = atualizar;
$('#esquecer').onclick = () => { localStorage.removeItem('ze-acesso'); location.reload(); };
const Voz = window.SpeechRecognition || window.webkitSpeechRecognition;
if (Voz) {
    $('#falar').hidden = false;
    $('#falar').onclick = () => {
        const r = new Voz();
        r.lang = 'pt-BR';
        aviso('ouvindo...');
        r.onresult = (e) => {
            const t = e.results[0][0].transcript, p = entender(t);
            if (p)
                pedido(p.d, p.c, p.v);
            else
                aviso('Ouvi "' + t + '". Diga, por exemplo: acende a luz.');
        };
        r.onerror = () => aviso('nao consegui ouvir');
        r.start();
    };
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) {
    espera = 2000;
    if (pronto)
        atualizar();
    else
        conectar();
} });
(async () => {
    if (location.hash.length > 20) {
        try {
            const a = JSON.parse(atob(location.hash.slice(1).replace(/-/g, '+').replace(/_/g, '/')));
            if (/^[a-z0-9.-]+\.emqxsl\.com$/.test(a.h) && /^[0-9a-f]{64}$/.test(a.k) && a.u && a.s && /^[0-9a-f]+$/.test(a.c))
                localStorage.setItem('ze-acesso', JSON.stringify(a));
        }
        catch (e) { }
        history.replaceState(null, '', location.pathname);
    }
    try {
        acesso = JSON.parse(localStorage.getItem('ze-acesso') || 'null');
    }
    catch (e) { }
    if (!acesso) {
        aviso('Falta liberar este aparelho');
        $('#parear').hidden = false;
        return;
    }
    chave = await crypto.subtle.importKey('raw', txt.encode(acesso.k), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    $('#painel').hidden = false;
    conectar();
})();
