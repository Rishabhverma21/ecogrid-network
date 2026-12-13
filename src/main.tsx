import React from 'react';
import ReactDOM from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './index.css';
import App from './App';
import { EcoGridProvider } from './context/EcoGridContext';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <EcoGridProvider>
      <App />
    </EcoGridProvider>
  </React.StrictMode>,
);
