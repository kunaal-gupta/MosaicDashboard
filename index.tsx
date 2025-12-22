import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { MozaicAPI } from './services/apiClient';

const init = async () => {
  const rootElement = document.getElementById('root');
  if (!rootElement) {
    throw new Error("Could not find root element to mount to");
  }

  // Initialize and Seed SQL Database (Silent fail-to-local)
  try {
    await MozaicAPI.syncDatabase();
  } catch (e) {
    // This is now redundant due to MozaicAPI internal catches, but kept for absolute safety
    console.warn("SQL Server connection bypassed. Using local dataset.");
  }

  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
};

init();