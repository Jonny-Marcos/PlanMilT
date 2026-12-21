/**
 * @fileoverview Converte desenhos e camadas selecionadas para KML e gera o arquivo KMZ para download.
 * @exports window.PlanMilT.kmzExport
 * @requires Leaflet, JSZip e recursos opcionais de captura
 */
window.PlanMilT = window.PlanMilT || {};

window.PlanMilT.kmzExport = Object.freeze({
    /**
     * Define nomes locais estáveis para ícones incorporados ao KMZ.
     * @param {string} iconUrl - Endereço original ou imagem embutida.
     * @param {Array<string>} icons - Lista ordenada de ícones da exportação.
     * @returns {string} Caminho relativo no arquivo KMZ.
     */
    iconPath(iconUrl, icons) {
        if (iconUrl.startsWith('data:')) return `files/planmilt-symbol-${icons.indexOf(iconUrl) + 1}.png`;
        return `files/${iconUrl.split('/').pop().replace(/\.\w+$/, '.png')}`;
    },
    /**
     * Lista as camadas de imagem georreferenciada (temas) registradas e visíveis.
     * @param {Object} layerRegistry - Registro de camadas por nome.
     * @param {Object} map - Mapa Leaflet.
     * @returns {Array<{name: string, layer: Object}>} Camadas com URL e limites geográficos.
     */
    listImageOverlays(layerRegistry, map) {
        return Object.entries(layerRegistry)
            .filter(([, layer]) => layer && !layer.wmsParams && typeof layer.getBounds === 'function'
                && typeof layer._url === 'string' && layer._url && map.hasLayer(layer))
            .map(([name, layer]) => ({ name, layer }));
    },
    /**
     * Gera um GroundOverlay KML para uma imagem georreferenciada.
     * @param {string} name - Nome exibido.
     * @param {string} href - Caminho da imagem no KMZ.
     * @param {Object} bounds - Limites com getNorth/getSouth/getEast/getWest.
     * @returns {string} Elemento KML.
     */
    groundOverlayKml(name, href, bounds) {
        const text = String(name).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        return `<GroundOverlay><name>${text}</name><Icon><href>${href}</href></Icon><LatLonBox><north>${bounds.getNorth()}</north><south>${bounds.getSouth()}</south><east>${bounds.getEast()}</east><west>${bounds.getWest()}</west></LatLonBox></GroundOverlay>`;
    },
    /**
     * Conecta o botão de exportação e prepara a conversão e o download KMZ.
     * @param {Object} dependencies - Dependências externas necessárias para inicializar o módulo.
     * @param {Object} dependencies.map - Instância Leaflet do mapa principal.
     * @param {Object} dependencies.drawnItems - Grupo Leaflet com os elementos desenhados pelo usuário.
     * @param {Object} dependencies.layerRegistry - Registro das camadas disponíveis no mapa.
     * @param {HTMLElement} dependencies.button - Botão DOM que aciona o recurso.
     * @param {Object} dependencies.zipArchive - Biblioteca JSZip usada para gerar o arquivo compactado.
     * @param {Object} dependencies.sweetAlert - Interface SweetAlert para confirmação, carregamento e notificações.
     * @param {Function} dependencies.captureCanvas - Função que captura canvas para incluí-los na exportação.
     * @param {Function} dependencies.boundaryLayout - Calcula as lacunas dos limites no mapa.
     */
    attach({ map, drawnItems, layerRegistry, button, zipArchive, sweetAlert, captureCanvas, boundaryLayout }) {
        const JSZip = zipArchive;
        const Swal = sweetAlert;
        const html2canvas = captureCanvas;
        const SUGGESTION_FOLDER = 'Sugestão de Planejamento';

        /**
         * Baixa as imagens de temas visíveis no mapa para exportá-las georreferenciadas.
         * @returns {Promise<Array<{name: string, blob: Blob, extension: string, bounds: Object}>>}
         */
        async function collectThemeImages() {
            const images = [];
            for (const { name, layer } of window.PlanMilT.kmzExport.listImageOverlays(layerRegistry, map)) {
                try {
                    const response = await window.PlanMilT.apiClient.request(layer._url);
                    if (!response.ok) throw new Error(`HTTP ${response.status}`);
                    const blob = await response.blob();
                    const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif' }[blob.type] || 'png';
                    images.push({ name, blob, extension, bounds: layer.getBounds() });
                } catch (error) {
                    console.error('[PlanMilT][KMZ] Imagem de tema não exportada.', error);
                }
            }
            return images;
        }

            /**
             * Serializa os desenhos e inicia o download de um arquivo KMZ.
             */
            async function exportDrawingsToKMZ() {
                const trace = window.PlanMilT.debugLogger?.start('kmzExport.exportDrawingsToKMZ');
                try {
                    // Obtém os dados dos desenhos existentes
                    var geoJsonData = window.PlanMilT.geoJsonSerialization.toFeatureCollection(drawnItems, false);
                    const coverageFeatures = window.PlanMilT.geoJsonSerialization.toFeatureCollection(window.PlanMilT.coverageImage.getGroup()).features;

                    // Verifica se a camada "Sugestão de Planejamento" existe no layerRegistry
                    if (layerRegistry.hasOwnProperty("Sugestão de Planejamento")) {
                        var sugestaoLayer = layerRegistry["Sugestão de Planejamento"];

                        // Verifica se a camada possui layers internos
                        if (sugestaoLayer.getLayers && sugestaoLayer.getLayers().length > 0) {

                            // Obtém os dados da camada "Sugestão de Planejamento"
                            var sugestaoGeoJSON = window.PlanMilT.geoJsonSerialization.toFeatureCollection(sugestaoLayer, false);

                            // Verifica se há features no GeoJSON
                            if (sugestaoGeoJSON.features && sugestaoGeoJSON.features.length > 0) {
                                // Adiciona uma propriedade 'folderName' para agrupar em uma pasta
                                sugestaoGeoJSON.features.forEach(feature => {
                                    feature.properties.folderName = "Sugestão de Planejamento";
                                    // Garantir que cada feature tenha 'name' e 'description'
                                    feature.properties.name = feature.properties.name || "";
                                    feature.properties.description = feature.properties.description || "";
                                });

                                // Combina as features dos desenhos com as da camada "Sugestão de Planejamento"
                                geoJsonData.features = geoJsonData.features.concat(sugestaoGeoJSON.features);
                            }
                        }
                    }

                    const needsImage = feature => feature.properties?.tacticalGraphic
                        || feature.properties?.dashArray || feature.properties?.fillPattern;
                    const imageFeatures = geoJsonData.features.filter(needsImage);
                    geoJsonData.features = geoJsonData.features.filter(feature => !needsImage(feature));
                    const tacticalImages = [];
                    for (const folder of [undefined, SUGGESTION_FOLDER]) {
                        const group = imageFeatures.filter(feature => (feature.properties.folderName === SUGGESTION_FOLDER) === (folder === SUGGESTION_FOLDER));
                        if (!group.length) continue;
                        const rendered = await window.PlanMilT.kmzTacticalImages.render(group, map, boundaryLayout);
                        rendered.forEach(image => tacticalImages.push({ ...image, folder }));
                    }
                    const themeImages = await collectThemeImages();

                    // Converte GeoJSON para KML com ícones e estilos; feições com folderName ficam em pastas
                    var kmlData = geojsontokml(geoJsonData, {
                        documentName: 'A Escola da Tatica',
                        documentDescription: 'KMZ exportado por escoladatatica.fun'
                    });
                    const addOverlayKml = (overlay, folder) => {
                        if (!folder) {
                            kmlData = kmlData.replace('</Document>', `${overlay}\n</Document>`);
                            return;
                        }
                        const folderTag = `<Folder><name>${folder}</name>`;
                        if (!kmlData.includes(folderTag)) {
                            kmlData = kmlData.replace('</Document>', `${folderTag}\n</Folder>\n</Document>`);
                        }
                        const start = kmlData.indexOf(folderTag);
                        const end = kmlData.indexOf('</Folder>', start);
                        kmlData = `${kmlData.slice(0, end)}${overlay}\n${kmlData.slice(end)}`;
                    };

                        // Continua com a criação do ZIP e download
                        var zip = new JSZip();
                        tacticalImages.forEach((image, index) => {
                            const filename = `tactical/graphic-${index + 1}.png`;
                            zip.file(filename, image.blob);
                            const { north, south, east, west } = image.bounds;
                            const overlay = `<GroundOverlay><name>${image.name === 'Desenho com padrão' ? image.name : 'Gráfico tático'}</name><ExtendedData><Data name="planmilt-tactical-image"><value>1</value></Data></ExtendedData><Icon><href>${filename}</href></Icon><LatLonBox><north>${north}</north><south>${south}</south><east>${east}</east><west>${west}</west></LatLonBox></GroundOverlay>`;
                            addOverlayKml(overlay, image.folder);
                        });
                        themeImages.forEach((image, index) => {
                            const filename = `themes/theme-${index + 1}.${image.extension}`;
                            zip.file(filename, image.blob);
                            addOverlayKml(window.PlanMilT.kmzExport.groundOverlayKml(image.name, filename, image.bounds), undefined);
                        });
                        coverageFeatures.forEach((feature, index) => {
                            const data = feature.properties.coverageImage;
                            const filename = `coverage/coverage-${index + 1}.png`;
                            zip.file(filename, data.image.slice('data:image/png;base64,'.length), { base64: true });
                            const [[south, west], [north, east]] = data.bounds;
                            const description = data.mode === 'optical'
                                ? 'Amarelo: visada disponível.'
                                : 'Margem sobre a sensibilidade: verde ≥ 35 dB; verde-claro ≥ 25 dB; amarelo ≥ 15 dB; laranja ≥ 5 dB; vermelho &lt; 5 dB.';
                            const overlay = `<GroundOverlay><name>Cobertura estimada</name><description>${description} Resolução radial: ${data.resolutionKm.toPrecision(3)} km.</description><ExtendedData><Data name="planmilt-coverage"><value>1</value></Data><Data name="planmilt-mode"><value>${data.mode}</value></Data><Data name="planmilt-resolution-km"><value>${data.resolutionKm}</value></Data></ExtendedData><Icon><href>${filename}</href></Icon><LatLonBox><north>${north}</north><south>${south}</south><east>${east}</east><west>${west}</west></LatLonBox></GroundOverlay>`;
                            kmlData = kmlData.replace('</Document>', `${overlay}\n</Document>`);
                        });
                        zip.file("doc.kml", kmlData);

                        // Pergunta ao usuário se ele deseja adicionar imagens da camada atual
                        const result = await Swal.fire({
                            title: 'Adicionar Imagens ao KMZ?',
                            text: 'Você deseja adicionar imagens da camada atual, como as cartas do BDGEx? Isso pode aumentar o tamanho do arquivo.',
                            icon: 'question',
                            showCancelButton: true,
                            confirmButtonText: 'Sim, adicionar',
                            cancelButtonText: 'Não, obrigado'
                        });

                        if (result.isConfirmed) {
                            await addBDGExLayerToKMZ(zip);
                        }

                        // Baixa os ícones necessários, converte para PNG e adiciona ao zip
                        var uniqueIcons = [...new Set(geoJsonData.features.map(f => f.properties.iconUrl).filter(Boolean))];

                        await Promise.all(uniqueIcons.map(async (iconUrl) => {
                            let objectUrl;
                            try {
                                let imageUrl = iconUrl;
                                if (!iconUrl.startsWith('data:')) {
                                    const response = await window.PlanMilT.apiClient.request(iconUrl);
                                    if (!response.ok) {
                                        throw new Error(`Falha ao carregar o ícone (HTTP ${response.status}).`);
                                    }
                                    objectUrl = URL.createObjectURL(await response.blob());
                                    imageUrl = objectUrl;
                                }

                                // Converte a imagem para PNG
                                const img = document.createElement('img');
                                await new Promise((resolve, reject) => {
                                    img.onload = () => resolve();
                                    img.onerror = (err) => reject(err);
                                    img.src = imageUrl;
                                });

                                const canvas = document.createElement('canvas');
                                const ctx = canvas.getContext('2d');
                                canvas.width = img.width;
                                canvas.height = img.height;
                                ctx.drawImage(img, 0, 0);

                                const pngBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
                                if (!pngBlob) throw new Error('Não foi possível converter o ícone para PNG.');
                                zip.file(window.PlanMilT.kmzExport.iconPath(iconUrl, uniqueIcons), pngBlob);
                            } catch (error) {
                                console.error('Erro ao processar o ícone:', error);
                                if (iconUrl.startsWith('data:')) throw error;
                            } finally {
                                if (objectUrl) URL.revokeObjectURL(objectUrl);
                            }
                        }));

                        // Gera o arquivo KMZ e faz o download
                        try {
                            const content = await zip.generateAsync({ type: "blob" });
                            var link = document.createElement("a");
                            link.href = URL.createObjectURL(content);
                            link.download = "aescoladatatica.kmz";
                            link.click();
                            console.info('[PlanMilT][KMZ] Exportação concluída.', {
                                featureCount: geoJsonData.features.length,
                                iconCount: uniqueIcons.length
                            });
                            trace?.finish();
                        } catch (error) {
                            trace?.fail(error);
                            console.error("Erro ao gerar o KMZ:", error);
                            Swal.fire('Erro', 'Não foi possível gerar o arquivo KMZ.', 'error');
                        }
                    } catch (error) {
                        trace?.fail(error);
                        console.error("Erro na função exportDrawingsToKMZ:", error);
                        Swal.fire('Erro', `Não foi possível preparar a exportação KMZ. ${error.message}`, 'error');
                    }
                }







                /**
                 * Adiciona ao arquivo KMZ uma captura georreferenciada opcional da camada BDGEx.
                 * @param {Object} zip - Arquivo ZIP/KMZ atualmente processado.
                 */
                async function addBDGExLayerToKMZ(zip) {
                    // Utiliza SweetAlert2 para a escolha da qualidade
                    const { value: qualityOption } = await Swal.fire({
                        title: '<i class="fas fa-image" aria-hidden="true"></i> Escolha a qualidade da imagem',
                        customClass: { popup: 'planmilt-dialog planmilt-dialog-compact' },
                        text: 'Selecione a qualidade desejada para exportar as imagens.',
                        icon: 'question',
                        input: 'select',
                        inputOptions: {
                            high: 'Alta Qualidade (1m30s - 10MB)',
                            medium: 'Média Qualidade (40s - 5MB)',
                            low: 'Baixa Qualidade (20s - 2,5MB)'
                        },
                        inputPlaceholder: 'Selecione uma qualidade',
                        showCancelButton: true,
                        confirmButtonText: '<i class="fas fa-check" aria-hidden="true"></i> Confirmar',
                        cancelButtonText: '<i class="fas fa-times" aria-hidden="true"></i> Cancelar',
                        reverseButtons: true
                    });

                    // Define o número de divisões com base na escolha de qualidade
                    let divisions;
                    switch (qualityOption) {
                        case 'high':
                            divisions = 4; // Alta Qualidade: 4 divisões
                            break;
                        case 'medium':
                            divisions = 3; // Média Qualidade: 3 divisões
                            break;
                        case 'low':
                            divisions = 2; // Baixa Qualidade: 2 divisões
                            break;
                        default:
                            return; // Se o usuário cancelar, a função é encerrada
                                         }

                    const panels = [];
                    const mapElement = document.getElementById('map');
                    const originalZoom = map.getZoom();
                    const targetZoom = originalZoom + 2;
                    const bounds = map.getBounds();
                    const { north, south, east, west } = {
                        north: bounds.getNorth(),
                        south: bounds.getSouth(),
                        east: bounds.getEast(),
                        west: bounds.getWest()
                    };

                    const width = mapElement.offsetWidth;
                    const height = mapElement.offsetHeight;

                    const latStep = (north - south) / divisions;
                    const lonStep = (east - west) / divisions;

                    for (let i = 0; i < divisions; i++) {
                        for (let j = 0; j < divisions; j++) {
                            const panelNorth = north - i * latStep;
                            const panelSouth = north - (i + 1) * latStep;
                            const panelWest = west + j * lonStep;
                            const panelEast = west + (j + 1) * lonStep;
                            panels.push([[panelNorth, panelWest], [panelSouth, panelEast]]);
                        }
                    }

                    const images = [];
                    const elementsToHide = document.querySelectorAll('.leaflet-control, .leaflet-top, .leaflet-bottom, .leaflet-interactive');

                    // Oculta os elementos do Leaflet
                    elementsToHide.forEach(element => element.style.display = 'none');

                    // Garante que os elementos de texto estejam visíveis
                    const textElements = document.querySelectorAll('.custom-text-label');
                    textElements.forEach(element => element.style.display = 'block');

                    let cancelCapture = false; // Variável para controlar o cancelamento

                    // Configura a barra de progresso com SweetAlert2 e um botão de cancelamento
                    Swal.fire({
                        title: 'Capturando Imagens',
                        html: 'Progresso: <b>0%</b>',
                        icon: 'info',
                        allowOutsideClick: false,
                        showCancelButton: true, // Habilita o botão de cancelamento
                        cancelButtonText: 'Cancelar',
                        showConfirmButton: false, // Remove o botão de confirmação para evitar confusão
                        willOpen: () => {
                            Swal.showLoading();
                            // Listener para o botão de cancelar
                            Swal.getCancelButton().addEventListener('click', () => {
                                cancelCapture = true;
                                elementsToHide.forEach(element => element.style.display = ''); // Restaura os controles do mapa
                                Swal.close();
                            });
                        }
                    });


                    for (let index = 0; index < panels.length; index++) {
                        if (cancelCapture) break; // Verifica se o usuário cancelou

                        const panel = panels[index];
                        map.fitBounds(panel);
                        await new Promise(resolve => setTimeout(resolve, 5000)); // Aguarda o ajuste do mapa

                        const canvas = await html2canvas(mapElement, {
                            useCORS: true,
                            width: width,
                            height: height,
                            backgroundColor: null
                        });

                        images.push(canvas);

                        // Atualiza a barra de progresso
                        const progress = Math.round(((index + 1) / panels.length) * 100);
                        Swal.getHtmlContainer().querySelector('b').textContent = `${progress}%`;
                    }

                    if (cancelCapture) {
                        // Reexibe os elementos e restaura o zoom original caso o usuário cancele
                        elementsToHide.forEach(element => element.style.display = '');
                        map.setZoom(originalZoom);
                        map.fitBounds(bounds);
                        Swal.fire('Operação Cancelada', 'A captura das imagens foi cancelada.', 'info');
                        return;
                    }

                    // Exibe novamente os elementos do Leaflet
                    elementsToHide.forEach(element => element.style.display = '');

                    // Restaura o zoom original do mapa
                    map.setZoom(originalZoom);
                    map.fitBounds(bounds);

                    // Unir as imagens capturadas em uma única imagem
                    const finalCanvas = document.createElement('canvas');
                    finalCanvas.width = width * divisions;
                    finalCanvas.height = height * divisions;
                    const finalCtx = finalCanvas.getContext('2d');

                    images.forEach((canvas, index) => {
                        const row = Math.floor(index / divisions);
                        const col = index % divisions;
                        const x = col * width;
                        const y = row * height;
                        finalCtx.drawImage(canvas, x, y, width, height);
                    });

                    const jpegBlob = await new Promise(resolve => finalCanvas.toBlob(resolve, 'image/jpeg', 0.95));

                    // Adiciona a imagem ao zip
                    const imageName = 'BDGEx_CTM50.jpg';
                    zip.file(`files/${imageName}`, jpegBlob);

                    // Cria a entrada GroundOverlay para o KML
                    const groundOverlay = `
<GroundOverlay>
<name>Carta BDGEx</name>
<visibility>0</visibility>
<Icon>
<href>files/${imageName}</href>
<viewBoundScale>0.75</viewBoundScale>
            </Icon> 
<LatLonBox>
<north>${north}</north>
<south>${south}</south>
<east>${east}</east>
<west>${west}</west>
            </LatLonBox>
            </GroundOverlay>`;

                    // Adiciona o GroundOverlay ao KML existente
                    const kmlData = await zip.file("doc.kml").async("string");
                    const newKmlData = kmlData.replace('</Document>', `${groundOverlay}</Document>`);
                    zip.file("doc.kml", newKmlData);

                    // Fecha o SweetAlert2 ao finalizar
                    Swal.close();
                }















                /**
                 * Converte uma estrutura GeoJSON para a representação textual KML.
                 * @param {Object} geojson - Objeto GeoJSON a converter.
                 * @param {Object} options - Opções adicionais que personalizam a operação.
                 */
                function geojsontokml(geojson, options) {
                    const uniqueIcons = [...new Set(geojson.features.map(feature => feature.properties.iconUrl).filter(Boolean))];
                    const kmlHeader = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
<name>${options.documentName}</name>
<description>${options.documentDescription}</description>`;

                    const kmlFooter = `</Document></kml>`;

                    /**
                     * Converte uma cor hexadecimal e opacidade para o formato KML.
                     * @param {string} hex - Cor hexadecimal de origem.
                     * @param {number} opacity - Opacidade numérica entre zero e um.
                     */
                    function adjustColorOpacity(hex, opacity) {
                        const alpha = Math.round(opacity * 255).toString(16).padStart(2, '0');
                        const red = hex.slice(1, 3);
                        const green = hex.slice(3, 5);
                        const blue = hex.slice(5, 7);
                        return alpha + blue + green + red; // AABBGGRR
                    }

                    /**
                     * Remove marcação HTML para obter texto simples para o KML.
                     * @param {string} html - Marcação HTML a processar.
                     */
                    function stripHTML(html) {
                        let tmp = document.createElement("DIV");
                        tmp.innerHTML = html;
                        return tmp.textContent || tmp.innerText || "";
                    }

                    /**
                     * Serializa uma feição GeoJSON como um Placemark KML.
                     * @param {Object} feature - Feição GeoJSON associada à camada.
                     */
                    function createPlacemark(feature) {
                        const geometryType = feature.geometry.type;
                        const coordinates = feature.geometry.coordinates;
                        const properties = feature.properties;
                        const iconUrl = properties.iconUrl ? window.PlanMilT.kmzExport.iconPath(properties.iconUrl, uniqueIcons) : '';
                        const styleUrl = iconUrl ? `<styleUrl>#m_${iconUrl}</styleUrl>` : '';
                        const color = properties.color ? adjustColorOpacity(properties.color, 1.0) : 'ff000000';
                        const fillColorValue = properties.fillColor || properties.color;
                        const fillOpacity = Number.isFinite(properties.fillOpacity) ? properties.fillOpacity : 0.2;
                        const fillColor = fillColorValue ? adjustColorOpacity(fillColorValue, fillOpacity) : '33000000';
                        const lineColor = properties.color ? adjustColorOpacity(properties.color, 1.0) : 'ff000000';

                        if (geometryType === "Point") {
                            const textContent = properties.text ? stripHTML(properties.text) : '';
                            if (textContent) {
                                return `<Placemark>
<name>${textContent}</name>
<description>${properties.description || ''}</description>
<Style>
<IconStyle>
<Icon>
<href></href>
            </Icon>
            </IconStyle>
<LabelStyle>
<color>ff000000</color>
<scale>1</scale>
            </LabelStyle>
            </Style>
<Point>
<coordinates>${coordinates.join(',')}</coordinates>
            </Point>
            </Placemark>`;
                            } else {
                                return `<Placemark>
<name>${properties.name || ''}</name>
<description>${properties.description || ''}</description>
${styleUrl}
<Point>
<coordinates>${coordinates.join(',')}</coordinates>
            </Point>
            </Placemark>`;
                            }
                        } else if (geometryType === "LineString") {
                            const lineCoordinates = coordinates.map(coord => coord.join(',')).join(' ');
                            return `<Placemark>
<name>${properties.name || ''}</name>
<description>${properties.description || ''}</description>
<Style>
<LineStyle>
<color>${lineColor}</color>
<width>2</width>
            </LineStyle>
            </Style>
<LineString>
<coordinates>${lineCoordinates}</coordinates>
            </LineString>
            </Placemark>`;
                        } else if (geometryType === "MultiLineString") {
                            const lineStrings = coordinates.map(lineCoordinates => `<LineString>
<coordinates>${lineCoordinates.map(coord => coord.join(',')).join(' ')}</coordinates>
            </LineString>`).join('');
                            return `<Placemark>
<name>${properties.name || ''}</name>
<description>${properties.description || ''}</description>
<Style>
<LineStyle>
<color>${lineColor}</color>
<width>2</width>
            </LineStyle>
            </Style>
<MultiGeometry>${lineStrings}</MultiGeometry>
            </Placemark>`;
                        } else if (geometryType === "Polygon") {
                            const polygonCoordinates = coordinates.map((ring, index) => {
                                const boundary = index === 0 ? 'outerBoundaryIs' : 'innerBoundaryIs';
                                return `<${boundary}><LinearRing><coordinates>${ring.map(coord => coord.join(',')).join(' ')}</coordinates></LinearRing></${boundary}>`;
                            }).join('');
                            return `<Placemark>
<name>${properties.name || ''}</name>
<description>${properties.description || ''}</description>
<Style>
<LineStyle>
<color>${lineColor}</color>
            </LineStyle>
<PolyStyle>
<color>${fillColor}</color>
            </PolyStyle>
            </Style>
<Polygon>
${polygonCoordinates}
            </Polygon>
            </Placemark>`;
                        } else if (geometryType === "MultiPolygon") {
                            const polygons = coordinates.map(polygon => {
                                const polygonCoordinates = polygon.map((ring, index) => {
                                    const boundary = index === 0 ? 'outerBoundaryIs' : 'innerBoundaryIs';
                                    return `<${boundary}><LinearRing><coordinates>${ring.map(coord => coord.join(',')).join(' ')}</coordinates></LinearRing></${boundary}>`;
                                }).join('');
                                return `<Polygon>
${polygonCoordinates}
            </Polygon>`;
                            }).join('');
                            return `<Placemark>
<name>${properties.name || ''}</name>
<description>${properties.description || ''}</description>
<Style>
<LineStyle>
<color>${lineColor}</color>
            </LineStyle>
<PolyStyle>
<color>${fillColor}</color>
            </PolyStyle>
            </Style>
<MultiGeometry>${polygons}</MultiGeometry>
            </Placemark>`;
                        } else if (geometryType === "GeometryCollection") {
                            const children = feature.geometry.geometries
                                .map(geometry => createPlacemark({
                                    ...feature,
                                    geometry
                                }))
                                .filter(Boolean);
                            return children.join('');
                        }

                        return '';
                    }

                    /**
                     * Gera definições de estilo KML para os tipos de feição encontrados.
                     * @param {Array<*>} features - Feições GeoJSON a converter ou estilizar.
                     */
                    function createStyles(features) {
                        const styleIcons = [...new Set(features.map(f => f.properties.iconUrl).filter(Boolean))];
                        return styleIcons.map(iconUrl => {
                            const localUrl = window.PlanMilT.kmzExport.iconPath(iconUrl, uniqueIcons);
                            const symbolFeature = features.find(feature => feature.properties.iconUrl === iconUrl && feature.properties.militarySymbol);
                            const symbol = symbolFeature && symbolFeature.properties.militarySymbol;
                            const size = symbol && symbol.iconSize;
                            const anchor = symbol && symbol.iconAnchor;
                            const hotspot = Array.isArray(size) && Array.isArray(anchor) && size.length === 2 && anchor.length === 2 &&
                                size.every(value => Number.isFinite(value) && value > 0) && anchor.every(Number.isFinite)
                                ? `<hotSpot x="${anchor[0] / size[0]}" y="${1 - anchor[1] / size[1]}" xunits="fraction" yunits="fraction"/>`
                                : '<hotSpot x="0.5" y="0.5" xunits="fraction" yunits="fraction"/>';
                            return `
<Style id="${localUrl}">
<IconStyle>
<Icon>
<href>${localUrl}</href>
            </Icon>
${hotspot}
            </IconStyle>
<ListStyle>
<ItemIcon>
<href>${localUrl}</href>
            </ItemIcon>
            </ListStyle>
            </Style>
<StyleMap id="m_${localUrl}">
<Pair>
<key>normal</key>
<styleUrl>#${localUrl}</styleUrl>
            </Pair>
<Pair>
<key>highlight</key>
<styleUrl>#${localUrl}</styleUrl>
            </Pair>
            </StyleMap>`;
                        }).join('');
                    }

                    const escapeXml = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                    const folders = new Map();
                    let placemarks = '';
                    geojson.features.forEach(feature => {
                        const placemark = createPlacemark(feature);
                        const folder = feature.properties.folderName;
                        if (!folder) placemarks += placemark;
                        else folders.set(folder, (folders.get(folder) || '') + placemark);
                    });
                    folders.forEach((content, folder) => {
                        placemarks += `<Folder><name>${escapeXml(folder)}</name>\n${content}\n</Folder>`;
                    });
                    const styles = createStyles(geojson.features);

                    return `${kmlHeader}${styles}${placemarks}${kmlFooter}`;
                }

        button.addEventListener('click', exportDrawingsToKMZ);
        return Object.freeze({ geojsontokml });
    }
});
