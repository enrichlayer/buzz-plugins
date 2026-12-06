// The Linear key: the form that asks for it, the View menu's group that says where it is stored and removes or moves
// it, and the connection notice when Linear refuses it or cannot be reached.
import type { FormEvent } from "react";
import { setKey, useHelperStatus, useKey } from "./credentials";
import { KEYCHAIN_CREDENTIAL } from "./queries";
import type { LinearRuntime } from "./runtime";
import { styles } from "./styles";

/** After the key is removed the key form replaces the page; focus its field. */
const focusKeyField = () => setTimeout(() => document.getElementById("enrichlayer-linear-key")?.focus(), 0);

export function createKeyForm(rt: LinearRuntime) {
  const { React, h, keychain } = rt;
  const { useState } = React;
  const nativeStore = /Linux/i.test(navigator.platform || navigator.userAgent) ? "Secret Service" : "Keychain";
  const nativeStoreSystem = nativeStore === "Keychain" ? "macOS Keychain" : "Linux Secret Service";

  /** Removing the saved key and moving it to the native store, shared by the View menu and the connection notice. */
  function useKeyActions() {
    const key = useKey(rt);
    const helper = useHelperStatus(rt);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    // forget and migrate stay two functions: removing a key outside the helper is synchronous, so its busy flag
    // clears in the same event (one render); a shared async step would add a render with the buttons disabled.
    async function forget() {
      if (busy) return false;
      setBusy(true);
      setError("");
      try {
        if (key === KEYCHAIN_CREDENTIAL) await keychain.remove();
        setKey(rt, "");
        return true;
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not remove the key.");
        return false;
      } finally {
        setBusy(false);
      }
    }
    async function migrate() {
      if (busy || !key || key === KEYCHAIN_CREDENTIAL) return false;
      setBusy(true);
      setError("");
      try {
        await keychain.save(key);
        setKey(rt, KEYCHAIN_CREDENTIAL);
        return true;
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : `Could not move the key to ${nativeStore}.`);
        return false;
      } finally {
        setBusy(false);
      }
    }
    return { key, helper, error, busy, forget, migrate };
  }

  /**
   * The View menu's "Linear key" group, last in the menu: where the key is stored, Move to Keychain when
   * the native helper is there and the key is not in it, and Remove key.
   */
  function KeyMenuSection({ organization, account }: { organization?: string; account?: string }) {
    const { key, helper, error, busy, forget, migrate } = useKeyActions();
    if (!key) return null;
    const label = ["Linear key", organization, account].filter(Boolean).join(" · ");
    return h("div", { className: "el-key-menu", role: "group", "aria-label": label },
      h("div", { className: "el-menu-separator", role: "separator" }),
      h("div", { className: "el-menu-group-label", "aria-hidden": true }, label),
      h("p", { className: "el-menu-note" }, key === KEYCHAIN_CREDENTIAL
        ? `Saved in ${nativeStoreSystem}. Requests use the native helper.`
        : "Saved in WebView storage on this device."),
      key !== KEYCHAIN_CREDENTIAL && helper === "available"
        ? h("button", { type: "button", className: "el-menu-item", disabled: busy, onClick: async (event) => {
            const item = event.currentTarget;
            const menu = item.closest("details");
            if (await migrate() && menu) { menu.open = false; menu.querySelector("summary")?.focus(); }
          } }, `Move to ${nativeStore}`)
        : null,
      h("button", { type: "button", className: "el-menu-item el-menu-danger", disabled: busy, onClick: async () => {
        if (await forget()) focusKeyField();
      } }, "Remove key"),
      error ? h("p", { role: "alert", className: "el-menu-note el-menu-danger" }, error) : null);
  }

  /**
   * The page's one connection notice: shown only when the issue list's live check (the read that reports
   * Linear's readiness to EL Hub) fails, saying what is wrong and offering the fix.
   */
  function ConnectionNotice({ message, retry }: { message: string; retry: () => void }) {
    const { busy, error, forget } = useKeyActions();
    const refused = /refused this API key|authenticat/i.test(message);
    const unreachable = /Could not reach Linear/i.test(message);
    const text = refused
      ? "Linear did not accept your saved API key. It may have been revoked or mistyped."
      : unreachable
        ? "Linear cannot be reached. Check your internet connection."
        : `Linear could not load your issues. ${message.replace(/^Linear:\s*/, "")}`;
    return h("div", { role: "alert", className: "el-notice el-connection-notice", style: styles.row },
      h("span", null, text),
      refused
        ? h("button", { type: "button", className: "el-primary", style: styles.button, disabled: busy, onClick: async () => {
            if (await forget()) focusKeyField();
          } }, "Enter a new key")
        : null,
      h("button", { type: "button", style: styles.button, disabled: busy, onClick: retry }, "Try again"),
      error ? h("span", null, error) : null);
  }

  /** The key form, shown while no Linear key is saved. */
  function KeyForm() {
    const key = useKey(rt);
    const helper = useHelperStatus(rt);
    const [draft, setDraft] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    async function save(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      const value = draft.trim();
      if (!value || busy || helper === "unknown") return;
      setBusy(true);
      setError("");
      try {
        if (helper === "available") {
          await keychain.save(value);
          setKey(rt, KEYCHAIN_CREDENTIAL);
        } else {
          setKey(rt, value);
        }
        setDraft("");
      } catch (cause) {
        setError(
          cause instanceof Error && helper === "available"
            ? cause.message
            : "Could not save the key on this device.",
        );
      } finally {
        setBusy(false);
      }
    }
    if (key) return null;
    return h(
      "form",
      { onSubmit: save, className:"el-connect", style: { display: "grid", gap: "var(--space-2, 8px)" } },
      h(
        "label",
        { htmlFor: "enrichlayer-linear-key" },
        "Linear API key",
      ),
      h(
        "div",
        { style: styles.row },
        h("input", {
          id: "enrichlayer-linear-key",
          type: "password",
          autoComplete: "off",
          spellCheck: false,
          "aria-invalid": error ? true : undefined,
          value: draft,
          placeholder: "lin_api_…",
          disabled: busy,
          style: styles.input,
          onChange: (event) => setDraft(event.target.value),
        }),
        h(
          "button",
          { type: "submit", disabled: busy || helper === "unknown" || !draft.trim(), className:"el-primary", style: styles.button },
          busy ? "Saving…" : "Save key",
        ),
      ),
      h(
        "p",
        { style: styles.meta },
        helper === "available"
          ? `The native helper stores this key in ${nativeStoreSystem} and sends Linear requests on your behalf.`
          : helper === "unavailable"
            ? "The native credential helper is unavailable. The direct fallback stores this key unencrypted in this device's app storage."
            : "Checking for the native credential helper…",
      ),
      error ? h("p", { role: "alert" }, error) : null,
    );
  }

  return { KeyForm, KeyMenuSection, ConnectionNotice };
}
