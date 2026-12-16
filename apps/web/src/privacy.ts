// Entry for privacy.html: the app's font, styles and saved theme, no app code.
import '@fontsource-variable/inter';
import './styles.css';

try {
  document.documentElement.dataset.theme = localStorage.getItem('bsa:theme') === 'dark' ? 'dark' : 'light';
} catch {
  /* storage blocked: light theme */
}
