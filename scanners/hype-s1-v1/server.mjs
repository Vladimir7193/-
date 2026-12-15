import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {Store} from './store.mjs';
import {Scanner,DEFAULT,validateConfig} from './scanner.mjs';
import {marketAgent} from './network.mjs';
const HERE=path.dirname(fileURLToPath(import.meta.url));
export function dataDir(){return process.env.HYPE_DATA_DIR||path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),'.local','share'),'HypeS1Scanner');}
const CSP="default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
export function createServer(scanner,{dir=dataDir(),publicDir=path.join(HERE,'public')}={}) {
 const server=http.createServer(async(req,res)=>{
  const host=`127.0.0.1:${server.address().port}`,origin=`http://${host}`;
  const headers={'Content-Security-Policy':CSP,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store'};
  const reply=(code,data)=>{res.writeHead(code,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
  try{
   if(req.headers.host!==host||(req.headers.origin&&req.headers.origin!==origin)||req.headers['sec-fetch-site']==='cross-site')return reply(403,{error:'LOCAL_ONLY'});
   const url=new URL(req.url,origin);
   if(req.method==='GET'&&url.pathname==='/api/status')return reply(200,scanner.status());
   if(req.method==='GET'&&url.pathname==='/api/events')return reply(200,scanner.outputs.slice(-500).reverse());
   if(req.method==='GET'&&url.pathname==='/api/config')return reply(200,scanner.config);
   if(req.method==='GET'&&url.pathname==='/api/replay'){
    const file=path.join(dir,'latest-replay.json');return reply(200,fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{note:'No archive replay yet',signals:[]});
   }
   if(req.method==='POST'&&url.pathname.startsWith('/api/')){
    if(req.headers.origin!==origin||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return reply(403,{error:'ORIGIN_JSON_REQUIRED'});
    let text='',size=0;for await(const c of req){size+=c.length;if(size>20000)return reply(413,{error:'LIMIT'});text+=c;}
    let input;try{input=JSON.parse(text);}catch{return reply(400,{error:'JSON'});}
    if(url.pathname==='/api/control'){if(typeof input.running!=='boolean')return reply(400,{error:'BOOLEAN'});if(input.running)scanner.start();else scanner.pause();return reply(200,{running:scanner.running});}
    if(url.pathname==='/api/config'){
     let config;try{config=validateConfig(input);}catch{return reply(400,{error:'Укажите 1–5 USDT-символов, например HYPEUSDT.'});}
     const tmp=path.join(dir,'config.json.tmp');await fsp.writeFile(tmp,JSON.stringify(config),{mode:0o600});await fsp.rename(tmp,path.join(dir,'config.json'));
     return reply(200,{saved:true,restartRequired:true});
    }
    return reply(404,{error:'NOT_FOUND'});
   }
   const files={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css']};
   if(!['GET','HEAD'].includes(req.method)||!files[url.pathname])return reply(404,{error:'NOT_FOUND'});
   const [file,type]=files[url.pathname],body=await fsp.readFile(path.join(publicDir,file));res.writeHead(200,{...headers,'Content-Type':type+'; charset=utf-8'});res.end(req.method==='HEAD'?undefined:body);
  }catch{if(!res.headersSent)reply(500,{error:'LOCAL_ERROR'});else res.end();}
 });server.requestTimeout=15000;server.headersTimeout=10000;return server;
}
export async function main(){
 const dir=dataDir();fs.mkdirSync(dir,{recursive:true});fs.mkdirSync(path.join(dir,'private'),{recursive:true});
 const configFile=path.join(dir,'config.json');if(!fs.existsSync(configFile))fs.writeFileSync(configFile,JSON.stringify(DEFAULT,null,2),{mode:0o600});
 const config=validateConfig(JSON.parse(fs.readFileSync(configFile,'utf8')));
 const proxyFile=path.join(dir,'private','proxy.txt'),proxy=fs.existsSync(proxyFile)?fs.readFileSync(proxyFile,'utf8').trim():'';
 const store=new Store(dir);let scanner,server;
 try{
  const agent=marketAgent(proxy);scanner=new Scanner(store,config,{agent});server=createServer(scanner,{dir});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const url=`http://127.0.0.1:${server.address().port}/`;console.log(`READY ${url}`);console.log('Данные: '+dir);console.log('Только наблюдение. Закрытие консоли останавливает сканер. Ctrl+C — выход.');
  if(process.platform==='win32'&&!process.argv.includes('--no-browser')){const child=spawn('cmd.exe',['/d','/s','/c',`start "" "${url}"`],{stdio:'ignore',windowsHide:true});child.on('error',()=>console.log('Откройте READY вручную.'));}
  if(!process.argv.includes('--offline'))scanner.start();
  let closing=false;const stop=async()=>{if(closing)return;closing=true;server.close();await scanner.stop();store.close();};
  process.on('SIGINT',()=>stop().then(()=>process.exit(0)));process.on('SIGTERM',()=>stop().then(()=>process.exit(0)));
  return {server,scanner,store,stop};
 }catch(e){await scanner?.stop();server?.close();store.close();throw e;}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(()=>{console.error('START_FAILED: проверьте README, Node22+, config, writer.lock и целостность history. Секреты не выводятся.');process.exitCode=1;});
