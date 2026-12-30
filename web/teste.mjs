// A bomba so pode mexer depois de um sim novo da pessoa. Roda com: npm test
import {readFileSync} from 'node:fs';import as from 'node:assert';
const s=readFileSync(new URL('build/app.js',import.meta.url),'utf8');const a=s.indexOf('let bomba'),z=s.indexOf('const WA_SIM');
let comSenha=true;const log=[];let T=1e6;const D={now:()=>T};
const f=new Function('nuvem','temSenha','SEM_SENHA','Date','let lastUserAt=0,lastUserText="";'+s.slice(a,z)+';return {m:mexerBomba,tempo:bombaTempo,s:bombaSim,p:bombaPedido,casa:casaPedido,diz:(t)=>{lastUserAt=Date.now();lastUserText=t}}')
 (async(d,c,v)=>{log.push(v?c+v:c);return{ok:true,bomba:'X'}},()=>comSenha,{erro:'senha'},D);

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
 T+=10;as.equal((await f.m('estado')).fala,'A bomba da piscina esta X.');
 const n=log.length;f.diz('desliga em 5');T+=10;as((await f.m('programar',5)).executado===false);T+=10;f.diz('sim');T+=10;
 as((await f.m('programar',360)).executado===false);as.equal(log.length,n);                     // sim para 5 minutos nao vale para 6 horas
 T+=10;f.diz('sim');T+=10;as((await f.m('programar',360)).executado);as.equal(log.at(-1),'timer360');
 for(const x of [0,721,undefined,'x'])as((await f.m('programar',x)).erro);console.log('confirmacao ok',log);
})();
const TEMPOS=[['desliga a bomba em 5 minutos',5],['Desligue a bomba da piscina daqui a 6 horas.',360],['agendar para desligar a bomba em 6h',360],['agenda desligar a bomba em 5 min',5],['programa pra desligar a bomba em uma hora',60],['desliga a bomba em meia hora',30],
 ['programa a bomba para desligar em 5 minutos',5],['Agenda a bomba para desligar em 6 horas',360],['programar o desligamento da bomba em 5 minutos',5],['desligar bomba em cinco minutos',5],['desliga a bomba da piscina após seis horas',360],['Agendar desligamento da bomba daqui a 5 minutos',5],['daqui a 5 minutos desliga a bomba',5],
 ['desliga a bomba em 3 horas',180],['deixa a bomba ligada por 3 horas',180],['Desliga a bomba depois de 6 horas ligada',360],['deixa a bomba ligada por mais uma hora',60],['desliga a bomba por 3 horas',0],['não deixa a bomba ligada por 3 horas',0],['a bomba está ligada por 3 horas',0],['liga a bomba por 3 horas',0],
 ['agenda comprar bomba em 5 minutos',0],['desliga a bomba e a luz em 5 minutos',0],['agenda desligar a bomba amanhã',0],['desliga a bomba',0],['não desliga a bomba em 5 minutos',0],['liga a bomba em 5 minutos',0],['desliga a bomba em 5 minutos?',0],['desliga a luz em 5 minutos',0],['desliga a bomba em 0 minutos',0]];
for(const [t,n] of TEMPOS)as.equal(f.tempo(t),n,t);
// pagina de fora de casa: so aceita frase inteira
const rs=readFileSync(new URL('../docs/app.js',import.meta.url),'utf8');
const ent=new Function(rs.slice(rs.indexOf('function entender'),rs.indexOf('function junta'))+';return entender')();
for(const [t,d,c,v] of [['Acende a luz','luz','ligar'],['desliga o ventilador','ventilador','desligar'],['liga o ar condicionado','ar','ligar'],['desligue a bomba da piscina','bomba','desligar'],['coloca o ar em 23 graus','ar','temp','23']])
 {const r=ent(t);as(r,t);as.equal(r.d,d,t);as.equal(r.c,c,t);as.equal(r.v,v,t)}
for(const [t,n] of TEMPOS)if(n){const r=ent(t);as.deepEqual([r.d,r.c,r.v],['bomba','timer',String(n)],t)}
for(const t of ['nao liga a bomba','liga a bomba amanha','o ar em 50','liga','a luz esta ligada?'])as.equal(ent(t),null,t);
for(const [t,c,p] of [['Me acorda às 7','add',{t:'07:00'}],['marca um alarme para as 6:30','add',{t:'06:30'}],['timer de 10 minutos','add',{s:'600'}],['para o alarme','stop',undefined]])
 {const r=ent(t);as(r,t);as.equal(r.c,c,t);as.deepEqual(r.p,p,t)}
const cs=readFileSync(new URL('build/app.js',import.meta.url),'utf8');const hi=cs.indexOf('function humorPedido');
const hum=new Function(cs.slice(hi,cs.indexOf('let humorAte'))+';return humorPedido')();
for(const [t,n] of [['Modo feliz',1],['modo feliz.',1],['Zé, modo feliz!',1],['ativa o modo feliz',1],['ligar modo feliz',1],['coloca no modo triste',2],['fica feliz',1],['Fique bravo, por favor',3],['faz cara de triste',2],['faz uma cara de bravo',3],['fica com sono',4],['cara de surpreso',6],['fica curioso',5],['sorria',1],['modo normal',0],['volta ao normal',0],['entra em modo feliz',1],['olho feliz',1],['olho triste',2],['olho de triste',2],['testa o olho feliz agora',1],['faz olhos tristes',2],['olhos felizes',1],['muda os olhos para bravo',3]])
 {as.equal(hum(t),n,t);as.deepEqual([ent(t)?.d,ent(t)?.c],['cara',String(n)],t)}
for(const t of ['nao fica triste','toca noite feliz','estou feliz','fica','modo','faz um cafe','feliz natal','desliga o modo feliz','liga a luz','fica feliz amanha','por que voce fica triste?x','olho','estou com os olhos tristes','nao faz olho triste','meu olho triste'])as.equal(hum(t),-1,t);
for(const t of ['me acorda as 27','timer de 0 minutos','nao para o alarme','me acorda as 7 amanha'])as.equal(ent(t),null,t);

// tarefas: sexta-feira, 25/12/2026, 14:30
const ag=new Function(cs.slice(cs.indexOf('const APP_NOME'),cs.indexOf('function falaTarefa'))+';return {t:tarefaPedida,q:lerQuando}')(),AG=new Date(2026,11,25,14,30);
const dt=d=>d&&[d.getDate(),d.getMonth()+1,d.getHours(),d.getMinutes()].join(' ');
for(const [t,app,titulo,q] of [
 ['agenda no Task Master pagar a luz sexta às 10h','task','Pagar a luz','1 1 10 0'],
 ['Agenda no task master: pagar a luz, sexta-feira às 10 horas.','task','Pagar a luz','1 1 10 0'],
 ['Zé, anota no taskmaster comprar cloro amanhã','task','Comprar cloro','26 12 9 0'],
 ['cria uma tarefa lavar o carro sábado às 3 da tarde','task','Lavar o carro','26 12 15 0'],
 ['cria tarefa no DevKanban revisar o login dia 5 às 14:30','dev','Revisar o login','5 1 14 30'],
 ['adiciona no dev kanban corrigir o site','dev','Corrigir o site',null],
 ['criar cartão testar API hoje às 8 da noite','dev','Testar API','25 12 20 0'],
 ['agenda dentista depois de amanhã às 9 e meia','agenda','Dentista','27 12 9 30'],
 ['agende reunião com o João na próxima segunda às 10h30','agenda','Reunião com o João','28 12 10 30'],
 ['anota pagar segunda via do boleto amanhã','task','Pagar segunda via do boleto','26 12 9 0'],
 ['agenda médico dia 10 de março às 7','agenda','Médico','10 3 7 0'],
 ['agenda médico 10/03 às 7','agenda','Médico','10 3 7 0'],
 ['anota pagar a luz às 10h no task master','task','Pagar a luz','26 12 10 0'],
 ['agenda buscar encomenda às 18h','agenda','Buscar encomenda','25 12 18 0'],
 ['agenda almoço domingo ao meio-dia','agenda','Almoço','27 12 12 0'],
 ['marca uma consulta com o oftalmo quinta às 15h','agenda','Uma consulta com o oftalmo','31 12 15 0'],
 ['coloca na agenda exame de sangue dia 5','agenda','Exame de sangue','5 1 9 0'],
 ['anota na minha agenda aniversário da Ana 20/02','agenda','Aniversário da Ana','20 2 9 0'],
 ['marca um compromisso às 18h: buscar o bolo','agenda','Buscar o bolo','25 12 18 0'],
 ['agenda uma tarefa lavar o quintal amanhã','task','Lavar o quintal','26 12 9 0'],
 ['anota comprar 2 lâmpadas de 60 watts','task','Comprar 2 lâmpadas de 60 watts',null]]){
 const r=ag.t(t,AG);as(r&&typeof r==='object',t+' -> '+r);as.deepEqual([r.app,r.titulo,dt(r.quando)],[app,titulo,q],t)}
for(const t of ['liga a luz','coloca o ar em 23 graus','marca um alarme para as 6:30','me acorda às 7','agenda um alarme às 7','modo feliz','cria uma página sobre café','abre minha agenda','para o alarme','que horas são'])as.equal(ag.t(t,AG),null,t);
for(const t of ['agenda dentista dia 32','agenda dentista','agenda dentista hoje às 8h','coloca na agenda pagar contas','agenda dentista às 27 horas','agenda no task master','cria uma tarefa amanhã às 10h','agenda prova 30/02'])as.equal(typeof ag.t(t,AG),'string',t);
as.equal(dt(ag.q('',AG).quando),null);
const diz=new Function(cs.slice(cs.indexOf('const APP_NOME'),cs.indexOf('\n}',cs.indexOf('function falaTarefa'))+2)+';return falaTarefa')();
as.equal(diz({app:'agenda',titulo:'Dentista',quando:new Date(2026,11,27,9,30),semHora:false}).startsWith('Salvo com sucesso na Agenda: Dentista, domingo'),true);
as.equal(diz({app:'task',titulo:'Pagar',quando:null,semHora:false}),'Salvo com sucesso no Task Master: Pagar.');console.log('tarefas ok');

const asp=new Function(cs.slice(cs.indexOf('function aspPedido'),cs.indexOf('const falaAsp'))+';return aspPedido')();
for(const [t,c] of [['Liga o aspirador','ligar'],['ligue o aspirador, por favor','ligar'],['Zé, liga o robô aspirador','ligar'],['manda o aspirador limpar a casa','ligar'],['para o aspirador','parar'],['desliga o aspirador','parar'],
 ['manda o aspirador para a base','base'],['manda o aspirador voltar pra base','base'],['recolhe o aspirador','base'],['cadê o aspirador?','achar'],['onde está o aspirador','achar'],['onde o aspirador está','achar'],['como está o aspirador?','estado'],['como o aspirador está','estado']])as.equal(asp(t),c,t);
for(const t of ['não liga o aspirador','liga o aspirador amanhã','limpar o aspirador','compra um aspirador','agenda trocar o filtro do aspirador amanhã','liga a luz','o aspirador'])as.equal(asp(t),null,t);
console.log('aspirador ok');

// musicas na pagina de fora
const mz=new Function(rs.slice(rs.indexOf('const MUSICAS'),rs.indexOf('}',rs.indexOf("'?' : nomes[i]"))+1)+';return {p:musicaPedida,h:notasParaHz,M:MUSICAS}')();
for(const [t,n] of [['Toca parabéns','parabens'],['toca parabéns pra você no bipe','parabens'],['Zé, toca Jingle Bells','jingle_bells'],['toque a música noite feliz','noite_feliz'],['toca ode à alegria','ode_alegria'],['toca brilha brilha estrelinha','brilha_brilha'],['toca Für Elise','fur_elise'],['para a música','stop'],['pare de tocar a música','stop'],['toca uma música do Roberto Carlos','?'],['acende a luz',''],['para o alarme',''],['nao toca parabens',''],['modo feliz','']])as.equal(mz.p(t),n,t);
as(mz.p('toca uma música') in mz.M);as(mz.p('toca música') in mz.M);
for(const k in mz.M){const n=mz.h(mz.M[k][1],mz.M[k][0]);as(n,k);as(n.length<650,k+' grande demais para o pedido MQTT: '+n.length)}
console.log('musicas ok');
