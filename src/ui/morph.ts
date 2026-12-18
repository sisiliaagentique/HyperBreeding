/**
 * Minimal DOM morphing: updates `target` in place to match `html`, keeping
 * existing elements (and thus focus, hover state and in-flight clicks) when
 * the structure is unchanged. Only attributes/text that differ are touched.
 */
export function morph(target: HTMLElement, html: string) {
  const tpl = document.createElement("template");
  tpl.innerHTML = html;
  morphChildren(target, tpl.content);
}

function morphChildren(from: Node, to: Node) {
  const a = Array.from(from.childNodes);
  const b = Array.from(to.childNodes);
  for (let i = 0; i < b.length; i++) {
    const nb = b[i];
    const na = a[i];
    if (!na) {
      from.appendChild(nb.cloneNode(true));
      continue;
    }
    if (na.nodeType !== nb.nodeType || na.nodeName !== nb.nodeName) {
      from.replaceChild(nb.cloneNode(true), na);
      continue;
    }
    if (na.nodeType === Node.TEXT_NODE || na.nodeType === Node.COMMENT_NODE) {
      if (na.nodeValue !== nb.nodeValue) na.nodeValue = nb.nodeValue;
      continue;
    }
    const ea = na as Element;
    const eb = nb as Element;
    for (const attr of Array.from(eb.attributes)) if (ea.getAttribute(attr.name) !== attr.value) ea.setAttribute(attr.name, attr.value);
    for (const attr of Array.from(ea.attributes)) if (!eb.hasAttribute(attr.name)) ea.removeAttribute(attr.name);
    // keep live values of form controls the user is editing
    if (ea instanceof HTMLInputElement && document.activeElement !== ea && ea.type !== "file") {
      const v = (eb as HTMLInputElement).getAttribute("value") ?? "";
      if (ea.type === "checkbox") ea.checked = (eb as HTMLInputElement).hasAttribute("checked");
      else if (ea.value !== v) ea.value = v;
    }
    morphChildren(ea, eb);
    if (ea instanceof HTMLSelectElement && document.activeElement !== ea) {
      const sel = (eb as HTMLSelectElement).querySelector("option[selected]") as HTMLOptionElement | null;
      if (sel) ea.value = sel.value;
    }
  }
  for (let i = a.length - 1; i >= b.length; i--) from.removeChild(a[i]);
}
