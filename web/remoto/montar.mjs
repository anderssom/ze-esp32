// Copia o que nao e TypeScript para ../../docs, a pasta que o GitHub Pages publica.
import {copyFileSync as cp,readFileSync as ler,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const a=f=>new URL(f,import.meta.url),d=f=>a('../../docs/'+f);
cp(a('style.css'),d('style.css'));
// o numero muda junto com o arquivo: sem isso o celular mistura a pagina nova com o codigo antigo guardado
const v=f=>f+'?v='+createHash('sha256').update(ler(d(f))).digest('hex').slice(0,8);
writeFileSync(d('index.html'),ler(a('index.html'),'utf8').replace('src=app.js',()=>'src='+v('app.js')).replace('href=style.css',()=>'href='+v('style.css')));
cp(a('../../assets/icone.png'),d('icone.png'));writeFileSync(d('.nojekyll'),'');
writeFileSync(d('app.json'),JSON.stringify({name:'Zé - casa',short_name:'Zé casa',start_url:'./',scope:'./',display:'standalone',
  background_color:'#0b0b0b',theme_color:'#0b0b0b',icons:[{src:'icone.png',sizes:'512x512',type:'image/png'}]}));
