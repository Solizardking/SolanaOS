import {test} from "node:test";
import assert from "node:assert/strict";
import {createRestrictedServer} from "./server.mjs";
test("real pinned executable is mandatory for every decision",async()=>{
 const s=createRestrictedServer();await new Promise(r=>s.listen(0,"127.0.0.1",r));
 const url="http://127.0.0.1:"+s.address().port;
 try{
  const h=await (await fetch(url+"/health")).json();assert.equal(h.ok,true);assert.equal(h.authorizesExecution,false);
  for(const [body,status,decision] of [["proofVerification\tinspect\n",200,"inspection"],["paperTrading\tsimulate\n",200,"paperSimulation"],["paperTrading\tsign\n",403,"denied"],["unknown\tinspect\n",403,"denied"],["paperTrading\tsimulate",403,"denied"],["x".repeat(129),413,"denied"]]){
   const res=await fetch(url+"/v1/guardian/decision",{method:"POST",headers:{"Content-Type":"text/plain"},body});
   assert.equal(res.status,status);const result=await res.json();assert.equal(result.decision,decision);assert.equal(result.authorizesExecution,false);assert.equal(result.certifiesSkill,false);
  }
  const bad=await fetch(url+"/v1/guardian/decision",{method:"POST",headers:{"Content-Type":"application/json"},body:'{"effect":"sign"}'});assert.equal(bad.status,415);
  assert.equal((await fetch(url+"/v1/guardian/decision")).status,405);
  assert.equal((await fetch(url+"/execute",{method:"POST"})).status,404);
 } finally {s.closeAllConnections();await new Promise(r=>s.close(r));}
});
