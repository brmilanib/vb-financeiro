/**
 * Auditoria de sobrecobrança em comissão e frete.
 * Usa mediana histórica do próprio catálogo como baseline.
 */

const median = (nums) => {
  if (nums.length === 0) return null
  const sorted = [...nums].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

const groupBy = (arr, keyFn) => {
  const map = new Map()
  for (const item of arr) {
    const k = keyFn(item)
    if (!k) continue
    if (!map.has(k)) map.set(k, [])
    map.get(k).push(item)
  }
  return map
}

export function buildBaseline(historicalSales, opts = {}) {
  const valorMin = opts.valorMinimoComissao ?? 79

  const validComissao = historicalSales.filter(s =>
    s.receita > valorMin && s.tarifaVenda > 0 && s.anuncio && s.tipoAnuncio
  )
  const comissaoGroups = groupBy(validComissao, s => `${s.anuncio}|${s.tipoAnuncio}`)
  const comissaoBaseline = new Map()
  for (const [key, items] of comissaoGroups.entries()) {
    if (items.length < 3) continue
    const pcts = items.map(s => (s.tarifaVenda / s.receita) * 100)
    comissaoBaseline.set(key, {
      mediana: median(pcts),
      n: items.length,
      min: Math.min(...pcts),
      max: Math.max(...pcts)
    })
  }

  const validFrete = historicalSales.filter(s =>
    s.tarifaEnvio > 0 && s.sku && s.estadoComprador && s.unidades === 1
  )
  const freteGroups = groupBy(validFrete, s => `${s.sku}|${s.estadoComprador}`)
  const freteBaseline = new Map()
  for (const [key, items] of freteGroups.entries()) {
    if (items.length < 3) continue
    const vals = items.map(s => s.tarifaEnvio)
    freteBaseline.set(key, {
      mediana: median(vals),
      n: items.length,
      min: Math.min(...vals),
      max: Math.max(...vals)
    })
  }

  return { comissao: comissaoBaseline, frete: freteBaseline }
}

export function audit(targetSales, baseline, opts = {}) {
  const tolerancePP = opts.tolerancePP ?? 1.0
  const freteFactor = opts.freteFactor ?? 1.5
  const valorMin = opts.valorMinimoComissao ?? 79

  const comissaoDivergentes = []
  const freteDivergentes = []

  for (const s of targetSales) {
    if (s.receita > valorMin && s.tarifaVenda > 0 && s.anuncio && s.tipoAnuncio) {
      const b = baseline.comissao.get(`${s.anuncio}|${s.tipoAnuncio}`)
      if (b) {
        const pctCobrada = (s.tarifaVenda / s.receita) * 100
        if (pctCobrada > b.mediana + tolerancePP) {
          const comissaoEsperada = (b.mediana / 100) * s.receita
          const cobradoAMais = s.tarifaVenda - comissaoEsperada
          comissaoDivergentes.push({
            id: s.id,
            data: s.data,
            sku: s.sku,
            titulo: s.titulo,
            anuncio: s.anuncio,
            tipoAnuncio: s.tipoAnuncio,
            receita: s.receita,
            tarifaVenda: s.tarifaVenda,
            pctCobrada,
            pctEsperada: b.mediana,
            comissaoEsperada,
            cobradoAMais,
            baseN: b.n
          })
        }
      }
    }

    if (s.tarifaEnvio > 0 && s.sku && s.estadoComprador && s.unidades === 1) {
      const b = baseline.frete.get(`${s.sku}|${s.estadoComprador}`)
      if (b) {
        const razao = s.tarifaEnvio / b.mediana
        if (razao > freteFactor) {
          const cobradoAMais = s.tarifaEnvio - b.mediana
          freteDivergentes.push({
            id: s.id,
            data: s.data,
            sku: s.sku,
            titulo: s.titulo,
            estadoComprador: s.estadoComprador,
            tarifaEnvio: s.tarifaEnvio,
            freteEsperado: b.mediana,
            razao,
            cobradoAMais,
            baseN: b.n
          })
        }
      }
    }
  }

  const totalComissao = comissaoDivergentes.reduce((a, d) => a + d.cobradoAMais, 0)
  const totalFrete = freteDivergentes.reduce((a, d) => a + d.cobradoAMais, 0)

  return {
    comissaoDivergentes: comissaoDivergentes.sort((a, b) => b.cobradoAMais - a.cobradoAMais),
    freteDivergentes: freteDivergentes.sort((a, b) => b.cobradoAMais - a.cobradoAMais),
    totalComissao,
    totalFrete,
    totalSobrecobrado: totalComissao + totalFrete,
    totalDivergencias: comissaoDivergentes.length + freteDivergentes.length
  }
}

const BRL = (n) => new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL', minimumFractionDigits: 2
}).format(n || 0)
const PCT = (n) => `${(n || 0).toFixed(2)}%`

/**
 * Gera mensagem pronta pra colar num chamado do ML.
 */
export function composeTicketMessage(result, periodLabel, opts = {}) {
  const loja = opts.loja || 'PUREHOME'
  const { comissaoDivergentes, freteDivergentes, totalComissao, totalFrete, totalSobrecobrado } = result

  let msg = `Olá, equipe do Mercado Livre.\n\n`
  msg += `Sou vendedor da loja ${loja} e identifiquei divergências de cobrança em pedidos referentes a ${periodLabel}. `
  msg += `Peço a análise dos casos abaixo e o ressarcimento dos valores cobrados acima do padrão.\n\n`
  msg += `A referência para o cálculo é a mediana histórica de comissão por anúncio + tipo, e a mediana de frete por SKU + destino, considerando o volume de vendas do mesmo produto na plataforma.\n\n`

  if (comissaoDivergentes.length > 0) {
    msg += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`
    msg += `COMISSÃO — ${comissaoDivergentes.length} pedido(s) — sobrecobrança de ${BRL(totalComissao)}\n`
    msg += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`
    for (const d of comissaoDivergentes.slice(0, 30)) {
      msg += `• Pedido ${d.id} (${d.sku})\n`
      msg += `  Anúncio ${d.anuncio} — tipo ${d.tipoAnuncio}\n`
      msg += `  Receita: ${BRL(d.receita)}\n`
      msg += `  Comissão cobrada: ${BRL(d.tarifaVenda)} (${PCT(d.pctCobrada)})\n`
      msg += `  Comissão esperada: ${BRL(d.comissaoEsperada)} (${PCT(d.pctEsperada)}, mediana de ${d.baseN} vendas)\n`
      msg += `  → Cobrado a mais: ${BRL(d.cobradoAMais)}\n\n`
    }
    if (comissaoDivergentes.length > 30) {
      msg += `... e mais ${comissaoDivergentes.length - 30} pedidos detalhados no PDF anexo.\n\n`
    }
  }

  if (freteDivergentes.length > 0) {
    msg += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`
    msg += `FRETE — ${freteDivergentes.length} pedido(s) — sobrecobrança de ${BRL(totalFrete)}\n`
    msg += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`
    for (const d of freteDivergentes.slice(0, 30)) {
      msg += `• Pedido ${d.id} (${d.sku})\n`
      msg += `  Destino: ${d.estadoComprador}\n`
      msg += `  Frete cobrado: ${BRL(d.tarifaEnvio)}\n`
      msg += `  Frete esperado: ${BRL(d.freteEsperado)} (mediana de ${d.baseN} vendas do mesmo SKU pra este destino)\n`
      msg += `  → Cobrado a mais: ${BRL(d.cobradoAMais)}\n\n`
    }
    if (freteDivergentes.length > 30) {
      msg += `... e mais ${freteDivergentes.length - 30} pedidos detalhados no PDF anexo.\n\n`
    }
  }

  msg += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`
  msg += `TOTAL A RESSARCIR: ${BRL(totalSobrecobrado)}\n`
  msg += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`
  msg += `Segue em anexo o PDF com o detalhamento completo dos pedidos, metodologia e cálculos.\n\n`
  msg += `Aguardo o retorno com a análise e a solução financeira.\n\n`
  msg += `Atenciosamente.`

  return msg
}
