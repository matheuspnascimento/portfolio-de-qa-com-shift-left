/** Cria elementos sem innerHTML: todo texto entra como textContent (CA09.3). */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'testid') node.dataset.testid = value;
    else if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.filter(Boolean));
  return node;
}

let toastTimer;

export function showToast(message) {
  const toast = document.getElementById('toast');
  clearTimeout(toastTimer);
  toast.textContent = message;
  toastTimer = setTimeout(() => {
    toast.textContent = '';
  }, 5000);
}

export function clearToast() {
  clearTimeout(toastTimer);
  document.getElementById('toast').textContent = '';
}

export function clearError() {
  document.querySelector('[data-testid="error-message"]')?.remove();
}

export function showError(message) {
  clearError();
  document
    .getElementById('notices')
    .append(el('p', { class: 'error', role: 'alert', testid: 'error-message', text: message }));
}

export function field({ id, label, type = 'text', testid, errorTestid, autocomplete, hint }) {
  const input = el('input', { id, name: id, type, testid, autocomplete });
  const error =
    errorTestid && el('p', { id: `${id}-error`, class: 'field-error', testid: errorTestid, hidden: true });
  const hintNode = hint && el('p', { id: `${id}-hint`, class: 'hint', text: hint });
  const describedBy = [hintNode?.id, error?.id].filter(Boolean).join(' ');
  if (describedBy) input.setAttribute('aria-describedby', describedBy);
  return { input, error, node: el('div', { class: 'field' }, el('label', { for: id, text: label }), input, hintNode, error) };
}
