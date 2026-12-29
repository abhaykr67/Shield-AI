import React from 'react';
import ReactDOM from 'react-dom/client';
import OptionsApp from './OptionsApp';
import { ConsentGate } from '../popup/components/ConsentGate';
import '../popup/index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConsentGate><OptionsApp /></ConsentGate>
  </React.StrictMode>,
);
