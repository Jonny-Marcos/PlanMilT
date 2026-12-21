/**
 * @fileoverview Apresenta a ajuda da interface e envia a camada de sugestão de planejamento ao servidor.
 * @requires DOM, Swal, jQuery, mapa e planejamentoLayer no escopo legado.
 */
                /**
                 * Apresenta o guia de controles a partir da tela de boas-vindas.
                 */
                function showButtonGuide() {
                    const topics = [
                        {
                            id: 'start', icon: 'fa-route', label: 'Primeiros passos',
                            title: 'Comece seu planejamento',
                            content: `<ol>
<li>Enquadre a área de interesse no mapa e escolha a camada de fundo.</li>
<li>Desenhe, adicione símbolos e carregue as camadas ou temas necessários.</li>
<li>Use as análises e o planejamento automático quando precisar de apoio.</li>
<li>Salve o planejamento no servidor e exporte um KMZ para intercâmbio.</li>
</ol><p class="help-note">Selecione um assunto acima para conhecer cada ferramenta. Os resultados de análises são estimativas e devem ser conferidos.</p>`
                        },
                        {
                            id: 'map', icon: 'fa-map-marked-alt', label: 'Mapa',
                            title: 'Navegar e consultar',
                            content: `<p><i class="fas fa-eye" aria-hidden="true"></i> <b>Controles:</b> o olho mostra ou oculta os controles; em telas pequenas eles começam ocultos. Arraste o mapa, use o zoom ou busque uma cidade.</p>
<p><i class="fas fa-map-marker-alt" aria-hidden="true"></i> <b>Localização:</b> solicite a posição do dispositivo, sujeita à permissão do navegador. Clique com o botão direito ou mantenha o toque no mapa para consultar coordenadas e elevação.</p>
<p><i class="fas fa-cloud-sun" aria-hidden="true"></i> <b>Meteorologia:</b> consulta a previsão para o centro do mapa; requer internet e envia as coordenadas à Open-Meteo. Os dados são estimativas.</p>
<p><b>Medição:</b> use a régua para marcar pontos e medir distâncias ou áreas. O link opcional do Street View envia o ponto escolhido ao Google.</p>`
                        },
                        {
                            id: 'draw', icon: 'fa-pencil-alt', label: 'Desenhos',
                            title: 'Desenhar e editar',
                            content: `<p>Escolha uma cor e use as ferramentas do mapa para criar linhas, polígonos, retângulos, círculos, ícones e textos; há também desenho à mão livre.</p>
<p>Use as ferramentas de edição e exclusão para alterar ou remover desenhos. Áreas podem ter preenchimento sólido, em X, diagonal ou pontos; pontos não têm significado doutrinário automático.</p>
<p><b>Limites:</b> no estilo de uma linha, escolha “Limite” para configurar símbolos e designações. Cancelar mantém a linha original.</p>`
                        },
                        {
                            id: 'symbols', icon: 'fa-shield-alt', label: 'Simbologia',
                            title: 'Ícones e gráficos táticos',
                            content: `<p><i class="fas fa-shield-alt" aria-hidden="true"></i> <b>Simbologia militar:</b> abra o escudo, pesquise um gráfico tático, veja a prévia e escolha uma designação opcional antes de desenhar.</p>
<p><b>Ícone ou texto:</b> marque o ponto, escolha “Ícone” e selecione, crie ou reutilize o último ícone. Clicar em um ícone editável permite alterá-lo.</p>
<p>A bandeja guarda até 100 configurações de ícones confirmadas neste navegador; limpar os dados do site pode apagá-las.</p>`
                        },
                        {
                            id: 'layers', icon: 'fa-layer-group', label: 'Camadas',
                            title: 'Camadas e temas',
                            content: `<p>Use o controle de camadas para escolher o fundo e a visibilidade. Em <b>Adicionar Camadas</b>, explore recomendações ou pesquise serviços WMS; ajuste a transparência na barra inferior.</p>
<p><i class="fas fa-images" aria-hidden="true"></i> <b>Temas:</b> em Carregar Imagens, escolha Criar tema para posicionar, redimensionar e girar uma imagem. Use Mover mapa para navegar sem deslocá-la; temas protegidos exigem senha para edição.</p>
<p>Camadas WMS dependem do serviço de origem e da conexão. A disponibilidade e os dados podem variar.</p>`
                        },
                        {
                            id: 'save', icon: 'fa-save', label: 'Salvar',
                            title: 'Salvar e recuperar',
                            content: `<p><i class="fas fa-save" aria-hidden="true"></i> <b>Salvar planejamento:</b> informe nome e senha. No primeiro salvamento da página, é possível ativar o envio automático de desenhos e coberturas ao servidor; a escolha dura até recarregar.</p>
<p><i class="fas fa-download" aria-hidden="true"></i> <b>Carregar planejamento:</b> informe o nome e escolha edição ou camada não editável. As boas-vindas oferecem acesso aos dez recentes deste navegador.</p>
<p>O rascunho local recupera o último estado do mapa, mas pode ser apagado pelo navegador. Ele não substitui o salvamento no servidor; em abas simultâneas pode haver sobrescrita.</p>`
                        },
                        {
                            id: 'share', icon: 'fa-file-export', label: 'Compartilhar',
                            title: 'KMZ, links e impressão',
                            content: `<p><i class="fas fa-file-import" aria-hidden="true"></i> <i class="fas fa-file-export" aria-hidden="true"></i> <b>KMZ:</b> importe arquivos ou exporte o planejamento. Coberturas e alguns gráficos são exportados como imagens georreferenciadas e não ficam editáveis ao reimportar.</p>
<p><i class="fas fa-share-alt" aria-hidden="true"></i> <b>Compartilhar:</b> gere um link para abrir planejamentos como camadas. O destinatário precisa acessar esta instalação.</p>
<p><i class="fas fa-print" aria-hidden="true"></i> <b>Imprimir:</b> escolha papel de A0 a A4, orientação e escala. O mapa pode ser dividido em folhas com índice, marcas de montagem e sobreposição; imprima em escala de 100% no navegador.</p>`
                        },
                        {
                            id: 'radio', icon: 'fa-broadcast-tower', label: 'Rádio e relevo',
                            title: 'Elevação, enlace e cobertura',
                            content: `<p><i class="fas fa-broadcast-tower" aria-hidden="true"></i> Em <b>Predição de Enlace</b>, configure o preset e os parâmetros e ative a ferramenta. Para ponto a ponto, clique na base e depois no alvo; para cobertura RF ou ótica, clique no local da base.</p>
<p>Na cobertura, escolha 72, 180 ou 360 radiais: mais radiais aumentam o detalhe e o tempo. A opção Penetração/Difração ajusta o modelo RF; não se aplica à visada ótica. Clique em uma cobertura RF recente para consultar potência aproximada.</p>
<p>Enquadre a região de interesse antes da análise. Se faltar elevação, o aplicativo tenta baixar o tile e oferece envio manual em caso de falha; o provedor recebe a região aproximada. Resultados são estimativas, não garantia de cobertura: valide em campo.</p>`
                        },
                        {
                            id: 'tasks', icon: 'fa-network-wired', label: 'Tarefas',
                            title: 'Planejamento automático',
                            content: `<p><i class="fas fa-network-wired" aria-hidden="true"></i> Abra <b>Planejamento Automático</b>, adicione tarefas, ajuste os parâmetros e organize a ordem. Cada tarefa apresenta preparação e resultado esperado.</p>
<p>As tarefas podem usar desenhos ou sugestões anteriores para posicionar ícones, planejar linhas, analisar enlaces e sugerir repetidoras. Confira os resultados antes de utilizá-los.</p>
<p>O rascunho da sequência fica neste navegador; sequências podem ser salvas no servidor. Para guardar o resultado, use Salvar Sugestão de Planejamento no controle de camadas. A execução requer conexão.</p>`
                        },
                        {
                            id: 'offline', icon: 'fa-map-marked-alt', label: '3D e offline',
                            title: 'Visualização 3D e pacotes offline',
                            content: `<p><i class="fas fa-cube" aria-hidden="true"></i> O <b>3D</b> é somente para visualização: enquadre a área no mapa 2D e escolha OpenTopoMap ou BDGEx. Desenhos, sugestões e coberturas visíveis são sobrepostos; outras camadas e imagens não são incluídas.</p>
<p><i class="fas fa-map-marked-alt" aria-hidden="true"></i> Em <b>Pacotes offline</b>, selecione área, camadas e nível de detalhe enquanto estiver online; inclua elevação SRTM para análises. A disponibilidade depende do espaço e das regras do navegador.</p>
<p>Offline, importe ou exporte KMZ, desenhe e use rádio com HGT integrais da área. Para 3D, o pacote também precisa de tiles legíveis por CORS e grades SRTM. Ações de servidor e sequências de tarefas exigem conexão.</p>`
                        },
                        {
                            id: 'privacy', icon: 'fa-lock', label: 'Dados e ajuda',
                            title: 'Dados locais e informações importantes',
                            content: `<p>Recentes guardam apenas nome e data; o rascunho local pode conter desenhos e cópias de imagens autorizadas. Pessoas no mesmo perfil do navegador podem acessá-los; limpe os dados do site em computadores compartilhados.</p>
<p>Busca, camadas externas, previsão e tradução podem enviar informações aos respectivos provedores. Evite usá-los para dados ou localizações sensíveis. O acesso ao Street View é opcional.</p>
<p><i class="fas fa-comment-dots" aria-hidden="true"></i> Envie sugestões de desenvolvimento pelo botão de mensagem e acompanhe respostas neste navegador. Não inclua dados pessoais ou sensíveis.</p>
<p><a href="sobre.html" target="_blank" rel="noopener noreferrer">Sobre o PlanMilT, contato e licença</a></p>`
                        }
                    ];
                    Swal.fire({
                        title: '<i class="fas fa-question-circle" aria-hidden="true"></i> Ajuda do PlanMilT',
                        customClass: { popup: 'planmilt-help-modal planmilt-dialog' },
                        html: `<style>
.swal2-popup.planmilt-help-modal { width:min(900px,calc(100vw - 28px))!important; padding:18px!important; }
#planmiltHelp { text-align:left; font:14px/1.45 sans-serif; color:#27364a; }
#planmiltHelp .help-intro { margin:0 0 10px; color:#526175; }
#planmiltHelp .help-topics { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:6px; }
#planmiltHelp .help-topic { min-height:38px; padding:6px; border:1px solid #d3dce7; border-radius:6px; background:#f5f8fb; color:#344c6d; font:600 13px/1.2 sans-serif; cursor:pointer; }
#planmiltHelp .help-topic i { margin-right:4px; }
#planmiltHelp .help-topic[aria-pressed="true"] { border-color:#435f88; background:#435f88; color:#fff; }
#planmiltHelp .help-topic:hover:not([aria-pressed="true"]) { background:#e6edf7; }
#planmiltHelp button:focus-visible, #planmiltHelp input:focus-visible { outline:3px solid #435f88; outline-offset:2px; }
#planmiltHelp .help-content { margin-top:10px; padding:12px 15px; border:1px solid #d3dce7; border-radius:8px; background:#fff; }
#planmiltHelp .help-content[hidden] { display:none; }
#planmiltHelp h3 { margin:0 0 8px; font-size:16px; color:#344c6d; }
#planmiltHelp h3 i, #planmiltHelp .help-content p i { color:#435f88; }
#planmiltHelp p { margin:7px 0; }
#planmiltHelp ol { margin:0; padding-left:22px; }
#planmiltHelp li { margin:4px 0; }
#planmiltHelp .help-note { padding:8px 10px; border-radius:5px; background:#eef4fa; }
#planmiltHelp .help-settings { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:6px 12px; margin-top:10px; }
#planmiltHelp label { display:flex; align-items:center; gap:8px; }
#planmiltHelp label input { width:auto; margin:0; }
#planmiltHelp #helpOpenWelcome { min-height:36px; padding:6px 10px; border:1px solid #aebdd0; border-radius:6px; background:#fff; color:#344c6d; cursor:pointer; }
#planmiltHelp #helpStorageError { flex-basis:100%; margin:0; color:#a00000; }
@media (max-width:560px) { #planmiltHelp .help-topics { grid-template-columns:repeat(3,minmax(0,1fr)); } #planmiltHelp .help-topic { font-size:12px; } }
</style>
<div id="planmiltHelp">
<p class="help-intro">Escolha um assunto para conhecer as ferramentas do mapa.</p>
<nav class="help-topics" aria-label="Assuntos da ajuda">
${topics.map((topic, index) => `<button type="button" class="help-topic" id="helpTopic-${topic.id}" aria-controls="helpPanel-${topic.id}" aria-pressed="${index === 0}"><i class="fas ${topic.icon}" aria-hidden="true"></i> ${topic.label}</button>`).join('')}
</nav>
${topics.map((topic, index) => `<section class="help-content" id="helpPanel-${topic.id}" aria-labelledby="helpHeading-${topic.id}"${index ? ' hidden' : ''}><h3 id="helpHeading-${topic.id}"><i class="fas ${topic.icon}" aria-hidden="true"></i> ${topic.title}</h3>${topic.content}</section>`).join('')}
<div class="help-settings">
<label><input id="helpWelcomeShow" type="checkbox"> Aparecer mensagem de boas-vindas ao abrir</label>
<button id="helpOpenWelcome" type="button"><i class="fas fa-home" aria-hidden="true"></i> Boas-vindas e recentes</button>
<p id="helpStorageError" role="status"></p>
</div>
</div>`,
                        confirmButtonText: '<i class="fas fa-check" aria-hidden="true"></i> Entendi',
                        didOpen: () => {
                            topics.forEach(topic => {
                                document.getElementById(`helpTopic-${topic.id}`).addEventListener('click', () => {
                                    topics.forEach(item => {
                                        const selected = item.id === topic.id;
                                        document.getElementById(`helpTopic-${item.id}`).setAttribute('aria-pressed', String(selected));
                                        document.getElementById(`helpPanel-${item.id}`).hidden = !selected;
                                    });
                                });
                            });
                            window.PlanMilT.welcome.bindPreference(
                                document.getElementById('helpWelcomeShow'),
                                document.getElementById('helpStorageError')
                            );
                            document.getElementById('helpOpenWelcome').addEventListener('click', () => {
                                Swal.close();
                                window.PlanMilT.welcome.show();
                            });
                        }
                    });
                }

                document.getElementById('helpButton').addEventListener('click', showButtonGuide);
                window.PlanMilT.showButtonGuide = showButtonGuide;
                document.addEventListener('DOMContentLoaded', async () => {
                    try {
                        await window.PlanMilT.sharedLayersReady;
                    } catch (error) {
                        console.error('[PlanMilT][Boas-vindas] Falha ao concluir o carregamento compartilhado.', error);
                        return;
                    }
                    if (!Swal.isVisible()) window.PlanMilT.welcome.show(true);
                });

                document.getElementById('savePlanningButton').addEventListener('click', function() {
                    // Utiliza o SweetAlert2 para identificar o planejamento e validar a senha.
                    Swal.fire({
                        title: '<i class="fas fa-save" aria-hidden="true"></i> Salvar planejamento',
                        customClass: { popup: 'planmilt-dialog' },
                        html: `
<input type="text" id="swal-input-plan-name" class="swal2-input" placeholder="Nome do planejamento">
<input type="password" id="swal-input-senha" class="swal2-input" placeholder="Senha">
`,
                        focusConfirm: false,
                        preConfirm: () => {
                            const planName = document.getElementById('swal-input-plan-name').value;
                            const senha = document.getElementById('swal-input-senha').value;
                            if (!planName || !senha) {
                                Swal.showValidationMessage('Nome do planejamento e senha são necessários!');
                                return false;
                            }
                            return { planName, senha };
                        }
                    }).then((result) => {
                        if (result.isConfirmed) {
                            const { planName, senha } = result.value;

                            // Gera o GeoJSON da camada "Sugestão de Planejamento"
                            let planejamentoData;
                            try {
                                planejamentoData = window.PlanMilT.geoJsonSerialization.toFeatureCollection(planejamentoLayer);
                            } catch (error) {
                                console.error('[PlanMilT][Planejamento] Falha ao preparar o salvamento.', error);
                                Swal.fire('Erro!', 'Não foi possível preparar a Sugestão de Planejamento para salvamento.', 'error');
                                return;
                            }

                            // Itera por cada feature para incluir propriedades personalizadas
                            planejamentoData.features.forEach(function(feature) {
                                // Obtém o ID único da feature no Leaflet
                                const layerId = feature.properties._leaflet_id;
                                const layer = planejamentoLayer.getLayer(layerId);

                                if (layer && layer.options) {
                                    // Se a camada possui um ícone (marcador)
                                    if (layer.options.icon && layer.options.icon.options.iconUrl) {
                                        feature.properties.iconUrl = layer.options.icon.options.iconUrl;
                                        // Adicione outras propriedades do ícone, se necessário
                                    }
                                    // Se a camada possui uma cor (formas como polígonos ou linhas)
                                    if (layer.options.color) {
                                        feature.properties.color = layer.options.color;
                                    }
                                }
                            });

                            // Obtém a URL completa da janela atual
                            const urlCompleta = window.location.href;

                            // Extrai o diretório a partir da URL completa usando expressão regular
                            const padraoDiretorio = /https:\/\/methodux\.online\/(.*?)\//;
                            const resultado = padraoDiretorio.exec(urlCompleta);

                            // A variável 'diretorio' conterá o diretório atual, ou uma string vazia se não encontrado
                            const diretorio = resultado ? resultado[1] : '';

                            // Prepara os dados a serem enviados
                            let serializedData;
                            try {
                                serializedData = JSON.stringify(planejamentoData);
                            } catch (error) {
                                console.error('[PlanMilT][Planejamento] Falha ao serializar a sugestão.', error);
                                Swal.fire('Erro!', 'Não foi possível serializar a Sugestão de Planejamento.', 'error');
                                return;
                            }
                            const data = {
                                plan_name: planName,
                                usuario: planName,
                                senha: senha,
                                link: diretorio, // Diretório a ser usado na requisição
                                leaflet: serializedData
                            };

                            // Envio dos dados via AJAX usando jQuery
                            $.ajax({
                                type: "POST",
                                url: "php/endpoints/drawing-save.php",
                                data: data,
                                success: function(response) {
                                    if (response.includes('Desenho atualizado com sucesso!') || response.includes('Desenho salvo com sucesso!')) {
                                        const recorded = window.PlanMilT.welcome.record(planName);
                                        Swal.fire('Sucesso!', recorded ? 'Sugestão de Planejamento salva com sucesso!' :
                                            'Sugestão salva, mas não foi possível atualizar a lista de recentes neste navegador.', 'success');
                                        console.info('[PlanMilT][Planejamento] Sugestão salva.', {
                                            featureCount: planejamentoData.features.length
                                        });
                                    } else {
                                        Swal.fire('Erro!', 'Não foi possível salvar a Sugestão de Planejamento.', 'error');
                                        console.error('[PlanMilT][Planejamento] Servidor recusou o salvamento.');
                                    }
                                },
                                error: function(xhr, status, error) {
                                    console.error("Erro ao salvar a Sugestão de Planejamento:", error);
                                    Swal.fire('Erro!', xhr.status === 413
                                        ? 'A sugestão excede o limite de envio do servidor. Ajuste post_max_size no PHP ou reduza o conteúdo enviado.'
                                        : 'Não foi possível salvar a Sugestão de Planejamento.', 'error');
                                }
                            });
                        }
                    });
                });
