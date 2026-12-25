// Junta index.html + style.css + build/app.js, comprime e gera ../pagina.h, que o sketch inclui.
import {readFileSync as ler,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const aqui=f=>new URL(f,import.meta.url);
const js=ler(aqui('build/app.js'),'utf8');
if(js.includes('</script'))throw new Error('o codigo nao pode conter </script');
const html=ler(aqui('index.html'),'utf8')
  .replace('/*css*/',()=>ler(aqui('style.css'),'utf8').replace(/\/\*.*?\*\//gs,'').replace(/\n\s*/g,''))
  .replace('/*js*/',()=>js);
writeFileSync(aqui('build/index.html'),html);
const bytes=(nome,b)=>`static const uint8_t ${nome}[] PROGMEM = {`+
  [...b].map((x,i)=>(i%32?'':'\n')+x).join(',')+'\n};\n';
const gz=gzipSync(html,{level:9});
writeFileSync(aqui('../pagina.h'),'// GERADO por "npm run build" dentro de web/. Nao edite: mude os arquivos em web/.\n#pragma once\n'+
  bytes('PAGE_GZ',gz)+bytes('APP_JSON',ler(aqui('app.json')))+bytes('ICONE',ler(aqui('../assets/icone.png'))));
console.log(`pagina: ${html.length} -> ${gz.length} bytes comprimida`);
