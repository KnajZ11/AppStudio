import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/base.css';
import './styles/layout.css';
import './styles/canvas.css';
import './styles/site.css';
import './styles/tools.css';
import './styles/inspector.css';
import './styles/chat.css';
import './styles/dialogs.css';
import './styles/library.css';
import './styles/baseworkspace.css';
import './styles/nutrition.css';

createRoot(document.getElementById('root')).render(<App />);
