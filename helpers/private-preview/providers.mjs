// Only these operations can leave the service. Never accept a caller's URL or a tool name.
const crm = "https://crm.verticalint.co";
const intercom = "https://mcp.intercom.com";
export function provider(name, env) {
  if (name === "intercom" && env.INTERCOM_CLIENT_ID) return {
    authorize: intercom + "/authorize", token: intercom + "/token", client_id: env.INTERCOM_CLIENT_ID, scope: "mcp", headers: {},
  };
  if (name === "twenty" && env.TWENTY_CLIENT_ID && env.ACCESS_ID && env.ACCESS_SECRET) return {
    // The deployed Twenty version serves consent directly, without the /oauth/authorize redirect.
    authorize: crm + "/authorize", token: crm + "/oauth/token", client_id: env.TWENTY_CLIENT_ID, scope: "api",
    headers: { "CF-Access-Client-Id": env.ACCESS_ID, "CF-Access-Client-Secret": env.ACCESS_SECRET },
  };
}
const text = s => typeof s === "string" ? s.replace(/<[^>]*>/g, "").replace(/\S+@\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 160) : "";
const status = s => text(s).toLowerCase().replaceAll("_", " ").replace(/^./, c => c.toUpperCase());
const label = (...parts) => parts.map(text).filter(Boolean).join(" · ");
export function valid(name, kind, id) {
  if (typeof id !== "string") return false;
  if (name === "intercom") return kind === "conversation" && /^[1-9]\d{0,19}$/.test(id);
  return name === "twenty" && ["company","interaction","opportunity"].includes(kind) &&
    /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/.test(id);
}
async function conversation(id, headers, send) {
  async function call(method, params, seq) {
    const res = await send(intercom + "/mcp", { method: "POST", headers, redirect: "manual",
      signal: AbortSignal.timeout(10000), body: JSON.stringify({jsonrpc:"2.0",id:seq,method,params}) });
    if (!res.ok) throw Error("Intercom refused");
    const session = res.headers.get("mcp-session-id");
    if (session) headers["mcp-session-id"] = session;
    if (!seq) { await res.body?.cancel(); return; }
    const body = await res.text();
    const raw = res.headers.get("content-type")?.includes("text/event-stream")
      ? body.split(/\r?\n/).filter(x => x.startsWith("data:")).map(x => JSON.parse(x.slice(5))).find(x => x.id === seq)
      : JSON.parse(body);
    if (raw?.id !== seq || raw.error || !raw.result || raw.result.isError) throw Error("No result");
    return raw.result;
  }
  headers.Accept = "application/json, text/event-stream";
  headers["Content-Type"] = "application/json";
  const init = await call("initialize", {protocolVersion:"2025-06-18",capabilities:{},clientInfo:{name:"Buzz private previews",version:"1.0"}},1);
  headers["MCP-Protocol-Version"] = init.protocolVersion;
  await call("notifications/initialized", {});
  const result = await call("tools/call",{name:"get_conversation",arguments:{id}},2);
  const payload = result.structuredContent ?? JSON.parse(result.content[0].text);
  const c = payload.conversation ?? payload;
  if (String(c.id) !== id) return null;
  const author = c.source?.author;
  const domain = /@([a-z0-9.-]+\.[a-z]{2,})$/i.exec(author?.email ?? "")?.[1];
  const title = label(text(author?.name) || domain, text(c.title) || c.source?.subject);
  return title ? {provider:"Intercom",title,badge:status(c.state),subtitle:text(c.assignee?.name)} : null;
}
export async function preview(name, kind, id, token, send = fetch) {
  if (!valid(name,kind,id) || !token) return null;
  const headers = {Authorization:"Bearer " + token};
  if (name === "intercom") return conversation(id,headers,send);
  const collection = kind === "company" ? "companies" : kind + "s";
  const path = kind === "opportunity" ? "opportunities" : collection;
  const fields = {company:"id,name",opportunity:"id,name,stage",interaction:"id,name,interactionType"}[kind];
  const res = await send(crm + "/rest/" + path + "/" + id + "?depth=0&fields=" + fields,
    {headers,redirect:"manual",signal:AbortSignal.timeout(10000)});
  if (!res.ok) return null;
  const item = (await res.json()).data?.[kind];
  if (item?.id !== id || !text(item.name)) return null;
  return {provider:"Twenty CRM",title:text(item.name),badge:status(item.stage || item.interactionType || kind)};
}
