import { useState, useMemo } from 'react'
import { RotateCcw } from 'lucide-react'
import FileUploader from './components/FileUploader'
import SummaryStats from './components/SummaryStats'
import CashFlowChart from './components/CashFlowChart'
import DiscrepancyAlerts from './components/DiscrepancyAlerts'
import TransactionsTable from './components/TransactionsTable'
import AuditPanel from './components/AuditPanel'
import { parseMlSales } from './lib/parseMlSales'
import { parseMpStatement } from './lib/parseMpStatement'
import { reconcile, summarize, cashFlowByDay } from './lib/reconcile'

export default function App() {
  const [ml, setMl] = useState({ file: null, sales: [], error: '' })
  const [mp, setMp] = useState({ file: null, entries: [], error: '' })
  const [loading, setLoading] = useState(false)

  const handleMl = async (file) => {
    setLoading(true)
    setMl({ file, sales: [], error: '' })
    try {
      const sales = await parseMlSales(file)
      setMl({ file, sales, error: '' })
    } catch (e) {
      setMl({ file: null, sales: [], error: e.message })
    }
    setLoading(false)
  }

  const handleMp = async (file) => {
    setLoading(true)
    setMp({ file, entries: [], error: '' })
    try {
      const entries = await parseMpStatement(file)
      setMp({ file, entries, error: '' })
    } catch (e) {
      setMp({ file: null, entries: [], error: e.message })
    }
    setLoading(false)
  }

  const reset = () => {
    setMl({ file: null, sales: [], error: '' })
    setMp({ file: null, entries: [], error: '' })
  }

  const reconciled = useMemo(() => reconcile(ml.sales, mp.entries), [ml.sales, mp.entries])
  const hasMp = mp.entries.length > 0
  const summary = useMemo(() => summarize(reconciled, hasMp), [reconciled, hasMp])
  const cashFlow = useMemo(() => cashFlowByDay(reconciled, hasMp), [reconciled, hasMp])

  const hasData = ml.sales.length > 0

  return (
    <div className="min-h-screen">
      <header className="border-b border-rule bg-paper sticky top-0 z-10">
        <div className="max-w-[1400px] mx-auto px-8 py-5 flex items-center justify-between">
          <div>
            <div className="eyebrow">Via Brazil Global · Financeiro</div>
            <div className="display text-2xl mt-1">
              Conciliação<span className="italic text-muted"> Mercado Livre × Mercado Pago</span>
            </div>
          </div>
          {hasData && (
            <button onClick={reset} className="btn-ghost text-xs">
              <RotateCcw size={12} /> Recomeçar
            </button>
          )}
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-8 py-8 space-y-8">
        <section className="card">
          <div className="mb-6">
            <div className="eyebrow">Passo 1</div>
            <div className="display text-2xl mt-1">
              Suba as planilhas <span className="italic text-muted">exportadas do painel</span>
            </div>
            <p className="text-sm text-muted mt-3 max-w-2xl">
              O ML basta pra ver alertas e projeção. O extrato do Mercado Pago habilita a conferência real
              de pagamento por pedido. Todo o processamento é feito no seu navegador — nada sobe pra internet.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FileUploader
              label="Vendas Mercado Livre (obrigatório)"
              hint="Exporte em Vendas → Baixar relatório. Formato .xlsx"
              onFile={handleMl}
              fileName={ml.file?.name}
              onClear={() => setMl({ file: null, sales: [], error: '' })}
              error={ml.error}
            />
            <FileUploader
              label="Extrato Mercado Pago (opcional)"
              hint="Exporte em Relatórios → Detalhe das suas operações. .xlsx ou .csv"
              onFile={handleMp}
              fileName={mp.file?.name}
              onClear={() => setMp({ file: null, entries: [], error: '' })}
              error={mp.error}
            />
          </div>
          {loading && (
            <div className="mt-4 text-xs text-muted italic">Processando planilha...</div>
          )}
          {hasData && (
            <div className="mt-4 text-xs text-muted">
              {ml.sales.length.toLocaleString('pt-BR')} pedido(s) carregados
              {hasMp && ` · ${mp.entries.length.toLocaleString('pt-BR')} movimenta(ções) do MP`}
            </div>
          )}
        </section>

        {hasData && summary.percentDetalhe < 50 && (
          <section className="border border-warn/40 bg-warn/[.05] p-5 flex gap-4">
            <div className="w-1 bg-warn flex-shrink-0" />
            <div>
              <div className="text-sm font-medium">Export sem detalhamento financeiro completo</div>
              <p className="text-xs text-muted mt-1 max-w-3xl">
                Apenas {summary.comDetalheFinanceiro.toLocaleString('pt-BR')} de {summary.totalVendas.toLocaleString('pt-BR')} pedidos ({summary.percentDetalhe.toFixed(0)}%) trazem tarifas e total detalhado. Para conferência precisa,
                exporte de novo em <span className="font-medium">Faturamento → Relatório de vendas detalhado</span> no painel do ML.
                Enquanto isso, o líquido esperado usa o valor bruto (unidades × preço unitário) como referência.
              </p>
            </div>
          </section>
        )}

        {hasData && (
          <>
            <section>
              <SummaryStats summary={summary} />
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-5 gap-8">
              <div className="lg:col-span-3">
                <CashFlowChart data={cashFlow} hasMp={hasMp} />
              </div>
              <div className="lg:col-span-2">
                <DiscrepancyAlerts reconciled={reconciled} />
              </div>
            </section>

            <section>
              <AuditPanel sales={ml.sales} empresa="Via Brazil Global" loja="PUREHOME" />
            </section>

            <section>
              <TransactionsTable reconciled={reconciled} hasMp={hasMp} />
            </section>
          </>
        )}

        {!hasData && !loading && (
          <section className="border border-rule bg-white p-12 text-center">
            <div className="display text-3xl italic text-muted">Aguardando a planilha do ML</div>
            <p className="text-sm text-muted mt-3 max-w-lg mx-auto">
              Arraste sua exportação de vendas na caixa acima para ver o dashboard preencher em segundos.
            </p>
          </section>
        )}
      </main>

      <footer className="border-t border-rule mt-16 py-6">
        <div className="max-w-[1400px] mx-auto px-8 text-xs text-muted flex items-center justify-between">
          <span>Via Brazil Global · uso interno</span>
          <span className="num">v0.1</span>
        </div>
      </footer>
    </div>
  )
}
