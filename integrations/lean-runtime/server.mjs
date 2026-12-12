import http from "node:http";
import {execFile} from "node:child_process";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";

const BINARY="/usr/local/bin/guardian";
const PIN="ea51e31c4702432bc9f805b5a2bccaab220d2e923146361ac086510890351b97";
const LIMIT=128;
const verified=()=>createHash("sha256").update(readFileSync(BINARY)).digest("hex")===PIN;
const reply=(res,status,data)=>{
 if(res.destroyed||res.writableEnded)return;
 res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
 res.end(JSON.stringify({...data,authorizesExecution:false,certifiesSkill:false}));
};
const denied=(res,status=403)=>reply(res,status,{decision:"denied"});
export function createRestrictedServer(){
 if(!verified())throw new Error("Guardian executable digest mismatch");
 let busy=false;
 const server=http.createServer((req,res)=>{
  if(req.method==="GET"&&req.url==="/health")return reply(res,200,{ok:true,mode:"restricted-decision-markers",binarySha256:PIN});
  if(req.url!=="/v1/guardian/decision")return denied(res,404);
  if(req.method!=="POST")return denied(res,405);
  if(req.headers["content-type"]!=="text/plain")return denied(res,415);
  if(busy){req.resume();return denied(res,503);}
  busy=true;
  let active=true;
  const release=()=>{if(active){active=false;busy=false;}};
  const fail=status=>{release();denied(res,status);};
  let size=0;const chunks=[];
  const timer=setTimeout(()=>{if(active){fail(408);req.destroy();}},2000);
  req.on("aborted",()=>{clearTimeout(timer);release();});
  req.on("error",()=>{clearTimeout(timer);release();});
  req.on("data",chunk=>{
   if(!active)return;
   size+=chunk.length;
   if(size>LIMIT){clearTimeout(timer);fail(413);req.resume();return;}
   chunks.push(chunk);
  });
  req.on("end",()=>{
   clearTimeout(timer);
   if(!active)return;
   const input=Buffer.concat(chunks);
   // No shell, arbitrary executable, arguments, inherited secrets or callback.
   const child=execFile(BINARY,[],{env:{},cwd:"/",timeout:2000,maxBuffer:128,encoding:"utf8"},(err,stdout,stderr)=>{
    release();
    if(err||stderr)return denied(res,503);
    if(stdout==="inspection\n")return reply(res,200,{decision:"inspection"});
    if(stdout==="paperSimulation\n")return reply(res,200,{decision:"paperSimulation"});
    return denied(res);
   });
   child.stdin.on("error",()=>child.kill());
   child.stdin.end(input);
  });
 });
 server.requestTimeout=3000;server.headersTimeout=3000;server.keepAliveTimeout=1000;
 return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 createRestrictedServer().listen(Number(process.env.PORT||8080),"0.0.0.0");
}
