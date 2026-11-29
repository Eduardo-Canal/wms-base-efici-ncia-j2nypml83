// 0064_corrige_papel_do_dono.js
//
// DEFEITO RELATADO PELO DONO (28/11 22:22): logado por senha no cartão
// "Acesso administrativo", a área abre como ALUNO — o nome aparece na saudação,
// o "Sair" aparece, mas o link "Painel" NÃO. Como o menu só mostra "Painel"
// quando `papel === 'admin'`, a conclusão é direta: o registro dele no banco
// NÃO estava como admin.
//
// O QUE A MEDIÇÃO MOSTROU (logs de produção, 29/11 01:18–01:20 UTC):
//   POST /api/collections/users/auth-with-password  -> 200
//   POST /api/collections/users/auth-refresh        -> 200
// Ou seja: a senha estava certa e a sessão era válida. Não é falha de login
// nem de CORS — é o DADO. As migrations 0026/0027/0028 promoveram esta conta
// UMA vez, em 16/11; qualquer coisa que tenha recriado ou reescrito `users`
// depois disso (a migration `updated_users`, aplicada entre a 0056 e a 0057, e
// cujo arquivo já não existe no projeto) pode ter deixado o papel em "aluno".
// Não consigo provar qual foi, e não preciso: esta migration conserta o estado
// e REGISTRA no log o que encontrou, para o próximo diagnóstico não começar do
// zero.
//
// POR QUE MIGRATION E NÃO ENDPOINT: `usuarios_guard.pb.js` impede qualquer
// não-admin de mudar `papel` — inclusive o próprio. Migration roda como
// superusuário, é auditável e fica no histórico.
//
// SEGURANÇA: mexe em UM e-mail específico. Não promove "o primeiro usuário",
// não cria conta, e não toca em mais ninguém.
//
// IDEMPOTENTE: se já estiver admin e verificado, não salva nada.

migrate(
  (app) => {
    const EMAIL = 'eduardo.canal@zionlogtec.com.br'

    let u = null
    try {
      u = app.findAuthRecordByEmail('_pb_users_auth_', EMAIL)
    } catch (_) {}
    if (!u) {
      console.log('[ead][fix-dono] conta ' + EMAIL + ' NAO EXISTE neste banco; nada feito')
      return
    }

    // Diagnóstico no log: é a única forma de eu ver o estado real do registro
    // sem credencial de admin na API.
    const nomeAntes = u.getString('name')
    const papelAntes = String(u.get('papel') || '(vazio)')
    const verificadoAntes = u.getBool('verified')
    console.log(
      '[ead][fix-dono] encontrado: name="' +
        nomeAntes +
        '" papel="' +
        papelAntes +
        '" verified=' +
        verificadoAntes,
    )

    let mudou = false

    if (papelAntes !== 'admin') {
      u.set('papel', 'admin')
      mudou = true
    }
    if (!verificadoAntes) {
      u.set('verified', true)
      mudou = true
    }
    // Saudação: "Olá, Banco_ead" apareceu para o dono, então o `name` desta
    // conta pode estar com o nome da conta de serviço. Só corrijo se o nome
    // atual NÃO for dele — nunca sobrescrevo um nome que já é o certo.
    if (nomeAntes.indexOf('Eduardo') < 0) {
      u.set('name', 'Eduardo Canal')
      mudou = true
      console.log('[ead][fix-dono] nome "' + nomeAntes + '" -> "Eduardo Canal"')
    }

    if (!mudou) {
      console.log('[ead][fix-dono] ja estava correto; nada salvo')
      return
    }

    try {
      app.save(u)
      console.log('[ead][fix-dono] SALVO: papel="admin", verified=true')
    } catch (err) {
      console.log('[ead][fix-dono] FALHOU ao salvar: ' + err.message)
    }
  },
  (app) => {
    // Rebaixar o dono de propósito não é reversão: para desfazer, uma migration
    // nova e explícita. Reverter aqui deixaria o painel inacessível em silêncio.
  },
)
