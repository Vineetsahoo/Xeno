// Runs before first paint so the saved theme never flashes.
try {
  document.documentElement.dataset.theme = localStorage.getItem('wt-theme') || 'dark';
} catch {
  document.documentElement.dataset.theme = 'dark';
}
