"use strict";
const APP_NOME = { task: 'Task Master', dev: 'DevKanban', agenda: 'Agenda' };
const liso = (t) => [...t.normalize('NFC')].map(c => c.length > 1 ? ' ' : c.normalize('NFD')[0].toLowerCase()[0]).join('');
const SEMANA = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function lerQuando(texto, agora = new Date()) {
    let orig = texto.normalize('NFC'), f = liso(orig);
    const tira = (r) => {
        const m = r.exec(f);
        if (!m)
            return null;
        orig = orig.slice(0, m.index) + ' ' + orig.slice(m.index + m[0].length);
        f = f.slice(0, m.index) + ' ' + f.slice(m.index + m[0].length);
        return m;
    };
    const antes = '(?:\\b(?:para|pra|pro|no|na|em|de|nesta|nesse|neste|essa|esse|proxim[oa]) )*(?:\\b(?:o|a|proxim[oa]) )?';
    let h = -1, min = 0;
    let m = tira(/(?:\b(?:para|pra) )?\b(?:as|a partir das|ate as) (\d{1,2})(?:(?::| ?h ?| e )(\d{2}))?(?: ?(?:horas?|hrs?|h))?(?: e (meia))?(?: d[ae] (manha|tarde|noite))?(?!\d|[:\/]\d| ?h\b)/)
        || tira(/\b(\d{1,2})(?::(\d{2})| ?h ?(\d{2})?\b)()(?: d[ae] (manha|tarde|noite))?/);
    if (m) {
        const tres = m.length === 6;
        h = +m[1];
        min = tres ? +(m[2] || m[3] || 0) : m[3] ? 30 : +(m[2] || 0);
        const parte = tres ? m[5] : m[4];
        if ((parte === 'tarde' || parte === 'noite') && h < 12)
            h += 12;
        if (h > 23 || min > 59)
            return null;
    }
    else if (tira(/(?:\b(?:ao|as) )?\bmeio[ -]dia\b/))
        h = 12;
    const dia = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
    let achou = true;
    const mais = (n) => dia.setDate(dia.getDate() + n);
    const data = (d, mes, ano) => {
        const x = new Date(ano ?? dia.getFullYear(), mes < 0 ? dia.getMonth() : mes, d);
        if (mes < 0) {
            if (x < dia || x.getDate() !== d)
                x.setFullYear(dia.getFullYear(), dia.getMonth() + 1, d);
        }
        else if (ano === undefined && x < dia)
            x.setFullYear(x.getFullYear() + 1, mes, d);
        if (x.getDate() !== d)
            return false;
        dia.setTime(x.getTime());
        return true;
    };
    if (tira(new RegExp(antes + '\\bdepois de amanha\\b')))
        mais(2);
    else if (tira(new RegExp(antes + '\\bamanha\\b')))
        mais(1);
    else if (tira(new RegExp(antes + '\\bhoje\\b')))
        mais(0);
    else if (m = tira(new RegExp(antes + '(?:\\bdia )?\\b(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}))?\\b'))) {
        if (+m[2] < 1 || +m[2] > 12 || !data(+m[1], +m[2] - 1, m[3] ? +m[3] : undefined))
            return null;
    }
    else if (m = tira(new RegExp(antes + '\\bdia (\\d{1,2}|primeiro)(?: de (' + MESES.join('|') + '))?\\b'))) {
        if (!data(m[1] === 'primeiro' ? 1 : +m[1], m[2] ? MESES.indexOf(m[2]) : -1))
            return null;
    }
    else if (m = tira(new RegExp(antes + '\\b(' + SEMANA.join('|') + ')(?:[ -]feira)?(?= *$| *,| +(?:de manha|a tarde|a noite)\\b)'))) {
        let n = (SEMANA.indexOf(m[1]) - dia.getDay() + 7) % 7;
        if (!n && h >= 0 && h * 60 + min <= agora.getHours() * 60 + agora.getMinutes() || !n && h < 0)
            n = 7;
        mais(n);
    }
    else
        achou = false;
    let resto = orig.replace(/\s+/g, ' ').trim();
    resto = resto.replace(/(?:[\s,.;:-]+|\s+(?:para|pra|no|na|em|de|as|às|e))+$/i, '').replace(/^[\s,.;:-]+/, '');
    if (!achou && h < 0)
        return { resto, quando: null, semHora: false };
    dia.setHours(h < 0 ? 9 : h, min, 0, 0);
    if (!achou && dia <= agora)
        dia.setDate(dia.getDate() + 1);
    return { resto, quando: dia, semHora: h < 0 };
}
function tarefaPedida(t, agora = new Date()) {
    let o = t.normalize('NFC').replace(/[.!]+$/, '').trim(), f = liso(o);
    const corta = (r) => { const m = r.exec(f); if (!m)
        return null; o = (o.slice(0, m.index) + ' ' + o.slice(m.index + m[0].length)).trim(); f = liso(o); return m; };
    corta(/^(?:(?:oi|ei|o) )?(?:ze,? )?(?:por favor,? )?(?:pode |quero que voce )?/);
    const v = corta(/^(agend(?:a|e|ar)|anot(?:a|e|ar)|cri(?:a|e|ar)|adicion(?:a|e|ar)|coloc(?:a|ar)|coloque|marc(?:a|ar)|marque|bota|poe|lanca)\b/);
    if (!v)
        return null;
    const item = corta(/^(?:uma? )?(?:nova? )?(?:tarefa|atividade|cartao|projeto)\b/);
    const app = corta(/(?:\b(?:no|na|em|para o|pro|do) )?\b(?:(?:app )?(?:t[ae][sc][ck]?o? ?m[ae]ster)|(?:de[vf]e? ?)?(?:k|c)am?n?ban)\b/);
    const naAgenda = !app && corta(/\b(?:na|em|pra|para a|a) (?:minha )?agenda\b/);
    const comp = corta(/^(?:um |o )?(?:compromisso|evento)\b/) || /\b(?:consulta|reuniao|exame|dentista|medic[oa])\b/.test(f);
    if (!item && !app && !naAgenda && !/^(?:agend|anot)/.test(v[1]) && !(comp && /^(?:marc|marq)/.test(v[1])))
        return null;
    if (!app && /^(?:um |o )?(?:alarme|despertador|timer|cronometro)\b/.test(f))
        return null;
    o = o.replace(/^[\s,:;-]+/, '').replace(/^(?:para mim|de|que|pra|para)\s+/i, '');
    const q = lerQuando(o, agora);
    if (!q)
        return 'nao entendi o dia ou a hora. Diga, por exemplo: sexta as 10 horas';
    if (q.resto.length < 2)
        return 'faltou dizer o nome da tarefa';
    const agenda = naAgenda || !app && !item && !/^anot/.test(v[1]);
    const p = { app: agenda ? 'agenda' : app && /ban\b/.test(app[0].toLowerCase()) || !app && /cartao|projeto/.test(item?.[0] || '') ? 'dev' : 'task',
        titulo: (q.resto[0].toUpperCase() + q.resto.slice(1)).slice(0, 200), quando: q.quando, semHora: q.semHora };
    return faltaNaAgenda(p, agora) || p;
}
function faltaNaAgenda(p, agora = new Date()) {
    if (p.app !== 'agenda')
        return '';
    if (!p.quando)
        return 'faltou o dia do compromisso. Diga, por exemplo: sexta as 10 horas';
    const fim = new Date(p.quando);
    if (p.semHora)
        fim.setHours(23, 59);
    return fim < agora ? 'esse dia ou hora ja passou' : '';
}
function quandoTexto(p) {
    const d = p.quando;
    if (!d)
        return '';
    return p.app === 'agenda' && p.semHora ? [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-') : d.toISOString();
}
function falaTarefa(p, onde) {
    if (p.app === 'agenda')
        return 'Salvo com sucesso na Agenda: ' + p.titulo + ', ' + p.quando.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }) +
            (p.semHora ? ', o dia todo' : ' as ' + p.quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })) + '.';
    return 'Salvo com sucesso no ' + APP_NOME[p.app] + (onde ? ', em ' + onde : '') + ': ' + p.titulo + (p.quando ? ', ' + p.quando.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }) +
        ' as ' + p.quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + (p.semHora ? ' (voce nao disse a hora)' : '') : '') + '.';
}
function aspPedido(t) {
    const f = t.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, '').replace(/ +/g, ' ').trim()
        .replace(/^(?:ze )?(?:por favor )?(?:pode )?/, '').replace(/(?: agora| por favor)+$/, '');
    const m = /^(.*?)\b(?:o |do )?(?:robo )?aspirador(?: robo)?\b(.*)$/.exec(f);
    if (!m)
        return null;
    const antes = m[1].trim(), depois = m[2].trim();
    if (/^(?:voltar |ir )?(?:para |pra |pro |na |no |a )(?:a |o )?(?:base|carregador|carregar)$/.test(depois))
        return /^(?:mand|coloc|bot|lev|volt|poe|recolh)\w*$/.test(antes) ? 'base' : null;
    if (/^mand(?:a|e|ar)$/.test(antes))
        return /^(?:limpar|aspirar)(?: a casa)?$/.test(depois) ? 'ligar' : null;
    if (/^como$/.test(antes) && /^esta$/.test(depois))
        return 'estado';
    if (depois && !(depois === 'esta' && antes === 'onde'))
        return null;
    return /^recolh(?:a|e|er)$/.test(antes) ? 'base'
        : /^(?:lig|inici|comec|acion)(?:a|ar|ue)$|^(?:inicie|comece|acione)$/.test(antes) ? 'ligar'
            : /^(?:para|pare|parar|pausa|pause|pausar|deslig(?:a|ue|ar))$/.test(antes) ? 'parar'
                : /^(?:cade|ach(?:a|e|ar)|encontr(?:a|e|ar)|apit(?:a|e|ar)|onde(?: esta)?)$/.test(antes) ? 'achar'
                    : antes === 'como esta' ? 'estado' : null;
}
const falaAsp = (c, r) => c === 'achar' ? 'Mandei o aspirador apitar.' : 'O aspirador esta ' + r.asp + (r.bateria === undefined ? '' : ', com ' + r.bateria + '% de bateria') + '.';
const MUSICAS = {
    parabens: [150, 'G4:.75 G4:.25 A4 G4 C5 B4:2 G4:.75 G4:.25 A4 G4 D5 C5:2 G4:.75 G4:.25 G5 E5 C5 B4 A4 F5:.75 F5:.25 E5 C5 D5 C5:2'],
    jingle_bells: [200, 'E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 E5 D5 D5 E5 D5:2 G5:2 E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 G5 G5 F5 D5 C5:4'],
    noite_feliz: [110, 'G4:1.5 A4:.5 G4 E4:3 G4:1.5 A4:.5 G4 E4:3 D5:2 D5 B4:3 C5:2 C5 G4:3 A4:2 A4 C5:1.5 B4:.5 A4 G4:1.5 A4:.5 G4 E4:3 D5:2 D5 F5:1.5 D5:.5 B4 C5:3 E5:3 C5:1.5 G4:.5 E4 G4:1.5 F4:.5 D4 C4:4'],
    ode_alegria: [150, 'E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 E5:1.5 D5:.5 D5:2 E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 D5:1.5 C5:.5 C5:2'],
    brilha_brilha: [140, 'C5 C5 G5 G5 A5 A5 G5:2 F5 F5 E5 E5 D5 D5 C5:2 G5 G5 F5 F5 E5 E5 D5:2 G5 G5 F5 F5 E5 E5 D5:2 C5 C5 G5 G5 A5 A5 G5:2 F5 F5 E5 E5 D5 D5 C5:2'],
    fur_elise: [320, 'E5 D#5 E5 D#5 E5 B4 D5 C5 A4:2 R C4 E4 A4 B4:2 R E4 G#4 B4 C5:2 R E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4:2 R C4 E4 A4 B4:2 R E4 C5 B4 A4:3']
};
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function notasParaHz(txt, bpm) {
    const beat = 60000 / Math.max(40, Math.min(400, Number(bpm) || 140)), out = [];
    for (const x of String(txt).trim().split(/[\s,|]+/)) {
        const m = /^(?:(R)|([A-G])([#b]?)([2-8]))(?::(\d*\.?\d+))?$/i.exec(x);
        if (!m)
            return '';
        const f = m[1] ? 0 : 440 * Math.pow(2, (SEMI[m[2].toUpperCase()] + (m[3] === '#' ? 1 : m[3] ? -1 : 0) + 12 * (+m[4] - 4) - 9) / 12);
        out.push(Math.round(f), Math.round(beat * (m[5] === undefined ? 1 : +m[5])));
    }
    return out.length > 320 ? '' : out.join(',');
}
const NOME_MUSICA = { parabens: 'Parabéns', jingle_bells: 'Jingle Bells', noite_feliz: 'Noite Feliz', ode_alegria: 'Ode à Alegria', brilha_brilha: 'Brilha Brilha Estrelinha', fur_elise: 'Für Elise' };
function musicaPedida(t) {
    const f = t.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').replace(/ +/g, ' ').trim()
        .replace(/^(?:(?:oi|ei|o) )?(?:ze )?(?:por favor )?(?:pode )?/, '').replace(/(?: no bipe?| no buzzer| no ze| pra mim| para mim| ai| ze| agora| por favor)+$/, '');
    if (/^(?:para|pare|parar|chega|desliga|desligue)(?: de)?(?: tocar)?(?: a| com a)? musica$/.test(f))
        return 'stop';
    const m = /^(?:toca|toque|tocar|quero ouvir)(?: (.+))?$/.exec(f);
    if (!m)
        return '';
    const x = (m[1] || '').replace(/^(?:a |uma |um |o )?(?:(?:musica|cancao|musiquinha)(?: |$))?(?:de |do |da )?/, '');
    const nomes = Object.keys(MUSICAS);
    if (!x || /^(?:qualquer|alguma|outra)/.test(x))
        return nomes[Math.floor(Math.random() * nomes.length)];
    const i = [/^parabens(?: pra voce| para voce| a voce)?$/, /^(?:jingle bells?|bate o sino)$/, /^noite feliz$/, /^(?:ode )?a? ?alegria$/, /^brilha brilha(?: estrelinha)?$/, /^(?:fur|for|pour|para) (?:elise|elisa)$/].findIndex(e => e.test(x));
    return i < 0 ? '?' : nomes[i];
}
const $ = (s) => document.querySelector(s);
const aviso = (t) => { $('#aviso').textContent = t; };
const txt = new TextEncoder(), ler = new TextDecoder();
let acesso = null, chave = null, ws = null, pronto = false, resto = new Uint8Array(0), espera = 2000;
const pend = new Map();
const HUMOR = ['neutro', 'feliz', 'triste', 'bravo', 'com sono', 'curioso', 'surpreso'];
function entender(t) {
    const mb = bombaTempo(t);
    if (mb)
        return { d: 'bomba', c: 'timer', v: String(mb) };
    const f = t.toLowerCase().normalize('NFD').replace(/[^a-z0-9: ]/g, '').trim();
    if (/^(para|pare|parar|desliga|desligue|desligar) o alarme$/.test(f))
        return { d: 'alarme', c: 'stop' };
    let x = /^(?:(?:coloca|coloque|marca|marque|inicia|poe|bota) )?(?:um )?(?:timer|cronometro) (?:de |para )?(\d{1,4}) minutos?$/.exec(f);
    if (x && +x[1])
        return { d: 'alarme', c: 'add', p: { s: String(+x[1] * 60) } };
    x = /^(?:me acord[ae]|(?:(?:coloca|coloque|marca|marque|poe|bota) )?(?:um |o )?(?:alarme|despertador)(?: para)?) (?:as )?(\d{1,2})(?:(?::|h| e )(\d{2}))?(?: ?(?:horas?|h))?$/.exec(f);
    if (x && +x[1] < 24 && +(x[2] || 0) < 60)
        return { d: 'alarme', c: 'add', p: { t: x[1].padStart(2, '0') + ':' + (x[2] || '00') } };
    const h = humorPedido(t);
    if (h >= 0)
        return { d: 'cara', c: String(h) };
    const p = t.toLowerCase().normalize('NFD').replace(/[^a-z0-9? ]/g, '').replace(/ +/g, ' ').trim()
        .replace(/^ze /, '').replace(/^por favor /, '').replace(/^pode /, '').replace(/ por favor$/, '').replace(/ agora$/, '');
    let m = /^(ligu?|acend|deslig|desligu|apag|apagu)(?:a|e|ar|er) (?:a |o )?(luz|ventilador|ar|ar condicionado|bomba|bomba da piscina)$/.exec(p);
    if (m)
        return { d: m[2].split(' ')[0], c: /^(des|ap)/.test(m[1]) ? 'desligar' : 'ligar' };
    m = /^(?:(?:coloca|coloque|poe|bota|deixa) )?o? ?ar (?:condicionado )?(?:em|no|para|pra|a) (\d\d)(?: graus)?$/.exec(p);
    return m && +m[1] >= 16 && +m[1] <= 30 ? { d: 'ar', c: 'temp', v: m[1] } : null;
}
function humorPedido(t) {
    const f = t.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').replace(/ +/g, ' ').trim();
    if (/^(?:ze )?(?:sorria|sorri|da um sorriso)(?: ze| agora| ai| por favor)*$/.test(f))
        return 1;
    const m = new RegExp('^(?:oi |ei |o |por favor )*(?:ze )?(?:pode |quero que voce |quero |quero o )?' +
        '(?:(?:ativ|lig|coloc|coloqu|bot|mud|entr|volt|test|mostr)(?:a|e|ar|ue) |poe |faz |faca )?(?:o |os |no |ao |em |para |pra )*' +
        '(?:modo|humor|fica|fique|ficar|faz|faca|fazer|cara|carinha|expressao|rosto|olhos?|olhar|normal$)' +
        '(?: (?:uma|um|a|o|ai|de|com|bem|muito|mais|no|em|modo|cara|carinha|expressao|rosto|olhos?|olhar|os|para|pra|humor|ze))* ?' +
        '(feliz|alegre|contente|triste|brav[oa]|zangad[oa]|irritad[oa]|sono|sonolent[oa]|curios[oa]|surpres[oa]|normal|neutr[oa])?(?:e?s)?' +
        '(?: agora| ai| ze| por favor| pra mim)*$').exec(f);
    if (!m || (!m[1] && !/normal$/.test(f)))
        return -1;
    const i = ['nor|neu', 'fel|ale|con', 'tri', 'bra|zan|irr', 'son', 'cur', 'sur'].findIndex(x => new RegExp('^(?:' + x + ')').test(m[1] || 'normal'));
    return i;
}
function bombaTempo(t) {
    const N = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, meia: .5 };
    const p = t.toLowerCase().normalize('NFD').replace(/[^a-z0-9? ]/g, '').replace(/ +/g, ' ').trim();
    const m = /(?:^| )(em|daqui a|daqui|apos|depois de|por(?: mais)?) (\d{1,3}|[a-z]+) ?(minutos?|min|horas?|h)(?= |$)/.exec(p);
    if (!m)
        return 0;
    const n = /\d/.test(m[2]) ? +m[2] : N[m[2]] || 0, resto = p.replace(m[0], '').trim().split(' ');
    const deixa = resto.some(x => /^deix/.test(x)) && resto.includes('ligada');
    if (!resto.includes('bomba') || !(/^por/.test(m[1]) ? deixa : deixa || resto.some(x => /^deslig/.test(x))) ||
        !resto.every(x => /^(ze|por|favor|pode|quero|agora|a|o|um|da|do|de|para|pra|que|ela|bomba|piscina|deslig(a|ar|ue|amento)|(agend|program|marc|coloc)(a|e|ar|ue)|agendamento|deix(a|e|ar)|ligada)$/.test(x)))
        return 0;
    return m[3][0] === 'h' ? n * 60 : n % 1 ? 0 : n;
}
const tempoTxt = (m) => m % 60 ? m + (m === 1 ? ' minuto' : ' minutos') : m / 60 + (m === 60 ? ' hora' : ' horas');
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
async function pedir(d, c, v = '', p) {
    if (!pronto || !acesso)
        return { erro: 'ainda sem conexao. Espere um instante' };
    const id = hex(crypto.getRandomValues(new Uint8Array(8)));
    const j = JSON.stringify({ t: Date.now(), id, d, c, v, p });
    const s = await assina('pede|' + j);
    return new Promise(ok => {
        const fim = setTimeout(() => {
            pend.delete(id);
            ok({ erro: 'o Zé nao respondeu. Veja se ele esta ligado' + (c === 'estado' || c === 'list' ? '' : ' e confira o aparelho antes de tentar de novo') });
        }, 25000);
        pend.set(id, r => { clearTimeout(fim); pend.delete(id); ok(r); });
        manda(pacote(0x30, junta(campo('ze/' + acesso.c + '/pede'), txt.encode(s + '.' + j))));
    });
}
async function chegou(m) {
    const j = m.slice(65);
    if (m.length > 4000 || m[64] !== '.' || await assina('resp|' + j) !== m.slice(0, 64))
        return;
    try {
        const r = JSON.parse(j);
        pend.get(r.id)?.(r);
    }
    catch (e) { }
}
const bombaTxt = (r) => r.bomba + (r.desliga ? ', desliga ' + r.desliga : '');
const FALA = {
    luz: r => 'A luz esta ' + (r.ligado ? 'acesa' : 'apagada') + '.',
    ventilador: r => 'O ventilador esta ' + (r.ligado ? 'ligado' : 'desligado') + '.',
    ar: (r, v) => 'Pronto, mandei o ar ' + (v ? 'para ' + v + ' graus' : r.pedido) + '.',
    bomba: r => r.cancelou ? 'Cancelei. A bomba nao vai mais desligar sozinha.' : 'A bomba esta ' + bombaTxt(r) + '.',
    aspirador: r => falaAsp(r.pedido, r)
};
function pintar(d, r) {
    if (d === 'luz' || d === 'ventilador') {
        const b = $('[data-liga=' + d + ']');
        b.classList.toggle('ligado', !!r.ligado);
        b.setAttribute('aria-pressed', String(!!r.ligado));
        b.querySelector('small').textContent = r.erro ? 'sem resposta' : d === 'luz' ? (r.ligado ? 'acesa' : 'apagada') : r.ligado ? 'ligado' : 'desligado';
    }
    if (d === 'aspirador' && (r.erro || r.asp))
        $('#e' + d).textContent = r.erro ? 'sem resposta' : r.asp + (r.bateria === undefined ? '' : ', ' + r.bateria + '%');
    if (d === 'bomba')
        $('#ebomba').textContent = r.erro ? 'sem resposta' : r.bomba ? bombaTxt(r) : '';
    if (d === 'ar')
        $('#ear').textContent = r.erro ? 'sem resposta' : r.ligado ? 'ligado, ' + r.temp + '\u00b0' : 'desligado';
}
let vendo = false;
async function atualizar() {
    if (vendo)
        return;
    vendo = true;
    await alarme('list');
    for (const d of ['luz', 'ventilador', 'bomba', 'ar', 'aspirador'])
        pintar(d, await pedir(d, 'estado'));
    vendo = false;
}
async function fazer(d, c, v = '') {
    aviso('...');
    const r = await pedir(d, c, v);
    aviso(r.erro ? 'Nao consegui: ' + r.erro : FALA[d]({ ...r, pedido: c }, v));
    if (!r.erro && d !== 'ar' && !r.cancelou)
        pintar(d, r);
    if (r.cancelou)
        pintar(d, await pedir(d, 'estado'));
    if (!r.erro && d === 'ar')
        pintar('ar', await pedir('ar', 'estado'));
}
const REPETE = { 0: '', 127: ' (todo dia)', 62: ' (seg a sex)', 65: ' (sab e dom)' };
async function alarme(c, p) {
    if (c !== 'list')
        aviso('...');
    const r = await pedir('alarme', c, '', p);
    if (r.lista) {
        $('#toca').hidden = !r.tocando;
        $('#lista').replaceChildren(...r.lista.map((x) => {
            const l = document.createElement('div'), t = document.createElement('span'), b = document.createElement('button');
            l.className = 'alarme';
            t.textContent = x.quando + (REPETE[x.dias] ?? ' (dias marcados)') + (x.txt ? ' - ' + x.txt : '');
            b.textContent = 'cancelar';
            b.onclick = () => alarme('del', { id: String(x.id) });
            l.append(t, b);
            return l;
        }));
        if (!r.lista.length)
            $('#lista').textContent = 'nenhum alarme marcado';
    }
    if (c === 'list')
        return;
    aviso(r.erro ? 'Nao consegui: ' + r.erro : c === 'del' ? 'Alarme cancelado.' : c === 'stop' ? (r.parou ? 'Alarme parado.' : 'Nenhum alarme esta tocando.') : 'Alarme marcado para ' + r.quando + '.');
}
$('#marcar').onclick = () => {
    const t = $('#hora').value;
    if (t)
        alarme('add', { t, r: $('#dias').value });
    else
        aviso('Escolha a hora do alarme.');
};
$('#timer').onclick = () => {
    const m = $('#min'), n = Math.round(+m.value);
    if (n > 0 && n <= 1440) {
        m.value = '';
        alarme('add', { s: String(n * 60) });
    }
    else
        aviso('Diga de 1 a 1440 minutos.');
};
$('#parar').onclick = () => alarme('stop');
$('#soneca').onclick = () => alarme('snooze');
setInterval(() => { if (pronto && !document.hidden && !vendo)
    alarme('list'); }, 20000);
async function tarefa(p) {
    const falta = faltaNaAgenda(p);
    if (falta) {
        aviso('Nao consegui: ' + falta);
        return false;
    }
    aviso('Salvando...');
    const r = await pedir(p.app, 'criar', '', { t: p.titulo, q: quandoTexto(p) });
    aviso(r.erro ? 'Nao consegui: ' + r.erro : falaTarefa(p, r.onde));
    return !r.erro;
}
$('#criar').onclick = async () => {
    const t = $('#titulo'), q = $('#quando'), b = $('#criar'), titulo = t.value.trim();
    if (!titulo) {
        aviso('Escreva o que fazer.');
        t.focus();
        return;
    }
    b.disabled = true;
    if (await tarefa({ app: $('#qualapp').value, titulo, quando: q.value ? new Date(q.value) : null, semHora: false })) {
        t.value = '';
        q.value = '';
    }
    b.disabled = false;
};
async function musica(c) {
    if (c === '?') {
        aviso('Essa eu nao sei. Aqui eu toco: ' + Object.values(NOME_MUSICA).join(', ') + '.');
        return;
    }
    aviso('...');
    const m = MUSICAS[c], r = await pedir('musica', m ? 'tocar' : 'stop', '', m ? { n: notasParaHz(m[1], m[0]) } : undefined);
    aviso(r.erro ? 'Nao consegui: ' + r.erro : m ? 'Tocando ' + NOME_MUSICA[c] + '.' : 'Parei a musica.');
}
const qm = $('#qualmusica');
for (const k in NOME_MUSICA)
    qm.add(new Option(NOME_MUSICA[k], k));
$('#tocar').onclick = () => musica(qm.value);
$('#pararm').onclick = () => musica('stop');
async function cara(m) { aviso('...'); const r = await pedir('cara', String(m)); aviso(r.erro ? 'Nao consegui: ' + r.erro : 'O Zé ficou ' + HUMOR[m] + '!'); }
let conf = null;
function pedido(d, c, v = '') {
    conf = null;
    $('#conf').hidden = true;
    if (d !== 'bomba' || c === 'cancelar')
        return fazer(d, c, v);
    conf = { c, v, em: Date.now() };
    $('#conf').hidden = false;
    aviso('Posso ' + (c === 'timer' ? 'programar a bomba da piscina para desligar em ' + tempoTxt(+v) : c + ' a bomba da piscina') + '?');
}
$('#sim').onclick = () => {
    const x = conf;
    conf = null;
    $('#conf').hidden = true;
    if (x && Date.now() - x.em < 60000)
        fazer('bomba', x.c, x.v);
    else
        aviso('Demorou demais. Peca de novo.');
};
$('#nao').onclick = () => { conf = null; $('#conf').hidden = true; aviso('Tudo bem, nao mexi na bomba.'); };
document.querySelectorAll('[data-liga]').forEach(b => b.onclick = async () => { b.disabled = true; await fazer(b.dataset.liga, 'alternar'); b.disabled = false; });
document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => pedido(b.dataset.d, b.dataset.c, b.dataset.v));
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
            const t = e.results[0][0].transcript, mu = musicaPedida(t), q = mu ? '' : aspPedido(t), k = mu || q ? null : tarefaPedida(t), p = mu || k || q ? null : entender(t);
            if (mu)
                musica(mu);
            else if (q)
                fazer('aspirador', q);
            else if (k)
                typeof k === 'string' ? aviso('Nao consegui: ' + k) : tarefa(k);
            else if (p)
                p.d === 'cara' ? cara(+p.c) : p.d === 'alarme' ? alarme(p.c, p.p) : pedido(p.d, p.c, p.v);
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
