//import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/fonts.css';
import './styles/telegram.css'
import './styles/components.css';
import './styles/themes.css'
import App from './App.tsx'
import { init, miniApp, swipeBehavior, viewport } from '@tma.js/sdk-react';
import { Provider } from 'react-redux';
import store from './store.ts';
import { getTelegramLaunchData } from './hooks/useTelegram.ts';

const syncVisualViewport = () => {
  const offsetTop = window.visualViewport?.offsetTop ?? 0;
  document.documentElement.style.setProperty('--visual-viewport-offset-top', `${Math.max(0, offsetTop)}px`);
};

syncVisualViewport();
window.visualViewport?.addEventListener('resize', syncVisualViewport);
window.visualViewport?.addEventListener('scroll', syncVisualViewport);

const initializeTelegramSDK = async () => {
  if (!getTelegramLaunchData().TMA) return;

  try {
    await init();

    if (miniApp.ready.isAvailable()) {
      await miniApp.ready();
      console.log('Mini App готово');
    };
    
    if (swipeBehavior.isVerticalEnabled()) {
      swipeBehavior.mount();
      swipeBehavior.disableVertical();
    };
    
    await viewport.mount();
    if (viewport.bindCssVars.isAvailable()) {
      viewport.bindCssVars();
    };
    
  } catch (error) {
    console.error('Ошибка инициализации:', error);
  };
};

initializeTelegramSDK();

createRoot(document.getElementById('root')!).render(
  // <StrictMode>
    <Provider store={store}>
      <App />
    </Provider> 
  // </StrictMode>,
)
