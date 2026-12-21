// 将官网和资源合成可离线打开的单文件，无第三方依赖。
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const read=file=>readFileSync(new URL('docs/'+file,root));
let page=read('index.html').toString().replace('<link rel="stylesheet" href="index.css">',()=>'<style>'+read('index.css')+'</style>');
const scripts=[];
page=page.replace(/<script src="([^"]+)" defer><\/script>/g,(_,file)=>{
  scripts.push('<script>'+read(file)+'</script>');return '';
});
page=page.replace('</body>',()=>scripts.join('\n')+'</body>');
const mime={webp:'image/webp',mp4:'video/mp4',svg:'image/svg+xml',woff2:'font/woff2'};
for(const file of new Set(page.match(/[\w-]+\.(?:webp|mp4|svg|woff2)\b/g))){
  page=page.replaceAll(file,'data:'+mime[file.split('.').pop()]+';base64,'+read(file).toString('base64'));
}
mkdirSync(new URL('offline/',root),{recursive:true});
writeFileSync(new URL('offline/denpa.html',root),page.replace(/[ \t]+$/gm,'').trimEnd()+'\n');

