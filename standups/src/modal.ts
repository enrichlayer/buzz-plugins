// The one place Standups opens a native modal dialog (the check-in dialog and the Sprint Focus dialog both do), so the
// form keeps the dialog it has always drawn where Buzz's ui.Dialog is not used.

/** Opens a native dialog modally, if it is there. */
export function openModal(dialog: HTMLDialogElement | null | undefined): void {
  dialog?.showModal();
}
