// Entry point. P0-1 only reads the URL parameters; scenes arrive with later tasks.
const params = new URLSearchParams(location.search);
export const options = {
  scene: params.get('scene') ?? 'physics',
  tiles: params.get('tiles'),
  fps: params.get('fps'),
};

const knownScenes = ['physics'];
if (!knownScenes.includes(options.scene)) {
  const el = document.getElementById('error');
  if (el) el.textContent = `Unknown scene: ${options.scene}`;
}
