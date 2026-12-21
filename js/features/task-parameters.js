/**
 * @fileoverview Monta formulários de parâmetros para tarefas e valida/coleta os valores preenchidos.
 * @exports window.PlanMilT.taskParameters
 * @requires API client e SweetAlert injetados
 */
window.PlanMilT = window.PlanMilT || {};

window.PlanMilT.taskParameters = Object.freeze({
    /**
     * Prepara as operações de formulário de parâmetros com as dependências injetadas.
     * @param {Object} dependencies - Dependências externas necessárias para inicializar o módulo.
     * @param {Object} dependencies.apiClient - Cliente compartilhado para chamadas à API.
     * @param {Object} dependencies.sweetAlert - Interface SweetAlert para confirmação, carregamento e notificações.
     * @param {Array<Object>} [dependencies.radioPresets] - Presets de rádio e visada disponíveis.
     * @param {Function} [dependencies.getLayerIconCounts] - Conta marcadores por tipo na camada indicada.
     */
    attach({ apiClient, sweetAlert, radioPresets = [], getLayerIconCounts = () => ({}) }) {
        const Swal = sweetAlert;

                /**
                 * Gera o campo de ícone: valor oculto com o mesmo id, prévia e botão que abre o seletor.
                 * @param {string} id - Identificador do campo lido na coleta de parâmetros.
                 * @param {string} value - Ícone inicialmente selecionado.
                 * @returns {string} HTML do campo.
                 */
                function renderIconPickerField(id, value) {
                    const safeValue = escapeHtml(value || '');
                    return `<span class="task-icon-picker">
<input type="hidden" id="${id}" value="${safeValue}">
<img id="${id}Image" src="${safeValue}" alt="Ícone selecionado" onerror="this.src='symbols/default.svg'">
<button type="button" class="swal2-styled" data-icon-picker-for="${id}">Selecionar ícone</button>
</span>`;
                }

                document.addEventListener('click', async event => {
                    const button = event.target.closest?.('[data-icon-picker-for]');
                    if (!button) return;
                    const id = button.dataset.iconPickerFor;
                    const input = document.getElementById(id);
                    if (!input) return;
                    const choice = await window.PlanMilT.iconSelector.pickIcon(await getRadioTaskIcons());
                    if (!choice) return;
                    input.value = choice.iconUrl;
                    const image = document.getElementById(`${id}Image`);
                    if (image) image.src = choice.iconUrl;
                });

                /**
                 * Obtém o catálogo de ícones usado nos novos formulários de rádio.
                 * @returns {Promise<Array<string>>} Caminhos dos ícones disponíveis.
                 */
                async function getRadioTaskIcons() {
                    const icons = await apiClient.getJson('symbols/icons.php').catch(error => {
                        console.error('Erro ao obter ícones para a tarefa de rádio:', error);
                        Swal.fire('Erro', 'Não foi possível obter a lista de ícones.', 'error');
                        return [];
                    });
                    return Array.isArray(icons) ? icons : [];
                }

                /**
                 * Identifica a afiliação independentemente do caminho de instalação.
                 * @param {string} icon - Caminho do ícone.
                 * @returns {string} Nome do diretório do ícone.
                 */
                function getIconDirectory(icon) {
                    const parts = icon.split('/');
                    return parts[parts.length - 2] || '';
                }

                /**
                 * Gera opções HTML para os ícones e mantém a escolha atual.
                 * @param {Array<string>} icons - Caminhos dos ícones.
                 * @param {string} selectedIcon - Caminho atualmente selecionado.
                 * @returns {string} Opções do seletor.
                 */
                function getRadioTaskIconOptions(icons, selectedIcon) {
                    return icons.map(icon => {
                        const fileName = icon.substring(icon.lastIndexOf('/') + 1).split('.')[0];
                        const label = `${getIconDirectory(icon)}/${fileName}`;
                        return `<option value="${escapeHtml(icon)}" ${selectedIcon === icon ? 'selected' : ''}>${escapeHtml(label)}</option>`;
                    }).join('');
                }

                /**
                 * Codifica texto antes de inseri-lo em conteúdo HTML.
                 * @param {*} value - Valor que será exibido.
                 * @returns {string} Texto seguro para HTML.
                 */
                function escapeHtml(value) {
                    return String(value)
                        .replaceAll('&', '&amp;')
                        .replaceAll('<', '&lt;')
                        .replaceAll('>', '&gt;')
                        .replaceAll('"', '&quot;')
                        .replaceAll("'", '&#039;');
                }

                /**
                 * Retorna o nome amigável de um preset de rádio/visada.
                 * @param {string} presetId - Identificador do preset.
                 * @returns {string} Nome do preset ou o próprio identificador.
                 */
                function getRadioPresetLabel(presetId) {
                    return radioPresets.find(preset => preset.id === presetId)?.label || String(presetId || '');
                }

                /**
                 * Retorna o preset de rádio mais usado nas tarefas, ou o ótico se não houver histórico.
                 * @returns {string} Identificador do preset padrão.
                 */
                function getDefaultRadioPreset() {
                    const preferred = window.PlanMilT.localPreferences?.mostUsed('taskRadioPreset', 'optical');
                    return radioPresets.some(preset => preset.id === preferred) ? preferred : 'optical';
                }

                /**
                 * Retorna a altura de antena mais usada nas tarefas, ou 1,5 m se não houver histórico.
                 * @returns {number} Altura em metros.
                 */
                function getDefaultAntennaHeight() {
                    return window.PlanMilT.localPreferences?.mostUsed('taskAntennaHeight', 1.5) ?? 1.5;
                }

                /**
                 * Gera opções HTML para os presets RF e óticos.
                 * @param {string} selectedPreset - Identificador previamente selecionado.
                 * @returns {string} Opções do seletor.
                 */
                function getRadioTaskPresetOptions(selectedPreset) {
                    return radioPresets.map(preset => `
<option value="${escapeHtml(preset.id)}" ${selectedPreset === preset.id || (!selectedPreset && preset.id === getDefaultRadioPreset()) ? 'selected' : ''}>
${escapeHtml(preset.label)}
</option>`).join('');
                }

                /**
                 * Cria o campo de altura comum das antenas para análises de enlace.
                 * @param {string} inputId - Identificador do campo HTML.
                 * @param {Object} parameters - Parâmetros previamente salvos.
                 * @returns {string} Campo numérico de altura em metros.
                 */
                function getAntennaHeightField(inputId, parameters) {
                    return `
<div class="task-parameter-field">
<label for="${inputId}"><i class="fas fa-arrows-alt-v" aria-hidden="true"></i> Altura comum das antenas (m):</label>
<input id="${inputId}" class="swal2-input" type="number" min="0" step="0.1" value="${escapeHtml(parameters.antennaHeight ?? getDefaultAntennaHeight())}">
<small>A mesma altura será usada nas duas pontas do enlace e substituirá a altura definida pelo preset.</small>
</div>`;
                }

                /**
                 * Gera opções para as camadas disponíveis nas tarefas de rádio.
                 * @param {string} selectedLayer - Identificador da camada previamente selecionada.
                 * @returns {string} Opções do seletor.
                 */
                function getRadioTaskLayerOptions(selectedLayer) {
                    return `
<option value="drawnItems" ${selectedLayer !== 'planningSuggestions' ? 'selected' : ''}>Camada de Desenho Atual</option>
<option value="planningSuggestions" ${selectedLayer === 'planningSuggestions' ? 'selected' : ''}>Sugestão de Planejamento</option>`;
                }

                /**
                 * Atualiza seletores de ícones segundo a camada escolhida.
                 * @param {string} selectedTask - Identificador da tarefa exibida no formulário.
                 * @param {HTMLElement} root - Elemento DOM que contém os parâmetros da tarefa.
                 * @returns {void}
                 */
                function bindRadioTaskForm(selectedTask, root) {
                    const formConfig = {
                        findHighestPoint: { layer: '#iconLayerSelect', icons: ['#iconType'], previews: { '#iconType': '#iconTypeImage' } },
                        drawLinesBetweenIcons: { layer: '#iconLayerSelect', icons: ['#iconType'] },
                        connectDifferentIcons: {
                            layer: '#iconLayerSelect',
                            icons: ['#iconType1', '#iconType2'],
                            previews: { '#iconType1': '#iconType1Image', '#iconType2': '#iconType2Image' }
                        },
                        drawCoverageArea: { layer: '#coverageLayerSelect', icons: ['#iconTypesToCover'], multiple: ['#iconTypesToCover'] },
                        verifyRadioLinks: { layer: '#linkLayerSelect', icons: ['#linkIconType1', '#linkIconType2'] },
                        checkRouteCommunication: { layer: '#routeRadioLayer', icons: ['#routeStationIcon'] },
                        suggestRepeaterPositions: {
                            layerName: 'all',
                            icons: ['#repeaterTargetIcons'],
                            multiple: ['#repeaterTargetIcons']
                        },
                        compareRadioPresets: { layer: '#compareRadioLayer', icons: ['#compareRadioIcon1', '#compareRadioIcon2'] }
                    }[selectedTask];
                    if (!formConfig || !root) return;

                    const layerSelect = formConfig.layer ? root.querySelector(formConfig.layer) : null;
                    const status = root.querySelector('#radioTaskLayerStatus, #taskLayerStatus');
                    if (formConfig.layer && !layerSelect) return;
                    const catalogOptionsBySelector = new Map(formConfig.icons.map(selector => {
                        const select = root.querySelector(selector);
                        const options = Array.from(select?.options || []).map(option => ({
                            value: option.value,
                            label: option.textContent
                        }));
                        return [selector, options];
                    }));

                    const refreshIconOptions = () => {
                        const counts = getLayerIconCounts(layerSelect ? layerSelect.value : formConfig.layerName) || {};
                        const icons = Object.entries(counts).filter(([, count]) => count > 0);
                        for (const selector of formConfig.icons) {
                            const select = root.querySelector(selector);
                            if (!select) continue;
                            const previousValues = formConfig.multiple?.includes(selector)
                                ? Array.from(select.selectedOptions || []).map(option => option.value)
                                : [select.value];
                            if (layerSelect?.value === 'planningSuggestions') {
                                const catalogOptions = catalogOptionsBySelector.get(selector) || [];
                                const selectedValues = previousValues.filter(value =>
                                    catalogOptions.some(option => option.value === value)
                                );
                                if (selectedValues.length === 0 && catalogOptions.length > 0) {
                                    selectedValues.push(catalogOptions[0].value);
                                }
                                select.innerHTML = catalogOptions.map(option =>
                                    `<option value="${escapeHtml(option.value)}" ${selectedValues.includes(option.value) ? 'selected' : ''}>${escapeHtml(option.label)}</option>`
                                ).join('');
                                continue;
                            }
                            const availableValues = icons.map(([icon]) => icon);
                            const selectedValues = previousValues.filter(value => availableValues.includes(value));
                            if (selectedValues.length === 0 && icons.length > 0) selectedValues.push(icons[0][0]);
                            select.innerHTML = icons.length > 0
                                ? icons.map(([icon, count], index) => {
                                    const fileName = icon.substring(icon.lastIndexOf('/') + 1).split('.')[0];
                                    const name = icon.startsWith('data:image/') ? `Ícone ${index + 1}` : `${getIconDirectory(icon)}/${fileName}`;
                                    const label = `${name} (${count} ${count === 1 ? 'disponível' : 'disponíveis'})`;
                                    return `<option value="${escapeHtml(icon)}" ${selectedValues.includes(icon) ? 'selected' : ''}>${escapeHtml(label)}</option>`;
                                }).join('')
                                : '<option value="">Nenhum ícone encontrado nesta camada</option>';
                            if (icons.length === 0) select.value = '';
                            const preview = formConfig.previews?.[selector]
                                ? root.querySelector(formConfig.previews[selector])
                                : null;
                            if (preview && select.value) preview.src = select.value;
                        }

                        if (status) {
                            status.textContent = layerSelect?.value === 'planningSuggestions'
                                ? 'Todos os ícones do catálogo podem ser selecionados. A tarefa usará os marcadores criados nessa camada durante a execução.'
                                : icons.length > 0
                                ? selectedTask === 'suggestRepeaterPositions'
                                    ? `${icons.length} tipos de ícone encontrados nas camadas de desenho e de sugestões. Selecione um ou mais tipos para cobrir.`
                                    : `${icons.length} tipo${icons.length === 1 ? '' : 's'} de ícone encontrado${icons.length === 1 ? '' : 's'}. Os seletores mostram apenas marcadores desta camada e informam a quantidade disponível.`
                                : selectedTask === 'suggestRepeaterPositions'
                                    ? 'Nenhum marcador com ícone foi encontrado nas camadas de desenho ou de sugestões. Adicione unidades ao mapa antes de executar.'
                                    : 'Nenhum marcador com ícone foi encontrado nesta camada. Escolha outra camada ou adicione os ícones ao mapa antes de executar.';
                        }
                    };

                    if (layerSelect) layerSelect.addEventListener('change', refreshIconOptions);
                    refreshIconOptions();
                }

                /**
                 * Monta o formulário HTML apropriado para o tipo de tarefa selecionado.
                 * @param {string} selectedTask - Identificador do tipo de tarefa selecionado.
                 * @param {*} existingParameters - Parâmetros já salvos para preencher ou editar.
                 */
                async function getTaskParametersHtml(selectedTask, existingParameters = {}) {
                    switch (selectedTask) {
                        case 'findHighestPoint':
                            // Criar o select para selecionar a camada de origem dos ícones
                            const layerOptionsFind = {
                                'drawnItems': 'Camada de Desenho Atual',
                                'planningSuggestions': 'Sugestão de Planejamento'
                            };
                            const layerSelectHtmlFind = `
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="iconLayerSelect" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-layer-group" style="margin-right: 8px;"></i> Selecione a Camada de Origem dos Ícones:
            </label>
<select id="iconLayerSelect" class="swal2-input" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
${Object.entries(layerOptionsFind).map(([value, text]) => `
<option value="${value}" ${existingParameters.iconLayer === value ? 'selected' : ''}>
${text}
            </option>
`).join('')}
            </select>
            </div>
<div id="taskLayerStatus" role="status" style="margin: 6px 0 12px; font-size: 12px; color: #4b5563;"></div>
`;

                            // Obter a lista de ícones disponíveis para seleção
                            let iconListFind = await apiClient.getJson('symbols/icons.php')
                            .catch(error => {
                                console.error('Erro ao obter a lista de ícones:', error);
                                Swal.fire('Erro', 'Não foi possível obter a lista de ícones.', 'error');
                                return [];
                            });

                            if (!iconListFind || iconListFind.length === 0) {
                                return '<p style="text-align: center;"><i class="fas fa-exclamation-triangle" style="color: #dc3545;"></i> Nenhum ícone disponível.</p>';
                            }

                            // Criar as opções do select com os ícones disponíveis
                            let iconOptionsHtmlFind = '';
                            iconListFind.forEach(icon => {
                                const iconNameWithExtension = icon.substring(icon.lastIndexOf('/') + 1);
                                const iconName = iconNameWithExtension.split('.')[0];
                                iconOptionsHtmlFind += `
<option value="${escapeHtml(icon)}" ${existingParameters.iconType === icon ? 'selected' : ''}>
${escapeHtml(`${getIconDirectory(icon)}/${iconName}`)}
            </option>
`;
                            });


                            // Adicionar novos campos para quantidade de ícones e distância máxima entre eles
                            const newIconFieldsHtmlFind = `
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="numberOfNewIcons" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-plus-square" style="margin-right: 8px;"></i> Quantos Novos Ícones Deseja Colocar:
            </label>
<input id="numberOfNewIcons" class="swal2-input" type="number" min="1" value="${escapeHtml(existingParameters.numberOfNewIcons || 1)}" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
            </div>
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 20px;">
<label for="maxDistanceBetweenNewIcons" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-ruler-combined" style="margin-right: 8px;"></i> Distância Máxima entre Novos Ícones (km):
            </label>
<input id="maxDistanceBetweenNewIcons" class="swal2-input" type="number" min="0" step="0.1" value="${escapeHtml(existingParameters.maxDistanceBetweenNewIcons || 1)}" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
            </div>
`;

                            return `
${layerSelectHtmlFind}
<div id="taskLayerStatus" role="status" style="margin: 6px 0 12px; font-size: 12px; color: #4b5563;"></div>
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="iconType" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-icons" style="margin-right: 8px;"></i> Selecione o Tipo de Ícone Existente:
            </label>
<select id="iconType" class="swal2-input" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;"
onchange="document.getElementById('iconTypeImage').src = this.value">
${iconOptionsHtmlFind}
            </select>
<img id="iconTypeImage" src="${escapeHtml(existingParameters.iconType || iconListFind[0])}" alt="Ícone Selecionado" style="width: 24px; height: 24px; margin-left: 10px;">
            </div>
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="maxDistance" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-ruler-horizontal" style="margin-right: 8px;"></i> Distância Máxima (km):
            </label>
<input id="maxDistance" class="swal2-input" type="number" value="${escapeHtml(existingParameters.maxDistance || 10)}" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
            </div>
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="iconToInsert" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-plus-circle" style="margin-right: 8px;"></i> Selecione o Ícone para Inserir:
            </label>
${renderIconPickerField('iconToInsert', existingParameters.iconToInsert || iconListFind[0])}
            </div>
${newIconFieldsHtmlFind}
<div style="display: flex; justify-content: center; margin-top: 10px;">
            </div>
`;


                        case 'placeIcons':
                            // Obter a lista de ícones disponíveis para seleção
                            let iconListPlace = await apiClient.getJson('symbols/icons.php')
                            .catch(error => {
                                console.error('Erro ao obter a lista de ícones:', error);
                                Swal.fire('Erro', 'Não foi possível obter a lista de ícones.', 'error');
                                return [];
                            });

                            if (!iconListPlace || iconListPlace.length === 0) {
                                return '<p style="text-align: center;"><i class="fas fa-exclamation-triangle" style="color: #dc3545;"></i> Nenhum ícone disponível.</p>';
                            }


                            // Adicionar novos campos para quantidade máxima de ícones e distância mínima entre eles
                            const newIconFieldsHtmlPlace = `
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="maxNumberOfIcons" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-hashtag" style="margin-right: 8px;"></i> Quantidade Máxima de Ícones a Inserir:
            </label>
<input id="maxNumberOfIcons" class="swal2-input" type="number" min="1" value="${escapeHtml(existingParameters.maxNumberOfIcons || 10)}" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
            </div>
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 20px;">
<label for="minDistanceBetweenIcons" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-ruler-combined" style="margin-right: 8px;"></i> Distância Mínima entre Ícones (m):
            </label>
<input id="minDistanceBetweenIcons" class="swal2-input" type="number" min="0" step="1" value="${escapeHtml(existingParameters.minDistanceBetweenIcons || 100)}" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
            </div>
`;

                            return `
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="iconToInsert" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-plus-circle" style="margin-right: 8px;"></i> Selecione o Ícone para Inserir:
            </label>
${renderIconPickerField('iconToInsert', existingParameters.iconUrl || iconListPlace[0])}
            </div>
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="criteria" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-balance-scale" style="margin-right: 8px;"></i> Critério (elevação mínima):
            </label>
<input id="criteria" class="swal2-input" type="number" value="${escapeHtml(existingParameters.criteria || 100)}" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
            </div>
${newIconFieldsHtmlPlace}
`;


                        case 'drawLinesBetweenIcons':
                            // Obter as camadas disponíveis para selecionar
                            const layerOptionsLines = {
                                'drawnItems': 'Camada de Desenho Atual',
                                'planningSuggestions': 'Sugestão de Planejamento'
                            };
                            const layerSelectHtmlLines = `
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="iconLayerSelect" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-layer-group" style="margin-right: 8px;"></i> Selecione a Camada de Origem dos Ícones:
            </label>
<select id="iconLayerSelect" class="swal2-input" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
${Object.entries(layerOptionsLines).map(([value, text]) => `
<option value="${value}" ${existingParameters.iconLayer === value ? 'selected' : ''}>
${text}
            </option>
`).join('')}
            </select>
            </div>
`;

                            // Obter a lista de ícones disponíveis para seleção
                            let iconListLines = await apiClient.getJson('symbols/icons.php')
                            .catch(error => {
                                console.error('Erro ao obter a lista de ícones:', error);
                                Swal.fire('Erro', 'Não foi possível obter a lista de ícones.', 'error');
                                return [];
                            });

                            if (!iconListLines || iconListLines.length === 0) {
                                return '<p style="text-align: center;"><i class="fas fa-exclamation-triangle" style="color: #dc3545;"></i> Nenhum ícone disponível.</p>';
                            }

                            // Criar as opções do select com os ícones disponíveis (valor completo)
                            let iconOptionsHtmlLines = '';

                            iconListLines.forEach(icon => {
                                const iconNameWithExtension = icon.substring(icon.lastIndexOf('/') + 1);
                                const iconName = iconNameWithExtension.split('.')[0];
                                iconOptionsHtmlLines += `
<option value="${escapeHtml(icon)}" ${existingParameters.iconType === icon ? 'selected' : ''}>
${escapeHtml(`${getIconDirectory(icon)}/${iconName}`)}
            </option>
`;
                            });

                            // Adicionar novos campos para quantidade máxima de ligações e distância mínima entre linhas
                            const newLineFieldsHtml = `
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="maxConnectionsPerIcon" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-network-wired" style="margin-right: 8px;"></i> Quantidade Máxima de Ligações por Ícone:
            </label>
<input id="maxConnectionsPerIcon" class="swal2-input" type="number" min="1" value="${escapeHtml(existingParameters.maxConnectionsPerIcon || 3)}" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
            </div>
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 20px;">
<label for="minDistanceBetweenLines" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-ruler-combined" style="margin-right: 8px;"></i> Distância Mínima entre Ligações (m):
            </label>
<input id="minDistanceBetweenLines" class="swal2-input" type="number" min="0" step="1" value="${escapeHtml(existingParameters.minDistanceBetweenLines || 50)}" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
            </div>
`;

                            return `
${layerSelectHtmlLines}
<div id="taskLayerStatus" role="status" style="margin: 6px 0 12px; font-size: 12px; color: #4b5563;"></div>
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="iconType" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-link" style="margin-right: 8px;"></i> Selecione o Tipo de Ícones para Conectar:
            </label>
<select id="iconType" class="swal2-input" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;"
onchange="document.getElementById('iconTypeImage').src = this.value">
${iconOptionsHtmlLines}
            </select>
<img id="iconTypeImage" src="${escapeHtml(existingParameters.iconType || iconListLines[0])}" alt="Ícone Selecionado" style="width: 24px; height: 24px; margin-left: 10px;" onerror="this.src='symbols/default.svg'">
            </div>
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="maxDistance" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-ruler-horizontal" style="margin-right: 8px;"></i> Distância Máxima entre Ícones (km):
            </label>
<input id="maxDistance" class="swal2-input" type="number" value="${escapeHtml(existingParameters.maxDistance || 10)}" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
            </div>
${newLineFieldsHtml}
`;


                        case 'connectDifferentIcons':
                            // Obter as camadas disponíveis para selecionar
                            const layerOptionsConnect = {
                                'drawnItems': 'Camada de Desenho Atual',
                                'planningSuggestions': 'Sugestão de Planejamento'
                            };
                            const layerSelectHtmlConnect = `
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="iconLayerSelect" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-layer-group" style="margin-right: 8px;"></i> Selecione a Camada de Origem dos Ícones:
            </label>
<select id="iconLayerSelect" class="swal2-input" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
${Object.entries(layerOptionsConnect).map(([value, text]) => `
<option value="${value}" ${existingParameters.iconLayer === value ? 'selected' : ''}>
${text}
            </option>
`).join('')}
            </select>
            </div>
`;

                            // Obter a lista de ícones disponíveis para seleção
                            let iconListConnect = await apiClient.getJson('symbols/icons.php')
                            .catch(error => {
                                console.error('Erro ao obter a lista de ícones:', error);
                                Swal.fire('Erro', 'Não foi possível obter a lista de ícones.', 'error');
                                return [];
                            });

                            if (!iconListConnect || iconListConnect.length === 0) {
                                return '<p style="text-align: center;"><i class="fas fa-exclamation-triangle" style="color: #dc3545;"></i> Nenhum ícone disponível.</p>';
                            }

                            // Criar as opções do select com os ícones disponíveis
                            let iconOptionsHtmlConnect1 = '';
                            let iconOptionsHtmlConnect2 = '';
                            iconListConnect.forEach(icon => {
                                const iconNameWithExtension = icon.substring(icon.lastIndexOf('/') + 1);
                                const iconName = iconNameWithExtension.split('.')[0];
                                iconOptionsHtmlConnect1 += `
<option value="${escapeHtml(icon)}" ${existingParameters.iconType1 === icon ? 'selected' : ''}>
${escapeHtml(`${getIconDirectory(icon)}/${iconName}`)}
            </option>
`;
                                iconOptionsHtmlConnect2 += `
<option value="${escapeHtml(icon)}" ${existingParameters.iconType2 === icon ? 'selected' : ''}>
${escapeHtml(`${getIconDirectory(icon)}/${iconName}`)}
            </option>
`;
                            });

                            // Campos de limite de conexões e critério de seleção.
                            const newLineFieldsHtmlConnect = `
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="maxConnectionsSource" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-network-wired" style="margin-right: 8px;"></i> Máximo de conexões por Ícone Fonte (${escapeHtml(existingParameters.iconType1 || '')}):
            </label>
<input id="maxConnectionsSource" class="swal2-input" type="number" value="${escapeHtml(existingParameters.maxConnectionsSource || 2)}" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
            </div>
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="maxConnectionsTarget" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-network-wired" style="margin-right: 8px;"></i> Máximo de conexões por Ícone Alvo (${escapeHtml(existingParameters.iconType2 || '')}):
            </label>
<input id="maxConnectionsTarget" class="swal2-input" type="number" value="${escapeHtml(existingParameters.maxConnectionsTarget || 8)}" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
            </div>
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 20px;">
<label for="connectionCriterion" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-balance-scale" style="margin-right: 8px;"></i> Critério de Conexão:
            </label>
<select id="connectionCriterion" class="swal2-input" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
<option value="closest" ${existingParameters.connectionCriterion === 'closest' ? 'selected' : ''}>
Ícones mais próximos
            </option>
<option value="farthest" ${existingParameters.connectionCriterion === 'farthest' ? 'selected' : ''}>
Ícones mais distantes
            </option>
            </select>
            </div>
`;

                            return `
${layerSelectHtmlConnect}
<div id="taskLayerStatus" role="status" style="margin: 6px 0 12px; font-size: 12px; color: #4b5563;"></div>

<!-- Select para o Primeiro Tipo de Ícone com Imagem -->
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="iconType1" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-layer-group" style="margin-right: 8px;"></i> Selecione o Primeiro Tipo de Ícone:
            </label>
<select id="iconType1" class="swal2-input" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;"
onchange="document.getElementById('iconType1Image').src = this.value">
${iconOptionsHtmlConnect1}
            </select>
<img id="iconType1Image" src="${escapeHtml(existingParameters.iconType1 || iconListConnect[0])}" alt="Ícone Selecionado 1" style="width: 24px; height: 24px; margin-left: 10px;" onerror="this.src='symbols/default.svg'">
            </div>

<!-- Select para o Segundo Tipo de Ícone com Imagem -->
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="iconType2" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-layer-group" style="margin-right: 8px;"></i> Selecione o Segundo Tipo de Ícone:
            </label>
<select id="iconType2" class="swal2-input" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;"
onchange="document.getElementById('iconType2Image').src = this.value">
${iconOptionsHtmlConnect2}
            </select>
<img id="iconType2Image" src="${escapeHtml(existingParameters.iconType2 || iconListConnect[0])}" alt="Ícone Selecionado 2" style="width: 24px; height: 24px; margin-left: 10px;" onerror="this.src='symbols/default.svg'">
            </div>

<!-- Input para Distância Máxima entre Ícones -->
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="maxDistance" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-ruler-horizontal" style="margin-right: 8px;"></i> Distância Máxima entre Ícones (km):
            </label>
<input id="maxDistance" class="swal2-input" type="number" value="${escapeHtml(existingParameters.maxDistance || 10)}" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
            </div>

<!-- Inputs para Máximo de Conexões e Critério de Conexão -->
${newLineFieldsHtmlConnect}

`;

                        case 'drawCoverageArea':
                            // Dentro do case 'drawCoverageArea':
                            const layerOptionsCoverage = {
                                'drawnItems': 'Camada de Desenho Atual',
                                'planningSuggestions': 'Sugestão de Planejamento'
                            };

                            // Dentro do case 'drawCoverageArea':

                            const layerSelectHtmlCoverage = `
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="coverageLayerSelect" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-layer-group" style="margin-right: 8px;"></i> Selecione a Camada de Origem dos Desenhos:
            </label>
<select id="coverageLayerSelect" class="swal2-input" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
${Object.entries(layerOptionsCoverage).map(([value, text]) => `
<option value="${value}" ${existingParameters.coverageLayer === value ? 'selected' : ''}>
${text}
            </option>
`).join('')}
            </select>
            </div>
`;

                            // Obter a lista de ícones disponíveis
                            let iconListCoverage = await apiClient.getJson('symbols/icons.php')
                            .catch(error => {
                                console.error('Erro ao obter a lista de ícones:', error);
                                Swal.fire('Erro', 'Não foi possível obter a lista de ícones.', 'error');
                                return [];
                            });

                            if (!iconListCoverage || iconListCoverage.length === 0) {
                                return '<p style="text-align: center;"><i class="fas fa-exclamation-triangle" style="color: #dc3545;"></i> Nenhum ícone disponível.</p>';
                            }


                            // Criar as opções para os tipos de ícones a cobrir
                            let iconTypesToCoverOptions = '';
                            iconListCoverage.forEach(icon => {
                                const iconNameWithExtension = icon.substring(icon.lastIndexOf('/') + 1);
                                const iconName = iconNameWithExtension.split('.')[0];
                                try{
                                    iconTypesToCoverOptions += `
<option value="${escapeHtml(icon)}" ${existingParameters.iconTypesToCover.includes(icon) ? 'selected' : ''}>
${escapeHtml(`${getIconDirectory(icon)}/${iconName}`)}
            </option>

`;
                                } catch (e) {
                                    iconTypesToCoverOptions += `
<option value="${escapeHtml(icon)}">
${escapeHtml(`${getIconDirectory(icon)}/${iconName}`)}
            </option>

`;
                                }
                            });

                            return `
${layerSelectHtmlCoverage}
<div id="taskLayerStatus" role="status" style="margin: 6px 0 12px; font-size: 12px; color: #4b5563;"></div>

<!-- Select para o Ícone Central com Imagem -->
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="iconToInsert" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-map-marker-alt" style="margin-right: 8px;"></i> Selecione o Ícone Central:
            </label>
${renderIconPickerField('iconToInsert', existingParameters.iconUrl || iconListCoverage[0])}
            </div>

<!-- Input para Raio da Cobertura -->
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="radius" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-compass" style="margin-right: 8px;"></i> Raio da Cobertura (km):
            </label>
<input id="radius" class="swal2-input" type="number" value="${escapeHtml(existingParameters.radius || 10)}" style="flex: 1; margin-left: 10px; padding: 5px; border-radius: 4px;">
            </div>

<!-- Select Múltiplo para Tipos de Ícones a Cobrir -->
<div class="form-group" style="display: flex; align-items: center; margin-bottom: 15px;">
<label for="iconTypesToCover" style="flex: 0 0 40%; display: flex; align-items: center; font-weight: bold; font-size: 14px;">
<i class="fas fa-layer-group" style="margin-right: 8px;"></i> Tipos de Ícones a Cobrir (Seleção Múltipla):
            </label>
<select 
id="iconTypesToCover" 
class="swal2-input" 
multiple 
size="10" 
style="
flex: 1; 
margin-left: 10px; 
padding: 5px; 
border-radius: 4px; 
height: auto; /* Permite que a altura seja ajustada automaticamente */
max-height: 300px; /* Define uma altura máxima para evitar que a caixa fique muito grande */
overflow-y: auto; /* Adiciona rolagem vertical se houver muitas opções */
">
${iconTypesToCoverOptions}
            </select>
            </div>
`;

                        case 'verifyRadioLinks': {
                            const iconList = await apiClient.getJson('symbols/icons.php').catch(error => {
                                console.error('Erro ao obter a lista de ícones para enlaces:', error);
                                Swal.fire('Erro', 'Não foi possível obter a lista de ícones para verificar os enlaces.', 'error');
                                return [];
                            });
                            if (!Array.isArray(iconList) || iconList.length === 0) {
                                return '<p style="text-align: center;"><i class="fas fa-exclamation-triangle" style="color: #dc3545;"></i> Nenhum ícone disponível.</p>';
                            }

                            const makeIconOptions = selectedIcon => iconList.map(icon => {
                                const name = icon.substring(icon.lastIndexOf('/') + 1).split('.')[0];
                                const label = `${getIconDirectory(icon)}/${name}`;
                                return `<option value="${escapeHtml(icon)}" ${selectedIcon === icon ? 'selected' : ''}>${escapeHtml(label)}</option>`;
                            }).join('');
                            const presets = radioPresets.filter(preset => preset && preset.id && preset.label);
                            const presetOptions = presets.map(preset => `
<option value="${escapeHtml(preset.id)}" ${existingParameters.radioPreset === preset.id || (!existingParameters.radioPreset && preset.id === getDefaultRadioPreset()) ? 'selected' : ''}>
${escapeHtml(preset.label)}
</option>`).join('');

                            return `
<div class="task-parameter-form">
<div class="task-parameter-field">
<label for="linkLayerSelect"><i class="fas fa-layer-group" aria-hidden="true"></i> Camada de origem dos ícones:</label>
<select id="linkLayerSelect" class="swal2-input">
<option value="drawnItems" ${existingParameters.iconLayer !== 'planningSuggestions' ? 'selected' : ''}>Camada de Desenho Atual</option>
<option value="planningSuggestions" ${existingParameters.iconLayer === 'planningSuggestions' ? 'selected' : ''}>Sugestão de Planejamento</option>
</select>
</div>
<div id="radioTaskLayerStatus" class="task-parameter-status" role="status"></div>
<div class="task-parameter-field">
<label for="linkIconType1"><i class="fas fa-bullseye" aria-hidden="true"></i> Ícone de origem:</label>
<select id="linkIconType1" class="swal2-input">${makeIconOptions(existingParameters.iconType1 || iconList[0])}</select>
</div>
<div class="task-parameter-field">
<label for="linkIconType2"><i class="fas fa-crosshairs" aria-hidden="true"></i> Ícone de destino:</label>
<select id="linkIconType2" class="swal2-input">${makeIconOptions(existingParameters.iconType2 || iconList[0])}</select>
</div>
<div class="task-parameter-field">
<label for="linkRadioPreset"><i class="fas fa-broadcast-tower" aria-hidden="true"></i> Rádio ou visada:</label>
<select id="linkRadioPreset" class="swal2-input">${presetOptions}</select>
</div>
${getAntennaHeightField('linkAntennaHeight', existingParameters)}
<div class="task-parameter-field">
<label for="linkMaxDistance"><i class="fas fa-ruler-horizontal" aria-hidden="true"></i> Distância máxima entre unidades (km):</label>
<input id="linkMaxDistance" class="swal2-input" type="number" min="0.1" step="0.1" value="${escapeHtml(existingParameters.maxDistance || 20)}">
</div>
</div>
`;
                        }

                        case 'checkRouteCommunication':
                        case 'suggestRepeaterPositions':
                        case 'compareRadioPresets': {
                            const icons = await getRadioTaskIcons();
                            if (icons.length === 0) {
                                return '<p style="text-align: center;"><i class="fas fa-exclamation-triangle" style="color: #dc3545;"></i> Nenhum ícone disponível.</p>';
                            }
                            const defaultIcon = icons[0];
                            const layerOptions = getRadioTaskLayerOptions(existingParameters.iconLayer);
                            const stationOptions = getRadioTaskIconOptions(icons, existingParameters.stationIcon || existingParameters.iconType1 || defaultIcon);
                            const sourceOptions = getRadioTaskIconOptions(icons, existingParameters.iconType1 || defaultIcon);
                            const targetOptions = getRadioTaskIconOptions(icons, existingParameters.iconType2 || icons[Math.min(1, icons.length - 1)]);
                            const targetIconSelection = existingParameters.iconTypesToCover ||
                                [existingParameters.iconType1, existingParameters.iconType2].filter(Boolean);
                            const repeaterTargetOptions = icons.map(icon => {
                                const fileName = icon.substring(icon.lastIndexOf('/') + 1).split('.')[0];
                                const label = `${getIconDirectory(icon)}/${fileName}`;
                                return `<option value="${escapeHtml(icon)}" ${targetIconSelection.includes(icon) ? 'selected' : ''}>${escapeHtml(label)}</option>`;
                            }).join('');
                            const presetOptions = getRadioTaskPresetOptions(existingParameters.radioPreset);

                            if (selectedTask === 'checkRouteCommunication') {
                                return `
<div class="task-parameter-form">
<p class="task-parameter-description">Amostra as rotas da camada escolhida e verifica se cada ponto tem enlace viável com ao menos uma estação próxima.</p>
<div class="task-parameter-field">
<label for="routeRadioLayer"><i class="fas fa-layer-group" aria-hidden="true"></i> Camada com as estações e rotas:</label>
<select id="routeRadioLayer" class="swal2-input">${layerOptions}</select>
</div>
<div id="radioTaskLayerStatus" class="task-parameter-status" role="status"></div>
<div class="task-parameter-field">
<label for="routeStationIcon"><i class="fas fa-broadcast-tower" aria-hidden="true"></i> Ícone das estações:</label>
<select id="routeStationIcon" class="swal2-input">${stationOptions}</select>
</div>
<div class="task-parameter-field">
<label for="routeRadioPreset"><i class="fas fa-signal" aria-hidden="true"></i> Rádio ou visada:</label>
<select id="routeRadioPreset" class="swal2-input">${presetOptions}</select>
</div>
${getAntennaHeightField('routeAntennaHeight', existingParameters)}
<div class="task-parameter-field">
<label for="routeRadioMaxDistance"><i class="fas fa-ruler-horizontal" aria-hidden="true"></i> Distância máxima estação-rota (km):</label>
<input id="routeRadioMaxDistance" class="swal2-input" type="number" min="0.1" step="0.5" value="${escapeHtml(existingParameters.maxDistance || 20)}">
</div>
<div class="task-parameter-field">
<label for="routeRadioInterval"><i class="fas fa-grip-lines" aria-hidden="true"></i> Intervalo entre amostras (km):</label>
<input id="routeRadioInterval" class="swal2-input" type="number" min="0.1" step="0.1" value="${escapeHtml(existingParameters.sampleInterval || 2)}">
</div>
</div>
`;
                            }

                            if (selectedTask === 'suggestRepeaterPositions') {
                                return `
<div class="task-parameter-form">
<p class="task-parameter-description">Escolha um ou mais tipos de unidade que precisam de cobertura, o ícone da repetidora, o rádio ou visada e o alcance máximo. A tarefa calcula uma área de cobertura para cada unidade selecionada e procura os pontos de interseção para posicionar as repetidoras. São considerados marcadores nas camadas de desenho e de sugestões. Defina quantas posições quer sugerir e a distância mínima entre elas. Para escolher vários tipos, use Ctrl (Windows/Linux) ou Command (Mac) ao clicar.</p>
<div class="task-parameter-field task-parameter-field-wide">
<label for="repeaterTargetIcons"><i class="fas fa-bullseye" aria-hidden="true"></i> Ícones que precisam de cobertura:</label>
<select id="repeaterTargetIcons" class="swal2-input" multiple size="5">${repeaterTargetOptions}</select>
</div>
<div id="radioTaskLayerStatus" class="task-parameter-status" role="status"></div>
<div class="task-parameter-field">
<label for="repeaterIconUrl"><i class="fas fa-map-marker-alt" aria-hidden="true"></i> Ícone a colocar:</label>
${renderIconPickerField('repeaterIconUrl', existingParameters.repeaterIcon || existingParameters.candidateIcon || defaultIcon)}
</div>
<div class="task-parameter-field">
<label for="repeaterRadioPreset"><i class="fas fa-signal" aria-hidden="true"></i> Rádio ou visada:</label>
<select id="repeaterRadioPreset" class="swal2-input">${presetOptions}</select>
</div>
<div class="task-parameter-field">
<label for="repeaterPenetration">Penetração/Difração (somente RF):</label>
<select id="repeaterPenetration" class="swal2-input">
<option value="high" ${existingParameters.penetration === 'high' ? 'selected' : ''}>Alta (Otimista)</option>
<option value="medium" ${!existingParameters.penetration || existingParameters.penetration === 'medium' ? 'selected' : ''}>Média (Equilibrada)</option>
<option value="low" ${existingParameters.penetration === 'low' ? 'selected' : ''}>Baixa (Pessimista)</option>
</select>
<small>Estimativa terrestre simplificada; não representa construções, vegetação ou propagação ionosférica HF. Não se aplica à visada ótica.</small>
</div>
${getAntennaHeightField('repeaterAntennaHeight', existingParameters)}
<div class="task-parameter-field">
<label for="repeaterMaxDistance"><i class="fas fa-ruler-horizontal" aria-hidden="true"></i> Alcance máximo de cada enlace (km):</label>
<input id="repeaterMaxDistance" class="swal2-input" type="number" min="0.1" step="0.5" value="${escapeHtml(existingParameters.maxDistance || 20)}">
</div>
<div class="task-parameter-field">
<label for="repeaterMaxCount"><i class="fas fa-map-marker-alt" aria-hidden="true"></i> Máximo de repetidoras sugeridas (1–40):</label>
<input id="repeaterMaxCount" class="swal2-input" type="number" min="1" max="40" step="1" value="${escapeHtml(existingParameters.maxRepeaters ?? 10)}">
</div>
<div class="task-parameter-field">
<label for="repeaterMinDistance"><i class="fas fa-arrows-alt-h" aria-hidden="true"></i> Distância mínima entre repetidoras (km; 0 desativa):</label>
<input id="repeaterMinDistance" class="swal2-input" type="number" min="0" step="0.1" value="${escapeHtml(existingParameters.minimumRepeaterDistanceKm ?? 0.5)}">
</div>
</div>
`;
                            }

                            return `
<div class="task-parameter-form">
<p class="task-parameter-description">Compara todos os presets RF e óticos para os pares encontrados na região visível (até 30 pares por execução).</p>
<div class="task-parameter-field">
<label for="compareRadioLayer"><i class="fas fa-layer-group" aria-hidden="true"></i> Camada de origem dos ícones:</label>
<select id="compareRadioLayer" class="swal2-input">${layerOptions}</select>
</div>
<div id="radioTaskLayerStatus" class="task-parameter-status" role="status"></div>
<div class="task-parameter-field">
<label for="compareRadioIcon1"><i class="fas fa-bullseye" aria-hidden="true"></i> Ícone de origem:</label>
<select id="compareRadioIcon1" class="swal2-input">${sourceOptions}</select>
</div>
<div class="task-parameter-field">
<label for="compareRadioIcon2"><i class="fas fa-crosshairs" aria-hidden="true"></i> Ícone de destino:</label>
<select id="compareRadioIcon2" class="swal2-input">${targetOptions}</select>
</div>
${getAntennaHeightField('compareRadioAntennaHeight', existingParameters)}
<div class="task-parameter-field">
<label for="compareRadioMaxDistance"><i class="fas fa-ruler-horizontal" aria-hidden="true"></i> Distância máxima entre unidades (km):</label>
<input id="compareRadioMaxDistance" class="swal2-input" type="number" min="0.1" step="0.5" value="${escapeHtml(existingParameters.maxDistance || 20)}">
</div>
</div>
`;
                        }


                        default:
                            return '<p style="text-align: center;"><i class="fas fa-question-circle" style="color: #6c757d;"></i> Tarefa desconhecida.</p>';
                                        }
                }

                /**
                 * Valida e extrai os parâmetros preenchidos para a tarefa selecionada.
                 * @param {string} selectedTask - Identificador do tipo de tarefa selecionado.
                 * @param {*} existingParameters - Parâmetros já salvos para preencher ou editar.
                 */
                async function getTaskParametersValues(selectedTask, existingParameters) {
                    const values = await readTaskParameters(selectedTask, existingParameters);
                    if (values) {
                        window.PlanMilT.localPreferences?.recordUse('taskRadioPreset', values.radioPreset);
                        window.PlanMilT.localPreferences?.recordUse('taskAntennaHeight', values.antennaHeight);
                    }
                    return values;
                }

                /**
                 * Lê e valida os campos do formulário da tarefa selecionada.
                 * @param {string} selectedTask - Identificador da tarefa.
                 * @param {Object} existingParameters - Parâmetros já salvos.
                 * @returns {Promise<Object|null>} Parâmetros válidos ou nulo.
                 */
                async function readTaskParameters(selectedTask, existingParameters) {
                    const popup = Swal.getPopup();
                    switch (selectedTask) {
                        case 'findHighestPoint': {
                            const iconLayer = popup.querySelector('#iconLayerSelect').value;
                            const iconType = popup.querySelector('#iconType').value;
                            const maxDistance = parseFloat(popup.querySelector('#maxDistance').value);
                            const iconToInsert = popup.querySelector('#iconToInsert').value;
                            const numberOfNewIcons = parseInt(popup.querySelector('#numberOfNewIcons').value, 10);
                            const maxDistanceBetweenNewIcons = parseFloat(popup.querySelector('#maxDistanceBetweenNewIcons').value);

                            if (!iconLayer || !iconType || isNaN(maxDistance) || !iconToInsert || isNaN(numberOfNewIcons) || isNaN(maxDistanceBetweenNewIcons)) {
                                Swal.fire('Aviso', 'Preencha todos os campos corretamente.', 'warning');
                                return null;
                            }

                            return {
                                iconLayer,
                                iconType,
                                maxDistance,
                                iconToInsert,
                                numberOfNewIcons, // Novo parâmetro
                                maxDistanceBetweenNewIcons, // Novo parâmetro
                                area: existingParameters.area || null
                            };
                        }

                        case 'placeIcons': {
                            const iconUrl = popup.querySelector('#iconToInsert').value;
                            const criteria = parseFloat(popup.querySelector('#criteria').value);
                            const maxNumberOfIcons = parseInt(popup.querySelector('#maxNumberOfIcons').value, 10);
                            const minDistanceBetweenIcons = parseFloat(popup.querySelector('#minDistanceBetweenIcons').value);

                            if (!iconUrl || isNaN(criteria) || isNaN(maxNumberOfIcons) || isNaN(minDistanceBetweenIcons)) {
                                Swal.fire('Aviso', 'Preencha todos os campos corretamente.', 'warning');
                                return null;
                            }

                            return {
                                iconUrl,
                                criteria,
                                maxNumberOfIcons,           // Novo parâmetro
                                minDistanceBetweenIcons,    // Novo parâmetro
                                area: existingParameters.area || null
                            };
                        }

                        case 'drawLinesBetweenIcons': {
                            const iconLayer = popup.querySelector('#iconLayerSelect').value;
                            const iconType = popup.querySelector('#iconType').value;
                            const maxDistance = parseFloat(popup.querySelector('#maxDistance').value);
                            const maxConnectionsPerIcon = parseInt(popup.querySelector('#maxConnectionsPerIcon').value, 10);
                            const minDistanceBetweenLines = parseFloat(popup.querySelector('#minDistanceBetweenLines').value);

                            if (!iconLayer || !iconType || isNaN(maxDistance) || isNaN(maxConnectionsPerIcon) || isNaN(minDistanceBetweenLines)) {
                                Swal.fire('Aviso', 'Preencha todos os campos corretamente.', 'warning');
                                return null;
                            }

                            return {
                                iconLayer,
                                iconType,
                                maxDistance,
                                maxConnectionsPerIcon,     // Novo parâmetro
                                minDistanceBetweenLines,  // Novo parâmetro
                                area: existingParameters.area || null
                            };
                        }

                        case 'connectDifferentIcons': {
                            const iconLayerConnect = popup.querySelector('#iconLayerSelect').value;
                            const iconType1 = popup.querySelector('#iconType1').value;
                            const iconType2 = popup.querySelector('#iconType2').value;
                            const maxDistanceConnect = parseFloat(popup.querySelector('#maxDistance').value);
                            const maxConnectionsSource = parseInt(popup.querySelector('#maxConnectionsSource').value);
                            const maxConnectionsTarget = parseInt(popup.querySelector('#maxConnectionsTarget').value);
                            const connectionCriterion = popup.querySelector('#connectionCriterion').value;

                            if (!iconLayerConnect || !iconType1 || !iconType2 || isNaN(maxDistanceConnect) || isNaN(maxConnectionsSource) || isNaN(maxConnectionsTarget) || !connectionCriterion) {
                                await Swal.fire('Aviso', 'Preencha todos os campos corretamente.', 'warning');
                                return null;
                            }

                            return {
                                iconLayer: iconLayerConnect,
                                iconType1,
                                iconType2,
                                maxDistance: maxDistanceConnect,
                                maxConnectionsSource,
                                maxConnectionsTarget,
                                connectionCriterion,
                                area: existingParameters.area || null
                            };
                        }

                        case 'drawCoverageArea': {
                            const iconUrlCoverage = popup.querySelector('#iconToInsert').value;
                            const radius = parseFloat(popup.querySelector('#radius').value);

                            // Obter a camada selecionada para os desenhos
                            const coverageLayer = popup.querySelector('#coverageLayerSelect').value;

                            // Obter os ícones selecionados para cobrir
                            const iconTypesToCoverSelect = popup.querySelector('#iconTypesToCover');
                            const selectedOptions = Array.from(iconTypesToCoverSelect.selectedOptions);
                            const iconTypesToCover = selectedOptions.map(option => option.value);

                            if (!iconUrlCoverage || isNaN(radius) || !coverageLayer) {
                                await Swal.fire('Aviso', 'Preencha todos os campos corretamente.', 'warning');
                                return null;
                            }

                            return {
                                iconUrl: iconUrlCoverage,
                                radius,
                                iconTypesToCover,
                                coverageLayer, // Adicionado
                                area: existingParameters.area || null
                            };
                        }

                        case 'verifyRadioLinks': {
                            const iconLayer = popup.querySelector('#linkLayerSelect').value;
                            const iconType1 = popup.querySelector('#linkIconType1').value;
                            const iconType2 = popup.querySelector('#linkIconType2').value;
                            const radioPreset = popup.querySelector('#linkRadioPreset').value;
                            const maxDistance = parseFloat(popup.querySelector('#linkMaxDistance').value);
                            const antennaHeight = parseFloat(popup.querySelector('#linkAntennaHeight').value);
                            const availablePreset = radioPresets.some(preset => preset.id === radioPreset);

                            if (!iconLayer || !iconType1 || !iconType2 || !availablePreset || !Number.isFinite(maxDistance) || maxDistance <= 0 ||
                                !Number.isFinite(antennaHeight) || antennaHeight < 0) {
                                await Swal.fire('Aviso', 'Selecione os ícones e o perfil de rádio e informe uma distância máxima e altura de antena válidas.', 'warning');
                                return null;
                            }

                            return {
                                iconLayer,
                                iconType1,
                                iconType2,
                                radioPreset,
                                maxDistance,
                                antennaHeight,
                                area: existingParameters.area || null
                            };
                        }

                        case 'checkRouteCommunication': {
                            const iconLayer = popup.querySelector('#routeRadioLayer').value;
                            const stationIcon = popup.querySelector('#routeStationIcon').value;
                            const radioPreset = popup.querySelector('#routeRadioPreset').value;
                            const maxDistance = parseFloat(popup.querySelector('#routeRadioMaxDistance').value);
                            const sampleInterval = parseFloat(popup.querySelector('#routeRadioInterval').value);
                            const antennaHeight = parseFloat(popup.querySelector('#routeAntennaHeight').value);
                            if (!iconLayer || !stationIcon || !radioPresets.some(preset => preset.id === radioPreset) ||
                                !Number.isFinite(maxDistance) || maxDistance <= 0 ||
                                !Number.isFinite(sampleInterval) || sampleInterval < 0.1 ||
                                !Number.isFinite(antennaHeight) || antennaHeight < 0) {
                                await Swal.fire('Aviso', 'Informe estações, preset, alcance, intervalo e altura de antena válidos.', 'warning');
                                return null;
                            }
                            return { iconLayer, stationIcon, radioPreset, maxDistance, sampleInterval, antennaHeight, area: existingParameters.area || null };
                        }

                        case 'suggestRepeaterPositions': {
                            const repeaterIcon = popup.querySelector('#repeaterIconUrl').value;
                            const targetIcons = Array.from(popup.querySelector('#repeaterTargetIcons').selectedOptions)
                                .map(option => option.value)
                                .filter(Boolean);
                            const radioPreset = popup.querySelector('#repeaterRadioPreset').value;
                            const penetration = popup.querySelector('#repeaterPenetration').value;
                            const maxDistance = parseFloat(popup.querySelector('#repeaterMaxDistance').value);
                            const antennaHeight = parseFloat(popup.querySelector('#repeaterAntennaHeight').value);
                            const maxRepeaters = Number(popup.querySelector('#repeaterMaxCount').value);
                            const minimumRepeaterDistanceKm = parseFloat(popup.querySelector('#repeaterMinDistance').value);
                            if (!repeaterIcon || targetIcons.length === 0 ||
                                !radioPresets.some(preset => preset.id === radioPreset) || !['high', 'medium', 'low'].includes(penetration) ||
                                !Number.isFinite(maxDistance) || maxDistance <= 0 ||
                                !Number.isFinite(antennaHeight) || antennaHeight < 0 ||
                                !Number.isInteger(maxRepeaters) || maxRepeaters < 1 || maxRepeaters > 40 ||
                                !Number.isFinite(minimumRepeaterDistanceKm) || minimumRepeaterDistanceKm < 0) {
                                await Swal.fire('Aviso', 'Selecione os ícones que precisam de cobertura, o ícone a colocar, um preset e uma condição de penetração/difração; informe alcance, altura, quantidade máxima e distância mínima válidos.', 'warning');
                                return null;
                            }
                            return {
                                iconTypesToCover: targetIcons,
                                repeaterIcon,
                                radioPreset,
                                penetration,
                                maxDistance,
                                antennaHeight,
                                maxRepeaters,
                                minimumRepeaterDistanceKm,
                                area: existingParameters.area || null
                            };
                        }

                        case 'compareRadioPresets': {
                            const iconLayer = popup.querySelector('#compareRadioLayer').value;
                            const iconType1 = popup.querySelector('#compareRadioIcon1').value;
                            const iconType2 = popup.querySelector('#compareRadioIcon2').value;
                            const maxDistance = parseFloat(popup.querySelector('#compareRadioMaxDistance').value);
                            const antennaHeight = parseFloat(popup.querySelector('#compareRadioAntennaHeight').value);
                            if (!iconLayer || !iconType1 || !iconType2 || !Number.isFinite(maxDistance) || maxDistance <= 0 ||
                                !Number.isFinite(antennaHeight) || antennaHeight < 0) {
                                await Swal.fire('Aviso', 'Selecione os ícones e informe distância máxima e altura de antena válidas.', 'warning');
                                return null;
                            }
                            return { iconLayer, iconType1, iconType2, maxDistance, antennaHeight, area: existingParameters.area || null };
                        }


                        default:
                            Swal.fire('Erro', 'Tarefa desconhecida', 'error');
                            return null;
                                        }
                }

        return Object.freeze({
            getHtml: getTaskParametersHtml,
            getValues: getTaskParametersValues,
            bind: bindRadioTaskForm,
            getPresetLabel: getRadioPresetLabel
        });
    }
});
