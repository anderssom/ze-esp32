// ---- tarefas do Task Master e do DevKanban e compromissos da Agenda: entender o pedido. Usado pela pagina de casa e pela de fora ----
interface Pedido{app:'task'|'dev'|'agenda';titulo:string;quando:Date|null;semHora:boolean}
const APP_NOME={task:'Task Master',dev:'DevKanban',agenda:'Agenda'};
// minusculas e sem acento, com o mesmo numero de letras: as posicoes valem para o texto original
const liso=(t:string)=>[...t.normalize('NFC')].map(c=>c.length>1?' ':c.normalize('NFD')[0].toLowerCase()[0]).join('');
const SEMANA=['domingo','segunda','terca','quarta','quinta','sexta','sabado'];
const MESES=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];

// Tira de "pagar a luz sexta as 10h" o dia e a hora. Devolve null se a data nao existe (dia 32, 25 horas).
function lerQuando(texto:string,agora=new Date()):{resto:string;quando:Date|null;semHora:boolean}|null{
  let orig=texto.normalize('NFC'),f=liso(orig);
  const tira=(r:RegExp)=>{const m=r.exec(f);if(!m)return null;
    orig=orig.slice(0,m.index)+' '+orig.slice(m.index+m[0].length);f=f.slice(0,m.index)+' '+f.slice(m.index+m[0].length);return m};
  const antes='(?:\\b(?:para|pra|pro|no|na|em|de|nesta|nesse|neste|essa|esse|proxim[oa]) )*(?:\\b(?:o|a|proxim[oa]) )?';
  let h=-1,min=0;
  let m=tira(/(?:\b(?:para|pra) )?\b(?:as|a partir das|ate as) (\d{1,2})(?:(?::| ?h ?| e )(\d{2}))?(?: ?(?:horas?|hrs?|h))?(?: e (meia))?(?: d[ae] (manha|tarde|noite))?(?!\d|[:\/]\d| ?h\b)/)
    ||tira(/\b(\d{1,2})(?::(\d{2})| ?h ?(\d{2})?\b)()(?: d[ae] (manha|tarde|noite))?/);
  if(m){
    const tres=m.length===6;h=+m[1];min=tres?+(m[2]||m[3]||0):m[3]?30:+(m[2]||0);
    const parte=tres?m[5]:m[4];if((parte==='tarde'||parte==='noite')&&h<12)h+=12;
    if(h>23||min>59)return null;
  }else if(tira(/(?:\b(?:ao|as) )?\bmeio[ -]dia\b/))h=12;
  const dia=new Date(agora.getFullYear(),agora.getMonth(),agora.getDate());let achou=true;
  const mais=(n:number)=>dia.setDate(dia.getDate()+n);
  const data=(d:number,mes:number,ano?:number)=>{               // mes de 0 a 11; -1 = o proximo que tiver esse dia
    const x=new Date(ano??dia.getFullYear(),mes<0?dia.getMonth():mes,d);
    if(mes<0){if(x<dia||x.getDate()!==d)x.setFullYear(dia.getFullYear(),dia.getMonth()+1,d)}
    else if(ano===undefined&&x<dia)x.setFullYear(x.getFullYear()+1,mes,d);
    if(x.getDate()!==d)return false;
    dia.setTime(x.getTime());return true};
  if(tira(new RegExp(antes+'\\bdepois de amanha\\b')))mais(2);
  else if(tira(new RegExp(antes+'\\bamanha\\b')))mais(1);
  else if(tira(new RegExp(antes+'\\bhoje\\b')))mais(0);
  else if(m=tira(new RegExp(antes+'(?:\\bdia )?\\b(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}))?\\b'))){
    if(+m[2]<1||+m[2]>12||!data(+m[1],+m[2]-1,m[3]?+m[3]:undefined))return null}
  else if(m=tira(new RegExp(antes+'\\bdia (\\d{1,2}|primeiro)(?: de ('+MESES.join('|')+'))?\\b'))){
    if(!data(m[1]==='primeiro'?1:+m[1],m[2]?MESES.indexOf(m[2]):-1))return null}
  else if(m=tira(new RegExp(antes+'\\b('+SEMANA.join('|')+')(?:[ -]feira)?(?= *$| *,| +(?:de manha|a tarde|a noite)\\b)'))){
    let n=(SEMANA.indexOf(m[1])-dia.getDay()+7)%7;
    if(!n&&h>=0&&h*60+min<=agora.getHours()*60+agora.getMinutes()||!n&&h<0)n=7;
    mais(n)}
  else achou=false;
  let resto=orig.replace(/\s+/g,' ').trim();
  resto=resto.replace(/(?:[\s,.;:-]+|\s+(?:para|pra|no|na|em|de|as|às|e))+$/i,'').replace(/^[\s,.;:-]+/,'');
  if(!achou&&h<0)return {resto,quando:null,semHora:false};
  dia.setHours(h<0?9:h,min,0,0);
  if(!achou&&dia<=agora)dia.setDate(dia.getDate()+1);          // so a hora, e ja passou: amanha
  return {resto,quando:dia,semHora:h<0};
}

// "agenda no task master pagar a luz sexta as 10h". null = nao e pedido de tarefa; texto = o que falta
function tarefaPedida(t:string,agora=new Date()):Pedido|string|null{
  let o=t.normalize('NFC').replace(/[.!]+$/,'').trim(),f=liso(o);
  const corta=(r:RegExp)=>{const m=r.exec(f);if(!m)return null;o=(o.slice(0,m.index)+' '+o.slice(m.index+m[0].length)).trim();f=liso(o);return m};
  corta(/^(?:(?:oi|ei|o) )?(?:ze,? )?(?:por favor,? )?(?:pode |quero que voce )?/);
  const v=corta(/^(agend(?:a|e|ar)|anot(?:a|e|ar)|cri(?:a|e|ar)|adicion(?:a|e|ar)|coloc(?:a|ar)|coloque|marc(?:a|ar)|marque|bota|poe|lanca)\b/);
  if(!v)return null;
  const item=corta(/^(?:uma? )?(?:nova? )?(?:tarefa|atividade|cartao|projeto)\b/);
  const app=corta(/(?:\b(?:no|na|em|para o|pro|do) )?\b(?:(?:app )?(?:t[ae][sc][ck]?o? ?m[ae]ster)|(?:de[vf]e? ?)?(?:k|c)am?n?ban)\b/);
  const naAgenda=!app&&corta(/\b(?:na|em|pra|para a|a) (?:minha )?agenda\b/);
  const comp=corta(/^(?:um |o )?(?:compromisso|evento)\b/)||/\b(?:consulta|reuniao|exame|dentista|medic[oa])\b/.test(f);
  if(!item&&!app&&!naAgenda&&!/^(?:agend|anot)/.test(v[1])&&!(comp&&/^(?:marc|marq)/.test(v[1])))return null;     // "coloca o ar em 23", "marca um alarme"
  if(!app&&/^(?:um |o )?(?:alarme|despertador|timer|cronometro)\b/.test(f))return null;
  o=o.replace(/^[\s,:;-]+/,'').replace(/^(?:para mim|de|que|pra|para)\s+/i,'');
  const q=lerQuando(o,agora);
  if(!q)return 'nao entendi o dia ou a hora. Diga, por exemplo: sexta as 10 horas';
  if(q.resto.length<2)return 'faltou dizer o nome da tarefa';
  const agenda=naAgenda||!app&&!item&&!/^anot/.test(v[1]);
  const p:Pedido={app:agenda?'agenda':app&&/ban\b/.test(app[0].toLowerCase())||!app&&/cartao|projeto/.test(item?.[0]||'')?'dev':'task',
    titulo:(q.resto[0].toUpperCase()+q.resto.slice(1)).slice(0,200),quando:q.quando,semHora:q.semHora};
  return faltaNaAgenda(p,agora)||p;
}
// A Agenda avisa no dia, entao precisa de um dia que ainda nao passou. "" = tudo certo
function faltaNaAgenda(p:Pedido,agora=new Date()):string{
  if(p.app!=='agenda')return '';
  if(!p.quando)return 'faltou o dia do compromisso. Diga, por exemplo: sexta as 10 horas';
  const fim=new Date(p.quando);if(p.semHora)fim.setHours(23,59);
  return fim<agora?'esse dia ou hora ja passou':'';
}
// Como a data vai para o banco: "" , so o dia (Agenda sem hora) ou dia e hora em UTC
function quandoTexto(p:Pedido){
  const d=p.quando;if(!d)return '';
  return p.app==='agenda'&&p.semHora?[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-'):d.toISOString();
}
function falaTarefa(p:Pedido,onde?:string){
  if(p.app==='agenda')return 'Salvo com sucesso na Agenda: '+p.titulo+', '+p.quando!.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit'})+
    (p.semHora?', o dia todo':' as '+p.quando!.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}))+'.';
  return 'Salvo com sucesso no '+APP_NOME[p.app]+(onde?', em '+onde:'')+': '+p.titulo+(p.quando?', '+p.quando.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit'})+
    ' as '+p.quando.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+(p.semHora?' (voce nao disse a hora)':''):'')+'.';
}
