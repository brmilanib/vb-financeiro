import { useRef, useState } from 'react'
import { Upload, Check, X, FileSpreadsheet } from 'lucide-react'

export default function FileUploader({ label, hint, accept = '.xlsx,.xls,.csv', onFile, fileName, onClear, error }) {
  const inputRef = useRef(null)
  const [drag, setDrag] = useState(false)

  const handleFiles = (files) => {
    if (!files || !files[0]) return
    onFile(files[0])
  }

  return (
    <div>
      <div className="eyebrow mb-2 flex items-center justify-between">
        <span>{label}</span>
        {fileName && (
          <button onClick={onClear} className="text-muted hover:text-ink transition-colors">
            <X size={12} />
          </button>
        )}
      </div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault(); setDrag(false)
          handleFiles(e.dataTransfer.files)
        }}
        onClick={() => inputRef.current?.click()}
        className={`
          cursor-pointer border border-dashed transition-all
          ${drag ? 'border-ink bg-ink/[.03]' : 'border-rule bg-white hover:border-ink/40'}
          ${fileName ? 'border-solid border-pos/30 bg-pos/[.03]' : ''}
          ${error ? 'border-solid border-neg/40 bg-neg/[.03]' : ''}
          p-5 flex items-start gap-4
        `}
      >
        <div className={`
          w-9 h-9 flex-shrink-0 border flex items-center justify-center
          ${fileName ? 'border-pos/40 bg-pos/10 text-pos' : 'border-rule text-muted'}
        `}>
          {fileName ? <Check size={16} /> : <Upload size={16} />}
        </div>
        <div className="min-w-0 flex-1">
          {fileName ? (
            <>
              <div className="text-sm font-medium truncate flex items-center gap-2">
                <FileSpreadsheet size={13} className="text-muted flex-shrink-0" />
                <span className="truncate">{fileName}</span>
              </div>
              <div className="text-xs text-muted mt-1">Carregado. Clique para trocar.</div>
            </>
          ) : (
            <>
              <div className="text-sm font-medium">Arraste aqui ou clique para selecionar</div>
              <div className="text-xs text-muted mt-1">{hint}</div>
            </>
          )}
          {error && <div className="text-xs text-neg mt-2">{error}</div>}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={(e) => handleFiles(e.target.files)}
        className="hidden"
      />
    </div>
  )
}
