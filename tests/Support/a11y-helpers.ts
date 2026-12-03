import { expect } from "vitest";

const INTERACTIVE_SELECTOR = [
  "button:not([disabled])",
  "a[href]",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[contenteditable='true']",
  "[role='button']:not([aria-disabled='true'])",
  "[role='link']",
  "[role='checkbox']",
  "[role='radio']",
  "[role='menuitem']",
  "[role='menuitemcheckbox']",
  "[role='menuitemradio']",
  "[role='tab']",
  "[role='switch']",
  "[role='combobox']",
  "[role='searchbox']",
  "[role='slider']",
  "[role='spinbutton']",
  "[role='treeitem'][tabindex]:not([tabindex='-1'])",
].join(", ");

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
  "[contenteditable='true']",
].join(", ");

function referencedText(element: Element, attribute: string): string
{
  const value = element.getAttribute(attribute);

  if (value === null) {
    return "";
  }

  const target = document.getElementById(value);

  if (target === null) {
    return "";
  }

  return (target.textContent ?? "").trim();
}

function labelText(element: Element): string
{
  const label = element.closest("label");

  if (label !== null) {
    const own = [...label.querySelectorAll(":scope > :not(input, select, textarea)")];
    const text = own.map((node) => (node.textContent ?? "").trim()).join(" ");

    if (text.length > 0) {
      return text;
    }
  }

  const id = element.getAttribute("id");

  if (id !== null) {
    const forLabel = document.querySelector(`label[for="${CSS.escape(id)}"]`);

    if (forLabel !== null) {
      return (forLabel.textContent ?? "").trim();
    }
  }

  return "";
}

export function accessibleName(element: Element): string
{
  const ariaLabel = (element.getAttribute("aria-label") ?? "").trim();

  if (ariaLabel.length > 0) {
    return ariaLabel;
  }

  const labeledBy = referencedText(element, "aria-labelledby");

  if (labeledBy.length > 0) {
    return labeledBy;
  }

  const text = (element.textContent ?? "").trim();

  if (text.length > 0) {
    return text;
  }

  const label = labelText(element);

  if (label.length > 0) {
    return label;
  }

  return (element.getAttribute("title") ?? "").trim();
}

export function findNamedInteractiveElements(container: HTMLElement): readonly string[]
{
  const offenders: string[] = [];

  for (const element of container.querySelectorAll<HTMLElement>(INTERACTIVE_SELECTOR)) {
    if (element.getAttribute("aria-hidden") === "true") {
      continue;
    }

    if (accessibleName(element).length === 0) {
      offenders.push(`<${element.tagName.toLowerCase()}>${element.className ? ` class="${element.className}"` : ""}`);
    }
  }

  return offenders;
}

export function findFocusablesInsideAriaHidden(container: HTMLElement): readonly string[]
{
  const offenders: string[] = [];

  for (const hidden of container.querySelectorAll<HTMLElement>('[aria-hidden="true"]')) {
    for (const focusable of hidden.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)) {
      offenders.push(`<${focusable.tagName.toLowerCase()}> inside aria-hidden="${hidden.className}"`);
    }
  }

  return offenders;
}

export function findUnlabelledDialogs(container: HTMLElement): readonly string[]
{
  const offenders: string[] = [];

  for (const dialog of container.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]')) {
    if (dialog.getAttribute("role") === "alertdialog") {
      if (dialog.getAttribute("aria-modal") !== "true" && accessibleName(dialog).length === 0) {
        offenders.push("inline confirmation without accessible name");
      }

      continue;
    }

    if (dialog.getAttribute("aria-modal") !== "true") {
      offenders.push("dialog without aria-modal");
      continue;
    }

    if (accessibleName(dialog).length === 0) {
      offenders.push("dialog without accessible name");
    }
  }

  return offenders;
}

export function assertAccessibleTree(container: HTMLElement): void
{
  const violations: string[] = [];
  violations.push(...findNamedInteractiveElements(container).map((item) => `unnamed interactive: ${item}`));
  violations.push(...findFocusablesInsideAriaHidden(container).map((item) => `focusable inside aria-hidden: ${item}`));
  violations.push(...findUnlabelledDialogs(container).map((item) => `unlabeled/unmodal: ${item}`));
  expect(violations).toEqual([]);
}
