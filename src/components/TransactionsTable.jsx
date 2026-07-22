import { useMemo, useState } from 'react'
import { Search, Download } from 'lucide-react'
import { formatBRL, formatDate } from '../lib/reconcile'

const STATUS_LABEL = {
  ok: { text: 'Conferido', tone: 'bg-pos/10 text-pos border-pos/30' },
  divergente: { text: 'Divergente', tone: 'bg-neg/10 text-neg border-neg/30' },
  pendente: { text: 'Pendente', tone: 'bg-warn/10 text-warn border-warn/30' },
  'sem-extrato': { text: 'Sem MP', tone: 'bg-muted/10 text-muted border-muted/30' },
  'sem-valor': { text: 'Zerado', tone: 'bg-muted/10 text-muted border-muted/30' }
}

export default function TransactionsTable({ reconciled, hasMp }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')

  const filtered = useMemo(() => {
    return reconciled.filter((r) => {
      if (filter === 'alertas' && r.alerts.length === 0) return false
      if (filter === 'divergentes' && r.status !== 'divergente') return false
      if (filter === 'ok' && r.status !== 'ok') return false
      if (query) {
        const q = query.toLowerCase()
        if (
          !r.id.toLowerCase().includes(q) &&
          !r.descStatus.toLowerCase().includes(q) &&
          !r.estado.toLowerCase().includes(q)
        )
          return false
      }
      return true
    })
  }, [reconciled, query, filter])

  const exportCsv = () => {
    const rows = [
      ['ID', 'Data', 'Estado', 'Unid', 'Bruto', 'Tarifas', 'Cancel/Reemb', 'Líquido esperado', 'Recebido MP', 'Diferença', 'Status', 'Alertas']
    ]
    for (const r of filtered) {
      rows.push([
        r.id,
        r.data ? r.data.toISOString().slice(0, 10) : '',
        r.estado,
        r.unidades,
        r.bruto.toFixed(2),
        (r.tarifaVenda + r.tarifaEnvio).toFixed(2),
        r.cancRee.toFixed(2),
        r.liquidoEsperado.toFixed(2),
        r.somaLiquidoMp.toFixed(2),
        r.diff.toFixed(2),
        r.status,
        r.alerts.map((a) => a.code).join('; ')
      ])
    }
    const csv = rows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `conciliacao-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="card">
      <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
        <div>
          <div className="eyebrow">Livro-razão</div>
          <div className="display text-2xl mt-1">
            <span className="italic text-muted">Todas as</span> transações
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar ID, status..."
              className="pl-8 pr-3 py-2 text-xs border border-rule bg-white focus:outline-none focus:border-ink w-52"
            />
          </div>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-rule bg-white focus:outline-none focus:border-ink"
          >
            <option value="all">Tudo</option>
            <option value="alertas">Com alertas</option>
            <option value="divergentes">Divergentes</option>
            <option value="ok">Conferidos</option>
          </select>
          <button onClick={exportCsv} className="btn-ghost text-xs">
            <Download size={12} /> CSV
          </button>
        </div>
      </div>

      <div className="overflow-x-auto -mx-6">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-y border-ink text-left">
              <th className="py-2 px-6 eyebrow font-medium">Pedido</th>
              <th className="py-2 px-3 eyebrow font-medium">Data</th>
              <th className="py-2 px-3 eyebrow font-medium">Estado</th>
              <th className="py-2 px-3 eyebrow font-medium text-right">Un.</th>
              <th className="py-2 px-3 eyebrow font-medium text-right">Bruto</th>
              <th className="py-2 px-3 eyebrow font-medium text-right">Tarifas</th>
              <th className="py-2 px-3 eyebrow font-medium text-right">Cancel.</th>
              <th className="py-2 px-3 eyebrow font-medium text-right">Esperado</th>
              {hasMp && <th className="py-2 px-3 eyebrow font-medium text-right">Recebido</th>}
              {hasMp && <th className="py-2 px-3 eyebrow font-medium text-right">Δ</th>}
              <th className="py-2 px-6 eyebrow font-medium text-right">Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, 200).map((r) => (
              <tr key={r.id} className="border-b border-rule/60 hover:bg-rule/20">
                <td className="py-2 px-6 num">{r.id}</td>
                <td className="py-2 px-3 text-muted">{formatDate(r.data)}</td>
                <td className="py-2 px-3 text-muted truncate max-w-[140px]" title={r.estado}>
                  {r.estado}
                </td>
                <td className="py-2 px-3 num text-right">{r.unidades}</td>
                <td className="py-2 px-3 num text-right">{formatBRL(r.bruto)}</td>
                <td className="py-2 px-3 num text-right text-muted">
                  {formatBRL(r.tarifaVenda + r.tarifaEnvio)}
                </td>
                <td className={`py-2 px-3 num text-right ${r.cancRee < 0 ? 'text-neg' : 'text-muted'}`}>
                  {r.cancRee !== 0 ? formatBRL(r.cancRee) : '—'}
                </td>
                <td className="py-2 px-3 num text-right font-medium">{formatBRL(r.liquidoEsperado)}</td>
                {hasMp && (
                  <td className="py-2 px-3 num text-right">
                    {r.mp.length > 0 ? formatBRL(r.somaLiquidoMp) : <span className="text-muted">—</span>}
                  </td>
                )}
                {hasMp && (
                  <td className={`py-2 px-3 num text-right ${Math.abs(r.diff) > 0.02 ? 'text-neg font-medium' : 'text-muted'}`}>
                    {Math.abs(r.diff) > 0.02 ? formatBRL(r.diff) : '—'}
                  </td>
                )}
                <td className="py-2 px-6 text-right">
                  <span
                    className={`inline-block px-2 py-0.5 border text-[10px] uppercase tracking-wider ${STATUS_LABEL[r.status]?.tone || ''}`}
                  >
                    {STATUS_LABEL[r.status]?.text || r.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length > 200 && (
          <div className="text-xs text-muted py-3 px-6 text-center italic">
            Mostrando 200 de {filtered.length.toLocaleString('pt-BR')} pedidos. Filtre ou exporte para CSV para ver mais.
          </div>
        )}
        {filtered.length === 0 && (
          <div className="text-xs text-muted py-8 px-6 text-center">
            Nenhum pedido bate com os filtros atuais.
          </div>
        )}
      </div>
    </div>
  )
}
