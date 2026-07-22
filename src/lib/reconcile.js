/**
 * Cruza vendas do ML com movimentações do MP.
 * Retorna um array unificado com status de conciliação e alertas.
 */

const TOLERANCE = 0.02 // R$ 0,02 de tolerância por arredondamento

export function reconcile(sales, mpEntries = []) {
  // Agrupa MP por orderId
  const mpByOrder = new Map()
  for (const e of mpEntries) {
    if (!mpByOrder.has(e.orderId)) mpByOrder.set(e.orderId, [])
    mpByOrder.get(e.orderId).push(e)
  }

  return sales.map(s => {
    const mp = mpByOrder.get(s.id) || []
    const somaLiquidoMp = mp.reduce((acc, m) => acc + (m.valorLiquido || 0), 0)
    const dataCreditoMp = mp.find(m => m.data)?.data || null

    const alerts = []

    // Alerta 1: Recebimento devolvido sem rastreio de retorno (bug do ML)
    if (s.estado === 'Recebimento devolvido' && !s.devolucao.rastreio && !s.devolucao.dataEntrega) {
      alerts.push({
        code: 'DEVOLUCAO_SEM_RETORNO',
        severity: 'high',
        text: 'Reembolso feito, mas não há registro de retorno do produto'
      })
    }

    // Alerta 2: Divergência entre valor esperado e valor recebido no MP
    if (mp.length > 0) {
      const diff = somaLiquidoMp - s.liquidoEsperado
      if (Math.abs(diff) > TOLERANCE) {
        alerts.push({
          code: 'DIVERGENCIA_VALOR',
          severity: Math.abs(diff) > 5 ? 'high' : 'medium',
          text: `Recebido R$ ${somaLiquidoMp.toFixed(2)} vs esperado R$ ${s.liquidoEsperado.toFixed(2)} (dif R$ ${diff.toFixed(2)})`
        })
      }
    }

    // Alerta 3: Vendido, entregue, mas sem movimentação no MP (perdido)
    if (mp.length === 0 && mpEntries.length > 0 && s.envio.dataEntrega && s.total > 0 && s.estado === 'Finalizado') {
      alerts.push({
        code: 'SEM_CREDITO_MP',
        severity: 'high',
        text: 'Pedido entregue e finalizado, mas sem crédito no extrato do MP'
      })
    }

    // Alerta 4: Cancelamento com reembolso alto
    if (s.cancRee < -1 && s.estado !== 'Recebimento devolvido') {
      alerts.push({
        code: 'REEMBOLSO_ATIPICO',
        severity: 'medium',
        text: `Cancelamento/reembolso de R$ ${Math.abs(s.cancRee).toFixed(2)} registrado`
      })
    }

    // Status geral
    let status
    if (mpEntries.length === 0) {
      status = 'sem-extrato'
    } else if (mp.length === 0) {
      status = s.total > 0 ? 'pendente' : 'sem-valor'
    } else if (Math.abs(somaLiquidoMp - s.liquidoEsperado) <= TOLERANCE) {
      status = 'ok'
    } else {
      status = 'divergente'
    }

    return {
      ...s,
      mp,
      somaLiquidoMp,
      dataCreditoMp,
      alerts,
      status,
      diff: somaLiquidoMp - s.liquidoEsperado
    }
  })
}

export function summarize(reconciled, hasMp) {
  const totalVendas = reconciled.length
  const totalBruto = reconciled.reduce((a, r) => a + r.bruto, 0)
  const totalEsperado = reconciled.reduce((a, r) => a + r.liquidoEsperado, 0)
  const totalRecebidoMp = reconciled.reduce((a, r) => a + r.somaLiquidoMp, 0)
  const totalCancelamentos = reconciled.reduce((a, r) => a + Math.abs(r.cancRee < 0 ? r.cancRee : 0), 0)
  const totalTarifas = reconciled.reduce((a, r) => a + r.tarifaVenda + r.tarifaEnvio, 0)

  const withAlerts = reconciled.filter(r => r.alerts.length > 0)
  const divergentes = reconciled.filter(r => r.status === 'divergente')
  const okCount = reconciled.filter(r => r.status === 'ok').length
  const comDetalheFinanceiro = reconciled.filter(r => r.hasFinancialDetail).length
  const percentDetalhe = totalVendas > 0 ? (comDetalheFinanceiro / totalVendas) * 100 : 100

  const trustScore = hasMp && totalVendas > 0
    ? Math.round((okCount / totalVendas) * 1000) / 10
    : null

  return {
    totalVendas,
    totalBruto,
    totalEsperado,
    totalRecebidoMp,
    totalCancelamentos,
    totalTarifas,
    diffTotal: totalRecebidoMp - totalEsperado,
    alertasCount: withAlerts.length,
    divergentes: divergentes.length,
    okCount,
    trustScore,
    hasMp,
    comDetalheFinanceiro,
    percentDetalhe
  }
}

export function cashFlowByDay(reconciled, hasMp) {
  const map = new Map()
  for (const r of reconciled) {
    const d = hasMp ? (r.dataCreditoMp || r.envio.dataEntrega || r.data) : (r.envio.dataEntrega || r.data)
    if (!d) continue
    const key = d.toISOString().slice(0, 10)
    if (!map.has(key)) map.set(key, { date: key, esperado: 0, recebido: 0, count: 0 })
    const entry = map.get(key)
    entry.esperado += r.liquidoEsperado
    entry.recebido += r.somaLiquidoMp
    entry.count += 1
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export const formatBRL = (n) => new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL', minimumFractionDigits: 2
}).format(n || 0)

export const formatDate = (d) => {
  if (!d) return '—'
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(d)
}
