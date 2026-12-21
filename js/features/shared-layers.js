/**
 * @fileoverview Carrega planejamentos compartilhados a partir dos parâmetros do link e cria links com imagens.
 * @requires Endpoints de desenhos/imagens, Leaflet, DOM e Swal no escopo legado.
 */
            document.addEventListener('DOMContentLoaded', function() {
                return window.PlanMilT.sharedLayersReady = (async () => {
                    await window.PlanMilT.localSessionReady;
                    return loadSharedLayers();
                })();
            });

            /**
             * Carrega os recursos do link antes de apresentar a tela inicial.
             * @returns {Promise<void>} Concluída após o processamento dos recursos compartilhados.
             */
            async function loadSharedLayers() {
                // Cria um objeto URL com a URL atual
                const url = new URL(window.location.href);

                // Utiliza o URLSearchParams para analisar a string de consulta
                const params = new URLSearchParams(url.search);

                // Verifica se a variável 'camada' está presente na URL e obtém o valor como uma string
                const camadasParam = params.get('camada');
                const urlCompleta = window.location.href;

                const calco = params.get('calco');
                if (calco) {
                    await loadImageFromId(calco);
                }

                var toolbar = document.querySelector('.map-toolbar');
                var drawToolbar = document.querySelectorAll('.leaflet-draw-toolbar');
                var printButton = document.querySelector('.leaflet-control-browser-print');



                // Extrai o diretório a partir da URL completa
                const padraoDiretorio = /https:\/\/methodux\.online\/(.*?)\//;
                const resultado = padraoDiretorio.exec(urlCompleta);
                const diretorio = resultado ? resultado[1] : '';

                // Separa as camadas se existirem múltiplas, separadas por vírgulas
                const camadas = camadasParam ? camadasParam.split(',') : [];

                try {
                    for (const camada of camadas) {
                        const response = await window.PlanMilT.apiClient.request("php/endpoints/drawing-load.php", {
                            method: "POST",
                            headers: {
                                'Content-Type': 'application/x-www-form-urlencoded',
                            },
                            body: `plan_name=${encodeURIComponent(camada)}&usuario=${encodeURIComponent(camada)}&link=${encodeURIComponent(diretorio)}`
                        });

                        if (!response.ok) {
                            throw new Error(`Erro HTTP: ${response.status}`);
                        }

                        const geoJsonData = await response.json();

                        // Verifica se os dados obtidos são do tipo GeoJSON válido
                        if (!isValidGeoJson(geoJsonData)) {
                            console.warn(`A camada compartilhada "${camada}" não existe ou contém dados inválidos.`);
                            return; // Sai da função se não for um GeoJSON válido
                        }

                        console.info('[PlanMilT][Camadas] Desenhos da camada compartilhada carregados.', {
                            layer: camada,
                            featureCount: geoJsonData.features.length
                        });

                        // Define um nome único para a nova camada de desenhos
                        var newLayerName = camada;

                        // Prepara uma nova camada GeoJSON para adicionar ao mapa
                        var newLayer = L.geoJson(null).addTo(map);
                        const coverageFeatures = geoJsonData.features.filter(feature => feature.properties && feature.properties.coverageImage);
                        const vectorData = { type: 'FeatureCollection', features: geoJsonData.features.filter(feature => !(feature.properties && feature.properties.coverageImage)) };
                        coverageFeatures.forEach(feature => newLayer.addLayer(window.PlanMilT.coverageImage.fromFeature(feature, L)));

                        // Processa e adiciona os dados GeoJSON à nova camada
                        L.geoJson(vectorData, {
                            onEachFeature: function(feature, layer) {
                                if (feature.geometry.type === 'Point' && Object.keys(feature.properties).length === 0) {
                                    // Configura um ícone transparente e sem tamanho para o layer
                                    var emptyIcon = L.divIcon({
                                        html: '', // Sem conteúdo HTML
                                        className: 'empty-icon', // Classe personalizada que pode ser usada para torná-lo invisível através de CSS, se necessário
                                        iconSize: [0, 0] // Tamanho do ícone definido como zero
                                    });
                                    layer.setIcon(emptyIcon); // Aplica o ícone vazio ao marcador
                                    newLayer.addLayer(layer);
                                }
                                else if (feature.geometry.type === 'Point' && feature.properties.shape === 'circle') {
                                    // Cria e adiciona o círculo diretamente ao drawnItems
                                    var newCircle = L.circle([feature.properties.center[0], feature.properties.center[1]], {
                                        color: feature.properties.color,
                                        fillColor: feature.properties.color,
                                        fillOpacity: 0.5,
                                        radius: feature.properties.radius
                                    });
                                    newLayer.addLayer(newCircle);
                                }
                                // Trata pontos com propriedade text, garantindo que não são círculos
                                else if (feature.properties.text && feature.geometry.type === 'Point' && !feature.properties.iconUrl) {
                                    var customIcon = ['boundaryLabel', 'boundaryMark', 'boundaryDesignation'].includes(feature.properties.role)
                                        && Array.isArray(feature.properties.boundaryOffset)
                                        ? window.PlanMilT.tacticalGraphics.createBoundaryLabelIcon(
                                            L,
                                            feature.properties.text,
                                            feature.properties.boundaryOffset,
                                            feature.properties.color
                                        )
                                        : L.divIcon({
                                            className: 'custom-text-label',
                                            html: feature.properties.text,
                                            iconSize: [100, 30],
                                            iconAnchor: [15, 15]
                                        });
                                    // Configura o ícone personalizado no marcador existente
                                    layer.setIcon(customIcon);
                                    newLayer.addLayer(layer);
                                }
                                // Trata ícones personalizados para pontos, garantindo que não são círculos
                                else if (feature.geometry.type === 'Point' && feature.properties.iconUrl && feature.properties.shape !== 'circle') {
                                    var customIcon = window.PlanMilT.iconSelector.createStoredIcon(feature.properties, L);
                                    layer.setIcon(customIcon);
                                    newLayer.addLayer(layer);
                                }
                                // Aplica estilo para outros tipos de geometria
                                else if (feature.geometry.type === 'LineString' || feature.geometry.type === 'Polygon'){
                                    const style = { color: feature.properties.color };
                                    if (feature.properties.fillColor) style.fillColor = feature.properties.fillColor;
                                    if (feature.properties.fillOpacity !== undefined) style.fillOpacity = feature.properties.fillOpacity;
                                    if (feature.properties.fillPattern) {
                                        style.fillPattern = window.PlanMilT.drawingPatterns.get(map, L, feature.properties.fillPattern, feature.properties.color);
                                    }
                                    layer.setStyle(style);
                                    if (feature.geometry.type === 'LineString' && feature.properties.boundaryId
                                        && feature.properties.tacticalGraphic?.name === 'Boundary') {
                                        tacticalGraphics.registerBoundaryLayer(layer);
                                    }
                                    newLayer.addLayer(layer);
                                }
                            }
                        });

                        // Adiciona 'newLayer' ao controle do mapa, assumindo que 'addNewOverlayLayer' está definido corretamente
                        let overlayName = newLayerName;
                        for (let copy = 2; layerRegistry[overlayName]; copy++) overlayName = `${newLayerName} (${copy})`;
                        addNewOverlayLayer(overlayName, newLayer);
                    }
                } catch (error) {
                    console.error("Falha ao carregar desenhos:", error);
                    await Swal.fire('Erro', 'Não foi possível carregar a camada compartilhada.', 'error');
                }
            }








            document.getElementById('shareLink').addEventListener('click', async function () {
                const { value: formValues } = await Swal.fire({
                    title: '<i class="fas fa-share-alt" aria-hidden="true"></i> Compartilhar camadas ativas',
                    customClass: { popup: 'planmilt-dialog' },
                    html:
                    `<label for="planNameInput">Insira os nomes dos planejamentos:</label>
<input id="planNameInput" class="swal2-input" placeholder="Nome do planejamento" type="text">
<div id="planNameList" style="margin-top: 10px;"></div>
<label for="imageSelect">Selecione as imagens:</label>
<select id="imageSelect" class="swal2-input" multiple style="width: 100%; height: 150px;" size="6"></select>
<button type="button" id="addPlanNameBtn" class="swal2-confirm swal2-styled">Adicionar planejamento</button>`,
                    focusConfirm: false,
                    showCancelButton: true,
                    confirmButtonText: '<i class="fas fa-link" aria-hidden="true"></i> Gerar link',
                    cancelButtonText: '<i class="fas fa-times" aria-hidden="true"></i> Cancelar',
                    reverseButtons: true,
                    didOpen: () => {
                        // Adiciona o nome informado ao pressionar Enter.
                        const planNameInput = document.getElementById('planNameInput');
                        planNameInput.addEventListener('keydown', (event) => {
                            if (event.key === 'Enter' && planNameInput.value.trim() !== '') {
                                addPlanName(planNameInput.value);
                                planNameInput.value = '';
                            }
                        });

                        // Adiciona o nome informado pelo botão.
                        document.getElementById('addPlanNameBtn').addEventListener('click', () => {
                            if (planNameInput.value.trim() !== '') {
                                addPlanName(planNameInput.value);
                                planNameInput.value = '';
                            }
                        });

                        // Carrega as imagens ao abrir o modal
                        loadImages();
                    },
                    preConfirm: () => {
                        const planNames = Array.from(document.querySelectorAll('#planNameList .plan-name')).map(el => el.textContent.trim());
                        const images = Array.from(document.querySelectorAll('#imageSelect option:checked')).map(el => el.value);
                        if (!planNames.length) {
                            Swal.showValidationMessage('Você deve inserir pelo menos um nome de planejamento!');
                            return false;
                        }
                        return { planNames, images };
                    }
                });

                if (formValues) {
                    const { planNames, images } = formValues;

                    // Função para obter o valor de um parâmetro da URL
                    /**
                     * Lê e decodifica um parâmetro da query string.
                     * @param {string} name - Nome ou identificador associado à operação.
                     * @param {string} url - URL ou caminho relativo do endpoint/recurso.
                     */
                    function getParameterByName(name, url = window.location.href) {
                        name = name.replace(/\\/g, "\\\\").replace(/[\[\]]/g, "\\$&");
                        let regex = new RegExp("[?&]" + name + "(=([^&#]*)|&|#|$)"),
                            results = regex.exec(url);
                        if (!results) return null;
                        if (!results[2]) return '';
                        return decodeURIComponent(results[2].replace(/\+/g, " "));
                    }

                    const calcoValue = images.join(','); // IDs das imagens
                    const camadasParam = encodeURIComponent(planNames.join(','));

                    // Função para obter o fragmento da URL (parte que começa com #)
                    const urlFragment = window.location.hash || '';

                    // Construir a URL no formato desejado com o fragmento no final
                    const novaURL = `${new URL('.', window.location.href).href}?calco=${encodeURIComponent(calcoValue)}&camada=${camadasParam}${urlFragment}`;


                    // Exibe o link gerado
                    Swal.fire({
                        title: 'Link Gerado',
                        html: `<p>Copie o link para compartilhar suas camadas e imagens ativas:</p>
<input type="text" id="link-gerado" class="swal2-input" value="${novaURL}" readonly>`,
                        confirmButtonText: 'Copiar Link',
                        showCancelButton: true,
                        cancelButtonText: 'Fechar',
                        preConfirm: () => {
                            const input = document.getElementById('link-gerado');
                            input.select();
                            document.execCommand('copy');
                            return 'Link copiado para a área de transferência!';
                        }
                    }).then((copyResult) => {
                        if (copyResult.isConfirmed) {
                            Swal.fire('Sucesso!', 'O link foi copiado para a área de transferência.', 'success');
                        }
                    });
                }

                /**
                 * Acrescenta um nome à lista do formulário de compartilhamento.
                 * @param {string} planName - Nome do planejamento compartilhado.
                 */
                function addPlanName(planName) {
                    const planNameList = document.getElementById('planNameList');
                    const planNameItem = document.createElement('div');
                    planNameItem.className = 'plan-name';
                    planNameItem.textContent = planName;
                    planNameList.appendChild(planNameItem);
                }

                // Função para carregar imagens do servidor
                /**
                 * Carrega a lista de imagens e preenche o seletor de compartilhamento.
                 */
                async function loadImages() {
                    try {
                        const response = await window.PlanMilT.apiClient.request('image-load.php', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
                        });
                        const data = await response.json();

                        if (data.images) {
                            // Preenche o select com as imagens
                            const imageSelect = document.getElementById('imageSelect');
                            data.images.forEach(image => {
                                const option = document.createElement('option');
                                option.value = image.id;
                                option.textContent = image.descricao;
                                imageSelect.appendChild(option);
                            });
                        } else if (data.error) {
                            Swal.fire('Erro!', data.error, 'error');
                        } else {
                            Swal.fire('Erro!', 'Nenhuma imagem disponível.', 'error');
                        }
                    } catch (error) {
                        console.error('Erro ao carregar imagens:', error);
                        Swal.fire('Erro!', 'Erro ao obter a lista de imagens.', 'error');
                    }
                }
            });














