// A bomba so pode mexer depois de um sim novo da pessoa. Roda com: npm test
import {readFileSync} from 'node:fs';import as from 'node:assert';
const s=readFileSync(new URL('build/app.js',import.meta.url),'utf8');const a=s.indexOf('let bomba'),z=s.indexOf('const WA_SIM');
let comSenha=true;const log=[];let T=1e6;const D={now:()=>T};
const f=new Function('nuvem','temSenha','SEM_SENHA','Date','let lastUserAt=0,lastUserText="";'+s.slice(a,z)+';return {m:mexerBomba,s:bombaSim,p:bombaPedido,casa:casaPedido,diz:(t)=>{lastUserAt=Date.now();lastUserText=t}}')
 (async(d,c)=>{log.push(c);return{ok:true,bomba:'X'}},()=>comSenha,{erro:'senha'},D);

for(const t of ['sim','Sim.','Sim, pode ligar','pode','confirmo','pode ligar a bomba','É, sim, por favor','sim, ligue','sim, ligue a bomba','pode ligar ela','sim quero','Sim, ligar agora','com certeza','sim senhor','aham'])as(f.s(t,'ligar'),t);
for(const t of ['não','sim não','pode chover hoje?','pode desligar','espera','liga a bomba','ok','','sim, mas depois','isso é bom','sim, desligue','pode ser que chova','liga','sim não sei'])as(!f.s(t,'ligar'),t);
as.equal(f.p('Liga a bomba da piscina, por favor.'),'ligar');as.equal(f.p('desligue a bomba'),'desligar');for(const t of ['liga o ar','não liga a bomba','a bomba está ligada?','liga a bomba amanhã','liga a bomba?'])as.equal(f.p(t),'',t);
for(const [t,d,c] of [['acende a luz','luz','ligar'],['Apague a luz.','luz','desligar'],['desligue a luz','luz','desligar'],['Liga o ventilador, por favor','ventilador','ligar'],['ligue o ventilador','ventilador','ligar'],['pode desligar o ventilador','ventilador','desligar'],['apagar a luz','luz','desligar']])as.deepEqual(f.casa(t),{device:d,action:c},t);
for(const t of ['acende a luz vermelha','não acende a luz','a luz está ligada?','liga a bomba','apaga a luz amanhã','liga a luz?'])as.equal(f.casa(t),null,t);
(async()=>{
 comSenha=false;f.diz('liga a bomba');as((await f.m('ligar')).erro);as.equal(log.length,0);comSenha=true; // sem senha, nem pergunta
 f.diz('liga a bomba');T+=500;as((await f.m('ligar')).executado===false);T+=5;as((await f.m('ligar')).executado===false);as.equal(log.length,0); // IA insistindo sozinha
 T+=3000;f.diz('sim');T+=100;as((await f.m('desligar')).executado===false);as.equal(log.length,0); // sim para ligar nao desliga
 T+=1000;f.diz('sim');T+=10;as((await f.m('desligar')).executado);as.deepEqual(log,['desligar']);
 T+=10;as((await f.m('desligar')).executado===false);as.equal(log.length,1); // sim nao e reaproveitado
 T+=61000;f.diz('sim');T+=10;as((await f.m('desligar')).executado===false);as.equal(log.length,1); // venceu
 T+=10;as.equal((await f.m('estado')).fala,'A bomba da piscina esta X.');console.log('confirmacao ok',log);
})();
// pagina de fora de casa: so aceita frase inteira
const rs=readFileSync(new URL('../docs/app.js',import.meta.url),'utf8');
const ent=new Function(rs.slice(rs.indexOf('function entender'),rs.indexOf('function junta'))+';return entender')();
for(const [t,d,c,v] of [['Acende a luz','luz','ligar'],['desliga o ventilador','ventilador','desligar'],['liga o ar condicionado','ar','ligar'],['desligue a bomba da piscina','bomba','desligar'],['coloca o ar em 23 graus','ar','temp','23']])
 {const r=ent(t);as(r,t);as.equal(r.d,d,t);as.equal(r.c,c,t);as.equal(r.v,v,t)}
for(const t of ['nao liga a bomba','liga a bomba amanha','o ar em 50','liga','a luz esta ligada?'])as.equal(ent(t),null,t);
for(const [t,c,p] of [['Me acorda às 7','add',{t:'07:00'}],['marca um alarme para as 6:30','add',{t:'06:30'}],['timer de 10 minutos','add',{s:'600'}],['para o alarme','stop',undefined]])
 {const r=ent(t);as(r,t);as.equal(r.c,c,t);as.deepEqual(r.p,p,t)}
const cs=readFileSync(new URL('build/app.js',import.meta.url),'utf8');const hi=cs.indexOf('function humorPedido');
const hum=new Function(cs.slice(hi,cs.indexOf('let humorAte'))+';return humorPedido')();
for(const [t,n] of [['Modo feliz',1],['modo feliz.',1],['Zé, modo feliz!',1],['ativa o modo feliz',1],['ligar modo feliz',1],['coloca no modo triste',2],['fica feliz',1],['Fique bravo, por favor',3],['faz cara de triste',2],['faz uma cara de bravo',3],['fica com sono',4],['cara de surpreso',6],['fica curioso',5],['sorria',1],['modo normal',0],['volta ao normal',0],['entra em modo feliz',1]])
 {as.equal(hum(t),n,t);as.deepEqual([ent(t)?.d,ent(t)?.c],['cara',String(n)],t)}
for(const t of ['nao fica triste','toca noite feliz','estou feliz','fica','modo','faz um cafe','feliz natal','desliga o modo feliz','liga a luz','fica feliz amanha','por que voce fica triste?x'])as.equal(hum(t),-1,t);
for(const t of ['me acorda as 27','timer de 0 minutos','nao para o alarme','me acorda as 7 amanha'])as.equal(ent(t),null,t);
