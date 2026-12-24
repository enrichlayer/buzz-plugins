import assert from "node:assert/strict";
import test from "node:test";
import worker, {Grant} from "../worker.mjs";
import {preview} from "../providers.mjs";
const base = "https://buzz-private-preview.verticalint-cloudflare.workers.dev";
const id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
function fixture(){
  const objects = new Map();
  const env = {
    INTERCOM_CLIENT_ID:"i",TWENTY_CLIENT_ID:"t",ACCESS_ID:"edge",ACCESS_SECRET:"edge-only",
    LIMIT:{limit:async()=>({success:true})},
    GRANTS:{idFromName:x=>x,get(name){
      if (!objects.has(name)){
        const store = new Map();
        store.setAlarm = async time => { store.alarm=time; };
        store.put = store.set.bind(store);
        store.deleteAll = async()=>store.clear();
        const grant = new Grant({storage:store,blockConcurrencyWhile:fn=>fn()},env);
        objects.set(name,{store,fetch:(url,init)=>grant.fetch(new Request(url,init))});
      }
      return objects.get(name);
    }}
  };
  return {env,objects,call:(path,options)=>worker.fetch(new Request(base+path,options),env)};
}
const post = (secret,body={}) => {
  const data = JSON.stringify(body);
  return {method:"POST",headers:{Authorization:"Bearer "+secret,"Content-Length":String(data.length)},body:data};
};
test("authorization, one-use pairing, viewer isolation, refresh, denial, and disconnect", async t=>{
  const {call,objects} = fixture();
  const response = await call("/start/twenty");
  const location = new URL(response.headers.get("location"));
  const state = location.searchParams.get("state");
  assert.equal(location.origin,"https://crm.verticalint.co");
  assert.equal(location.pathname,"/authorize");
  assert.equal(new URL((await call("/start/intercom")).headers.get("location")).href.split("?")[0],"https://mcp.intercom.com/authorize");
  assert.equal(location.searchParams.get("code_challenge_method"),"S256");
  const cb = "/callback/twenty?state="+state+"&code=ok";
  assert.equal((await call(cb)).status,400);
  let allowed=true;
  const send = t.mock.method(globalThis,"fetch",async(url,opts)=>{
    assert.equal(opts.redirect,"manual");
    if(url.endsWith("/oauth/token")){
      assert.equal(opts.headers["CF-Access-Client-Secret"],"edge-only");
      return Response.json({access_token:"viewer",token_type:"Bearer",refresh_token:"refresh",expires_in:1});
    }
    assert.equal(opts.headers.Authorization,"Bearer viewer");
    assert.equal(opts.headers["CF-Access-Client-Secret"],undefined);
    assert.equal(url,"https://crm.verticalint.co/rest/opportunities/"+id+"?depth=0&fields=id,name,stage");
    return allowed ? Response.json({data:{opportunity:{id,name:"Example",stage:"DETECTED",notes:"private"}}}) : new Response(null,{status:403});
  });
  const headers={Cookie:response.headers.get("set-cookie").split(";")[0]};
  const code=(await (await call(cb,{headers})).text()).split("\n").at(-1);
  assert.equal((await call(cb,{headers})).status,400);
  const paired=await (await call("/pair/twenty",post(code))).json();
  assert.equal((await call("/pair/twenty",post(code))).status,401);
  const device=state+"."+paired.secret;
  const body={kind:"opportunity",id};
  const card=(token=device)=>call("/card/twenty",post(token,body));
  assert.equal((await card(state+"."+"x".repeat(43))).status,401);
  assert.equal((await call("/card/intercom",post(device,{kind:"conversation",id:"1"}))).status,401);
  assert.equal(send.mock.calls.length,1);
  assert.deepEqual(await (await card()).json(),{card:{provider:"Twenty CRM",title:"Example",badge:"Detected"}});
  allowed=false;
  assert.equal((await card()).status,403);
  const store=objects.get("twenty:"+state).store;
  const live=store.get("record");
  store.set("record",{...live,until:0});
  assert.equal((await card()).status,401);
  store.set("record",live);
  assert.equal((await call("/disconnect/twenty",post(device))).status,200);
  assert.equal((await card()).status,401);
});
test("Intercom uses the viewer's single-conversation tool and drops bodies and emails",async()=>{
  const send=async (url,opts)=>{
    assert.equal(url,"https://mcp.intercom.com/mcp");
    assert.equal(opts.redirect,"manual");
    assert.equal(opts.headers.Authorization,"Bearer viewer");
    const req=JSON.parse(opts.body);
    if(req.method==="initialize")return Response.json({id:1,result:{protocolVersion:"2025-06-18"}});
    if(!req.id)return new Response(null,{status:202});
    assert.deepEqual(req.params,{name:"get_conversation",arguments:{id:"123"}});
    return Response.json({id:2,result:{structuredContent:{id:"123",title:"Topic",state:"closed",body:"private",source:{author:{email:"person@example.org"}}}}});
  };
  assert.deepEqual(await preview("intercom","conversation","123","viewer",send),
    {title:"example.org · Topic",provider:"Intercom",badge:"Closed",subtitle:""});
  for (const bad of ["../","123?x","https://other.com",123]) assert.equal(await preview("intercom","conversation",bad,"viewer",()=>assert.fail()),null);
  assert.equal(await preview("twenty","company",id,"viewer",async()=>Response.json({data:{company:{id:"other",name:"mismatch"}}})),null);
});
test("provider redirects cannot forward viewer credentials or produce a card",async()=>{
  const redirect=async (_url,opts)=>{
    assert.equal(opts.redirect,"manual");
    return Response.redirect("https://example.org/",307);
  };
  assert.equal(await preview("twenty","company",id,"viewer",redirect),null);
  await assert.rejects(preview("intercom","conversation","123","viewer",redirect),/Intercom refused/);
});
