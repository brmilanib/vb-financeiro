import { useState, useMemo } from 'react'
import { Copy, Download, Check, AlertTriangle, ShieldCheck } from 'lucide-react'
import { buildBaseline, audit, composeTicketMessage } from '../lib/auditor'
import { generateAuditPdf } from '../lib/pdfGenerator'
import { formatBRL } from '../lib/reconcile'

export default function AuditPanel({ sales, empresa, loja }) {
  const [copied, setCopied] = useState(false)
  const [config] = useState({
    tolerancePP: 1.0,
    freteFactor: 1.5,
    valorMinimoComissao: 79
  })

  const result = useMemo(() => {
    if (!sales || sales.length === 0) return null
    // Mapeia vendas do parser existente pro formato do auditor
    const mapped = sales.map(s => ({
      id: s.id,
      data: s.data,
      sku: s.sku || '',
      titulo: s.titulo || '',
      anuncio: s.anuncio || '',
      tipoAnuncio: s.tipoAnuncio || '',
      estadoComprador: s.estadoComprador || '',
      unidades: s.unidades || 1,
      receita: s.receita || (s.bruto || 0),
      tarifaVenda: s.tarifaVenda || 0,
      tarifaEnvio: s.tarifaEnvio || 0
    }))
    const baseline = buildBaseline(mapped, config)
    return audit(mapped, baseline, config)
  }, [sales, config])

  const periodLabel = useMemo(() => {
    if (!sales || sales.length === 0) return ''
    const dates = sales.map(s => s.data).filter(Boolean).sort((a, b) => a - b)
    if (dates.length === 0) return ''
    const fmt = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
    if (dates[0].toDateString() === dates[dates.length - 1].toDateString()) return fmt(dates[0])
    return `${fmt(dates[0])} a ${fmt(dates[dates.length - 1])}`
  }, [sales])

  if (!result) return null

  const ticketMessage = composeTicketMessage(result, periodLabel, { loja })

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(ticketMessage)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch (e) {
      alert('Não foi possível copiar. Selecione o texto manualmente.')
    }
  }

  const downloadPdf = () => {
    const doc = generateAuditPdf(result, periodLabel, { empresa, loja })
    const slug = new Date().toISOString().slice(0, 10)
    doc.save(`auditoria-ml-${slug}.pdf`)
  }

  const noDivergences = result.totalDivergencias === 0

  return (
    <div className="card">
      <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
        <div>
          <div className="eyebrow">Auditoria</div>
          <div className="display text-2xl mt-1">
            Cobranças do <span className="italic text-muted">Mercado Livre</span>
          </div>
          <p className="text-sm text-muted mt-2 max-w-2xl">
            Detecta pedidos onde comissão ou frete fugiram do padrão histórico do seu próprio catálogo.
            Referência: mediana por anúncio+tipo (comissão) e por SKU+destino (frete).
          </p>
        </div>
        {!noDivergences && (
          <div className="flex items-center gap-2">
            <button onClick={copyMessage} className="btn-ghost text-xs">
              {copied ? <><Check size={12} /> Copiado</> : <><Copy size={12} /> Copiar mensagem</>}
            </button>
            <button onClick={downloadPdf} className="btn text-xs">
              <Download size={12} /> Baixar PDF
            </button>
          </div>
        )}
      </div>

      {/* Summary */}
      {noDivergences ? (
        <div className="border border-pos/30 bg-pos/[.05] p-6 text-center">
          <ShieldCheck size={28} className="mx-auto text-pos mb-2" />
          <div className="font-medium text-pos">Nenhuma divergência detectada</div>
          <p className="text-xs text-muted mt-2 max-w-md mx-auto">
            Cobranças do ML batem com o padrão histórico do seu catálogo em todas as vendas analisadas.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-rule mb-8">
            <div className="bg-white p-5">
              <div className="eyebrow">Total a reclamar</div>
              <div className="num text-3xl font-medium text-neg mt-2">{formatBRL(result.totalSobrecobrado)}</div>
              <div className="text-xs text-muted mt-2">{result.totalDivergencias} divergência(s)</div>
            </div>
            <div className="bg-white p-5">
              <div className="eyebrow">Comissão sobrecobrada</div>
              <div className="num text-2xl font-medium text-neg mt-2">{formatBRL(result.totalComissao)}</div>
              <div className="text-xs text-muted mt-2">{result.comissaoDivergentes.length} pedido(s)</div>
            </div>
            <div className="bg-white p-5">
              <div className="eyebrow">Frete sobrecobrado</div>
              <div className="num text-2xl font-medium text-neg mt-2">{formatBRL(result.totalFrete)}</div>
              <div className="text-xs text-muted mt-2">{result.freteDivergentes.length} pedido(s)</div>
            </div>
          </div>

          {result.comissaoDivergentes.length > 0 && (
            <div className="mb-8">
              <div className="eyebrow mb-3 flex items-center gap-2">
                <AlertTriangle size={12} className="text-warn" /> Comissão · top 10
              </div>
              <div className="overflow-x-auto -mx-6">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-y border-ink text-left">
                      <th className="py-2 px-6 eyebrow font-medium">Pedido</th>
                      <th className="py-2 px-3 eyebrow font-medium">SKU</th>
                      <th className="py-2 px-3 eyebrow font-medium">Tipo</th>
                      <th className="py-2 px-3 eyebrow font-medium text-right">Receita</th>
                      <th className="py-2 px-3 eyebrow font-medium text-right">Cobrado</th>
                      <th className="py-2 px-3 eyebrow font-medium text-right">% cobr.</th>
                      <th className="py-2 px-3 eyebrow font-medium text-right">% esp.</th>
                      <th className="py-2 px-6 eyebrow font-medium text-right">A mais</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.comissaoDivergentes.slice(0, 10).map(d => (
                      <tr key={d.id} className="border-b border-rule/60 hover:bg-rule/20">
                        <td className="py-2 px-6 num">{d.id}</td>
                        <td className="py-2 px-3">{d.sku}</td>
                        <td className="py-2 px-3 text-muted">{d.tipoAnuncio}</td>
                        <td className="py-2 px-3 num text-right">{formatBRL(d.receita)}</td>
                        <td className="py-2 px-3 num text-right">{formatBRL(d.tarifaVenda)}</td>
                        <td className="py-2 px-3 num text-right text-neg">{d.pctCobrada.toFixed(2)}%</td>
                        <td className="py-2 px-3 num text-right text-muted">{d.pctEsperada.toFixed(2)}%</td>
                        <td className="py-2 px-6 num text-right text-neg font-medium">{formatBRL(d.cobradoAMais)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {result.comissaoDivergentes.length > 10 && (
                <div className="text-xs text-muted mt-2 italic">
                  +{result.comissaoDivergentes.length - 10} outros. Todos aparecem no PDF.
                </div>
              )}
            </div>
          )}

          {result.freteDivergentes.length > 0 && (
            <div className="mb-8">
              <div className="eyebrow mb-3 flex items-center gap-2">
                <AlertTriangle size={12} className="text-warn" /> Frete · top 10
              </div>
              <div className="overflow-x-auto -mx-6">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-y border-ink text-left">
                      <th className="py-2 px-6 eyebrow font-medium">Pedido</th>
                      <th className="py-2 px-3 eyebrow font-medium">SKU</th>
                      <th className="py-2 px-3 eyebrow font-medium">Destino</th>
                      <th className="py-2 px-3 eyebrow font-medium text-right">Cobrado</th>
                      <th className="py-2 px-3 eyebrow font-medium text-right">Esperado</th>
                      <th className="py-2 px-3 eyebrow font-medium text-right">Razão</th>
                      <th className="py-2 px-6 eyebrow font-medium text-right">A mais</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.freteDivergentes.slice(0, 10).map(d => (
                      <tr key={d.id} className="border-b border-rule/60 hover:bg-rule/20">
                        <td className="py-2 px-6 num">{d.id}</td>
                        <td className="py-2 px-3">{d.sku}</td>
                        <td className="py-2 px-3 text-muted">{d.estadoComprador}</td>
                        <td className="py-2 px-3 num text-right text-neg">{formatBRL(d.tarifaEnvio)}</td>
                        <td className="py-2 px-3 num text-right text-muted">{formatBRL(d.freteEsperado)}</td>
                        <td className="py-2 px-3 num text-right">{d.razao.toFixed(2)}x</td>
                        <td className="py-2 px-6 num text-right text-neg font-medium">{formatBRL(d.cobradoAMais)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {result.freteDivergentes.length > 10 && (
                <div className="text-xs text-muted mt-2 italic">
                  +{result.freteDivergentes.length - 10} outros. Todos aparecem no PDF.
                </div>
              )}
            </div>
          )}

          {/* CTA */}
          <div className="mt-6 p-5 bg-paper border-l-2 border-ink">
            <div className="eyebrow mb-1">Próxima ação</div>
            <div className="text-sm font-medium">Abra um chamado no ML e cole a mensagem</div>
            <p className="text-xs text-muted mt-1">
              Clique em <span className="font-medium">Copiar mensagem</span> acima. O texto completo com todos os pedidos e valores está pronto.
              Anexe também o PDF (baixe com o botão ao lado).
            </p>
          </div>
        </>
      )}
    </div>
  )
}
