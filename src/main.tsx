import {createRoot} from 'react-dom/client';
import App, {preloadRoute} from './App.tsx';
import './index.css';
import {registerWebMcpTools} from './utils/webMcp.ts';

registerWebMcpTools();

// If the landing page's code is split out, fetch it before the first render so
// the prerendered HTML stays visible instead of flashing a loading state.
const render = () => createRoot(document.getElementById('root')!).render(<App />);
preloadRoute(window.location.pathname).then(render, render);
