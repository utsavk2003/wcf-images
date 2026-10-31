import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { SelectionProvider } from './context/SelectionContext';
import './index.css';

// Register PWA service worker
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' })
      .then(reg => {
        console.log('Wonderchef ServiceWorker registration successful with scope: ', reg.scope);
      })
      .catch(err => {
        console.log('Wonderchef ServiceWorker registration failed: ', err);
      });
  });
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <SelectionProvider>
      <App />
    </SelectionProvider>
  </React.StrictMode>
);
