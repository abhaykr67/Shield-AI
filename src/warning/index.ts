// warning/index.ts — shown instead of a dangerous page: warning.html?score=NN#<blocked url>
const target = window.location.hash.slice(1);
const byId = (id: string) => document.getElementById(id)!;

byId('target').textContent = target;
byId('score').textContent = new URLSearchParams(window.location.search).get('score') ?? '?';

void chrome.runtime.sendMessage({ type: 'SCAN_URL', url: target }).then((result) => {
  for (const { label, description } of (result?.reasons ?? []).slice(0, 4)) {
    const item = document.createElement('li');
    const name = document.createElement('strong');
    name.textContent = label;
    const why = document.createElement('span');
    why.textContent = ` ${description}`;
    item.append(name, why);
    byId('reasons').append(item);
    byId('reasons').hidden = false;
  }
});

if (window.top !== window) {
  // Inside a frame another site could trick the user into clicking, so offer no buttons there.
  byId('actions').remove();
}

document.getElementById('back')?.addEventListener('click', () => {
  if (window.history.length > 1) window.history.back();
  else void chrome.tabs.update({ url: 'chrome://newtab/' });
});

document.getElementById('proceed')?.addEventListener('click', async () => {
  if (!/^https?:\/\//i.test(target)) return;
  await chrome.runtime.sendMessage({ type: 'PROCEED_ANYWAY', url: target });
  window.location.replace(target);
});
