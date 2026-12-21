/**
 * @fileoverview Controla o carregamento opcional do Google Tradutor nos mapas.
 * @exports window.PlanMilT.translation
 */
window.PlanMilT = window.PlanMilT || {};

window.PlanMilT.translation = (() => {
    let settings = null;
    let ready = false;
    let loading = false;
    const targets = ['google_translate_element', 'image_editor_google_translate_element'];
    const observers = new WeakMap();

    /**
     * Identifica o seletor criado ou substituído de forma assíncrona pelo Google.
     * @param {HTMLElement} element Contêiner do tradutor.
     * @param {string} id Identificador do contêiner.
     */
    function identifyLanguageSelect(element, id) {
        element.querySelectorAll('select.goog-te-combo').forEach(select => {
            if (!select.id && !select.name) select.name = id + '_language';
        });
    }

    /**
     * Inicializa os controles existentes depois que o serviço estiver disponível.
     */
    function initialize() {
        if (!settings?.enabled || !window.google?.translate?.TranslateElement) return;
        ready = true;
        const options = { pageLanguage: 'pt-br' };
        if (settings.languages.length) options.includedLanguages = settings.languages.join(',');
        const languages = settings.languages.join(',');
        targets.forEach(id => {
            const element = document.getElementById(id);
            if (!element) return;
            if (!observers.has(element)) {
                const observer = new MutationObserver(() => identifyLanguageSelect(element, id));
                observer.observe(element, {
                    childList: true,
                    subtree: true,
                    attributes: true,
                    attributeFilter: ['class', 'id', 'name']
                });
                observers.set(element, observer);
            }
            if (element.dataset.initialized && element.dataset.translationLanguages !== languages) {
                element.replaceChildren();
                delete element.dataset.initialized;
            }
            if (!element.dataset.initialized) {
                new window.google.translate.TranslateElement(options, id);
                element.dataset.initialized = 'true';
                element.dataset.translationLanguages = languages;
            }
            identifyLanguageSelect(element, id);
            element.hidden = false;
            const hidden = id === 'google_translate_element'
                && document.getElementById('toggleControlsBtn')?.getAttribute('aria-pressed') === 'true';
            element.style.display = hidden ? 'none' : 'block';
        });
    }

    window.googleTranslateElementInit = initialize;

    return Object.freeze({
        /**
         * Aplica a configuração pública e só requisita o script quando autorizado.
         * @param {{enabled: boolean, languages: string[]}} config - Preferências do administrador.
         */
        configure(config) {
            if (!config || typeof config.enabled !== 'boolean' || !Array.isArray(config.languages)
                || !config.languages.every(language => typeof language === 'string')) {
                console.error('[PlanMilT][Tradução] Configuração de tradução inválida.');
                return;
            }
            settings = config;
            if (!settings.enabled) {
                ready = false;
                targets.forEach(id => {
                    const element = document.getElementById(id);
                    if (element) element.hidden = true;
                });
                return;
            }
            if (window.google?.translate?.TranslateElement) {
                initialize();
                return;
            }
            if (loading) return;
            loading = true;
            const script = document.createElement('script');
            script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
            script.onerror = () => {
                loading = false;
                console.error('[PlanMilT][Tradução] Não foi possível carregar o Google Tradutor.');
            };
            document.head.appendChild(script);
        },
        /**
         * Indica se os controles de tradução estão disponíveis.
         * @returns {boolean} Verdadeiro após a inicialização do serviço.
         */
        isReady() {
            return ready;
        }
    });
})();
