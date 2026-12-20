import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { WidgetBoard } from './components/WidgetBoard'
import { Tooltips } from './components/Tooltip'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {location.hash === '#widgets' ? <WidgetBoard /> : <App />}
    <Tooltips dock={location.hash !== '#widgets'} />
  </StrictMode>
)
