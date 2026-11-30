import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './theme/global.css'
import './theme/animations.css'
import './theme/safari-fixes.css'
import App from './App.tsx'
import { applySafariClass, setViewportHeightProperty } from './helpers/browserDetection'

// Service worker registration is handled by the PWA plugin
// Removing manual service worker unregistration to prevent reload loops

// Apply Safari-specific classes and set viewport height property
applySafariClass();
setViewportHeightProperty();

// Handler stored in a constant to allow potential future cleanup if needed
const handleViewportChange = () => {
  setViewportHeightProperty();
};

// Update viewport height on resize and orientation change
window.addEventListener('resize', handleViewportChange);
window.addEventListener('orientationchange', handleViewportChange);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
