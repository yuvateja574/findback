import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.jsx';
import ReviewGate from './ReviewGate.jsx';
import './styles.css';
createRoot(document.getElementById('root')).render(<React.StrictMode>{import.meta.env.VITE_REVIEW_LOGIN==='true'?<ReviewGate/>:<App/>}</React.StrictMode>);
