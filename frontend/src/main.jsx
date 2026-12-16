import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './components/admin-account.css';

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
