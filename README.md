# Via Brazil · Financeiro

Dashboard interno de conciliação **Mercado Livre × Mercado Pago**, monitoramento de fluxo de caixa e **auditoria de cobranças** do ML.

Roda 100% no navegador — nenhuma planilha é enviada pra servidor. Financeiro nunca sai da sua máquina.

## O que faz

- **Sobe planilha de vendas do ML** e mostra imediatamente:
  - Total bruto, líquido esperado, tarifas, cancelamentos
  - Fluxo de caixa por dia
  - Alertas automáticos (ex: reembolso feito sem retorno do produto)
- **Cruza com o extrato do Mercado Pago** (opcional): OK / divergente / pendente + índice de conciliação
- **Auditoria de cobranças do ML**: detecta pedidos onde comissão ou frete fugiram do padrão histórico, gera PDF pronto pra chamado e mensagem pra colar
- **Exporta CSV** e **PDF** com toda a análise

## 🚀 Deploy no Vercel (mais fácil — recomendado)

Publica de graça e você acessa de qualquer navegador (celular incluso):

1. Cria conta em https://vercel.com (login com GitHub)
2. Publica o projeto no seu GitHub:
   ```bash
   cd vb-financeiro
   git init
   git add .
   git commit -m "init: vb-financeiro"
   gh repo create vb-financeiro --private --source=. --push
   # ou manualmente: cria o repo no github.com e faz git push
   ```
3. No Vercel: **New Project → Import** seu repo → framework preset **Vite** → **Deploy**
4. Em 30 segundos você tem uma URL tipo `vb-financeiro.vercel.app`

Cada `git push` em `main` publica automaticamente uma nova versão.

## Rodar local (Mac mini)

Requisito: Node.js 20+

```bash
cd vb-financeiro
npm install
npm run dev
```

Acesse http://localhost:5173.

## Como usar

### Exportar do Mercado Livre
Painel do ML → **Faturamento → Relatório de vendas detalhado** → escolhe o período → baixa em XLSX.

### Exportar do Mercado Pago (opcional)
Mercado Pago → **Relatórios → Detalhe das suas operações** → XLSX ou CSV.

### No dashboard
1. Arrasta a planilha do ML na caixa de upload
2. Automaticamente mostra: resumo, fluxo de caixa, alertas, **painel de auditoria**, tabela ledger
3. No painel de auditoria: **Copiar mensagem** pega o texto pronto pro chamado ML; **Baixar PDF** salva o relatório completo

## Estrutura

```
src/
├── App.jsx                    # Layout principal
├── components/
│   ├── FileUploader.jsx       # Upload drag & drop
│   ├── SummaryStats.jsx       # Cards de métrica
│   ├── CashFlowChart.jsx      # Gráfico de fluxo
│   ├── DiscrepancyAlerts.jsx  # Alertas de conciliação
│   ├── AuditPanel.jsx         # Auditoria de cobranças ML
│   └── TransactionsTable.jsx  # Tabela ledger
└── lib/
    ├── parseMlSales.js        # Parser XLSX do ML
    ├── parseMpStatement.js    # Parser XLSX/CSV do MP
    ├── reconcile.js           # Conciliação ML × MP
    ├── auditor.js             # Auditoria de sobrecobrança
    └── pdfGenerator.js        # PDF client-side (jsPDF)
```

## Metodologia da auditoria

Usa a **mediana histórica do próprio catálogo** como referência, sem depender da tabela pública do ML.

**Comissão:** para cada `# do anúncio + tipo (Clássico/Premium)`, mediana da % efetivamente cobrada. Pedido individual > mediana + 1pp = sobrecobrança. Ignora vendas < R$79 (tarifa mínima distorce).

**Frete:** para cada `SKU + estado do comprador`, mediana do valor cobrado. Pedido > mediana × 1,5 = sobrecobrança. Só analisa vendas com 1 unidade.

Padrão observado: muitos casos são exatamente 2× o normal — sugestivo de bug de duplicação de tarifa no ML.

## Automação diária por email

Para receber a auditoria automaticamente todo dia por email, veja o projeto complementar **vb-audit** (CLI Node + GitHub Actions cron + SMTP).

## Stack

Vite · React 18 · Tailwind · Recharts · SheetJS · jsPDF
