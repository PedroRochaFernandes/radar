/** Ponto de entrada: liga os eventos do DOM às ações e faz o primeiro desenho. */
import { ctx } from './state.js';
import { ACTIONS, CHANGES, FORMS, handleInput } from './app/actions.js';
import { renderAll, setShow, tick, toast } from './app/dom.js';

const phoneOf = (node) => {
  const el = node.closest('.phone');
  return el ? ctx.phones[el.dataset.p] : null;
};

/** Um erro numa ação não pode travar a demo: registra e avisa no celular. */
function safely(p, fn) {
  try {
    fn();
  } catch (err) {
    console.error('[RADAR]', err);
    toast(p || ctx.phones.u, 'Algo deu errado nessa tela. Tente de novo.');
  }
}

document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-a]');
  if (!el) return;
  const action = ACTIONS[el.dataset.a];
  if (!action) return;
  if (el.getAttribute('aria-disabled') === 'true' && el.dataset.a !== 'onb-next') return;
  const p = phoneOf(el);
  safely(p, () => action(p, el.dataset, el));
});

document.addEventListener('keydown', (event) => {
  const el = event.target;
  if ((event.key === 'Enter' || event.key === ' ') && el.classList && el.classList.contains('pin')) {
    event.preventDefault();
    const p = phoneOf(el);
    safely(p, () => ACTIONS.pin(p, el.dataset));
  }
  if (event.key === 'Escape') {
    const p = phoneOf(el) || ctx.phones.u;
    if (p.sheet) safely(p, () => ACTIONS['close-sheet'](p));
  }
});

document.addEventListener('input', (event) => {
  const p = phoneOf(event.target);
  if (p) safely(p, () => handleInput(p, event.target));
});

document.addEventListener('change', (event) => {
  const el = event.target, key = el.dataset ? el.dataset.ch : null, p = phoneOf(el);
  if (key && p && CHANGES[key]) safely(p, () => CHANGES[key](p, el));
});

document.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.target, p = phoneOf(form), handler = FORMS[form.dataset.f];
  if (p && handler) safely(p, () => handler(p, form));
});

setShow('u');
renderAll();
tick();
setInterval(tick, 1000);
