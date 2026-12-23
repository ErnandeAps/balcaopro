# BalcãoPro

Base de um ERP SaaS multiempresa para assistência técnica, autopeças e oficinas. A aplicação usa Next.js App Router, TypeScript strict, PostgreSQL, Prisma, Auth.js, Tailwind CSS, componentes Shadcn/UI, Zod e React Hook Form.

## Requisitos

- Node.js 22+
- PostgreSQL 14+
- npm

## Configuração local

1. Instale as dependências:

   ```powershell
   npm install
   ```

2. Copie `.env.example` para `.env` e configure `DATABASE_URL`, um `AUTH_SECRET` aleatório com pelo menos 32 caracteres, `APP_URL` com a URL HTTPS pública e as variáveis `SMTP_*`/`MAIL_FROM` do serviço de e-mail. Sem um provedor SMTP configurado, a aplicação não cria convites.
3. Crie o banco PostgreSQL informado em `DATABASE_URL` (o exemplo utiliza `erp_servicos`).
4. Aplique o schema e as políticas RLS:

   ```powershell
   npm run db:migrate
   ```

5. (Opcional) Antes de semear, defina `BOOTSTRAP_ADMIN_EMAIL` e `BOOTSTRAP_ADMIN_PASSWORD` (mínimo 12 caracteres) para criar o primeiro superadministrador. Se essa conta já existir como superadministrador, o seed atualiza sua senha, reativa-a e encerra suas sessões anteriores. O seed também cria os planos iniciais:

   ```powershell
   npm run db:seed
   ```

6. Inicie o servidor:

   ```powershell
   npm run dev
   ```

Abra `http://localhost:3000`. As variáveis de bootstrap são usadas somente pelo seed; não as mantenha em arquivos versionados.

Antes de publicar o código, revise os arquivos a serem enviados. Credenciais, `.env`, dados de clientes, planilhas e backups não devem ser incluídos no repositório; as migrações em `prisma/migrations` devem ser mantidas.

Para acessar o servidor de desenvolvimento por outro computador na mesma rede, use `http://IP-DO-SERVIDOR:3000` e permita a porta 3000 no firewall. Os endereços IPv4 das interfaces locais são autorizados automaticamente para os recursos de desenvolvimento; reinicie o servidor se o IP mudar. O acesso HTTP não criptografa a senha: use apenas uma rede confiável e configure HTTPS para uso permanente.

Para uso local sem compilar cada tela durante a navegação, gere a versão otimizada com `npm run build` e inicie com `npm run start` ou `balcaopro.bat`. Execute `npm run build` novamente após alterar o código e reinicie o servidor. Para desenvolvimento com atualização automática, continue usando `npm run dev`. Para acesso permanente pela rede, configure HTTPS.

## O que já está disponível

- Login por e-mail e senha com hash bcrypt e papéis de superadministrador/usuário de empresa.
- Painel master para cadastrar e editar empresas, plano e primeiro usuário administrador. Empresas sem dados operacionais ou mensalidades podem ser excluídas; seus vínculos de acesso são removidos, mas os usuários permanecem cadastrados. O e-mail de contato da empresa é independente do e-mail de acesso.
- O superadministrador ativo `admin@bp.com` pode editar no painel master o título, a descrição, o texto e o destino do cartão exibido a todas as empresas. O destino deve ser um caminho interno ou uma URL HTTP(S).
- O superadministrador pode bloquear ou desbloquear manualmente o acesso de uma empresa sem alterar seus dados ou sua assinatura. O desbloqueio manual não libera assinaturas bloqueadas ou canceladas.
- Isolamento por empresa com PostgreSQL RLS e contexto transacional verificado contra o vínculo do usuário.
- Troca segura de empresa ativa para usuários vinculados a mais de uma empresa.
- Em **Cadastro → Usuários**, o administrador da empresa convida novos usuários ou contas existentes pelo e-mail, altera perfis e ativa ou desativa o vínculo, respeitando o limite do plano. O acesso é concedido somente após o destinatário abrir o convite de uso único, válido por 72 horas; contas novas definem a própria senha e contas existentes confirmam a vinculação autenticadas. O token enviado é armazenado apenas como hash no banco. Não é possível remover o próprio perfil de administrador ou desativar o próprio vínculo.
- Os perfis definem as áreas acessíveis: administrador e gerente acessam todas; atendimento acessa ordens e cadastros operacionais; técnico consulta ordens; financeiro acessa o módulo financeiro. Todos podem acessar Estabelecimento e alterar a própria senha. A entrega de OS continua gerando a cobrança automaticamente, e informações necessárias à ordem ou à cobrança permanecem disponíveis nas respectivas telas.
- Em **Estabelecimento**, o administrador da empresa altera nome fantasia, contato e endereço; razão social, CNPJ, IE e IM são alterados apenas pelo superadministrador. Cada usuário pode trocar sua própria senha informando a senha atual; a nova senha exige 12 caracteres e até 72 bytes, e a alteração encerra as sessões anteriores.
- No cadastro do estabelecimento, o administrador pode enviar ou remover a logo da empresa (PNG ou JPEG, até 512 KB). A imagem é armazenada no banco e exibida no cadastro e na impressão A4 da ordem de serviço. O histórico do equipamento exibe a logo nos formatos A4 e térmico.
- Cadastro, edição e exclusão de clientes, peças e serviços; cadastros vinculados a operações devem ser desativados em vez de excluídos.
- Para autopeças/oficinas e empresas mistas, cadastro de múltiplos veículos por cliente, com placa única por empresa, edição, troca de proprietário e exclusão quando não houver ordens ou orçamentos vinculados. A troca preserva o cliente registrado nas operações anteriores.
- Para assistência técnica e empresas mistas, catálogo de equipamentos com descrição, marca e modelo, selecionável ao registrar série ou IMEI na OS; a marca é preenchida automaticamente. Os dados ficam registrados no equipamento do cliente, independentemente de futuras alterações no catálogo.
- Na ordem de serviço, a busca de modelos aceita qualquer parte da descrição, modelo ou marca; selecione o resultado na lista.
- O administrador da empresa pode convidar técnicos por e-mail, respeitando os limites de usuários ativos e convites pendentes do plano, e ativar ou desativar seu acesso à empresa. Técnicos podem consultar ordens após confirmar o convite e criar ou autenticar sua própria conta.
- A listagem de ordens pode ser filtrada por busca e status e impressa em A4 paisagem, preservando os mesmos filtros aplicados na tela.
- Consulta de CNPJ pela BrasilAPI: selecione pessoa jurídica e informe 14 dígitos para consultar automaticamente; o botão **Consultar CNPJ** permite tentar novamente ou consultar o CNPJ já cadastrado. O CNPJ é enviado ao serviço para preencher dados cadastrais e endereço. Revise as informações antes de salvar.
- A consulta de CEP envia o CEP à BrasilAPI e preenche logradouro, bairro, cidade e UF; número e complemento devem ser conferidos. É possível repetir a consulta ou preencher manualmente.
- Veículos recebem um código numérico sequencial por empresa ao salvar, sem reutilização após exclusão. Marca e modelo podem ser consultados no catálogo FIPE da Parallelum, que recebe apenas o tipo de veículo e o código da marca; o serviço possui limite diário e permite preenchimento manual quando indisponível. O catálogo pode incluir a versão no nome do modelo.
- Financeiro com categorias de receita/despesa, contas financeiras, lançamentos a pagar/receber, baixas parciais e fluxo de caixa realizado e previsto. Lançamentos com baixas não podem ser editados ou cancelados.
- Ordens de serviço permitem registrar cliente, veículo ou equipamento, técnico, checklist, serviços e peças. A conclusão baixa as peças, permitindo saldo negativo; o cancelamento estorna o estoque. Na entrega, uma OS com valor positivo gera uma conta a receber e a maior garantia dos serviços é aplicada. Se uma OS entregue for cancelada, sua cobrança automática é cancelada, mas pagamentos permanecem no caixa e eventual devolução exige lançamento manual. Administradores, gerentes e atendentes podem alterar ordens; técnicos podem consultá-las.
- Na ordem de serviço, o campo CNPJ/CPF permite localizar o cliente pelo documento completo ou por parte dos números; o cadastro do cliente não é alterado.
- O andamento da OS inclui **Aguardando faturamento** como etapa operacional. Uma OS concluída pode ser marcada como **Aguardando retirada** antes da entrega; esse status não altera estoque, cobrança ou garantia, e também é possível entregar diretamente uma OS concluída.
- A OS permite registrar patrimônio, NF do cliente, de remessa, retorno e serviço, e número de fatura. Esses campos podem ser atualizados por administradores, gerentes e atendentes mesmo após conclusão ou entrega, mas não após cancelamento; não são incluídos na impressão.
- Em uma OS salva, **Ordem de serviço** abre a prévia para impressão em A4 ou cupom térmico de 80 mm. O cabeçalho usa CNPJ, inscrição estadual, endereço, telefone e WhatsApp cadastrados na empresa; campos ausentes aparecem como não informados. No formato A4, a logo cadastrada também é exibida. Selecione a impressora e o tamanho de papel correspondentes na janela do navegador; o relatório usa os dados salvos.
- Em ordens de assistência técnica, **Etiqueta do equipamento** imprime uma etiqueta de 50 × 30 mm com número e data da OS, cliente, telefones e série. Configure o papel de 50 mm de largura por 30 mm de altura no navegador e no driver, em paisagem, escala de 100% e sem margens ou cabeçalhos. Em caso de deslocamento ou corte, confira o tamanho do papel e calibre a impressora.
- O botão **Recibo de entrega** permite imprimir o recibo em A4 ou cupom térmico de 80 mm após registrar a entrega de uma ordem com equipamento cadastrado. O cabeçalho usa os mesmos dados da ordem de serviço. Selecione o papel correspondente e desative os cabeçalhos e rodapés na janela de impressão.
- Saldo inicial de produtos definido somente no cadastro; a edição não altera o estoque.
- Validação de assinatura e tela de bloqueio com link de pagamento quando disponível.
- Modelagem Prisma das entidades operacionais, revenda e autenticação.

## Próximas etapas

O documento de requisitos termina no início da regra de baixa de estoque. A movimentação vinculada à OS segue as regras definidas para conclusão e cancelamento; movimentações avulsas e PDV ainda não possuem ações de escrita. O financeiro ainda não oferece estorno de baixas, parcelamento automático nem conciliação bancária. Orçamentos, armazenamento de senhas de aparelhos, gateways/webhooks e a rotina recorrente de cobrança ainda não foram implementados.

Após atualizar o código, faça backup do banco, aplique as migrações com `npm run db:deploy` e regenere o cliente com `npm run db:generate` antes de iniciar o aplicativo. A migração de pagamentos preserva lançamentos anteriormente marcados como pagos e exige que possuam data de pagamento e valor positivo.

## Railway

Configure `DATABASE_URL`, `AUTH_URL` (ou `APP_URL`), `AUTH_SECRET`, `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` e as variáveis SMTP no serviço. `AUTH_URL`/`APP_URL` deve ser uma URL HTTPS sem caminho. Use um papel PostgreSQL sem `BYPASSRLS` para a aplicação e um papel administrativo separado para executar `npm run db:deploy` como etapa de release.

Após restaurar dados, confirme que o serviço da aplicação usa o `DATABASE_URL` do banco restaurado. Para reparar o acesso ao painel master nesse banco, defina temporariamente `BOOTSTRAP_ADMIN_EMAIL` e `BOOTSTRAP_ADMIN_PASSWORD` no serviço e execute `npm run db:seed` uma vez. O comando também atualiza a senha de um superadministrador existente, portanto remova essas duas variáveis após o acesso ser confirmado.

## Comandos

- `npm run lint` — ESLint
- `npm test` — testes dos cálculos financeiros (no Node.js 22.13 utiliza o modo experimental de execução de TypeScript)
- `npm run db:generate` — gerar cliente Prisma
- `npm run db:migrate` — migração de desenvolvimento
- `npm run db:deploy` — aplicar migrações em ambiente de deploy
- `npm run db:seed` — criar planos e, opcionalmente, o superadministrador inicial
