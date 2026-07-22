import { ResponsiveContainer, ComposedChart, XAxis, YAxis, Bar, Line, Tooltip, CartesianGrid } from 'recharts'
import { formatBRL } from '../lib/reconcile'

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null
  return (
    <div className="bg-white border border-ink p-3 text-xs shadow-sm">
      <div className="font-medium mb-2">{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center gap-2 num">
          <span className="w-2 h-2" style={{ background: p.color }} />
          <span className="text-muted min-w-[70px]">{p.name}</span>
          <span className="font-medium">{formatBRL(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

export default function CashFlowChart({ data, hasMp }) {
  if (!data || data.length === 0) {
    return (
      <div className="card">
        <div className="eyebrow mb-4">Fluxo de caixa</div>
        <div className="text-sm text-muted py-8 text-center">Sem dados suficientes para o gráfico.</div>
      </div>
    )
  }

  return (
    <div className="card">
      <div className="flex items-baseline justify-between mb-6">
        <div>
          <div className="eyebrow">Fluxo de caixa</div>
          <div className="display text-2xl mt-1">
            {hasMp ? 'Esperado vs recebido' : 'Receita esperada'}<span className="italic text-muted"> por dia</span>
          </div>
        </div>
        <div className="text-xs text-muted">{data.length} dia(s)</div>
      </div>
      <div className="h-72 -ml-4">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 4, right: 16, bottom: 4, left: 0 }}>
            <CartesianGrid stroke="#E5E3DD" strokeDasharray="0" vertical={false} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10, fill: '#6B6B70' }}
              tickFormatter={(d) => {
                const [y, m, day] = d.split('-')
                return `${day}/${m}`
              }}
              stroke="#E5E3DD"
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#6B6B70' }}
              tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
              stroke="#E5E3DD"
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: '#F0EFEA' }} />
            <Bar dataKey="esperado" name="Esperado" fill="#141416" barSize={hasMp ? 8 : 14} />
            {hasMp && (
              <Line
                type="monotone"
                dataKey="recebido"
                name="Recebido"
                stroke="#0F5C3F"
                strokeWidth={1.5}
                dot={{ r: 2, fill: '#0F5C3F' }}
                activeDot={{ r: 4 }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
