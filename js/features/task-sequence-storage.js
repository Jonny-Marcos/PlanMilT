/**
 * @fileoverview Executa operações de listar, carregar, salvar e excluir sequências de tarefas no servidor.
 * @exports window.PlanMilT.taskSequenceStorage
 * @requires Funções de estado, renderização, requisição e SweetAlert injetadas
 */
window.PlanMilT = window.PlanMilT || {};

window.PlanMilT.taskSequenceStorage = Object.freeze({
    /**
     * Prepara as operações de persistência com os callbacks de estado e interface.
     * @param {Object} dependencies - Dependências externas necessárias para inicializar o módulo.
     * @param {Function} dependencies.getTasks - Função que fornece a lista atual de tarefas.
     * @param {Function} dependencies.setTasks - Função que substitui a lista atual de tarefas.
     * @param {Function} dependencies.renderTasks - Função que atualiza a lista de tarefas na interface.
     * @param {Object} dependencies.sweetAlert - Interface SweetAlert para confirmação, carregamento e notificações.
     * @param {Function} dependencies.request - Função que envia requisições ao servidor.
     */
    attach({ getTasks, setTasks, renderTasks, sweetAlert, request }) {
        const Swal = sweetAlert;

                /**
                 * Solicita confirmação e exclui a sequência selecionada no servidor.
                 */
                async function deleteTaskSequence() {
                    // Passo 1: Solicitar a lista de sequências para deletar
                    const formDataLoad = new FormData();
                    formDataLoad.append('action', 'load');

                    try {
                        const responseLoad = await request('task-sequences.php', {
                            method: 'POST',
                            body: formDataLoad
                        });
                        const resultLoad = await responseLoad.json();

                        if (!resultLoad.success) {
                            await Swal.fire('Erro', resultLoad.error || 'Falha ao carregar as sequências.', 'error');
                            console.error('Falha ao carregar as sequências:', resultLoad.error);
                            return;
                        }

                        const sequences = resultLoad.sequences;

                        if (sequences.length === 0) {
                            await Swal.fire('Aviso', 'Não há sequências para deletar.', 'info');
                            return;
                        }

                        // Passo 2: Selecionar a sequência a deletar
                        const { value: selectedSequence } = await Swal.fire({
                            title: '<i class="fas fa-list-check" aria-hidden="true"></i> Selecionar sequência para exclusão',
                            customClass: { popup: 'planmilt-dialog planmilt-dialog-compact' },
                            input: 'select',
                            inputOptions: sequences.reduce((options, name) => {
                                options[name] = name;
                                return options;
                            }, {}),
                            inputPlaceholder: 'Selecione uma sequência',
                            confirmButtonText: 'Continuar',
                            showCancelButton: true,
                            cancelButtonText: 'Cancelar',
                            reverseButtons: true,
                            inputValidator: (value) => {
                                if (!value) {
                                    return 'Por favor, selecione uma sequência para deletar.';
                                }
                            }
                        });

                        if (!selectedSequence) {
                            // Usuário cancelou a ação
                            return;
                        }

                        // Passo 3: Solicitar a senha para deletar
                        const { value: deletePassword } = await Swal.fire({
                            title: '<i class="fas fa-lock" aria-hidden="true"></i> Senha',
                            customClass: { popup: 'planmilt-dialog planmilt-dialog-compact' },
                            input: 'password',
                            inputLabel: 'Digite a senha para deletar a sequência',
                            inputPlaceholder: 'Senha',
                            showCancelButton: true,
                            cancelButtonText: 'Cancelar',
                            reverseButtons: true,
                            inputValidator: (value) => {
                                if (!value) {
                                    return 'Por favor, insira a senha.';
                                }
                            }
                        });

                        if (!deletePassword) {
                            // Usuário cancelou a ação
                            return;
                        }

                        // Passo 4: Confirmar a deleção
                        const { isConfirmed } = await Swal.fire({
                            title: '<i class="fas fa-trash" aria-hidden="true"></i> Confirmar exclusão',
                            text: `Tem certeza de que deseja deletar a sequência "${selectedSequence}"? Esta ação não pode ser desfeita.`,
                            icon: 'warning',
                            showCancelButton: true,
                            confirmButtonText: 'Sim, deletar',
                            cancelButtonText: 'Cancelar',
                            confirmButtonColor: '#b42318',
                            reverseButtons: true
                        });

                        if (!isConfirmed) {
                            // Usuário cancelou a deleção
                            return;
                        }

                        // Passo 5: Enviar a requisição para deletar a sequência
                        const formDataDelete = new FormData();
                        formDataDelete.append('action', 'delete_sequence');
                        formDataDelete.append('name', selectedSequence);
                        formDataDelete.append('password', deletePassword);

                        const responseDelete = await request('task-sequences.php', {
                            method: 'POST',
                            body: formDataDelete
                        });

                        const resultDelete = await responseDelete.json();

                        if (resultDelete.success) {
                            await Swal.fire('Sucesso', `Sequência "${selectedSequence}" deletada com sucesso.`, 'success');
                            console.info('[PlanMilT][Sequências] Sequência excluída.', { name: selectedSequence });
                            // Atualizar a lista de tarefas no modal
                            setTasks(getTasks().filter(task => task.name !== selectedSequence));
                            renderTasks();
                        } else {
                            await Swal.fire('Erro', resultDelete.error || 'Falha ao deletar a sequência.', 'error');
                            console.error('Falha ao deletar a sequência:', resultDelete.error);
                        }

                    } catch (error) {
                        console.error('Erro ao deletar a sequência:', error);
                        await Swal.fire('Erro', 'Erro ao deletar a sequência.', 'error');
                    }
                }


                // Função para salvar a sequência de tarefas
                /**
                 * Prepara as operações de persistência com os callbacks de estado e interface.
                 */
                async function saveTaskSequence() {
                    // Passo 1: Solicitar Nome da Sequência
                    const { value: sequenceName } = await Swal.fire({
                        title: '<i class="fas fa-save" aria-hidden="true"></i> Salvar sequência',
                        customClass: { popup: 'planmilt-dialog planmilt-dialog-compact' },
                        input: 'text',
                        inputLabel: 'Nome da Sequência',
                        inputPlaceholder: 'Digite o nome da sequência',
                        showCancelButton: true,
                        cancelButtonText: 'Cancelar',
                        reverseButtons: true,
                        inputValidator: (value) => {
                            if (!value) {
                                return 'Por favor, insira um nome para a sequência.';
                            }
                        }
                    });

                    if (!sequenceName) {
                        // Se o usuário cancelar ou não fornecer um nome, não prosseguir
                        return;
                    }

                    // Passo 2: Solicitar Senha
                    const { value: password } = await Swal.fire({
                        title: '<i class="fas fa-lock" aria-hidden="true"></i> Senha',
                        customClass: { popup: 'planmilt-dialog planmilt-dialog-compact' },
                        input: 'password',
                        inputLabel: 'Digite a senha para salvar a sequência',
                        inputPlaceholder: 'Senha',
                        showCancelButton: true,
                        cancelButtonText: 'Cancelar',
                        reverseButtons: true,
                        inputValidator: (value) => {
                            if (!value) {
                                return 'Por favor, insira a senha.';
                            }
                        }
                    });

                    if (!password) {
                        // Se o usuário cancelar a inserção de senha, não prosseguir
                        return;
                    }

                    // Passo 2.5: Solicitar Descrição da Sequência
                    const { value: description } = await Swal.fire({
                        title: '<i class="fas fa-align-left" aria-hidden="true"></i> Descrição da sequência',
                        customClass: { popup: 'planmilt-dialog planmilt-dialog-compact' },
                        input: 'textarea',
                        inputLabel: 'Descrição',
                        inputPlaceholder: 'Digite uma descrição para o seu planejamento (até um parágrafo)...',
                        inputAttributes: {
                            'aria-label': 'Digite uma descrição para o seu planejamento'
                        },
                        showCancelButton: true,
                        cancelButtonText: 'Cancelar',
                        reverseButtons: true,
                        inputValidator: (value) => {
                            if (!value) {
                                return 'Por favor, insira uma descrição para a sequência.';
                            }
                            if (value.length > 500) { // Limite de 500 caracteres (ajuste conforme necessário)
                                return 'A descrição não deve exceder 500 caracteres.';
                            }
                        }
                    });

                    if (!description) {
                        // Se o usuário cancelar ou não fornecer uma descrição, não prosseguir
                        return;
                    }


                    // Passo 3: Verificar se a sequência já existe
                    const formDataCheck = new FormData();
                    formDataCheck.append('action', 'check_sequence');
                    formDataCheck.append('name', sequenceName);

                    try {
                        const responseCheck = await request('task-sequences.php', {
                            method: 'POST',
                            body: formDataCheck
                        });
                        const resultCheck = await responseCheck.json();

                        let overwritePassword = '';

                        // Passo 4: Salvar a sequência
                        const formData = new FormData();
                        formData.append('action', 'save');
                        formData.append('name', sequenceName);
                        formData.append('description', description);
                        formData.append('sequence', JSON.stringify(getTasks()));
                        formData.append('password', overwritePassword || password);

                        const response = await request('task-sequences.php', {
                            method: 'POST',
                            body: formData
                        });
                        const result = await response.json();

                        if (result.success) {
                            console.info('[PlanMilT][Sequências] Sequência salva.', { name: sequenceName });
                            await Swal.fire('Sucesso', `Sequência salva com sucesso: ${sequenceName}`, 'success').then(() => {
                                // Reabrir o modal principal após salvar
                                renderTasks();
                            });
                        } else {
                            await Swal.fire('Erro', result.error || 'Falha ao salvar a sequência', 'error');
                            console.error('Falha ao salvar a sequência:', result.error);
                        }
                    } catch (error) {
                        console.error('Erro ao salvar a sequência:', error);
                        await Swal.fire('Erro', 'Erro ao salvar a sequência', 'error');
                    }
                }


                /**
                 * Carrega as sequências disponíveis no servidor.
                 */
                async function loadTaskSequences() {
                    // Solicita a lista de sequências salvas
                    const formData = new FormData();
                    formData.append('action', 'load');

                    try {
                        const response = await request('task-sequences.php', {
                            method: 'POST',
                            body: formData
                        });
                        const result = await response.json();

                        if (result.success) {
                            const sequences = result.sequences;
                            console.info('[PlanMilT][Sequências] Lista carregada.', { count: sequences.length });

                            if (sequences.length === 0) {
                                await Swal.fire('Aviso', 'Não há sequências salvas.', 'info');
                                return;
                            }

                            const { value: selectedSequence } = await Swal.fire({
                                title: '<i class="fas fa-folder-open" aria-hidden="true"></i> Carregar sequência',
                                customClass: { popup: 'planmilt-dialog planmilt-dialog-compact' },
                                input: 'select',
                                inputOptions: sequences.reduce((options, name) => {
                                    options[name] = name;
                                    return options;
                                }, {}),
                                inputPlaceholder: 'Selecione uma sequência',
                                showCancelButton: true,
                                cancelButtonText: 'Cancelar',
                                reverseButtons: true
                            });

                            if (selectedSequence) {
                                // Obter os detalhes da sequência selecionada
                                await loadTaskSequenceDetails(selectedSequence);
                            }

                        } else {
                            Swal.fire('Erro', result.error || 'Falha ao carregar as sequências', 'error');
                            console.error('Falha ao carregar as sequências:', result.error);
                        }
                    } catch (error) {
                        console.error('Erro ao carregar as sequências:', error);
                        Swal.fire('Erro', 'Erro ao carregar as sequências', 'error');
                    }
                }

                /**
                 * Carrega e aplica os detalhes de uma sequência pelo nome.
                 * @param {string} sequenceName - Nome da sequência armazenada.
                 */
                async function loadTaskSequenceDetails(sequenceName) {
                    const formData = new FormData();
                    formData.append('action', 'get_sequence');
                    formData.append('name', sequenceName);

                    try {
                        const response = await request('task-sequences.php', {
                            method: 'POST',
                            body: formData
                        });
                        const result = await response.json();

                        if (result.success) {
                            setTasks(result.sequence);
                            console.info('[PlanMilT][Sequências] Sequência carregada.', { name: sequenceName });
                            const description = result.description || 'Nenhuma descrição fornecida.';

                            await Swal.fire({
                                title: `Sequência: ${sequenceName}`,
                                html: `<p><strong>Descrição:</strong> ${description}</p>`,
                                icon: 'info'
                            });

                            // Por exemplo, chamar renderTasks() para exibir a sequência carregada
                            renderTasks();

                        } else {
                            Swal.fire('Erro', result.error || 'Falha ao carregar a sequência', 'error');
                            console.error('Falha ao carregar a sequência:', result.error);
                        }
                    } catch (error) {
                        console.error('Erro ao carregar a sequência:', error);
                        Swal.fire('Erro', 'Erro ao carregar a sequência', 'error');
                    }
                }

        return Object.freeze({ deleteTaskSequence, saveTaskSequence, loadTaskSequences, loadTaskSequenceDetails });
    }
});
