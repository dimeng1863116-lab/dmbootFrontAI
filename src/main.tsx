import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
// Bundled fonts (offline-safe) — replaces the Google Fonts links in index.html.
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';

createRoot(document.getElementById('root')!).render(<App />);
