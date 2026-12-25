// ---- alarmes: quem guarda e toca e a placa ----
const DIAS:Record<string,number>={dom:1,seg:2,ter:4,qua:8,qui:16,sex:32,sab:64,todos:127,uteis:62,fim_de_semana:65};
const semAcento=(t:unknown)=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function repete(m:number){
  if(!m)return '';
  if(m===127)return 'todo dia';if(m===62)return 'de segunda a sexta';if(m===65)return 'sabado e domingo';
  return 'toda '+Object.keys(DIAS).slice(0,7).filter(k=>m&DIAS[k]).join(', ');
}
async function alarme(a:Args):Promise<Resposta>{
  const p=new URLSearchParams();
  // o modelo as vezes esquece a action: deduz pelo que veio
  const ac=a.action||(a.all||a.id?'cancelar':a.in_minutes||a.time?'criar':'listar');
  if(ac==='criar'){
    p.set('a','add');
    if(a.in_minutes!=null&&a.in_minutes!==''){
      if(!(+a.in_minutes>0))return {erro:'diga daqui a quantos minutos'};
      p.set('s',String(Math.round(a.in_minutes*60)));
    }else{
      p.set('t',a.time||'');if(a.date)p.set('d',a.date);
      let m=0;
      for(const x of semAcento(a.days).toLowerCase().split(/[ ,]+/).filter(Boolean)){
        const v=DIAS[x]||DIAS[x.slice(0,3)];if(!v)return {erro:'nao entendi os dias: '+a.days};m|=v;
      }
      p.set('r',String(m));
    }
    p.set('x',semAcento(a.label).slice(0,40));
    const M=MUSICAS[a.song];if(M)p.set('n',notasParaHz(M[1],M[0]));
  }else if(ac==='cancelar'){
    p.set('a','del');if(a.all===true||a.all==='true')p.set('todos','1');else if(a.id)p.set('id',a.id);else p.set('t',a.time||'');
  }else p.set('a',ac==='parar'?'stop':ac==='soneca'?'snooze':'list');
  const r=await req('/alarme?'+p);
  if(!r)return {erro:'sem resposta do Ze'};
  allist.replaceChildren(...(r.lista||[]).map((x:Alarme)=>{
    const l=document.createElement('div'),b=document.createElement('button');
    const t=document.createElement('span');l.className='alarme';
    t.textContent=x.quando+(x.dias?' ('+repete(x.dias)+')':'')+(x.txt?' - '+x.txt:'');
    b.textContent='cancelar';
    b.onclick=async()=>{const r=await alarme({action:'cancelar',id:x.id});ans.textContent=r.erro||r.fala||''};
    l.append(t,b);return l}));
  if(r.erro)return {erro:r.erro};
  const L=r.lista.map((x:Alarme)=>x.quando+(x.dias?' '+repete(x.dias):'')+(x.txt?' ('+x.txt+')':''));
  const fala=ac==='criar'||ac==='soneca'?'Alarme marcado para '+r.quando+(r.dias?', '+repete(r.dias):'')+'.'
    :ac==='cancelar'?(r.n>1?r.n+' alarmes cancelados.':'Alarme cancelado.')
    :ac==='parar'?(r.parou?'Alarme parado.':'Nenhum alarme esta tocando.')
    :L.length?'Voce tem '+L.length+(L.length>1?' alarmes: ':' alarme: ')+L.join('; ')+'.':'Nenhum alarme marcado.';
  return {ok:true,fala,alarmes:r.lista};
}
alok.onclick=async()=>{const r=await alarme({action:'criar',time:alh.value,days:ald.value});ans.textContent=r.erro||r.fala||''};
alpara.onclick=async()=>{ans.textContent=(await alarme({action:'parar'})).fala||''};
alsono.onclick=async()=>{const r=await alarme({action:'soneca'});ans.textContent=r.erro||r.fala||''};
