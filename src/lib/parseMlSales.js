import * as XLSX from 'xlsx'

/**
 * O relatório de vendas do ML tem 5 linhas de cabeçalho antes da tabela real.
 * A linha 6 (índice 5) contém os nomes das colunas.
 * Colunas duplicadas (ex: "Forma de entrega") ganham sufixo ".1" nas colunas de devolução.
 */

const parseBRLDate = (v) => {
  if (!v) return null
  if (v instanceof Date) return v
  const s = String(v).replace(' hs.', '').trim()
  const meses = { janeiro:0,fevereiro:1,'março':2,marco:2,abril:3,maio:4,junho:5,julho:6,agosto:7,setembro:8,outubro:9,novembro:10,dezembro:11 }
  const m = s.match(/(\d{1,2})\s+de\s+(\w+)\s+de\s+(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/i)
  if (!m) return null
  const [, d, mes, y, h, min] = m
  const monthIdx = meses[mes.toLowerCase()]
  if (monthIdx === undefined) return null
  return new Date(+y, monthIdx, +d, +(h||0), +(min||0))
}

const toNum = (v) => {
  if (v === null || v === undefined || v === '') return 0
  if (typeof v === 'number') return v
  const s = String(v).replace(/[^\d,.-]/g, '').replace(',', '.')
  const n = parseFloat(s)
  return isNaN(n) ? 0 : n
}

export async function parseMlSales(file) {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array', cellDates: true })
  const sheet = wb.Sheets[wb.SheetNames[0]]

  // O cabeçalho real está na linha 6 (índice 5)
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false })
  if (rows.length < 7) throw new Error('Planilha sem linhas de dados esperadas.')

  const headers = rows[5].map(h => String(h || '').trim())
  const bodyRows = rows.slice(6).filter(r => r.some(c => c !== '' && c !== null))

  // Duplicatas ganham sufixo .1 (mesmo padrão do pandas)
  const seen = {}
  const cols = headers.map(h => {
    if (seen[h] === undefined) { seen[h] = 0; return h }
    seen[h]++
    return `${h}.${seen[h]}`
  })

  const idx = (name) => cols.indexOf(name)
  const iVenda = idx('N.º de venda')
  const iData = idx('Data da venda')
  const iEstado = idx('Estado')
  const iDescStatus = idx('Descrição do status')
  const iUnidades = idx('Unidades')
  const iPrecoUnit = idx('Preço unitário de venda do anúncio (BRL)')
  const iTotal = idx('Total (BRL)')
  // Aceita as duas grafias (com e sem "(BRL)") já que o ML mudou o layout ao longo do tempo
  const iTarifaVenda = idx('Tarifa de venda e impostos (BRL)') >= 0
    ? idx('Tarifa de venda e impostos (BRL)') : idx('Tarifa de venda e impostos')
  const iTarifaEnvio = idx('Tarifas de envio (BRL)') >= 0
    ? idx('Tarifas de envio (BRL)') : idx('Tarifas de envio')
  const iCancRee = idx('Cancelamentos e reembolsos (BRL)')
  const iFormaEntrega = idx('Forma de entrega')
  const iDataCaminho = idx('Data a caminho')
  const iDataEntrega = idx('Data de entrega')
  const iRastreio = idx('Número de rastreamento')
  // Colunas duplicadas (grupo Devoluções)
  const iFormaEntregaDev = idx('Forma de entrega.1')
  const iDataCaminhoDev = idx('Data a caminho.1')
  const iDataEntregaDev = idx('Data de entrega.1')
  const iRastreioDev = idx('Número de rastreamento.1')
  const iRevisado = idx('Revisado pelo Mercado Livre')
  const iLiberado = idx('Dinheiro liberado')

  const sales = bodyRows.map(r => {
    const unidades = toNum(r[iUnidades]) || 1
    const precoUnit = toNum(r[iPrecoUnit])
    const total = iTotal >= 0 ? toNum(r[iTotal]) : 0
    const tarifaVenda = iTarifaVenda >= 0 ? Math.abs(toNum(r[iTarifaVenda])) : 0
    const tarifaEnvio = iTarifaEnvio >= 0 ? Math.abs(toNum(r[iTarifaEnvio])) : 0
    const cancRee = iCancRee >= 0 ? toNum(r[iCancRee]) : 0
    const bruto = unidades * precoUnit
    // Detecta se o export tem detalhamento financeiro por linha
    const hasFinancialDetail = total !== 0 || tarifaVenda !== 0 || cancRee !== 0
    // Se ML forneceu Total, use-o (já vem com tarifas descontadas + cancelamentos aplicados).
    // Senão, estimamos o bruto como referência (mais tarde o extrato do MP dá o valor real).
    const liquidoEsperado = hasFinancialDetail
      ? total + cancRee
      : bruto
    return {
      id: String(r[iVenda] || '').trim(),
      data: parseBRLDate(r[iData]),
      dataRaw: r[iData],
      estado: String(r[iEstado] || '').trim(),
      descStatus: String(r[iDescStatus] || '').trim(),
      unidades,
      precoUnit,
      bruto,
      tarifaVenda,
      tarifaEnvio,
      cancRee,
      total,
      liquidoEsperado,
      hasFinancialDetail,
      envio: {
        forma: String(r[iFormaEntrega] || '').trim(),
        dataCaminho: parseBRLDate(r[iDataCaminho]),
        dataEntrega: parseBRLDate(r[iDataEntrega]),
        rastreio: String(r[iRastreio] || '').trim()
      },
      devolucao: {
        forma: String(r[iFormaEntregaDev] || '').trim(),
        dataCaminho: parseBRLDate(r[iDataCaminhoDev]),
        dataEntrega: parseBRLDate(r[iDataEntregaDev]),
        rastreio: String(r[iRastreioDev] || '').trim(),
        revisado: String(r[iRevisado] || '').trim(),
        liberado: String(r[iLiberado] || '').trim()
      }
    }
  }).filter(s => s.id)

  return sales
}
