# PlanMilT — referência detalhada (pt-br)

Para uma apresentação resumida da versão 2.0, consulte o [README](README.md).

**PlanMilT** é uma aplicação web projetada para auxiliar no planejamento de operações militares no nível tático. Esta aplicação foi desenvolvida pelo Capitão de Comunicações Barbosa Oliveira durante o Curso de Aperfeiçoamento de Oficiais da Escola de Aperfeiçoamento de Oficiais, com o objetivo de apoiar o ensino do planejamento de operações militares no nível tático.

## Descrição

O PlanMilT utiliza a biblioteca **Leaflet** e ferramentas de **Sistema de Informação Geográfica (SIG)** para oferecer funcionalidades interativas, como:

- Criação de desenhos no mapa (linhas, polígonos, círculos e marcadores);
- Polígonos, retângulos e círculos oferecem preenchimento sólido, em X, diagonal ou pontos. Os pontos são apenas um estilo visual, sem significado doutrinário atribuído pelo aplicativo: consulte a medida específica na APP-6 antes de usá-los como simbologia militar. Ao cancelar o seletor, o desenho mantém seu estilo inicial;
- O último estado do mapa é guardado automaticamente no IndexedDB deste navegador e recuperado ao abrir o aplicativo: desenhos editáveis, coberturas, sugestões, camadas presentes e sua visibilidade, imagens carregadas e enquadramento. As alterações são agrupadas por aproximadamente meio segundo; o armazenamento pode ser limitado ou apagado pelo navegador, portanto continue salvando planejamentos no servidor. Se houver erro ou falta de espaço, um aviso é exibido e a cópia anterior não é substituída. Se o mapa for alterado antes da recuperação, um aviso aparece por cinco segundos e o rascunho anterior permanece preservado; salve o trabalho atual no servidor e recarregue para recuperá-lo. O estado local é separado por instalação; em abas simultâneas prevalece a última gravação. Links compartilhados adicionam suas camadas ao rascunho restaurado;
- No primeiro salvamento manual após abrir ou recarregar a página, é possível habilitar o salvamento automático no servidor. Enquanto estiver ativo, o botão de salvar fica verde. O aplicativo verifica alterações no conteúdo do planejamento (desenhos e coberturas) a cada 15 segundos e as envia ao identificador do último salvamento manual; camadas e imagens externas não fazem parte desse envio. A opção dura até recarregar a página. O salvamento é pausado ao carregar outro planejamento para edição, ao cancelar a confirmação de planejamento vazio ou quando ocorre uma falha; salve manualmente para retomá-lo. Como não há controle de conflito no servidor, alterações no mesmo planejamento feitas em outra aba ou dispositivo podem ser sobrescritas;
- A recuperação inclui cópias locais das imagens já autorizadas, inclusive protegidas por senha, sem guardar senha ou token. Essas cópias e os desenhos ficam acessíveis a quem usar o mesmo perfil do navegador, inclusive após alteração da senha no servidor; remova as camadas ou limpe os dados do site em computadores compartilhados. Camadas WMS são novamente consultadas no serviço remoto; URLs que contenham credenciais não são guardadas e impedem a atualização do rascunho até a camada ser removida;
- Inclusão de gráficos táticos doutrinários (FM 1-02.2 / APP-06) com apoio da biblioteca `@zaes/tactical-graphics`, preservando as ferramentas nativas do Leaflet Draw; limites permitem escolher de 1 a 100 símbolos igualmente espaçados e editar seus nomes, escalão e quantidade clicando na linha. Para aproveitar uma linha desenhada à mão livre ou pela ferramenta de linha, selecione “Limite” no menu de estilo e configure o limite; ao cancelar a configuração, a linha é mantida. Em zooms afastados, símbolos próximos podem se sobrepor e as lacunas podem se unir;
- O seletor destaca até dez gráficos táticos mais criados neste navegador. O catálogo de camadas abre com até 50 camadas WMS adicionadas recentemente; escolha uma categoria para ver as recomendações ou pesquise no catálogo. Sem histórico, mostra as recomendações. Esses históricos ficam no `localStorage`, isolados por caminho de instalação, e podem ser apagados ao limpar os dados do navegador; não incluem desenhos nem URLs de serviços;
- Em “Limites”, selecione “Ponto de coordenação”, clique no centro e arraste como ao desenhar um círculo. O diâmetro pode variar de 1 a 100.000 m e a cor é a selecionada para desenho.
- Na exportação KMZ, limites, gráficos táticos, linhas tracejadas ou pontilhadas e áreas com preenchimento em X, diagonal ou pontos são imagens PNG transparentes georreferenciadas, inclusive fora da área visível. Linhas e áreas sólidas permanecem vetoriais, preservando a cor, a opacidade e os furos das áreas. Textos formatados continuam exportados como rótulos KML simples; sua formatação não é preservada. As imagens mantêm a escala do zoom de exportação e podem perder nitidez quando ampliadas; ao reimportar, são imagens não editáveis. Para limitar memória, a exportação admite até 64 × 1024² pixels rasterizados no total: caso exceda, afaste o zoom e tente novamente. Desenhos rasterizados que cruzam o antimeridiano ou se aproximam dos limites de ±85° são recusados;
- Importação e exportação de arquivos no formato **KMZ**;
- Edição de textos diretamente no mapa;
- Medições de áreas e distâncias;
- Personalização de camadas e ícones;
- Ferramentas de busca geoespacial.

O banco de dados utilizado é o **SQLite3**, armazenado no arquivo `bd.db` na raiz do projeto.

## Tecnologias Utilizadas

A aplicação é construída com as seguintes tecnologias e bibliotecas:

- **HTML5**
- **CSS3**
- **JavaScript**
- **Leaflet**
- **Leaflet Draw**
- **Leaflet Geocoder**
- **SweetAlert2**
- **Chart.js**
- **Tinymce**
- **HTML2Canvas**
- **SQLite3**
- **@zaes/tactical-graphics** (bundle local em `js/library/tactical-graphics.min.js`)

## Instalação

### Pré-requisitos

- Servidor WAMP ou LAMP com Apache e PHP 8.3 ou superior.
- Extensões PHP PDO SQLite (`pdo_sqlite`), cURL (`curl`) e zlib habilitadas.
- Módulos Apache `mod_rewrite` e autorização para regras `.htaccess` (`AllowOverride All`, ou as permissões equivalentes para `FileInfo`, `AuthConfig` e `Options`).
- Permissão de leitura e escrita no arquivo `bd.db` e em seu diretório para o usuário do Apache.
- Permissão de escrita em `SRTM3/` para receber arquivos de elevação.

### Instalação no WAMP ou LAMP

1. Copie ou clone todos os arquivos do projeto para um diretório publicado pelo Apache, por exemplo `www/PlanMilT` no WAMP ou `htdocs/PlanMilT` no XAMPP.
2. No `php.ini` usado pelo Apache, habilite `pdo_sqlite`, `curl` e zlib quando necessário. Reinicie o Apache depois de alterar a configuração.
3. Habilite o módulo Apache `mod_rewrite` e permita as diretivas necessárias do `.htaccess` no VirtualHost ou na configuração do servidor.
4. Garanta que o usuário do Apache possa ler os arquivos do projeto e gravar em `bd.db`, no diretório que contém esse banco e em `SRTM3/`.
5. Acesse `http://localhost/PlanMilT/` ou o endereço configurado no servidor.

O frontend salva e carrega desenhos pelos endpoints relativos à própria instalação, inclusive em subdiretórios. Se uma versão anterior acessava os endpoints da raiz e outro banco, os dados antigos não são copiados automaticamente: identifique e faça backup dos bancos antes de atualizar. `PLANMILT_DB_PATH` configura o banco de todos os serviços PHP da instalação; verifique os efeitos sobre os demais dados antes de alterá-lo.

Para descoberta por buscadores com a aplicação em `https://aescoladatatica.fun/PlanMilT/`, configure na **raiz do domínio** um `/robots.txt` com as seguintes diretivas (mescle-as ao arquivo existente, se houver):

```text
User-agent: *
Disallow: /PlanMilT/admin.php
Disallow: /PlanMilT/php/
Sitemap: https://aescoladatatica.fun/PlanMilT/sitemap.xml
```

O arquivo em `/PlanMilT/robots.txt` não substitui o da raiz para robôs. Para descoberta MCP, publique também na raiz `/.well-known/mcp/server-card.json`, servindo o conteúdo de `/PlanMilT/.well-known/mcp/server-card.json` e mantendo-o atualizado. A aplicação não altera arquivos fora de seu diretório. Outras instalações devem configurar `PLANMILT_PUBLIC_URL` com a URL pública completa, incluindo o subdiretório.

Para uma cópia consistente do SQLite, use sua ferramenta de backup ou pare os acessos ao banco antes de copiá-lo. Confirme que o Apache bloqueia por HTTP o banco e seus arquivos auxiliares `-journal`, `-wal` e `-shm`.

Antes de atualizar uma instalação existente, faça uma cópia de segurança de `bd.db`. Na primeira conexão ao banco após a atualização, o PlanMilT aplica migrações versionadas que renomeiam tabelas e colunas para inglês, adicionam timestamps, inicializam a conta administrativa e criam as preferências do mapa, preservando os registros existentes. Se encontrar chaves duplicadas que impeçam os índices únicos, a migração falha sem apagar registros; corrija o conflito manualmente após backup e tente novamente.

O painel fica em `http://localhost/PlanMilT/admin.php`. Na primeira instalação, a senha temporária é `12345678`, armazenada no SQLite somente como hash. A exigência de troca inicial está temporariamente desativada em `php/endpoints/admin.php`, mas o painel ainda permite alterá-la. Como a senha inicial é conhecida, troque-a logo no primeiro acesso. O mapa abre por padrão no zoom 12 e centro `-21.5699, -51.2457`, com somente Google Satellite selecionada. No painel, o administrador pode marcar ou desmarcar as demais camadas-base para controlar quais iniciam visíveis. As listas administrativas permitem pesquisa por texto, campo e correspondência parcial ou exata. Em arquivos de elevação, é possível pesquisar tiles e enviar até dez arquivos HGT SRTM1/SRTM3 por vez (até 120 MiB no total); arquivos existentes não são substituídos e arquivos inválidos são rejeitados. Para uploads, configure o PHP do Apache com `upload_max_filesize` de pelo menos 25 MiB, `post_max_size` de pelo menos 128 MiB e `max_file_uploads` de pelo menos 10. O painel também permite administrar serviços SIG, classificação de camadas WMS, desenhos, metadados de temas, sequências de tarefas e tiles em `SRTM3/`. A remoção de tiles afeta os perfis de elevação da região e não pode ser desfeita. Não mostra hashes de senhas nem o conteúdo binário das imagens; criação de imagens continua no editor de temas. Faça backup do banco antes de exclusões importantes.

Em “Configurações do mapa”, o administrador pode ativar ou desativar o Google Tradutor e limitar os idiomas oferecidos; sem idiomas marcados, são oferecidos todos os idiomas disponíveis no serviço. Por compatibilidade, o tradutor começa ativado e a página permanece em português até o usuário escolher outro idioma. A configuração é verificada ao retornar à aba ou reconectar; os controles ficam ocultos até a confirmação. Quando ativado, o navegador carrega código do Google e, ao traduzir, conteúdo da página pode ser enviado ao serviço; não use a tradução para conteúdo sensível. Quando desativado, o PlanMilT não inicia o script do tradutor nem mostra seus controles no mapa ou no editor de temas; um script já carregado permanece na página até recarregá-la.

Para popular o catálogo de camadas na instalação, execute na raiz do projeto `php tools/catalog-wms-layers.php` e depois `php tools/import-wms-layer-catalog.php`. A primeira etapa consulta os WMS e grava o CSV em `storage/`; a segunda aplica as migrações pendentes e importa o snapshot para `bd.db`. Faça backup antes da primeira importação. Atualizações futuras do catálogo são manuais e mantêm revisões já marcadas como concluídas.

Não há um arquivo de configuração PHP específico do projeto: ajuste os limites de upload e execução no `php.ini` ativo do servidor conforme a necessidade e reinicie o Apache. Falhas das requisições da aplicação são exibidas no console do navegador; erros internos do PHP permanecem sujeitos à configuração de diagnóstico do servidor.

## Funcionalidades

### Interface do Usuário
- **Boas-vindas e ajuda:** Na abertura, a tela inicial apresenta um roteiro para começar, uma dica aleatória e até dez planejamentos salvos ou carregados neste navegador, com acesso direto ao carregamento em edição ou como camada. A opção “Aparecer mensagem de boas-vindas ao abrir” pode ser alterada na própria tela ou em Ajuda. O botão de ajuda abre um guia com ícones e assuntos selecionáveis, incluindo mapa, desenhos, salvamento, rádio, tarefas, 3D, offline e cuidados com dados; também permite reabrir as boas-vindas e os recentes. A lista e a preferência ficam no `localStorage` desta instalação, sem senhas nem cópias dos desenhos, e podem ser apagadas ao limpar os dados do navegador. Links compartilhados são processados antes da tela inicial; ela não interrompe um diálogo já aberto.
- **Mapa:** Ocupa a área disponível da janela, sem ocultar as barras do navegador. Use o ícone de olho na barra de ferramentas para ocultar ou mostrar os controles; em telas pequenas eles começam ocultos, mas o ícone permanece disponível. Os ícones dos controles diminuem progressivamente conforme a largura da tela.
- **Sugestões de desenvolvimento:** Use o ícone de mensagem na barra do mapa para enviar ideias ao administrador desta instalação e consultar a situação e a resposta no mesmo navegador. É possível editar enquanto estiverem aguardando análise; após marcadas como Ciente, Em implementação ou Implementado, ficam bloqueadas para edição. Uma chave de acesso é guardada no `localStorage`, isolada pelo caminho da instalação; limpar os dados do navegador impede recuperar as sugestões. Outros usuários do mesmo perfil de navegador podem acessá-las. Em falha de envio, o rascunho fica localmente para reenvio sem duplicação; evite envios simultâneos em várias abas. Não inclua dados pessoais ou sensíveis. Use HTTPS para proteger a chave e as mensagens em trânsito. O administrador acompanha e responde pelo painel administrativo; não há notificação automática nem envio a outras instalações. O endpoint limita novos envios por endereço, mas instalações públicas ainda precisam de proteção contra abuso no servidor.
- **Visualizador 3D:** Use o ícone de cubo ao lado de Ajuda para abrir a visualização integrada somente leitura e “Voltar ao mapa” para retornar à edição. Escolha OpenTopoMap (padrão) ou BDGEx - CTM50: desenhos, ícones, sugestões de planejamento e coberturas de rádio visíveis são incorporados à imagem da camada-base sobre o relevo SRTM. Outras imagens e camadas não são incluídas; ícones externos a outro domínio não são suportados. Ative as camadas desejadas no mapa 2D antes de abrir ou atualizar o 3D. Arraste para orbitar, arraste com o botão do meio para deslocar e use a roda para aproximar; no touch, use um dedo para orbitar e dois dedos para deslocar ou pinçar. O exagero vertical vai de 1× a 10× (padrão 5×). O zoom da camada usa os cinco níveis dos pacotes offline (8, 10, 12, 14 e 15), iniciando pelo nível mais próximo do zoom 2D. A imagem final continua limitada a 2048 pixels por lado; acima de 256 tiles, confirme o carregamento. Fechar o 3D ou atualizar cancela capturas em andamento. “Atualizar” usa novamente o enquadramento do mapa 2D. O terreno limita-se a uma área de até 5° por eixo. Online, tiles SRTM ausentes seguem o fluxo de elevação existente; offline, as grades SRTM do pacote são lidas localmente e amostras ausentes são interpoladas. Para usar sem internet, crie online um pacote contendo a camada, região, faixa de zoom e a opção Elevação SRTM. O visualizador offline não consulta endpoints PHP; tiles da textura precisam permitir CORS, e pacotes sem grades de elevação podem ser preparados online. Falhas são exibidas no visualizador.
- Em telas pequenas, os controles 3D ocupam no máximo duas linhas e usam ícones com dicas acessíveis; a atribuição permanece visível acima da barra.
- Os pacotes com elevação SRTM são preparados automaticamente ao iniciar online, ao reconectar ou ao abrir o gerenciador: o servidor tenta obter HGT ausentes e o navegador guarda grades 3D e arquivos integrais para rádio, sem baixar novamente o mapa. A lista informa se houver dados pendentes após a tentativa. Cada HGT ocupa aproximadamente 2,8 MiB (SRTM3) ou 25 MiB (SRTM1) no navegador, sujeito à quota e ao despejo do navegador. O acesso HTTP direto a `SRTM3/` não é necessário: a transferência usa o endpoint same-origin de elevação.
- Na lista de pacotes, o ícone de mira centraliza o mapa na área baixada, usando o maior zoom do pacote. Para o 3D, enquadre uma área com tiles disponíveis; para a cobertura de rádio, tanto a antena quanto seu raio de análise precisam de HGT armazenados para toda a região alcançada.
- Ao abrir o gerenciador de pacotes, a área inicial corresponde ao enquadramento atual do mapa. Um retângulo desenhado continua selecionado enquanto o gerenciador é reaberto para concluir aquela operação.
- **Dados do ponto:** Clique com o botão direito no mapa ou mantenha o toque pressionado no celular para consultar coordenadas WGS84 em graus decimais, graus/minutos/segundos e UTM, além da elevação dos arquivos SRTM locais. A opção Street View abre o Google Maps em outra aba e envia a coordenada selecionada ao Google; a disponibilidade de imagens depende da cobertura do serviço.
- **Meteorologia:** O botão ao lado da predição de rádio consulta diretamente as condições estimadas e a previsão de sete dias (incluindo hoje) para o centro atual do mapa. Ao acioná-lo, as coordenadas são enviadas à [Open-Meteo](https://open-meteo.com/); não use a função para localizações sensíveis. Os dados são estimativas de modelos, não medições locais, e podem falhar ou divergir das condições reais. A função requer internet, fica desabilitada offline e não guarda a previsão. A API gratuita é limitada a uso não comercial e sujeita a limites de requisições; consulte os [termos](https://open-meteo.com/en/terms) e a [licença dos dados](https://open-meteo.com/en/licence).
- **Arquivos de elevação:** Quando faltar um tile, a aplicação tenta baixá-lo automaticamente da [Mapzen Terrain Tiles na AWS](https://registry.opendata.aws/terrain-tiles/); se falhar, oferece upload manual. A consulta revela ao provedor a região aproximada do tile (1° × 1°). O serviço combina SRTM e outras fontes, com [atribuições e licenças específicas](https://github.com/tilezen/joerd/blob/master/docs/attribution.md); não é exclusivamente uma base da NASA. A grade de 30 m é subamostrada para 90 m, sem substituir arquivos existentes. O download requer acesso HTTPS externo, cURL, zlib e escrita em `SRTM3/`; é limitado a 32 tiles por operação e a 1 GiB de arquivos HGT no diretório. A função é acessível a todos os usuários da aplicação.
- **Operação offline:** Após um primeiro acesso completo pela mesma URL em navegador compatível, o PlanMilT registra automaticamente um Service Worker e mantém localmente o shell da aplicação, incluindo o visualizador 3D e seus recursos estáticos. Assim, uma nova abertura ou atualização continua carregando sem conexão com o servidor. Durante a perda de conexão, a barra exibe “Modo offline” e desabilita salvar/carregar no servidor, compartilhar, adicionar camadas, sugestões, planejamento por tarefas e salvamento de temas; importação, exportação local, desenho e geolocalização continuam disponíveis. A predição manual de rádio e visada ótica funciona offline com os HGT integrais da área guardados no pacote; arquivos ou pontos sem dados causam erro, sem usar a grade simplificada do 3D. O botão 3D permanece disponível com um pacote que contenha tiles CORS legíveis e grades SRTM em cache, sem depender de endpoints PHP durante a desconexão. Prepare online a elevação dos pacotes existentes pelo gerenciador. Abra a página online pelo menos uma vez e aguarde a conclusão do carregamento antes de testar offline. Service Workers exigem HTTPS, exceto ao usar `localhost`.
- No visualizador 3D, o modo offline aparece como um ícone de Wi-Fi na barra de controles, com descrição acessível, sem cobrir avisos de elevação. Após atualizar a aplicação, abra-a online uma vez para o Service Worker atualizar o shell em cache.
- Ao iniciar offline, as configurações iniciais do servidor não são consultadas. Ao reconectar, o tradutor é revalidado automaticamente; para aplicar as configurações iniciais do mapa, recarregue a página.
- Os diagnósticos da aplicação aparecem por padrão no nível Informações do console, sem URLs ou coordenadas. Use `PlanMilT.debugLogger.disable()` para desativá-los ou `PlanMilT.debugLogger.enable()` para reativá-los; a preferência não persiste após recarregar.
- **Pacotes de mapas offline:** O ícone de mapa marcado na barra inferior abre o gerenciador de áreas offline. Escolha a tela atual ou desenhe um retângulo, selecione as camadas de tiles autorizadas pelo provedor — como OpenTopoMap, BDGEx - CTM50, WMS adicionadas e “Sentinel-2 Cloudless 2024 (EOX)” —, escolha desde “Visão ampla” até “Detalhes máximos” entre cinco níveis padronizados (8, 10, 12, 14 e 15) e inclua opcionalmente os tiles SRTM; também é possível criar um pacote apenas de SRTM. A camada de satélite é uma opção exclusiva do gerenciador offline: não aparece no controle da página inicial e não é exibida no mapa online. Trata-se de um mosaico Copernicus Sentinel-2 distribuído pela [EOX](https://cloudless.eox.at/) por HTTPS e CORS e, sob a licença não comercial vigente, exige atribuição e não pode ser usada comercialmente sem licença da EOX. O PlanMilT não cria nem consulta um diretório local de imagens: os tiles EOX selecionados são baixados diretamente para o Cache Storage do navegador ao criar o pacote. Ao ficar offline, as camadas continuam selecionáveis para preservar o desempenho durante zoom; cabe ao usuário escolher uma fonte cujo pacote tenha sido baixado para a região e os níveis de detalhe desejados. Fontes disponíveis apenas para uso offline, como Sentinel-2, são inseridas automaticamente no controle de camadas quando seu pacote está presente. Google Satellite, Quadrículas - UTM e Sugestão de Planejamento não aparecem no conteúdo do pacote; a Google não permite download ou armazenamento local de suas imagens. Serviços HTTP ficam indisponíveis em instalações HTTPS. Os HGT permanecem em `SRTM3/`. Um pacote admite 10.000 tiles de mapa e 32 tiles SRTM; acima de 256 tiles há confirmação. Esses valores são limites do PlanMilT, não uma garantia de espaço: cada navegador impõe quota por origem e pode remover dados sob pressão de disco ou na navegação privativa. Consulte a [documentação de quotas e despejo](https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria). A lista permite excluir os tiles sem apagar o SRTM; proteja o perfil do navegador quando a área for sensível.
- **Predição de cobertura:** Em “Predição de Enlace”, escolha a resolução angular: Pequena (Rápida), com 72 radiais; Média (Padrão), com 180; ou Alta (Lenta), com 360. A opção aplica-se à área de cobertura RF e ótica, não ao enlace ponto a ponto. A análise mostra o andamento das radiais e uma estimativa do tempo dessa etapa. A consulta inicial de elevação e a exibição final não possuem estimativa de duração.
- **Limpar Simulações Anteriores:** No formulário de predição, o botão limpa as coberturas RF e óticas da camada “Coberturas de rádio”, inclusive as restauradas ou carregadas para edição, e as simulações geradas na página atual. Marcadores e enlaces recuperados de sessões anteriores permanecem nos desenhos, pois não são identificados como simulações; remova-os pela ferramenta de edição. Camadas compartilhadas não são alteradas.
- **Salvamento de coberturas:** Novas predições manuais são desenhadas diretamente em PNG transparente georreferenciado e salvas com o planejamento; o KMZ inclui a imagem automaticamente, independentemente da captura opcional do mapa. Clique em uma nova cobertura RF para consultar a potência recebida aproximada em dBm da amostra mais próxima. As amostras são salvas com o planejamento e compartilhadas com ele, mas não são incluídas no KMZ. Imagens RF antigas não contêm os valores: para consultá-los, refaça a predição. No modo ótico, o popup mantém a resolução radial. A cor RF representa a margem sobre a sensibilidade. Coberturas antigas em polígonos permanecem compatíveis e não são convertidas. São usados até 200 passos por radial: com 72, 180 ou 360 radiais, o máximo é, respectivamente, 14.472, 36.180 ou 72.360 pontos, incluindo os centros. Em 100 km, o espaçamento ao longo de cada radial é de 500 m para todas as opções; a escolha aumenta a precisão angular, não a precisão ao longo das radiais. A resolução adaptativa reduz o custo, mas pode omitir detalhes do relevo; a imagem tem 1024 × 1024 pixels. Áreas que cruzem o antimeridiano ou ultrapassem 85° de latitude são recusadas. Muitas imagens ainda podem ultrapassar `post_max_size` ou outros limites do servidor.
- **Penetração/Difração:** Na cobertura RF e na sugestão de repetidoras, escolha Alta (Otimista), Média (Equilibrada) ou Baixa (Pessimista); sequências antigas usam Média. O mesmo cenário é usado nos contornos e na validação dos enlaces das repetidoras. A visada ótica continua independente dessa escolha.

  O modelo RF é uma aproximação terrestre, não calibrada: combina perda em espaço livre com difração pelo obstáculo dominante (aproximação de gume de faca) e uma perda ambiental fixa. As faixas são HF (3 a <30 MHz), VHF (30 a <300 MHz), UHF (300 a <3.000 MHz) e SHF (3.000 a <30.000 MHz). A perda ambiental básica para Alta/Média/Baixa é 2/6/12 dB, multiplicada respectivamente por 0,5/0,75/1/1,3 nas quatro faixas; a perda de difração é multiplicada por 0,7/1/1,3 conforme o cenário. Não são modeladas propagação ionosférica ou onda de superfície em HF, edificações, vegetação, clima ou múltiplos obstáculos. O resultado não garante cobertura real e deve ser validado em campo; a ferramenta geométrica de cobertura por raio não é uma análise RF.
- **Desenho:** Adicione polígonos, linhas, círculos e marcadores diretamente no mapa.
- **Selecionar ícone:** Na ferramenta “Adicionar ícone ou texto”, marque o ponto, escolha “Ícone” e selecione ou crie o ícone. O último ícone selecionado pode ser reutilizado durante a página; cancelar não adiciona marcador. Os ícones existentes estão divididos em Amigo e Inimigo e, em cada grupo, por Infantaria, Cavalaria, Artilharia, Engenharia, Logística, Comunicações e Aviação. Ícones ainda não classificados aparecem ao abrir sua afiliação; os ícones de C2 aparecem em Comunicações como grupo comum, sem afiliação presumida. Os caminhos dos ícones e os planejamentos existentes não mudam.
- Os ícones criados usam a mesma escala visual dos ícones existentes equivalentes, sem reduzir a moldura para acomodar textos. Ícones já salvos mantêm suas dimensões originais.
- **Criar ícone:** No fluxo de inserção de marcador, escolha “Criar ícone” para escolher uma categoria e um ícone central ou exemplo doutrinário do Portal de Simbologia Militar e ajustar afiliação, escalão, situação e modificadores. Em “Amplificadores textuais”, informe opcionalmente designação, subordinação, informações adicionais, GDH, credibilidade, localização, altitude/profundidade e velocidade; o gerador posiciona os textos ao redor do símbolo conforme seu tipo. A busca ignora acentos. A biblioteca estática `PlanMilTSymbols`, carregada localmente, reúne renderização, catálogo e extensões brasileiras de SIDC e funciona sem internet. Após confirmar, o ícone é inserido no ponto marcado; os ícones existentes continuam disponíveis. A bandeja “Ícones gerados anteriormente”, no criador e no seletor de ícones, guarda automaticamente até 100 configurações distintas neste navegador, sem sincronização; as mais antigas saem da bandeja ao atingir o limite. Os modelos brasileiros salvos anteriormente também aparecem inicialmente, sem apagar os dados originais. Limpar os dados do navegador pode apagar a bandeja; excluir um item dela não remove símbolos do mapa. Clique em um ícone criado na camada de desenho para editá-lo. O planejamento salvo contém imagem e dados de edição; camadas compartilhadas exibem a imagem e o KMZ inclui PNGs posicionados. Ao importar KMZ, os símbolos são imagens não editáveis. A biblioteca adapta os arquivos compilados do [Portal de Simbologia Militar](https://simbologia.eb.mil.br/); consulte a licença em `js/library/planmilt-symbols/LICENSE-SIMBOLOGIA.txt` e a doutrina aplicável para validação.
  Em “Buscar tipo”, a pesquisa filtra a categoria e o catálogo selecionados; os resultados aparecem em ordem alfabética em “Tipo de símbolo”. Se o tipo atual não estiver entre eles, selecione um resultado ou limpe a busca antes de confirmar.
- **Gráficos táticos:** Use o botão “Gráfico tático” para abrir o seletor com busca, filtro por seção e uma prévia do símbolo escolhido, no padrão do catálogo de camadas. A designação é opcional e pode ser digitada no próprio seletor, abaixo de “Selecionado:”; durante o desenho, a simbologia e a designação acompanham os vértices e o cursor em uma prévia temporária. O catálogo mantém gráficos com simbologia própria, omite os símbolos simples indicados como substituíveis pelas ferramentas nativas e, nas medidas de coordenação do espaço aéreo, mantém somente “Corredor aéreo”.
- **Personalização:** Escolha cores, ícones e estilos para os elementos do mapa.
- **Administração:** Acesse `admin.php` para consultar e administrar registros selecionados do SQLite e alterar a senha administrativa. Troque a senha inicial conhecida na instalação.
- **Criador de tema:** No seletor “Carregar Imagem”, escolha “Criar tema” para começar ou use “Carregar tema” dentro do editor para editar um tema salvo. Temas protegidos exigem a senha atual; ao salvar, é possível manter o nome, renomear ou definir uma nova senha. Envie uma imagem ou solte o arquivo no mapa; arraste-a para posicionar, use os cantos para redimensionar/esticar e a alça superior para girar. Use “Mover mapa” ou os botões em “Controle do mapa” para navegar sem deslocar a imagem. “Redefinir ajustes” também restaura os controles de brilho e contraste.
- **Importação/Exportação:** Suporte para arquivos KMZ.
- **Edição:** Modifique textos e propriedades dos elementos existentes.
- **Impressão em escala:** O controle de impressão permite folhas A0, A1, A2, A3 ou A4, retrato ou paisagem e escala 1:N (ou o zoom atual). Todo o quadro visível é impresso em quantas folhas forem necessárias (até 24), com as camadas ativas, escala gráfica e rodapé numerado, para montar um mosaico físico: a primeira página traz a tabela de montagem e cada folha indica nas bordas e cantos qual folha colar ali. Cada folha mantém margem de 1 cm (marcações a pelo menos 4 mm do papel) para qualquer impressora; as quadrículas UTM ativas também são impressas (útil para localizar o mosaico) e o fundo sem camada colorida é branco; a folga entre as folhas é esperada e as margens são dobradas na colagem. A sobreposição opcional (0, 5 ou 10 mm; padrão 5 mm) repete uma faixa entre folhas vizinhas, marcada por linha tracejada vermelha, só para conferir o alinhamento. Textos opcionais (título, cabeçalho, linha extra de rodapé e data) só são impressos se preenchidos. A escala é exata na latitude do centro do mapa; na janela do navegador use o mesmo papel, escala 100 % e sem cabeçalhos/rodapés.

### Segurança
A aplicação usa armazenamento local SQLite. O armazenamento local, por si só, não substitui controles de acesso, backup e proteção contra alterações ou perdas.
O login do painel não altera os contratos de autenticação dos endpoints legados da aplicação. Antes de expor o PlanMilT à internet, revise a proteção de cada operação pública de escrita conforme o modo de publicação.

## Contribuições
Contribuições são bem-vindas! Sinta-se à vontade para abrir uma issue ou enviar um pull request no repositório.

### Testes de desenvolvimento
Para atualizar o bundle local da biblioteca de gráficos táticos, execute `npm install` e depois `npm run build:tactical-graphics`. O comando `npm run build:brazilian-symbols` reconstrói o adaptador e o catálogo compacto de ícones a partir das fontes de build do portal em `tools/planmilt-symbols-source/`; ele verifica a versão esperada do bundle e falha caso ela mude.

### Biblioteca estática de simbologia
`js/library/planmilt-symbols/` contém a distribuição da biblioteca: o bundle JavaScript, o README bilíngue e a licença do Portal de Simbologia Militar. É um arquivo único para uso direto em páginas web, sem imports, servidor ou chamadas externas. O próprio PlanMilT carrega esse bundle para criar e renderizar símbolos e gráficos táticos. Além da API de renderização, `PlanMilTSymbols.openSymbolCreator()` abre um criador independente em diálogo HTML nativo para selecionar, personalizar e gerar ícones; não depende da interface do PlanMilT, Leaflet ou SweetAlert2. Consulte [README.md](js/library/planmilt-symbols/README.md) para instalação e exemplos de uso. O bundle preserva os avisos de licença do PlanMilT, do Portal de Simbologia Militar, do MilSymbols e de `@zaes/tactical-graphics`.

Para reconstruir o arquivo após alterar os componentes, execute `npm run build:planmilt-symbols`. O teste isolado correspondente é `node --test tests/js/planmilt-symbols-library.test.js`.

Node.js é necessário apenas para executar os testes JavaScript: `node --test tests/js/*.test.js`.
Os testes PHP são scripts isolados: `php tests/php/map-layer-catalog-service.test.php`, `php tests/php/schema-migrator.test.php`, `php tests/php/admin-service.test.php`, `php tests/php/task-sequences-service.test.php`, `php tests/php/drawings-service.test.php` e `php tests/php/images-service.test.php`.
Os métodos e formatos atuais dos endpoints estão registrados em [docs/api-contracts.md](docs/api-contracts.md).

---

# PlanMilT — detailed reference (en)

For a concise introduction to version 2.0, see the [README](README.md).

**PlanMilT** is a web application designed to assist in planning military operations at the tactical level. This application was developed by Captain of Communications Barbosa Oliveira (Brazilian Army) during the Officer Improvement Course at the Escola de Aperfeiçoamento de Oficiais (2024), aiming to support the teaching of tactical military operation planning.

## Description

PlanMilT leverages the **Leaflet** library and **Geographic Information System (GIS)** tools to offer interactive features such as:

- Creating map drawings (lines, polygons, circles, and markers);
- Adding doctrinal tactical graphics (FM 1-02.2 / APP-06) powered by `@zaes/tactical-graphics`, while keeping native Leaflet Draw tools available;
- Importing and exporting files in **KMZ** format;
- Editing text directly on the map;
- Measuring areas and distances;
- Layer and icon customization;
- Geospatial search tools.

The application uses **SQLite3**, stored in the `bd.db` file at the project root.

## Technologies Used

The application is built with the following technologies and libraries:

- **HTML5**
- **CSS3**
- **JavaScript**
- **Leaflet**
- **Leaflet Draw**
- **Leaflet Geocoder**
- **SweetAlert2**
- **Chart.js**
- **Tinymce**
- **HTML2Canvas**
- **SQLite3**
- **@zaes/tactical-graphics** (local bundle at `js/library/tactical-graphics.min.js`)

## Installation

### Prerequisites

- Apache with PHP 8.3 or later.
- PHP PDO SQLite (`pdo_sqlite`), cURL (`curl`) and zlib extensions enabled.
- Apache `mod_rewrite` and permission to use `.htaccess` rules (`AllowOverride All`, or equivalent permissions for `FileInfo`, `AuthConfig` and `Options`).
- Read and write access to `bd.db` and its parent directory for the Apache user.
- Write access to `SRTM3/` for elevation file uploads and downloads.

### Installation on WAMP or LAMP

1. Copy or clone all project files into a directory published by Apache, such as WAMP's `www/PlanMilT` or XAMPP's `htdocs/PlanMilT`.
2. Enable `pdo_sqlite`, `curl` and zlib as needed in the `php.ini` used by Apache, then restart Apache.
3. Enable Apache's `mod_rewrite` module and allow the required `.htaccess` directives in the VirtualHost or server configuration.
4. Ensure the Apache user can read the project files and write to `bd.db`, its containing directory, and `SRTM3/`.
5. Open `http://localhost/PlanMilT/` or the address configured on the server.

The frontend saves and loads drawings through endpoints relative to its own installation, including in subdirectories. If an earlier version used root endpoints and a different database, existing data is not copied automatically: identify and back up the databases before upgrading. `PLANMILT_DB_PATH` configures the database for all PHP services in the installation; assess the effect on other data before changing it.

For a consistent SQLite copy, use its backup tool or stop database access before copying it. Verify that Apache blocks HTTP access to the database and its `-journal`, `-wal`, and `-shm` auxiliary files.

Back up `bd.db` before updating an existing installation. On the first database connection after the update, PlanMilT applies versioned migrations that rename tables and columns to English, add timestamps, initialize the administrator account, and create map preferences while preserving existing records. If duplicate keys prevent unique indexes, migration fails without deleting records; resolve the conflict manually after backing up, then retry.

The administration panel is available at `http://localhost/PlanMilT/admin.php`. A temporary `12345678` password is stored only as a SQLite password hash. The initial password-change requirement is temporarily disabled in `php/endpoints/admin.php`, but the panel still allows changing the password. Since the initial password is known, change it on your first login. By default, the map opens at zoom 12 and center `-21.5699, -51.2457`, with only Google Satellite selected. The administrator can select or clear the other existing base layers to control which ones start visible. Administrative lists support text search by field with partial or exact matching. Elevation tiles can be searched and up to ten valid SRTM1/SRTM3 HGT files uploaded at once (up to 120 MiB total); existing tiles are not overwritten and invalid files are rejected. For uploads, configure the Apache PHP runtime with `upload_max_filesize` of at least 25 MiB, `post_max_size` of at least 128 MiB, and `max_file_uploads` of at least 10. The panel also manages SIG services, WMS layer classification, planning records, theme metadata, task sequences, and HGT tiles in `SRTM3/`. Removing tiles affects elevation profiles for that area and cannot be undone. It does not reveal password hashes or image binary data; create images in the theme editor. Back up the database before important deletions.

Under map settings, the administrator can enable or disable Google Translate and restrict its offered languages; selecting none offers all languages available from Google. Translation is enabled by default for compatibility and the user chooses the language. Settings are rechecked when returning to the tab or reconnecting; controls stay hidden until confirmed. When enabled, the browser loads Google's code and page content may be sent to Google for translation; do not translate sensitive content. When disabled, PlanMilT does not start the translator script or show its controls in the map or theme editor; a previously loaded script remains until the page is reloaded.

To populate the layer catalog, run `php tools/catalog-wms-layers.php` and then `php tools/import-wms-layer-catalog.php` from the project root. The first step queries the WMS services and writes a CSV under `storage/`; the second applies pending migrations and imports the snapshot into `bd.db`. Back up the database before the first import. Catalog refreshes are manual and preserve reviews marked complete.

There is no project-specific PHP configuration file; adjust upload and execution limits in the server's active `php.ini` as needed, then restart Apache. Application request failures appear in the browser console; internal PHP diagnostics remain subject to the server's own configuration.

## Features

### User Interface
- **Drawing:** Add polygons, lines, circles, and markers directly to the map.
- **3D viewer:** Use the cube icon beside Help to open an integrated read-only view and “Voltar ao mapa” to return to editing. Select OpenTopoMap (default) or BDGEx - CTM50: visible drawings, icons, planning suggestions and radio coverage are incorporated into the base image over SRTM terrain. Other images and layers are excluded; cross-origin icons are not supported. Enable desired layers in the 2D map before opening or refreshing. Drag to orbit, middle-drag to pan and use the wheel to zoom; on touch devices use one finger to orbit and two to pan or pinch. Vertical exaggeration ranges from 1× to 10× (default 5×). Base-layer zoom uses the five offline package levels (8, 10, 12, 14 and 15), initially choosing the closest level to the 2D map zoom. The texture is limited to 2048 pixels per side; requests above 256 tiles require confirmation. Closing or refreshing cancels pending captures. Terrain is limited to five degrees per axis. Online, missing SRTM tiles use the elevation workflow; offline, cached package grids are read locally and missing samples are interpolated. To use offline, create a package online with the selected layer, area, zoom range and SRTM option. Offline rendering does not call PHP endpoints. Texture tiles must allow CORS; packages containing SRTM are prepared automatically when online. Failures are reported in the viewer.
- On small screens, 3D controls use at most two rows of icons with accessible tooltips; attribution stays visible above the toolbar.
- **Tactical graphics:** Use the “Gráfico tático” button to open a selector with search, section filters, and a preview of the selected symbol, following the layer catalog pattern. Designation is optional and can be entered in the selector below “Selecionado:”; while drawing, symbology and designation follow the vertices and cursor in a temporary preview. The catalog keeps graphics with distinctive symbology, omits simple symbols replaceable by native drawing tools, and retains only “Air corridor” among airspace coordinating measures.
- **Customization:** Choose colors, icons, and styles for map elements.
- **Administration:** Use `admin.php` to manage selected SQLite records and change the administrator password. Change the known initial password when installing.
- **Theme creator:** Choose “Criar tema” in the image loader to start, or use “Carregar tema” inside the editor to edit a saved theme. Password-protected themes require the current password; when saving, you can keep the name, rename the theme, or set a new password. Upload or drop an image onto the map, then drag it to position, resize/stretch it from the corners, and rotate it using the top handle. Switch to “Mover mapa” or use the “Controle do mapa” buttons to navigate without moving the image. “Redefinir ajustes” also resets brightness and contrast.
- **Import/Export:** Support for KMZ files.
- **Offline mode:** The shell and its static resources are cached by a Service Worker after the first complete online visit. Offline mode is identified in the toolbar, and network-dependent actions are disabled; 3D remains available when a package contains CORS-readable map tiles and cached SRTM grids. Offline rendering uses no PHP endpoint. Packages with SRTM are prepared automatically at online startup, reconnection or opening the package manager. Map packages are limited to 10,000 map tiles and 32 SRTM tiles; browser origin quotas and eviction policies still apply. Google Satellite cannot be cached for offline use because the Google Maps terms prohibit storing, pre-fetching, and offline use unless expressly permitted.
- **Editing:** Modify text and properties of existing elements.

### Security
The application uses local SQLite storage. Local deployment alone does not replace access controls, backups, and protection against data loss or modification.
The panel login does not change authentication contracts of the legacy application endpoints. Before exposing PlanMilT to the public internet, review protection for every public write operation according to the deployment model.

## Contributions
Contributions are welcome! Feel free to open an issue or submit a pull request on the repository.

### Development tests
Rebuild the local tactical graphics bundle with `npm install` followed by `npm run build:tactical-graphics`.

### Static military symbols library
`js/library/planmilt-symbols/` contains the library distribution: the JavaScript bundle, bilingual README, and Brazilian Army Military Symbology Portal license. It is a single browser-ready file with no imports, server, or external requests. PlanMilT itself loads this bundle to create and render symbols and tactical graphics. It includes Brazilian symbols, MilSymbols rendering for standard SIDCs, Brazilian extensions adapted from the Brazilian Army Symbol Portal, and the tactical graphics used by PlanMilT, including the Coordination Point. See [README.md](js/library/planmilt-symbols/README.md) for installation and usage examples. License notices for PlanMilT, the Brazilian Army Military Symbology Portal, MilSymbols, and `@zaes/tactical-graphics` are preserved in the bundle.

Rebuild the file after changing its components with `npm run build:planmilt-symbols`. Its focused test is `node --test tests/js/planmilt-symbols-library.test.js`.

Node.js is only required to run the JavaScript tests: `node --test tests/js/*.test.js`.
PHP tests are isolated scripts: `php tests/php/map-layer-catalog-service.test.php`, `php tests/php/schema-migrator.test.php`, `php tests/php/admin-service.test.php`, `php tests/php/task-sequences-service.test.php`, `php tests/php/drawings-service.test.php`, and `php tests/php/images-service.test.php`.
Current endpoint methods and payloads are documented in [docs/api-contracts.md](docs/api-contracts.md).

© 2024-2026 - João Marcos Barbosa Oliveira
