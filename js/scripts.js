const cursor = document.getElementById('cursor');
const trail = document.getElementById('cursor-trail');
if (cursor && trail && window.matchMedia('(pointer: fine)').matches) {
  let mx = 0, my = 0, tx = 0, ty = 0;
  document.addEventListener('mousemove', event => {
    mx = event.clientX;
    my = event.clientY;
    cursor.style.transform = `translate(${mx - 6}px, ${my - 6}px)`;
  });
  window.setInterval(() => {
    tx += (mx - tx);
    ty += (my - ty);
    trail.style.transform = `translate(${tx - 16}px, ${ty - 16}px)`;
  }, 16);
  document.querySelectorAll('a, button').forEach(element => {
    element.addEventListener('mouseenter', () => {
      cursor.style.transform += ' scale(1.8)';
      cursor.style.background = '#d4c5e8';
    });
    element.addEventListener('mouseleave', () => {
      cursor.style.background = 'var(--blush)';
    });
  });
}

const revealElements = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        entry.target.querySelectorAll('.skill-bar-fill').forEach(bar => {
          bar.style.width = bar.dataset.width;
        });
      }
    });
  }, { threshold: 0.12 });
  revealElements.forEach(element => observer.observe(element));
} else {
  revealElements.forEach(element => element.classList.add('visible'));
}

const lightbox = document.getElementById('lightbox');
const lbThumb = document.getElementById('lightbox-thumb');
const lbPanorama = document.getElementById('lightbox-panorama');
const lbHint = document.getElementById('panorama-hint');
const lbCat = document.getElementById('lightbox-cat');
const lbTitle = document.getElementById('lightbox-title');
const lbDesc = document.getElementById('lightbox-desc');
const lbClose = document.getElementById('lightbox-close');
const lbBackdrop = document.getElementById('lightbox-backdrop');
const lbGallery = document.getElementById('lightbox-gallery');
const langToggle = document.getElementById('lang-toggle');
const projectButtons = Array.from(document.querySelectorAll('.project-thumb'));
let activeContent = null;
let pannellumViewer = null;
let galleryViewers = [];
let returnFocusElement = null;
let previousBodyOverflow = '';

function buildGallery(galleryData) {
  lbGallery.replaceChildren();
  galleryViewers.forEach(viewer => viewer.destroy());
  galleryViewers = [];
  if (!galleryData) return;

  const segments = galleryData.split('|');
  let currentCols = 3;
  let index = 0;
  while (index < segments.length) {
    const segment = segments[index].trim();
    if (segment.startsWith('row:')) {
      currentCols = parseInt(segment.replace('row:', ''), 10) || 3;
      index++;
    } else if (segment.startsWith('text:')) {
      const paragraph = document.createElement('p');
      paragraph.className = 'gallery-text';
      paragraph.textContent = segment.replace('text:', '').trim();
      lbGallery.appendChild(paragraph);
      index++;
    } else if (segment.startsWith('pano:')) {
      const source = segment.replace('pano:', '').trim();
      const viewerId = `gallery-pano-${galleryViewers.length}`;
      const wrapper = document.createElement('div');
      wrapper.className = 'gallery-panorama-row';
      wrapper.id = viewerId;
      lbGallery.appendChild(wrapper);

      const hint = document.createElement('p');
      hint.className = 'gallery-panorama-hint';
      hint.textContent = activeContent.ui.panorama_hint;
      lbGallery.appendChild(hint);

      window.setTimeout(() => {
        if (lightbox.classList.contains('open') && lbGallery.contains(wrapper)) {
          galleryViewers.push(pannellum.viewer(viewerId, {
            type: 'equirectangular',
            panorama: source,
            autoLoad: true,
            autoRotate: -2,
            compass: false,
            showControls: true,
            mouseZoom: true
          }));
        }
      }, 150);
      index++;
    } else if (segment.startsWith('video:')) {
      const source = segment.replace('video:', '').trim();
      const wrapper = document.createElement('div');
      wrapper.className = 'gallery-video-row';
      const video = document.createElement('video');
      video.className = 'gallery-video';
      video.controls = true;
      video.preload = 'metadata';
      video.playsInline = true;
      const videoSource = document.createElement('source');
      videoSource.src = source;
      videoSource.type = 'video/mp4';
      video.appendChild(videoSource);
      wrapper.appendChild(video);
      lbGallery.appendChild(wrapper);
      index++;
    } else {
      const images = segment.split(',').map(source => source.trim()).filter(Boolean);
      if (images.length) {
        const row = document.createElement('div');
        row.className = `gallery-row cols-${currentCols}`;
        images.forEach(source => {
          const image = document.createElement('img');
          image.src = source;
          image.alt = '';
          image.loading = 'lazy';
          image.decoding = 'async';
          row.appendChild(image);
        });
        lbGallery.appendChild(row);
      }
      index++;
    }
  }
}

function stopActiveMedia() {
  lightbox.querySelectorAll('video').forEach(video => {
    video.pause();
    video.currentTime = 0;
    video.querySelectorAll('source').forEach(source => source.removeAttribute('src'));
    video.removeAttribute('src');
    video.load();
  });
  if (pannellumViewer) {
    pannellumViewer.destroy();
    pannellumViewer = null;
  }
  galleryViewers.forEach(viewer => viewer.destroy());
  galleryViewers = [];
  lbGallery.replaceChildren();
  lbThumb.replaceChildren();
}

function closeLightbox() {
  if (!lightbox.classList.contains('open')) return;
  stopActiveMedia();
  lightbox.classList.remove('open');
  lightbox.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = previousBodyOverflow;
  lbPanorama.classList.remove('active');
  lbHint.style.display = 'none';
  lbThumb.style.display = 'flex';
  if (returnFocusElement instanceof HTMLElement) returnFocusElement.focus();
}

function openProject(button) {
  if (!activeContent) return;
  const project = activeContent.projects[button.dataset.project];
  if (!project) throw new Error(`Missing project content: ${button.dataset.project}`);

  returnFocusElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  previousBodyOverflow = document.body.style.overflow;

  const videoSource = button.dataset.video;
  if (videoSource) {
    lbThumb.style.display = 'flex';
    const video = document.createElement('video');
    video.controls = true;
    video.preload = 'metadata';
    video.playsInline = true;
    video.className = 'lightbox-video';
    video.poster = button.dataset.img;
    const source = document.createElement('source');
    source.src = videoSource;
    source.type = 'video/mp4';
    video.appendChild(source);
    video.appendChild(document.createTextNode(activeContent.ui.video_unsupported));
    lbThumb.replaceChildren(video);
    lbPanorama.classList.remove('active');
    lbHint.style.display = 'none';
  } else {
    lbThumb.style.display = 'flex';
    const image = document.createElement('img');
    image.src = button.dataset.img;
    image.alt = project.title;
    image.style.width = '100%';
    image.style.height = '100%';
    image.style.objectFit = 'cover';
    image.style.display = 'block';
    image.style.borderRadius = '12px';
    lbThumb.replaceChildren(image);
    lbPanorama.classList.remove('active');
    lbHint.style.display = 'none';
  }

  lbCat.textContent = project.category;
  lbTitle.textContent = project.title;
  lbDesc.replaceChildren();
  project.detail.forEach(text => {
    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    lbDesc.appendChild(paragraph);
  });
  buildGallery(project.gallery);

  lightbox.classList.add('open');
  lightbox.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  lbClose.focus();
}

projectButtons.forEach(button => {
  button.addEventListener('click', () => openProject(button));
});
lbClose.addEventListener('click', closeLightbox);
lbBackdrop.addEventListener('click', closeLightbox);
document.addEventListener('keydown', event => {
  if (!lightbox.classList.contains('open')) return;
  if (event.key === 'Escape') {
    closeLightbox();
    return;
  }
  if (event.key !== 'Tab') return;

  const focusableElements = Array.from(lightbox.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), video[controls], [tabindex]:not([tabindex="-1"])'
  )).filter(element => element.getClientRects().length > 0);
  if (!focusableElements.length) {
    event.preventDefault();
    lightbox.focus();
    return;
  }

  const first = focusableElements[0];
  const last = focusableElements[focusableElements.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

function readStoredLanguage() {
  try {
    return localStorage.getItem('site-lang') || 'de';
  } catch (error) {
    console.warn('Could not read the saved site language.', error);
    return 'de';
  }
}

function storeLanguage(lang) {
  try {
    localStorage.setItem('site-lang', lang);
  } catch (error) {
    console.warn('Could not save the selected site language.', error);
  }
}

const contentCache = new Map();
async function loadContent(lang) {
  if (contentCache.has(lang)) return contentCache.get(lang);
  const response = await fetch(new URL(`content/${lang}.json`, document.baseURI));
  if (!response.ok) throw new Error(`Could not load content/${lang}.json (${response.status}).`);
  const content = await response.json();
  if (!content.ui || !content.projects) throw new Error(`Invalid content structure in content/${lang}.json.`);
  contentCache.set(lang, content);
  return content;
}

function applyLanguage(content, lang) {
  activeContent = content;
  document.querySelectorAll('[data-i18n]').forEach(element => {
    const value = content.ui[element.dataset.i18n];
    if (typeof value === 'string') element.textContent = value;
  });
  document.querySelectorAll('[data-i18n-html]').forEach(element => {
    const value = content.ui[element.dataset.i18nHtml];
    if (typeof value === 'string') element.innerHTML = value;
  });
  document.querySelectorAll('[data-i18n-aria-label]').forEach(element => {
    const value = content.ui[element.dataset.i18nAriaLabel];
    if (typeof value === 'string') element.setAttribute('aria-label', value);
  });
  document.querySelectorAll('[data-project-field]').forEach(element => {
    const [projectKey, field] = element.dataset.projectField.split('.');
    const project = content.projects[projectKey];
    if (project && typeof project[field] === 'string') element.textContent = project[field];
  });
  projectButtons.forEach(button => {
    const project = content.projects[button.dataset.project];
    if (!project) return;
    button.setAttribute('aria-label', `${project.title} — ${content.ui.open_project}`);
    const image = button.querySelector('img');
    if (image) image.alt = project.title;
  });

  document.documentElement.lang = lang;
  document.title = content.ui.page_title;
  document.querySelector('meta[name="description"]').content = content.ui.meta_description;
  document.querySelector('meta[property="og:title"]').content = content.ui.page_title;
  document.querySelector('meta[property="og:description"]').content = content.ui.meta_description;
  langToggle.textContent = lang === 'de' ? 'EN' : 'DE';
  langToggle.setAttribute('aria-label', content.ui.language_toggle);
}

async function changeLanguage(lang) {
  try {
    const content = await loadContent(lang);
    applyLanguage(content, lang);
    storeLanguage(lang);
  } catch (error) {
    console.error(`Language change to "${lang}" failed.`, error);
  }
}

projectButtons.forEach(button => {
  button.disabled = true;
});
langToggle.addEventListener('click', () => {
  const current = document.documentElement.lang === 'en' ? 'en' : 'de';
  changeLanguage(current === 'de' ? 'en' : 'de');
});

changeLanguage(readStoredLanguage()).then(() => {
  if (!activeContent) return;
  projectButtons.forEach(button => {
    button.disabled = false;
  });
}).catch(error => {
  console.error('Initial site content could not be loaded.', error);
});
