const navToggle = document.querySelector('.nav-toggle');
const navigation = document.querySelector('#primary-nav');

navToggle?.addEventListener('click', () => {
  const isOpen = navigation?.classList.toggle('is-open') ?? false;
  navToggle.setAttribute('aria-expanded', String(isOpen));
});

document.querySelector('[data-dismiss-flash]')?.addEventListener('click', (event) => {
  event.currentTarget.closest('[data-flash]')?.remove();
});

const flash = document.querySelector('[data-flash]');
if (flash) window.setTimeout(() => flash.remove(), 6000);

document.querySelectorAll('[data-open-dialog]').forEach((button) => {
  button.addEventListener('click', () => {
    document.getElementById(button.dataset.openDialog)?.showModal();
  });
});

document.querySelectorAll('[data-close-dialog]').forEach((button) => {
  button.addEventListener('click', () => button.closest('dialog')?.close());
});

document.querySelectorAll('dialog').forEach((dialog) => {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
});

function activateCoverFallback(frame) {
  frame?.classList.add('is-missing');
}

function bindCoverImage(image) {
  const frame = image.closest('[data-cover-frame]');
  if (image.complete && image.naturalWidth === 0) activateCoverFallback(frame);
  image.addEventListener('error', () => activateCoverFallback(frame), { once: true });
  image.addEventListener('load', () => frame?.classList.remove('is-missing'), { once: true });
}

document.querySelectorAll('[data-cover-image]').forEach(bindCoverImage);
document.querySelectorAll('[data-cover-frame]').forEach((frame) => {
  if (!frame.querySelector('[data-cover-image]')) activateCoverFallback(frame);
});

const coverInput = document.querySelector('#coverUrl');
const preview = document.querySelector('.large-cover-preview');
coverInput?.addEventListener('change', () => {
  const value = coverInput.value.trim();
  if (!preview) return;

  preview.querySelector('img')?.remove();
  if (!value) {
    activateCoverFallback(preview);
    return;
  }

  const image = document.createElement('img');
  image.src = value;
  image.alt = 'Book cover preview';
  image.dataset.coverImage = '';
  preview.prepend(image);
  preview.classList.remove('is-missing');
  bindCoverImage(image);
});
