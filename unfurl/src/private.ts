import type { Context } from "@buzz/author";
import type { ComponentType } from "react";
import { buttonUi, relayService } from "./host";
import { fieldOf } from "./standard/json";
import type { PluginInputProps } from "./standard/host";
import { readStored, writeStored } from "./standard/storage";

const service = "https://buzz-private-preview.verticalint-cloudflare.workers.dev";
const titles = { intercom: "Intercom", twenty: "Twenty CRM" };
type Name = keyof typeof titles;
export function target(value: string) {
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password) return;
    if (u.host === "app.intercom.com") {
      const match = /^\/a\/(?:inbox\/h902oct2\/inbox(?:\/[\w-]+){0,2}\/conversation|apps\/h902oct2\/(?:inbox\/(?:[\w-]+\/){0,3})?conversations?)\/([1-9]\d{0,19})\/?$/.exec(u.pathname);
      if (match) return { name: "intercom" as const, kind: "conversation", id: match[1] };
    }
    if (u.host === "crm.verticalint.co") {
      const match = /^\/object\/(company|opportunity|interaction)\/([a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12})\/?$/.exec(u.pathname);
      if (match) return { name: "twenty" as const, kind: match[1], id: match[2] };
    }
  } catch { return; }
}

export function privatePreviews(ctx: Context) {
  const { createElement: h, useEffect, useState, useSyncExternalStore } = ctx.react;
  const listeners = new Set<() => void>();
  let version = 0;
  function viewer() {
    const s = relayService(ctx)?.snapshot();
    if (!s?.origin || !s.viewer) return "";
    try {
      const community = new URL(s.origin);
      return community.protocol === "https:" && community.host === "verticalint.communities.buzz.xyz" ? s.viewer : "";
    } catch { return ""; }
  }
  const snapshot = () => viewer() + ":" + version;
  function notifyChange(e: StorageEvent) {
    if (!e.key || e.key.startsWith("enrichlayer.unfurl.device.")) {
      version++;
      listeners.forEach(fn => fn());
    }
  }
  const subscribe = (notify: () => void) => {
    listeners.add(notify);
    const stop = relayService(ctx)?.subscribe(notify);
    globalThis.window?.addEventListener("storage", notifyChange);
    return () => { listeners.delete(notify); stop?.(); if (!listeners.size) globalThis.window?.removeEventListener("storage", notifyChange); };
  };
  const useConnection = () => useSyncExternalStore(subscribe, snapshot, snapshot);
  const slot = (name: Name) => "enrichlayer.unfurl.device." + viewer() + "." + name;
  const saved = (name: Name) => viewer() ? readStored(slot(name)) : null;
  function save(name: Name, value: string) {
    if (!viewer() || !writeStored(slot(name), value)) return false;
    version++;
    listeners.forEach(fn => fn());
    return true;
  }
  async function request(action: string, name: Name, device: string, body = {}) {
    return ctx.host.request({ method:"POST", url:service + "/" + action + "/" + name,
      headers:{ Authorization:"Bearer " + device, "Content-Type":"application/json" },
      body:JSON.stringify(body),timeoutMs:35000 });
  }
  function managed(url: string) {
    const t = target(url);
    return !!t && saved(t.name) !== null;
  }
  async function load(url: string) {
    const t = target(url);
    const device = t && saved(t.name);
    if (!t || !device || device === "off") return null;
    const before = snapshot();
    try {
      const result = await request("card",t.name,device,{kind:t.kind,id:t.id});
      if (before !== snapshot() || saved(t.name) !== device) return null;
      if (result.status === 401) save(t.name,"off");
      return result.status === 200 ? JSON.parse(result.body) as unknown : null;
    } catch { return null; }
  }
  function Connection({name}:{name:Name}) {
    const [code,setCode] = useState("");
    const [note,setNote] = useState("");
    const [busy,setBusy] = useState(false);
    const device = saved(name);
    const connected = !!device && device !== "off";
    const title = titles[name];
    const ui = buttonUi(ctx);
    const input = fieldOf(ctx.reflect?.get?.("ui"),"Input");
    if (!ui || typeof input !== "function") return null;
    const Input = input as ComponentType<PluginInputProps>;
    async function submit() {
      const before = snapshot();
      setBusy(true);
      try {
        const result = await request(connected ? "disconnect" : "pair",name,connected ? device : code.trim());
        if (snapshot() !== before) return;
        if (connected && [200,401].includes(result.status)) {
          if (!save(name,"off")) throw Error();
        } else {
          if (connected || result.status !== 200) throw Error();
          const secret = fieldOf(JSON.parse(result.body),"secret");
          if (typeof secret !== "string" || !/^[\w-]{43}$/.test(secret) ||
            !save(name,code.trim().split(".")[0]+"."+secret)) throw Error();
        }
      } catch { setNote(connected ? "Could not disconnect. Try again." : "Could not connect. Start sign-in again."); }
      finally { setBusy(false); setCode(""); }
    }
    return h("div",{className:"el-unfurl-settings-row"},
      connected ? h("span",null,title+" connected") :
        h("span",{className:"el-unfurl-settings-text"},
          h("a",{href:service+"/start/"+name,target:"_blank",rel:"noopener noreferrer"},"Sign in to "+title),
          h(Input,{type:"password",value:code,disabled:busy,onValueChange:setCode,placeholder:"Paste one-time code","aria-label":title+" one-time code"})),
      h(ui.Button,{type:"button",size:"sm",disabled:busy || (!connected && !/^[\w-]{43}\.[\w-]{43}$/.test(code.trim())),onClick:()=>{void submit();}},connected?"Disconnect":"Connect"),
      note && h("span",{role:"status"},note));
  }
  function Settings() {
    const key = useConnection();
    const [available,setAvailable] = useState<string[]>([]);
    useEffect(() => {
      if (!viewer()) return;
      let live = true;
      void ctx.host.request({method:"GET",url:service+"/available",timeoutMs:5000}).then(res=>{
        const data: unknown = JSON.parse(res.body);
        if (live && res.status === 200 && Array.isArray(data)) setAvailable(data.filter((n): n is string => typeof n === "string"));
      }).catch(()=>{});
      return () => {live=false;};
    },[key]);
    const names = (["intercom","twenty"] as const).filter(name=>available.includes(name) || (saved(name) && saved(name)!=="off"));
    return viewer() && names.length ? h("section",{className:"el-unfurl-settings"},
      h("p",null,"Sign in once per device. Only record IDs from sent messages go to the team service for previews."),
      names.map(name=>h(Connection,{key:key+name,name}))) : null;
  }
  return { managed,load,snapshot,useConnection,Settings };
}
