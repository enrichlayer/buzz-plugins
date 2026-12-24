import { provider, preview, valid } from "./providers.mjs";
const origin = "https://buzz-private-preview.verticalint-cloudflare.workers.dev";
const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
const digest = async s => encode(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))));
const key = /^[a-zA-Z0-9_-]{43}$/;
const headers = {"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; frame-ancestors 'none'"};
const message = (body,status=400) => new Response(body,{status,headers});
const json = (value,status=200) => Response.json(value,{status,headers});
const callback = name => origin + "/callback/" + name;
// Workers supports manual redirect handling. Reject every non-2xx response before reading credentials.
async function exchange(p, fields) {
  const res = await fetch(p.token, {method:"POST",redirect:"manual",headers:p.headers,
    body:new URLSearchParams({client_id:p.client_id,...fields}),signal:AbortSignal.timeout(10000)});
  if (!res.ok) throw Error("Denied");
  const data = await res.json();
  if (!data.access_token || data.token_type?.toLowerCase() !== "bearer") throw Error("Denied");
  return {access:data.access_token,refresh:data.refresh_token || fields.refresh_token || null,
    expires:Date.now()+1000*(Number(data.expires_in)||3600)};
}
// One isolated object per random device grant. No provider tokens in browser storage or Buzz.
export class Grant {
  constructor(ctx,env) {this.ctx=ctx; this.db=ctx.storage; this.env=env}
  async alarm() { await this.db.deleteAll(); }
  async save(value,until) {
    await this.db.setAlarm(until);
    await this.db.put("record",{...value,until});
  }
  async fetch(req) {
    const b = await req.json();
    const p = provider(b.name,this.env);
    if (!p) return json(null,403);
    if (b.action === "start") {
      const verifier = random();
      await this.save({name:b.name,verifier},Date.now()+600000);
      return json(await digest(verifier));
    }
    const r = await this.db.get("record");
    if (r?.name !== b.name || r.until <= Date.now()) return json(null,401);
    if (b.action === "callback" && r.verifier) {
      await this.db.deleteAll();
      const grant = await exchange(p,{grant_type:"authorization_code",code:b.code,code_verifier:r.verifier,redirect_uri:callback(b.name)});
      const code = random();
      await this.save({name:b.name,grant,pair:await digest(code)},Date.now()+180000);
      return json(code);
    }
    if (b.action === "pair" && r.pair && r.pair === await digest(b.secret)) {
      // Consume once before yielding to another request.
      if (!await this.db.delete("record")) return json(null,401);
      const secret = random();
      await this.save({name:b.name,grant:r.grant,device:await digest(secret)},Date.now()+30*86400000);
      return json({secret});
    }
    if (!r.device || r.device !== await digest(b.secret)) return json(null,401);
    if (b.action === "disconnect") { await this.db.deleteAll(); return json({ok:true}); }
    if (b.action !== "card" || !valid(b.name,b.kind,b.id)) return json(null,400);
    if (r.grant.expires < Date.now()+30000) {
      if (!r.grant.refresh) return json(null,401);
      const grant = await this.ctx.blockConcurrencyWhile(async()=>{
        const live = await this.db.get("record");
        if (live?.device !== r.device) return;
        if (live.grant.expires >= Date.now()+30000) return live.grant;
        const next = await exchange(p,{grant_type:"refresh_token",refresh_token:live.grant.refresh}).catch(()=>null);
        if (next) await this.save({...live,grant:next},live.until);
        return next;
      });
      if (!grant) return json(null,401);
      r.grant = grant;
    }
    const card = await preview(b.name,b.kind,b.id,r.grant.access);
    return json({card},card?200:403);
  }
}
async function route(req,env) {
  const url = new URL(req.url);
  const [,action,name] = /^\/(start|callback|pair|card|disconnect)\/(intercom|twenty)$/.exec(url.pathname) || [];
  if (req.method === "GET" && url.origin === origin && url.pathname === "/available") {
    return json(["intercom","twenty"].filter(n=>provider(n,env)));
  }
  if (!name || url.origin !== origin) return message("Not found",404);
  if (!(await env.LIMIT.limit({key:req.headers.get("CF-Connecting-IP")||"unknown"})).success) return message("Try again later",429);
  if (action === "card" && !req.headers.has("Authorization")) return json(null,401);
  const p = provider(name,env);
  if (!p) return message("This provider is awaiting administrator setup.",503);
  const call = (state,data) => env.GRANTS.get(env.GRANTS.idFromName(name+":"+state)).fetch("https://grant.internal/",{
    method:"POST",body:JSON.stringify({...data,action,name})});
  const cookie = "__Host-buzz-" + name;
  if (req.method === "GET" && action === "start") {
    const state = random();
    const challenge = await (await call(state,{})).json();
    const query = new URLSearchParams({client_id:p.client_id,redirect_uri:callback(name),state,scope:p.scope,
      response_type:"code",code_challenge:challenge,code_challenge_method:"S256"});
    return new Response(null,{status:302,headers:{...headers,Location:p.authorize+"?"+query,
      "Set-Cookie":cookie+"="+state+"; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=600"}});
  }
  if (req.method === "GET" && action === "callback") {
    const state = url.searchParams.get("state"), code = url.searchParams.get("code");
    if (!key.test(state) || !code || !req.headers.get("Cookie")?.split(/; */).includes(cookie+"="+state)) return message("Restart sign-in from Buzz.");
    const res = await call(state,{code});
    if (!res.ok) return message("Sign-in expired.");
    return message("Paste this one-time code only in your own Buzz link preview settings. It expires in three minutes.\n\n"+state+"." + await res.json(),200);
  }
  if (req.method !== "POST" || !["pair","disconnect","card"].includes(action)) return message("Not found",404);
  const [,state,secret] = /^Bearer ([\w-]{43})\.([\w-]{43})$/.exec(req.headers.get("Authorization")||"") || [];
  if (!state) return json(null,401);
  if (action !== "card") return call(state,{secret});
  if (Number(req.headers.get("Content-Length")||Infinity)>512) return json(null,413);
  const {kind,id} = await req.json();
  if (!valid(name,kind,id)) return json(null,400);
  return call(state,{secret,kind,id});
}
export default {async fetch(req,env) {
  try {return await route(req,env)} catch {return message("Preview unavailable",502)}
}};
