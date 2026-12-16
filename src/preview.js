import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
// samples/private.json chỉ nằm trên máy chủ dự án (không commit); bản clone dùng private.example.json.
const SAMPLE=existsSync(new URL('../samples/private.json',import.meta.url))?'../samples/private.json':'../samples/private.example.json';
const routes={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/core.js':['core.js','text/javascript'],'/style.css':['style.css','text/css'],'/samples.json':[SAMPLE,'application/json']};
const port=Number(process.env.PORT||4173);
createServer(async(req,res)=>{
  const route=Object.hasOwn(routes,req.url)?routes[req.url]:null;
  if(!route || !['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host) || req.method!=='GET') return res.writeHead(404).end();
  try{
    const data=await readFile(new URL(route[0],import.meta.url));
    res.writeHead(200,{'Content-Type':route[1]+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'"}).end(data);
  }catch{res.writeHead(500).end('Không đọc được tệp');}
}).listen(port,'127.0.0.1',()=>console.log('DevOrbit · http://127.0.0.1:'+port+' · Chỉ dùng thử trên máy'));
