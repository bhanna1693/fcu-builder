import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { buildToSearch } from './lib/share/shareLink'
import { useConfigStore } from './store/configStore'
import App from './App.tsx'

useConfigStore.getState().loadSharedBuild(window.location.search)
// Keep the address in step with the build, so a refresh or a copied address keeps it.
useConfigStore.subscribe(({ config, finish }) => {
  const search = buildToSearch(config, finish)
  if (search !== window.location.search) {
    window.history.replaceState(null, '', `${window.location.pathname}${search}`)
  }
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
