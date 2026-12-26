import '@fontsource-variable/rubik'
import '@fontsource/rubik-mono-one'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Studio } from './studio/Studio.tsx'
import './studio/studio.css'

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no #root')
createRoot(root).render(
  <StrictMode>
    <Studio />
  </StrictMode>,
)
