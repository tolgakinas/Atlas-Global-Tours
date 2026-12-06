import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerWebMcpTools } from './utils/webMcp.ts';

// Register WebMCP tools before rendering so in-browser agents see them on page load.
registerWebMcpTools();

createRoot(document.getElementById('root')!).render(<App />);
