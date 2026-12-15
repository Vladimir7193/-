import https from 'node:https';
import {HttpsProxyAgent} from 'https-proxy-agent';
import {SocksProxyAgent} from 'socks-proxy-agent';
export function marketAgent(proxy='') {
 if(!proxy)return new https.Agent({keepAlive:true});
 let u;try{u=new URL(proxy);}catch{throw Error('PROXY_FORMAT');}
 if(!['http:','https:','socks5:','socks5h:'].includes(u.protocol)||!u.hostname||u.search||u.hash||(u.pathname&&u.pathname!=='/'))throw Error('PROXY_FORMAT');
 return u.protocol.startsWith('socks')?new SocksProxyAgent(u):new HttpsProxyAgent(u);
}
export function getJson(route,params,agent) {
 return new Promise((resolve,reject)=>{
  const url=new URL(route,'https://api.bybit.com');url.search=new URLSearchParams(params);
  const req=https.get(url,{agent,headers:{'User-Agent':'HypeS1Local/1.0','Accept':'application/json'}},res=>{
   let text='',n=0;
   res.on('data',c=>{n+=c.length;if(n>8e6)req.destroy();else text+=c;});
   res.on('end',()=>{try{const j=JSON.parse(text);if(res.statusCode!==200||j.retCode!==0)throw Error();resolve(j);}catch{reject(Error(`BYBIT_HTTP_${Number(res.statusCode)||0}`));}});
   res.on('error',()=>reject(Error('BYBIT_NETWORK')));
  });req.setTimeout(12000,()=>req.destroy());req.on('error',()=>reject(Error('BYBIT_NETWORK')));
 });
}
