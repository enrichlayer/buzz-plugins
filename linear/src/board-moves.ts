// A board move: the card's new place (and state) written to Linear, read back with its neighbours, and shown at once
// while it saves; a failed or different readback shows what Linear holds, with the reason under the card.
import type { Dispatch, SetStateAction } from "react";
import type { Placement } from "./board";
import { boardPlacement } from "./board";
import { linearQuery } from "./client";
import { MUTATIONS, QUERIES } from "./queries";
import { patchCachedIssue } from "./reads";
import type { LinearRuntime } from "./runtime";
import { errorMessage } from "./runtime";
import type { Issue, PlacementRow, WorkflowState } from "./types";

/** A board move in flight or done, per issue; a neighbour's is read again before trusting its readback. */
export type MoveOperation = { pending: boolean };
/** What a move works with on the Linear page: the credential, every issue's latest move, whether the view the move
 * started in is still shown, and the page's overrides (cards shown at their new place), moves in flight and errors. */
export type BoardMovePage = {
  key: string;
  operations: Map<string | undefined, MoveOperation>;
  active: () => boolean;
  setOverrides: Dispatch<SetStateAction<Map<string, Issue>>>;
  setMoving: Dispatch<SetStateAction<Record<string, boolean>>>;
  setMoveErrors: Dispatch<SetStateAction<Record<string, string>>>;
};

export async function moveBoardIssue(rt: LinearRuntime, page: BoardMovePage, issue: Issue, targetState: WorkflowState | undefined, targetName: string, cards: Issue[], index: number): Promise<void> {
  const { key, operations, active, setOverrides, setMoving, setMoveErrors } = page;
  if (!targetState) {
    setMoveErrors((current) => ({
      ...current,
      [issue.id]: `${issue.team?.name ?? "This team"} has no “${targetName}” workflow state.`,
    }));
    return;
  }
  if (operations.get(issue.id)?.pending) return;
  let placement: Placement | null;
  try {
    placement = boardPlacement(cards, issue, index, issue.state?.id === targetState.id);
  } catch (error) {
    // boardPlacement throws Errors only, so this is its message, as before.
    const message = errorMessage(error);
    setMoveErrors((current) => ({ ...current, [issue.id]: message }));
    return;
  }
  if (!placement) return;
  // Keep completed generations so a delayed read cannot restore a neighbor moved since it started.
  const neighbors = new Map([placement.previous, placement.next].filter(Boolean)
    .map((id): [string | undefined, MoveOperation | undefined] => [id, operations.get(id)]));
  function unchangedNeighbor(id: string | undefined) {
    const generation = neighbors.get(id);
    return neighbors.has(id) && !generation?.pending && operations.get(id) === generation;
  }
  const token = { pending: true };
  operations.set(issue.id, token);
  setMoving((current) => ({ ...current, [issue.id]: true }));
  setMoveErrors((current) => ({ ...current, [issue.id]: "" }));
  const input: { sortOrder: number; stateId?: string } = { sortOrder: placement.sortOrder };
  if (targetState.id !== issue.state.id) input.stateId = targetState.id;
  setOverrides((current) => new Map(current).set(issue.id, { ...issue, state: targetState, sortOrder: input.sortOrder }));
  let confirmed: Issue | undefined;
  try {
    const data = await linearQuery(rt.queryHost, key, MUTATIONS.moveCard, { id: issue.id, input });
    if (!data.issueUpdate?.success || data.issueUpdate.issue?.id !== issue.id) {
      throw new Error("Linear did not confirm the move.");
    }
    confirmed = data.issueUpdate.issue;
    if (!active()) return;
    const ids = [issue.id, placement.previous, placement.next].filter(Boolean);
    const readback = await linearQuery(rt.queryHost, key, QUERIES.boardPlacement, { ids });
    if (!active()) return;
    const rows = new Map(readback.issues.nodes.map((row): [string | undefined, PlacementRow] => [row.id, row]));
    const actual = rows.get(issue.id);
    if (!actual) throw new Error("The moved issue was unavailable on readback.");
    confirmed = { ...confirmed, ...actual };
    const placed = confirmed; // for the updater below, which TypeScript cannot narrow confirmed in; it is not reassigned
    const previous = rows.get(placement.previous);
    const next = rows.get(placement.next);
    setOverrides((current) => {
      const updated = new Map(current);
      for (const card of cards) {
        const row = rows.get(card.id);
        if (row && unchangedNeighbor(card.id)) {
          updated.set(card.id, { ...card, ...updated.get(card.id), ...row });
        }
      }
      return updated.set(issue.id, placed);
    });
    // Cached reads (this list, other scopes, the issue panel) must not show the pre-move state.
    patchCachedIssue(rt, confirmed);
    for (const id of [placement.previous, placement.next]) if (id && rows.get(id) && unchangedNeighbor(id)) patchCachedIssue(rt, rows.get(id));
    if (actual.state?.id !== targetState.id || !Number.isFinite(actual.sortOrder) ||
        (unchangedNeighbor(placement.previous) && (previous?.state.name !== targetName || !(previous.sortOrder < actual.sortOrder))) ||
        (unchangedNeighbor(placement.next) && (next?.state.name !== targetName || !(actual.sortOrder < next.sortOrder)))) {
      throw new Error("Linear returned a different board position.");
    }
  } catch (error) {
    if (active()) {
      setOverrides((current) => new Map(current).set(issue.id, confirmed ?? issue));
      const correction = confirmed ? "Showing the position returned by Linear." : `The card was restored to ${issue.state.name} at its previous position.`;
      // Every error here is an Error (linearQuery's or this function's), so this is its message, as before.
      const message = errorMessage(error);
      setMoveErrors((current) => ({ ...current, [issue.id]: `${message} ${correction}` }));
    }
  } finally {
    if (operations.get(issue.id) === token) {
      operations.set(issue.id, { pending: false });
      if (active()) {
        setMoving((current) => ({ ...current, [issue.id]: false }));
      }
    }
  }
}
