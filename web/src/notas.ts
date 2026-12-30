// ---- musicas no bipe. Nota:tempos, R = pausa ----
const MUSICAS:Record<string,[number,string]>={
 parabens:[150,'G4:.75 G4:.25 A4 G4 C5 B4:2 G4:.75 G4:.25 A4 G4 D5 C5:2 G4:.75 G4:.25 G5 E5 C5 B4 A4 F5:.75 F5:.25 E5 C5 D5 C5:2'],
 jingle_bells:[200,'E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 E5 D5 D5 E5 D5:2 G5:2 E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 G5 G5 F5 D5 C5:4'],
 noite_feliz:[110,'G4:1.5 A4:.5 G4 E4:3 G4:1.5 A4:.5 G4 E4:3 D5:2 D5 B4:3 C5:2 C5 G4:3 A4:2 A4 C5:1.5 B4:.5 A4 G4:1.5 A4:.5 G4 E4:3 D5:2 D5 F5:1.5 D5:.5 B4 C5:3 E5:3 C5:1.5 G4:.5 E4 G4:1.5 F4:.5 D4 C4:4'],
 ode_alegria:[150,'E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 E5:1.5 D5:.5 D5:2 E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 D5:1.5 C5:.5 C5:2'],
 brilha_brilha:[140,'C5 C5 G5 G5 A5 A5 G5:2 F5 F5 E5 E5 D5 D5 C5:2 G5 G5 F5 F5 E5 E5 D5:2 G5 G5 F5 F5 E5 E5 D5:2 C5 C5 G5 G5 A5 A5 G5:2 F5 F5 E5 E5 D5 D5 C5:2'],
 fur_elise:[320,'E5 D#5 E5 D#5 E5 B4 D5 C5 A4:2 R C4 E4 A4 B4:2 R E4 G#4 B4 C5:2 R E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4:2 R C4 E4 A4 B4:2 R E4 C5 B4 A4:3']};
const SEMI:Record<string,number>={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
function notasParaHz(txt:string,bpm?:number|string):string{             // "E5:1.5" -> "659,450"; devolve '' se algo for invalido
 const beat=60000/Math.max(40,Math.min(400,Number(bpm)||140)),out=[];
 for(const x of String(txt).trim().split(/[\s,|]+/)){
  const m=/^(?:(R)|([A-G])([#b]?)([2-8]))(?::(\d*\.?\d+))?$/i.exec(x);if(!m)return '';
  const f=m[1]?0:440*Math.pow(2,(SEMI[m[2].toUpperCase()]+(m[3]==='#'?1:m[3]?-1:0)+12*(+m[4]-4)-9)/12);
  out.push(Math.round(f),Math.round(beat*(m[5]===undefined?1:+m[5])));
 }
 return out.length>320?'':out.join(',');
}
// "toca parabens" -> parabens; "toca uma musica" -> qualquer uma; "para a musica" -> stop; musica que nao tem -> ?; outra coisa -> ''
const NOME_MUSICA:Record<string,string>={parabens:'Parabéns',jingle_bells:'Jingle Bells',noite_feliz:'Noite Feliz',ode_alegria:'Ode à Alegria',brilha_brilha:'Brilha Brilha Estrelinha',fur_elise:'Für Elise'};
function musicaPedida(t:string):string{
 const f=t.toLowerCase().normalize('NFD').replace(/[^a-z ]/g,'').replace(/ +/g,' ').trim()
  .replace(/^(?:(?:oi|ei|o) )?(?:ze )?(?:por favor )?(?:pode )?/,'').replace(/(?: no bipe?| no buzzer| no ze| pra mim| para mim| ai| ze| agora| por favor)+$/,'');
 if(/^(?:para|pare|parar|chega|desliga|desligue)(?: de)?(?: tocar)?(?: a| com a)? musica$/.test(f))return 'stop';
 const m=/^(?:toca|toque|tocar|quero ouvir)(?: (.+))?$/.exec(f);if(!m)return '';
 const x=(m[1]||'').replace(/^(?:a |uma |um |o )?(?:(?:musica|cancao|musiquinha)(?: |$))?(?:de |do |da )?/,'');
 const nomes=Object.keys(MUSICAS);
 if(!x||/^(?:qualquer|alguma|outra)/.test(x))return nomes[Math.floor(Math.random()*nomes.length)];
 const i=[/^parabens(?: pra voce| para voce| a voce)?$/,/^(?:jingle bells?|bate o sino)$/,/^noite feliz$/,/^(?:ode )?a? ?alegria$/,/^brilha brilha(?: estrelinha)?$/,/^(?:fur|for|pour|para) (?:elise|elisa)$/].findIndex(e=>e.test(x));
 return i<0?'?':nomes[i];
}
