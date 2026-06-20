import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';

const saved = localStorage.getItem('theme') ?? 'dark';
document.documentElement.setAttribute('data-theme', saved);

const themeLink = document.createElement('link');
themeLink.rel = 'stylesheet';
themeLink.id = 'theme-stylesheet';
themeLink.href = saved === 'dark' ? '/theme-dark.css' : '/theme-light.css';
document.head.appendChild(themeLink);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);