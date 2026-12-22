import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import 'react-day-picker/dist/style.css';
import './components/global.css';
import './tailwind.css';

// A tab left open across a deploy asks for chunks that no longer exist. Reload
// once to pick up the new build; the timestamp prevents a reload loop.
window.addEventListener('vite:preloadError', (event) => {
  const key = 'mozaic_chunk_reload_at';
  if (Date.now() - Number(sessionStorage.getItem(key) || 0) < 60_000) return;
  sessionStorage.setItem(key, String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

const init = async () => {
  const rootElement = document.getElementById('root');
  if (!rootElement) {
    throw new Error("Could not find root element to mount to");
  }

  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
};

init();
