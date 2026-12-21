import { personalPass } from "./personal.mjs";

export function followupPrompt(prompt) {
  return {
    ...prompt,
    version: prompt.version + "-personal1",
    triage: prompt.triage + "\nThis message is addressed to you or continues a conversation you follow. Resolve pronouns from the thread. Questions about whether work is tracked or issues exist are factual lookups, including proposed automation.",
    research: prompt.research + "\nFor existing work, use linear_search with short topic keywords from the thread. Distinguish related documentation and individual cases from implementation work. Use linear_read to verify likely matches. State gaps as limited search results (I did not find ...). Never say nothing tracks it or no issue exists. When the question says this or that, state the scope conditionally (If you mean ...) and cover each relevant part of the previous answer separately. Avoid inferring the intended scope as a fact.",
  };
}

// The laptop's owner can continue a conversation by replying to our own answer.
// Keep the normal one-answer limit for every other participant and branch.
export async function ownerFollowup(options, owner, run) {
	const { state, transport, selfPubkey } = options;
	if (!owner || !state.spoken.length || options.only) return run(options);
	const batch = await transport.list(state.since);
	const refs = (m, kind) => m.tags.filter(t => t[0] === "e" && t[3] === kind).map(t => t[1]);
	for (const m of batch) {
		if (m.kind !== 9 || m.pubkey !== owner || state.seen.includes(m.id)) continue;
		const roots = refs(m, "root"), parents = refs(m, "reply");
		const root = roots[0];
		if (roots.length !== 1 || parents.length !== 1 || !state.spoken.includes(root)) continue;
		const thread = await transport.thread(root);
		const parent = thread.find(p => p.id === parents[0]);
		if (!parent || parent.kind !== 9 || parent.pubkey !== selfPubkey || parent.created_at > m.created_at) continue;
		if ((refs(parent, "root")[0] ?? refs(parent, "reply")[0]) !== root) continue;
		// Isolate the exception to this event. Keep the cursor and thread history intact.
		return run({
			...options,
			only: new Set([m.id]),
			prompt: followupPrompt(options.prompt),
			state: { ...state, spoken: state.spoken.filter(id => id !== root) },
			saveState: next => options.saveState({ ...next, spoken: state.spoken }),
		});
	}
	// Reuse the initial read only. The pre-publication freshness read must stay live.
	let first = true;
	const reader = Object.create(transport);
	reader.list = since => {
		if (!first) return transport.list(since);
		first = false;
		return batch;
	};
	return run({ ...options, transport: reader });
}

// Install this adapter before enabling any channel. Only opted-in channels change.
export function listenerPass(options, owner, factory, channels, run) {
  if (channels === "*" || channels?.split(",").includes(options.channel)) {
    return personalPass({ ...options, prompt: followupPrompt(options.prompt) }, factory, run);
  }
  return ownerFollowup(options, owner, run);
}
