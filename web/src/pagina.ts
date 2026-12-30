let spoken='';
// o Chrome avisa quando da para instalar; o botao so aparece nessa hora
let convite:ConviteInstalar|null=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();convite=e as ConviteInstalar;instalar.hidden=false});
addEventListener('appinstalled',()=>{instalar.hidden=true});
instalar.onclick=async()=>{if(!convite)return;convite.prompt();await convite.userChoice;convite=null;instalar.hidden=true};
async function req(u:string):Promise<any>{try{return await(await fetch(u)).json()}catch(e){return null}}
let falaAudio:HTMLAudioElement|null=null,falaN=0,vozNome='';
function pararFala(){falaN++;if(falaAudio){falaAudio.pause();falaAudio=null}}
// fala com a mesma voz da conversa (Deepgram); se falhar, fica so o texto na tela
async function fala(t:string){
  pararFala();const n=falaN;
  try{
    if(!vozNome)vozNome=(await(await fetch('/cfg')).json()).voice;
    const r=await fetch('https://api.deepgram.com/v2/speak?model='+vozNome+'&encoding=linear16&sample_rate=24000&container=wav',
      {method:'POST',headers:{Authorization:'Token '+dgKey,'Content-Type':'application/json'},body:JSON.stringify({text:t})});
    if(!r.ok)throw new Error('voz '+r.status);
    const url=URL.createObjectURL(await r.blob());
    if(n!==falaN)return;                       // chegou outra resposta enquanto esta carregava
    falaAudio=new Audio(url);falaAudio.onended=()=>URL.revokeObjectURL(url);
    await falaAudio.play();
  }catch(e){console.error('[voz]',e)}
}
function draw(d:Estado|null){
  if(!d){h.textContent='sem conexao';return}
  h.textContent=d.think?'pensando...':d.mood.toUpperCase();
  cupWatch(d);
  if(d.al!==alTocando){alTocando=d.al;altoca.hidden=!d.al;alarme({action:'listar'})}
  if(d.ans&&!d.think&&(d.ans!==spoken||pediu===2)){
    const meu=pediu>0;pediu=0;spoken=d.ans;    // so a pagina que perguntou fala e toca a musica
    if(!agentOn&&(meu||!bomba)){ans.textContent=d.ans;if(meu)responder(d)}   // nao apaga a pergunta da bomba
  }
  else if(d.think)ans.textContent='...';
  if(pediu===1&&!d.ans)pediu=2;                // a resposta antiga ja saiu: a proxima e a minha
}
let pediu=0,alTocando:boolean|undefined;
const DO_TEXTO=['alarm','pool_pump','air_conditioner','mac_open','mac_search','home_device','vacuum','create_task','set_light','move_arm'];
async function responder(d:Estado){                   // executa primeiro, para nao dizer que fez se deu erro
  let t=d.ans;
  if(d.cmd)try{
    const c=JSON.parse(d.cmd);
    if(DO_TEXTO.includes(c.f)){const r=await runFn(c.f,c.a||{});if(r&&r.erro)t='Nao consegui: '+r.erro;else if(r&&r.fala)t=r.fala}
  }catch(e){t='Nao consegui fazer isso.'}
  if(t!==d.ans)ans.textContent=t;
  await fala(t);if(d.song)musicaDoTexto(d);
}
async function musicaDoTexto(d:Estado){               // espera a frase acabar e toca
  const a=falaAudio;
  for(let i=0;i<60&&a&&!a.ended&&!a.paused;i++)await new Promise(r=>setTimeout(r,200));
  if(!agentOn)tocarMusica(d.song||'',d.song==='propria'?(d.notes||'?'):'',d.bpm);
}
async function ask(t:string){
  if(!t)return;
  q.value='';
  if(alTocando&&/^(par[ae]r?|chega|sil[e\u00ea]ncio|deslig(a|ar|ue)|acordei|ok)( o)?( alarme)?[.!]*$/i.test(t.trim())){   // sem esperar o Gemini
    ans.textContent=(await alarme({action:'parar'})).fala||'';return;
  }
  if(!agentOn&&/^(par[ae]r?|chega)( (a|de|com a))? m[uú]sica[.!]*$/i.test(t.trim())){await pararMusica();ans.textContent='Parei a musica.';return}
  const h=humorPedido(t);
  if(h>=0){mostraHumor(h);if(!agentOn){ans.textContent='Modo '+MOODS[h]+'!';return}}
  if(!agentOn&&bomba){                         // o Ze perguntou se pode mexer na bomba: esta e a resposta
    const b=bomba;lastUserAt=Date.now();lastUserText=t;
    if(bombaSim(t,b.acao)){
      ans.textContent='...';
      const r=await runFn('pool_pump',{action:b.acao,minutes:b.min});
      ans.textContent=r.erro?'Nao consegui: '+r.erro:r.fala||'';fala(ans.textContent);return;
    }
    if(WA_NAO.test(t)){bomba=null;ans.textContent='Tudo bem, nao mexi na bomba.';fala(ans.textContent);return}
    if(!bombaPedido(t)&&!bombaTempo(t)&&!t.includes('?')&&t.trim().split(/ +/).length<5&&Date.now()-b.em<60000){
      ans.textContent='Nao entendi. Posso '+bombaFrase(b.acao,b.min)+'? Responda so sim ou nao.';fala(ans.textContent);return;
    }
    bomba=null;                                // mudou de assunto: cancela
  }
  const mb=agentOn?0:bombaTempo(t);            // antes das tarefas: 'agenda desligar a bomba em 6 horas' nao e compromisso
  if(mb){
    const r=await runFn('pool_pump',{action:'programar',minutes:mb});
    ans.textContent=r.erro?'Nao consegui: '+r.erro:r.fala||'';fala(ans.textContent);return;
  }
  const pa=!agentOn&&aspPedido(t);
  if(pa){
    ans.textContent='...';const r=await mexerAsp(pa);
    ans.textContent=r.erro?'Nao consegui: '+r.erro:r.fala||'';fala(ans.textContent);return;
  }
  const pt=!agentOn&&tarefaPedida(t);          // tarefa: na hora, sem esperar o Gemini
  if(pt){
    ans.textContent='Salvando...';
    const r=typeof pt==='string'?{erro:pt}:await criarTarefa(pt);
    ans.textContent=r.erro?'Nao consegui: '+r.erro:(r as Resposta).fala||'';fala(ans.textContent);return;
  }
  const pb=!agentOn&&bombaPedido(t);           // pedido claro da bomba: pergunta na hora, sem esperar o Gemini
  if(pb){
    const r=await runFn('pool_pump',{action:pb});
    ans.textContent=r.erro?'Nao consegui: '+r.erro:r.fala||'';fala(ans.textContent);return;
  }
  const pc=!agentOn&&casaPedido(t);            // luz e ventilador: na hora, sem esperar o Gemini
  if(pc){
    const r=await runFn('home_device',pc);
    ans.textContent=r.erro?'Nao consegui: '+r.erro:r.fala||'';fala(ans.textContent);return;
  }
  if(agentOn&&ws&&ws.readyState===1){          // conversa aberta: o texto entra nela, com todas as funcoes
    ws.send(JSON.stringify({type:'InjectUserMessage',content:t}));touchIdle();return;
  }
  ans.textContent='...';
  await req('/ask?q='+encodeURIComponent(t));pediu=1;
}
const senhaf=el<HTMLFormElement>('senhaf'),senha=el<HTMLInputElement>('senha');
senhaf.onsubmit=async e=>{
  e.preventDefault();
  try{
    const r=await mandarNuvem('senha','','',senha.value.trim());
    if(r.ok){localStorage.setItem('senha',senha.value.trim());senhaf.hidden=true;ans.textContent='Senha certa! Agora e so pedir de novo.'}
    else ans.textContent=r.erro;
  }catch(x){ans.textContent='sem resposta do Zé'}
  senha.value='';
};
async function peloBotao(nome:string,a:Args,ok:string){
  ans.textContent='...';
  const r=await runFn(nome,a);
  ans.textContent=r.erro?'Nao consegui: '+r.erro:r.fala||ok;
}
document.querySelectorAll<HTMLElement>('[data-ar]').forEach(b=>b.onclick=()=>
  peloBotao('air_conditioner',{action:b.dataset.ar},''));
el('fora').onclick=async()=>{                // o link leva a chave deste acesso: quem tiver o link, manda na casa
  if(!temSenha()){ans.textContent='Digite a senha da casa e toque de novo.';return}
  try{
    const r=await(await fetch('/remoto',{method:'POST',body:new URLSearchParams({p:lerSenha()})})).json();
    if(r.senha){localStorage.removeItem('senha');senhaf.hidden=false}
    if(r.erro){ans.textContent='Nao consegui: '+r.erro;return}
    const l=el<HTMLAnchorElement>('foral');l.href=r.url;l.hidden=false;
    ans.textContent='Toque no botao verde e salve a pagina na tela inicial. Nao mande esse link para ninguem.';
  }catch(e){ans.textContent='sem resposta do Zé'}
};
const artemp=el<HTMLSelectElement>('artemp');
for(let g=16;g<=30;g++)artemp.add(new Option(g+'\u00b0',String(g)));
artemp.onchange=async()=>{const g=artemp.value;artemp.value='';
  if(g)await peloBotao('air_conditioner',{action:'temp',temperature:+g},'')};
document.querySelectorAll<HTMLElement>('[data-asp]').forEach(b=>b.onclick=async()=>{
  ans.textContent='...';const r=await mexerAsp(b.dataset.asp!);ans.textContent=r.erro?'Nao consegui: '+r.erro:r.fala||''});
el('bcanc').onclick=()=>peloBotao('pool_pump',{action:'cancelar'},'');
el('bver').onclick=()=>peloBotao('pool_pump',{action:'estado'},'');
const bconf=el<HTMLElement>('bconf');
setInterval(()=>{bconf.hidden=agentOn||!bomba||Date.now()-bomba.em>60000},200);   // SIM/NAO so enquanto ele espera a resposta
const CASA_BOTOES=document.querySelectorAll<HTMLButtonElement>('[data-casa]');
function pintarCasa(b:HTMLButtonElement,r:any){
  b.classList.toggle('ligado',!!r?.ligado);b.setAttribute('aria-pressed',String(!!r?.ligado));
  b.querySelector('small')!.textContent=!r||r.erro?'sem resposta':b.dataset.casa==='luz'?(r.ligado?'acesa':'apagada'):r.ligado?'ligado':'desligado';
}
async function verCasa(){for(const b of CASA_BOTOES)pintarCasa(b,await req('/casa?c=estado&d='+b.dataset.casa))}
CASA_BOTOES.forEach(b=>b.onclick=async()=>{
  b.disabled=true;
  const r=await mexerCasa(b.dataset.casa,'alternar');
  pintarCasa(b,r);ans.textContent=r.erro?'Nao consegui: '+r.erro:r.fala||'';b.disabled=false;
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)verCasa()});   // podem ter mexido pelo CozyLife
verCasa();
go.onclick=()=>ask(q.value);
q.addEventListener('keydown',e=>{if(e.key==='Enter')ask(q.value)});
document.querySelectorAll<HTMLElement>('[data-q]').forEach(b=>b.onclick=()=>ask(b.dataset.q||''));
let dgKey='',dgUrl='',rec:MediaRecorder|null=null,chunks:Blob[]=[],gravando=false;
(async()=>{try{dgKey=await(await fetch('/dgkey')).text();
                dgUrl=await(await fetch('/dgurl')).text()}catch(e){}})();

async function transcrever(blob:Blob){
  ans.textContent='transcrevendo...';
  try{
    const r=await fetch(dgUrl,{method:'POST',
      headers:{'Authorization':'Token '+dgKey,'Content-Type':blob.type||'audio/webm'},
      body:blob});
    const j=await r.json();
    const t=j?.results?.channels?.[0]?.alternatives?.[0]?.transcript||'';
    if(!t.trim()){ans.textContent='nao entendi nada';return}
    ans.textContent='\u201c'+t+'\u201d';
    ask(t);
  }catch(e){ans.textContent='falhou ao transcrever'}
}

async function gravar(){
  // getUserMedia so existe em contexto seguro; http em IP local nao e um
  if(!navigator.mediaDevices?.getUserMedia){
    ans.innerHTML='o navegador bloqueia o microfone em http.<br><br>'+
      '1) abra <b>chrome://flags</b><br>'+
      '2) procure <b>Insecure origins treated as secure</b><br>'+
      '3) <b>DIGITE NA CAIXA DE TEXTO</b> (so mudar para Ativado nao basta):'+
      '<br><br><b style="font-size:17px">http://'+location.host+'</b><br><br>'+
      '4) deixe em Ativado e feche o Chrome pelos apps recentes';
    return;
  }
  try{
    const st=await navigator.mediaDevices.getUserMedia({audio:true});
    const gr=rec=new MediaRecorder(st);chunks=[];
    gr.ondataavailable=e=>chunks.push(e.data);
    gr.onstop=()=>{st.getTracks().forEach(t=>t.stop());
                    transcrever(new Blob(chunks,{type:gr.mimeType}))};
    gr.start();gravando=true;
    voz.style.background='#ef4444';voz.textContent='\u23f9';
    ans.textContent='ouvindo... toque para parar';
    setTimeout(()=>{if(gravando)parar()},8000);   // trava de seguranca
  }catch(e){ans.textContent='sem permissao pro microfone'}
}
function parar(){
  gravando=false;
  voz.style.background='#3b82f6';voz.textContent='\ud83c\udfa4';
  if(rec&&rec.state!=='inactive')rec.stop();
}
voz.onclick=()=>gravando?parar():gravar();
let versao='';
setInterval(async()=>{
  const d=await req('/estado');
  if(d&&d.v){                                  // a placa foi regravada: troca a pagina velha pela nova
    if(versao&&versao!==d.v&&!agentOn)return location.reload();
    versao=versao||d.v;
  }
  draw(d);
},600);

// ================= VOICE AGENT (Deepgram) =================
// O celular fala direto com o Deepgram por um WebSocket: ouve, pensa (Gemini
// gerenciado por eles) e responde com a voz do Deepgram. O ESP32 so recebe cara e texto.
let agentOn=false,ws:WebSocket|null=null,ctxIn:AudioContext|null=null,ctxOut:AudioContext|null=null,
    micStream:MediaStream|null=null,proc:ScriptProcessorNode|null=null;
let lastCup='';
// trava do WhatsApp: so envia se o usuario FALOU depois do rascunho, e falou confirmando
let lastUserAt=0,lastUserText='',waDraftAt=0,lastErr='';
