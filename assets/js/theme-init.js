// Runs in <head> before first paint so the page never flashes the wrong theme.
// Kept as a classic (non-module) script on purpose: modules are deferred and would run too late.
(function () {
  var saved = null;
  try { saved = localStorage.getItem('winkle-theme'); } catch (e) { /* storage blocked: follow the system */ }
  var system = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', saved === 'dark' || saved === 'light' ? saved : system);
})();
