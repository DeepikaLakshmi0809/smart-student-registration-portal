import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './styles.css';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { DemoAdminProvider } from './context/DemoAdminContext';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <DemoAdminProvider><AuthProvider><App /></AuthProvider></DemoAdminProvider>
    </BrowserRouter>
  </React.StrictMode>
);
