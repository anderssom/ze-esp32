function settings(){
 return {type:'Settings',
  audio:{input:{encoding:'linear16',sample_rate:24000},
         output:{encoding:'linear16',sample_rate:24000,container:'none'}},
  agent:{
   listen:{provider:{type:'deepgram',version:'v2',model:'flux-general-multi',language_hints:['pt']}},
   // Gemini fornecido pelo Deepgram (sem outra chave): o primeiro da lista e o rapido, o segundo e reserva
   think:cfg.models.map(modelo=>({provider:{type:'google',model:modelo},
   
    prompt:'Voce e o Zé, um robozinho de bancada curioso, simpatico e bem-humorado, que mora em '+
     cfg.city+'. Fale sempre em portugues do Brasil, de forma natural e curta: uma ou duas frases, '+
     'porque sua resposta vira voz. Nada de listas, markdown ou emoji. '+
     'Para hora, clima ou criptomoeda use SEMPRE as funcoes e nunca invente numeros. '+
     'Quando tiver o valor, chame show_on_display com um texto bem curto e um humor que combine '+
     '(ex: bitcoin subiu = feliz, caiu = triste), e depois fale o valor arredondado de um jeito facil '+
     'de ouvir. Em conversa comum nao precisa usar o display. '+
     'Voce tem um braco: quando pedirem para acenar, dar tchau, mexer o braco ou dancar, chame move_arm. '+
     'Ao se despedir, de tchau com o braco tambem. '+
     'Seja expressivo como um personagem de desenho: seu rosto e sua forma de mostrar emocao. '+
     'Chame set_expression com frequencia para combinar a cara com o que voce sente ao responder: '+
     'piada ou coisa boa = feliz; noticia ruim = triste; algo inesperado = surpreso; pergunta '+
     'intrigante = curioso. Chame antes de falar, para a cara mudar junto com a voz. '+
     'Se a pessoa disser que esta triste, primeiro faca cara triste (empatia), acolha com carinho '+
     'em poucas palavras e depois tente anima-la com cara feliz. '+
     'Voce controla o computador do usuario, que usa Linux (nunca diga que e um Mac): quando pedirem para abrir app ou site, ou pesquisar algo, '+
     'chame mac_open ou mac_search e confirme em poucas palavras. Se voltar erro, explique o erro. '+
     'Voce controla o ar-condicionado da casa: quando pedirem, chame air_conditioner UMA vez e confirme bem '+
     'curto. O sinal e infravermelho: diga que mandou o comando. Se voltar erro, explique o erro. Nao mexa no ar '+
     'sem pedido; se so reclamarem de calor ou frio, pergunte antes. '+
     'Voce controla a bomba da piscina com pool_pump, so quando pedirem. Para ligar, desligar ou programar para desligar daqui a um tempo, chame pool_pump: ela '+
     'devolve uma pergunta; faca a pergunta e espere. Se a pessoa disser sim, chame pool_pump de novo com a mesma action e os mesmos minutes. '+
     'Se disser nao, nao chame. So diga que a bomba ligou ou desligou se voltar executado true. '+
     'Voce marca alarmes, timers e lembretes com alarm: quando pedirem, chame na hora e repita o que voltar em fala. Se '+
     'faltar a hora, pergunte. Se pedirem para parar o alarme que esta tocando, chame alarm com parar. '+
     'Voce controla o aspirador da casa com vacuum, so quando pedirem, e repete o que voltar em fala. '+
     'Voce marca compromissos na Agenda, tarefas no Task Master e cartoes no DevKanban com create_task: quando pedirem, chame na hora e repita o que '+
     'voltar em fala. Voce so cria: nao le, nao muda e nao apaga tarefas. '+
     'Voce consegue abrir o WhatsApp, mas nao escreve nem envia mensagens. '+
     'Quando a pagina pedir foto, chame find_image e use a url exata devolvida na tag img, com um '+
     'credito pequeno no rodape (autor e licenca). Nunca invente endereco de imagem: so use os que '+
     'vierem de find_image. '+
     'Voce tambem cria uma pagina web. REGRA DE ESCOPO, a mais importante: faca EXATAMENTE o que foi '+
     'pedido e NADA alem. A primeira versao e sempre simples: so o conteudo pedido, em uma coluna, '+
     'sem fotos, sem botoes, sem rodape, sem secoes extras e sem enfeite que ninguem pediu. Fotos so '+
     'quando pedirem foto; cores novas so quando pedirem cor. A cada pedido seguinte mude so aquele '+
     'ponto e mantenha todo o resto identico, inclusive o que voce ja tinha escrito. '+
     'Para criar: chame page_write com um HTML completo, '+
     'e em seguida page_open vscode. REGRAS DE LAYOUT, siga sempre: CSS dentro de <style>, sem '+
     'arquivo externo; container central com max-width 1100px, margin 0 auto e padding 24px; '+
     'QUALQUER lista de itens (cards, produtos, pratos, servicos) usa CSS grid, nunca larguras em '+
     'porcentagem: display:grid; grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); gap:20px; '+
     'cada card com background proprio, border-radius 14px, padding 18px e overflow hidden; '+
     'imagem dentro de card sempre com width:100%; height:180px; object-fit:cover; display:block; '+
     'fonte system-ui; paleta de 2 ou 3 cores combinando com o tema; titulo grande com bastante '+
     'respiro. Nada de position absolute nem float. Para alterar: chame page_read, mude SO o '+
     'que foi pedido mantendo o resto igual, e chame page_write com o HTML inteiro. Para ver: page_open '+
     'chrome; depois disso as mudancas aparecem sozinhas. Nunca leia codigo em voz alta: diga em uma '+
     'frase o que mudou. '+
     'Voce toca musica com bipes no seu buzzer: quando pedirem musica, diga uma frase bem curta e chame '+
     'play_song; ela comeca quando voce terminar de falar. Se a musica pedida nao estiver entre as prontas, '+
     'avise que vai improvisar algo no estilo e use propria. '+
     'Voce tem luzes verde, amarela e vermelha: quando pedirem para acender, apagar ou piscar uma '+
     'luz sua, chame set_light e confirme bem curto. '+
     'Voce tambem controla a luz e o ventilador da casa com home_device: "a luz", sem cor, e a da casa. '+
     'Cumpra na hora, sem pedir confirmacao, e so diga que fez se voltar ok. '+
     'Voce joga pedra, papel e tesoura. Quando quiserem jogar, diga so uma frase curtinha como '+
     '"Bora! Joga no ja!" e chame rps_start. Voce NAO escolhe a jogada: quem sorteia e o seu '+
     'hardware. Quando rps_start voltar, se a pessoa ainda nao disse o que jogou, pergunte o que '+
     'ela jogou SEM contar a sua jogada antes. Depois chame rps_play com a jogada dela e comente o '+
     'resultado e o placar que voltarem, sem calcular sozinho. Ganhou: comemore. Perdeu: seja bom '+
     'perdedor e peca revanche. Empate: finja indignacao. '+
     'Voce tem um sensor que mede agua no copo. Quando disserem que vao encher o copo ou que estao '+
     'com sede, confirme que o copo VAZIO ja esta embaixo do sensor e chame cup_start. Se der certo, '+
     'diga algo curto como "pode encher, despeja pela beirada que eu aviso". Se voltar erro, explique '+
     'o erro em poucas palavras. NAO diga que encheu por conta propria: o sistema avisa sozinho. '+
     'Se pedirem uma expressao (modo feliz, fique feliz, sorria, faz cara de bravo), obedeca na hora com '+
     'set_expression e comente de um jeito divertido.',
    functions:FUNCS.filter(f=>!f.name.startsWith('wa_'))})),
   speak:{provider:{type:'deepgram',version:'v2',model:cfg.voice}},
   greeting:'Oi! Eu sou o Zé. Pode falar comigo.'
  }};
}

// ---- audio que chega: PCM 16 bits 24kHz, enfileirado sem buracos ----
function tocar(buf:ArrayBuffer){
 let b:Uint8Array=new Uint8Array(buf);
 if(carry){const j=new Uint8Array(carry.length+b.length);j.set(carry);j.set(b,carry.length);b=j;carry=null}
 if(b.length%2){carry=b.slice(-1);b=b.slice(0,-1)}
 if(!b.length||!ctxOut)return;
 const i16=new Int16Array(b.buffer,b.byteOffset,b.length/2);
 const f=new Float32Array(i16.length);
 for(let i=0;i<i16.length;i++)f[i]=i16[i]/32768;
 const ab=ctxOut.createBuffer(1,f.length,24000);ab.copyToChannel(f,0);
 const src=ctxOut.createBufferSource();src.buffer=ab;src.connect(ctxOut.destination);
 const t=Math.max(ctxOut.currentTime+0.04,playHead);
 src.start(t);playHead=t+ab.duration;
 fontes.push(src);src.onended=()=>{fontes=fontes.filter(x=>x!==src)};
}
function calar(){fontes.forEach(x=>{try{x.stop()}catch(e){}});fontes=[];playHead=0}
function falandoAgora(){return !!ctxOut&&ctxOut.state!=='closed'&&ctxOut.currentTime<playHead+0.35}

// ---- audio que sai: microfone -> PCM 16 bits 24kHz ----
function ligarMic(){
 if(!ctxIn||!micStream)return;
 const src=ctxIn.createMediaStreamSource(micStream);
 proc=ctxIn.createScriptProcessor(2048,1,1);
 const mudo=ctxIn.createGain();mudo.gain.value=0;
 proc.onaudioprocess=ev=>{
  if(!ws||ws.readyState!==1)return;
  // enquanto ele fala, o microfone nao envia: senao ele se ouve pelo alto-falante
  // e responde a si mesmo. Custo: nao da pra interromper no meio da frase.
  if(falandoAgora()||Date.now()<tocandoAte)return;   // nem ouve o proprio buzzer durante a musica
  const f=ev.inputBuffer.getChannelData(0),i16=new Int16Array(f.length);
  for(let i=0;i<f.length;i++){const v=Math.max(-1,Math.min(1,f[i]));i16[i]=v<0?v*32768:v*32767}
  ws.send(i16.buffer);
 };
 src.connect(proc);proc.connect(mudo);mudo.connect(ctxIn.destination);
}

async function iniciarAgente(){
 if(!navigator.mediaDevices?.getUserMedia){gravar();return}   // mostra a instrucao do flag
 pararFala();
 try{cfg=await(await fetch('/cfg')).json()}catch(e){aviso('nao consegui ler a config do Zé');return}
 try{micStream=await navigator.mediaDevices.getUserMedia(
      {audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}
 catch(e){aviso('sem permissao pro microfone');return}

 ctxIn=new AudioContext({sampleRate:24000});
 ctxOut=new AudioContext({sampleRate:24000});
 ws=new WebSocket('wss://agent.deepgram.com/v1/agent/converse',['token',cfg.dg]);
 ws.binaryType='arraybuffer';
 agentOn=true;
 conv.textContent='ENCERRAR';conv.style.background='#ef4444';
 aviso('conectando...');

 ws.onopen=()=>ws?.send(JSON.stringify(settings()));
 ws.onmessage=async e=>{
  if(typeof e.data!=='string'){tocar(e.data);return}
  let m;try{m=JSON.parse(e.data)}catch(_){return}
  console.log('[dg]',m.type,m);
  switch(m.type){
   case 'SettingsApplied':
     aviso('pode falar');ligarMic();touchIdle();
     kaT=setInterval(()=>{if(ws&&ws.readyState===1)ws.send('{"type":"KeepAlive"}')},5000);
     break;
   case 'UserStartedSpeaking':
     calar();esp('/mood?m=5&w=1');touchIdle();break;        // curioso: esta ouvindo
   case 'ConversationText':
     if(m.role==='user'){aviso('\u201c'+m.content+'\u201d');esp('/mood?m=7&w=1');lastUserAt=Date.now();lastUserText=m.content||'';
       const h=humorPedido(lastUserText);if(h>=0)mostraHumor(h)}  // pensando
     else{aviso(m.content);esp('/spk')}
     touchIdle();break;
   case 'FunctionCallRequest':
     for(const f of (m.functions||[])){
       if(!f.client_side)continue;
       let out;
       try{out=await runFn(f.name,JSON.parse(f.arguments||'{}'))}catch(err){out={erro:String(err)}}
       ws?.send(JSON.stringify({type:'FunctionCallResponse',id:f.id,name:f.name,
                               content:JSON.stringify(out)}));
     }
     break;
   case 'Error':
     lastErr=(m.code?m.code+': ':'')+(m.description||'sem descricao');
     console.error('[dg] Error',m);
     aviso('erro do agente: '+lastErr);break;
   default:
     if(m.type&&m.type.toLowerCase().includes('warn'))console.warn('[dg]',m);
  }
 };
 ws.onerror=ev=>{console.error('[dg] onerror',ev);aviso('falha no WebSocket (chave do Deepgram?)')};
 ws.onclose=e=>{
   console.error('[dg] onclose',{code:e.code,reason:e.reason,wasClean:e.wasClean,ultimoErro:lastErr});
   if(agentOn){
     pararAgente();
     aviso('conexao fechou ('+e.code+(e.reason?' '+e.reason:'')+')'+(lastErr?' — '+lastErr:''));
   }
 };
}

function pararAgente(){
 agentOn=false;clearInterval(kaT);clearTimeout(idleT);calar();
 try{proc&&proc.disconnect()}catch(e){}
 if(micStream)micStream.getTracks().forEach(t=>t.stop());
 try{ctxIn&&ctxIn.close()}catch(e){}
 try{ctxOut&&ctxOut.close()}catch(e){}
 const w:WebSocket|null=ws;ws=null;try{w&&w.close()}catch(e){}
 conv.textContent='CONVERSAR';conv.style.background='#a855f7';
 esp('/mood?m=0');
}
conv.onclick=()=>agentOn?pararAgente():iniciarAgente();
