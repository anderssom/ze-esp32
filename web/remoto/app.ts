// Pagina para usar o Zé fora de casa. Nao guarda segredo nenhum aqui: tudo chega pelo link que o proprio Zé gera.
// Cada pedido vai assinado (HMAC-SHA256) e com a hora; o Zé recusa os velhos, repetidos ou de outra pessoa.
interface Acesso{h:string;u:string;s:string;k:string;c:string}
type R={erro?:string;ligado?:boolean;temp?:number;bomba?:string;[k:string]:any};
const $=<T extends HTMLElement=HTMLButtonElement>(s:string)=>document.querySelector(s) as T;
const aviso=(t:string)=>{$('#aviso').textContent=t};
const txt=new TextEncoder(),ler=new TextDecoder();
let acesso:Acesso|null=null,chave:CryptoKey|null=null,ws:WebSocket|null=null,pronto=false,resto=new Uint8Array(0),espera=2000;
const pend=new Map<string,(r:R)=>void>();

// ---- entender o que a pessoa pediu (voz) ----
const HUMOR=['neutro','feliz','triste','bravo','com sono','curioso','surpreso'];
function entender(t:string):{d:string;c:string;v?:string;p?:Record<string,string>}|null{   // a frase inteira tem que ser o pedido
  const mb=bombaTempo(t);if(mb)return {d:'bomba',c:'timer',v:String(mb)};
  const f=t.toLowerCase().normalize('NFD').replace(/[^a-z0-9: ]/g,'').trim();
  if(/^(para|pare|parar|desliga|desligue|desligar) o alarme$/.test(f))return {d:'alarme',c:'stop'};
  let x=/^(?:(?:coloca|coloque|marca|marque|inicia|poe|bota) )?(?:um )?(?:timer|cronometro) (?:de |para )?(\d{1,4}) minutos?$/.exec(f);
  if(x&&+x[1])return {d:'alarme',c:'add',p:{s:String(+x[1]*60)}};
  x=/^(?:me acord[ae]|(?:(?:coloca|coloque|marca|marque|poe|bota) )?(?:um |o )?(?:alarme|despertador)(?: para)?) (?:as )?(\d{1,2})(?:(?::|h| e )(\d{2}))?(?: ?(?:horas?|h))?$/.exec(f);
  if(x&&+x[1]<24&&+(x[2]||0)<60)return {d:'alarme',c:'add',p:{t:x[1].padStart(2,'0')+':'+(x[2]||'00')}};
  const h=humorPedido(t);if(h>=0)return {d:'cara',c:String(h)};
  const p=t.toLowerCase().normalize('NFD').replace(/[^a-z0-9? ]/g,'').replace(/ +/g,' ').trim()
    .replace(/^ze /,'').replace(/^por favor /,'').replace(/^pode /,'').replace(/ por favor$/,'').replace(/ agora$/,'');
  let m=/^(ligu?|acend|deslig|desligu|apag|apagu)(?:a|e|ar|er) (?:a |o )?(luz|ventilador|ar|ar condicionado|bomba|bomba da piscina)$/.exec(p);
  if(m)return {d:m[2].split(' ')[0],c:/^(des|ap)/.test(m[1])?'desligar':'ligar'};
  m=/^(?:(?:coloca|coloque|poe|bota|deixa) )?o? ?ar (?:condicionado )?(?:em|no|para|pra|a) (\d\d)(?: graus)?$/.exec(p);
  return m&&+m[1]>=16&&+m[1]<=30?{d:'ar',c:'temp',v:m[1]}:null;
}

// "modo feliz", "fica bravo", "faz cara de triste": devolve o numero do humor, ou -1. A frase inteira tem que ser o pedido
function humorPedido(t:string):number{
  const f=t.toLowerCase().normalize('NFD').replace(/[^a-z ]/g,'').replace(/ +/g,' ').trim();
  if(/^(?:ze )?(?:sorria|sorri|da um sorriso)(?: ze| agora| ai| por favor)*$/.test(f))return 1;
  const m=new RegExp('^(?:oi |ei |o |por favor )*(?:ze )?(?:pode |quero que voce |quero |quero o )?'+
    '(?:(?:ativ|lig|coloc|coloqu|bot|mud|entr|volt|test|mostr)(?:a|e|ar|ue) |poe |faz |faca )?(?:o |os |no |ao |em |para |pra )*'+
    '(?:modo|humor|fica|fique|ficar|faz|faca|fazer|cara|carinha|expressao|rosto|olhos?|olhar|normal$)'+
    '(?: (?:uma|um|a|o|ai|de|com|bem|muito|mais|no|em|modo|cara|carinha|expressao|rosto|olhos?|olhar|os|para|pra|humor|ze))* ?'+
    '(feliz|alegre|contente|triste|brav[oa]|zangad[oa]|irritad[oa]|sono|sonolent[oa]|curios[oa]|surpres[oa]|normal|neutr[oa])?(?:e?s)?'+
    '(?: agora| ai| ze| por favor| pra mim)*$').exec(f);
  if(!m||(!m[1]&&!/normal$/.test(f)))return -1;
  const i=['nor|neu','fel|ale|con','tri','bra|zan|irr','son','cur','sur'].findIndex(x=>new RegExp('^(?:'+x+')').test(m[1]||'normal'));
  return i;
}

function bombaTempo(t:string):number{                 // 'desliga a bomba em 6 horas' -> 360 minutos; 0 se nao for isso
  const N:Record<string,number>={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,onze:11,doze:12,quinze:15,vinte:20,trinta:30,quarenta:40,cinquenta:50,meia:.5};
  const p=t.toLowerCase().normalize('NFD').replace(/[^a-z0-9? ]/g,'').replace(/ +/g,' ').trim();
  const m=/(?:^| )(em|daqui a|daqui|apos|depois de|por(?: mais)?) (\d{1,3}|[a-z]+) ?(minutos?|min|horas?|h)(?= |$)/.exec(p);
  if(!m)return 0;
  const n=/\d/.test(m[2])?+m[2]:N[m[2]]||0,resto=p.replace(m[0],'').trim().split(' ');   // o que sobra so pode ser o pedido, sem 'nao' nem 'liga'
  const deixa=resto.some(x=>/^deix/.test(x))&&resto.includes('ligada');        // 'deixa a bomba ligada por 3 horas'
  if(!resto.includes('bomba')||!(/^por/.test(m[1])?deixa:deixa||resto.some(x=>/^deslig/.test(x)))||
    !resto.every(x=>/^(ze|por|favor|pode|quero|agora|a|o|um|da|do|de|para|pra|que|ela|bomba|piscina|deslig(a|ar|ue|amento)|(agend|program|marc|coloc)(a|e|ar|ue)|agendamento|deix(a|e|ar)|ligada)$/.test(x)))return 0;
  return m[3][0]==='h'?n*60:n%1?0:n;
}
const tempoTxt=(m:number)=>m%60?m+(m===1?' minuto':' minutos'):m/60+(m===60?' hora':' horas');

// ---- MQTT 3.1.1 por WebSocket: so o necessario (conectar, assinar, publicar, ping) ----
function junta(...a:Uint8Array[]){const o=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let i=0;for(const x of a){o.set(x,i);i+=x.length}return o}
function campo(s:string){const b=txt.encode(s);return junta(new Uint8Array([b.length>>8,b.length&255]),b)}
function pacote(tipo:number,corpo:Uint8Array){
  const n:number[]=[];let x=corpo.length;
  do{let b=x%128;x=x>>7;if(x)b|=128;n.push(b)}while(x);
  return junta(new Uint8Array([tipo,...n]),corpo);
}
const manda=(p:Uint8Array)=>{if(ws&&ws.readyState===1)ws.send(p as Uint8Array<ArrayBuffer>)};
function conectar(){
  if(!acesso||(ws&&ws.readyState<2))return;
  const a=acesso,w=ws=new WebSocket('wss://'+a.h+':8084/mqtt','mqtt');
  w.binaryType='arraybuffer';resto=new Uint8Array(0);
  w.onopen=()=>manda(pacote(0x10,junta(campo('MQTT'),new Uint8Array([4,0xC2,0,60]),
    campo('app-'+hex(crypto.getRandomValues(new Uint8Array(8)))),campo(a.u),campo(a.s))));
  w.onmessage=e=>{
    resto=junta(resto,new Uint8Array(e.data));
    for(;;){                                              // pode vir pela metade, ou varios juntos
      let n=0,i=1,m=1,b=128;
      while(b&128){if(i>=resto.length)return;b=resto[i++];n+=(b&127)*m;m*=128}
      if(resto.length<i+n)return;
      const tipo=resto[0],c=resto.slice(i,i+n);resto=resto.slice(i+n);
      if(tipo===0x20){
        if(c[1]){aviso('O mensageiro recusou o acesso. Libere este aparelho de novo, em casa.');espera=60000;w.close();return}
        manda(pacote(0x82,junta(new Uint8Array([0,1]),campo('ze/'+a.c+'/responde'),new Uint8Array([0]))));
      }else if(tipo===0x90){
        if(c[2]&128){aviso('O mensageiro nao deixou ouvir o Zé.');continue}
        pronto=true;espera=2000;aviso('conectado');atualizar();
      }else if((tipo&0xF0)===0x30){
        const t=(c[0]<<8)|c[1];chegou(ler.decode(c.slice(2+t)));
      }
    }
  };
  w.onclose=()=>{if(ws!==w)return;ws=null;if(pronto)aviso('conexao caiu, voltando...');pronto=false;
    setTimeout(()=>{if(!document.hidden)conectar()},espera);espera=Math.min(60000,espera*2)};
}
setInterval(()=>{if(pronto)manda(pacote(0xC0,new Uint8Array(0)))},25000);

// ---- pedidos assinados ----
const hex=(b:Uint8Array)=>[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
const assina=async(s:string)=>hex(new Uint8Array(await crypto.subtle.sign('HMAC',chave!,txt.encode(s))));
async function pedir(d:string,c:string,v='',p?:Record<string,string>):Promise<R>{
  if(!pronto||!acesso)return {erro:'ainda sem conexao. Espere um instante'};
  const id=hex(crypto.getRandomValues(new Uint8Array(8)));
  const j=JSON.stringify({t:Date.now(),id,d,c,v,p});
  const s=await assina('pede|'+j);
  return new Promise(ok=>{
    const fim=setTimeout(()=>{pend.delete(id);
      ok({erro:'o Zé nao respondeu. Veja se ele esta ligado'+(c==='estado'||c==='list'?'':' e confira o aparelho antes de tentar de novo')})},25000);
    pend.set(id,r=>{clearTimeout(fim);pend.delete(id);ok(r)});
    manda(pacote(0x30,junta(campo('ze/'+acesso!.c+'/pede'),txt.encode(s+'.'+j))));
  });
}
async function chegou(m:string){
  const j=m.slice(65);
  if(m.length>4000||m[64]!=='.'||await assina('resp|'+j)!==m.slice(0,64))return;   // nao veio do Zé
  try{const r=JSON.parse(j);pend.get(r.id)?.(r)}catch(e){}
}

// ---- tela ----
const bombaTxt=(r:R)=>r.bomba+(r.desliga?', desliga '+r.desliga:'');
const FALA:Record<string,(r:R,v:string)=>string>={
  luz:r=>'A luz esta '+(r.ligado?'acesa':'apagada')+'.',
  ventilador:r=>'O ventilador esta '+(r.ligado?'ligado':'desligado')+'.',
  ar:(r,v)=>'Pronto, mandei o ar '+(v?'para '+v+' graus':r.pedido)+'.',
  bomba:r=>r.cancelou?'Cancelei. A bomba nao vai mais desligar sozinha.':'A bomba esta '+bombaTxt(r)+'.',
  aspirador:r=>falaAsp(r.pedido,r)};
function pintar(d:string,r:R){
  if(d==='luz'||d==='ventilador'){
    const b=$('[data-liga='+d+']');b.classList.toggle('ligado',!!r.ligado);b.setAttribute('aria-pressed',String(!!r.ligado));
    b.querySelector('small')!.textContent=r.erro?'sem resposta':d==='luz'?(r.ligado?'acesa':'apagada'):r.ligado?'ligado':'desligado';
  }
  if(d==='aspirador'&&(r.erro||r.asp))$('#e'+d).textContent=r.erro?'sem resposta':r.asp+(r.bateria===undefined?'':', '+r.bateria+'%');
  if(d==='bomba')$('#ebomba').textContent=r.erro?'sem resposta':r.bomba?bombaTxt(r):'';
  if(d==='ar')$('#ear').textContent=r.erro?'sem resposta':r.ligado?'ligado, '+r.temp+'\u00b0':'desligado';
}
let vendo=false;
async function atualizar(){
  if(vendo)return;vendo=true;
  await alarme('list');
  for(const d of ['luz','ventilador','bomba','ar','aspirador'])pintar(d,await pedir(d,'estado'));   // um de cada vez: o Zé faz em fila
  vendo=false;
}
async function fazer(d:string,c:string,v=''){
  aviso('...');
  const r=await pedir(d,c,v);
  aviso(r.erro?'Nao consegui: '+r.erro:FALA[d]({...r,pedido:c},v));
  if(!r.erro&&d!=='ar'&&!r.cancelou)pintar(d,r);
  if(r.cancelou)pintar(d,await pedir(d,'estado'));
  if(!r.erro&&d==='ar')pintar('ar',await pedir('ar','estado'));
}
// ---- alarmes ----
const REPETE:Record<number,string>={0:'',127:' (todo dia)',62:' (seg a sex)',65:' (sab e dom)'};
async function alarme(c:string,p?:Record<string,string>){
  if(c!=='list')aviso('...');
  const r=await pedir('alarme',c,'',p);
  if(r.lista){
    $('#toca').hidden=!r.tocando;
    $('#lista').replaceChildren(...r.lista.map((x:any)=>{
      const l=document.createElement('div'),t=document.createElement('span'),b=document.createElement('button');
      l.className='alarme';t.textContent=x.quando+(REPETE[x.dias]??' (dias marcados)')+(x.txt?' - '+x.txt:'');
      b.textContent='cancelar';b.onclick=()=>alarme('del',{id:String(x.id)});l.append(t,b);return l}));
    if(!r.lista.length)$('#lista').textContent='nenhum alarme marcado';
  }
  if(c==='list')return;
  aviso(r.erro?'Nao consegui: '+r.erro:c==='del'?'Alarme cancelado.':c==='stop'?(r.parou?'Alarme parado.':'Nenhum alarme esta tocando.'):'Alarme marcado para '+r.quando+'.');
}
$('#marcar').onclick=()=>{const t=$<HTMLInputElement>('#hora').value;
  if(t)alarme('add',{t,r:$<HTMLSelectElement>('#dias').value});else aviso('Escolha a hora do alarme.')};
$('#timer').onclick=()=>{const m=$<HTMLInputElement>('#min'),n=Math.round(+m.value);
  if(n>0&&n<=1440){m.value='';alarme('add',{s:String(n*60)})}else aviso('Diga de 1 a 1440 minutos.')};
$('#parar').onclick=()=>alarme('stop');
$('#soneca').onclick=()=>alarme('snooze');
setInterval(()=>{if(pronto&&!document.hidden&&!vendo)alarme('list')},20000);   // para mostrar o botao de parar quando tocar

async function tarefa(p:Pedido){
  const falta=faltaNaAgenda(p);if(falta){aviso('Nao consegui: '+falta);return false}
  aviso('Salvando...');
  const r=await pedir(p.app,'criar','',{t:p.titulo,q:quandoTexto(p)});
  aviso(r.erro?'Nao consegui: '+r.erro:falaTarefa(p,r.onde));
  return !r.erro;
}
$('#criar').onclick=async()=>{
  const t=$<HTMLInputElement>('#titulo'),q=$<HTMLInputElement>('#quando'),b=$('#criar'),titulo=t.value.trim();
  if(!titulo){aviso('Escreva o que fazer.');t.focus();return}
  b.disabled=true;                                        // um toque a mais criaria duas
  if(await tarefa({app:$<HTMLSelectElement>('#qualapp').value as Pedido['app'],titulo,quando:q.value?new Date(q.value):null,semHora:false})){t.value='';q.value=''}
  b.disabled=false;
};
async function musica(c:string){
  if(c==='?'){aviso('Essa eu nao sei. Aqui eu toco: '+Object.values(NOME_MUSICA).join(', ')+'.');return}
  aviso('...');
  const m=MUSICAS[c],r=await pedir('musica',m?'tocar':'stop','',m?{n:notasParaHz(m[1],m[0])}:undefined);
  aviso(r.erro?'Nao consegui: '+r.erro:m?'Tocando '+NOME_MUSICA[c]+'.':'Parei a musica.');
}
const qm=$<HTMLSelectElement>('#qualmusica');
for(const k in NOME_MUSICA)qm.add(new Option(NOME_MUSICA[k],k));
$('#tocar').onclick=()=>musica(qm.value);
$('#pararm').onclick=()=>musica('stop');
async function cara(m:number){aviso('...');const r=await pedir('cara',String(m));aviso(r.erro?'Nao consegui: '+r.erro:'O Zé ficou '+HUMOR[m]+'!')}
let conf:{c:string;v:string;em:number}|null=null;
function pedido(d:string,c:string,v=''){                  // a bomba so mexe depois do SIM, em ate 1 minuto
  conf=null;$('#conf').hidden=true;
  if(d!=='bomba'||c==='cancelar')return fazer(d,c,v);
  conf={c,v,em:Date.now()};$('#conf').hidden=false;aviso('Posso '+(c==='timer'?'programar a bomba da piscina para desligar em '+tempoTxt(+v):c+' a bomba da piscina')+'?');
}
$('#sim').onclick=()=>{const x=conf;conf=null;$('#conf').hidden=true;
  if(x&&Date.now()-x.em<60000)fazer('bomba',x.c,x.v);else aviso('Demorou demais. Peca de novo.')};
$('#nao').onclick=()=>{conf=null;$('#conf').hidden=true;aviso('Tudo bem, nao mexi na bomba.')};
document.querySelectorAll<HTMLButtonElement>('[data-liga]').forEach(b=>b.onclick=async()=>{b.disabled=true;await fazer(b.dataset.liga!,'alternar');b.disabled=false});
document.querySelectorAll<HTMLElement>('[data-d]').forEach(b=>b.onclick=()=>pedido(b.dataset.d!,b.dataset.c!,b.dataset.v));
const temp=$<HTMLSelectElement>('#temp');
for(let g=16;g<=30;g++)temp.add(new Option(g+'\u00b0',String(g)));
temp.onchange=()=>{const g=temp.value;temp.value='';if(g)pedido('ar','temp',g)};
$('#ver').onclick=atualizar;
$('#esquecer').onclick=()=>{localStorage.removeItem('ze-acesso');location.reload()};
const Voz=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;
if(Voz){
  $('#falar').hidden=false;
  $('#falar').onclick=()=>{
    const r=new Voz();r.lang='pt-BR';aviso('ouvindo...');
    r.onresult=(e:any)=>{const t=e.results[0][0].transcript as string,mu=musicaPedida(t),q=mu?'':aspPedido(t),k=mu||q?null:tarefaPedida(t),p=mu||k||q?null:entender(t);
      if(mu)musica(mu);else if(q)fazer('aspirador',q);else if(k)typeof k==='string'?aviso('Nao consegui: '+k):tarefa(k);else if(p)p.d==='cara'?cara(+p.c):p.d==='alarme'?alarme(p.c,p.p):pedido(p.d,p.c,p.v);else aviso('Ouvi "'+t+'". Diga, por exemplo: acende a luz.')};
    r.onerror=()=>aviso('nao consegui ouvir');r.start();
  };
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){espera=2000;if(pronto)atualizar();else conectar()}});

(async()=>{
  if(location.hash.length>20){                            // chegou pelo link do Zé: guarda e tira da barra de endereco
    try{const a=JSON.parse(atob(location.hash.slice(1).replace(/-/g,'+').replace(/_/g,'/')));
      if(/^[a-z0-9.-]+\.emqxsl\.com$/.test(a.h)&&/^[0-9a-f]{64}$/.test(a.k)&&a.u&&a.s&&/^[0-9a-f]+$/.test(a.c))localStorage.setItem('ze-acesso',JSON.stringify(a));
    }catch(e){}
    history.replaceState(null,'',location.pathname);
  }
  try{acesso=JSON.parse(localStorage.getItem('ze-acesso')||'null')}catch(e){}
  if(!acesso){aviso('Falta liberar este aparelho');$('#parear').hidden=false;return}
  chave=await crypto.subtle.importKey('raw',txt.encode(acesso.k),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  $('#painel').hidden=false;conectar();
})();
