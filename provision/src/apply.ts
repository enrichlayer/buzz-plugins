// The Provision page: check the team's agents in the selected community, create the missing ones, repair stored types.
import type { Agents, Context, JsonValue, Navigation, Page, RelayData } from "@buzz/author";
import type { ComponentProps } from "react";
import { provisionTeam, repairType } from "./agents";
import { BUZZ_COMPONENT_CSS, PROVISION_CSS } from "./styles";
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

/** One agent's type repair, keyed by its public key; `dropped` names the old settings its new type did not keep. */
type RepairState = Readonly<{ busy?: boolean; fixed?: boolean; dropped?: readonly string[]; error?: string }>;

/** `params?.role` for a page route's JSON params. */
function routeRole(params: JsonValue | undefined): unknown {
  return typeof params === "object" && params !== null && "role" in params ? params.role : undefined;
}

/** What a fixed type's status adds when the new type did not keep some of the old settings (`agents.retype`). */
function droppedNote(dropped: readonly string[] | undefined): string {
  return dropped?.length ? ` · ${dropped.join(", ")} not carried over` : "";
}

/** `error?.message`: the message an Error (or any object with one) carries. */
function errorMessage(error: unknown): unknown {
  return ((typeof error === "object" && error !== null) || typeof error === "function") && "message" in error
    ? error.message
    : undefined;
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
    route: { version: 1, validate: (params) => TEAM_SPEC.some(role => role.role === routeRole(params)) },
    component: function ProvisionPage({ navigation }: PageProps = {}) {
      const opened = navigation?.target;
      const requestedRole = TEAM_SPEC.find(
        role => role.role === routeRole((opened && "route" in opened ? opened.route : undefined)?.params),
      );
      const roleRow = React.useRef<HTMLTableRowElement>(null);
      const [report, setReport] = React.useState<Report | null>(null);
      const [busy, setBusy] = React.useState("");
      const [repairs, setRepairs] = React.useState<Readonly<Record<string, RepairState | undefined>>>({});
      const [navigationError, setNavigationError] = React.useState("");
      const [repairKey, setRepairKey] = React.useState("");
      const keyInput = React.useRef<HTMLInputElement>(null);
      const action = React.useRef(false);
      // Widened, not narrowed: both are injected, so Buzz types them as always there; a host without them gets the
      // page's own message instead of a crash.
      const agents = ctx.agents as Agents | undefined;
      const agentType = resolveAgentType(agents?.types());
      const relay = ctx.relay as RelayData | undefined;
      const getTarget = () => targetFromSnapshot(relay?.snapshot());
      const target = getTarget();
      const missing = (report?.rows ?? []).filter((row) => row.state === "missing" || row.state === "failed");
      const created = (report?.rows ?? []).filter((row) => row.state === "created").length;
      const present = (report?.rows ?? []).filter((row) => row.state === "present").length;
      const rows = TEAM_SPEC.map(
        (role): TableRow => report?.rows?.find((row) => row.role === role.role) ?? { ...role, state: "Not checked" },
      );

      React.useEffect(() => {
        if (!report?.target?.owner || !report.target.relay || !report.observedAt) return;
        const unresolved = (report.rows ?? []).filter(row => ["missing", "failed"].includes(row.state) ||
          row.mismatch);
        const unavailable = !report.rows?.length || !report.agentType;
        const observation = {
          state: unavailable ? "unavailable" : unresolved.length ? "attention" : "ready",
          summary: unavailable ? "Role check unavailable" : unresolved.length
            ? `${unresolved[0].name}${unresolved.length > 1 ? ` and ${unresolved.length - 1} more` : ""} · ${unresolved[0].mismatch ? "type needs repair" : unresolved[0].state}` : `All ${TEAM_SPEC.length} roles checked`,
          checkedAt: report.observedAt,
          ...(unresolved.length ? { checkId: unresolved[0].role } : {}),
        };
        try {
          const origin = relayKey(report.target.relay).replace(/^wss:/, "https:");
          window.sessionStorage.setItem(`el.readiness.v1:roles:${origin}:${report.target.owner}`, JSON.stringify(observation));
          window.dispatchEvent(new window.Event("el-readiness-changed"));
        } catch { /* Displaying the local result does not require session storage. */ }
      }, [report]);
      React.useEffect(() => {
        if (requestedRole && report?.rows?.length) roleRow.current?.focus();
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
          const result = await provisionTeam({
            spec: TEAM_SPEC,
            approvedRoles: new Set(missing.map(row => row.role)),
            agents,
            ...selected,
            agentType,
            inspectOnly,
            stillSelected: () => {
              const now = getTarget();
              return !now.error && now.owner === selected.owner && now.relay === selected.relay;
            },
          });
          setReport({
            ...result,
            agentType, target: selected,
            observedAt: Date.now(), checkedAt: new Date().toLocaleTimeString(),
          });
          setRepairs({});
        } catch (error) {
          setReport({ error: String(errorMessage(error) ?? error), target: selected, observedAt: Date.now() });
        } finally {
          action.current = false;
          setBusy("");
        }
      }

      // Repair state is kept per key as written; a row without a public key reads the entry "undefined", as before.
      async function repair(pubkey: string | undefined) {
        setRepairs((current) => ({ ...current, [String(pubkey)]: { busy: true } }));
        try {
          const { dropped } = await repairType({ agents, pubkey, agentType });
          setRepairs((current) => ({ ...current, [String(pubkey)]: { fixed: true, dropped } }));
        } catch (error) {
          setRepairs((current) => ({ ...current, [String(pubkey)]: { error: String(errorMessage(error) ?? error) } }));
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
          setNavigationError(String(errorMessage(error) || error));
        }
      }
      // Progress shows in the caption, the page's one status line; button labels never change while busy.
      const caption = busy === "check" ? "Checking team…" : busy === "create" ? "Creating agents…" : created
        ? `${created} agent${created === 1 ? "" : "s"} created${present ? ` · ${present} already present` : ""}`
        : present === TEAM_SPEC.length
          ? `All ${present} agents already present`
          : missing.length
            ? `${present} present · ${missing.length} to create`
            : "";
      const matching = rows.find((row) => row.pubkey && row.pubkey === repairKey);
      const feedback = (key: string | undefined) =>
        repairs[String(key)]?.error
          ? h("span", { role: "alert" }, repairs[String(key)]?.error)
          : repairs[String(key)]?.fixed
            ? h("span", { role: "status" }, `Type fixed${droppedNote(repairs[String(key)]?.dropped)}`)
            : null;
      return h(
        "section",
        { "data-el-provision": "", "data-el-page-stack": "", "aria-label": "Provision" },
        h("style", null, PROVISION_CSS + BUZZ_COMPONENT_CSS),
        h("header", { "data-el-page-header": "" }, h("div", null,
          h("h1", { "data-el-page-title": "" }, "Provision"),
          h("p", { "data-el-page-description": "" },
          target.owner
            ? `Owner ${target.owner.slice(0, 8)}… · ${target.relay ?? "No community selected"}`
            : "Select your Buzz community to check its team agents."))),
        h(
          "p",
          { className: "meta" },
          "Agents are set up in the community selected in Buzz. To set up another community, switch to it in Buzz.",
        ),
        h(
          "p",
          { className: "meta" },
          agentType
            ? `Agent type: ${agentType}`
            : "No agent type is registered for this harness. Enable its plugin before creating agents.",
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
              `Create ${missing.length} missing agent${missing.length === 1 ? "" : "s"}`,
            ),
          (created > 0 || present > 0) &&
            // Widened, not narrowed: the SDK types ctx.navigation as always there, and the page checks, as before.
            (ctx.navigation as Navigation | undefined)?.open &&
            h("button", { type: "button", onClick: configureAgents }, "Configure agents"),
        ),
        navigationError && h("p", { role: "alert" }, navigationError),
        missing.length > 0 &&
          h("p", { className: "meta" }, "To create · ", missing.map((row) => row.name).join(", ")),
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
                h("td", null, row.name),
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
                  repairs[String(row.pubkey)]?.fixed
                    ? agentType
                    : row.type || (row.state === "created" || row.state === "present" ? "Not reported" : "—"),
                  row.error && h("p", { role: "alert" }, row.error),
                  row.mismatch &&
                    !repairs[String(row.pubkey)]?.fixed &&
                    h(
                      "button",
                      {
                        type: "button",
                        className: "type-repair",
                        "aria-label": `Fix type for ${row.name} to ${agentType}`,
                        "data-testid": `fix-type-${row.role}`,
                        disabled: repairs[String(row.pubkey)]?.busy,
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
                disabled: !agentType || repairs[repairKey]?.busy,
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
