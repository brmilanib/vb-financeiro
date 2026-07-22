import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

const BRL = (n) => new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL', minimumFractionDigits: 2
}).format(n || 0)
const PCT = (n) => `${(n || 0).toFixed(2)}%`

const INK = [20, 20, 22]
const MUTED = [107, 107, 112]
const NEG = [176, 58, 46]

export function generateAuditPdf(result, periodLabel, opts = {}) {
  const empresa = opts.empresa || 'Via Brazil Global'
  const loja = opts.loja || 'PUREHOME'

  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  let y = 50

  // === CAPA ===
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...MUTED)
  doc.text(`${empresa.toUpperCase()} · ${loja}`, 50, y, { charSpace: 1.5 })
  y += 22

  doc.setFont('helvetica', 'bold').setFontSize(22).setTextColor(...INK)
  doc.text('Auditoria de cobranças Mercado Livre', 50, y)
  y += 22

  doc.setFont('helvetica', 'normal').setFontSize(11).setTextColor(...MUTED)
  doc.text(`Referente a ${periodLabel}`, 50, y)
  y += 14
  const now = new Date().toLocaleString('pt-BR', {
    day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
  })
  doc.text(`Gerado em ${now}`, 50, y)
  y += 18

  doc.setDrawColor(...INK).setLineWidth(1).line(50, y, W - 50, y)
  y += 20

  // === RESUMO ===
  const { comissaoDivergentes, freteDivergentes, totalComissao, totalFrete, totalSobrecobrado, totalDivergencias } = result

  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...INK)
  doc.text('Resumo executivo', 50, y, { charSpace: 0.5 })
  y += 14

  const boxW = (W - 100 - 20) / 3
  drawStatBox(doc, 50, y, boxW, 'DIVERGÊNCIAS', String(totalDivergencias), `${comissaoDivergentes.length} comissão · ${freteDivergentes.length} frete`, INK)
  drawStatBox(doc, 50 + boxW + 10, y, boxW, 'COMISSÃO SOBRECOBRADA', BRL(totalComissao), `${comissaoDivergentes.length} pedido(s)`, NEG)
  drawStatBox(doc, 50 + boxW * 2 + 20, y, boxW, 'FRETE SOBRECOBRADO', BRL(totalFrete), `${freteDivergentes.length} pedido(s)`, NEG)
  y += 75

  doc.setFont('helvetica', 'bold').setFontSize(16).setTextColor(...INK)
  const totalLabel = 'Total a reclamar: '
  const totalLabelW = doc.getTextWidth(totalLabel)
  doc.text(totalLabel, 50, y)
  doc.setTextColor(...NEG)
  doc.text(BRL(totalSobrecobrado), 50 + totalLabelW, y)
  y += 24

  if (totalDivergencias === 0) {
    doc.setFont('helvetica', 'normal').setFontSize(11).setTextColor(15, 92, 63)
    doc.text('Nenhuma divergência detectada. Cobranças do ML aparentam estar corretas.', 50, y)
    return doc
  }

  // === COMISSÃO ===
  if (comissaoDivergentes.length > 0) {
    doc.addPage()
    sectionHeader(doc, 'Comissão', 'Pedidos onde a tarifa cobrada ficou acima do padrão do próprio anúncio')

    autoTable(doc, {
      startY: 130,
      head: [['ID pedido', 'SKU', 'Tipo', 'Receita', 'Cobrado', '% cobr.', '% esp.', 'A mais']],
      body: comissaoDivergentes.map(d => [
        d.id, d.sku, d.tipoAnuncio,
        BRL(d.receita), BRL(d.tarifaVenda),
        PCT(d.pctCobrada), PCT(d.pctEsperada), BRL(d.cobradoAMais)
      ]),
      styles: { fontSize: 8, cellPadding: 4, textColor: INK, lineColor: [229, 227, 221] },
      headStyles: { fillColor: [20, 20, 22], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
      alternateRowStyles: { fillColor: [246, 245, 241] },
      columnStyles: {
        0: { fontStyle: 'normal' },
        3: { halign: 'right' }, 4: { halign: 'right' },
        5: { halign: 'right' }, 6: { halign: 'right' },
        7: { halign: 'right', textColor: NEG, fontStyle: 'bold' }
      },
      margin: { left: 50, right: 50 }
    })
  }

  // === FRETE ===
  if (freteDivergentes.length > 0) {
    doc.addPage()
    sectionHeader(doc, 'Frete', 'Pedidos onde o frete cobrado ficou muito acima do padrão do mesmo SKU × destino')

    autoTable(doc, {
      startY: 130,
      head: [['ID pedido', 'SKU', 'Destino', 'Frete cobr.', 'Frete esp.', 'Razão', 'A mais']],
      body: freteDivergentes.map(d => [
        d.id, d.sku, d.estadoComprador,
        BRL(d.tarifaEnvio), BRL(d.freteEsperado),
        d.razao.toFixed(2) + 'x', BRL(d.cobradoAMais)
      ]),
      styles: { fontSize: 8, cellPadding: 4, textColor: INK, lineColor: [229, 227, 221] },
      headStyles: { fillColor: [20, 20, 22], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
      alternateRowStyles: { fillColor: [246, 245, 241] },
      columnStyles: {
        3: { halign: 'right' }, 4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right', textColor: NEG, fontStyle: 'bold' }
      },
      margin: { left: 50, right: 50 }
    })
  }

  // === METODOLOGIA ===
  doc.addPage()
  sectionHeader(doc, 'Metodologia', 'Como as divergências foram detectadas')

  let my = 145
  const lineHeight = 14

  doc.setFont('helvetica', 'normal').setFontSize(10.5).setTextColor(...INK)
  const intro = 'A auditoria usa o próprio histórico de vendas como referência, sem depender da tabela pública de tarifas do ML (que muda periodicamente e tem regras complexas por categoria).'
  const introLines = doc.splitTextToSize(intro, W - 100)
  doc.text(introLines, 50, my)
  my += introLines.length * lineHeight + 12

  doc.setFont('helvetica', 'bold').text('Comissão', 50, my); my += lineHeight
  doc.setFont('helvetica', 'normal')
  const c1 = 'Para cada (# do anúncio + tipo Clássico/Premium), calcula-se a mediana da % de comissão efetivamente cobrada no período histórico. Qualquer pedido individual cujo % cobrado supere a mediana em mais de 1 ponto percentual é sinalizado. Só entram na análise pedidos com receita > R$ 79, para evitar distorção da tarifa mínima fixa.'
  const c1L = doc.splitTextToSize(c1, W - 100)
  doc.text(c1L, 50, my); my += c1L.length * lineHeight + 12

  doc.setFont('helvetica', 'bold').text('Frete', 50, my); my += lineHeight
  doc.setFont('helvetica', 'normal')
  const c2 = 'Para cada (SKU + estado do comprador), calcula-se a mediana do frete cobrado no período histórico. Qualquer pedido cujo frete supere a mediana em 1,5× ou mais é sinalizado. Só entram vendas com 1 unidade, para evitar distorção por pacotes múltiplos.'
  const c2L = doc.splitTextToSize(c2, W - 100)
  doc.text(c2L, 50, my); my += c2L.length * lineHeight + 12

  doc.setFont('helvetica', 'bold').text('Padrão observado', 50, my); my += lineHeight
  doc.setFont('helvetica', 'normal')
  const c3 = 'Em análises anteriores, muitos casos de sobrecobrança foram exatamente 2× o valor normal — sugerindo bug de duplicação de tarifa no sistema do ML, não erro de configuração do anúncio.'
  const c3L = doc.splitTextToSize(c3, W - 100)
  doc.text(c3L, 50, my)

  return doc
}

function drawStatBox(doc, x, y, w, label, value, sub, valueColor) {
  doc.setDrawColor(229, 227, 221).setLineWidth(0.5).rect(x, y, w, 65)
  doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...MUTED)
  doc.text(label, x + 8, y + 14, { charSpace: 1.5 })
  doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(...valueColor)
  doc.text(value, x + 8, y + 34)
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED)
  doc.text(sub, x + 8, y + 55)
}

function sectionHeader(doc, title, subtitle) {
  const W = doc.internal.pageSize.getWidth()
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...MUTED)
  doc.text(title.toUpperCase(), 50, 55, { charSpace: 2 })

  doc.setFont('helvetica', 'bold').setFontSize(16).setTextColor(...INK)
  doc.text(title, 50, 78)

  if (subtitle) {
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...MUTED)
    doc.text(subtitle, 50, 96)
  }

  doc.setDrawColor(...INK).setLineWidth(0.7).line(50, 112, W - 50, 112)
}
