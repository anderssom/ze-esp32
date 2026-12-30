// ---- tocar no bipe pela pagina de casa. As notas ficam em notas.ts ----
let tocandoAte=0,musicaN=0;
async function tocarMusica(nome:string,notas='',bpm?:number):Promise<Resposta>{
 const n=++musicaN,l=notas?notasParaHz(notas,bpm):MUSICAS[nome]&&notasParaHz(MUSICAS[nome][1],MUSICAS[nome][0]);
 if(!l)return {erro:'melodia invalida. Use notas como "C5:1 D#5:.5 R:1", ate 160 notas'};
 (async()=>{                              // na conversa, espera ele terminar a frase
  for(let i=0;agentOn&&i<60&&(i<15||falandoAgora());i++)await new Promise(r=>setTimeout(r,200));
  if(n!==musicaN)return;
  const r=await req('/tune?n='+l);
  if(r&&r.ok){tocandoAte=Date.now()+r.ms;if(agentOn)touchIdle()}
 })();
 return {ok:true,tocando:notas?'melodia propria':nome};
}
function pararMusica(){musicaN++;tocandoAte=0;esp('/tune');return {ok:true}}
