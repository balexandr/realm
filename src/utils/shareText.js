import { withLink } from './shareLink'
// Native share sheet (text message etc.) when available, else clipboard,
// else a hidden-textarea copy. Resolves 'shared' when the share sheet
// handled it, 'copied' otherwise (callers show "Copied" only then).
export async function shareText(text) {
  if (navigator.share) {
    try { await navigator.share({ text: withLink(text) }); return 'shared'; } catch {}
  }
  try { await navigator.clipboard.writeText(withLink(text)); }
  catch {
    const ta = document.createElement('textarea');
    ta.value = withLink(text);
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
  return 'copied';
}
