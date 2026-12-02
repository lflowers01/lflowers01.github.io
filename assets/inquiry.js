'use strict';

// Sends the website interest form; on any failure, offers the same answers as a ready-to-send email.
const inquiry = document.getElementById('inquiry-form');
if (inquiry) {
  const status = document.getElementById('inquiry-status'), button = inquiry.querySelector('button[type=submit]');
  inquiry.hidden = false;
  const summary = () => [...inquiry.elements].filter(e => e.name && e.name !== 'website' && e.type !== 'hidden' && (e.type !== 'radio' || e.checked))
    .map(e => `${(e.closest('fieldset')?.querySelector('legend') || e.closest('label').querySelector('.q')).firstChild.textContent.trim()} ${e.value}`).join('\n');
  inquiry.addEventListener('submit', async event => {
    event.preventDefault();
    if (!inquiry.reportValidity()) return;
    button.disabled = true; status.textContent = 'Sending…';
    let sent = false;
    try {
      const response = await fetch('/api/inquiry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(inquiry))) });
      sent = response.ok;
    } catch { /* Network failure: fall through to the email link. */ }
    if (sent) {
      inquiry.replaceChildren(status); status.textContent = "Thanks! I'll email you as soon as I can to set up a Google Meet.";
      return;
    }
    button.disabled = false;
    const link = document.createElement('a');
    link.className = 'text-link';
    link.href = 'mailto:lucas@lucasflowers.net?subject=' + encodeURIComponent(inquiry.dataset.subject || 'Website inquiry') + '&body=' + encodeURIComponent(summary());
    link.textContent = 'lucas@lucasflowers.net';
    status.replaceChildren("That didn't send. Your answers are ready in an email to ", link, '.');
  });
}
