import { useState, useMemo } from 'react'
import { AlertTriangle, ChevronRight } from 'lucide-react'
import { formatBRL, formatDate } from '../lib/reconcile'

const SEVERITY_LABEL = { high: 'Alto', medium: 'Médio' }

const CODE_LABEL = {
  DEVOLUCAO_SEM_RETORNO: 'Reembolso sem retorno físico',
  DIVERGENCIA_VALOR: 'Divergência de valor',
  SEM_CREDITO_MP: 'Sem crédito no Mercado Pago',
  REEMBOLSO_ATIPICO: 'Cancelamento com reembolso'
}

export default function DiscrepancyAlerts({ reconciled }) {
  const grouped = useMemo(() => {
    const map = new Map()
    for (const r of reconciled) {
      for (const a of r.alerts) {
        if (!map.has(a.code)) {
          map.set(a.code, { code: a.code, severity: a.severity, items: [] })
        }
        map.get(a.code).items.push({ ...r, alert: a })
      }
    }
    return [...map.values()].sort((a, b) => (a.severity === 'high' ? -1 : 1))
  }, [reconciled])

  if (grouped.length === 0) {
    return (
      <div className="card">
        <div className="eyebrow mb-2">Alertas</div>
        <div className="text-sm text-muted py-6 text-center">
          Nenhuma discrepância detectada. Todos os pedidos parecem consistentes.
        </div>
      </div>
    )
  }

  return (
    <div className="card">
      <div className="flex items-baseline justify-between mb-6">
        <div>
          <div className="eyebrow">Alertas de conciliação</div>
          <div className="display text-2xl mt-1">
            <span className="italic text-muted">Pontos que exigem</span> atenção
          </div>
        </div>
      </div>
      <div className="space-y-6">
        {grouped.map((group) => (
          <AlertGroup key={group.code} group={group} />
        ))}
      </div>
    </div>
  )
}

function AlertGroup({ group }) {
  const [expanded, setExpanded] = useState(false)
  const totalValor = group.items.reduce((a, i) => a + Math.abs(i.liquidoEsperado || 0), 0)
  const severityColor = group.severity === 'high' ? 'bg-neg' : 'bg-warn'

  return (
    <div>
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-4 py-3 hover:bg-rule/30 -mx-2 px-2 transition-colors group"
      >
        <div className={`w-1 h-10 flex-shrink-0 ${severityColor}`} />
        <div className="flex-1 text-left">
          <div className="flex items-baseline gap-3 flex-wrap">
            <span className="font-medium">{CODE_LABEL[group.code] || group.code}</span>
            <span className="eyebrow">Severidade {SEVERITY_LABEL[group.severity]}</span>
          </div>
          <div className="text-xs text-muted mt-1">
            {group.items.length} pedido(s) · valor envolvido {formatBRL(totalValor)}
          </div>
        </div>
        <ChevronRight
          size={16}
          className={`text-muted transition-transform ${expanded ? 'rotate-90' : ''}`}
        />
      </button>
      {expanded && (
        <div className="ml-5 pl-4 border-l border-rule mt-2 mb-4 space-y-2">
          {group.items.slice(0, 10).map((item) => (
            <div key={item.id} className="text-xs py-2 border-b border-rule/50 last:border-b-0">
              <div className="flex items-baseline justify-between gap-4">
                <span className="num text-ink">#{item.id}</span>
                <span className="text-muted">{formatDate(item.data)}</span>
              </div>
              <div className="text-muted mt-1">{item.alert.text}</div>
            </div>
          ))}
          {group.items.length > 10 && (
            <div className="text-xs text-muted pt-2 italic">
              +{group.items.length - 10} outro(s) pedido(s). Filtre na tabela abaixo para ver todos.
            </div>
          )}
        </div>
      )}
    </div>
  )
}
