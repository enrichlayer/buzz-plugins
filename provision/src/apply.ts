// The Provision page: check the team's agents in the selected community, create the missing ones, repair stored types.
import type { Context, Navigation, Page } from "@buzz/author";
import type { ComponentProps } from "react";
import { nativeInvoke, provisionTeam, repairType } from "./native";
import type { PluginUi } from "./standard/host";
import { messageOf } from "./standard/errors";
import { readStored, writeStored, removeStored } from "./standard/storage";
import { fieldOf } from "./standard/json";
import { BUZZ_COMPONENT_CSS, PAGE_RULES_CSS, PROVISION_CSS } from "./styles";
import { TEAM_SPEC, relayKey, resolveAgentType, targetFromSnapshot } from "./team";
import type { ProvisionResult, ProvisionRow, Target, TeamRole } from "./types";

/** Defined by plugin.js's generated version block (VERSIONING.md), which the build puts above this code. */
declare function announceVersion(): void;

type PageProps = ComponentProps<Page["component"]>;

/** The page's last report: a provisioning result with the target and time it was taken for, or an error alone. */
type Report = Partial<ProvisionResult> &
  Readonly<{ agentType?: string | null; target?: Target; observedAt?: number; checkedAt?: string }>;

/** A table row: a role from the last report, or a role not checked yet. */
type TableRow = Omit<ProvisionRow, "state"> & Readonly<{ state: ProvisionRow["state"] | "Not checked" }>;

/** The action running: a check, a create, or none. */
type Busy = "" | "check" | "create";

/** One agent's type repair, keyed by its public key. */
type RepairState = Readonly<{ busy?: boolean; fixed?: boolean; error?: string }>;

/** A thrown value as the page shows it: its message when it has one (even an empty one), else the value itself. */
function thrownText(error: unknown): string {
  return String(messageOf(error) ?? error);
}

/** A role still to create: its identity is missing, or creating it failed. */
function toCreate(row: TableRow): boolean {
  return row.state === "missing" || row.state === "failed";
}

/** The noun for a count: plural unless the count is 1. */
function plural(count: number, noun: string): string {
  return count === 1 ? noun : `${noun}s`;
}

export function apply(ctx: Context) {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  const React = ctx.react;
  const h = React.createElement;
  ctx.pages.register({
    id: "provision",
    title: "Provision",
    primary: true,
    layout: "workspace",
    route: { version: 1, validate: (params) => TEAM_SPEC.some(role => role.role === fieldOf(params, "role")) },
    component: function ProvisionPage({ navigation }: PageProps = {}) {
      const opened = navigation?.target;
      const textField = (value: string, onValueChange: (text: string) => void, label?: string) => {
        const { Input } = (ctx.reflect.get("ui") as PluginUi | undefined) ?? {};
        const props = { value, disabled: Boolean(busy), "aria-label": label, placeholder: label ? undefined : "https://community.example" };
        return Input ? h(Input, { ...props, onValueChange }) :
          h("input", { type: label ? "text" : "url", ...props, onChange: e => onValueChange(e.target.value) });
      };
      const requestedRole = TEAM_SPEC.find(
        role => role.role === fieldOf((opened && "route" in opened ? opened.route : undefined)?.params, "role"),
      );
      const roleRow = React.useRef<HTMLTableRowElement>(null);
      const [report, setReport] = React.useState<Report | null>(null);
      const [names, setNames] = React.useState<Record<string, string>>({});
      const [busy, setBusy] = React.useState<Busy>("");
      const [relay, setRelay] = React.useState("");
      const [repairs, setRepairs] = React.useState<Readonly<Record<string, RepairState | undefined>>>({});
      const [navigationError, setNavigationError] = React.useState("");
      const [repairKey, setRepairKey] = React.useState("");
      const keyInput = React.useRef<HTMLInputElement>(null);
      const action = React.useRef(false);
      // Buzz's service registry is untyped (reflect.get returns any): each service has the SDK's type.
      const agents = ctx.agents ?? (ctx.reflect.get?.("agents") as Context["agents"] | undefined);
      const agentType = resolveAgentType(agents?.types?.());
      // The same registry, read after the agents as before: the community reader has the SDK's type.
      const community = ctx.reflect.get("communityReader") as Context["communityReader"] | undefined;
      const getTarget = () => targetFromSnapshot(community?.snapshot?.(), relay);
      const target = getTarget();
      const reportRows = report?.rows ?? [];
      const missing = reportRows.filter(toCreate);
      const created = reportRows.filter((row) => row.state === "created").length;
      const present = reportRows.filter((row) => row.state === "present").length;
      const rows = TEAM_SPEC.map(
        (role): TableRow => reportRows.find((row) => row.role === role.role) ?? { ...role, state: "Not checked" },
      );

      React.useEffect(() => {
        if (!report?.target?.owner || !report.target.relay || !report.observedAt) return;
        const unresolved = reportRows.filter(row => toCreate(row) || row.state === "unavailable" || row.mismatch);
        const first: ProvisionRow | undefined = unresolved[0];
        const unavailable = !reportRows.length || !report.agentType;
        const observation = {
          state: unavailable ? "unavailable" : first ? "attention" : "ready",
          summary: unavailable
            ? "Role check unavailable"
            : first
              ? `${first.name}${unresolved.length > 1 ? ` and ${unresolved.length - 1} more` : ""} · ${first.mismatch ? "type needs repair" : first.state}`
              : `All ${TEAM_SPEC.length} roles checked`,
          checkedAt: report.observedAt,
          ...(first ? { checkId: first.role } : {}),
        };
        try {
          const origin = relayKey(report.target.relay).replace(/^wss:/, "https:");
          window.sessionStorage.setItem(`el.readiness.v1:roles:${origin}:${report.target.owner}`, JSON.stringify(observation));
          window.dispatchEvent(new window.Event("el-readiness-changed"));
        } catch { /* Displaying the local result does not require session storage. */ }
      }, [report]);
      React.useEffect(() => {
        if (requestedRole && reportRows.length) roleRow.current?.focus();
      }, [requestedRole, report]);

      async function run(inspectOnly: boolean) {
        if (action.current) return;
        const selected = getTarget();
        if (selected.error) {
          setReport({ error: selected.error });
          return;
        }
        const sameTarget =
          selected.owner === report?.target?.owner && selected.relay === report?.target?.relay;
        if (!inspectOnly && !sameTarget) {
          setReport({ error: "Check team agents for this community before creating identities." });
          return;
        }
        action.current = true;
        setBusy(inspectOnly ? "check" : "create");
        try {
          // A write rechecks the store and is limited to the roles in the last preview.
          if (!sameTarget) setNames({});
          const binding = (role: string) => `enrichlayer.provision:role:v1:${relayKey(selected.relay)}:${selected.owner}:${role}`;
          if (!inspectOnly && (!writeStored(binding("probe"), "1") || !removeStored(binding("probe")))) {
            throw new Error("Enable local storage to remember your agent keys before creating them.");
          }
          const spec = TEAM_SPEC.map(role => {
            const key = readStored(binding(role.role));
            return {
              ...role,
              ...(key && /^[a-f0-9]{64}$/.test(key) ? { pubkey: key } : {}),
              ...(sameTarget && names[role.role]?.trim() ? { nickname: names[role.role] } : {}),
            };
          });
          const result = await provisionTeam({
            spec,
            remember: (role, key) => {
              if (!writeStored(binding(role), key)) throw new Error("Could not save the agent link. Check Agents before retrying.");
            },
            approvedRoles: new Set(missing.map(row => row.role)),
            invoke: nativeInvoke(),
            ...selected,
            agentType,
            inspectOnly,
          });
          setReport({
            ...result,
            agentType, target: selected,
            observedAt: Date.now(), checkedAt: new Date().toLocaleTimeString(),
          });
          setRepairs({});
        } catch (error) {
          setReport({ error: thrownText(error), target: selected, observedAt: Date.now() });
        } finally {
          action.current = false;
          setBusy("");
        }
      }

      // Repair state is kept per key as written; a row without a public key reads the entry "undefined", as before.
      const repairOf = (pubkey: string | undefined) => repairs[String(pubkey)];
      const setRepair = (pubkey: string | undefined, state: RepairState) =>
        setRepairs((current) => ({ ...current, [String(pubkey)]: state }));
      async function repair(pubkey: string | undefined) {
        setRepair(pubkey, { busy: true });
        try {
          await repairType({ invoke: nativeInvoke(), pubkey, agentType });
          setRepair(pubkey, { fixed: true });
        } catch (error) {
          setRepair(pubkey, { error: thrownText(error) });
        }
      }
      async function configureAgents() {
        setNavigationError("");
        try {
          const result = await ctx.navigation.open({
            version: 1,
            kind: "page",
            pluginId: "buzz.agents",
            pageId: "agents",
          });
          if (result?.status !== "opened")
            setNavigationError(
              (typeof result === "object" && result !== null && "reason" in result ? result.reason : undefined) ||
                "Buzz could not open Agents.",
            );
        } catch (error) {
          setNavigationError(String(messageOf(error) || error));
        }
      }
      // Progress shows in the caption, the page's one status line; button labels never change while busy.
      const caption = busy === "check" ? "Checking team…" : busy === "create" ? "Creating agents…" : created
        ? `${created} ${plural(created, "agent")} created${present ? ` · ${present} already present` : ""}`
        : present === TEAM_SPEC.length
          ? `All ${present} agents already present`
          : missing.length
            ? `${present} present · ${missing.length} to create`
            : "";
      const matching = rows.find((row) => row.pubkey && row.pubkey === repairKey);
      const feedback = (key: string | undefined) => {
        const state = repairOf(key);
        return state?.error
          ? h("span", { role: "alert" }, state.error)
          : state?.fixed
            ? h("span", { role: "status" }, "Type fixed")
            : null;
      };
      return h(
        "section",
        { "data-el-provision": "", "data-el-page-stack": "", "aria-label": "Provision" },
        h("style", null, PROVISION_CSS + BUZZ_COMPONENT_CSS + PAGE_RULES_CSS),
        h("header", { "data-el-page-header": "" }, h("div", null,
          h("h1", { "data-el-page-title": "" }, "Provision"),
          h("p", { "data-el-page-description": "" },
          target.owner
            ? `Owner ${target.owner.slice(0, 8)}… · ${target.relay ?? "Choose a relay"}`
            : "Select your Buzz community to check its team agents."))),
        h(
          "p",
          { className: "meta" },
          agentType
            ? `Agent type: ${agentType}`
            : "No agent type is registered for this harness. Enable its plugin before creating agents.",
        ),
        h(
          "details",
          null,
          h("summary", null, "Use a different relay"),
          h(
            "label",
            null,
            "Relay address",
            textField(relay, value => {
              setRelay(value);
              setReport(null);
              setRepairs({});
            }),
          ),
        ),
        requestedRole && !report && h("p", null, `Check team agents to inspect ${requestedRole.name} in this community.`),
        // Always rendered: a reserved line, so the actions below never move when the status changes.
        h("h2", { role: "status", style: { minHeight: "1.5em" } }, caption),
        h(
          "div",
          { className: "actions" },
          h(
            "button",
            {
              type: "button",
              "data-primary": !missing.length || undefined,
              disabled: Boolean(busy),
              "aria-busy": busy === "check" || undefined,
              "data-testid": "provision-check",
              onClick: () => run(true),
            },
            report?.checkedAt ? "Check again" : "Check team agents",
          ),
          missing.length > 0 &&
            h(
              "button",
              {
                type: "button",
                "data-primary": "",
                disabled: Boolean(busy) || !agentType,
                "aria-busy": busy === "create" || undefined,
                "data-testid": "provision-run",
                onClick: () => run(false),
              },
              `Create ${missing.length} missing ${plural(missing.length, "agent")}`,
            ),
          (created > 0 || present > 0) &&
            // Widened, not narrowed: the SDK types ctx.navigation as always there, and the page checks, as before.
            (ctx.navigation as Navigation | undefined)?.open &&
            h("button", { type: "button", onClick: configureAgents }, "Configure agents"),
        ),
        navigationError && h("p", { role: "alert" }, navigationError),
        missing.length > 0 &&
          h("p", { className: "meta" }, "Choose personal names below. Factory and Orchestrator are reserved for automation."),
        report?.error && h("p", { role: "alert" }, report.error),
        h(
          "table",
          { "aria-label": "Team roles" },
          h(
            "thead",
            null,
            h(
              "tr",
              null,
              ["Role", "Agent", "State", "Public key", "Agent type"].map((label) =>
                h("th", { key: label, scope: "col" }, label),
              ),
            ),
          ),
          h(
            "tbody",
            null,
            rows.map((row) =>
              h(
                "tr",
                { key: row.role, ...(requestedRole?.role === row.role ? { ref: roleRow, tabIndex: -1, "aria-label": row.name } : {}) },
                h("td", null, row.role),
                h("td", null, toCreate(row)
                  ? textField(names[row.role] ?? row.name ?? "", value => setNames({ ...names, [row.role]: value }),
                      `Personal name for ${row.role}`)
                  : row.name),
                h("td", null, row.state),
                h(
                  "td",
                  null,
                  row.pubkey
                    ? h(
                        "details",
                        null,
                        h("summary", null, `${row.pubkey.slice(0, 8)}…`),
                        h("code", null, row.pubkey),
                      )
                    : "—",
                ),
                h(
                  "td",
                  null,
                  repairOf(row.pubkey)?.fixed
                    ? agentType
                    : row.type || (row.state === "created" || row.state === "present" ? "Not reported" : "—"),
                  row.error && h("p", { role: "alert" }, row.error),
                  row.mismatch &&
                    !repairOf(row.pubkey)?.fixed &&
                    h(
                      "button",
                      {
                        type: "button",
                        className: "type-repair",
                        "aria-label": `Fix type for ${row.name} to ${agentType}`,
                        "data-testid": `fix-type-${row.role}`,
                        disabled: repairOf(row.pubkey)?.busy,
                        onClick: () => repair(row.pubkey),
                      },
                      "Fix type",
                    ),
                  feedback(row.pubkey),
                ),
              ),
            ),
          ),
        ),
        report?.checkedAt && h("small", { className: "meta" }, `Last checked ${report.checkedAt}.`),
        h(
          "details",
          null,
          h("summary", null, "Repair a stranded agent"),
          h(
            "div",
            null,
            h(
              "label",
              null,
              "Agent public key",
              h("input", {
                ref: keyInput,
                type: "text",
                "data-testid": "repair-pubkey-input",
                placeholder: "64 hexadecimal characters",
                onChange: (e) => setRepairKey(e.target.value.trim().toLowerCase()),
              }),
            ),
            matching && h("p", null, `${matching.name} · ${matching.type ?? "Type not reported"}`),
            h(
              "button",
              {
                type: "button",
                "data-testid": "repair-pubkey-run",
                disabled: !agentType || repairOf(repairKey)?.busy,
                onClick: () => {
                  const input = keyInput.current;
                  if (!input) return; // React sets the ref when it mounts the input, before this button can be pressed.
                  const key = input.value.trim().toLowerCase();
                  setRepairKey(key);
                  void repair(key);
                },
              },
              `Repair type to ${agentType ?? "registered type"}`,
            ),
            feedback(repairKey),
          ),
        ),
      );
    },
  });
}
