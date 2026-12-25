import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

if (
  'serviceWorker' in navigator &&
  window.location.protocol.startsWith('http') &&
  window.location.hostname !== 'app.herkulfinans.local'
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
