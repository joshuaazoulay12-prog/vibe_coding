// Small helpers for building the page. Text always goes in as text, never as markup.
const SVG = 'http://www.w3.org/2000/svg';
function fill(node, props, kids) {
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'on') for (const [event, f] of Object.entries(v)) node.addEventListener(event, f);
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) node.style.setProperty(p, x);
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'hidden' || k === 'selected' || k === 'open') node[k] = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid !== null && kid !== undefined && kid !== false) node.append(kid instanceof Node ? kid : String(kid));
  return node;
}
export const h = (tag, props, ...kids) => fill(document.createElement(tag), props, kids);
export const s = (tag, props, ...kids) => fill(document.createElementNS(SVG, tag), props, kids);
export const $ = (id) => document.getElementById(id);
export const show = (node, ...kids) => { node.replaceChildren(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false).map((k) => (k instanceof Node ? k : document.createTextNode(String(k))))); return node; };
/** Paragraphs from plain text. */
export const prose = (text, cls) => String(text ?? '').split(/\n{1,}/).filter((t) => t.trim()).map((t) => h('p', cls ? { class: cls } : null, t.trim()));
