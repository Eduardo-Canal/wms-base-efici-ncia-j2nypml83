// 0066_desativa_venda_corrige_slug.js
//
// CORREÇÃO DA 0065. A 0065 procurou o slug `curso-wms-fundamentos` (deduzido do
// título "Curso WMS: Fundamentos e Integrações") e a produção devolveu
// `curso-fundamentos`. Resultado: a migration aplicou e não desativou nada.
// Registro do erro: NÃO deduzir slug a partir do título — este projeto já tinha
// sido mordido pelo mesmo tipo de suposição no prefixo de curso.
//
// O QUE ESTA FAZ: desliga a venda de TODO produto que ainda esteja ativo.
// É o pedido do dono, sem ambiguidade: "o curso está aparecendo para compra e
// não deveria, pois ainda não finalizamos o lançamento de todos os cursos e nem
// testamos a questão de pagamentos." Hoje existe 1 produto; quando existirem
// outros, este lote já terá sido fechado e reabrir será explícito.
//
// `preco_centavos` NÃO é tocado — o preço fica guardado para quando a venda
// abrir de verdade.
//
// IDEMPOTENTE: produto já inativo não é salvo de novo.

migrate(
  (app) => {
    let prods = []
    try {
      prods = app.findRecordsByFilter('produtos', "id != ''", 'ordem', 200, 0)
    } catch (err) {
      console.log('[ead][venda2] falha ao listar produtos: ' + err.message)
      return
    }

    console.log('[ead][venda2] produtos encontrados: ' + prods.length)
    let desativados = 0

    for (let i = 0; i < prods.length; i++) {
      const p = prods[i]
      const slug = p.getString('slug')
      const preco = p.getInt('preco_centavos')
      const ativo = p.getBool('ativo')
      console.log('[ead][venda2] ' + slug + ': ativo=' + ativo + ' preco=' + preco)

      if (!ativo) continue

      p.set('ativo', false)
      try {
        app.save(p)
        desativados++
        console.log('[ead][venda2] DESATIVADO: ' + slug)
      } catch (err2) {
        console.log('[ead][venda2] FALHOU em ' + slug + ': ' + err2.message)
      }
    }

    console.log('[ead][venda2] total desativados agora: ' + desativados)
  },
  (app) => {
    // Não religa venda sozinha.
  },
)
