// ---- os dois aspiradores: entender o pedido. Usado pela pagina de casa e pela de fora ----
type Asp='ligar'|'parar'|'base'|'achar'|'estado';
// "liga o aspirador 1", "manda os aspiradores para a base". A frase inteira tem que ser o pedido. quais vazio = nao disse qual
function aspPedido(t:string):{quais:string[];c:Asp}|null{
  const f=t.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g,'').replace(/ +/g,' ').trim()
    .replace(/^(?:ze )?(?:por favor )?(?:pode )?/,'').replace(/(?: agora| por favor)+$/,'');
  const m=/^(.*?)\b(?:o |os |do |dos )?(?:(dois|2) )?(?:robos? )?aspirador(es)?(?: robos?)?(?: (?:numero )?(1|2|um|dois))?\b(.*)$/.exec(f);
  if(!m)return null;
  const antes=m[1].trim(),depois=m[5].trim(),base=/^(?:voltar |ir )?(?:para |pra |pro |na |no |a )(?:a |o )?(?:base|carregador|carregar)$/.test(depois);
  const c:Asp|null=base&&/^(?:mand|coloc|bot|lev|volt|poe|recolh)\w*$/.test(antes)?'base'
    :/^(?:recolh)(?:a|e|er)$/.test(antes)&&!depois?'base'
    :/^mand(?:a|e|ar)$/.test(antes)&&/^(?:limpar|aspirar)(?: a casa)?$/.test(depois)?'ligar'
    :depois&&!/^(?:esta|estao)$/.test(depois)?null
    :/^(?:lig|inici|comec|acion)(?:a|ar|ue)$|^(?:inicie|comece|acione)$/.test(antes)&&!depois?'ligar'
    :/^(?:para|pare|parar|pausa|pause|pausar|deslig(?:a|ue|ar))$/.test(antes)&&!depois?'parar'
    :/^(?:cade|ach(?:a|e|ar)|encontr(?:a|e|ar)|apit(?:a|e|ar)|onde esta|onde estao)$/.test(antes)?'achar'
    :/^como (?:esta|estao)$/.test(antes)||antes==='como'?'estado':null;
  if(!c)return null;
  const n=m[4];
  return {c,quais:m[3]||m[2]?['asp1','asp2']:n?[n==='1'||n==='um'?'asp1':'asp2']:c==='estado'?['asp1','asp2']:[]};
}
const QUAL_ASP='qual deles? Diga aspirador 1, aspirador 2 ou os dois aspiradores';
function falaAsp(d:string,c:string,r:Record<string,any>){
  return 'Aspirador '+d.slice(3)+': '+(c==='achar'?'mandei apitar':r.asp+(r.bateria===undefined?'':', bateria em '+r.bateria+'%'))+'.';
}
