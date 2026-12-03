const toggle = document.querySelector('.menu');
const nav = document.getElementById('nav');

if (toggle && nav) {
  toggle.addEventListener('click', () => {
    const open = nav.toggleAttribute('data-open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  for (const link of nav.querySelectorAll('a')) {
    link.addEventListener('click', () => {
      nav.removeAttribute('data-open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  }
}

for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', async () => {
    const target = document.getElementById(button.getAttribute('data-copy') ?? '');
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target.textContent ?? '');
      button.textContent = 'Copied';
      setTimeout(() => {
        button.textContent = 'Copy';
      }, 1400);
    } catch {
      button.textContent = 'Copy failed';
    }
  });
}
