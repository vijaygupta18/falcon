/// <reference types="chrome" />

const $ = (id: string) => document.getElementById(id) as HTMLInputElement;
const dot = document.getElementById('dot')!;
const toggle = document.getElementById('toggle') as HTMLButtonElement;

chrome.storage.local.get(['active', 'apiUrl', 'apiKey', 'sessionId'], (s) => {
  $('apiUrl').value = s.apiUrl ?? 'http://localhost:3000';
  $('apiKey').value = s.apiKey ?? '';
  $('sessionId').value = s.sessionId ?? '';
  setActive(!!s.active);
});

for (const id of ['apiUrl', 'apiKey', 'sessionId']) {
  $(id).addEventListener('change', () => {
    chrome.storage.local.set({ [id]: $(id).value });
  });
}

toggle.addEventListener('click', () => {
  chrome.storage.local.get(['active'], (s) => {
    setActive(!s.active);
    chrome.storage.local.set({ active: !s.active });
  });
});

function setActive(on: boolean) {
  dot.classList.toggle('on', on);
  toggle.textContent = on ? 'Stop capturing' : 'Start capturing';
  toggle.classList.toggle('off', on);
}
