/**
 * @fileoverview Impressão do mapa em folhas A0/A1/A2/A3/A4: divide o quadro visível em quantas folhas forem
 * necessárias na escala escolhida (zoom atual ou 1:N), repetindo as camadas ativas, com escala gráfica e rodapé.
 * @exports window.PlanMilT.mapPrint
 * @requires Leaflet, leaflet.browser.print (apenas o controle e as rotinas de clonagem de camadas) e SweetAlert2
 */
window.PlanMilT = window.PlanMilT || {};

window.PlanMilT.mapPrint = (() => {
    const PAPER_SIZES_MM = Object.freeze({
        A0: Object.freeze({ width: 841, height: 1189 }),
        A1: Object.freeze({ width: 594, height: 841 }),
        A2: Object.freeze({ width: 420, height: 594 }),
        A3: Object.freeze({ width: 297, height: 420 }),
        A4: Object.freeze({ width: 210, height: 297 })
    });
    const PAGE_MARGIN_MM = 10;
    const FOOTER_HEIGHT_MM = 8;
    const FOOTER_TWO_LINES_MM = 12;
    const HEADER_HEIGHT_MM = 10;
    const OVERLAP_OPTIONS_MM = Object.freeze([0, 5, 10]);
    const TEXT_LIMITS = Object.freeze({ title: 80, header: 120, footerText: 120, date: 30 });
    // Folga de 1 mm evita que o conteúdo ultrapasse a área útil e gere uma folha em branco.
    const SAFETY_MM = 1;
    // Faixa de 4 mm junto ao papel que nenhuma marcação ocupa, pois muitas impressoras não imprimem ali.
    const UNPRINTABLE_MM = 4;
    const CSS_PIXELS_PER_MM = 96 / 25.4;
    const METERS_PER_PIXEL_AT_ZOOM_0 = 156543.03392804097;
    const SCALE_PRESETS = Object.freeze([5000, 10000, 25000, 50000, 100000, 250000, 500000]);
    const MIN_SCALE = 1000;
    const MAX_SCALE = 5000000;
    const MAX_SHEETS = 24;
    const TILE_WAIT_LIMIT_MS = 30000;
    const ORIENTATION_LABELS = Object.freeze({ portrait: 'retrato', landscape: 'paisagem' });

    /**
     * Calcula a área do mapa impresso dentro das margens de uma folha.
     * @param {string} paper - Folha (`A4` ou `A3`).
     * @param {string} orientation - `portrait` ou `landscape`.
     * @param {number} [footerMm] - Altura reservada ao rodapé (0 sem rodapé).
     * @param {number} [headerMm] - Altura reservada ao cabeçalho (0 sem cabeçalho).
     * @returns {{width: number, height: number}} Dimensões em milímetros.
     */
    function getMapAreaMm(paper, orientation, footerMm = 0, headerMm = 0) {
        const size = PAPER_SIZES_MM[paper];
        if (!size) throw new Error('Folha não suportada.');
        const short = size.width - 2 * PAGE_MARGIN_MM;
        const long = size.height - 2 * PAGE_MARGIN_MM;
        const reserved = SAFETY_MM + footerMm + headerMm;
        return orientation === 'landscape'
            ? { width: long, height: short - reserved }
            : { width: short, height: long - reserved };
    }

    /**
     * Converte o zoom Web Mercator na escala de impressão a 96 dpi CSS.
     * @param {number} zoom - Nível de zoom do Leaflet.
     * @param {number} latitude - Latitude em graus onde a escala é exata.
     * @returns {number} Denominador da escala (1:N).
     */
    function scaleForZoom(zoom, latitude) {
        const metersPerPixel = METERS_PER_PIXEL_AT_ZOOM_0 * Math.cos(latitude * Math.PI / 180) / 2 ** zoom;
        return metersPerPixel * CSS_PIXELS_PER_MM * 1000;
    }

    /**
     * Calcula o zoom (possivelmente fracionário) que produz a escala pedida.
     * @param {number} scale - Denominador da escala (1:N).
     * @param {number} latitude - Latitude em graus onde a escala é exata.
     * @returns {number} Nível de zoom do Leaflet.
     */
    function zoomForScale(scale, latitude) {
        const metersPerPixel = scale / 1000 / CSS_PIXELS_PER_MM;
        return Math.log2(METERS_PER_PIXEL_AT_ZOOM_0 * Math.cos(latitude * Math.PI / 180) / metersPerPixel);
    }

    /**
     * Calcula a extensão do terreno coberta por uma folha.
     * @param {number} scale - Denominador da escala (1:N).
     * @param {{width: number, height: number}} areaMm - Área do mapa em milímetros.
     * @returns {{width: number, height: number}} Dimensões em metros.
     */
    function getGroundSizeMeters(scale, areaMm) {
        return { width: areaMm.width * scale / 1000, height: areaMm.height * scale / 1000 };
    }

    /**
     * Arredonda uma escala aproximada a três algarismos significativos.
     * @param {number} scale - Denominador da escala.
     * @returns {number} Denominador arredondado.
     */
    function roundScale(scale) {
        const step = 10 ** Math.max(0, Math.floor(Math.log10(scale)) - 2);
        return Math.round(scale / step) * step;
    }

    /**
     * Formata uma escala como `1:50.000`.
     * @param {number} scale - Denominador da escala.
     * @returns {string} Escala formatada.
     */
    function formatScale(scale) {
        return `1:${Math.round(scale).toLocaleString('pt-BR')}`;
    }

    /**
     * Formata uma distância em metros ou quilômetros.
     * @param {number} meters - Distância em metros.
     * @returns {string} Distância formatada.
     */
    function formatDistance(meters) {
        if (meters < 1000) return `${Math.round(meters).toLocaleString('pt-BR')} m`;
        return `${(meters / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`;
    }

    /**
     * Divide o quadro visível do mapa em folhas contíguas, centralizando a grade sobre o quadro.
     * @param {Object} map - Mapa Leaflet (usa `getBounds`, `project` e `unproject`).
     * @param {number} zoom - Zoom (possivelmente fracionário) da impressão.
     * @param {{width: number, height: number}} areaMm - Área do mapa em cada folha, em milímetros.
     * @param {number} [overlapMm] - Faixa repetida entre folhas vizinhas, em milímetros.
     * @returns {{columns: number, rows: number, sheets: Array<{row: number, column: number, center: Object}>}} Grade de folhas, da esquerda para a direita e de cima para baixo.
     */
    function computeGrid(map, zoom, areaMm, overlapMm = 0) {
        const bounds = map.getBounds();
        const northWest = map.project(bounds.getNorthWest(), zoom);
        const southEast = map.project(bounds.getSouthEast(), zoom);
        const pageWidth = areaMm.width * CSS_PIXELS_PER_MM;
        const pageHeight = areaMm.height * CSS_PIXELS_PER_MM;
        const overlap = overlapMm * CSS_PIXELS_PER_MM;
        const stepX = pageWidth - overlap;
        const stepY = pageHeight - overlap;
        const width = southEast.x - northWest.x;
        const height = southEast.y - northWest.y;
        // A tolerância evita uma folha extra por erro de arredondamento em quadros que cabem exatamente.
        const columns = Math.max(1, Math.ceil((width - overlap) / stepX - 1e-6));
        const rows = Math.max(1, Math.ceil((height - overlap) / stepY - 1e-6));
        const originX = northWest.x + width / 2 - (columns * stepX + overlap) / 2;
        const originY = northWest.y + height / 2 - (rows * stepY + overlap) / 2;
        const sheets = [];
        for (let row = 0; row < rows; row++) {
            for (let column = 0; column < columns; column++) {
                sheets.push({
                    row, column,
                    center: map.unproject({ x: originX + column * stepX + pageWidth / 2, y: originY + row * stepY + pageHeight / 2 }, zoom)
                });
            }
        }
        return { columns, rows, sheets };
    }

    /**
     * Remove folhas sem desenho ou ícone visível e preserva sua posição na grade original.
     * @param {{columns: number, rows: number, sheets: Array<Object>}} grid - Grade completa.
     * @param {Function} isFilled - Verifica se uma folha tem conteúdo.
     * @returns {{columns: number, rows: number, sheets: Array<Object>, emptyNumbers: Array<number>, totalSheets: number}} Grade ativa.
     */
    function filterEmptySheets(grid, isFilled) {
        const totalSheets = grid.sheets.length;
        const emptyNumbers = [];
        const sheets = [];
        grid.sheets.forEach((sheet, index) => {
            const number = index + 1;
            const copy = { ...sheet, number };
            if (isFilled(copy)) sheets.push(copy);
            else emptyNumbers.push(number);
        });
        return { columns: grid.columns, rows: grid.rows, sheets, emptyNumbers, totalSheets };
    }

    /**
     * Verifica se camadas Leaflet visíveis têm desenho ou ícone dentro da folha.
     * @param {Object} map - Mapa Leaflet principal.
     * @param {Object} leaflet - Biblioteca Leaflet.
     * @param {{row: number, column: number, center: Object}} sheet - Folha da grade.
     * @param {number} zoom - Zoom da folha.
     * @param {{width: number, height: number}} areaMm - Área útil da folha em milímetros.
     * @returns {boolean} Verdadeiro quando há pelo menos um conteúdo visível na folha.
     */
    function sheetHasContent(map, leaflet, sheet, zoom, areaMm) {
        if (typeof leaflet.latLngBounds !== 'function') return true;
        const center = map.project(sheet.center, zoom);
        const width = areaMm.width * CSS_PIXELS_PER_MM;
        const height = areaMm.height * CSS_PIXELS_PER_MM;
        const northWest = map.unproject({ x: center.x - width / 2, y: center.y - height / 2 }, zoom);
        const southEast = map.unproject({ x: center.x + width / 2, y: center.y + height / 2 }, zoom);
        const sheetBounds = leaflet.latLngBounds(northWest, southEast);

        let filled = false;
        const inspect = layer => {
            if (filled || !map.hasLayer || map.hasLayer(layer) === false) return;
            if (layer instanceof leaflet.Popup || layer instanceof leaflet.Tooltip) return;
            if (leaflet.MetricGrid && layer instanceof leaflet.MetricGrid) return;
            if (leaflet.ImageOverlay && layer instanceof leaflet.ImageOverlay) return;
            if (typeof layer.getLatLng === 'function') {
                if (sheetBounds.contains(layer.getLatLng())) filled = true;
                return;
            }
            if (typeof layer.getBounds === 'function') {
                try {
                    const bounds = layer.getBounds();
                    if (bounds && typeof sheetBounds.intersects === 'function' && sheetBounds.intersects(bounds)) filled = true;
                    else if (bounds && typeof sheetBounds.contains === 'function' && sheetBounds.contains(bounds)) filled = true;
                } catch (error) {
                    // Camadas sem limites Leaflet válidos não podem contar como conteúdo.
                }
            }
        };
        for (const layer of Object.values(map._layers || {})) {
            if (typeof layer.eachLayer === 'function') {
                layer.eachLayer(inspect);
            } else {
                inspect(layer);
            }
            if (filled) break;
        }
        return filled;
    }

    /**
     * Valida as escolhas do formulário e resolve escala, zoom e grade de folhas.
     * @param {Object} input - Valores do formulário (`paper`, `orientation`, `scaleChoice`, `customScale`, `footer`, `overlap` e textos opcionais `title`, `header`, `footerText`, `date`).
     * @param {Object} context - Contexto do mapa (`latitude`, `currentZoom`, `minZoom`, `maxZoom`, `computeGrid` opcional).
     * @returns {{settings?: Object, error?: string}} Configuração pronta ou mensagem de erro.
     */
    function resolveSettings(input, context) {
        if (!PAPER_SIZES_MM[input.paper]) return { error: 'Escolha uma folha de A0 a A4.' };
        if (!ORIENTATION_LABELS[input.orientation]) return { error: 'Escolha a orientação da folha.' };
        let scale;
        let zoom;
        let approximate = false;
        if (input.scaleChoice === 'current') {
            zoom = context.currentZoom;
            scale = scaleForZoom(zoom, context.latitude);
            approximate = true;
        } else {
            scale = input.scaleChoice === 'custom' ? Number(input.customScale) : Number(input.scaleChoice);
            if (!Number.isInteger(scale) || scale < MIN_SCALE || scale > MAX_SCALE) {
                return { error: `Informe uma escala inteira entre ${formatScale(MIN_SCALE)} e ${formatScale(MAX_SCALE)}.` };
            }
            zoom = zoomForScale(scale, context.latitude);
            if (zoom < context.minZoom || zoom > context.maxZoom) {
                return { error: 'Esta escala não pode ser obtida no zoom suportado pelo mapa nesta latitude.' };
            }
        }
        const overlapMm = Number(input.overlap || 0);
        if (!OVERLAP_OPTIONS_MM.includes(overlapMm)) return { error: 'Escolha a sobreposição entre folhas.' };
        const footer = Boolean(input.footer);
        const text = {};
        for (const [key, limit] of Object.entries(TEXT_LIMITS)) text[key] = String(input[key] || '').trim().slice(0, limit);
        if (!footer) text.footerText = '';
        const headerMm = text.title || text.header ? HEADER_HEIGHT_MM : 0;
        const footerMm = footer ? (text.footerText ? FOOTER_TWO_LINES_MM : FOOTER_HEIGHT_MM) : 0;
        const areaMm = getMapAreaMm(input.paper, input.orientation, footerMm, headerMm);
        let grid = context.computeGrid ? context.computeGrid(zoom, areaMm, overlapMm) : null;
        if (grid && context.filterGrid) grid = context.filterGrid(grid, zoom, areaMm);
        if (grid && grid.sheets.length === 0) {
            return { error: 'Nenhuma folha contém desenhos ou ícones no quadro visível.' };
        }
        if (grid && grid.sheets.length > MAX_SHEETS) {
            return { error: `Esta escala exige ${grid.sheets.length} folhas (máximo ${MAX_SHEETS}). Aproxime o mapa ou use uma escala menor.` };
        }
        return {
            settings: {
                paper: input.paper, orientation: input.orientation, scale, zoom, approximate, footer,
                overlapMm, text, headerMm, footerMm, areaMm, groundMeters: getGroundSizeMeters(scale, areaMm), grid
            }
        };
    }

    /**
     * Monta o texto do rodapé de uma folha impressa.
     * @param {Object} settings - Configuração resolvida da impressão.
     * @param {{row: number, column: number}} [sheet] - Folha atual, para numerá-la.
     * @param {Date} [date] - Data de impressão.
     * @returns {string} Texto simples do rodapé.
     */
    function buildFooterText(settings, sheet, date = new Date()) {
        const scale = settings.approximate ? `Escala aproximada ${formatScale(roundScale(settings.scale))}`
            : `Escala ${formatScale(settings.scale)}`;
        const parts = [scale, `Folha ${settings.paper} ${ORIENTATION_LABELS[settings.orientation]}`];
        const grid = settings.grid;
        if (sheet && grid && (grid.totalSheets || grid.sheets.length) > 1) {
            const number = sheet.number || sheet.row * grid.columns + sheet.column + 1;
            parts.push(`Folha ${number} de ${grid.sheets.length} (linha ${sheet.row + 1}, coluna ${sheet.column + 1})`);
        }
        const customDate = settings.text && settings.text.date;
        parts.push(customDate ? `Data: ${customDate}` : `Impresso em ${date.toLocaleDateString('pt-BR')}`);
        return parts.join(' · ');
    }

    /**
     * Identifica as folhas vizinhas (numeradas a partir de 1) que devem ser coladas em cada borda e canto.
     * @param {{columns: number, rows: number}} grid - Grade de folhas.
     * @param {{row: number, column: number}} sheet - Folha atual.
     * @returns {Object<string, number|null>} Número da vizinha em `top`, `bottom`, `left`, `right` e cantos, ou null.
     */
    function getNeighbors(grid, sheet) {
        const at = (dRow, dColumn) => {
            const row = sheet.row + dRow;
            const column = sheet.column + dColumn;
            if (row < 0 || column < 0 || row >= grid.rows || column >= grid.columns) return null;
            return row * grid.columns + column + 1;
        };
        return {
            top: at(-1, 0), bottom: at(1, 0), left: at(0, -1), right: at(0, 1),
            topLeft: at(-1, -1), topRight: at(-1, 1), bottomLeft: at(1, -1), bottomRight: at(1, 1)
        };
    }

    /**
     * Gera o CSS da sobreposição de impressão (tela e `@media print`).
     * @param {Object} settings - Configuração resolvida da impressão.
     * @returns {string} Texto CSS.
     */
    function buildPrintCss(settings) {
        const size = PAPER_SIZES_MM[settings.paper];
        const landscape = settings.orientation === 'landscape';
        const pageWidth = landscape ? size.height : size.width;
        // 1 mm a menos evita que o arredondamento do navegador crie uma folha em branco.
        const pageHeight = (landscape ? size.width : size.height) - 1;
        return `#mapPrintSheets{position:fixed;inset:0;z-index:100000;overflow:auto;background:#6b7280;padding:56px 0 20px;font-family:sans-serif}
#mapPrintSheets .map-print-bar{position:fixed;top:0;left:0;right:0;height:44px;z-index:2;display:flex;align-items:center;gap:8px;padding:0 12px;background:#243447;color:#fff;font-size:14px}
#mapPrintSheets .map-print-bar button{height:30px;padding:0 12px;border:0;border-radius:6px;cursor:pointer;font:inherit}
#mapPrintSheets .map-print-sheet{position:relative;box-sizing:border-box;width:${pageWidth}mm;height:${pageHeight}mm;background:#fff;margin:0 auto 16px;box-shadow:0 2px 8px rgba(0,0,0,.4);overflow:hidden;color:#000}
#mapPrintSheets .map-print-map.leaflet-container{background:#fff}
#mapPrintSheets .map-print-map{position:absolute;z-index:0;left:${PAGE_MARGIN_MM}mm;top:${PAGE_MARGIN_MM}mm;outline:.25mm solid #444;outline-offset:-.25mm}
#mapPrintSheets .map-print-header{position:absolute;left:${PAGE_MARGIN_MM}mm;top:${PAGE_MARGIN_MM}mm;display:flex;flex-direction:column;justify-content:center;overflow:hidden;text-align:center;white-space:nowrap}
#mapPrintSheets .map-print-header b{font-size:14px;line-height:5mm}
#mapPrintSheets .map-print-header span{font-size:11px;line-height:5mm}
#mapPrintSheets .map-print-overlap{position:absolute;z-index:1;border:0 dashed #c00;pointer-events:none}
#mapPrintSheets .map-print-footer{position:absolute;left:${PAGE_MARGIN_MM}mm;font-size:12px;text-align:center;white-space:nowrap;overflow:hidden}
#mapPrintSheets .map-print-edge{position:absolute;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;white-space:nowrap;color:#000}
#mapPrintSheets .map-print-edge.top,#mapPrintSheets .map-print-edge.bottom{left:${PAGE_MARGIN_MM}mm;right:${PAGE_MARGIN_MM}mm;height:5mm}
#mapPrintSheets .map-print-edge.top{top:${UNPRINTABLE_MM}mm}
#mapPrintSheets .map-print-edge.bottom{bottom:${UNPRINTABLE_MM + 1}mm}
#mapPrintSheets .map-print-edge.left,#mapPrintSheets .map-print-edge.right{top:${PAGE_MARGIN_MM}mm;bottom:${PAGE_MARGIN_MM}mm;width:5mm;writing-mode:vertical-rl}
#mapPrintSheets .map-print-edge.left{left:${UNPRINTABLE_MM}mm;transform:rotate(180deg)}
#mapPrintSheets .map-print-edge.right{right:${UNPRINTABLE_MM}mm}
#mapPrintSheets .map-print-edge.corner{width:12mm;height:5mm;font-size:9px;font-weight:400}
#mapPrintSheets .map-print-edge.topLeft{left:${UNPRINTABLE_MM}mm;top:${UNPRINTABLE_MM}mm}
#mapPrintSheets .map-print-edge.topRight{right:${UNPRINTABLE_MM}mm;top:${UNPRINTABLE_MM}mm}
#mapPrintSheets .map-print-edge.bottomLeft{left:${UNPRINTABLE_MM}mm;bottom:${UNPRINTABLE_MM + 1}mm}
#mapPrintSheets .map-print-edge.bottomRight{right:${UNPRINTABLE_MM}mm;bottom:${UNPRINTABLE_MM + 1}mm}
#mapPrintSheets .map-print-index{padding:${PAGE_MARGIN_MM}mm;font-size:12px;line-height:1.4}
#mapPrintSheets .map-print-index h1{margin:0 0 2mm;font-size:22px}
#mapPrintSheets .map-print-index h2{margin:0 0 4mm;font-size:18px}
#mapPrintSheets .map-print-index p{margin:0 0 3mm}
#mapPrintSheets .map-print-index table{width:100%;table-layout:fixed;border-collapse:collapse;margin-top:4mm}
#mapPrintSheets .map-print-index td{border:.3mm solid #000;height:16mm;text-align:center;font-size:16px;font-weight:700}
#mapPrintSheets .map-print-index td small{display:block;font-size:9px;font-weight:400}
@media print{
html,body{height:auto!important;overflow:visible!important;background:#fff!important}
body>*:not(#mapPrintSheets){display:none!important}
#mapPrintSheets{position:static;inset:auto;overflow:visible;background:none;padding:0}
#mapPrintSheets .map-print-bar{display:none}
#mapPrintSheets .map-print-sheet{margin:0;box-shadow:none;break-after:page;page-break-after:always}
#mapPrintSheets .map-print-sheet:last-child{break-after:auto;page-break-after:auto}
@page{size:${settings.paper} ${settings.orientation};margin:0}
*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
}`;
    }

    /**
     * Gera o HTML do formulário de impressão.
     * @param {Object} context - Escala aproximada atual e orientação inicial.
     * @returns {string} HTML com estilos próprios do diálogo.
     */
    function buildDialogHtml({ currentScale, orientation, saved = {} }) {
        const escapeHtml = value => String(value || '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
        const selectedPaper = PAPER_SIZES_MM[saved.paper] ? saved.paper : 'A4';
        const selectedOrientation = saved.orientation || orientation;
        const selectedScale = saved.scaleChoice || 'current';
        const papers = Object.keys(PAPER_SIZES_MM).map(value => `<option value="${value}"${value === selectedPaper ? ' selected' : ''}>${value} (${PAPER_SIZES_MM[value].width} × ${PAPER_SIZES_MM[value].height} mm)</option>`).join('');
        const selected = value => (value === selectedOrientation ? ' selected' : '');
        const presets = SCALE_PRESETS.map(value => `<option value="${value}"${String(value) === selectedScale ? ' selected' : ''}>${formatScale(value)}</option>`).join('');
        return `<style>
.swal2-popup.map-print-modal{width:min(460px,calc(100vw - 28px))!important;padding:20px!important}
#mapPrintDialog{text-align:left;font:14px/1.45 sans-serif;color:#27364a}
#mapPrintDialog label{display:block;margin:10px 0 4px;font-size:13px;font-weight:600}
#mapPrintDialog select,#mapPrintDialog input[type=number],#mapPrintDialog input[type=text]{box-sizing:border-box;width:100%;height:40px;margin:0;padding:6px;border:1px solid #c5cad2;border-radius:6px;font:inherit}
#mapPrintDialog .map-print-check{display:flex;align-items:center;gap:8px;font-weight:400}
#mapPrintDialog .map-print-check input{width:17px;height:17px;margin:0;accent-color:#435f88}
#mapPrintDialog summary{margin-top:10px;font-size:13px;font-weight:600;cursor:pointer}
#mapPrintDialog #mapPrintSummary{margin:12px 0 6px;padding:8px 10px;background:#eef1f5;border-radius:6px}
#mapPrintDialog .map-print-hint{margin:6px 0 0;font-size:12px;color:#5b6778}
</style><div id="mapPrintDialog">
<label for="mapPrintPaper">Folha</label>
<select id="mapPrintPaper">${papers}</select>
<label for="mapPrintOrientation">Orientação</label>
<select id="mapPrintOrientation"><option value="portrait"${selected('portrait')}>Retrato</option><option value="landscape"${selected('landscape')}>Paisagem</option></select>
<label for="mapPrintScale">Escala</label>
<select id="mapPrintScale"><option value="current"${selectedScale === 'current' ? ' selected' : ''}>Zoom atual da tela (≈ ${formatScale(roundScale(currentScale))})</option>${presets}<option value="custom"${selectedScale === 'custom' ? ' selected' : ''}>Outra escala…</option></select>
<input id="mapPrintCustomScale" type="number" min="${MIN_SCALE}" max="${MAX_SCALE}" step="1" value="${escapeHtml(saved.customScale)}" placeholder="Ex.: 40000" aria-label="Denominador da escala" hidden>
<label for="mapPrintOverlap">Sobreposição entre folhas</label>
<select id="mapPrintOverlap"><option value="0"${String(saved.overlap || '') === '0' ? ' selected' : ''}>Nenhuma</option><option value="5"${String(saved.overlap || '5') === '5' ? ' selected' : ''}>5 mm (linha tracejada para alinhar)</option><option value="10"${String(saved.overlap || '') === '10' ? ' selected' : ''}>10 mm (linha tracejada para alinhar)</option></select>
<label class="map-print-check"><input id="mapPrintFooter" type="checkbox"${saved.footer === false ? '' : ' checked'}> Incluir escala gráfica e rodapé com a escala</label>
<details class="map-print-texts"><summary>Textos opcionais (título, cabeçalho, rodapé, data)</summary>
<label for="mapPrintTitle">Título</label><input id="mapPrintTitle" type="text" maxlength="${TEXT_LIMITS.title}" value="${escapeHtml(saved.title)}" placeholder="Ex.: Ataque coordenado">
<label for="mapPrintHeader">Cabeçalho</label><input id="mapPrintHeader" type="text" maxlength="${TEXT_LIMITS.header}" value="${escapeHtml(saved.header)}" placeholder="Ex.: 2º Pelotão · Exercício de campo">
<label for="mapPrintFooterText">Rodapé (linha adicional, exige o rodapé acima)</label><input id="mapPrintFooterText" type="text" maxlength="${TEXT_LIMITS.footerText}" value="${escapeHtml(saved.footerText)}" placeholder="Ex.: Fonte: levantamento do pelotão">
<label for="mapPrintDate">Data (vazio = data de hoje)</label><input id="mapPrintDate" type="text" maxlength="${TEXT_LIMITS.date}" value="${escapeHtml(saved.date)}" placeholder="Ex.: 25/11/2026">
</details>
<p id="mapPrintSummary" role="status"></p>
<p class="map-print-hint">Todo o quadro visível no mapa é impresso, em quantas folhas forem necessárias (até ${MAX_SHEETS}), com as camadas ativas. A escala é exata na latitude do centro do mapa. Na janela do navegador, use o mesmo papel e orientação, escala 100 % (sem “ajustar à página”) e desative cabeçalhos e rodapés.</p>
</div>`;
    }

    /**
     * Liga o controle de impressão ao mapa.
     * @param {Object} dependencies - `map`, `leaflet`, `Swal` e, opcionalmente, `doc`, `win` e `settleMs` (espera após o carregamento dos tiles).
     * @returns {{control: Object, open: Function, print: Function, close: Function}} Controle criado e ações disponíveis.
     */
    function attach({ map, leaflet, Swal, boundaryLayout, localPreferences, doc = document, win = window, settleMs = 800 }) {
        let session = null;

        /**
         * Informa se algum mapa de folha ainda carrega tiles.
         * @param {Array<Object>} maps - Mapas das folhas.
         * @returns {boolean} Verdadeiro enquanto houver carregamento.
         */
        function isLoading(maps) {
            return maps.some(sheetMap => Object.values(sheetMap._layers || {}).some(layer => layer._loading));
        }

        /**
         * Recria uma grade métrica (quadrículas UTM), que o plugin de impressão não sabe clonar.
         * Copia também as opções herdadas, pois o construtor UTM só guarda as informadas.
         * @param {Object} grid - Grade métrica do mapa principal.
         * @returns {Object} Nova grade com as mesmas opções.
         */
        function cloneMetricGrid(grid) {
            const options = {};
            for (const key in grid.options) options[key] = grid.options[key];
            return new leaflet.MetricGrid(options);
        }

        /**
         * Copia para o mapa da folha as camadas hoje visíveis no mapa principal.
         * @param {Object} sheetMap - Mapa da folha.
         * @returns {number} Quantidade de camadas que não puderam ser copiadas.
         */
        function copyLayers(sheetMap, zoom) {
            const utils = leaflet.BrowserPrint.Utils;
            let skipped = 0;
            for (const [name, pane] of Object.entries(map.getPanes())) {
                if (!sheetMap.getPane(name)) {
                    const created = sheetMap.createPane(name);
                    if (created && created.style && pane && pane.style) created.style.zIndex = pane.style.zIndex;
                }
            }
            for (const layer of Object.values(map._layers)) {
                if (layer instanceof leaflet.Popup || layer instanceof leaflet.Tooltip) continue;
                if (leaflet.MetricGrid && layer instanceof leaflet.MetricGrid) {
                    cloneMetricGrid(layer).addTo(sheetMap);
                    continue;
                }
                if (!utils.getType(layer)) continue;
                const clone = utils.cloneLayer(layer);
                if (!clone) {
                    skipped++;
                    continue;
                }
                clone.addTo(sheetMap);
                restyleBoundary(layer, clone, zoom);
                const tooltip = layer.getTooltip && layer.getTooltip();
                if (tooltip && clone.bindTooltip) clone.bindTooltip(tooltip.getContent(), tooltip.options);
            }
            return skipped;
        }

        /**
         * Recalcula as lacunas de um limite tático no zoom da folha: o padrão tracejado
         * é em pixels e, copiado do mapa na tela, não coincide com os símbolos impressos.
         * @param {Object} layer - Camada original do mapa.
         * @param {Object} clone - Cópia adicionada à folha.
         * @param {number} zoom - Zoom da folha.
         */
        function restyleBoundary(layer, clone, zoom) {
            const properties = layer.feature && layer.feature.properties;
            if (!boundaryLayout || !clone.setStyle || !properties || !properties.boundaryId
                || !properties.tacticalGraphic || properties.tacticalGraphic.name !== 'Boundary') return;
            try {
                const geometry = layer.toGeoJSON(false).geometry;
                if (!geometry || !/LineString/.test(geometry.type)) return;
                const count = Number((properties.tacticalGraphic.boundary || {}).count ?? 1);
                const layout = boundaryLayout(geometry, count, zoom);
                if (layout) clone.setStyle({ dashArray: layout.dashArray });
            } catch (error) {
                console.warn('[PlanMilT][Impressão] Não foi possível ajustar as lacunas de um limite.');
            }
        }

        /**
         * Cria um elemento com classe e texto opcionais.
         * @param {string} tag - Nome da tag.
         * @param {string} [className] - Classe CSS.
         * @param {string} [text] - Texto simples.
         * @returns {Object} Elemento criado.
         */
        function createElement(tag, className, text) {
            const element = doc.createElement(tag);
            if (className) element.className = className;
            if (text !== undefined) element.textContent = text;
            return element;
        }

        /**
         * Cria a página-índice com a tabela de montagem do mosaico.
         * @param {Object} settings - Configuração resolvida da impressão.
         * @returns {Object} Elemento da página.
         */
        function buildIndexPage(settings) {
            const grid = settings.grid;
            const page = createElement('div', 'map-print-sheet map-print-index');
            const text = settings.text || {};
            if (text.title) page.appendChild(createElement('h1', '', text.title));
            if (text.header) page.appendChild(createElement('p', '', text.header));
            page.appendChild(createElement('h2', '', 'Mapa de montagem do mosaico'));
            page.appendChild(createElement('p', '', `${grid.totalSheets || grid.sheets.length} posições no mosaico; ${grid.sheets.length} folhas impressas ${settings.paper} ${ORIENTATION_LABELS[settings.orientation]} (${grid.columns} colunas × ${grid.rows} linhas), `
                + `${settings.approximate ? 'escala aproximada ' + formatScale(roundScale(settings.scale)) : 'escala ' + formatScale(settings.scale)}.`));
            page.appendChild(createElement('p', '', 'Recorte as margens ao longo da moldura de cada folha e cole-as lado a lado, conforme a tabela. '
                + 'Em cada borda, a marcação indica o número da folha vizinha que deve ser colada ali; nos cantos, a folha diagonal.'
                + (settings.overlapMm ? ` A linha tracejada marca a faixa de ${settings.overlapMm} mm repetida na folha vizinha: alinhe as feições por ela.` : '')));
            const table = createElement('table');
            for (let row = 0; row < grid.rows; row++) {
                const tr = createElement('tr');
                for (let column = 0; column < grid.columns; column++) {
                    const number = row * grid.columns + column + 1;
                    const empty = (grid.emptyNumbers || []).includes(number);
                    const cell = createElement('td', '', empty ? '—' : String(number));
                    cell.appendChild(createElement('small', '', empty ? `Vazia · L${row + 1} · C${column + 1}` : `L${row + 1} · C${column + 1}`));
                    tr.appendChild(cell);
                }
                table.appendChild(tr);
            }
            page.appendChild(table);
            page.appendChild(createElement('p', '', `Cada folha cobre ${formatDistance(settings.groundMeters.width)} × ${formatDistance(settings.groundMeters.height)} no terreno.`));
            if (text.footerText) page.appendChild(createElement('p', '', text.footerText));
            return page;
        }

        /**
         * Adiciona à folha as marcações de colagem nas bordas e nos cantos.
         * @param {Object} sheetEl - Elemento da folha.
         * @param {Object} grid - Grade de folhas.
         * @param {{row: number, column: number}} sheet - Folha atual.
         */
        function addEdgeMarks(sheetEl, grid, sheet) {
            const neighbors = getNeighbors(grid, sheet);
            const arrows = { top: '▲', bottom: '▼', left: '◀', right: '▶' };
            for (const [position, number] of Object.entries(neighbors)) {
                if (number === null || (grid.emptyNumbers || []).includes(number)) continue;
                const corner = !(position in arrows);
                const text = corner ? `Folha ${number}` : `${arrows[position]} Cole a folha ${number} ${arrows[position]}`;
                sheetEl.appendChild(createElement('div', `map-print-edge ${position}${corner ? ' corner' : ''}`, text));
            }
        }

        /**
         * Desenha linhas tracejadas onde começa o conteúdo repetido da folha vizinha.
         * @param {Object} sheetEl - Elemento da folha.
         * @param {Object} grid - Grade de folhas.
         * @param {{row: number, column: number}} sheet - Folha atual.
         * @param {Object} settings - Configuração resolvida da impressão.
         * @param {number} mapTopMm - Distância do topo da folha até o mapa.
         */
        function addOverlapGuides(sheetEl, grid, sheet, settings, mapTopMm) {
            const overlap = settings.overlapMm;
            if (!overlap) return;
            const { width, height } = settings.areaMm;
            const neighbors = getNeighbors(grid, sheet);
            const guides = {
                left: [PAGE_MARGIN_MM + overlap, mapTopMm, 0, height, 'borderLeftWidth'],
                right: [PAGE_MARGIN_MM + width - overlap, mapTopMm, 0, height, 'borderLeftWidth'],
                top: [PAGE_MARGIN_MM, mapTopMm + overlap, width, 0, 'borderTopWidth'],
                bottom: [PAGE_MARGIN_MM, mapTopMm + height - overlap, width, 0, 'borderTopWidth']
            };
            for (const [side, [left, top, w, h, border]] of Object.entries(guides)) {
                if (neighbors[side] === null) continue;
                const guide = createElement('div', `map-print-overlap ${side}`);
                Object.assign(guide.style, { left: `${left}mm`, top: `${top}mm`, width: `${w}mm`, height: `${h}mm`, [border]: '0.3mm' });
                sheetEl.appendChild(guide);
            }
        }

        /** Remove a sobreposição de impressão e libera os mapas das folhas. */
        function close() {
            if (!session) return;
            const current = session;
            session = null;
            current.cancelled = true;
            clearTimeout(current.timer);
            win.removeEventListener('afterprint', current.onAfterPrint);
            current.maps.forEach(sheetMap => sheetMap.remove());
            current.overlay.remove();
            current.style.remove();
        }

        /**
         * Monta as folhas, espera os tiles e abre a impressão do navegador.
         * @param {Object} settings - Resultado de `resolveSettings`.
         * @returns {Promise<void>} Resolve quando a impressão do navegador for solicitada ou cancelada.
         */
        async function print(settings) {
            close();
            leaflet.BrowserPrint.Utils.initialize();
            const grid = settings.grid || computeGrid(map, settings.zoom, settings.areaMm, settings.overlapMm);
            const { footerMm, headerMm } = settings;
            const mapTopMm = PAGE_MARGIN_MM + headerMm;
            const style = doc.createElement('style');
            style.textContent = buildPrintCss(settings);
            doc.head.appendChild(style);
            const overlay = doc.createElement('div');
            overlay.id = 'mapPrintSheets';
            const bar = doc.createElement('div');
            bar.className = 'map-print-bar';
            const status = doc.createElement('span');
            const printButton = doc.createElement('button');
            printButton.textContent = 'Imprimir';
            printButton.disabled = true;
            const closeButton = doc.createElement('button');
            closeButton.textContent = 'Fechar';
            bar.append(status, printButton, closeButton);
            overlay.appendChild(bar);
            doc.body.appendChild(overlay);
            const current = { overlay, style, maps: [], timer: null, cancelled: false, onAfterPrint: () => close() };
            session = current;
            closeButton.addEventListener('click', close);
            printButton.addEventListener('click', () => win.print());
            win.addEventListener('afterprint', current.onAfterPrint);
            status.textContent = `Preparando ${grid.sheets.length} folha(s) ${settings.paper}…`;

            let skipped = 0;
            if (grid.sheets.length > 1) overlay.appendChild(buildIndexPage({ ...settings, grid }));
            for (const sheet of grid.sheets) {
                const sheetEl = createElement('div', 'map-print-sheet');
                const mapEl = createElement('div', 'map-print-map');
                mapEl.style.width = `${settings.areaMm.width}mm`;
                mapEl.style.height = `${settings.areaMm.height}mm`;
                mapEl.style.top = `${mapTopMm}mm`;
                sheetEl.appendChild(mapEl);
                if (headerMm) {
                    const headerEl = createElement('div', 'map-print-header');
                    headerEl.style.width = `${settings.areaMm.width}mm`;
                    headerEl.style.height = `${headerMm - 1}mm`;
                    if (settings.text.title) headerEl.appendChild(createElement('b', '', settings.text.title));
                    if (settings.text.header) headerEl.appendChild(createElement('span', '', settings.text.header));
                    sheetEl.appendChild(headerEl);
                }
                if (settings.footer) {
                    const base = buildFooterText(settings, sheet);
                    const footerEl = createElement('div', 'map-print-footer', settings.text.footerText ? undefined : base);
                    if (settings.text.footerText) {
                        footerEl.appendChild(createElement('div', '', base));
                        footerEl.appendChild(createElement('div', '', settings.text.footerText));
                    }
                    footerEl.style.top = `${mapTopMm + settings.areaMm.height}mm`;
                    footerEl.style.width = `${settings.areaMm.width}mm`;
                    footerEl.style.height = `${footerMm}mm`;
                    footerEl.style.lineHeight = settings.text.footerText ? `${footerMm / 2}mm` : `${footerMm}mm`;
                    sheetEl.appendChild(footerEl);
                }
                addOverlapGuides(sheetEl, grid, sheet, settings, mapTopMm);
                addEdgeMarks(sheetEl, grid, sheet);
                overlay.appendChild(sheetEl);
                const sheetMap = leaflet.map(mapEl, {
                    crs: map.options.crs, minZoom: map.getMinZoom(), maxZoom: map.getMaxZoom(), zoomSnap: 0,
                    zoomControl: false, attributionControl: false, dragging: false, keyboard: false,
                    scrollWheelZoom: false, touchZoom: false, doubleClickZoom: false, boxZoom: false, tap: false,
                    zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false
                });
                current.maps.push(sheetMap);
                sheetMap.setView(sheet.center, settings.zoom, { animate: false });
                if (typeof sheetMap.invalidateSize === 'function') sheetMap.invalidateSize({ pan: false, debounceMoveend: false });
                sheetMap.setView(sheet.center, settings.zoom, { animate: false });
                skipped += copyLayers(sheetMap, settings.zoom);
                if (settings.footer) {
                    leaflet.control.scale({ maxWidth: 150, metric: true, imperial: false, position: 'bottomleft' }).addTo(sheetMap);
                }
            }
            if (skipped) console.warn(`[PlanMilT][Impressão] ${skipped} camada(s) sem suporte à impressão foram omitidas.`);

            const startedAt = Date.now();
            await new Promise(resolve => {
                const poll = () => {
                    if (current.cancelled) return resolve();
                    if (isLoading(current.maps) && Date.now() - startedAt < TILE_WAIT_LIMIT_MS) {
                        current.timer = setTimeout(poll, 100);
                    } else {
                        current.timer = setTimeout(resolve, settleMs);
                    }
                };
                poll();
            });
            if (current.cancelled) return;
            status.textContent = `${grid.sheets.length} folha(s) ${settings.paper} · ${formatScale(settings.scale)}. Use Imprimir se a janela não abrir.`;
            printButton.disabled = false;
            win.print();
        }

        /**
         * Pergunta os parâmetros e inicia a impressão.
         * @returns {Promise<Object|null>} Configuração usada ou null ao cancelar.
         */
        async function open() {
            const latitude = map.getCenter().lat;
            const size = map.getSize();
            const context = {
                latitude, currentZoom: map.getZoom(), minZoom: map.getMinZoom(), maxZoom: map.getMaxZoom(),
                computeGrid: (zoom, areaMm, overlapMm) => computeGrid(map, zoom, areaMm, overlapMm),
                filterGrid: (grid, zoom, areaMm) => filterEmptySheets(grid, sheet => sheetHasContent(map, leaflet, sheet, zoom, areaMm))
            };
            const readForm = () => {
                const value = id => doc.getElementById(id);
                const text = id => { const element = value(id); return element ? element.value : ''; };
                return resolveSettings({
                    overlap: text('mapPrintOverlap'), title: text('mapPrintTitle'), header: text('mapPrintHeader'),
                    footerText: text('mapPrintFooterText'), date: text('mapPrintDate'),
                    paper: value('mapPrintPaper').value, orientation: value('mapPrintOrientation').value,
                    scaleChoice: value('mapPrintScale').value, customScale: value('mapPrintCustomScale').value,
                    footer: value('mapPrintFooter').checked
                }, context);
            };
            const saved = localPreferences ? {
                paper: localPreferences.getUi('printPaper', 'A4'),
                orientation: localPreferences.getUi('printOrientation', size.x > size.y ? 'landscape' : 'portrait'),
                scaleChoice: localPreferences.getUi('printScaleChoice', 'current'),
                customScale: localPreferences.getUi('printCustomScale', ''),
                overlap: localPreferences.getUi('printOverlap', '5'),
                footer: localPreferences.getUi('printFooter', true),
                title: localPreferences.getUi('printTitle', ''),
                header: localPreferences.getUi('printHeader', ''),
                footerText: localPreferences.getUi('printFooterText', ''),
                date: localPreferences.getUi('printDate', '')
            } : {};
            const result = await Swal.fire({
                title: '<i class="fas fa-print" aria-hidden="true"></i> Imprimir mapa',
                customClass: { popup: 'map-print-modal planmilt-dialog' },
                html: buildDialogHtml({
                    currentScale: scaleForZoom(context.currentZoom, latitude),
                    orientation: size.x > size.y ? 'landscape' : 'portrait',
                    saved
                }),
                showCancelButton: true,
                confirmButtonText: '<i class="fas fa-print" aria-hidden="true"></i> Imprimir',
                cancelButtonText: '<i class="fas fa-times" aria-hidden="true"></i> Cancelar',
                reverseButtons: true,
                didOpen: () => {
                    const summary = doc.getElementById('mapPrintSummary');
                    const custom = doc.getElementById('mapPrintCustomScale');
                    const refresh = () => {
                        custom.hidden = doc.getElementById('mapPrintScale').value !== 'custom';
                        const { settings, error } = readForm();
                        if (error) {
                            summary.textContent = custom.hidden || custom.value ? error : 'Informe a escala desejada.';
                            return;
                        }
                        const count = settings.grid.sheets.length;
                        summary.textContent = `${settings.approximate ? 'Escala aproximada' : 'Escala'} `
                            + `${formatScale(settings.approximate ? roundScale(settings.scale) : settings.scale)} · `
                            + `${count} folha${count > 1 ? 's' : ''} (${settings.grid.columns} × ${settings.grid.rows})`
                            + `${settings.overlapMm ? `, sobreposição de ${settings.overlapMm} mm` : ''}; cada uma cobre `
                            + `${formatDistance(settings.groundMeters.width)} × ${formatDistance(settings.groundMeters.height)}.`;
                    };
                    for (const id of ['mapPrintPaper', 'mapPrintOrientation', 'mapPrintScale', 'mapPrintFooter', 'mapPrintOverlap']) {
                        const element = doc.getElementById(id);
                        if (element) element.addEventListener('change', refresh);
                    }
                    for (const id of ['mapPrintCustomScale', 'mapPrintTitle', 'mapPrintHeader', 'mapPrintFooterText', 'mapPrintDate']) {
                        const element = doc.getElementById(id);
                        if (element) element.addEventListener('input', refresh);
                    }
                    refresh();
                },
                preConfirm: () => {
                    const { settings, error } = readForm();
                    if (error) {
                        Swal.showValidationMessage(error);
                        return false;
                    }
                    if (localPreferences) {
                        localPreferences.setUi('printPaper', settings.paper);
                        localPreferences.setUi('printOrientation', settings.orientation);
                        localPreferences.setUi('printScaleChoice', doc.getElementById('mapPrintScale').value);
                        localPreferences.setUi('printCustomScale', doc.getElementById('mapPrintCustomScale').value);
                        localPreferences.setUi('printOverlap', String(settings.overlapMm));
                        localPreferences.setUi('printFooter', settings.footer);
                        localPreferences.setUi('printTitle', settings.text.title);
                        localPreferences.setUi('printHeader', settings.text.header);
                        localPreferences.setUi('printFooterText', settings.text.footerText);
                        localPreferences.setUi('printDate', settings.text.date);
                    }
                    return settings;
                }
            });
            if (!result.isConfirmed) return null;
            try {
                await print(result.value);
            } catch (error) {
                close();
                console.error('[PlanMilT][Impressão] Falha ao preparar a impressão.', error);
                await Swal.fire('Erro', 'Não foi possível preparar a impressão do mapa.', 'error');
                return null;
            }
            return result.value;
        }

        const entry = leaflet.BrowserPrint.Mode.Portrait('A4', { title: 'Imprimir mapa', action: () => () => { open(); } });
        const control = leaflet.control.browserPrint({
            position: 'topright', title: 'Imprimir mapa (A4/A3, em escala)', printModes: [entry]
        }).addTo(map);
        return { control, open, print, close };
    }

    return Object.freeze({
        PAPER_SIZES_MM, PAGE_MARGIN_MM, OVERLAP_OPTIONS_MM, SCALE_PRESETS, MAX_SHEETS, getMapAreaMm, scaleForZoom, zoomForScale,
        getGroundSizeMeters, roundScale, formatScale, formatDistance, computeGrid, getNeighbors, resolveSettings,
        buildFooterText, filterEmptySheets, sheetHasContent, attach
    });
})();
