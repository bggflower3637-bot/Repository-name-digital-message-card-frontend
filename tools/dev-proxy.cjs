// Local development only. Keep the original route allowlist and fixed API destination.
const https=require('node:https');
module.exports=function(app){
 app.use('/api',(req,res)=>{
  const route=req.url.split('?')[0];
  if(!['/card-concierge','/transcribe-audio','/health','/voice-samples/ash.mp3','/voice-samples/nova.mp3','/review-card','/create-checkout-session','/singing-options','/singing-videos'].includes(route)&&!/^\/singing-videos\/sing_[a-f0-9-]{36}$/.test(route)&&!/^\/orders\/(review_|order_)[a-zA-Z0-9-]+$/.test(route)&&!/^\/cards\/[a-f0-9]{64}$/.test(route)){
   res.writeHead(404,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'Not found'}));
  }
  const headers={...req.headers,host:'digital-message-card-server.onrender.com'};
  for(const name of ['origin','referer','cookie','connection'])delete headers[name];
  const upstream=https.request({hostname:'digital-message-card-server.onrender.com',path:req.url,method:req.method,headers},response=>{
   res.statusCode=response.statusCode;
   for(const [key,value] of Object.entries(response.headers))if(!['transfer-encoding','connection','set-cookie'].includes(key)&&value!==undefined)res.setHeader(key,value);
   response.pipe(res);
  });
  upstream.setTimeout(60000,()=>upstream.destroy());
  upstream.on('error',()=>{if(!res.headersSent){res.writeHead(502,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'The live test service is unavailable. Your text is still here.'}));}else res.destroy();});
  res.on('close',()=>{if(!res.writableEnded)upstream.destroy();});
  req.pipe(upstream);
 });
};
