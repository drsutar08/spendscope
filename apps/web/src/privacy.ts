// Entry for privacy.html and terms.html: the app's fonts, styles and saved theme, no app code.
import '@fontsource-variable/inter';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/space-grotesk/700.css';
import './styles.css';

try {
  document.documentElement.dataset.theme = localStorage.getItem('bsa:theme') === 'dark' ? 'dark' : 'light';
} catch {
  /* storage blocked: light theme */
}
