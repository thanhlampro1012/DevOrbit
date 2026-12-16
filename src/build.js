import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {projectPublic,esc as h} from './core.js';
import {pathToFileURL} from 'node:url';

export async function build(input, folder) {
  const rows=projectPublic(input.projects,input.allowedHosts);
  const css=await readFile(new URL('style.css',import.meta.url),'utf8');
  const page=(title,desc,html,back='')=>`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(title)} · DevOrbit</title><meta name="description" content="${h(desc)}"><meta property="og:title" content="${h(title)}"><meta property="og:description" content="${h(desc)}"><link rel="stylesheet" href="${back}style.css"><main><a class="logo" href="${back}index.html">◉ DevOrbit</a>${html}</main></html>`;
  await mkdir(folder,{recursive:false});
  await writeFile(join(folder,'style.css'),css);
  await writeFile(join(folder,'index.html'),page('Sản phẩm','Ứng dụng và trò chơi',`<h1>Sản phẩm</h1><div class="grid">${rows.map(p=>`<a class="tile" href="p/${p.slug}/index.html"><small>${h(p.category)}</small><h2>${h(p.name)}</h2><p>${h(p.summary)}</p>Chi tiết →</a>`).join('')||'<p>Chưa có sản phẩm được công bố.</p>'}</div>`));
  for(const p of rows) {
    const path=join(folder,'p',p.slug);
    await mkdir(path,{recursive:true});
    const action=(link,text)=>link?`<a class="btn" rel="noopener noreferrer" href="${h(link)}">${h(text)}</a>`:'';
    const body=`<article><small>${h(p.category)}</small><h1>${h(p.name)}</h1><p class="lead">${h(p.summary)}</p><div class="actions">${action(p.demo,'Dùng thử')}${action(p.download,'Tải · '+p.downloadLabel)}${action(p.videoId?'https://www.youtube.com/watch?v='+p.videoId:'','Xem video demo')}</div><p>${h(p.body)}</p><ul>${p.features.map(f=>'<li>'+h(f)+'</li>').join('')}</ul></article>`;
    await writeFile(join(path,'index.html'),page(p.name,p.summary,body,'../../'));
  }
  return rows.length;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const catalog=JSON.parse(await readFile('samples/catalog.json','utf8'));
  const out='dist/public-'+Date.now();
  await mkdir('dist',{recursive:true});
  console.log(await build(catalog,out),'sản phẩm ·',out);
}
