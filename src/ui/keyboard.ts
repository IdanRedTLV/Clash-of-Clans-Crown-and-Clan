/** Form fields own their keys instead of moving the map or selecting battle units. */
export function typingTarget(element: Element | null) {
  if (!element) return false;
  if (element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) return true;
  if (element instanceof HTMLInputElement)
    return !['button', 'checkbox', 'radio', 'submit', 'reset', 'image', 'color', 'file'].includes(
      element.type,
    );
  return element instanceof HTMLElement && element.isContentEditable;
}

/** A closed details element hides its body, even in browsers that return layout rectangles for it. */
function insideClosedDetails(element: HTMLElement) {
  for (
    let details = element.closest('details:not([open])');
    details;
    details = details.parentElement?.closest('details:not([open])') ?? null
  ) {
    const summary = Array.from(details.children).find((child) => child.tagName === 'SUMMARY');
    if (!summary?.contains(element)) return true;
  }
  return false;
}

function dialogTabStops(dialog: HTMLElement) {
  return Array.from(
    dialog.querySelectorAll<HTMLElement>(
      'button,input,select,textarea,a[href],summary,[tabindex],[contenteditable]',
    ),
  )
    .filter((element) => {
      const editableHost =
        element.isContentEditable &&
        !element.parentElement?.isContentEditable &&
        !element.hasAttribute('tabindex');
      return (
        (element.tabIndex >= 0 || editableHost) &&
        !element.matches(':disabled') &&
        !element.closest('[inert], [hidden]') &&
        !insideClosedDetails(element) &&
        element.getClientRects().length > 0 &&
        getComputedStyle(element).visibility === 'visible'
      );
    })
    .sort(
      (a, b) => (a.tabIndex > 0 ? a.tabIndex : Infinity) - (b.tabIndex > 0 ? b.tabIndex : Infinity),
    );
}

/** Keep sequential keyboard navigation inside the current dialog, including disclosure controls. */
export function trapDialogTab(event: KeyboardEvent, dialog: HTMLElement, startingHeading = false) {
  if (
    event.key !== 'Tab' ||
    event.defaultPrevented ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey
  )
    return;
  const items = dialogTabStops(dialog);
  const first = items[0],
    last = items.at(-1);
  const active = dialog.ownerDocument.activeElement;
  const outside = !dialog.contains(active) || active === dialog;
  if (!first || !last) {
    event.preventDefault();
    if (!dialog.hasAttribute('tabindex')) dialog.tabIndex = -1;
    dialog.focus();
  } else if (event.shiftKey && (outside || startingHeading || active === first)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (outside || active === last)) {
    event.preventDefault();
    first.focus();
  }
}
