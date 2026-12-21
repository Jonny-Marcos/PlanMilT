/**
 * @fileoverview Apresenta boas-vindas e mantém uma lista local de planejamentos recentes.
 * @exports window.PlanMilT.welcome
 * @requires SweetAlert2 e localStorage
 */
window.PlanMilT = window.PlanMilT || {};

window.PlanMilT.welcome = (() => {
    const key = `planmilt.welcome.v1:${new URL('.', window.location.href).pathname}`;
    const limit = 10;
    const tips = [
        'Use o ícone de olho para mostrar ou ocultar os controles do mapa.',
        'Clique com o botão direito ou mantenha o toque no mapa para consultar coordenadas e elevação.',
        'Na predição de cobertura, escolha menos radiais para obter um resultado mais rápido.',
        'Clique em uma cobertura RF recente para consultar a potência recebida aproximada.',
        'O KMZ exportado inclui as imagens das coberturas salvas no planejamento.',
        'No seletor de imagens, escolha Criar tema para posicionar e ajustar uma imagem no mapa.',
        'Use Simbologia militar para pesquisar gráficos táticos e visualizar o símbolo antes de desenhar.',
        'Antes de executar análises RF ou óticas, enquadre no mapa a região de interesse.',
        'Se faltar um arquivo de elevação, o PlanMilT tenta baixá-lo e oferece envio manual em caso de falha.'
    ];

    /**
     * Lê as preferências locais sem impedir o uso do mapa em caso de falha.
     * @returns {Object} Preferência de exibição e planejamentos recentes.
     */
    function read() {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return { hidden: false, recent: [] };
            const value = JSON.parse(raw);
            if (!value || typeof value !== 'object' || typeof value.hidden !== 'boolean' || !Array.isArray(value.recent) ||
                value.recent.some(item => !item || typeof item.name !== 'string' || !item.name ||
                    typeof item.date !== 'string' || !Number.isFinite(Date.parse(item.date)))) {
                throw new Error('Dados locais de boas-vindas inválidos.');
            }
            return { hidden: value.hidden, recent: value.recent.slice(0, limit).map(item => ({ name: item.name, date: item.date })) };
        } catch (error) {
            console.error('[PlanMilT][Boas-vindas] Não foi possível ler os dados locais.', error);
            return { hidden: false, recent: [], unavailable: true };
        }
    }

    /**
     * Persiste os dados locais e informa falhas ao usuário.
     * @param {Object} state - Preferências e lista de recentes.
     * @returns {boolean} Indica se a gravação foi concluída.
     */
    function write(state) {
        try {
            localStorage.setItem(key, JSON.stringify({ hidden: state.hidden, recent: state.recent }));
            return true;
        } catch (error) {
            console.error('[PlanMilT][Boas-vindas] Não foi possível gravar os dados locais.', error);
            return false;
        }
    }

    /**
     * Registra uma operação concluída, sem guardar senha ou conteúdo do desenho.
     * @param {string} name - Identificador usado para salvar ou carregar.
     * @returns {boolean} Indica se a lista foi atualizada.
     */
    function record(name) {
        const state = read();
        if (state.unavailable) return false;
        state.recent = [{ name, date: new Date().toISOString() }, ...state.recent.filter(item => item.name !== name)].slice(0, limit);
        return write(state);
    }

    /**
     * Sincroniza o controle de abertura automática com a preferência local.
     * @param {HTMLInputElement} checkbox - Controle para habilitar a tela inicial.
     * @param {HTMLElement} errorText - Área para comunicar falhas de armazenamento.
     */
    function bindPreference(checkbox, errorText) {
        const state = read();
        checkbox.checked = !state.hidden;
        if (state.unavailable) errorText.textContent = 'Não foi possível acessar as preferências locais deste navegador.';
        checkbox.addEventListener('change', () => {
            const current = read();
            if (current.unavailable || !write({ hidden: !checkbox.checked, recent: current.recent })) {
                checkbox.checked = !current.hidden;
                errorText.textContent = 'Não foi possível salvar a preferência neste navegador.';
            } else {
                errorText.textContent = '';
            }
        });
    }

    /**
     * Exibe a tela inicial ou a reabre a partir do botão de ajuda.
     * @param {boolean} [automatic=false] - Respeita a preferência apenas na abertura automática.
     */
    function show(automatic = false) {
        const state = read();
        if (automatic && state.hidden) return;
        Swal.fire({
            title: '<i class="fas fa-map-marked-alt" aria-hidden="true"></i> Bem-vindo ao PlanMilT',
            customClass: { popup: 'planmilt-dialog planmilt-welcome-modal' },
            html: `<style>
                .swal2-popup.planmilt-welcome-modal { width:min(760px,calc(100vw - 28px))!important; padding:18px!important; }
                #welcomePanel { text-align:left; color:#27364a; }
                #welcomePanel .welcome-intro { margin:0 0 10px; color:#526175; }
                #welcomePanel .welcome-steps { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; }
                #welcomePanel .welcome-step { padding:10px; border:1px solid #d3dce7; border-radius:8px; background:#f5f8fb; line-height:1.35; }
                #welcomePanel .welcome-step i { color:#435f88; margin-right:5px; }
                #welcomePanel .welcome-step strong { display:block; margin-bottom:3px; color:#344c6d; }
                #welcomePanel .welcome-tip { display:flex; gap:9px; margin:10px 0; padding:9px 12px; border-radius:6px; background:#eef4fa; }
                #welcomePanel .welcome-tip i { color:#435f88; margin-top:3px; }
                #welcomePanel h3 { margin:10px 0 3px; color:#344c6d; font-size:15px; }
                #welcomePanel .welcome-recent-info { margin:0 0 6px; color:#526175; font-size:12px; }
                #welcomeRecent { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px; margin:0 0 10px; }
                #welcomeRecent button { width:100%; min-width:0; margin:0; padding:8px 10px; border:1px solid #c5d0df; border-radius:6px; background:#fff; color:#344c6d; font:600 13px/1.3 sans-serif; overflow-wrap:anywhere; text-align:left; cursor:pointer; }
                #welcomeRecent button:hover { background:#e6edf7; }
                #welcomePanel button:focus-visible, #welcomePanel input:focus-visible { outline:3px solid #435f88; outline-offset:2px; }
                #welcomePanel label { display:flex; align-items:center; gap:8px; }
                #welcomePanel label input { width:auto; margin:0; }
                #welcomeStorageError { margin:3px 0 0; color:#a00000; }
                @media (max-width:560px) { #welcomePanel .welcome-steps { grid-template-columns:1fr; gap:5px; } #welcomePanel .welcome-step { padding:6px 9px; } #welcomePanel .welcome-step strong { display:inline; margin-right:4px; } #welcomeRecent { grid-template-columns:1fr; } }
            </style><div id="welcomePanel">
                <p class="welcome-intro">Um espaço para organizar seu planejamento tático, analisar o terreno e compartilhar resultados.</p>
                <div class="welcome-steps">
                    <div class="welcome-step"><strong><i class="fas fa-map-marked-alt" aria-hidden="true"></i> Explore</strong> Enquadre a área e escolha as camadas.</div>
                    <div class="welcome-step"><strong><i class="fas fa-shield-alt" aria-hidden="true"></i> Planeje</strong> Desenhe, use símbolos e analise o terreno.</div>
                    <div class="welcome-step"><strong><i class="fas fa-save" aria-hidden="true"></i> Guarde</strong> Salve no servidor ou exporte um KMZ.</div>
                </div>
                <p class="welcome-tip"><i class="fas fa-lightbulb" aria-hidden="true"></i><span><strong>Dica:</strong> <span id="welcomeTip"></span></span></p>
                <h3><i class="fas fa-history" aria-hidden="true"></i> Planejamentos recentes</h3>
                <p class="welcome-recent-info">Salvos ou carregados neste navegador. A lista não contém senhas nem desenhos e pode ser apagada ao limpar os dados do site.</p>
                <div id="welcomeRecent"></div>
                <label><input id="welcomeShow" type="checkbox"> Aparecer mensagem de boas-vindas ao abrir</label>
                <p id="welcomeStorageError" role="status"></p>
            </div>`,
            showCancelButton: true,
            confirmButtonText: '<i class="fas fa-play" aria-hidden="true"></i> Começar',
            cancelButtonText: '<i class="fas fa-question-circle" aria-hidden="true"></i> Ajuda',
            reverseButtons: true,
            didOpen: () => {
                document.getElementById('welcomeTip').textContent = tips[Math.floor(Math.random() * tips.length)];
                const list = document.getElementById('welcomeRecent');
                if (!state.recent.length) {
                    list.textContent = 'Nenhum planejamento recente neste navegador.';
                } else {
                    state.recent.forEach(item => {
                        const button = document.createElement('button');
                        button.type = 'button';
                        button.className = 'swal2-styled';
                        button.textContent = `${item.name} — ${new Date(item.date).toLocaleString('pt-BR')}`;
                        button.addEventListener('click', () => {
                            Swal.close();
                            window.PlanMilT.drawingLoading.load(item.name);
                        });
                        list.appendChild(button);
                    });
                }
                bindPreference(document.getElementById('welcomeShow'), document.getElementById('welcomeStorageError'));
            }
        }).then(result => {
            if (result.dismiss === Swal.DismissReason.cancel) {
                window.PlanMilT.showButtonGuide();
            }
        });
    }

    return Object.freeze({ record, show, bindPreference });
})();
