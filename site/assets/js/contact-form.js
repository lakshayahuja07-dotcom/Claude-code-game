// Enquiry form: validation, honeypot, minimum fill-time guard, WhatsApp hand-off + copyable summary.
const WA_NUMBER = '917678587824';
const MIN_FILL_MS = 3000;
const form = document.getElementById('enquiry');

if (form) {
  const loadedAt = Date.now();
  const status = document.getElementById('form-status');
  const summaryBox = document.getElementById('enquiry-summary');
  const summaryPre = summaryBox ? summaryBox.querySelector('pre') : null;
  const summaryLink = document.getElementById('summary-wa');
  const copyBtn = document.getElementById('summary-copy');

  const rules = {
    name: (v) => (v.length < 2 ? 'Please enter your name (at least 2 letters).' : v.length > 60 ? 'Name is too long (max 60).' : /[<>]/.test(v) ? 'Please remove < and > from your name.' : ''),
    project: (v) => (v ? '' : 'Please choose a project type.'),
    phone: (v) => {
      const digits = v.replace(/\D/g, '');
      if (!/^\+?[\d\s-]{10,17}$/.test(v) || digits.length < 10 || digits.length > 13) return 'Enter a valid phone/WhatsApp number (10–13 digits).';
      return '';
    },
    message: (v) => (v.length < 10 ? 'Tell us a little more (at least 10 characters).' : v.length > 1000 ? 'Message is too long (max 1000).' : '')
  };

  const setErr = (name, msg) => {
    const el = form.elements[name];
    const err = document.getElementById(name + '-err');
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (err) err.textContent = msg;
  };
  const val = (name) => String(form.elements[name].value || '').trim();

  Object.keys(rules).forEach((name) => {
    form.elements[name].addEventListener('blur', () => { const v = val(name); if (v) setErr(name, rules[name](v)); });
    form.elements[name].addEventListener('input', () => { if (form.elements[name].getAttribute('aria-invalid') === 'true') setErr(name, rules[name](val(name))); });
  });

  const counter = document.getElementById('message-count');
  form.elements.message.addEventListener('input', () => { if (counter) counter.textContent = form.elements.message.value.length + ' / 1000'; });

  const say = (msg, ok) => { status.textContent = msg; status.className = 'form-status ' + (ok ? 'good' : 'bad'); };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    // Bot traps: hidden honeypot filled, or submitted faster than a human could type.
    if (val('website')) { say('Thanks! We will be in touch.', true); return; }
    if (Date.now() - loadedAt < MIN_FILL_MS) { say('That was quick! Please check your details and press Send again.', false); return; }

    let firstBad = null;
    Object.keys(rules).forEach((name) => {
      const msg = rules[name](val(name));
      setErr(name, msg);
      if (msg && !firstBad) firstBad = form.elements[name];
    });
    if (firstBad) { say('Please fix the highlighted fields.', false); firstBad.focus(); return; }

    const sel = form.elements.project;
    const projectLabel = sel.options[sel.selectedIndex].text;
    const text = [
      'Hi SAI Markets, new project enquiry:',
      'Name: ' + val('name'),
      'Project: ' + projectLabel,
      'Phone/WhatsApp: ' + val('phone'),
      'Message: ' + val('message')
    ].join('\n');
    const url = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(text);

    if (summaryPre) summaryPre.textContent = text; // textContent only: never interpret user input as HTML
    if (summaryLink) summaryLink.href = url;
    if (summaryBox) summaryBox.hidden = false;

    // 'noopener' in the features string makes window.open() always return null, so detach the opener manually instead.
    const win = window.open(url, '_blank');
    if (win) { try { win.opener = null; } catch (err) { /* cross-origin already */ } }
    say(win ? 'Opening WhatsApp… If nothing opened, use the button below.' : 'Popup blocked. Use the "Open WhatsApp" button below.', true);
  });

  if (copyBtn && summaryPre) {
    copyBtn.addEventListener('click', async () => {
      const text = summaryPre.textContent;
      let done = false;
      try { await navigator.clipboard.writeText(text); done = true; } catch (err) { /* clipboard blocked */ }
      if (!done) {
        const range = document.createRange();
        range.selectNodeContents(summaryPre);
        const s = window.getSelection(); s.removeAllRanges(); s.addRange(range);
        try { done = document.execCommand('copy'); } catch (err) { done = false; }
      }
      copyBtn.textContent = done ? 'Copied!' : 'Select and copy manually';
      setTimeout(() => { copyBtn.textContent = 'Copy summary'; }, 2000);
    });
  }
}
