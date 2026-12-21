// Channel history is verified by the listener's transport. Never authorize a turn from display names.
function refs(message, kind) {
  return message.tags.filter(t => t[0] === "e" && t[3] === kind).map(t => t[1]);
}

export async function personalPass(options, factory, run) {
  const { state, transport, selfPubkey, agentPubkeys, only } = options;
  if (!factory || factory === selfPubkey) throw Error("Missing distinct Factory identity");
  const batch = only ? await transport.get([...only]) : await transport.list(state.since);
  const eligible = [];
  for (const message of batch) {
    if (message.kind !== 9 || state.seen.includes(message.id) || (only && !only.has(message.id))) continue;
    if (message.pubkey === selfPubkey || message.pubkey === factory || agentPubkeys.has(message.pubkey)) continue;
    const targets = message.tags.filter(t => t[0] === "p" || (t[0] === "mention" && t[2] === "agent-address"))
      .map(t => t[1]).filter(id => id !== message.pubkey);
    const roots = refs(message, "root"), parents = refs(message, "reply");
    if (roots.length > 1 || parents.length > 1) continue;
    const root = roots[0] ?? parents[0];
    if (targets.includes(selfPubkey)) {
      eligible.push({ message, root });
      continue;
    }
    if (targets.length || !root || !state.spoken.includes(root)) continue;
    // A direct reply to Factory stays with Factory even inside a personal thread.
    if (parents[0] && parents[0] !== root) {
      const parent = (await transport.get([parents[0]])).find(m => m.id === parents[0]);
      if (!parent || parent.pubkey === factory || parent.created_at > message.created_at ||
          (refs(parent, "root")[0] ?? refs(parent, "reply")[0]) !== root) continue;
    }
    eligible.push({ message, root });
  }
  // Run a single named turn so opening this thread never lifts the limit on another branch.
  // Leave the cursor in place while draining a burst. Normal empty passes advance it again.
  const next = eligible.sort((a, b) => a.message.created_at - b.message.created_at)[0];
  if (next) {
    const { message, root } = next;
    return run({
      ...options,
      only: new Set([message.id]),
      state: { ...state, spoken: state.spoken.filter(id => id !== root) },
      saveState: updated => options.saveState({
        ...updated,
        spoken: [...new Set([...state.spoken, ...updated.spoken])].slice(-5000),
      }),
    });
  }
  if (only) throw Error("Requested event is outside personal routing");
  const reader = Object.create(transport);
  reader.list = async () => [];
  return run({ ...options, transport: reader });
}
