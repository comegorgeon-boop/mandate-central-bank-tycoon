import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.tsx'
// The two faces, bundled with the build: nothing is fetched at play time.
import '@fontsource-variable/archivo/wdth.css'
import '@fontsource/instrument-sans/400.css'
import '@fontsource/instrument-sans/600.css'
import '@fontsource/instrument-sans/700.css'
import './index.css'
import { loadFaces } from './loadFaces.ts'
import { applyThemeFromAddress } from './theme.ts'

// `?theme=v1|v2|v3`: a hidden comparison switch, read once. Without it, nothing changes.
loadFaces(applyThemeFromAddress())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
