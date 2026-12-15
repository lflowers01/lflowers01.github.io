'use strict';

// A fixed preview keeps the work visible without following or covering the pointer.
const studyProjects = [...document.querySelectorAll('.study-project-list .project-card')];
function selectStudyProject(card) {
  for (const project of studyProjects) {
    const selected = project === card;
    project.classList.toggle('is-selected', selected);
    if (selected) project.setAttribute('aria-current', 'true');
    else project.removeAttribute('aria-current');
  }
}
for (const card of studyProjects) {
  card.addEventListener('pointerenter', () => selectStudyProject(card));
  card.addEventListener('focusin', () => selectStudyProject(card));
}
if (studyProjects[0]) selectStudyProject(studyProjects[0]);

// About divider: the dots nearest the mouse light up.
{
  const about = document.querySelector('.study-about'), collage = about && about.querySelector('.about-collage');
  if (collage && matchMedia('(hover: hover)').matches) {
    about.addEventListener('pointermove', event => {
      const top = collage.getBoundingClientRect().top + parseFloat(getComputedStyle(collage, '::before').top);
      collage.style.setProperty('--glow-y', `${event.clientY - top}px`);
      about.classList.add('is-lit');
    });
    about.addEventListener('pointerleave', () => about.classList.remove('is-lit'));
  }
}
