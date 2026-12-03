const toggle = document.querySelector('.nav-toggle');
const links = document.querySelector('.nav-links');

if (toggle && links) {
  toggle.addEventListener('click', () => {
    const open = links.toggleAttribute('data-open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  for (const link of links.querySelectorAll('a')) {
    link.addEventListener('click', () => {
      links.removeAttribute('data-open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  }
}

document.documentElement.classList.add('js');

const sections = document.querySelectorAll('.reveal');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced || !('IntersectionObserver' in window)) {
  for (const section of sections) section.classList.add('in');
} else {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.08 }
  );
  for (const section of sections) observer.observe(section);
}
