// O que a placa e a ponte respondem, e os elementos da pagina que o codigo usa.
interface Estado{mood:string;think:boolean;ans:string;v?:string;cmd?:string;song?:string;notes?:string;bpm?:number;al:boolean;cup:string;pct:number}
interface Alarme{id:number;quando:string;dias:number;txt:string}
interface Config{dg:string;models:string[];voice:string;lat:number;lon:number;city:string}
interface ConviteInstalar extends Event{prompt():Promise<void>;userChoice:Promise<unknown>}
// argumentos vem do modelo de IA: nenhum tipo e garantido, por isso cada funcao confere o que recebeu
type Args=Record<string,any>;
interface Resposta{erro?:string;fala?:string;ok?:boolean;[k:string]:any}

function el<T extends HTMLElement=HTMLButtonElement>(id:string){
  const e=document.getElementById(id);
  if(!e)throw new Error('falta #'+id+' na pagina');
  return e as T;
}
const h=el<HTMLElement>('h'),ans=el<HTMLElement>('ans'),q=el<HTMLInputElement>('q');
const go=el('go'),voz=el('voz'),conv=el('conv'),instalar=el('instalar');
const altoca=el<HTMLElement>('altoca'),alpara=el('alpara'),alsono=el('alsono'),alok=el('alok');
const alh=el<HTMLInputElement>('alh'),ald=el<HTMLSelectElement>('ald'),allist=el<HTMLElement>('allist');
