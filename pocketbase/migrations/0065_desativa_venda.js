// 0065_desativa_venda.js
//
// PEDIDO DO DONO (28/11 22:22): "o curso está aparecendo para compra e não
// deveria, pois ainda não finalizamos o lançamento de todos os cursos e nem
// testamos a questão de pagamentos."
//
// O QUE ESTAVA ERRADO: o produto `curso-wms-fundamentos` estava com
// `ativo: true` e `preco_centavos: 19700` na produção. Como toda a venda se
// governa por `produtos.ativo`, isso ligava, ao mesmo tempo:
//   * o card com preço na lista de cursos (Catalogo.tsx filtra ativo && preco>0);
//   * o preço e o botão "Comprar" na página do curso (Curso.tsx);
//   * o POST /backend/v1/checkout (recusa `!produto.getBool('ativo')`).
// Desligar `ativo` fecha os três de uma vez — não é esconder na tela, é fechar
// no servidor, que é onde a regra tem que viver.
//
// O PREÇO NÃO É APAGADO: `preco_centavos` continua 19700 como referência. O que
// muda é só a disposição de vender. Reabrir é uma migration nova (ou o painel,
// quando existir a tela) — e aí o preço já está lá.
//
// POR QUE MIGRATION: não existe endpoint administrativo para produtos que eu
// possa usar sem senha de admin; e o estado precisa ficar registrado no
// histórico, com data e motivo.
//
// IDEMPOTENTE: se já estiver inativo, não salva.

migrate(
  (app) => {
    const SLUG = 'curso-wms-fundamentos'

    let p = null
    try {
      p = app.findFirstRecordByFilter('produtos', 'slug = {:s}', { s: SLUG })
    } catch (_) {}
    if (!p) {
      console.log('[ead][venda] produto ' + SLUG + ' nao existe; nada feito')
      return
    }

    const antes = p.getBool('ativo')
    const preco = p.getInt('preco_centavos')
    console.log(
      '[ead][venda] ' +
        SLUG +
        ': ativo=' +
        antes +
        ' preco_centavos=' +
        preco +
        ' (preco PRESERVADO, so a venda e desligada)',
    )

    if (!antes) {
      console.log('[ead][venda] ja estava inativo; nada salvo')
      return
    }

    p.set('ativo', false)
    try {
      app.save(p)
      console.log('[ead][venda] DESATIVADO: catalogo, preco e checkout fechados')
    } catch (err) {
      console.log('[ead][venda] FALHOU ao desativar: ' + err.message)
    }
  },
  (app) => {
    // Não religa a venda sozinha: reabrir é decisão do dono, com aval explícito.
  },
)
