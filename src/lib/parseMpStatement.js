import * as XLSX from 'xlsx'

/**
 * Extrato do Mercado Pago vem com cabeçalho variável.
 * Tentamos detectar o formato "release_report" e "settlement_report".
 * Colunas típicas:
 *  - SOURCE_ID / EXTERNAL_REFERENCE / ORDER_ID → ID da venda no ML
 *  - TRANSACTION_AMOUNT / TRANSACTION_NET_AMOUNT → valor recebido
 *  - DATE_APPROVED / SETTLEMENT_DATE / MONEY_RELEASE_DATE → data de crédito
 *  - DESCRIPTION → tipo de movimentação
 */

const toNum = (v) => {
  if (v === null || v === undefined || v === '') return 0
  if (typeof v === 'number') return v
  const s = String(v).replace(/[^\d,.-]/g, '').replace(',', '.')
  const n = parseFloat(s)
  return isNaN(n) ? 0 : n
}

const parseDate = (v) => {
  if (!v) return null
  if (v instanceof Date) return v
  const s = String(v).trim()
  // Formatos comuns MP: 2026-05-10T15:30:00Z, 10/05/2026, 2026-05-10
  const iso = new Date(s)
  if (!isNaN(iso.getTime())) return iso
  const m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (m) return new Date(+m[3], +m[2] - 1, +m[1])
  return null
}

// Procura o índice da linha de cabeçalho de verdade em planilhas com preamble
const findHeaderRow = (rows) => {
  for (let i = 0; i < Math.min(20, rows.length); i++) {
    const row = rows[i].map(c => String(c || '').toLowerCase())
    const hasSource = row.some(c => /source_id|external_reference|order_id|referencia|referência|numero.*operacao|nº? de opera|origem/.test(c))
    const hasAmount = row.some(c => /amount|valor|monto/.test(c))
    if (hasSource && hasAmount) return i
  }
  // Fallback: assumir linha 0
  return 0
}

const findCol = (headers, patterns) => {
  for (const p of patterns) {
    const idx = headers.findIndex(h => p.test(String(h).toLowerCase()))
    if (idx >= 0) return idx
  }
  return -1
}

export async function parseMpStatement(file) {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array', cellDates: true })
  const sheet = wb.Sheets[wb.SheetNames[0]]
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false })

  const headerIdx = findHeaderRow(rows)
  const headers = rows[headerIdx].map(h => String(h || '').trim())
  const body = rows.slice(headerIdx + 1).filter(r => r.some(c => c !== '' && c !== null))

  const iSource = findCol(headers, [/^source_id$/i, /external_reference/i, /order_id/i, /referência.*externa/i, /referencia.*externa/i, /nº? de opera/i, /origem/i])
  const iNet = findCol(headers, [/net_received_amount/i, /transaction_net_amount/i, /valor.*l[ií]quido/i, /net_amount/i])
  const iGross = findCol(headers, [/transaction_amount$/i, /gross_amount/i, /valor.*bruto/i])
  const iDate = findCol(headers, [/date_created/i, /date_approved/i, /money_release_date/i, /settlement_date/i, /data.*aprovação/i, /data.*libera/i, /data$/i])
  const iDesc = findCol(headers, [/^description$/i, /^descrição$/i, /^descricao$/i, /^detalhe/i, /tipo.*operação/i, /tipo.*operacao/i])
  const iStatus = findCol(headers, [/^status$/i, /situação/i, /situacao/i])
  const iOp = findCol(headers, [/operation_type/i, /tipo.*movimenta/i, /categor/i])

  if (iSource === -1) {
    throw new Error('Não encontrei uma coluna de ID/referência do pedido no extrato. Colunas detectadas: ' + headers.filter(Boolean).slice(0, 12).join(', '))
  }

  const entries = body.map(r => ({
    orderId: String(r[iSource] || '').trim(),
    valorLiquido: iNet >= 0 ? toNum(r[iNet]) : (iGross >= 0 ? toNum(r[iGross]) : 0),
    valorBruto: iGross >= 0 ? toNum(r[iGross]) : 0,
    data: iDate >= 0 ? parseDate(r[iDate]) : null,
    descricao: iDesc >= 0 ? String(r[iDesc] || '').trim() : '',
    status: iStatus >= 0 ? String(r[iStatus] || '').trim() : '',
    operacao: iOp >= 0 ? String(r[iOp] || '').trim() : ''
  })).filter(e => e.orderId)

  return entries
}
