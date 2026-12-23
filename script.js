const navToggle = document.querySelector('.nav-toggle');
const nav = document.querySelector('.site-nav');
const mobileNav = matchMedia('(max-width: 820px)');
const menuBackground = document.querySelectorAll('main, footer, .mobile-actions, .site-header .brand');

function setMenu(open, returnFocus = false) {
  nav.classList.toggle('open', open);
  navToggle.setAttribute('aria-expanded', String(open));
  navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  document.body.classList.toggle('nav-open', open);
  nav.inert = mobileNav.matches && !open;
  menuBackground.forEach(element => { element.inert = mobileNav.matches && open; });
  if (open) nav.querySelector('a')?.focus();
  if (!open && returnFocus) navToggle.focus();
}

navToggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  if (!mobileNav.matches) return;
  const target = document.getElementById(link.hash.slice(1));
  setMenu(false);
  if (target) {
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }
}));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) setMenu(false, true);
});
mobileNav.addEventListener('change', () => setMenu(false));
setMenu(false);

const header = document.querySelector('.site-header');
addEventListener('scroll', () => header.classList.toggle('scrolled', scrollY > 40), { passive: true });
document.getElementById('year').textContent = new Date().getFullYear();

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  }), { threshold: .12 });
  document.querySelectorAll('.reveal').forEach(element => observer.observe(element));
} else {
  document.querySelectorAll('.reveal').forEach(element => element.classList.add('visible'));
}

// Require at least one contact method while preserving the browser's native
// validation and the direct Formspark POST. Email still uses its native type.
const quoteForm = document.querySelector('.quote-form');
if (quoteForm) {
  const phone = quoteForm.elements.namedItem('phone');
  const email = quoteForm.elements.namedItem('email');
  if (phone && email) {
    const syncContactValidation = () => {
      const hasContact = Boolean(phone.value.trim() || email.value.trim());
      phone.setCustomValidity(hasContact ? '' : 'Please enter a phone number or email address.');
    };
    for (const event of ['input', 'change', 'focusin', 'click', 'keydown']) {
      quoteForm.addEventListener(event, syncContactValidation);
    }
    addEventListener('pageshow', syncContactValidation);
    syncContactValidation();
  }
}
