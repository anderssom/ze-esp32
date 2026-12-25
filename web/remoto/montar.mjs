// Copia o que nao e TypeScript para ../../docs, a pasta que o GitHub Pages publica.
import {copyFileSync as cp,writeFileSync} from 'node:fs';
const a=f=>new URL(f,import.meta.url),d=f=>a('../../docs/'+f);
for(const f of ['index.html','style.css'])cp(a(f),d(f));
cp(a('../../assets/icone.png'),d('icone.png'));writeFileSync(d('.nojekyll'),'');
writeFileSync(d('app.json'),JSON.stringify({name:'Zé - casa',short_name:'Zé casa',start_url:'./',scope:'./',display:'standalone',
  background_color:'#0b0b0b',theme_color:'#0b0b0b',icons:[{src:'icone.png',sizes:'512x512',type:'image/png'}]}));
