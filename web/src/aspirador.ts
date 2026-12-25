// ---- aspirador: entender o pedido. Usado pela pagina de casa e pela de fora ----
// "liga o aspirador", "manda o aspirador para a base". A frase inteira tem que ser o pedido
function aspPedido(t:string):'ligar'|'parar'|'base'|'achar'|'estado'|null{
  const f=t.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g,'').replace(/ +/g,' ').trim()
    .replace(/^(?:ze )?(?:por favor )?(?:pode )?/,'').replace(/(?: agora| por favor)+$/,'');
  const m=/^(.*?)\b(?:o |do )?(?:robo )?aspirador(?: robo)?\b(.*)$/.exec(f);
  if(!m)return null;
  const antes=m[1].trim(),depois=m[2].trim();
  if(/^(?:voltar |ir )?(?:para |pra |pro |na |no |a )(?:a |o )?(?:base|carregador|carregar)$/.test(depois))
    return /^(?:mand|coloc|bot|lev|volt|poe|recolh)\w*$/.test(antes)?'base':null;
  if(/^mand(?:a|e|ar)$/.test(antes))return /^(?:limpar|aspirar)(?: a casa)?$/.test(depois)?'ligar':null;
  if(/^como$/.test(antes)&&/^esta$/.test(depois))return 'estado';
  if(depois&&!(depois==='esta'&&antes==='onde'))return null;
  return /^recolh(?:a|e|er)$/.test(antes)?'base'
    :/^(?:lig|inici|comec|acion)(?:a|ar|ue)$|^(?:inicie|comece|acione)$/.test(antes)?'ligar'
    :/^(?:para|pare|parar|pausa|pause|pausar|deslig(?:a|ue|ar))$/.test(antes)?'parar'
    :/^(?:cade|ach(?:a|e|ar)|encontr(?:a|e|ar)|apit(?:a|e|ar)|onde(?: esta)?)$/.test(antes)?'achar'
    :antes==='como esta'?'estado':null;
}
const falaAsp=(c:string,r:Record<string,any>)=>c==='achar'?'Mandei o aspirador apitar.':'O aspirador esta '+r.asp+(r.bateria===undefined?'':', com '+r.bateria+'% de bateria')+'.';
