const envelope = document.querySelector('#envelope');
const bow = document.querySelector('#bow');
const response = document.querySelector('#response');
const guestNameInput = document.querySelector('#guestName');
const urlParams = new URLSearchParams(window.location.search);
const linkedGuestName = (urlParams.get('Name') || urlParams.get('name') || '').trim().slice(0, 80);
let opened = false;

if (linkedGuestName) {
  guestNameInput.value = linkedGuestName;
  guestNameInput.readOnly = true;
  guestNameInput.setAttribute('aria-label', `Tên khách mời: ${linkedGuestName}`);
}

function fillInvitation(data) {
  for (const key of ['graduate', 'headline', 'message', 'date', 'time', 'venue', 'address', 'dressCode', 'note']) {
    const node = document.getElementById(key);
    if (node) node.textContent = data[key] || '';
  }
  const footerName = document.querySelector('#footerName');
  if (footerName) footerName.textContent = data.graduate || '';
  document.title = `Thiệp mời tốt nghiệp · ${data.graduate || ''}`;
  const bowImageUrl = String(data.bowImage || '').trim();
  if (bowImageUrl) {
    const bowImage = document.querySelector('#bowImage');
    bowImage.src = bowImageUrl;
    bowImage.alt = 'Nơ trên thiệp mời';
    bow.classList.add('has-image');
  }
}
fetch('/api/invitation').then(r => r.json()).then(fillInvitation).catch(() => {});

bow.addEventListener('click', () => {
  if (opened) return;
  opened = true;
  envelope.classList.add('open');
  window.setTimeout(() => {
    const letter = document.querySelector('#letter');
    envelope.classList.add('expanded');
    letter.animate([
      { clipPath: 'inset(0 0 100% 0)', transform: 'translateX(-50%) scaleY(.08)' },
      { clipPath: 'inset(0)', transform: 'translateX(-50%) scaleY(1)' }
    ], { duration: 900, easing: 'cubic-bezier(.2,.75,.25,1)' });
  }, 1050);
  window.setTimeout(() => guestNameInput.focus({ preventScroll: true }), 2000);
});

document.querySelector('#closeInvitation').addEventListener('click', async () => {
  if (!opened) return;
  const letter = document.querySelector('#letter');
  const closing = letter.animate([
    { transform: 'translateX(-50%) translateY(0) scaleY(1)', opacity: 1 },
    { transform: 'translateX(-50%) translateY(-100%) scaleY(.92)', opacity: .9 }
  ], { duration: 600, easing: 'cubic-bezier(.35,0,.8,.35)' });
  try { await closing.finished; } catch {}
  letter.style.transition = 'none';
  envelope.classList.remove('expanded', 'open');
  void letter.offsetWidth;
  letter.style.removeProperty('transition');
  opened = false;
});

document.querySelectorAll('[data-status]').forEach(button => button.addEventListener('click', async () => {
  const name = guestNameInput.value.trim();
  response.textContent = '';
  if (!name) {
    response.textContent = 'Bạn nhập tên giúp mình trước nhé.';
    guestNameInput.focus();
    return;
  }
  document.querySelectorAll('[data-status]').forEach(item => item.disabled = true);
  response.textContent = 'Đang gửi phản hồi…';
  try {
    const result = await fetch('/api/rsvp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, status: button.dataset.status }) });
    const data = await result.json();
    if (!result.ok) throw new Error(data.error || 'Gửi chưa thành công.');
    response.textContent = button.dataset.status === 'yes' ? 'Yay, mình đã ghi nhận! Hẹn gặp bạn nhé ♡' : 'Mình đã ghi nhận rồi, cảm ơn bạn đã báo nhé.';
  } catch (error) {
    response.textContent = error.message || 'Chưa gửi được, bạn thử lại nhé.';
    document.querySelectorAll('[data-status]').forEach(item => item.disabled = false);
  }
}));
