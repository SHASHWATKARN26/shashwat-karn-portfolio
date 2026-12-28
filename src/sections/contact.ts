/* Finish line: lap summary, copy-to-clipboard and the 30-second version dialog. */
import { $, lapClock, mean } from '../lib/dom';
import { samples } from './stats';

export const EMAIL = 'shashwat.karn@icloud.com';

export function showLapSummary(seconds: number): void {
  $('#lap-time').textContent = lapClock(seconds);
  if (samples.length) {
    $('#lap-top').textContent = String(Math.round(Math.max(...samples)));
    $('#lap-avg').textContent = String(Math.round(mean(samples)));
  }
}

export function initContact(): void {
  $('#copy').onclick = async e => {
    const b = e.currentTarget as HTMLButtonElement;
    try { await navigator.clipboard.writeText(EMAIL); b.textContent = 'Copied'; }
    catch { b.textContent = 'Select the address above'; }
    window.setTimeout(() => { b.textContent = 'Copy email'; }, 2200);
  };
  const brief = $<HTMLDialogElement>('#brief');
  $('#brief-open').onclick = () => brief.showModal();
  $('#brief-close').onclick = () => brief.close();
  brief.addEventListener('click', e => { if (e.target === brief) brief.close(); });
}
