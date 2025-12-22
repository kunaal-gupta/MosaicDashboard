import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { MozaicAPI } from './services/apiClient';

const init = async () => {
  const rootElement = document.getElementById('root');
  if (!rootElement) {
    throw new Error("Could not find root element to mount to");
  }

  // Initialize and Seed SQL Database
  try {
    await MozaicAPI.syncDatabase();
  } catch (e) {
    console.error("SQL Connection Error", e);
  }

  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
};

init();