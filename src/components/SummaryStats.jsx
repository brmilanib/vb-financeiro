import { formatBRL } from '../lib/reconcile'

function Stat({ label, value, sub, tone }) {
  const toneClass = {
    pos: 'text-pos',
    neg: 'text-neg',
    warn: 'text-warn',
    default: 'text-ink'
  }[tone || 'default']

  return (
    <div className="card">
      <div className="eyebrow mb-3">{label}</div>
      <div className={`num text-3xl font-medium ${toneClass}`}>{value}</div>
      {sub && <div className="text-xs text-muted mt-2">{sub}</div>}
    </div>
  )
}

export default function SummaryStats({ summary }) {
  const {
    totalVendas, totalBruto, totalEsperado, totalRecebidoMp,
    diffTotal, alertasCount, trustScore, hasMp
  } = summary

  const diffTone = diffTotal < -0.5 ? 'neg' : diffTotal > 0.5 ? 'warn' : 'default'
  const scoreTone = trustScore === null ? 'default' : trustScore >= 98 ? 'pos' : trustScore >= 90 ? 'warn' : 'neg'

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-rule">
      <Stat
        label="Vendas no período"
        value={totalVendas.toLocaleString('pt-BR')}
        sub={`Bruto: ${formatBRL(totalBruto)}`}
      />
      <Stat
        label="Líquido esperado"
        value={formatBRL(totalEsperado)}
        sub="Após tarifas e cancelamentos"
      />
      <Stat
        label={hasMp ? 'Recebido no MP' : 'Aguardando extrato MP'}
        value={hasMp ? formatBRL(totalRecebidoMp) : '—'}
        sub={hasMp ? `Diferença: ${formatBRL(diffTotal)}` : 'Suba o extrato pra cruzar'}
        tone={hasMp ? diffTone : 'default'}
      />
      <Stat
        label={hasMp ? 'Índice de conciliação' : 'Alertas detectados'}
        value={hasMp ? `${trustScore}%` : alertasCount.toLocaleString('pt-BR')}
        sub={hasMp ? `${alertasCount} pedido(s) com alerta` : 'Baseados só na planilha ML'}
        tone={hasMp ? scoreTone : (alertasCount > 0 ? 'warn' : 'default')}
      />
    </div>
  )
}
