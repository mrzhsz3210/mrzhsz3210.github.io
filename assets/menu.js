const menu = document.querySelector('.menu');
const trigger = menu.querySelector('summary');

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) {
    menu.open = false;
    trigger.focus();
  }
});

document.addEventListener('click', event => {
  if (!menu.contains(event.target) || event.target.closest('.menu-list a')) {
    menu.open = false;
  }
});

menu.addEventListener('focusout', event => {
  if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
});

window.addEventListener('pageshow', () => { menu.open = false; });

