/**
 * @fileoverview Ajusta o conteúdo de popups gerados pelo mapa e os limites de impressão/visualização.
 * @requires Leaflet e variáveis do mapa carregadas no escopo legado.
 */
            /**
             * Remove do popup as linhas sem valor para a feição atual.
             * @param {string} content - Conteúdo do popup que será filtrado.
             * @param {Object} feature - Feição GeoJSON associada à camada.
             */
            function removeEmptyRowsFromPopupContent(content, feature) {
                var tempDiv = document.createElement('div');
                tempDiv.innerHTML = content;
                var rows = tempDiv.querySelectorAll('tr');
                for (var i = 0; i < rows.length; i++) {
                    var td = rows[i].querySelector('td.visible-with-data');
                    var key = td ? td.id : '';
                    if (td && td.classList.contains('visible-with-data') && feature.properties[key] == null) {
                        rows[i].parentNode.removeChild(rows[i]);
                    }
                }
                return tempDiv.innerHTML;
            }




            document.querySelector(".leaflet-popup-pane").addEventListener("load", function(event) {
                var tagName = event.target.tagName,
                    popup = map._popup;
                // Also check if flag is already set.
                if (tagName === "IMG" && popup && !popup._updated) {
                    popup._updated = true; // Set flag to prevent looping.
                    popup.update();
                }
            }, true);


            /**
             * Traduz os textos do controle e dos popups de medição sem alterar a biblioteca vendorizada.
             * @param {HTMLElement} root - Raiz dos elementos gerados pelo controle de medição.
             */
            function translateMeasurementLabels(root) {
                var translations = {
                    'Measure distances and areas': 'Medir distâncias e áreas',
                    'Create a new measurement': 'Iniciar nova medição',
                    'Start creating a measurement by adding points to the map': 'Adicione pontos ao mapa para iniciar a medição.',
                    'Cancel': 'Cancelar',
                    'Finish measurement': 'Concluir medição',
                    'Last point': 'Último ponto',
                    'Path distance': 'Distância do percurso',
                    'Area': 'Área',
                    'Point location': 'Localização do ponto',
                    'Center on this location': 'Centralizar neste ponto',
                    'Delete': 'Excluir',
                    'Linear measurement': 'Medição linear',
                    'Center on this line': 'Centralizar nesta linha',
                    'Area measurement': 'Medição de área',
                    'Perimeter': 'Perímetro',
                    'Center on this area': 'Centralizar nesta área'
                };
                function translateNode(node) {
                    if (node.nodeType === 3) {
                        var text = node.nodeValue.trim();
                        if (translations[text]) {
                            node.nodeValue = node.nodeValue.replace(text, translations[text]);
                        } else if (text.endsWith(' Perimeter')) {
                            node.nodeValue = node.nodeValue.replace(/Perimeter(\s*)$/, 'Perímetro$1');
                        }
                    } else {
                        if (node.nodeType === 1 && node.getAttribute) {
                            var title = node.getAttribute('title');
                            if (translations[title]) node.setAttribute('title', translations[title]);
                        }
                        for (var index = 0; index < node.childNodes.length; index++) {
                            translateNode(node.childNodes[index]);
                        }
                    }
                }
                if (root) translateNode(root);
            }

            var measureControl = new L.Control.Measure({
                position: 'topright',
                primaryLengthUnit: 'meters',
                secondaryLengthUnit: 'kilometers',
                primaryAreaUnit: 'sqmeters',
                secondaryAreaUnit: 'hectares',
                activeColor: '#db4a29', // Cor das linhas ativas
                completedColor: '#9b2d14'
            });
            var updateMeasurementResults = measureControl._updateResults;
            measureControl._updateResults = function() {
                updateMeasurementResults.apply(this, arguments);
                translateMeasurementLabels(this.$results);
            };
            measureControl.addTo(map);
            translateMeasurementLabels(measureControl.getContainer());
            map.on('popupopen', function(event) {
                if (event.popup.options.className === 'leaflet-measure-resultpopup') {
                    translateMeasurementLabels(event.popup.getContent());
                }
            });

            // Personalizar o botão de alternância
            var measureToggleButton = document.getElementsByClassName('leaflet-control-measure-toggle')[0];
            measureToggleButton.innerHTML = '';
            measureToggleButton.className += ' fas fa-ruler';
            measureToggleButton.title = 'Medir distâncias e áreas';
            measureToggleButton.setAttribute('aria-label', 'Medir distâncias e áreas');



            var bounds_group = new L.featureGroup([]);
            /**
             * Ajusta os limites de visualização usados pelos controles do mapa.
             */
            function setBounds() {
            }



            // Adiciona o controle de escala ao mapa
            L.control.scale({maxWidth: 100, metric: true, imperial: false, position: 'bottomleft'}).addTo(map);

            // Controle de impressão em escala (A0/A1/A2/A3/A4)
            window.PlanMilT.mapPrint.attach({
                map: map, leaflet: L, Swal: Swal,
                localPreferences: window.PlanMilT.localPreferences,
                boundaryLayout: function (geometry, count, zoom) { return window.PlanMilT.boundaryLayout(geometry, count, zoom); }
            });








            // Função para salvar os desenhos via AJAX
