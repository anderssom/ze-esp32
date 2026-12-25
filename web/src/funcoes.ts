const FUNCS=[
 {name:'get_time',description:'Hora e data atuais onde o Zé esta',
  parameters:{type:'object',properties:{}}},
 {name:'get_weather',description:'Temperatura, umidade e condicao do tempo agora na cidade do Zé',
  parameters:{type:'object',properties:{}}},
 {name:'get_crypto',description:'Cotacao atual de uma criptomoeda em reais, com variacao de 24h',
  parameters:{type:'object',properties:{coin:{type:'string',
   description:'id da CoinGecko em minusculas: bitcoin, ethereum, solana, dogecoin, cardano...'}},
   required:['coin']}},
 {name:'set_expression',
  description:'Muda a expressao do rosto do Zé e segura por alguns segundos. Use para reagir '+
              'com emocao na conversa e SEMPRE que pedirem uma cara: modo feliz, fique feliz, sorria, fica bravo, '+
              'faz cara de triste, finge surpresa, cara de sono, fica curioso.',
  parameters:{type:'object',properties:{
   mood:{type:'string',enum:['neutro','feliz','triste','bravo','sono','curioso','surpreso']},
   seconds:{type:'number',description:'quanto tempo segurar, de 2 a 30. Padrao 6.'}},
   required:['mood']}},
 {name:'play_song',
  description:'Toca uma musica no seu buzzer (bipes, uma nota por vez). Prontas: parabens, jingle_bells, '+
              'noite_feliz, ode_alegria, brilha_brilha, fur_elise. Para qualquer outro pedido use '+
              'song=propria e componha em notes uma melodia curta e original no clima pedido.',
  parameters:{type:'object',properties:{
   song:{type:'string',enum:['parabens','jingle_bells','noite_feliz','ode_alegria','brilha_brilha','fur_elise','propria']},
   notes:{type:'string',description:'so para propria: de 12 a 60 notas separadas por espaco, no formato nota+oitava:tempos. '+
          'Ex: "C5:1 D#5:.5 G5:.5 R:1". R e pausa. Use oitavas 4 a 6'},
   bpm:{type:'number',description:'so para propria: velocidade, de 60 a 240'}},
   required:['song']}},
 {name:'stop_song',description:'Para a musica do buzzer.',parameters:{type:'object',properties:{}}},
 {name:'mac_open',
  description:'Abre um app ou site no computador do usuario. Apps: whatsapp, claude, vscode (Visual Studio '+
              'Code), arduino (Arduino IDE). Sites: agenda (Google Agenda), gmail, drive (Google Drive), '+
              'instagram (perfil mrfab.dev), youtube.',
  parameters:{type:'object',properties:{target:{type:'string',
   enum:['whatsapp','claude','vscode','arduino','agenda','gmail','drive','instagram','youtube']}},
   required:['target']}},
 {name:'wa_draft',
  description:'Escreve uma mensagem no chat que esta aberto no WhatsApp do Mac, SEM enviar. '+
              'Depois leia o texto em voz alta e pergunte se pode enviar.',
  parameters:{type:'object',properties:{text:{type:'string',description:'a mensagem exata'}},
   required:['text']}},
 {name:'wa_send',
  description:'Envia o rascunho do WhatsApp. So chame depois que o usuario confirmar explicitamente '+
              'em voz, com algo como "pode enviar".',
  parameters:{type:'object',properties:{draft_id:{type:'string',description:'o draft_id devolvido por wa_draft'}},
   required:['draft_id']}},
 {name:'wa_cancel',description:'Apaga o rascunho que esta na caixa de mensagem do WhatsApp.',
  parameters:{type:'object',properties:{}}},
 {name:'find_image',
  description:'Procura fotos reais de uso livre (Openverse) e devolve os enderecos. Use SEMPRE que a '+
              'pagina precisar de foto, e depois coloque no HTML exatamente a url devolvida. '+
              'Nunca invente endereco de imagem.',
  parameters:{type:'object',properties:{
   query:{type:'string',description:'o que procurar, em ingles da resultados melhores'},
   count:{type:'number',description:'quantas opcoes, de 1 a 5. Padrao 3'}},
   required:['query']}},
 {name:'page_read',
  description:'Le o HTML atual da pagina que voce esta criando. Chame antes de qualquer alteracao.',
  parameters:{type:'object',properties:{}}},
 {name:'page_write',
  description:'Grava a pagina HTML inteira (substitui tudo). O Chrome e o VS Code atualizam sozinhos.',
  parameters:{type:'object',properties:{html:{type:'string',
   description:'documento HTML COMPLETO, de <!doctype html> ate </html>, com o CSS dentro de <style>'}},
   required:['html']}},
 {name:'page_open',
  description:'Abre a pagina no VS Code (para ver o codigo) ou no Chrome (para ver como ficou).',
  parameters:{type:'object',properties:{where:{type:'string',enum:['vscode','chrome']}},
   required:['where']}},
 {name:'mac_search',
  description:'Pesquisa algo no Google ou no YouTube, abrindo o resultado no computador.',
  parameters:{type:'object',properties:{
   site:{type:'string',enum:['google','youtube']},
   query:{type:'string',description:'o que pesquisar'}},
   required:['site','query']}},
 {name:'air_conditioner',
  description:'Controla o ar-condicionado da casa: ligar, desligar ou mudar a temperatura.',
  parameters:{type:'object',properties:{
   action:{type:'string',enum:['ligar','desligar','temp','estado']},
   temperature:{type:'integer',description:'16 a 30 graus, so quando action for temp'}},
   required:['action']}},
 {name:'alarm',
  description:'Alarmes, timers e lembretes, que tocam no buzzer na hora marcada. criar: use in_minutes para "daqui a X"; '+
              'senao time (e date so se disserem um dia; chame get_time antes para calcular a data; days so se for repetir). '+
              'parar: silencia o que esta tocando. soneca: toca de novo em 10 minutos. Para cancelar um, use o id de listar.',
  parameters:{type:'object',properties:{
   action:{type:'string',enum:['criar','listar','cancelar','parar','soneca']},
   in_minutes:{type:'number',description:'daqui a quantos minutos; aceita fracao, 0.5 = 30 segundos'},
   time:{type:'string',description:'HH:MM em 24 horas'},
   date:{type:'string',description:'AAAA-MM-DD'},
   days:{type:'string',description:'todos, uteis, fim_de_semana, ou lista: seg,qua,sex'},
   label:{type:'string',description:'motivo curto, se disserem'},
   song:{type:'string',enum:['parabens','jingle_bells','noite_feliz','ode_alegria','brilha_brilha','fur_elise'],
         description:'so se pedirem uma musica no alarme'},
   id:{type:'integer'},all:{type:'boolean',description:'true so para cancelar todos'}},
   required:['action']}},
 {name:'vacuum',
  description:'Os dois aspiradores robo da casa. ligar: comeca a limpar. parar. base: volta para o carregador. achar: apita. '+
              'Se nao disserem qual ao ligar, parar, mandar para a base ou achar, pergunte: 1, 2 ou os dois.',
  parameters:{type:'object',properties:{
   which:{type:'string',enum:['1','2','os dois']},action:{type:'string',enum:['ligar','parar','base','achar','estado']}},
   required:['which','action']}},
 {name:'create_task',
  description:'Marca compromisso na Agenda, cria tarefa no Task Master ou cartao no DevKanban. Use quando pedirem para agendar, marcar, anotar ou '+
              'criar tarefa. NAO calcule datas: copie em when as palavras da pessoa. Chame uma vez so por pedido.',
  parameters:{type:'object',properties:{
   app:{type:'string',enum:['agenda','taskmaster','devkanban'],description:'agenda: consulta, reuniao, evento, compromisso com dia marcado (precisa de when). taskmaster: tarefa ou anotacao. devkanban so se disserem DevKanban, kanban, cartao ou projeto'},
   title:{type:'string',description:'o que fazer, curto, sem o dia e a hora'},
   when:{type:'string',description:'dia e hora como a pessoa disse: "sexta as 10h", "amanha as 3 da tarde", "dia 5". Vazio se nao disse'}},
   required:['app','title']}},
 {name:'pool_pump',
  description:'Bomba da piscina: ligar, desligar ou ver o estado. Para ligar e desligar o sistema exige confirmacao: '+
              'a primeira chamada nao faz nada e devolve a pergunta; depois que a pessoa disser sim, chame de novo igual.',
  parameters:{type:'object',properties:{action:{type:'string',enum:['ligar','desligar','estado']}},
   required:['action']}},
 {name:'home_device',
  description:'Luz e ventilador da casa: ligar, desligar ou ver o estado. "acende a luz", sem dizer cor, e esta aqui. '+
              'O ventilador nao tem controle de velocidade.',
  parameters:{type:'object',properties:{device:{type:'string',enum:['luz','ventilador']},
   action:{type:'string',enum:['ligar','desligar','estado']}},
   required:['device','action']}},
 {name:'set_light',
  description:'Controla as luzes coloridas do proprio Zé (semaforo), nao a da casa. Use quando pedirem para acender, apagar ou '+
              'piscar a luz vermelha, amarela ou verde. A luz fica assim ate outro pedido. '+
              'automatico devolve as luzes para seguirem o humor dele.',
  parameters:{type:'object',properties:{
   color:{type:'string',enum:['verde','amarelo','vermelho','todas','apagar','automatico']},
   blink:{type:'boolean',description:'true para piscar'}},
   required:['color']}},
 {name:'cup_start',
  description:'Comeca a vigiar o copo: mede o copo VAZIO embaixo do sensor e depois acompanha a '+
              'agua subindo com luzes e bipes. O proprio sistema avisa quando encher.',
  parameters:{type:'object',properties:{}}},
 {name:'cup_stop',description:'Para de vigiar o copo.',parameters:{type:'object',properties:{}}},
 {name:'rps_start',
  description:'Comeca uma rodada de pedra, papel e tesoura: contagem 3,2,1 no display e nas luzes, '+
              'braco balancando, e revela a jogada do Zé, sorteada pelo hardware. So retorna '+
              'depois da revelacao.',
  parameters:{type:'object',properties:{}}},
 {name:'rps_play',
  description:'Informa o que o usuario jogou na rodada atual. O Zé calcula quem ganhou e '+
              'atualiza o placar. Use o resultado retornado; nunca calcule sozinho.',
  parameters:{type:'object',properties:{user_choice:{type:'string',enum:['pedra','papel','tesoura']}},
   required:['user_choice']}},
 {name:'rps_reset',description:'Zera o placar do pedra, papel e tesoura.',
  parameters:{type:'object',properties:{}}},
 {name:'move_arm',
  description:'Mexe o braco do Zé. wave = dar tchau/acenar, spin = girar o braco, '+
              'dance = dancinha. Use quando pedirem para mexer o braco, acenar, dar tchau ou dancar.',
  parameters:{type:'object',properties:{action:{type:'string',enum:['wave','spin','dance']}},
   required:['action']}},
 {name:'show_on_display',
  description:'Mostra um texto curto no display do Zé e muda a expressao dele. '+
              'Use SEMPRE que informar hora, clima ou cotacao, antes de falar o valor.',
  parameters:{type:'object',properties:{
   text:{type:'string',description:'ate 40 caracteres, sem acentos. Ex: BTC R$ 612.300'},
   mood:{type:'string',enum:['neutro','feliz','triste','bravo','curioso','surpreso']}},
   required:['text']}}
];

async function runFn(name:string,a:Args):Promise<Resposta>{
 if(name==='get_time'){
   const d=new Date();
   return {hora:d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}),
           iso:d.toLocaleDateString('sv-SE'),
           data:d.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})};
 }
 if(name==='get_weather'){
   const r=await(await fetch('https://api.open-meteo.com/v1/forecast?latitude='+cfg.lat+
     '&longitude='+cfg.lon+'&current=temperature_2m,relative_humidity_2m,weather_code')).json();
   const c=r.current;
   return {cidade:cfg.city,temperatura_c:c.temperature_2m,umidade_pct:c.relative_humidity_2m,
           condicao:WX[c.weather_code]||('codigo '+c.weather_code)};
 }
 if(name==='get_crypto'){
   const id=String(a.coin||'bitcoin').toLowerCase().trim();
   const r=await(await fetch('https://api.coingecko.com/api/v3/simple/price?ids='+
     encodeURIComponent(id)+'&vs_currencies=brl&include_24hr_change=true')).json();
   if(!r[id])return {erro:'moeda nao encontrada: '+id};
   return {moeda:id,preco_brl:r[id].brl,variacao_24h_pct:+(r[id].brl_24h_change||0).toFixed(2)};
 }
 if(name==='set_expression'){
   if(Date.now()<humorAte)return {ok:true,expressao:MOODS[humorNum]};   // a pessoa pediu uma cara: a IA nao troca
   const m=Math.max(0,MOODS.indexOf(a.mood||'feliz'));
   const ms=Math.round(Math.min(30,Math.max(2,+a.seconds||6))*1000);
   esp('/mood?m='+m+'&hold='+ms);
   return {ok:true,expressao:a.mood};
 }
 if(name==='find_image'){
   const q=String(a.query||'').trim();
   if(!q)return {erro:'diga o que procurar'};
   const n=Math.min(5,Math.max(1,Math.round(+a.count||3)));
   try{
     const r=await(await fetch('https://api.openverse.org/v1/images/?q='+encodeURIComponent(q)+
       '&page_size='+n+'&license_type=commercial&mature=false')).json();
     const fotos=(r.results||[]).map((x:any)=>({url:x.url,titulo:x.title,autor:x.creator,licenca:x.license}));
     return fotos.length?{fotos}:{erro:'nao achei foto de '+q};
   }catch(e){return {erro:'busca de imagens indisponivel agora'}}
 }
 if(name==='wa_draft'){
   const r=await ponte('/wa/draft',{text:a.text||''});
   if(r.ok)waDraftAt=Date.now();
   return r;
 }
 if(name==='wa_send'){
   if(lastUserAt<=waDraftAt)
     return {erro:'bloqueado: o usuario ainda nao confirmou. Leia o rascunho e pergunte se pode enviar.'};
   if(!WA_SIM.test(lastUserText)||WA_NAO.test(lastUserText))
     return {erro:'bloqueado: a ultima fala do usuario nao foi uma confirmacao clara. Pergunte de novo.'};
   const r=await ponte('/wa/send',{draft_id:a.draft_id||''});
   if(r.ok)waDraftAt=Date.now();          // o proximo envio precisa de nova confirmacao
   return r;
 }
 if(name==='wa_cancel')return await ponte('/wa/cancel',{});
 if(name==='page_read'||name==='page_write'||name==='page_open'){
   const B='http://127.0.0.1:8765';
   try{
     if(name==='page_read')return await(await fetch(B+'/page/read')).json();
     if(name==='page_open')return await(await fetch(B+'/page/open?where='+encodeURIComponent(a.where||''))).json();
     return await(await fetch(B+'/page/write',{method:'POST',headers:{'Content-Type':'application/json'},
                                              body:JSON.stringify({html:a.html||''})})).json();
   }catch(e){return {erro:'a ponte linux/cozmo_linux.py nao esta rodando no computador, ou a conversa nao esta aberta nele'}}
 }
 if(name==='mac_open'||name==='mac_search'){
   const u=name==='mac_open'?'/open?t='+encodeURIComponent(a.target||'')
          :'/search?site='+encodeURIComponent(a.site||'')+'&q='+encodeURIComponent(a.query||'');
   try{return await(await fetch('http://127.0.0.1:8765'+u)).json()}
   catch(e){return {erro:'a ponte linux/cozmo_linux.py nao esta rodando no computador, ou a conversa nao esta aberta nele'}}
 }
 if(name==='air_conditioner')return await mexerAr(a.action,a.temperature);
 if(name==='alarm')return await alarme(a);
 if(name==='create_task'){
   const titulo=String(a.title||'').trim().slice(0,200),w=String(a.when||'').trim(),q=lerQuando(w);
   if(titulo.length<2)return {erro:'faltou o nome da tarefa. Pergunte'};
   if(!q||w&&!q.quando)return {erro:'nao entendi o dia ou a hora. Pergunte de novo e nao crie ainda'};
   return await criarTarefa({app:/kanban/i.test(String(a.app))?'dev':/agenda/i.test(String(a.app))?'agenda':'task',titulo,quando:q.quando,semHora:q.semHora});
 }
 if(name==='vacuum'){const w=String(a.which||'');return await mexerAsp(w==='os dois'?['asp1','asp2']:w==='1'||w==='2'?['asp'+w]:[],String(a.action))}
 if(name==='pool_pump')return await mexerBomba(a.action);
 if(name==='home_device'){const r=await mexerCasa(a.device,a.action);verCasa();return r}
 if(name==='play_song')return await tocarMusica(a.song,a.song==='propria'?(a.notes||'?'):'',a.bpm);
 if(name==='stop_song')return pararMusica();
 if(name==='set_light'){
   const c=a.color==='automatico'?'auto':(a.color||'auto');
   esp('/light?c='+encodeURIComponent(c)+'&b='+(a.blink?1:0));
   return {ok:true,luz:a.color,piscando:!!a.blink};
 }
 if(name==='cup_start')
   return await req('/cup?a=start')||{erro:'sem resposta do Zé'};
 if(name==='cup_stop')
   return await req('/cup?a=stop')||{erro:'sem resposta do Zé'};
 if(name==='rps_start'){
   await req('/rps?a=start');
   for(let i=0;i<40;i++){                       // contagem leva ~2.4s
     await new Promise(r=>setTimeout(r,200));
     const d=await req('/rps?a=state');
     if(d&&d.fase!=='contagem')return {ze_jogou:d.cozmo,placar:d.placar};
   }
   return {erro:'o Zé nao revelou a jogada a tempo'};
 }
 if(name==='rps_play')
   return await req('/rps?a=play&u='+encodeURIComponent(a.user_choice||''))||{erro:'sem resposta do Zé'};
 if(name==='rps_reset')
   return await req('/rps?a=reset')||{erro:'sem resposta do Zé'};
 if(name==='move_arm'){
   esp('/arm?a='+encodeURIComponent(a.action||'wave'));
   return {ok:true,acao:a.action};
 }
 if(name==='show_on_display'){
   const m=Math.max(0,MOODS.indexOf(a.mood||'feliz'));
   esp('/show?t='+encodeURIComponent(a.text||'')+'&m='+m);
   return {ok:true};
 }
 return {erro:'funcao desconhecida'};
}
