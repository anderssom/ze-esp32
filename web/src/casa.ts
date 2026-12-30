// ---- bomba da piscina: so com um "sim" novo da pessoa, em ate 1 minuto ----
let bomba:{acao:string,em:number,min:number}|null=null;                     // {acao,em,min}: pedido esperando a confirmacao
function bombaSim(t:string,acao:string){                     // a frase inteira tem que ser um sim; 'pode chover?' nao vale
  const p=t.toLowerCase().normalize('NFD').replace(/[^a-z ]/g,' ').trim().split(/ +/);
  const contra=acao==='ligar'?/^deslig/:/^lig/;
  return p.some(x=>/^(sim|si|pode|quero|claro|certeza|aham|uhum|beleza|confirm(o|a|ar|ado))$/.test(x))&&!p.some(x=>contra.test(x))&&
    p.every(x=>/^(sim|si|pode|quero|claro|com|certeza|aham|uhum|beleza|confirm(o|a|ar|ado)|isso|ok|ta|e|ze|por|favor|gentileza|senhor|agora|ja|ela|a|bomba|da|piscina|(des)?lig(a|ar|ue))$/.test(x));
}
function bombaPedido(t:string){                       // 'liga a bomba da piscina' -> 'ligar'; com qualquer palavra a mais, ''
  const p=t.toLowerCase().normalize('NFD').replace(/[^a-z? ]/g,'').trim();
  const m=/^(?:ze )?(?:por favor )?(?:pode )?(des)?lig(?:a|ar|ue) a bomba(?: da piscina)?(?: agora)?(?: por favor)?$/.exec(p);
  return m?(m[1]?'desligar':'ligar'):'';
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
const bombaFrase=(acao:string,min:number)=>acao==='programar'?'programar a bomba da piscina para desligar em '+tempoTxt(min):acao+' a bomba da piscina';
const bombaFala=(r:Resposta)=>'a bomba da piscina esta '+r.bomba+(r.desliga?' e desliga '+r.desliga:'')+'.';
async function mexerBomba(acao:string,minutos?:unknown):Promise<Resposta>{
  const min=acao==='programar'?Math.round(Number(minutos)):0;
  if(!temSenha())return SEM_SENHA;              // antes da pergunta, para nao gastar o sim
  {
    if(acao==='estado'){
      const r=await nuvem('bomba','estado');
      return r.erro?r:{...r,fala:bombaFala(r).replace('a','A')};
    }
    if(acao==='cancelar'){                      // nao mexe na bomba: nao precisa do sim
      const r=await nuvem('bomba','cancelar');
      return r.erro?r:{...r,fala:'Cancelei. A bomba nao vai mais desligar sozinha.'};
    }
    if(acao!=='ligar'&&acao!=='desligar'&&acao!=='programar')return {erro:'na bomba eu so sei ligar, desligar, programar o desligamento e ver o estado'};
    if(acao==='programar'&&!(min>=1&&min<=720))return {erro:'diga em quanto tempo a bomba deve desligar, de 1 minuto ate 12 horas'};
    const b=bomba;bomba=null;                  // cada sim vale para um comando so
    if(!b||b.acao!==acao||b.min!==min||Date.now()-b.em>60000||lastUserAt<=b.em||!bombaSim(lastUserText,acao)){
      bomba={acao,em:Date.now(),min};
      return {executado:false,fala:'Posso '+bombaFrase(acao,min)+'? Responda sim ou nao.',
              instrucao:'NADA foi feito. Faca essa pergunta e espere. So depois do sim chame pool_pump de novo com a mesma action e os mesmos minutes.'};
    }
    const r=await nuvem('bomba',acao==='programar'?'timer':acao,min?String(min):'');
    return r.erro?r:{...r,executado:true,fala:'Pronto, '+bombaFala(r)};
  }
}
// ---- luz e ventilador da casa: quem fala com eles e a placa, entao funciona sem o PC ----
function casaPedido(t:string){                        // frase inteira: 'acende a luz vermelha' nao entra, e a do proprio Ze
  const p=t.toLowerCase().normalize('NFD').replace(/[^a-z? ]/g,'').replace(/ +/g,' ').trim();
  const m=/^(?:ze )?(?:por favor )?(?:pode )?(ligu?|acend|deslig|desligu|apag|apagu)(?:a|e|ar|er) (?:a |o )?(luz|ventilador)(?: agora)?(?: por favor)?$/.exec(p);
  return m?{device:m[2],action:/^(des|ap)/.test(m[1])?'desligar':'ligar'}:null;
}
async function mexerCasa(aparelho?:string,acao?:string):Promise<Resposta>{
  try{
    const r=await(await fetch('/casa?d='+encodeURIComponent(aparelho||'')+'&c='+encodeURIComponent(acao||''))).json();
    if(r.erro)return r;
    const nome=aparelho==='luz'?'a luz esta '+(r.ligado?'acesa':'apagada'):'o ventilador esta '+(r.ligado?'ligado':'desligado');
    return {...r,fala:acao==='estado'?nome[0].toUpperCase()+nome.slice(1)+'.':'Pronto, '+nome+'.'};
  }catch(e){return {erro:'sem resposta do Zé'}}
}
const WA_SIM=/\b(pode|envia|enviar|manda|mandar|sim|confirmo|confirma|isso)\b/i;
const WA_NAO=/\b(n[a\u00e3]o|cancela|espera|pera|muda|troca|errado)\b/i;
// ---- ar e bomba: o Ze fala com a Tuya. A senha fica guardada neste navegador ----
const SEM_SENHA:Resposta={erro:'digite a senha da casa aqui na tela e peca de novo'};
function lerSenha(){try{return localStorage.getItem('senha')||''}catch(e){return ''}}
function temSenha(){const t=!!lerSenha();if(!t)senhaf.hidden=false;return t}
async function mandarNuvem(d:string,c:string,v:string,p:string,mais:Record<string,string>={}):Promise<any>{
  return await(await fetch('/nuvem',{method:'POST',body:new URLSearchParams({d,c,v,p,...mais})})).json();
}
async function nuvem(d:string,c:string,v='',mais?:Record<string,string>):Promise<Resposta>{
  if(!temSenha())return SEM_SENHA;
  try{
    const r=await mandarNuvem(d,c,v,lerSenha(),mais);
    if(r.senha){localStorage.removeItem('senha');senhaf.hidden=false}
    if(!r.id)return r;
    for(let i=0;i<60;i++){
      await new Promise(f=>setTimeout(f,700));
      const s=await req('/nuvem?id='+r.id);
      if(s&&s.pronto)return s;
    }
  }catch(e){return {erro:'sem resposta do Zé. Confira o aparelho antes de tentar de novo'}}
  return {erro:'demorou demais. Confira o aparelho antes de tentar de novo'};
}
async function criarTarefa(p:Pedido):Promise<Resposta>{
  const falta=faltaNaAgenda(p);if(falta)return {erro:falta};
  const r=await nuvem(p.app,'criar','',{t:p.titulo,q:quandoTexto(p)});
  return r.erro?r:{ok:true,fala:falaTarefa(p,r.onde)};
}
async function mexerAsp(c:string):Promise<Resposta>{
  const r=await nuvem('aspirador',c);
  return r.erro?r:{...r,fala:falaAsp(c,r)};
}
async function mexerAr(acao?:string,graus?:unknown):Promise<Resposta>{
  const r=await nuvem('ar',acao||'',String(graus??''));
  if(r.erro)return r;
  return {...r,fala:acao==='estado'?'Pelo app, o ar esta '+(r.ligado?'ligado em '+r.temp+' graus.':'desligado.')
    :acao==='temp'?'Pronto, mandei o ar para '+graus+' graus.':'Pronto, mandei '+acao+' o ar.'};
}
async function ponte(path:string,body?:unknown):Promise<any>{
  const B='http://127.0.0.1:8765';
  try{
    const r=body?await fetch(B+path,{method:'POST',headers:{'Content-Type':'application/json'},
                                     body:JSON.stringify(body)})
               :await fetch(B+path);
    return await r.json();
  }catch(e){return {erro:'a ponte linux/cozmo_linux.py nao esta rodando no computador, ou a conversa nao esta aberta nele'}}
}
const CHEIO=['Pronto! Seu copo esta cheio, pode beber!','Opa, copo cheio! Saude!',
             'Pode parar, ta cheinho. Bom proveito!'];
function cupWatch(d:Estado){
  if(d.cup&&agentOn)touchIdle();                 // enchendo nao conta como silencio
  if(d.cup===lastCup)return;
  lastCup=d.cup;
  if(!agentOn||!ws||ws.readyState!==1)return;
  let msg='';
  if(d.cup==='cheio')msg=CHEIO[Math.floor(Math.random()*CHEIO.length)];
  if(d.cup==='transbordando')msg='Para, para! Vai transbordar!';
  if(msg)ws.send(JSON.stringify({type:'InjectAgentMessage',message:msg}));
}
let playHead=0,fontes:AudioBufferSourceNode[]=[],carry:Uint8Array|null=null,kaT:number|undefined,idleT:number|undefined,cfg:Config,talkPing=0,wasTalking=false;
setInterval(()=>{
  if(!agentOn)return;
  const t=falandoAgora(),n=Date.now();
  if(t&&n-talkPing>1000){talkPing=n;esp('/talk?on=1')}
  if(!t&&wasTalking)esp('/talk?on=0');
  wasTalking=t;
},200);
const IDLE_MS=45000;   // sessao cobra por minuto: fecha sozinha se ficar em silencio
const MOODS=['neutro','feliz','triste','bravo','sono','curioso','surpreso','pensando'];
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
let humorAte=0,humorNum=0;
function mostraHumor(m:number){humorNum=m;humorAte=Date.now()+60000;esp('/mood?m='+m+'&hold=60000')}   // fica 1 minuto
const WX:Record<number,string>={0:'ceu limpo',1:'quase limpo',2:'parcialmente nublado',3:'nublado',45:'neblina',
  48:'neblina',51:'garoa',53:'garoa',55:'garoa',61:'chuva fraca',63:'chuva',65:'chuva forte',
  80:'pancadas de chuva',81:'pancadas de chuva',82:'pancadas fortes',95:'trovoada'};

function esp(u:string){fetch(u).catch(()=>{})}
function aviso(t:string){ans.textContent=t}
function touchIdle(){clearTimeout(idleT);
  idleT=setTimeout(()=>{if(agentOn){pararAgente();aviso('sessao encerrada por silencio')}},IDLE_MS)}
