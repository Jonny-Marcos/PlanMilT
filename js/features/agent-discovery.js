/**
 * @fileoverview Expõe informações públicas do projeto a agentes no navegador compatível.
 */
(() => {
    const context = typeof document.modelContext?.registerTool === 'function'
        ? document.modelContext : navigator.modelContext;
    if (!context || typeof context.registerTool !== 'function') return;

    /**
     * Retorna apenas informações públicas, sem acessar dados do mapa ou do usuário.
     * @returns {string} Resumo da aplicação.
     */
    function describePlanMilT() {
        return 'PlanMilT é uma aplicação web de código aberto para apoiar o ensino do planejamento tático em mapa. Oferece desenhos, simbologia, rádio, 3D e recursos offline.';
    }

    try {
        Promise.resolve(context.registerTool({
            name: 'describe_planmilt',
            description: 'Apresenta a finalidade e as principais funções públicas do PlanMilT.',
            inputSchema: { type: 'object', properties: {}, additionalProperties: false },
            annotations: { readOnlyHint: true },
            execute: describePlanMilT
        })).catch(error => console.error('[PlanMilT][WebMCP] Falha ao registrar ferramenta.', error));
    } catch (error) {
        console.error('[PlanMilT][WebMCP] Falha ao registrar ferramenta.', error);
    }
})();
