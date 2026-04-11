import { Editor } from './components/Editor/Editor'
// import './index.css'

function App() {
  return (
    <div style={{
      height: '100vh',
      width: '100vw',
      display: 'flex',
      flexDirection: 'column',
      background: '#1e1e1e',
    }}>

      {/* Title Bar */}
      <div style={{
        height: '36px',
        background: '#2d2d2d',
        display: 'flex',
        alignItems: 'center',
        padding: '0 16px',
        borderBottom: '1px solid #404040',
        color: '#cccccc',
        fontSize: '13px',
        flexShrink: 0,
        userSelect: 'none',
      }}>
        browser-ide &nbsp;·&nbsp; App.tsx
      </div>

      {/* Editor fills the rest */}
      <div style={{ flex: 1, overflow: 'hidden' }}>
        <Editor />
      </div>

    </div>
  )
}

export default App