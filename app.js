        // ============================================
        // COCKPIT OPERACIONAL - Gestão de Demandas
        // ============================================
        // Sistema completo para gerenciar demandas operacionais
        // com dashboard, kanban, filtros, gráficos e relatórios
        // Temas: Escuro (padrão) e Claro
        // ============================================

        // ====== CONFIGURAÇÃO INICIAL ======
        const APP_NAME = 'CockpitOperacional';
        const STORAGE_KEY = 'demandas_v2'; // v2 = 38 demandas reais integradas
        const KANBAN_ORDER_KEY = 'kanban_column_order'; // Ordem das colunas do Kanban
        const BACKUP_KEY = 'demandas_backup'; // Backup de segurança
        const BACKUP_HISTORY_KEY = 'demandas_backup_history'; // Histórico de backups (últimos 5)
        const MIN_DEMANDAS_SEGURO = 39; // Número mínimo de demandas - NUNCA deve ficar abaixo disso
        // Estado da sincronização com o servidor neste navegador:
        // { pendente: há alteração que não chegou ao servidor, base: atualizado_em do servidor na
        //   última sincronização bem-sucedida, alteradoEm: quando a primeira pendência foi gravada }
        const SYNC_STATE_KEY = 'demandas_sync';
        const INTERVALO_REENVIO_MS = 2 * 60 * 1000;

        // ====== MAPA DE CAMPOS PARA EXPORTAÇÃO/IMPORTAÇÃO EXCEL ======
        // Fonte única de verdade: define a ordem das colunas e o rótulo (cabeçalho)
        // em português de cada campo da Demanda. Usado tanto para gerar o .xlsx
        // quanto para reconhecer as colunas na importação. Cobre TODOS os 22 campos,
        // então uma demanda importada é idêntica a uma cadastrada pelo link.
        // - chave: nome interno da propriedade na classe Demanda
        // - rotulo: texto do cabeçalho na planilha
        // - tipo: 'numero' força conversão numérica; 'data' normaliza para AAAA-MM-DD
        const CAMPOS_DEMANDA = [
            { chave: 'numero',        rotulo: 'Número',          tipo: 'texto'  },
            { chave: 'titulo',        rotulo: 'Título',          tipo: 'texto'  },
            { chave: 'numeroTicket',  rotulo: 'Nº Ticket',       tipo: 'texto'  },
            { chave: 'numeroCss',     rotulo: 'Nº CSS',          tipo: 'texto'  },
            { chave: 'descricao',     rotulo: 'Descrição',       tipo: 'texto'  },
            { chave: 'tipo',          rotulo: 'Tipo',            tipo: 'texto'  },
            { chave: 'status',        rotulo: 'Status',          tipo: 'texto'  },
            { chave: 'prioridade',    rotulo: 'Prioridade',      tipo: 'texto'  },
            { chave: 'numeroOrdem',   rotulo: 'Ordem',           tipo: 'numero' },
            { chave: 'impacto',       rotulo: 'Impacto',         tipo: 'texto'  },
            { chave: 'urgencia',      rotulo: 'Urgência',        tipo: 'texto'  },
            { chave: 'complexidade',  rotulo: 'Complexidade',    tipo: 'texto'  },
            { chave: 'origem',        rotulo: 'Origem',          tipo: 'texto'  },
            { chave: 'sistema',       rotulo: 'Sistema',         tipo: 'texto'  },
            { chave: 'solicitante',   rotulo: 'Solicitante',     tipo: 'texto'  },
            { chave: 'responsavel',   rotulo: 'Responsável',     tipo: 'texto'  },
            { chave: 'dataAbertura',  rotulo: 'Data Abertura',   tipo: 'data'   },
            { chave: 'vencimento',    rotulo: 'Vencimento',      tipo: 'data'   },
            { chave: 'slaHoras',      rotulo: 'SLA (horas)',     tipo: 'numero' },
            { chave: 'dataConclusao', rotulo: 'Data Conclusão',  tipo: 'data'   },
            { chave: 'progresso',     rotulo: 'Progresso (%)',   tipo: 'numero' },
            { chave: 'observacoes',   rotulo: 'Observações',     tipo: 'texto'  },
            { chave: 'ordemKanban',   rotulo: 'Ordem Kanban',    tipo: 'numero' }
        ];
        // Índice reverso (rótulo/chave normalizados -> chave interna) para a importação
        // aceitar tanto o cabeçalho em português quanto o nome interno do campo.
        const CAMPOS_DEMANDA_INDICE = (() => {
            const normalizar = (s) => String(s || '').trim().toLowerCase()
                .normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // remove acentos
            const idx = {};
            CAMPOS_DEMANDA.forEach(c => {
                idx[normalizar(c.rotulo)] = c;
                idx[normalizar(c.chave)] = c;
            });
            return { idx, normalizar };
        })();

        // Estados possíveis
        const TIPOS = ['Incidente', 'Melhoria', 'Projeto', 'Suporte', 'Reunião', 'Análise', 'Integração', 'Outro', 'CSS', 'Ticket'];
        const STATUS = ['Aguardando CSS', 'Aguardando Retorno TI', 'Ajuste Backlog', 'Concluído', 'Em Análise Inicial', 'Em Andamento', 'Em Orçamentação', 'Em Testes Integrados', 'Enviar a Produção', 'Pausado', 'Pendente', 'Realizar Deploy', 'Testes Com Erros'];
        const PRIORIDADES = ['Crítica', 'Alta', 'Média', 'Baixa'];
        // Paleta com matizes bem separados: o badge de status é sólido (cor cheia), então
        // tons vizinhos (ex.: ciano × azul × índigo) se confundiam. Cada status tem um matiz próprio;
        // a cor do texto do badge é escolhida por contraste em `textoSobreCor`.
        const CORES_STATUS = {
            'Aguardando CSS': '#c2410c',        // 🟠 Laranja queimado
            'Aguardando Retorno TI': '#9a3412', // 🟤 Ferrugem
            'Ajuste Backlog': '#7e22ce',        // 🟣 Roxo — refino/repriorização do backlog
            'Concluído': '#15803d',             // 🟢 Verde
            'Em Análise Inicial': '#0e7490',    // 🔵 Ciano-petróleo
            'Em Andamento': '#2563eb',          // 🔵 Azul royal
            'Em Orçamentação': '#78350f',       // 🟤 Marrom
            'Em Testes Integrados': '#1e3a8a',  // 🔵 Azul-marinho
            'Enviar a Produção': '#be185d',     // 💗 Rosa escuro
            'Pausado': '#4b5563',               // ⚫ Cinza
            'Pendente': '#facc15',              // 🟡 Amarelo vivo (texto escuro)
            'Realizar Deploy': '#4d7c0f',       // 🫒 Verde-oliva
            'Testes Com Erros': '#b91c1c'       // 🔴 Vermelho
        };

        /**
         * Cor de texto legível sobre um fundo sólido `hex`: branco se atingir contraste
         * WCAG AA (4,5:1), senão grafite escuro. Usada no badge sólido de status.
         */
        function textoSobreCor(hex) {
            const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
            if (!m) return '#fff';
            const canal = (i) => {
                const v = parseInt(m[1].substr(i, 2), 16) / 255;
                return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
            };
            const lum = 0.2126 * canal(0) + 0.7152 * canal(2) + 0.0722 * canal(4);
            return 1.05 / (lum + 0.05) >= 4.5 ? '#fff' : '#1f2937';
        }

        const CORES_TIPO = {
            'Incidente': '#dc2626',
            'Melhoria': '#16a34a',
            'Projeto': '#3b82f6',
            'Suporte': '#8b5cf6',
            'Reunião': '#f59e0b',
            'Análise': '#06b6d4',
            'Integração': '#14b8a6',
            'Outro': '#6b7280',
            'CSS': '#14b8a6',
            'Ticket': '#f59e0b'
        };

        // ====== SEED DATA ======

        // ====== CORES POR FRENTE (contexto visual) ======
        // Cada frente/origem tem uma cor de identidade, usada nos badges de texto
        // que substituíram as antigas logos-imagem (SAP/C4C/MKT). Mesmas cores já
        // aplicadas nos cards de "Distribuição por Tipo".
        // Badge sólido: o texto (branco ou grafite) vem de textoSobreCor, então tons claros
        // como amarelo e azul-céu continuam legíveis em qualquer tema.
        const CORES_FRENTE = {
            'C4C': '#38bdf8',          // azul-céu
            'SAP': '#1d4ed8',          // azul forte
            'ESG': '#15803d',          // verde
            'MKT': '#facc15',          // amarelo
            'Dev Interno': '#f97316',  // laranja
            'Outro': '#6b7280'         // cinza
        };
        // Aliases de origens antigas/variações -> chave canônica de CORES_FRENTE
        const ALIAS_FRENTE = {
            'SD': 'SAP', 'SAP SD': 'SAP', 'C4C Cloud': 'C4C',
            'MKT Mosaic': 'MKT', 'Outros': 'Outro'
        };

        // Resolve a cor de uma frente/origem (tratando aliases). Fonte única de cor.
        function corDaFrente(frente) {
            const nome = (frente && String(frente).trim()) || 'Outro';
            const canonica = ALIAS_FRENTE[nome] || nome;
            return CORES_FRENTE[canonica] || CORES_FRENTE['Outro'];
        }

        // Retorna um badge de texto elegante com o fundo na cor da frente.
        // Substitui a antiga getLogoFrente (que usava imagens PNG).
        // tamanho='lg' aplica a variante maior usada nos cards do dashboard.
        function getBadgeFrente(frente, tamanho = '') {
            const nome = (frente && String(frente).trim()) || 'Outro';
            const nomeEsc = escapeHtml(nome);
            const cor = corDaFrente(nome);
            const classe = tamanho === 'lg' ? 'frente-badge frente-badge-lg' : 'frente-badge';
            return `<span class="${classe}" style="--fc: ${cor}; --ft: ${textoSobreCor(cor)};" title="${nomeEsc}">${nomeEsc}</span>`;
        }

        // Badge de prioridade (usado na tabela de Demandas e no card do Kanban —
        // era o mesmo HTML escrito duas vezes antes desta extração).
        // Cor por peso: crítica vermelho, alta laranja, média amarelo, baixa verde (estilo em lista-demandas.css).
        const CORES_PRIORIDADE = { 'Crítica': '#dc2626', 'Alta': '#c2410c', 'Média': '#ca8a04', 'Baixa': '#16a34a' };
        function templateBadgePrioridade(prioridade) {
            const nivel = normalizarTexto(prioridade);
            const cor = CORES_PRIORIDADE[prioridade] || '#64748b';
            return `<span class="badge badge-prio badge-${escapeHtml(nivel)}" style="--pc: ${cor};">${escapeHtml(prioridade)}</span>`;
        }

        // Categoria (tipo) neutra, com ícone — sem cor de alerta.
        const ICONE_TIPO = {
            'Incidente': '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
            'Melhoria': '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
            'Projeto': '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
            'Suporte': '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><line x1="4.93" y1="4.93" x2="9.17" y2="9.17"/><line x1="14.83" y1="14.83" x2="19.07" y2="19.07"/><line x1="14.83" y1="9.17" x2="19.07" y2="4.93"/><line x1="4.93" y1="19.07" x2="9.17" y2="14.83"/>',
            'Reunião': '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
            'Análise': '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
            'Integração': '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
            'CSS': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
            'Ticket': '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>'
        };
        const ICONE_TIPO_PADRAO = '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>';
        function templateTipoDemanda(tipo) {
            if (!tipo) return '<span class="dm-tipo dm-vazio">—</span>';
            const icone = ICONE_TIPO[tipo] || ICONE_TIPO_PADRAO;
            return `<span class="dm-tipo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icone}</svg>${escapeHtml(tipo)}</span>`;
        }

        // Prazo inteligente da lista de Demandas: etiqueta "vence em N dias" / "atrasada N dias"
        // (verde ≥ 3 dias, âmbar 0–2 dias — mesma régua do filtro "Vencendo" — e vermelho atrasada),
        // com a data do vencimento e "aberta há N dias" em texto pequeno embaixo.
        const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
        function dataISOLocal(iso) {
            const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
            return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
        }
        function diasEntreISO(isoDe, isoAte) {
            const de = dataISOLocal(isoDe);
            const ate = dataISOLocal(isoAte);
            return de && ate ? Math.round((ate - de) / 86400000) : null;
        }
        function dataCurtaISO(iso, sempreComAno = false) {
            const d = dataISOLocal(iso);
            if (!d) return '';
            const ano = d.getFullYear() !== new Date().getFullYear() || sempreComAno ? ` ${d.getFullYear()}` : '';
            return `${d.getDate()} ${MESES_CURTOS[d.getMonth()]}${ano}`;
        }
        function templatePrazoDemanda(d) {
            const hoje = dataLocalISO();
            // Data de abertura por extenso no formato "aberto em DD/MM/AAAA" (pedido do usuário em 18/12/2026).
            const dtAbertura = dataISOLocal(d.dataAbertura);
            const txtAberta = dtAbertura
                ? `aberto em ${String(dtAbertura.getDate()).padStart(2, '0')}/${String(dtAbertura.getMonth() + 1).padStart(2, '0')}/${dtAbertura.getFullYear()}`
                : '';
            const venceEm = diasEntreISO(hoje, d.vencimento);

            let situacao, rotulo;
            if (d.status === 'Concluído') {
                situacao = 'concluida'; rotulo = 'concluída';
            } else if (d.status === 'Pausado') {
                situacao = 'neutro'; rotulo = 'pausada';
            } else if (venceEm === null) {
                situacao = 'neutro'; rotulo = 'sem prazo';
            } else if (venceEm < 0) {
                situacao = 'atrasada'; rotulo = `atrasada ${-venceEm} dia${venceEm < -1 ? 's' : ''}`;
            } else if (venceEm === 0) {
                situacao = 'alerta'; rotulo = 'vence hoje';
            } else if (venceEm === 1) {
                situacao = 'alerta'; rotulo = 'vence amanhã';
            } else {
                situacao = venceEm < 3 ? 'alerta' : 'ok'; rotulo = `vence em ${venceEm} dias`;
            }

            const detalhe = d.status === 'Concluído'
                ? (d.dataConclusao ? `em ${dataCurtaISO(d.dataConclusao)}` : (d.vencimento ? `prazo ${dataCurtaISO(d.vencimento)}` : ''))
                : [dataCurtaISO(d.vencimento), txtAberta].filter(Boolean).join(' · ');
            // Barra de tempo: quanto do intervalo abertura → vencimento já passou (só em aberto com as duas datas).
            let pctPrazo = null;
            if (['ok', 'alerta', 'atrasada'].includes(situacao) && d.dataAbertura) {
                const total = diasEntreISO(d.dataAbertura, d.vencimento);
                const passado = diasEntreISO(d.dataAbertura, hoje);
                if (total !== null && passado !== null) {
                    pctPrazo = situacao === 'atrasada' || total <= 0 ? 100
                        : Math.max(0, Math.min(100, Math.round((passado / total) * 100)));
                }
            }
            const CORES_BARRA_PRAZO = { ok: '#16a34a', alerta: '#d97706', atrasada: '#dc2626' };
            const barra = pctPrazo === null ? ''
                : `<span class="dm-prazo-barra" style="--c: ${CORES_BARRA_PRAZO[situacao]};" role="img" aria-label="${pctPrazo}% do prazo consumido"><i style="width: ${pctPrazo}%;"></i></span>`;

            const dica = [
                d.dataAbertura ? `Abertura: ${dataCurtaISO(d.dataAbertura, true)}` : '',
                d.vencimento ? `Vencimento: ${dataCurtaISO(d.vencimento, true)}` : '',
                d.dataConclusao ? `Conclusão: ${dataCurtaISO(d.dataConclusao, true)}` : '',
                pctPrazo !== null ? `${pctPrazo}% do prazo consumido` : ''
            ].filter(Boolean).join(' · ');

            return `<div class="dm-prazo" title="${escapeHtml(dica)}">
                <span class="dm-prazo-chip dm-prazo-${situacao}">${escapeHtml(rotulo)}</span>
                ${barra}
                ${detalhe ? `<small class="dm-prazo-det">${escapeHtml(detalhe)}</small>` : ''}
            </div>`;
        }

        // Demanda parada: em aberto (nem concluída nem pausada) e sem movimento registrado há
        // DIAS_DEMANDA_PARADA dias ou mais. Movimento = registro no histórico (exceto só reordenar)
        // ou nota criada/editada; sem nenhum dos dois, vale a data de abertura.
        const DIAS_DEMANDA_PARADA = 14;
        function dataMovimentoISO(valor) {
            if (!valor) return '';
            if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor;
            const data = new Date(valor);
            return isNaN(data) ? '' : dataLocalISO(data);
        }
        function infoDemandaParada(d) {
            if (d.status === 'Concluído' || d.status === 'Pausado') return null;
            const datas = [d.dataAbertura];
            (Array.isArray(d.historico) ? d.historico : []).forEach(h => {
                if (!/^Prioriza/.test(h.texto || '')) datas.push(h.em);
            });
            (Array.isArray(d.notas) ? d.notas : []).forEach(n => datas.push(n.em, n.editadoEm));
            const ultimo = datas.map(dataMovimentoISO).filter(Boolean).sort().pop();
            if (!ultimo) return null;
            const dias = diasEntreISO(ultimo, dataLocalISO());
            return dias !== null && dias >= DIAS_DEMANDA_PARADA ? { dias, desde: ultimo } : null;
        }
        function templateDemandaParada(info) {
            if (!info) return '';
            return `<small class="dm-parada" title="Sem movimento registrado (status, campos ou notas) desde ${escapeHtml(dataCurtaISO(info.desde, true))}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>parada há ${info.dias} dias</small>`;
        }

        // Progresso "efetivo" de uma demanda: enquanto está Pendente ou Em
        // Orçamentação a barra sempre mostra 0%, mesmo que o campo progresso
        // tenha ficado com um valor antigo salvo.
        function progressoExibido(d) {
            return (d.status === 'Pendente' || d.status === 'Em Orçamentação') ? 0 : d.progresso;
        }

        // Barra de progresso genérica (tabela, card do Kanban, cards de status do
        // Dashboard). `cor` é opcional — sem ela usa a cor padrão do CSS.
        function templateBarraProgresso(percentual, cor = '') {
            const largura = Math.max(0, Math.min(100, Number(percentual) || 0));
            const estiloCor = cor ? ` background: ${cor};` : '';
            return `<div class="progress-bar"><div class="progress-fill" style="width: ${largura}%;${estiloCor}"></div></div>`;
        }

        // Data de hoje (ou de `data`) no fuso LOCAL, em AAAA-MM-DD. toISOString() usa UTC e,
        // no Brasil (UTC-3), depois das 21h já devolve o dia seguinte.
        function dataLocalISO(data = new Date()) {
            const d = new Date(data);
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        }

        // JSON com as chaves dos objetos em ordem alfabética: o jsonb do Postgres reordena as chaves,
        // então comparar o JSON comum da cópia local com o do servidor daria "diferente" à toa.
        function jsonCanonico(valor) {
            return JSON.stringify(valor, (_chave, v) => (v && typeof v === 'object' && !Array.isArray(v))
                ? Object.keys(v).sort().reduce((ordenado, k) => { ordenado[k] = v[k]; return ordenado; }, {})
                : v);
        }

        // Fallback local esvaziado de propósito: os dados reais moram no Supabase
        // (cvale.cockpit_estado) e não devem ficar embutidos neste repositório público.
        const SEED_DEMANDAS = [];

        // ====== REUNIÃO SEMANAL — agrupamento de status e período ======
        // Os 11 status reais das demandas não mapeiam 1:1 com "em andamento"/"em teste"
        // da aba Reunião Semanal — agrupados aqui numa fonte única (combinado com o usuário).
        const STATUS_GRUPO_ANDAMENTO = ['Pendente', 'Ajuste Backlog', 'Em Análise Inicial', 'Em Orçamentação', 'Em Andamento', 'Aguardando CSS', 'Aguardando Retorno TI', 'Pausado'];
        const STATUS_GRUPO_TESTE = ['Em Testes Integrados', 'Testes Com Erros', 'Enviar a Produção', 'Realizar Deploy'];

        // Segunda-feira 00:00 da semana de calendário (seg-dom) que contém `data`
        function inicioDaSemana(data) {
            const d = new Date(data);
            d.setHours(0, 0, 0, 0);
            const diaSemana = d.getDay(); // 0=domingo...6=sábado
            const deslocamento = diaSemana === 0 ? -6 : 1 - diaSemana; // volta pra segunda-feira
            d.setDate(d.getDate() + deslocamento);
            return d;
        }

        // Domingo 23:59:59 da mesma semana de `inicioSemana` (já normalizado por inicioDaSemana)
        function fimDaSemana(inicioSemana) {
            const d = new Date(inicioSemana);
            d.setDate(d.getDate() + 6);
            d.setHours(23, 59, 59, 999);
            return d;
        }

        // Resolve { inicio, fim } (Date) a partir do preset escolhido no filtro da Reunião Semanal
        function intervaloDoPeriodo(filtro) {
            const hoje = new Date();
            if (filtro.periodo === 'personalizado' && filtro.inicio && filtro.fim) {
                return { inicio: new Date(filtro.inicio + 'T00:00:00'), fim: new Date(filtro.fim + 'T23:59:59') };
            }
            if (filtro.periodo === 'mes_atual') {
                return {
                    inicio: new Date(hoje.getFullYear(), hoje.getMonth(), 1, 0, 0, 0, 0),
                    fim: new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0, 23, 59, 59, 999)
                };
            }
            const inicioSemanaAtual = inicioDaSemana(hoje);
            if (filtro.periodo === 'semana_anterior') {
                const inicio = new Date(inicioSemanaAtual);
                inicio.setDate(inicio.getDate() - 7);
                return { inicio, fim: fimDaSemana(inicio) };
            }
            return { inicio: inicioSemanaAtual, fim: fimDaSemana(inicioSemanaAtual) }; // padrão: semana_atual
        }

        // True se a data (string 'AAAA-MM-DD') cai dentro de [inicio, fim]. Meio-dia evita
        // que fuso horário empurre a data pro dia anterior/seguinte na borda do intervalo.
        function dataDentroDoPeriodo(dataStr, inicio, fim) {
            if (!dataStr) return false;
            const d = new Date(dataStr + 'T12:00:00');
            return d >= inicio && d <= fim;
        }

        // ====== CLASSE DEMANDA ======
        // Representa uma demanda individual com métodos para cálculo de SLA e status
        class Demanda {
            // Inicializa nova demanda com dados (id, numero, titulo, tipo, status, prioridade, etc)
            constructor(data = {}) {
                this.id = data.id || Date.now();
                this.numero = data.numero || this.gerarNumero();
                // Nº do ticket na Central de Serviços e nº da CSS (referências externas, texto livre)
                this.numeroTicket = data.numeroTicket ? String(data.numeroTicket).trim() : '';
                this.numeroCss = data.numeroCss ? String(data.numeroCss).trim() : '';
                this.titulo = data.titulo || '';
                this.descricao = data.descricao || '';
                this.tipo = data.tipo || '';
                this.status = data.status || 'Novo';
                this.prioridade = data.prioridade || 'Média';
                this.numeroOrdem = data.numeroOrdem || '';
                this.impacto = data.impacto || 'Médio';
                this.urgencia = data.urgencia || 'Normal';
                this.complexidade = data.complexidade || 'Média';
                this.origem = data.origem || '';
                this.sistema = data.sistema || '';
                this.solicitante = data.solicitante || '';
                this.responsavel = data.responsavel || '';
                // Preserva string vazia (sem data de abertura -> exibe "-" na tabela).
                // Só aplica hoje() quando o campo é undefined/null (nova demanda criada na UI).
                this.dataAbertura = (data.dataAbertura !== undefined && data.dataAbertura !== null) ? data.dataAbertura : this.hoje();
                this.vencimento = data.vencimento || '';
                this.slaHoras = data.slaHoras || 24;
                this.dataConclusao = data.dataConclusao || '';
                this.progresso = data.progresso || 0;
                // Observações viraram um histórico de notas (notas.js). `observacoes` continua existindo
                // como texto derivado das notas, para Excel/exportação e compatibilidade com dados antigos.
                this.notas = NotasDemanda.migrar(data);
                this.observacoes = NotasDemanda.textoDerivado(this.notas);
                this.ordemKanban = data.ordemKanban || 0;
                // Histórico de auditoria (aba Planner): registros append-only { id, em (ISO), tipo, texto }.
                // Precisa estar aqui, senão `new Demanda(d)` descarta o campo ao recarregar.
                this.historico = Array.isArray(data.historico) ? data.historico : [];
                // Campos que esta versão não conhece (ex.: criados por versão mais nova do app) passam
                // adiante intactos. Sem isso, uma página em cache apagaria esses dados ao salvar.
                Object.keys(data).forEach((k) => {
                    if (!(k in this) && typeof data[k] !== 'function') this[k] = data[k];
                });
            }

            // Gera novo número sequencial para demanda
            // Extrai números já existentes e encontra o maior para incrementar
            gerarNumero() {
                if (!app || !app.getDemandas) return `${String(Date.now()).slice(-10)}`;
                const todas = app.getDemandas();
                // Trata números com ou sem prefixo (apenas números agora)
                const maior = Math.max(...todas.map(d => {
                    const num = d.numero && d.numero.includes('-') ? d.numero.split('-')[1] : d.numero;
                    return parseInt(num) || 0;
                }), 0);
                return `${String(maior + 1).padStart(10, '0')}`; // Formato 10 dígitos como números atuais
            }

            hoje() {
                return dataLocalISO();
            }

            obterSLARestante() {
                if (!this.vencimento || this.status === 'Concluído' || this.status === 'Pausado') return null;
                const hoje = new Date(this.hoje());
                const venc = new Date(this.vencimento);
                const diff = venc - hoje;
                const dias = Math.ceil(diff / (1000 * 60 * 60 * 24));
                return dias;
            }

            obterStatusSLA() {
                const slaRestante = this.obterSLARestante();
                if (slaRestante === null) return 'concluido';
                if (slaRestante < 0) return 'vencido';
                if (slaRestante === 0) return 'hoje';
                if (slaRestante === 1) return 'amanha';
                if (slaRestante < 3) return 'vencendo';
                return 'dentro';
            }

            obterTempoAtendimento() {
                if (!this.dataAbertura) return 0;
                const abertura = new Date(this.dataAbertura);
                const agora = new Date();
                const diff = agora - abertura;
                return Math.round(diff / (1000 * 60 * 60));
            }
        }

        // Normaliza texto para busca: minúsculas, sem acentos e sem pontuação
        // (ex.: "atendiménto." e "Atendimento" viram a mesma string comparável)
        function normalizarTexto(texto) {
            return (texto || '')
                .toString()
                .toLowerCase()
                .normalize('NFD')
                .replace(/[̀-ͯ]/g, '')
                .replace(/[^a-z0-9\s]/g, '');
        }

        // Busca dinâmica de demandas: cada palavra/número digitado precisa aparecer em ALGUM campo
        // (em qualquer ordem). Cobre nº, Nº do ticket, Nº da CSS, título, descrição, frente, tipo,
        // status, prioridade, pessoas, sistema e o histórico de interações.
        // Ex.: "1525930", "8000072831", "inc-1525930", "cadastro c4c", "alta deploy".
        function demandaCorrespondeBusca(d, termo) {
            const palavras = String(termo || '').split(/\s+/).map(normalizarTexto).filter(Boolean);
            if (!palavras.length) return true;
            const notas = Array.isArray(d.notas) ? d.notas.map(n => (n.texto || '') + ' ' + (n.autor || '')).join(' ') : '';
            const palheiro = normalizarTexto([
                d.numero, d.numeroTicket, d.numeroCss, d.titulo, d.descricao, d.origem, d.tipo,
                d.status, d.prioridade, d.solicitante, d.responsavel, d.sistema, d.observacoes, notas
            ].join(' '));
            return palavras.every(p => palheiro.includes(p));
        }

        // Escapa texto de usuário antes de inserir em innerHTML/atributos HTML.
        // Sem isso, um título ou número de demanda com "<script>" ou aspas quebra
        // a página (ou pior, executa código) para qualquer visitante — a leitura
        // do Cockpit é pública, então todo texto vindo de `demandas` é não-confiável.
        function escapeHtml(valor) {
            return String(valor ?? '').replace(/[&<>"']/g, (c) => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
            }[c]));
        }

        // Link direto para o chamado na Central de Serviços (sem API: só URL de acesso).
        // Aceita "1525930", "INC-1525930" ou "#1525930"; outros formatos não geram link.
        const URL_CENTRAL_TICKET = 'https://suporte.cvale.com.br/a/tickets/';
        function urlCentralServicos(numero) {
            const m = String(numero ?? '').trim().match(/^(?:#?INC-?|#)?(\d{5,9})$/i);
            return m ? `${URL_CENTRAL_TICKET}${m[1]}?current_tab=details` : '';
        }
        const ICONE_LINK_CENTRAL = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>';
        // Métricas de uma demanda (usadas nos insights do modal e nas colunas extras do Excel).
        // `d` precisa de status, dataAbertura, vencimento, dataConclusao, notas e historico.
        // Datas são interpretadas no horário local, sempre à meia-noite, para contar dias inteiros.
        function metricasDemanda(d) {
            const DIA = 86400000;
            const dataLocal = (s) => {
                const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
                return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
            };
            const instante = (iso) => {
                const t = iso ? new Date(iso) : null;
                return t && !isNaN(t.getTime()) ? t : null;
            };
            const diaDe = (t) => new Date(t.getFullYear(), t.getMonth(), t.getDate());
            const hoje = diaDe(new Date());
            const dias = (a, b) => Math.round((b - a) / DIA);

            const abertura = dataLocal(d.dataAbertura);
            const venc = dataLocal(d.vencimento);
            const concluida = d.status === 'Concluído';

            const historico = Array.isArray(d.historico) ? d.historico : [];
            const mudancas = historico
                .filter(h => h && h.tipo === 'status')
                .map(h => {
                    const m = String(h.texto || '').match(/Status:\s*(.+?)\s*→\s*([^(]+?)\s*(?:\(.*\))?\s*$/);
                    return { em: instante(h.em), de: m ? m[1] : '', para: m ? m[2] : '' };
                })
                .filter(m => m.em)
                .sort((a, b) => a.em - b.em);

            // Fim da contagem: conclusão (data informada ou mudança para Concluído) ou hoje
            let fim = hoje;
            if (concluida) {
                const dc = dataLocal(d.dataConclusao);
                const ult = mudancas.filter(m => m.para === 'Concluído').pop();
                fim = dc || (ult ? diaDe(ult.em) : hoje);
            }

            const notas = (Array.isArray(d.notas) ? d.notas : [])
                .filter(n => n && String(n.texto || '').trim())
                .map(n => ({ em: instante(n.em), autor: n.autor || '', texto: String(n.texto || '') }));
            const datadas = notas.filter(n => n.em).sort((a, b) => a.em - b.em);
            const ultimaNota = datadas.length ? datadas[datadas.length - 1].em : null;

            const desdeStatus = mudancas.length ? diaDe(mudancas[mudancas.length - 1].em) : abertura;

            return {
                hoje, abertura, venc, fim, concluida,
                diasAberto: abertura ? Math.max(0, dias(abertura, fim)) : null,
                diasPrazo: venc ? dias(hoje, venc) : null,
                prazoCumprido: concluida && venc ? fim <= venc : null,
                notas, notasDatadas: datadas,
                diasDesdeUltimaNota: ultimaNota ? Math.max(0, dias(diaDe(ultimaNota), hoje)) : null,
                ultimaNota,
                mudancas,
                diasNoStatus: desdeStatus ? Math.max(0, dias(desdeStatus, hoje)) : null
            };
        }

        function htmlLinkCentral(numero) {
            const url = urlCentralServicos(numero);
            if (!url) return '';
            return `<a class="link-central" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" title="Abrir chamado na Central de Serviços" aria-label="Abrir chamado na Central de Serviços" onclick="event.stopPropagation();">${ICONE_LINK_CENTRAL}</a>`;
        }

        // Escapa valor para uso como argumento dentro de um atributo inline
        // onclick="...('${valor}')". Precisa escapar para JS (contra fechar a
        // string do handler) e DEPOIS para HTML (contra fechar o atributo) — a
        // ordem importa porque o navegador decodifica entidades HTML do atributo
        // ANTES de interpretar o JS dentro dele (senão escapeHtml sozinho não
        // impede injeção: a entidade da aspa volta a virar aspa antes do parse).
        function escapeAttrJs(valor) {
            const jsEscapado = String(valor ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            return escapeHtml(jsEscapado);
        }

        // ====== PERSISTÊNCIA (SUPABASE) ======
        // Único lugar do app que conhece a tabela/colunas do Supabase
        // (cvale.cockpit_estado). CockpitApp fala só com buscar()/salvar() — se um
        // dia o backend mudar (outra tabela, outro provedor), só este objeto muda.
        // `supabaseClient` vem de supabase-config.js (script carregado antes deste).
        const SupabaseRepo = {
            // Retorna { demandas, kanbanOrder } ou null (sem cliente configurado ou
            // sem linha salva ainda). Deixa o erro propagar — quem chama decide o
            // que fazer (carregarDados() tem outras fontes de fallback).
            async buscar() {
                // Sem cliente = biblioteca do Supabase não carregou (CDN bloqueada/sem rede): é falha, não "banco vazio".
                if (!supabaseClient) throw new Error('Biblioteca do Supabase não carregou');
                const { data, error } = await supabaseClient
                    .from('cockpit_estado')
                    .select('dados, kanban_order, atualizado_em')
                    .eq('id', 1)
                    .maybeSingle();
                if (error) throw error;
                if (!data || !data.dados || data.dados.length === 0) return null;
                return { demandas: data.dados, kanbanOrder: data.kanban_order, atualizadoEm: data.atualizado_em || null };
            },

            // Só o atualizado_em da linha (consulta leve): usado para saber se outra janela, máquina ou
            // endereço (GitHub Pages pessoal x GHE) gravou depois que esta janela leu os dados.
            async buscarVersao() {
                if (!supabaseClient) throw new Error('Biblioteca do Supabase não carregou');
                const { data, error } = await supabaseClient
                    .from('cockpit_estado')
                    .select('atualizado_em')
                    .eq('id', 1)
                    .maybeSingle();
                if (error) throw error;
                return data ? data.atualizado_em : null;
            },

            // Grava o estado completo da linha única id=1. Nunca lança —
            // escrita sem login falha por RLS e isso é esperado (modo leitura),
            // então devolve { ok, motivo } para quem chama decidir se avisa o usuário.
            // Controle otimista (18/12/2026): com `base` (atualizado_em que esta janela leu), só grava se o
            // servidor ainda estiver nessa versão. Se outro lugar gravou antes, devolve motivo 'conflito'
            // em vez de sobrescrever às cegas (antes a última janela a salvar apagava o que a outra salvou).
            // Sem base (servidor nunca lido neste navegador), faz upsert como antes.
            async salvar(demandas, kanbanOrder, base) {
                if (!supabaseClient) return { ok: false, motivo: 'sem_cliente' };
                try {
                    const atualizadoEm = new Date().toISOString();
                    const registro = {
                        dados: demandas,
                        kanban_order: kanbanOrder || null,
                        atualizado_em: atualizadoEm
                    };
                    if (base) {
                        const { data, error } = await supabaseClient
                            .from('cockpit_estado')
                            .update(registro)
                            .eq('id', 1)
                            .eq('atualizado_em', base)
                            .select('id');
                        if (error) throw error;
                        if (!data || data.length === 0) return { ok: false, motivo: 'conflito' };
                    } else {
                        const { error } = await supabaseClient
                            .from('cockpit_estado')
                            .upsert({ id: 1, ...registro });
                        if (error) throw error;
                    }
                    return { ok: true, atualizadoEm };
                } catch (err) {
                    console.warn('⚠️ Supabase indisponível ou sem permissão de escrita (faça login):', err.message || err);
                    return { ok: false, motivo: 'erro', erro: err };
                }
            }
        };

        // ====== CLASSE APP ======
        // Gerenciador principal do Cockpit Operacional
        // Responsabilidades: Carregar dados, renderizar dashboard/tabelas/gráficos,
        // gerenciar filtros, tema, modal de demandas, salvar dados no localStorage
        class CockpitApp {
            // Inicializa a aplicação com dados vazios e tema
            constructor() {
                this.demandas = [];
                this.sortColumn = null;
                this.sortDirection = 'asc';
                this.kanbanOrderSalva = null;
                // Frentes com as linhas expandidas na tabela de Demandas (as demais ficam encolhidas, só com o cabeçalho do grupo)
                this.frentesExpandidas = new Set(JSON.parse(localStorage.getItem('cockpit_frentes_expandidas') || '[]'));
                // Filtros da aba Reunião Semanal (estado local, independente dos filtros da aba Demandas)
                this.filtroReuniao = { periodo: 'semana_anterior', inicio: '', fim: '', frente: '', status: '', responsavel: '', prioridade: '', sistema: '', tipo: '' };
                // Painel de filtros extras da Reunião Semanal (recolhido por padrão: tela minimalista)
                this.reuniaoFiltrosAbertos = false;
                // Grupo de status aplicado pela Reunião Semanal ao clicar num KPI (drill-down para a aba Demandas); null = sem filtro de grupo ativo
                this.filtroGrupoStatus = null;
                // Pontos importantes anotados na Reunião Semanal (bloco ao lado das torres) — só localStorage, não vai pro Supabase
                this.pontosReuniao = JSON.parse(localStorage.getItem('cockpit_pontos_reuniao') || '[]');
                // Demandas por frente do último render da Reunião Semanal (base pro modal ao clicar numa torre)
                this.reuniaoFrentesDemandas = {};
                // Estado da aba Planner (planner.js) — antes de inicializar(), que já renderiza.
                this.iniciarPlanner();
                this.inicializar();
            }

            async inicializar() {
                try {
                    // Abertura rápida: tema claro + dados do cache local aparecem na hora;
                    // Supabase e sessão de login são consultados em segundo plano e a tela
                    // é atualizada quando chegarem (antes a tela esperava a rede inteira).
                    this.carregarTema();
                    this.carregarDadosLocais();
                    // Versão do servidor que corresponde à cópia local (última sincronização): base do
                    // controle otimista caso algo seja salvo antes de o servidor responder.
                    this.dadosAtualizadoEm = this.lerEstadoSync().base || null;

                    this.vincularEventos();
                    this.vigiarOutrasJanelas();

                    this.renderizar();

                    await this.sincronizarComServidor();
                } catch (err) {
                    console.error('❌ Erro na inicialização:', err);
                }
            }

            // Removida (02/12/2026): a migração pontual ajustarVencimentosAtrasados() (28/08/2026)
            // continuava rodando a cada login e regravava o vencimento de TODA demanda atrasada para
            // 21–25/09/2026 — já no passado —, apagando o prazo real a cada abertura.

            carregarTema() {
                // Sempre abre no tema claro; o botão de tema vale apenas durante a sessão aberta.
                this.trocarTema('light', true);
            }

            // ===== CONFIGURAÇÃO CENTRALIZADA DE TEMAS =====
            THEMES = {
                // Escuro "painel de palco" (15/12/2026, referência: telão da 19ª Convenção):
                // marinho quase preto e liso + acento turquesa. Visual completo em tema-escuro.css.
                dark: {
                    bodyClass: 'theme-dark',
                    pageBackground: 'radial-gradient(1200px 520px at 50% -12%, #0d2742 0%, rgba(13, 39, 66, 0) 70%), linear-gradient(180deg, #07142a 0%, #06111f 100%)',
                    vars: {
                        '--bg-primary': '#06111f',
                        '--bg-secondary': '#0a1a2e',
                        '--bg-tertiary': '#10253f',
                        '--bg-card': '#0c1d33',
                        '--bg-overlay': 'rgba(4, 10, 20, 0.78)',
                        '--glass': '#0c1d33',
                        '--glass-border': 'rgba(125, 211, 252, 0.12)',
                        '--text-primary': '#eef6fb',
                        '--text-secondary': '#b4cadb',
                        '--text-tertiary': '#8aa6bd',
                        '--border-color': 'rgba(125, 211, 252, 0.12)',
                        '--border-light': 'rgba(125, 211, 252, 0.2)',
                        '--primary': '#2dd4bf',
                        '--success': '#2dd4bf',
                        '--danger': '#ff8a7a',
                        '--warning': '#f6c453',
                        '--info': '#5eead4'
                    }
                },
                light: {
                    bodyClass: 'theme-light',
                    pageBackground: 'linear-gradient(135deg, #f4f8fc 0%, #e4f0f8 100%)',
                    vars: {
                        '--bg-primary': '#f4f8fc',
                        '--bg-secondary': '#e4f0f8',
                        '--bg-tertiary': '#ffffff',
                        '--bg-card': '#ffffff',
                        '--bg-overlay': 'rgba(244, 248, 252, 0.8)',
                        '--glass': '#ffffff',
                        '--glass-border': '#d6e0ea',
                        '--text-primary': '#16293d',
                        '--text-secondary': '#3f566e',
                        '--text-tertiary': '#5b7088',
                        '--border-color': 'rgba(0, 58, 92, 0.12)',
                        '--border-light': 'rgba(0, 58, 92, 0.22)',
                        '--primary': '#005a9c',
                        '--success': '#14966b',
                        '--danger': '#ef4444',
                        '--warning': '#d99a0b',
                        '--info': '#00a9dc'
                    }
                }
            };

            aplicarVariaveisTema(vars) {
                const root = document.documentElement;
                Object.entries(vars).forEach(([key, value]) => {
                    root.style.setProperty(key, value);
                });
            }

            atualizarBotoesTema(tema) {
                const btnDark = document.getElementById('themeDark');
                const btnLight = document.getElementById('themeLight');

                btnDark.classList.toggle('active', tema === 'dark');
                btnLight.classList.toggle('active', tema === 'light');

                // Tema escuro: botões sobre a barra azul→ciano do cabeçalho (ativo em branco pleno, inativo
                // atenuado). Tema claro: o cabeçalho é de vidro claro e a cor vem do CSS (ios-claro.css).
                btnDark.style.color = tema === 'light' ? '' : (tema === 'dark' ? '#ffffff' : 'rgba(255, 255, 255, 0.7)');
                btnLight.style.color = tema === 'light' ? '' : 'rgba(255, 255, 255, 0.7)';
            }

            aplicarClasseTema(tema) {
                document.body.classList.remove('theme-light', 'theme-dark');
                document.body.classList.add(this.THEMES[tema].bodyClass);
            }

            aplicarBackgroundTema(tema) {
                const bg = this.THEMES[tema].pageBackground;
                document.documentElement.style.background = bg;
                document.body.style.background = bg;
            }

            atualizarInputsTema(tema) {
                const isLight = tema === 'light';
                document.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]), textarea, select').forEach(el => {
                    if (isLight) {
                        el.style.color = '#16293d';
                        el.style.background = '#ffffff';
                    } else {
                        el.style.color = '';
                        el.style.background = '';
                    }
                });
            }

            // Carrega demandas do servidor (arquivo JSON) ou SEED_DEMANDAS
            // Prioridade: 1) Arquivo JSON no servidor, 2) SEED_DEMANDAS
            // Migra status antigos para os novos nomes
            migrarStatus(status) {
                const mapeamento = {
                    // Antigos → Novos
                    'Novo': 'Pendente',
                    'Em análise': 'Em Andamento',
                    'Em Análise': 'Em Andamento',
                    'Em entendimento': 'Em Andamento',
                    'Em Entendimento': 'Em Andamento',
                    'Em desenvolvimento': 'Em Andamento',
                    'Em Desenvolvimento': 'Em Andamento',
                    'Triagem': 'Pendente',
                    'Aguardando retorno': 'Aguardando Retorno TI',
                    'Aguardando Retorno': 'Aguardando Retorno TI',
                    'Aguardando terceiros': 'Aguardando Retorno TI',
                    'Aguardando Terceiros': 'Aguardando Retorno TI',
                    'Aguardando Produção': 'Enviar a Produção',
                    'Testes Integrados': 'Em Testes Integrados',
                    'Testes com erro': 'Testes Com Erros',
                    'Testes Com Erro': 'Testes Com Erros',
                    'EM ORÇAMENTAÇÃO': 'Em Orçamentação',
                    'Finalizado': 'Concluído',
                    'Cancelado': 'Pausado'
                };
                return mapeamento[status] || status;
            }

            // Mostra na hora o que já existe no navegador (cache local + SEED), sem rede.
            carregarDadosLocais() {
                const { demandasLocal, demandasSeed } = this.lerFontesLocais();
                this.demandas = this.mesclarFontes([], demandasLocal, demandasSeed);
            }

            // Em segundo plano: consulta sessão + Supabase em paralelo e decide qual versão vale
            // (ver aplicarRetornoServidor). Atualiza a tela só quando os dados chegam.
            async sincronizarComServidor() {
                this.sincronizandoDemandas = true;
                try {
                    const [, retornoBusca] = await Promise.allSettled([
                        (typeof CockpitAuth !== 'undefined') ? CockpitAuth.inicializar() : null,
                        SupabaseRepo.buscar()
                    ]);
                    await this.aplicarRetornoServidor(retornoBusca);
                } finally {
                    this.sincronizandoDemandas = false;
                }
                this.vigiarPendencias();

                // Tarefas pessoais do Planner (tabela privada; só com login)
                this.sincronizarPlanner();
            }

            // Decide qual versão vale depois de consultar o servidor (07/12/2026). Antes o servidor
            // sempre vencia e a abertura regravava tudo: alterações feitas numa rede onde o Supabase
            // não responde ficavam só no navegador e eram sobrescritas pela versão antiga do servidor
            // ao abrir em outra rede, e demandas excluídas voltavam a partir da cópia local.
            // - servidor fora: mantém a cópia local e mostra o aviso (alterações seguem guardadas aqui);
            // - sem pendência neste navegador: o servidor vale inteiro (nada "ressuscita" do cache local);
            // - com pendência e servidor intacto desde a última sincronização: esta cópia vale e é enviada;
            // - com pendência e servidor alterado em outro lugar: o usuário escolhe (popup).
            async aplicarRetornoServidor(retornoBusca) {
                if (retornoBusca.status !== 'fulfilled') {
                    const motivo = retornoBusca.reason?.message || String(retornoBusca.reason || '');
                    console.warn('⚠️ Servidor indisponível — usando a cópia deste navegador:', motivo);
                    this.servidorOffline = true;
                    this.atualizarAvisoSync();
                    return;
                }
                this.servidorOffline = false;
                const resultado = retornoBusca.value;
                const sync = this.lerEstadoSync();
                const { demandasLocal, demandasSeed } = this.lerFontesLocais();
                const temPendencia = !!sync.pendente && demandasLocal.length > 0;

                if (!resultado) {
                    // Servidor sem dados: a cópia local é a única fonte.
                    if (demandasLocal.length && this.podeGravar()) await this.salvarDados();
                    this.atualizarAvisoSync();
                    return;
                }

                const demandasServidor = resultado.demandas.map(d => {
                    d.status = this.migrarStatus(d.status);
                    return new Demanda(d);
                });
                this.kanbanOrderSalva = resultado.kanbanOrder;

                let manterLocal = false;
                let houveConflito = false;
                let jaEnviado = false;
                if (temPendencia) {
                    const servidorIntacto = !!sync.base && Date.parse(sync.base) === Date.parse(resultado.atualizadoEm);
                    // A pendência é marcada antes do envio: se a janela fechou com o envio já concluído,
                    // o servidor tem exatamente esta cópia — não é conflito, só falta limpar a marca.
                    jaEnviado = !servidorIntacto && jsonCanonico(demandasLocal) === jsonCanonico(demandasServidor);
                    if (!jaEnviado) {
                        houveConflito = !servidorIntacto;
                        manterLocal = servidorIntacto || await this.perguntarConflito(demandasLocal, demandasServidor, sync, resultado.atualizadoEm);
                    }
                }

                if (manterLocal) {
                    if (houveConflito) this.criarBackup('versao_servidor_descartada', demandasServidor);
                    this.demandas = this.mesclarFontes(demandasLocal, demandasLocal, demandasSeed);
                    // Intacto ou escolhido pelo usuário: esta cópia substitui a versão atual do servidor.
                    this.dadosAtualizadoEm = resultado.atualizadoEm;
                    this.renderizar();
                    if (this.podeGravar()) await this.salvarDados();
                } else {
                    if (temPendencia && !jaEnviado) this.criarBackup('versao_local_descartada', demandasLocal);
                    this.dadosAtualizadoEm = resultado.atualizadoEm;
                    this.demandas = this.mesclarFontes(demandasServidor, [], demandasSeed);
                    this.recuperarReferenciasDoLocal(this.demandas, demandasLocal);
                    this.gravarEstadoSync({ pendente: false, base: resultado.atualizadoEm, alteradoEm: null });
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.demandas));
                    this.renderizar();
                }
                this.atualizarAvisoSync();
            }

            // Popup de conflito: true = manter a versão deste navegador; false = usar a do servidor.
            perguntarConflito(local, servidor, sync, atualizadoServidor) {
                const ativas = (lista) => lista.filter(d => d.status !== 'Concluído').length;
                return this.mostrarConfirmacao({
                    icon: '🔀',
                    title: 'Duas versões diferentes',
                    message: `Este navegador tem alterações que não chegaram ao servidor (${local.length} demandas, ${ativas(local)} ativas, desde ${this.formatarDataHoraSync(sync.alteradoEm)}). `
                        + `O servidor também foi alterado em outro lugar (${servidor.length} demandas, ${ativas(servidor)} ativas, em ${this.formatarDataHoraSync(atualizadoServidor)}). `
                        + 'Qual versão manter? A outra fica guardada no histórico de backups deste navegador.',
                    confirmText: 'Manter deste navegador',
                    cancelText: 'Usar do servidor'
                });
            }

            formatarDataHoraSync(iso) {
                const data = iso ? new Date(iso) : null;
                if (!data || isNaN(data)) return 'data desconhecida';
                return data.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
            }

            podeGravar() {
                return typeof CockpitAuth !== 'undefined' && CockpitAuth.estaLogado();
            }

            lerEstadoSync() {
                try {
                    return JSON.parse(localStorage.getItem(SYNC_STATE_KEY) || 'null') || {};
                } catch (e) {
                    return {};
                }
            }

            gravarEstadoSync(mudancas) {
                localStorage.setItem(SYNC_STATE_KEY, JSON.stringify({ ...this.lerEstadoSync(), ...mudancas }));
            }

            // Reenvia sozinho quando a conexão volta: evento online, ao voltar para a aba e a cada 2 min.
            // Sem pendência, nos mesmos momentos confere se o servidor foi alterado em outro lugar.
            vigiarPendencias() {
                if (this.vigiaPendenciasInstalada) return;
                this.vigiaPendenciasInstalada = true;
                const tentar = () => {
                    if (this.lerEstadoSync().pendente || this.servidorOffline) this.tentarEnviarPendentes();
                    else this.verificarServidorAtualizado();
                };
                window.addEventListener('online', tentar);
                document.addEventListener('visibilitychange', () => {
                    if (document.visibilityState === 'visible') tentar();
                });
                setInterval(tentar, INTERVALO_REENVIO_MS);
            }

            // Navegador e app do Windows (atalho) são janelas do mesmo perfil: compartilham o localStorage,
            // mas cada uma guarda as demandas em memória. Sem isto, a janela desatualizada regravava por cima
            // do que a outra salvou e o aviso de pendência só sumia ao recarregar. Aqui:
            // - o evento `storage` (só dispara na OUTRA janela) recarrega as demandas e o aviso;
            // - entrar no modo edição em qualquer janela envia a pendência na hora, em todas.
            vigiarOutrasJanelas() {
                if (this.vigiaJanelasInstalada) return;
                this.vigiaJanelasInstalada = true;
                let agendado = null;
                const aplicar = () => {
                    agendado = null;
                    // Não troca os objetos em memória enquanto há edição em andamento nesta janela.
                    if (this.emEdicao()) {
                        agendado = setTimeout(aplicar, 1500);
                        return;
                    }
                    this.carregarDadosLocais();
                    this.dadosAtualizadoEm = this.lerEstadoSync().base || this.dadosAtualizadoEm;
                    this.renderizar();
                    this.atualizarAvisoSync();
                };
                window.addEventListener('storage', (e) => {
                    if (e.key === SYNC_STATE_KEY) this.atualizarAvisoSync();
                    if (e.key === STORAGE_KEY && e.newValue && !agendado) agendado = setTimeout(aplicar, 400);
                    // Pontos da Reunião (só neste navegador): sem isto, a janela que abriu antes regravava a
                    // lista antiga por cima dos pontos anotados na outra.
                    if (e.key === 'cockpit_pontos_reuniao') {
                        try { this.pontosReuniao = JSON.parse(e.newValue || '[]'); } catch (_) { this.pontosReuniao = []; }
                        if (document.querySelector('.tab.active')?.dataset.tab === 'reuniao') this.renderizarReuniaoSemanal();
                    }
                });
                window.addEventListener('cockpit-auth', (e) => {
                    this.atualizarAvisoSync();
                    if (e.detail && e.detail.logado) this.tentarEnviarPendentes();
                });
            }

            // Há edição ou gravação em andamento nesta janela: não trocar os objetos em memória agora.
            emEdicao() {
                return !!(this.salvandoDemanda
                    || this.gravandoServidor
                    || document.getElementById('modalDemanda')?.classList.contains('active')
                    || document.querySelector('.confirm-modal.active'));
            }

            // Sem pendência: confere (consulta leve) se outra janela, máquina ou endereço gravou no servidor
            // depois desta leitura e, se gravou, recarrega do servidor. Antes a janela do app ficava o dia todo
            // com a versão da abertura e a próxima gravação dela apagava o que tinha sido salvo em outro lugar.
            async verificarServidorAtualizado() {
                if (this.sincronizandoDemandas || document.visibilityState !== 'visible' || this.emEdicao()) return;
                this.sincronizandoDemandas = true;
                try {
                    const versao = await SupabaseRepo.buscarVersao();
                    const mesmaVersao = versao && this.dadosAtualizadoEm
                        && Date.parse(versao) === Date.parse(this.dadosAtualizadoEm);
                    if (!versao || mesmaVersao || this.emEdicao() || this.lerEstadoSync().pendente) return;
                    const [retornoBusca] = await Promise.allSettled([SupabaseRepo.buscar()]);
                    if (this.emEdicao()) return;
                    await this.aplicarRetornoServidor(retornoBusca);
                } catch (err) {
                    // Sem rede: segue com a versão em memória; o reenvio/aviso trata a falha de conexão.
                    console.warn('⚠️ Não foi possível conferir a versão do servidor:', err.message || err);
                } finally {
                    this.sincronizandoDemandas = false;
                }
            }

            async entrarEEnviar() {
                if (typeof CockpitAuth === 'undefined') return;
                await CockpitAuth.entrar();
                if (CockpitAuth.estaLogado()) {
                    this.mostrarToast('🔓 Modo edição ativado');
                    this.tentarEnviarPendentes();
                }
            }

            async tentarEnviarPendentes() {
                if (this.sincronizandoDemandas || this.gravandoServidor) return;
                const sync = this.lerEstadoSync();
                if (!sync.pendente && !this.servidorOffline) return;
                // Gravação em andamento (nesta ou noutra janela do mesmo navegador): espera ela terminar,
                // senão a pendência marcada antes do envio pareceria conflito.
                if (sync.enviandoDesde && (Date.now() - Date.parse(sync.enviandoDesde)) < 30000) return;
                this.sincronizandoDemandas = true;
                try {
                    const [retornoBusca] = await Promise.allSettled([SupabaseRepo.buscar()]);
                    await this.aplicarRetornoServidor(retornoBusca);
                } finally {
                    this.sincronizandoDemandas = false;
                }
            }

            // Faixa abaixo do cabeçalho: aparece só quando o servidor não responde ou há alterações
            // que ainda não chegaram a ele (antes essa falha era silenciosa).
            atualizarAvisoSync() {
                const el = document.getElementById('avisoSync');
                if (!el) return;
                const sync = this.lerEstadoSync();
                const desde = this.formatarDataHoraSync(sync.alteradoEm);
                // Envio em andamento (marca gravada antes da rede): não mostra a faixa por 30 s, para ela não
                // piscar a cada gravação; se a janela fechou no meio do envio, a faixa volta depois disso.
                const enviando = !!sync.enviandoDesde && (Date.now() - Date.parse(sync.enviandoDesde)) < 30000;
                let texto = '';
                if (enviando && !this.servidorOffline) {
                    texto = '';
                } else if (this.servidorOffline) {
                    texto = 'Sem conexão com o servidor nesta rede: mostrando a cópia salva neste navegador.';
                    texto += sync.pendente
                        ? ` Há alterações guardadas só aqui (desde ${desde}); elas serão enviadas quando a conexão voltar.`
                        : ' O que for alterado agora fica guardado aqui e é enviado quando a conexão voltar.';
                } else if (sync.pendente) {
                    texto = this.podeGravar()
                        ? `Há alterações deste navegador ainda não enviadas ao servidor (desde ${desde}).`
                        : `Há alterações deste navegador ainda não enviadas ao servidor (desde ${desde}). Entre no modo edição (Ctrl+Alt+L) para enviar.`;
                }
                el.hidden = !texto;
                if (!texto) {
                    el.innerHTML = '';
                    return;
                }
                const precisaEntrar = !this.servidorOffline && !this.podeGravar();
                const rotuloBotao = precisaEntrar ? 'Entrar e enviar' : 'Tentar agora';
                el.innerHTML = `<i data-lucide="cloud-off" class="aviso-sync-icone" aria-hidden="true"></i>`
                    + `<span class="aviso-sync-texto">${escapeHtml(texto)}</span>`
                    + `<button type="button" class="btn btn-secondary aviso-sync-btn">${rotuloBotao}</button>`;
                el.querySelector('.aviso-sync-btn')?.addEventListener('click', () => {
                    if (precisaEntrar) this.entrarEEnviar();
                    else this.tentarEnviarPendentes();
                });
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }

            // Restauração de backup (Ctrl+Alt+B): escolhe um .json (backup do app ou lista de demandas),
            // mostra a prévia e, se confirmado, substitui TODAS as demandas e grava no servidor.
            // Antes de substituir, a versão atual é baixada como .json e guardada no histórico de backups.
            restaurarDeArquivo() {
                if (!this.podeGravar()) {
                    this.mostrarToast('📖 Entre no modo edição (Ctrl+Alt+L) antes de restaurar um backup', 'warning');
                    return;
                }
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = '.json,application/json';
                input.addEventListener('change', async () => {
                    const arquivo = input.files && input.files[0];
                    if (!arquivo) return;
                    let lista;
                    let quando = '';
                    try {
                        const conteudo = JSON.parse(await arquivo.text());
                        lista = Array.isArray(conteudo) ? conteudo : conteudo.demandas;
                        if (!Array.isArray(conteudo)) quando = conteudo.timestamp || '';
                        if (!Array.isArray(lista) || lista.length === 0) throw new Error('sem demandas');
                    } catch (err) {
                        this.mostrarToast('❌ Arquivo inválido: não é um backup de demandas', 'error');
                        return;
                    }
                    const ativas = (l) => l.filter(d => d.status !== 'Concluído').length;
                    const deQuando = quando ? ` de ${this.formatarDataHoraSync(quando)}` : '';
                    const confirmado = await this.mostrarConfirmacao({
                        icon: '♻️',
                        title: 'Restaurar backup',
                        message: `Substituir as ${this.demandas.length} demandas atuais (${ativas(this.demandas)} ativas) pelas ${lista.length} do backup${deQuando} (${ativas(lista)} ativas)? A versão atual será baixada como arquivo antes.`,
                        confirmText: 'Restaurar',
                        cancelText: 'Cancelar',
                        type: 'danger'
                    });
                    if (!confirmado) return;

                    const agora = new Date();
                    const atual = { timestamp: agora.toISOString(), motivo: 'antes_restaurar', quantidade: this.demandas.length, demandas: this.demandas };
                    const blob = new Blob([JSON.stringify(atual)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `minhas-atividades-antes-restaurar-${dataLocalISO(agora)}-${String(agora.getHours()).padStart(2, '0')}${String(agora.getMinutes()).padStart(2, '0')}.json`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);

                    this.criarBackup('antes_restaurar');
                    this.demandas = lista.map(d => {
                        d.status = this.migrarStatus(d.status);
                        return new Demanda(d);
                    });
                    this.renderizar();
                    await this.salvarDados();
                    this.mostrarToast(this.lerEstadoSync().pendente
                        ? '⚠️ Backup restaurado só neste navegador: o servidor não respondeu'
                        : `✅ Backup restaurado: ${this.demandas.length} demandas gravadas no servidor`);
                });
                input.click();
            }

            lerFontesLocais() {
                let demandasLocal = [];
                let demandasSeed = [];

                // 2. Carrega do localStorage (backup local)
                try {
                    const localData = localStorage.getItem(STORAGE_KEY);
                    if (localData) {
                        const parsed = JSON.parse(localData);
                        demandasLocal = parsed.map(d => {
                            d.status = this.migrarStatus(d.status);
                            return new Demanda(d);
                        });
                    }
                } catch (err) {
                    console.warn('⚠️ Erro ao ler localStorage:', err);
                }

                // 3. Carrega SEED_DEMANDAS (dados iniciais)
                try {
                    if (SEED_DEMANDAS && SEED_DEMANDAS.length > 0) {
                        demandasSeed = SEED_DEMANDAS.map((d, idx) => {
                            try {
                                const demanda = new Demanda(d);
                                if (demanda.numero && demanda.numero.startsWith('DEM-')) {
                                    demanda.numero = demanda.numero.replace('DEM-', '');
                                }
                                return demanda;
                            } catch (err) {
                                console.error(`❌ Erro ao criar Demanda ${idx}:`, err.message);
                                return null;
                            }
                        }).filter(d => d !== null);
                    }
                } catch (err) {
                    console.error('❌ Erro ao ler SEED_DEMANDAS:', err);
                }

                return { demandasLocal, demandasSeed };
            }

            // PROTEÇÃO ANTI-PERDA: mescla todas as fontes. Supabase é sempre a fonte de verdade
            // quando o registro existe lá — nunca escolher a fonte "com mais itens" (um backup
            // local desatualizado pode ter mais linhas que o banco atual e "vencer" por tamanho,
            // congelando a tela num status antigo). LocalStorage/SEED só preenchem registros que
            // o Supabase não tem (ex.: criados offline, sem estar logado).
            mesclarFontes(demandasServidor, demandasLocal, demandasSeed) {
                const mapaDemandas = new Map();
                [demandasServidor, demandasLocal, demandasSeed].forEach(dados => {
                    dados.forEach(d => {
                        const chave = d.numero || d.id;
                        if (!mapaDemandas.has(chave)) {
                            mapaDemandas.set(chave, d);
                        }
                    });
                });
                const resultado = Array.from(mapaDemandas.values());
                this.recuperarReferenciasDoLocal(resultado, demandasLocal);
                return resultado;
            }

            // Nº Ticket / Nº CSS vazios no servidor (ex.: apagados por página antiga em cache ou editados
            // sem login) são preenchidos com o valor guardado neste navegador: cache local e histórico de
            // backups (do mais novo para o mais antigo). Nunca sobrescreve valor já preenchido.
            recuperarReferenciasDoLocal(demandas, demandasLocal) {
                try {
                    const fontes = [demandasLocal];
                    try { fontes.push(JSON.parse(localStorage.getItem(BACKUP_KEY) || '{}').demandas || []); } catch (e) {}
                    try { (JSON.parse(localStorage.getItem(BACKUP_HISTORY_KEY) || '[]')).forEach(b => fontes.push(b.demandas || [])); } catch (e) {}
                    const refs = new Map();
                    fontes.forEach(lista => lista.forEach(d => {
                        const chave = d.numero || d.id;
                        const r = refs.get(chave) || {};
                        if (!r.numeroTicket && d.numeroTicket) r.numeroTicket = d.numeroTicket;
                        if (!r.numeroCss && d.numeroCss) r.numeroCss = d.numeroCss;
                        refs.set(chave, r);
                    }));
                    demandas.forEach(d => {
                        const r = refs.get(d.numero || d.id);
                        if (!r) return;
                        if (!d.numeroTicket && r.numeroTicket) d.numeroTicket = r.numeroTicket;
                        if (!d.numeroCss && r.numeroCss) d.numeroCss = r.numeroCss;
                    });
                } catch (err) {
                    console.warn('⚠️ Não foi possível recuperar Ticket/CSS do cache local:', err);
                }
            }

            atualizarTimestamp() {
                const agora = new Date();
                const horas = agora.getHours().toString().padStart(2, '0');
                const minutos = agora.getMinutes().toString().padStart(2, '0');
                const dia = agora.getDate().toString().padStart(2, '0');
                const mes = (agora.getMonth() + 1).toString().padStart(2, '0');
                
                const el = document.getElementById('ultimaAtualizacao');
                if (el) {
                    el.textContent = `${horas}:${minutos} - ${dia}/${mes}`;
                    el.classList.remove('atualizado');
                    void el.offsetWidth; // force reflow
                    el.classList.add('atualizado');
                }
            }

            // ========== SISTEMA DE BACKUP E PROTEÇÃO ==========
            
            // Cria backup antes de qualquer operação crítica
            criarBackup(motivo = 'auto', lista = this.demandas) {
                try {
                    const backupAtual = {
                        timestamp: new Date().toISOString(),
                        motivo: motivo,
                        quantidade: lista.length,
                        demandas: JSON.parse(JSON.stringify(lista))
                    };
                    
                    // Salva backup atual
                    localStorage.setItem(BACKUP_KEY, JSON.stringify(backupAtual));
                    
                    // Mantém histórico dos últimos 5 backups
                    let historico = [];
                    try {
                        const hist = localStorage.getItem(BACKUP_HISTORY_KEY);
                        if (hist) historico = JSON.parse(hist);
                    } catch(e) {}
                    
                    historico.unshift(backupAtual);
                    if (historico.length > 5) historico = historico.slice(0, 5);
                    localStorage.setItem(BACKUP_HISTORY_KEY, JSON.stringify(historico));
                    
                    return true;
                } catch (err) {
                    console.error('❌ Erro ao criar backup:', err);
                    return false;
                }
            }
            
            // Recupera backup mais recente
            recuperarBackup() {
                try {
                    const backup = localStorage.getItem(BACKUP_KEY);
                    if (backup) {
                        const dados = JSON.parse(backup);
                        return dados;
                    }
                } catch (err) {
                    console.error('❌ Erro ao recuperar backup:', err);
                }
                return null;
            }
            
            // Lista histórico de backups
            listarBackups() {
                try {
                    const hist = localStorage.getItem(BACKUP_HISTORY_KEY);
                    if (hist) return JSON.parse(hist);
                } catch(e) {}
                return [];
            }

            // Persiste demandas no servidor (arquivo JSON) e localStorage (backup)
            async salvarDados() {
                // ===== PROTEÇÃO CRÍTICA: VALIDAÇÃO ANTES DE SALVAR =====
                
                // 1. Verificar se não está salvando array vazio ou muito pequeno
                if (!this.demandas || this.demandas.length === 0) {
                    console.error('🚫 BLOQUEADO: Tentativa de salvar array vazio!');
                    this.mostrarToast('❌ Erro crítico: Não é permitido salvar sem demandas', 'error');
                    // Tenta recuperar do backup
                    const backup = this.recuperarBackup();
                    if (backup && backup.demandas.length > 0) {
                        this.demandas = backup.demandas.map(d => new Demanda(d));
                    }
                    return false;
                }
                
                // 2. Verificar se não está perdendo demandas (abaixo do mínimo seguro)
                if (this.demandas.length < MIN_DEMANDAS_SEGURO) {
                    console.warn(`⚠️ ALERTA: Quantidade (${this.demandas.length}) abaixo do mínimo seguro (${MIN_DEMANDAS_SEGURO})`);
                    // Verifica se tem backup com mais dados
                    const backup = this.recuperarBackup();
                    if (backup && backup.demandas.length > this.demandas.length) {
                        console.warn(`🔄 Backup tem ${backup.demandas.length} demandas - mesclando...`);
                        // Mescla mantendo todas as demandas únicas
                        const mapa = new Map();
                        this.demandas.forEach(d => mapa.set(d.numero || d.id, d));
                        backup.demandas.forEach(d => {
                            const chave = d.numero || d.id;
                            if (!mapa.has(chave)) {
                                mapa.set(chave, new Demanda(d));
                            }
                        });
                        this.demandas = Array.from(mapa.values());
                    }
                }
                
                // 3. Criar backup ANTES de salvar
                this.criarBackup('antes_salvar');
                
                // Salva no Supabase (banco na nuvem). Escrita exige login (RLS em schema.sql) —
                // sem login, o app continua funcionando só com o backup local (localStorage).
                // Backup no localStorage (principal) — antes da rede, para não depender dela.
                localStorage.setItem(STORAGE_KEY, JSON.stringify(this.demandas));

                // Pendência marcada ANTES do envio (18/12/2026): se a janela fechar ou recarregar no meio
                // da gravação, a próxima abertura sabe que esta cópia talvez não chegou ao servidor (antes
                // a marca só era gravada depois da falha e a edição se perdia). `enviandoDesde` só
                // esconde a faixa de aviso durante o envio normal.
                const estadoAnterior = this.lerEstadoSync();
                const alteradoEm = estadoAnterior.pendente ? estadoAnterior.alteradoEm : new Date().toISOString();
                this.gravarEstadoSync({ pendente: true, alteradoEm, enviandoDesde: new Date().toISOString() });

                this.gravandoServidor = true;
                let resultado;
                try {
                    resultado = await SupabaseRepo.salvar(this.demandas, this.kanbanOrderSalva, this.dadosAtualizadoEm);
                } finally {
                    this.gravandoServidor = false;
                }
                if (resultado.ok) {
                    this.dadosAtualizadoEm = resultado.atualizadoEm;
                    this.servidorOffline = false;
                    this.gravarEstadoSync({ pendente: false, base: resultado.atualizadoEm, alteradoEm: null, enviandoDesde: null });
                } else if (resultado.motivo === 'conflito') {
                    // Outro lugar gravou depois que esta janela leu. Guarda esta cópia como pendente com a
                    // base ANTIGA (a desta janela), para o fluxo de sincronização detectar o conflito e
                    // perguntar qual versão manter — nada é sobrescrito sem escolha.
                    this.gravarEstadoSync({ pendente: true, base: this.dadosAtualizadoEm, alteradoEm, enviandoDesde: null });
                    this.mostrarToast('⚠️ As demandas foram alteradas em outro lugar depois que esta janela abriu', 'warning');
                    setTimeout(() => this.tentarEnviarPendentes(), 0);
                } else {
                    // Marca a pendência: na próxima conexão esta cópia é enviada (ou vira conflito, se o
                    // servidor também mudou) em vez de ser sobrescrita pela versão antiga do servidor.
                    this.gravarEstadoSync({ pendente: true, alteradoEm, enviandoDesde: null });
                    if (!this.podeGravar()) {
                        this.mostrarToast('📖 Somente leitura: entre no modo edição para salvar no servidor', 'warning');
                    } else if (!estadoAnterior.pendente) {
                        this.mostrarToast('⚠️ Sem conexão com o servidor: a alteração ficou guardada só neste navegador e será enviada quando a conexão voltar', 'warning');
                    }
                }
                this.atualizarAvisoSync();

                return true;
            }

            // Obtém a ordem das colunas do Kanban do localStorage
            // Se não existir, usa a ordem padrão
            obterOrdemKanban(statusUnicos) {
                try {
                    const ordemSalva = localStorage.getItem(KANBAN_ORDER_KEY);
                    if (ordemSalva) {
                        const ordem = JSON.parse(ordemSalva);
                        // Validar que todos os status atuais estão na ordem salva
                        const statusAtuais = new Set(statusUnicos);
                        const ordemFiltrada = ordem.filter(s => statusAtuais.has(s));
                        // Adicionar novos status que não estão na ordem salva
                        statusUnicos.forEach(s => {
                            if (!ordemFiltrada.includes(s)) {
                                ordemFiltrada.push(s);
                            }
                        });
                        return ordemFiltrada;
                    }
                } catch (err) {
                    console.warn('Erro ao carregar ordem do Kanban:', err);
                }
                // Ordem padrão se não houver salva ou houver erro
                return statusUnicos;
            }

            // Salva a ordem das colunas do Kanban no localStorage
            salvarOrdemKanban(ordem) {
                try {
                    localStorage.setItem(KANBAN_ORDER_KEY, JSON.stringify(ordem));
                } catch (err) {
                    console.error('Erro ao salvar ordem do Kanban:', err);
                }
            }

            vincularEventos() {
                // Restaurar backup a partir de arquivo .json (Ctrl+Alt+B; exige modo edição)
                document.addEventListener('keydown', (e) => {
                    if (e.ctrlKey && e.altKey && (e.key === 'b' || e.key === 'B')) {
                        e.preventDefault();
                        this.restaurarDeArquivo();
                    }
                });

                // Abas
                document.querySelectorAll('.tab').forEach(tab => {
                    tab.addEventListener('click', (e) => {
                        const abaAtiva = tab.dataset.tab;
                        this.trocarAba(abaAtiva);
                    });
                });

                // Modal
                document.getElementById('btnNewDemand').addEventListener('click', () => this.abrirModalNova());
                ['numeroTicket', 'numeroCss', 'titulo'].forEach((id) => {
                    document.getElementById(id).addEventListener('input', () => this.atualizarTituloModal());
                });
                document.getElementById('closeModal').addEventListener('click', () => this.fecharModal());
                document.getElementById('btnCancelar').addEventListener('click', () => this.fecharModal());
                document.getElementById('formDemanda').addEventListener('submit', (e) => this.salvarDemanda(e));
                // Insights do modal acompanham o que está sendo digitado/escolhido (datas, status)
                ['input', 'change'].forEach(tipo => {
                    document.getElementById('formDemanda').addEventListener(tipo, () => this.atualizarInsightsModal());
                });
                // Ao escolher "Concluído" no modal, progresso já pula pra 100% na hora
                // (reforçado de novo em salvarDemanda, caso o campo mude por outro caminho).
                document.getElementById('status').addEventListener('change', (e) => {
                    if (e.target.value === 'Concluído') {
                        document.getElementById('progresso').value = 100;
                    }
                });

                // Exportar/Importar
                document.getElementById('btnExportDemandas').addEventListener('click', () => this.exportarDemandas());
                document.getElementById('btnExportHtml').addEventListener('click', () => this.exportarRelatorioHtml());
                document.getElementById('btnImportDemandas').addEventListener('click', () => document.getElementById('inputImportFile').click());
                document.getElementById('inputImportFile').addEventListener('change', (e) => this.importarDemandas(e));
                
                // Fechar modal ao clicar fora (no overlay)
                // Só fecha se o clique COMEÇOU e TERMINOU no overlay; arrastar para selecionar
                // texto e soltar fora do popup não deve fechar o modal.
                let mousedownNoOverlay = false;
                const modalDemandaEl = document.getElementById('modalDemanda');
                modalDemandaEl.addEventListener('mousedown', (e) => {
                    mousedownNoOverlay = e.target === modalDemandaEl;
                });
                modalDemandaEl.addEventListener('click', (e) => {
                    if (e.target === modalDemandaEl && mousedownNoOverlay) {
                        this.fecharModal();
                    }
                    mousedownNoOverlay = false;
                });

                // Modal de demandas da torre (Reunião Semanal → Visão por Frente)
                document.getElementById('closeModalTorre').addEventListener('click', () => this.fecharModalTorreDemandas());
                let mousedownNoOverlayTorre = false;
                const modalTorreEl = document.getElementById('modalTorreDemandas');
                modalTorreEl.addEventListener('mousedown', (e) => {
                    mousedownNoOverlayTorre = e.target === modalTorreEl;
                });
                modalTorreEl.addEventListener('click', (e) => {
                    if (e.target === modalTorreEl && mousedownNoOverlayTorre) {
                        this.fecharModalTorreDemandas();
                    }
                    mousedownNoOverlayTorre = false;
                });

                // Filtros — interação manual aqui sempre limpa um eventual grupo de status
                // vindo do drill-down da Reunião Semanal (this.filtroGrupoStatus)
                const limparGrupoStatusEFiltrar = () => { this.filtroGrupoStatus = null; this.filtrarDemandas(); };
                document.getElementById('searchDemand').addEventListener('input', limparGrupoStatusEFiltrar);
                document.getElementById('filterTipo').addEventListener('change', limparGrupoStatusEFiltrar);
                document.getElementById('filterStatus').addEventListener('change', limparGrupoStatusEFiltrar);
                document.getElementById('filterPrioridade').addEventListener('change', limparGrupoStatusEFiltrar);
                document.getElementById('filterSLA').addEventListener('change', limparGrupoStatusEFiltrar);

                // Flag "Mostrar concluídos" no cabeçalho da coluna Status — oculta por padrão
                const toggleConcluidos = document.getElementById('toggleConcluidos');
                if (toggleConcluidos) {
                    toggleConcluidos.checked = localStorage.getItem('cockpit_mostrar_concluidos') === 'true';
                    toggleConcluidos.addEventListener('change', () => {
                        localStorage.setItem('cockpit_mostrar_concluidos', toggleConcluidos.checked);
                        this.filtrarDemandas();
                    });
                }

                // Custom Selects
                this.inicializarCustomSelects();

                // Tema
                document.getElementById('themeDark').addEventListener('click', () => this.trocarTema('dark'));
                document.getElementById('themeLight').addEventListener('click', () => this.trocarTema('light'));

                // Login Supabase (modo edição) / logout
                document.getElementById('btnAuthSupabase').addEventListener('click', async () => {
                    if (typeof CockpitAuth === 'undefined') return;
                    if (CockpitAuth.estaLogado()) {
                        await CockpitAuth.sair();
                        this.mostrarToast('🔒 Sessão encerrada — voltou ao modo somente leitura');
                    } else {
                        await CockpitAuth.entrar();
                        if (CockpitAuth.estaLogado()) {
                            this.mostrarToast('🔓 Modo edição ativado');
                        }
                    }
                });

                // Ordenação de colunas
                document.querySelectorAll('thead th[data-sort]').forEach(th => {
                    th.addEventListener('click', (e) => {
                        const coluna = th.dataset.sort;
                        if (this.sortColumn === coluna) {
                            this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
                        } else {
                            this.sortColumn = coluna;
                            this.sortDirection = 'asc';
                        }
                        this.atualizarIndicadoresSort();
                        this.filtrarDemandas();
                    });
                });
            }

            inicializarCustomSelects() {
                document.querySelectorAll('.custom-select').forEach(select => {
                    const trigger = select.querySelector('.custom-select-trigger');
                    const menu = select.querySelector('.custom-select-menu');
                    const options = select.querySelectorAll('.custom-select-option');
                    const hidden = select.querySelector('input[type="hidden"]');
                    const label = trigger.querySelector('span');

                    trigger.addEventListener('click', () => {
                        document.querySelectorAll('.custom-select').forEach(s => {
                            if (s !== select) s.classList.remove('open');
                        });
                        select.classList.toggle('open');
                    });

                    options.forEach(option => {
                        option.addEventListener('click', () => {
                            options.forEach(o => o.classList.remove('active'));
                            option.classList.add('active');

                            hidden.value = option.dataset.value;
                            label.textContent = option.textContent;
                            select.classList.remove('open');

                            // Disparar evento de mudança
                            hidden.dispatchEvent(new Event('change', { bubbles: true }));
                        });
                    });
                });

                document.addEventListener('click', (e) => {
                    if (!e.target.closest('.custom-select')) {
                        document.querySelectorAll('.custom-select').forEach(select => {
                            select.classList.remove('open');
                        });
                    }
                });
            }

            limparFiltrosDemandas() {
                const searchInput = document.getElementById('searchDemand');
                if (searchInput) {
                    searchInput.value = '';
                }

                document.querySelectorAll('.filters-bar .custom-select').forEach(select => {
                    const trigger = select.querySelector('.custom-select-trigger');
                    const hidden = select.querySelector('input[type="hidden"]');
                    const firstOption = select.querySelector('.custom-select-option[data-value=""]');

                    if (hidden) hidden.value = '';
                    if (trigger && firstOption) {
                        const label = trigger.querySelector('span');
                        if (label) {
                            label.textContent = firstOption.textContent;
                        }
                    }

                    const options = select.querySelectorAll('.custom-select-option');
                    options.forEach(option => option.classList.remove('active'));
                    if (firstOption) firstOption.classList.add('active');
                });
            }

            renderizarConteudoAba(abaAtiva, resetarFiltrosDemandas = false) {
                if (abaAtiva === 'dashboard') {
                    this.atualizarDashboard();
                    return;
                }

                if (abaAtiva === 'demandas') {
                    if (resetarFiltrosDemandas) {
                        this.limparFiltrosDemandas();
                    }

                    const searchValue = document.getElementById('searchDemand')?.value?.trim() || '';
                    const filtroTipo = document.getElementById('filterTipo')?.value || '';
                    const filtroStatus = document.getElementById('filterStatus')?.value || '';
                    const filtroPrioridade = document.getElementById('filterPrioridade')?.value || '';
                    const filtroSla = document.getElementById('filterSLA')?.value || '';
                    const ocultandoConcluidos = !document.getElementById('toggleConcluidos')?.checked;
                    const temFiltrosAtivos = !!(searchValue || filtroTipo || filtroStatus || filtroPrioridade || filtroSla || ocultandoConcluidos);

                    if (temFiltrosAtivos) {
                        this.filtrarDemandas();
                    } else {
                        this.renderizarTabelaDemandas(this.demandas);
                    }
                    return;
                }

                if (abaAtiva === 'reuniao') {
                    this.renderizarReuniaoSemanal();
                    return;
                }

                if (abaAtiva === 'insights') {
                    this.renderizarInsights();
                }

                if (abaAtiva === 'timeline') {
                    this.renderizarTimeline();
                }

                if (abaAtiva === 'planner') {
                    this.renderizarPlanner();
                }
            }

            atualizarIcones() {
                document.querySelectorAll('[data-icon]').forEach(el => {
                    const iconName = el.dataset.icon;
                    if (ICONS[iconName] && !el.innerHTML) {
                        el.innerHTML = ICONS[iconName];
                    }
                });

                if (typeof lucide !== 'undefined') {
                    lucide.createIcons();
                }
            }

            // Ativa uma aba no DOM sem passar por renderizarConteudoAba/limparFiltrosDemandas —
            // usado pelo drill-down (clicar num KPI e abrir a aba Demandas JÁ filtrada). Chamar
            // trocarAba() aqui resetaria os filtros que estamos prestes a aplicar.
            ativarAbaSemResetarFiltros(aba) {
                document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
                document.querySelectorAll('.tab-content').forEach(c => c.classList.add('hidden'));
                document.querySelector(`.tab[data-tab="${aba}"]`)?.classList.add('active');
                document.getElementById(`tab-${aba}`)?.classList.remove('hidden');
            }

            trocarAba(abaAtiva) {
                // Remove active de todas as abas
                document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
                document.querySelectorAll('.tab-content').forEach(c => c.classList.add('hidden'));

                // Ativa a aba clicada
                document.querySelector(`.tab[data-tab="${abaAtiva}"]`)?.classList.add('active');
                document.getElementById(`tab-${abaAtiva}`)?.classList.remove('hidden');

                // Renderiza conteúdo específico
                if (abaAtiva === 'timeline') this._timelineAnimar = true; // efeito de abertura (barras crescendo)
                this.renderizarConteudoAba(abaAtiva, abaAtiva === 'demandas');
                this.atualizarIcones();

                // Resetar scroll e reafirmar overflow
                requestAnimationFrame(() => {
                    const contentArea = document.getElementById('contentArea');
                    if (contentArea) {
                        contentArea.scrollTop = 0;
                        contentArea.style.overflowY = 'auto';
                        contentArea.style.overflowX = 'hidden';
                    }
                });
            }

            // Exporta demandas para arquivo JSON
            // Exporta todas as demandas para uma planilha Excel (.xlsx) com TODOS os
            // campos (uma coluna por campo da Demanda, cabeçalhos em português).
            // A mesma planilha serve de modelo para reimportar/editar em massa.
            // Aba 1 "Demandas": cabeçalho na linha 1 (compatível com a importação), ícones e cores
            // por Tipo/Status/Prioridade, coluna extra "Situação do prazo" (ignorada na importação).
            // Aba 2 "Resumo": indicadores e contagens por status e prioridade.
            async exportarDemandas() {
                if (typeof ExcelJS === 'undefined') {
                    this.mostrarToast('Biblioteca de Excel ainda carregando. Tente novamente em instantes.', 'error');
                    return;
                }

                const ICONE_STATUS = {
                    'Aguardando CSS': '⏳', 'Aguardando Retorno TI': '📨', 'Ajuste Backlog': '📋', 'Concluído': '✅',
                    'Em Análise Inicial': '🔍', 'Em Andamento': '🔧', 'Em Orçamentação': '💰',
                    'Em Testes Integrados': '🧪', 'Enviar a Produção': '🚀', 'Pausado': '⏸️',
                    'Pendente': '🕒', 'Realizar Deploy': '⚙️', 'Testes Com Erros': '❌'
                };
                const ICONE_PRIORIDADE = { 'Crítica': '🔴', 'Alta': '🟠', 'Média': '🟡', 'Baixa': '🟢' };
                const COR_PRIORIDADE = { 'Crítica': '#dc2626', 'Alta': '#ea580c', 'Média': '#ca8a04', 'Baixa': '#16a34a' };
                const ICONE_TIPO = {
                    'Incidente': '🚨', 'Melhoria': '✨', 'Projeto': '📁', 'Suporte': '🛠️', 'Reunião': '👥',
                    'Análise': '🔎', 'Integração': '🔗', 'Outro': '📌', 'CSS': '🎫', 'Ticket': '🎟️'
                };

                // Utilidades de cor: ExcelJS usa ARGB; tom claro = mistura da cor com branco
                const argb = (hex) => 'FF' + hex.replace('#', '').toUpperCase();
                const tom = (hex, fator) => {
                    const n = parseInt(hex.replace('#', ''), 16);
                    const mix = (c) => Math.round(c + (255 - c) * fator);
                    const r = mix((n >> 16) & 255), g = mix((n >> 8) & 255), b = mix(n & 255);
                    return 'FF' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
                };
                const AZUL = '#1e3a8a';
                const borda = { style: 'thin', color: { argb: 'FFD1D5DB' } };
                const bordas = { top: borda, left: borda, bottom: borda, right: borda };
                const dataBR = (iso) => {
                    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
                    return m ? `${m[3]}/${m[2]}/${m[1]}` : (iso || '');
                };

                const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
                const situacaoPrazo = (d) => {
                    if (d.status === 'Concluído') return { texto: '✅ Concluída', cor: '#16a34a' };
                    const m = String(d.vencimento || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
                    if (!m) return { texto: '➖ Sem prazo', cor: '#6b7280' };
                    const dias = Math.round((new Date(+m[1], +m[2] - 1, +m[3]) - hoje) / 86400000);
                    if (dias < 0) return { texto: `⚠️ Atrasada (${-dias}d)`, cor: '#dc2626' };
                    if (dias === 0) return { texto: '🔔 Vence hoje', cor: '#ea580c' };
                    if (dias <= 3) return { texto: `⏰ Vence em ${dias}d`, cor: '#ca8a04' };
                    return { texto: `📅 No prazo (${dias}d)`, cor: '#2563eb' };
                };

                const livro = new ExcelJS.Workbook();
                livro.creator = 'Minhas Atividades - C.Vale';
                livro.created = new Date();

                // ===== Aba Demandas =====
                const aba = livro.addWorksheet('Demandas', {
                    views: [{ state: 'frozen', xSplit: 2, ySplit: 1, showGridLines: false }],
                    properties: { tabColor: { argb: argb(AZUL) } }
                });
                const LARGURAS = {
                    numero: 14, titulo: 46, descricao: 52, tipo: 18, status: 26, prioridade: 14, numeroOrdem: 9,
                    impacto: 12, urgencia: 12, complexidade: 14, origem: 14, sistema: 14, solicitante: 18,
                    responsavel: 18, dataAbertura: 14, vencimento: 14, slaHoras: 12, dataConclusao: 15,
                    progresso: 16, observacoes: 52, numeroTicket: 14, numeroCss: 14, ordemKanban: 12
                };
                const CENTRALIZADOS = ['numero', 'numeroTicket', 'numeroCss', 'tipo', 'status', 'prioridade', 'numeroOrdem', 'impacto', 'urgencia',
                    'complexidade', 'origem', 'sistema', 'dataAbertura', 'vencimento', 'slaHoras', 'dataConclusao', 'progresso', 'ordemKanban',
                    '_diasAberto', '_interacoes', '_ultimaInteracao', '_mudancasStatus', '_link'];

                aba.columns = [
                    ...CAMPOS_DEMANDA.map(c => ({ header: c.rotulo, key: c.chave, width: LARGURAS[c.chave] || 16 })),
                    { header: 'Situação do prazo', key: '_situacao', width: 24 },
                    { header: 'Dias em aberto (ou até concluir)', key: '_diasAberto', width: 18 },
                    { header: 'Interações', key: '_interacoes', width: 12 },
                    { header: 'Última interação', key: '_ultimaInteracao', width: 16 },
                    { header: 'Mudanças de status', key: '_mudancasStatus', width: 14 },
                    { header: 'Link do ticket', key: '_link', width: 16 }
                ];
                const totalColunas = aba.columns.length;

                const cab = aba.getRow(1);
                cab.height = 32;
                cab.eachCell(c => {
                    c.font = { name: 'Calibri', bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
                    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(AZUL) } };
                    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
                    c.border = bordas;
                });

                // Ordem padrão da planilha: por origem (mesma sequência das frentes na tela) e, dentro
                // de cada origem, pela coluna Ordem (Priorização); concluídas ao final da origem.
                const ORDEM_ORIGENS = ['C4C', 'SD', 'ESG', 'Dev Interno', 'MKT'];
                const posicaoOrigem = (o) => {
                    const i = ORDEM_ORIGENS.indexOf(o);
                    return i === -1 ? ORDEM_ORIGENS.length : i;
                };
                const valorOrdem = (d) => {
                    const n = Number(d.numeroOrdem);
                    return d.numeroOrdem === '' || d.numeroOrdem === null || d.numeroOrdem === undefined || !Number.isFinite(n) ? 9999 : n;
                };
                const demandasOrdenadas = [...this.demandas].sort((a, b) => {
                    const porOrigem = posicaoOrigem(a.origem) - posicaoOrigem(b.origem);
                    if (porOrigem !== 0) return porOrigem;
                    const origemA = String(a.origem || ''), origemB = String(b.origem || '');
                    if (origemA !== origemB) return origemA.localeCompare(origemB, 'pt-BR');
                    const concluidaA = a.status === 'Concluído' ? 1 : 0, concluidaB = b.status === 'Concluído' ? 1 : 0;
                    if (concluidaA !== concluidaB) return concluidaA - concluidaB;
                    return valorOrdem(a) - valorOrdem(b);
                });

                demandasOrdenadas.forEach((d, i) => {
                    const linha = {};
                    CAMPOS_DEMANDA.forEach(campo => {
                        let v = d[campo.chave];
                        if (v === undefined || v === null) v = '';
                        if (campo.tipo === 'data') v = dataBR(v);
                        else if (campo.tipo === 'numero') v = (v === '' ? '' : Number(v));
                        else v = String(v);
                        linha[campo.chave] = v;
                    });
                    if (ICONE_TIPO[d.tipo]) linha.tipo = `${ICONE_TIPO[d.tipo]} ${d.tipo}`;
                    if (ICONE_STATUS[d.status]) linha.status = `${ICONE_STATUS[d.status]} ${d.status}`;
                    if (ICONE_PRIORIDADE[d.prioridade]) linha.prioridade = `${ICONE_PRIORIDADE[d.prioridade]} ${d.prioridade}`;
                    const sit = situacaoPrazo(d);
                    linha._situacao = sit.texto;
                    const met = metricasDemanda(d);
                    linha._diasAberto = met.diasAberto === null ? '' : met.diasAberto;
                    linha._interacoes = met.notas.length;
                    linha._ultimaInteracao = met.ultimaNota ? met.ultimaNota.toLocaleDateString('pt-BR') : '';
                    linha._mudancasStatus = met.mudancas.length;
                    const urlTicket = urlCentralServicos(d.numeroTicket || d.numero);
                    linha._link = urlTicket ? { text: 'Abrir ticket', hyperlink: urlTicket } : '';

                    const row = aba.addRow(linha);
                    const zebra = i % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';
                    row.eachCell({ includeEmpty: true }, (cell, col) => {
                        const chave = aba.columns[col - 1].key;
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebra } };
                        cell.border = bordas;
                        cell.font = { name: 'Calibri', size: 10.5, color: { argb: 'FF1F2937' } };
                        cell.alignment = {
                            horizontal: CENTRALIZADOS.includes(chave) || chave === '_situacao' ? 'center' : 'left',
                            vertical: 'middle', wrapText: true
                        };
                    });
                    if (urlTicket) row.getCell('_link').font = { name: 'Calibri', size: 10.5, underline: true, color: { argb: 'FF2563EB' } };
                    // Número e título em destaque
                    row.getCell('numero').font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: argb(AZUL) } };
                    row.getCell('titulo').font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF111827' } };
                    // Status, Tipo e Prioridade: "pílula" colorida
                    const pintar = (chave, hex) => {
                        if (!hex || !hex.startsWith('#')) return;
                        const cell = row.getCell(chave);
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tom(hex, 0.85) } };
                        cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: argb(hex) } };
                    };
                    pintar('status', CORES_STATUS[d.status]);
                    pintar('tipo', CORES_TIPO[d.tipo]);
                    pintar('prioridade', COR_PRIORIDADE[d.prioridade]);
                    pintar('_situacao', sit.cor);
                    // Vencimento em vermelho quando atrasada
                    if (sit.cor === '#dc2626') {
                        row.getCell('vencimento').font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: argb('#dc2626') } };
                    }
                    row.getCell('progresso').numFmt = '0"%"';
                    row.getCell('slaHoras').numFmt = '0"h"';
                });

                const ultimaLinha = aba.rowCount;
                aba.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: totalColunas } };
                if (ultimaLinha > 1) {
                    const colProgresso = aba.getColumn('progresso').letter;
                    aba.addConditionalFormatting({
                        ref: `${colProgresso}2:${colProgresso}${ultimaLinha}`,
                        rules: [{
                            type: 'dataBar', gradient: false, minLength: 0, maxLength: 100,
                            cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: 100 }],
                            color: { argb: 'FF60A5FA' }
                        }]
                    });
                }
                aba.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 };
                aba.headerFooter.oddFooter = 'Minhas Atividades - C.Vale  |  Página &P de &N';

                // ===== Aba Resumo =====
                const resumo = livro.addWorksheet('Resumo', {
                    views: [{ showGridLines: false }],
                    properties: { tabColor: { argb: 'FF3B82F6' } }
                });
                resumo.columns = [{ width: 30 }, { width: 14 }, { width: 4 }, { width: 24 }, { width: 14 }];
                resumo.mergeCells('A1:E1');
                const titulo = resumo.getCell('A1');
                titulo.value = `Resumo das Demandas — ${hoje.toLocaleDateString('pt-BR')}`;
                titulo.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
                titulo.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(AZUL) } };
                titulo.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
                resumo.getRow(1).height = 36;

                const total = this.demandas.length;
                const concluidas = this.demandas.filter(d => d.status === 'Concluído').length;
                const atrasadas = this.demandas.filter(d => situacaoPrazo(d).cor === '#dc2626').length;
                const secao = (linhaIni, colIni, texto, cabecalhos, itens) => {
                    const t = resumo.getCell(linhaIni, colIni);
                    t.value = texto;
                    t.font = { name: 'Calibri', size: 12, bold: true, color: { argb: argb(AZUL) } };
                    cabecalhos.forEach((h, k) => {
                        const c = resumo.getCell(linhaIni + 1, colIni + k);
                        c.value = h;
                        c.font = { name: 'Calibri', bold: true, color: { argb: 'FFFFFFFF' } };
                        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(AZUL) } };
                        c.alignment = { horizontal: k === 0 ? 'left' : 'center', vertical: 'middle', indent: k === 0 ? 1 : 0 };
                        c.border = bordas;
                    });
                    itens.forEach((it, r) => {
                        const c1 = resumo.getCell(linhaIni + 2 + r, colIni);
                        const c2 = resumo.getCell(linhaIni + 2 + r, colIni + 1);
                        c1.value = it.rotulo; c2.value = it.valor;
                        const fill = it.cor ? { type: 'pattern', pattern: 'solid', fgColor: { argb: tom(it.cor, 0.85) } } : undefined;
                        [c1, c2].forEach(c => {
                            c.border = bordas;
                            c.font = { name: 'Calibri', size: 11, bold: true, color: { argb: it.cor ? argb(it.cor) : 'FF1F2937' } };
                            if (fill) c.fill = fill;
                        });
                        c1.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
                        c2.alignment = { horizontal: 'center', vertical: 'middle' };
                    });
                };

                secao(3, 1, 'Indicadores', ['Indicador', 'Qtde'], [
                    { rotulo: '📋 Total de demandas', valor: total, cor: AZUL },
                    { rotulo: '✅ Concluídas', valor: concluidas, cor: '#16a34a' },
                    { rotulo: '🔧 Em aberto', valor: total - concluidas, cor: '#3b82f6' },
                    { rotulo: '⚠️ Atrasadas', valor: atrasadas, cor: '#dc2626' }
                ]);
                secao(3, 4, 'Por prioridade', ['Prioridade', 'Qtde'],
                    PRIORIDADES.map(p => ({
                        rotulo: `${ICONE_PRIORIDADE[p]} ${p}`,
                        valor: this.demandas.filter(d => d.prioridade === p).length,
                        cor: COR_PRIORIDADE[p]
                    })));
                secao(10, 1, 'Por status', ['Status', 'Qtde'],
                    STATUS.map(s => ({
                        rotulo: `${ICONE_STATUS[s] || ''} ${s}`.trim(),
                        valor: this.demandas.filter(d => d.status === s).length,
                        cor: CORES_STATUS[s]
                    })));
                secao(10, 4, 'Por tipo', ['Tipo', 'Qtde'],
                    TIPOS.map(t => ({
                        rotulo: `${ICONE_TIPO[t] || ''} ${t}`.trim(),
                        valor: this.demandas.filter(d => d.tipo === t).length,
                        cor: CORES_TIPO[t]
                    })));

                // ===== Abas de detalhe: Intera\u00e7\u00f5es (notas) e Hist\u00f3rico de altera\u00e7\u00f5es (auditoria) =====
                const dataHoraBR = (iso) => {
                    const t = iso ? new Date(iso) : null;
                    return t && !isNaN(t.getTime())
                        ? `${t.toLocaleDateString('pt-BR')} ${t.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
                        : '';
                };
                const abaDetalhe = (nome, cor, colunas, linhas) => {
                    const ws = livro.addWorksheet(nome, {
                        views: [{ state: 'frozen', ySplit: 1, showGridLines: false }],
                        properties: { tabColor: { argb: cor } }
                    });
                    ws.columns = colunas.map(c => ({ header: c.titulo, key: c.chave, width: c.largura }));
                    const cabDet = ws.getRow(1);
                    cabDet.height = 28;
                    cabDet.eachCell(c => {
                        c.font = { name: 'Calibri', bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
                        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(AZUL) } };
                        c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
                        c.border = bordas;
                    });
                    linhas.forEach((l, k) => {
                        const r = ws.addRow(l);
                        r.eachCell({ includeEmpty: true }, (cell, col) => {
                            const centro = colunas[col - 1].centro;
                            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: k % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF' } };
                            cell.border = bordas;
                            cell.font = { name: 'Calibri', size: 10.5, color: { argb: 'FF1F2937' } };
                            cell.alignment = { horizontal: centro ? 'center' : 'left', vertical: 'top', wrapText: true };
                        });
                    });
                    if (linhas.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: colunas.length } };
                    ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 };
                };
                const refsDemanda = (d) => ({ numero: d.numero, ticket: d.numeroTicket || '', css: d.numeroCss || '', titulo: d.titulo || '' });
                const colunasRef = [
                    { titulo: 'N\u00famero', chave: 'numero', largura: 14, centro: true },
                    { titulo: 'N\u00ba Ticket', chave: 'ticket', largura: 14, centro: true },
                    { titulo: 'N\u00ba CSS', chave: 'css', largura: 14, centro: true },
                    { titulo: 'T\u00edtulo', chave: 'titulo', largura: 44 }
                ];
                const linhasInteracoes = [];
                const linhasHistorico = [];
                demandasOrdenadas.forEach(d => {
                    const ref = refsDemanda(d);
                    (Array.isArray(d.notas) ? d.notas : []).forEach(n => {
                        linhasInteracoes.push({ ...ref, quando: dataHoraBR(n.em) || 'sem data', autor: n.autor || '', texto: n.texto || '', _t: n.em || '' });
                    });
                    (Array.isArray(d.historico) ? d.historico : []).forEach(h => {
                        linhasHistorico.push({ ...ref, quando: dataHoraBR(h.em), tipo: h.tipo || '', texto: h.texto || '', _t: h.em || '' });
                    });
                });
                // Mais recentes primeiro, dentro do conjunto
                const maisRecentes = (a, b) => String(b._t).localeCompare(String(a._t));
                linhasInteracoes.sort(maisRecentes);
                linhasHistorico.sort(maisRecentes);
                abaDetalhe('Intera\u00e7\u00f5es', 'FF0EA5E9', [
                    ...colunasRef,
                    { titulo: 'Data e hora', chave: 'quando', largura: 18, centro: true },
                    { titulo: 'Autor', chave: 'autor', largura: 20 },
                    { titulo: 'Intera\u00e7\u00e3o', chave: 'texto', largura: 80 }
                ], linhasInteracoes);
                abaDetalhe('Hist\u00f3rico de altera\u00e7\u00f5es', 'FF8B5CF6', [
                    ...colunasRef,
                    { titulo: 'Data e hora', chave: 'quando', largura: 18, centro: true },
                    { titulo: 'Tipo', chave: 'tipo', largura: 12, centro: true },
                    { titulo: 'Altera\u00e7\u00e3o', chave: 'texto', largura: 80 }
                ], linhasHistorico);

                // Download
                try {
                    const buffer = await livro.xlsx.writeBuffer();
                    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `demandas_cockpit_${dataLocalISO()}.xlsx`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                    this.mostrarToast(`${total} demandas exportadas para Excel!`, 'success');
                } catch (err) {
                    this.mostrarToast('Erro ao gerar o Excel: ' + (err.message || err), 'error');
                }
            }

            // Quando os dados foram atualizados: gravação no Supabase (atualizado_em) ou, sem ela,
            // o registro mais recente (histórico/interações) das demandas carregadas.
            dataDosDados() {
                if (this.dadosAtualizadoEm) return { em: this.dadosAtualizadoEm, origem: 'servidor' };
                let maior = 0;
                this.demandas.forEach(d => {
                    [...(d.historico || []), ...(d.notas || [])].forEach(r => {
                        const t = Date.parse(r && r.em);
                        if (t > maior) maior = t;
                    });
                });
                return maior ? { em: new Date(maior).toISOString(), origem: 'registro' } : { em: null, origem: '' };
            }

            // Relatório HTML compartilhável (arquivo único, sem dependências): KPIs, gráficos e lista
            // por frente (ordenada por data de abertura) com os dados embutidos. Gerador em relatorio-html.js,
            // que recusa gerar se alguma demanda ficar de fora.
            async exportarRelatorioHtml() {
                if (typeof RelatorioHtml === 'undefined') {
                    this.mostrarToast('Gerador do relatório não carregado. Recarregue a página.', 'error');
                    return;
                }
                if (!this.demandas.length) {
                    this.mostrarToast('Não há demandas para gerar o relatório.', 'warning');
                    return;
                }
                try {
                    const dados = this.dataDosDados();
                    const html = RelatorioHtml.gerar(this.demandas, {
                        responsavel: document.querySelector('.header-subtitle')?.textContent.trim() || '',
                        dadosAtualizadoEm: dados.em,
                        dadosOrigem: dados.origem,
                        logo: await RelatorioHtml.carregarLogo('LOGO_padrao.png'),
                        tipos: TIPOS,
                        prioridades: PRIORIDADES,
                        coresStatus: CORES_STATUS,
                        coresTipo: CORES_TIPO,
                        statusTeste: STATUS_GRUPO_TESTE,
                        progresso: progressoExibido,
                        urlTicket: urlCentralServicos
                    });
                    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `panorama_demandas_${dataLocalISO()}.html`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                    this.mostrarToast(`Relatório HTML gerado com ${this.demandas.length} demandas (${Math.round(blob.size / 1024)} KB)`, 'success');
                } catch (err) {
                    this.mostrarToast('Erro ao gerar o relatório HTML: ' + (err.message || err), 'error');
                }
            }

            // Normaliza um valor lido da planilha conforme o tipo do campo
            // (numérico -> Number; data -> AAAA-MM-DD; demais -> string aparada).
            normalizarValorCampo(valor, tipo) {
                if (valor === undefined || valor === null) return tipo === 'numero' ? 0 : '';
                if (tipo === 'numero') {
                    const n = parseInt(String(valor).replace(/[^\d-]/g, ''), 10);
                    return Number.isFinite(n) ? n : 0;
                }
                if (tipo === 'data') {
                    if (valor === '') return '';
                    // Se o Excel entregou um Date (cellDates) ou número serial, converte
                    if (valor instanceof Date && !isNaN(valor)) return valor.toISOString().split('T')[0];
                    const txt = String(valor).trim();
                    // dd/mm/aaaa -> aaaa-mm-dd
                    const br = txt.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
                    if (br) return `${br[3]}-${br[2]}-${br[1]}`;
                    // aaaa-mm-dd (com ou sem hora) já é válido
                    const iso = txt.match(/^(\d{4}-\d{2}-\d{2})/);
                    if (iso) return iso[1];
                    return txt;
                }
                return String(valor).trim();
            }

            // Importa demandas de planilha Excel (.xlsx/.xls/.csv) ou JSON.
            // Cada linha vira uma Demanda idêntica a uma cadastrada pelo link e é
            // mesclada por NÚMERO (upsert): número existente atualiza a demanda;
            // número novo cria uma demanda. Nunca apaga as demandas que não estão
            // no arquivo. Ao final chama salvarDados() -> grava no banco (exige login).
            importarDemandas(event) {
                const file = event.target.files[0];
                if (!file) return;
                const nome = (file.name || '').toLowerCase();
                const ehJson = nome.endsWith('.json');

                if (typeof XLSX === 'undefined' && !ehJson) {
                    this.mostrarToast('Biblioteca de Excel ainda carregando. Tente novamente em instantes.', 'error');
                    event.target.value = '';
                    return;
                }

                const reader = new FileReader();
                reader.onload = async (e) => {
                    try {
                        let linhasBrutas;
                        if (ehJson) {
                            // Compatibilidade com o formato JSON antigo
                            const dados = JSON.parse(e.target.result);
                            linhasBrutas = dados.demandas || dados;
                        } else {
                            // Lê a primeira aba da planilha como array de objetos {cabeçalho: valor}
                            const livro = XLSX.read(e.target.result, { type: 'array', cellDates: true });
                            const primeiraAba = livro.SheetNames[0];
                            linhasBrutas = XLSX.utils.sheet_to_json(livro.Sheets[primeiraAba], { defval: '' });
                        }

                        if (!Array.isArray(linhasBrutas) || linhasBrutas.length === 0) {
                            this.mostrarToast('Arquivo vazio ou em formato não reconhecido.', 'error');
                            event.target.value = '';
                            return;
                        }

                        // Converte cada linha (chaves = cabeçalhos PT ou nomes internos) em dados de Demanda
                        const { idx, normalizar } = CAMPOS_DEMANDA_INDICE;
                        const demandasArquivo = linhasBrutas.map(linha => {
                            const dados = {};
                            Object.keys(linha).forEach(coluna => {
                                const campo = idx[normalizar(coluna)];
                                if (campo) {
                                    let valorCampo = this.normalizarValorCampo(linha[coluna], campo.tipo);
                                    // A exportação prefixa ícones (emoji) em Tipo/Status/Prioridade: remove ao importar
                                    if (['tipo', 'status', 'prioridade'].includes(campo.chave) && typeof valorCampo === 'string') {
                                        valorCampo = valorCampo.replace(/^[^\p{L}\p{N}]+/u, '').trim();
                                    }
                                    dados[campo.chave] = valorCampo;
                                }
                            });
                            return dados;
                        }).filter(d => (d.titulo && String(d.titulo).trim()) || (d.numero && String(d.numero).trim()));

                        if (demandasArquivo.length === 0) {
                            this.mostrarToast('Nenhuma linha válida encontrada (é preciso ao menos Número ou Título).', 'error');
                            event.target.value = '';
                            return;
                        }

                        const totalArquivo = demandasArquivo.length;
                        // Mostra exatamente quais campos o arquivo vai alterar (ex.: só Ticket e CSS)
                        const camposAfetados = new Set();
                        demandasArquivo.forEach(d => Object.keys(d).forEach(k => { if (k !== 'numero') camposAfetados.add(k); }));
                        const rotuloDe = k => (CAMPOS_DEMANDA.find(c => c.chave === k) || {}).rotulo || k;
                        // Arquivo só com Ticket/CSS: apenas PREENCHE o que está vazio, nunca troca valor já preenchido
                        const soReferencias = camposAfetados.size > 0 && Array.from(camposAfetados).every(k => k === 'numeroTicket' || k === 'numeroCss');
                        const confirmouImportacao = await this.mostrarConfirmacao({
                            icon: '📥',
                            title: `Importar ${totalArquivo} linha(s) do arquivo?`,
                            message: soReferencias
                                ? `Somente ${Array.from(camposAfetados).map(rotuloDe).join(' e ')} serão preenchidos, e apenas onde estiverem vazios. Nada mais é alterado, criado ou apagado. Um backup é criado antes.`
                                : `Campos que serão alterados: ${Array.from(camposAfetados).map(rotuloDe).join(', ') || '—'}. Demandas com número já existente serão ATUALIZADAS; números novos serão CRIADOS. As demais demandas e campos são mantidos. Um backup é criado antes.`,
                            confirmText: 'Importar'
                        });
                        if (!confirmouImportacao) {
                            event.target.value = '';
                            return;
                        }

                        this.criarBackup('antes_importar');

                        // Upsert por número: atualiza existentes, cria novas
                        let criadas = 0, atualizadas = 0;
                        demandasArquivo.forEach(dados => {
                            const numero = dados.numero ? String(dados.numero).trim() : '';
                            const existente = numero ? this.demandas.find(d => String(d.numero).trim() === numero) : null;
                            if (existente) {
                                // Célula vazia de Ticket/CSS nunca apaga o que já está preenchido na demanda
                                ['numeroTicket', 'numeroCss'].forEach(k => {
                                    if (k in dados && (!String(dados[k] ?? '').trim() || (soReferencias && String(existente[k] ?? '').trim()))) delete dados[k];
                                });
                                if (soReferencias && !Object.keys(dados).some(k => k !== 'numero')) return; // nada a preencher
                                // Observações do arquivo: só vira nota nova se for diferente do que já existe
                                // (o Excel exportado já traz o texto derivado das notas — não duplicar).
                                const obsImportada = typeof dados.observacoes === 'string' ? dados.observacoes.trim() : '';
                                delete dados.observacoes;
                                Object.assign(existente, dados);
                                if (obsImportada && obsImportada !== String(existente.observacoes || '').trim()) {
                                    existente.notas.push({ id: 'imp' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), autor: 'Importação Excel', em: new Date().toISOString(), editadoEm: '', texto: obsImportada, legado: false });
                                    existente.observacoes = NotasDemanda.textoDerivado(existente.notas);
                                }
                                atualizadas++;
                            } else if (!soReferencias) { // arquivo só de Ticket/CSS nunca cria demanda
                                this.demandas.push(new Demanda(dados));
                                criadas++;
                            }
                        });

                        this.renderizar();
                        this.mostrarToast(`Importação concluída: ${criadas} criada(s), ${atualizadas} atualizada(s).`, 'success');
                        await this.salvarDados(); // valida, cria backup, grava no Supabase (se logado) e no localStorage
                    } catch (err) {
                        this.mostrarToast('Erro ao ler arquivo: ' + (err.message || err), 'error');
                    } finally {
                        event.target.value = ''; // permite reimportar o mesmo arquivo
                    }
                };
                // Excel precisa de ArrayBuffer; JSON é texto
                if (ehJson) reader.readAsText(file);
                else reader.readAsArrayBuffer(file);
            }

            // Abre modal para criar nova demanda
            // Limpa formulário, seta data de abertura como hoje
            abrirModalNova() {
                document.getElementById('formDemanda').reset();
                document.getElementById('numeroChamado').value = '';
                document.getElementById('numeroChamadoOriginal').value = '';
                document.getElementById('numeroTicket').value = '';
                document.getElementById('numeroCss').value = '';
                document.getElementById('progresso').value = 0;
                document.getElementById('numeroOrdem').value = 1;
                document.getElementById('prioridade').value = 'Média';
                document.getElementById('status').value = 'Pendente';
                document.getElementById('dataAbertura').value = dataLocalISO();
                // Excluir só faz sentido numa demanda já existente
                document.getElementById('btnExcluirDemanda').style.display = 'none';
                this.demandaModal = null;
                this.atualizarTituloModal();
                this.atualizarInsightsModal();
                this.montarNotasModal(null);
                this.restaurarBotaoSalvar();
                document.getElementById('modalDemanda').classList.add('active');
            }

            // Fecha modal de demandas (aplicável para nova ou edição)
            fecharModal() {
                document.getElementById('modalDemanda').classList.remove('active');
            }

            // Salva demanda nova ou atualiza existente
            // Coleta dados do formulário e verifica se é edição (numeroChamado preenchido)
            //
            // Fecha o modal e re-renderiza IMEDIATAMENTE após atualizar o array em memória
            // (otimista), sem esperar a gravação no Supabase — essa gravação é lenta pela rede
            // e travar a UI nela deixava o modal "pendurado" por segundos. A persistência
            // (Supabase + localStorage) roda depois, em segundo plano. this.salvandoDemanda
            // trava o botão contra duplo clique/duplo submit enquanto salva.
            async salvarDemanda(e) {
                e.preventDefault();
                if (this.salvandoDemanda) return;

                const form = document.getElementById('formDemanda');
                const titulo = document.getElementById('titulo').value.trim();
                const tipo = document.getElementById('tipo').value.trim();

                if (!tipo || !titulo) {
                    this.mostrarToast('Preencha Tipo e Título antes de salvar a demanda.');
                    if (!tipo) {
                        document.getElementById('tipo').focus();
                    } else {
                        document.getElementById('titulo').focus();
                    }
                    return;
                }

                // O campo "ID do chamado" saiu do modal: demanda nova usa o nº do ticket (ou o da CSS)
                // como número; demanda existente mantém o número original (identidade estável).
                const numeroOriginal = document.getElementById('numeroChamadoOriginal').value;
                const numeroTicketForm = document.getElementById('numeroTicket').value.trim();
                const numeroCssForm = document.getElementById('numeroCss').value.trim();
                const numeroDerivado = numeroOriginal || numeroTicketForm || numeroCssForm;
                if (!numeroOriginal && numeroDerivado && this.demandas.some(d => d.numero === numeroDerivado)) {
                    this.mostrarToast(`Já existe uma demanda com o número ${numeroDerivado}.`);
                    document.getElementById(numeroTicketForm ? 'numeroTicket' : 'numeroCss').focus();
                    return;
                }

                this.salvandoDemanda = true;
                const btnSalvar = document.getElementById('btnSalvarDemanda');
                if (btnSalvar) {
                    btnSalvar.disabled = true;
                    btnSalvar.textContent = 'Salvando...';
                }

                try {
                    // Texto digitado no composer e ainda não gravado entra como nota (nada se perde)
                    if (this.notasModal) this.notasModal.gravarPendente();
                    const notasModal = this.notasModal ? this.notasModal.obter() : [];
                    const numeroChamado = numeroDerivado;
                    const statusEscolhido = document.getElementById('status').value;
                    const demandaData = {
                        numero: numeroChamado,
                        numeroTicket: document.getElementById('numeroTicket').value.trim(),
                        numeroCss: document.getElementById('numeroCss').value.trim(),
                        titulo,
                        tipo,
                        origem: document.getElementById('origem').value,
                        numeroOrdem: parseInt(document.getElementById('numeroOrdem').value) || 0,
                        prioridade: document.getElementById('prioridade').value,
                        dataAbertura: document.getElementById('dataAbertura').value,
                        vencimento: document.getElementById('vencimento').value,
                        status: statusEscolhido,
                        // Status Concluído sempre implica progresso 100%, mesmo que o campo
                        // não tenha sido ajustado manualmente antes de salvar.
                        progresso: statusEscolhido === 'Concluído' ? 100 : (parseInt(document.getElementById('progresso').value) || 0),
                        notas: notasModal,
                        observacoes: NotasDemanda.textoDerivado(notasModal)
                    };

                    // Verifica se é edição (demanda existente com esse número)
                    const demandaExistente = this.demandas.find(d => d.numero === numeroChamado);
                    const demandaOriginal = document.getElementById('numeroChamadoOriginal')?.value;
                    let demandaSalva = null;
                    let origemAnterior = null;
                    let statusAnterior = null;

                    if (demandaOriginal && demandaOriginal !== numeroChamado) {
                        // Mudou o número - atualiza a demanda original
                        const demanda = this.demandas.find(d => d.numero === demandaOriginal);
                        if (demanda) {
                            origemAnterior = demanda.origem;
                            statusAnterior = demanda.status;
                            const antesHistorico = this.instantaneoHistorico(demanda);
                            Object.assign(demanda, demandaData);
                            this.registrarMudancasHistorico(demanda, antesHistorico, 'cadastro');
                            demandaSalva = demanda;
                            this.mostrarToast('✏️ Demanda atualizada com sucesso!');
                        }
                    } else if (demandaExistente) {
                        // Editar demanda existente
                        origemAnterior = demandaExistente.origem;
                        statusAnterior = demandaExistente.status;
                        const antesHistorico = this.instantaneoHistorico(demandaExistente);
                        Object.assign(demandaExistente, demandaData);
                        this.registrarMudancasHistorico(demandaExistente, antesHistorico, 'cadastro');
                        demandaSalva = demandaExistente;
                        this.mostrarToast('✏️ Demanda atualizada com sucesso!');
                    } else {
                        // Criar nova
                        const novaDemanda = new Demanda(demandaData);
                        this.registrarHistorico(novaDemanda, 'criacao', `Demanda criada com status “${novaDemanda.status}”.`);
                        this.demandas.push(novaDemanda);
                        demandaSalva = novaDemanda;
                        this.mostrarToast('✅ Demanda criada com sucesso!');
                    }

                    if (demandaSalva) {
                        // Data de conclusão acompanha o status (alimenta "Concluídas no período" na Reunião)
                        if (demandaSalva.status === 'Concluído') {
                            if (!demandaSalva.dataConclusao) {
                                const agora = new Date();
                                demandaSalva.dataConclusao = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`;
                            }
                        } else if (statusAnterior === 'Concluído') {
                            demandaSalva.dataConclusao = '';
                        }
                        this.reordenarPrioridades(demandaSalva, origemAnterior);
                    }

                    this.fecharModal();
                    this.renderizar();
                } finally {
                    // Libera o botão assim que a UI foi atualizada. A gravação na rede NÃO pode
                    // segurar o botão: se o Supabase demorasse/pendurasse, o modal reabria com
                    // "Salvando..." desabilitado e travado.
                    this.restaurarBotaoSalvar();
                }

                // Persistência em segundo plano, em fila (uma gravação por vez, na ordem)
                await this.persistirEmSegundoPlano();
            }

            // Grava (Supabase + localStorage) em fila: uma gravação por vez, na ordem, sem travar a UI
            persistirEmSegundoPlano() {
                this.filaPersistencia = (this.filaPersistencia || Promise.resolve())
                    .then(() => this.salvarDados())
                    .catch(err => console.error('Erro ao persistir demandas:', err));
                return this.filaPersistencia;
            }

            // Aplica a lista de notas (histórico de interações) numa demanda existente: atualiza o
            // texto derivado, registra no histórico de auditoria, redesenha e grava em segundo plano.
            aplicarNotasDemanda(d, lista, acao, nota) {
                d.notas = lista.map(n => Object.assign({}, n));
                d.observacoes = NotasDemanda.textoDerivado(d.notas);
                const verbos = { adicionou: 'Nota adicionada', editou: 'Nota editada', excluiu: 'Nota excluída' };
                const autor = nota && nota.autor ? ` por ${nota.autor}` : '';
                const trecho = nota ? String(nota.texto || '').replace(/\s+/g, ' ').trim() : '';
                const resumo = trecho.length > 120 ? trecho.slice(0, 117) + '…' : trecho;
                this.registrarHistorico(d, 'nota', `${verbos[acao] || 'Nota alterada'}${autor}${resumo ? `: “${resumo}”` : ''}`);
                if (this.demandaModal === d) this.atualizarInsightsModal();
                this.renderizar();
                if (this.planner && this.planner.selecionado && typeof this.atualizarPartesDetalhe === 'function') {
                    this.atualizarPartesDetalhe();
                }
                this.persistirEmSegundoPlano();
            }

            // Monta o histórico de interações no modal: demanda existente grava a cada ação;
            // nova demanda mantém uma cópia de trabalho até clicar em Salvar.
            montarNotasModal(demanda) {
                const alvo = document.getElementById('notasDemanda');
                if (!alvo || !window.NotasDemanda) return;
                this.notasModal = NotasDemanda.montar(alvo, {
                    notas: demanda ? demanda.notas : [],
                    aoMudar: demanda
                        ? (lista, acao, nota) => this.aplicarNotasDemanda(demanda, lista, acao, nota)
                        : () => {}
                });
            }

            // Volta o botão Salvar do modal ao estado normal e libera o travamento de duplo envio
            restaurarBotaoSalvar() {
                this.salvandoDemanda = false;
                const btn = document.getElementById('btnSalvarDemanda');
                if (btn) {
                    btn.disabled = false;
                    btn.textContent = 'Salvar';
                }
            }

            // Mantém a Priorização (numeroOrdem) sequencial (1, 2, 3...) dentro da frente (origem).
            // A demanda salva é encaixada na posição escolhida e as demais se deslocam
            // (ex.: inserir como 6º empurra o 6º atual para 7º, e assim por diante).
            // Concluídas SAEM da sequência (ficam com 0 e aparecem como "—" no fim da lista) e as
            // demais da frente sobem, sem buracos. Vale ao priorizar, adicionar, concluir, reabrir,
            // trocar de frente ou excluir (ver renumerarFrente).
            reordenarPrioridades(demandaFoco, origemAnterior = null) {
                // Frente de onde a demanda saiu (mudança de origem): fecha o buraco na sequência
                if (origemAnterior && origemAnterior !== demandaFoco.origem) this.renumerarFrente(origemAnterior);

                if (demandaFoco.status !== 'Concluído') {
                    // 0/vazio = sem posição escolhida (ex.: demanda reaberta): entra no fim da fila
                    const desejada = Number(demandaFoco.numeroOrdem);
                    this.renumerarFrente(demandaFoco.origem, demandaFoco, desejada > 0 ? desejada : Infinity);
                } else {
                    this.renumerarFrente(demandaFoco.origem);
                }
            }

            // Renumera a Priorização (1, 2, 3...) das demandas em aberto de uma frente. Opcionalmente
            // encaixa `demandaFoco` na posição `posicao` (1 = primeira) deslocando as demais.
            // Demandas Concluídas ficam com numeroOrdem 0 (fora da sequência).
            renumerarFrente(origem, demandaFoco = null, posicao = Infinity) {
                const valorOrdem = (d) => {
                    const n = Number(d.numeroOrdem);
                    return Number.isFinite(n) && n > 0 && d.numeroOrdem !== '' ? n : 9999;
                };
                const daFrente = this.demandas.filter(d => d.origem === origem);
                daFrente.filter(d => d.status === 'Concluído').forEach(d => { d.numeroOrdem = 0; });

                const fila = daFrente
                    .filter(d => d.status !== 'Concluído' && d !== demandaFoco)
                    .sort((a, b) => valorOrdem(a) - valorOrdem(b));
                if (demandaFoco) fila.splice(Math.min(Math.max(posicao - 1, 0), fila.length), 0, demandaFoco);
                fila.forEach((d, i) => { d.numeroOrdem = i + 1; });
            }

            // Cabeçalho do modal: "Editar <nº do chamado> · <descrição>" (ou "Nova Demanda"
            // + nº e descrição conforme digitados). Chamado a cada abertura e a cada digitação.
            atualizarTituloModal() {
                const el = document.getElementById('modalTitle');
                if (!el) return;
                const original = document.getElementById('numeroChamadoOriginal').value;
                const ticket = document.getElementById('numeroTicket').value.trim();
                const css = document.getElementById('numeroCss').value.trim();
                const titulo = document.getElementById('titulo').value.trim();
                // Cabeçalho em duas linhas: título e, abaixo, "Ticket 1525930 · CSS 9988". Sem ticket nem CSS (demanda
                // antiga), mostra o número original da demanda.
                const refs = [];
                if (ticket) refs.push(`Ticket ${ticket}`);
                if (css) refs.push(`CSS ${css}`);
                // Campos preenchidos ficam em verde e negrito
                document.getElementById('numeroTicket').classList.toggle('campo-ref-preenchido', !!ticket);
                document.getElementById('numeroCss').classList.toggle('campo-ref-preenchido', !!css);
                if (!refs.length && original) refs.push(original);
                // Duas linhas: título da demanda e, abaixo, Ticket · CSS (fora do texto do título)
                const base = original ? 'Demanda' : 'Nova Demanda';
                const linhaTitulo = document.createElement('span');
                linhaTitulo.className = 'modal-title-main';
                linhaTitulo.textContent = titulo || base;
                el.replaceChildren(linhaTitulo);
                const textoRefs = refs.join(' \u00b7 ');
                if (textoRefs) {
                    const linhaRefs = document.createElement('span');
                    linhaRefs.className = 'modal-title-refs';
                    linhaRefs.textContent = textoRefs;
                    el.appendChild(linhaRefs);
                }
                el.title = [titulo || base, textoRefs].filter(Boolean).join('\n');

                const link = document.getElementById('linkCentralModal');
                if (link) {
                    // O nº do ticket manda; sem ele, usa o número original (demandas antigas já usavam o ticket como número)
                    const url = urlCentralServicos(ticket || original);
                    link.hidden = !url;
                    if (url) link.href = url;
                }
            }

            // Indicadores da demanda aberta no modal: 4 KPIs e uma linha do tempo compacta
            // (abertura → hoje → prazo, com interações e mudanças de status). Usa o que está no
            // formulário (status e datas) sobre as notas/histórico já gravados da demanda.
            atualizarInsightsModal() {
                const alvo = document.getElementById('insightsDemanda');
                if (!alvo) return;
                const d = Object.assign({}, this.demandaModal || {}, {
                    status: document.getElementById('status').value,
                    dataAbertura: document.getElementById('dataAbertura').value,
                    vencimento: document.getElementById('vencimento').value
                });
                const m = metricasDemanda(d);
                const fmt = (dt) => dt.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
                const fmtCompleta = (dt) => dt.toLocaleDateString('pt-BR');
                const dias = (n) => (n === 1 ? 'dia' : 'dias');

                // ---- KPIs ----
                const kpiAberto = {
                    rotulo: m.concluida ? 'Tempo até concluir' : 'Em aberto há',
                    valor: m.diasAberto === null ? '—' : String(m.diasAberto),
                    un: m.diasAberto === null ? '' : dias(m.diasAberto),
                    sub: m.abertura ? `desde ${fmtCompleta(m.abertura)}` : 'sem data de abertura',
                    tom: ''
                };
                let kpiPrazo;
                if (m.concluida) {
                    if (m.prazoCumprido === null) kpiPrazo = { rotulo: 'Prazo', valor: '—', un: '', sub: 'sem vencimento definido', tom: '' };
                    else if (m.prazoCumprido) kpiPrazo = { rotulo: 'Prazo', valor: 'Cumprido', un: '', sub: `vencia em ${fmtCompleta(m.venc)}`, tom: 'ok' };
                    else {
                        const atraso = Math.round((m.fim - m.venc) / 86400000);
                        kpiPrazo = { rotulo: 'Prazo', valor: String(atraso), un: `${dias(atraso)} de atraso`, sub: `vencia em ${fmtCompleta(m.venc)}`, tom: 'risco' };
                    }
                } else if (m.diasPrazo === null) {
                    kpiPrazo = { rotulo: 'Prazo', valor: '—', un: '', sub: 'sem vencimento definido', tom: '' };
                } else if (m.diasPrazo < 0) {
                    kpiPrazo = { rotulo: 'Atrasada há', valor: String(-m.diasPrazo), un: dias(-m.diasPrazo), sub: `venceu em ${fmtCompleta(m.venc)}`, tom: 'risco' };
                } else if (m.diasPrazo === 0) {
                    kpiPrazo = { rotulo: 'Prazo', valor: 'Hoje', un: '', sub: 'vence hoje', tom: 'alerta' };
                } else {
                    kpiPrazo = { rotulo: 'Faltam', valor: String(m.diasPrazo), un: dias(m.diasPrazo), sub: `vence em ${fmtCompleta(m.venc)}`, tom: m.diasPrazo <= 3 ? 'alerta' : '' };
                }
                const nNotas = m.notas.length;
                const kpiInteracoes = {
                    rotulo: 'Interações',
                    valor: String(nNotas),
                    un: '',
                    sub: m.diasDesdeUltimaNota === null ? (nNotas ? 'sem data registrada' : 'nenhuma ainda')
                        : (m.diasDesdeUltimaNota === 0 ? 'última hoje' : `última há ${m.diasDesdeUltimaNota} ${dias(m.diasDesdeUltimaNota)}`),
                    tom: !m.concluida && m.diasDesdeUltimaNota !== null && m.diasDesdeUltimaNota >= 7 ? 'alerta' : ''
                };
                const kpiStatus = {
                    rotulo: 'Mudanças de status',
                    valor: String(m.mudancas.length),
                    un: '',
                    sub: m.diasNoStatus === null ? '' : (m.diasNoStatus === 0 ? `em “${d.status}” desde hoje` : `há ${m.diasNoStatus} ${dias(m.diasNoStatus)} em “${d.status}”`),
                    tom: ''
                };
                const htmlKpi = (k) => `<div class="ins-kpi${k.tom ? ` ins-kpi--${k.tom}` : ''}">` +
                    `<span class="ins-kpi-rotulo">${escapeHtml(k.rotulo)}</span>` +
                    `<span class="ins-kpi-valor"><strong>${escapeHtml(k.valor)}</strong>${k.un ? `<small>${escapeHtml(k.un)}</small>` : ''}</span>` +
                    `<span class="ins-kpi-sub">${escapeHtml(k.sub)}</span></div>`;

                // ---- Linha do tempo ----
                let timeline;
                if (!m.abertura) {
                    timeline = '<div class="ins-tl ins-tl--vazio">Informe a data de abertura para ver a linha do tempo.</div>';
                } else {
                    const t0 = m.abertura.getTime();
                    const tHoje = m.concluida ? m.fim.getTime() : m.hoje.getTime();
                    const instantes = [tHoje, ...(m.venc ? [m.venc.getTime()] : []),
                        ...m.notasDatadas.map(n => n.em.getTime()), ...m.mudancas.map(x => x.em.getTime())];
                    const span = Math.max(Math.max(...instantes) - t0, 86400000);
                    const pos = (t) => Math.min(100, Math.max(0, ((t - t0) / span) * 100)).toFixed(2);
                    const corPrazo = m.concluida ? (m.prazoCumprido === false ? '#dc2626' : '#16a34a')
                        : (m.diasPrazo !== null && m.diasPrazo < 0 ? '#dc2626' : (m.diasPrazo !== null && m.diasPrazo <= 3 ? '#d97706' : '#2563eb'));

                    const pontosNotas = m.notasDatadas.map(n =>
                        `<span class="ins-tl-ponto ins-tl-ponto--nota" style="left:${pos(n.em.getTime())}%" title="${escapeHtml(`Interação em ${fmtCompleta(n.em)}${n.autor ? ' · ' + n.autor : ''}`)}"></span>`).join('');
                    const pontosStatus = m.mudancas.map(x =>
                        `<span class="ins-tl-ponto ins-tl-ponto--status" style="left:${pos(x.em.getTime())}%; --c:${CORES_STATUS[x.para] || '#64748b'}" title="${escapeHtml(`${fmtCompleta(x.em)} · ${x.de ? x.de + ' → ' : ''}${x.para}`)}"></span>`).join('');
                    const marcoPrazo = m.venc
                        ? `<span class="ins-tl-marco ins-tl-marco--prazo" style="left:${pos(m.venc.getTime())}%; --c:${corPrazo}" title="Prazo · ${fmtCompleta(m.venc)}"></span>` : '';
                    const rotuloHoje = m.concluida ? 'Conclusão' : 'Hoje';

                    timeline = '<div class="ins-tl">' +
                        '<div class="ins-tl-titulo">Linha do tempo</div>' +
                        '<div class="ins-tl-pista">' +
                            '<span class="ins-tl-linha"></span>' +
                            `<span class="ins-tl-decorrido" style="width:${pos(tHoje)}%"></span>` +
                            '<span class="ins-tl-ponto ins-tl-ponto--abertura" style="left:0%" title="Abertura"></span>' +
                            marcoPrazo + pontosNotas + pontosStatus +
                            `<span class="ins-tl-marco ins-tl-marco--hoje" style="left:${pos(tHoje)}%" title="${rotuloHoje} · ${fmtCompleta(new Date(tHoje))}"></span>` +
                        '</div>' +
                        '<div class="ins-tl-legenda">' +
                            `<span><i class="ins-lg ins-lg--abertura"></i>Abertura ${fmt(m.abertura)}</span>` +
                            `<span><i class="ins-lg ins-lg--hoje"></i>${rotuloHoje} ${fmt(new Date(tHoje))}</span>` +
                            (m.venc ? `<span><i class="ins-lg ins-lg--prazo" style="--c:${corPrazo}"></i>Prazo ${fmt(m.venc)}</span>` : '') +
                            `<span><i class="ins-lg ins-lg--nota"></i>${nNotas} ${nNotas === 1 ? 'interação' : 'interações'}</span>` +
                            `<span><i class="ins-lg ins-lg--status"></i>${m.mudancas.length} ${m.mudancas.length === 1 ? 'mudança' : 'mudanças'} de status</span>` +
                        '</div>' +
                    '</div>';
                }

                alvo.innerHTML = `<div class="ins-kpis">${[kpiAberto, kpiPrazo, kpiInteracoes, kpiStatus].map(htmlKpi).join('')}</div>${timeline}`;
            }

            editarDemanda(numero) {
                // Se o usuário estava selecionando texto (clique+arrastar+soltar), o mouseup
                // dispara um "click" nativo mesmo sem intenção de abrir o modal. Ignora nesse caso.
                const selecao = window.getSelection();
                if (selecao && selecao.toString().length > 0) return;

                const demanda = this.demandas.find(d => d.numero === numero);
                if (!demanda) return;

                document.getElementById('numeroChamadoOriginal').value = numero;
                document.getElementById('numeroChamado').value = numero;
                document.getElementById('numeroTicket').value = demanda.numeroTicket || '';
                document.getElementById('numeroCss').value = demanda.numeroCss || '';
                document.getElementById('titulo').value = demanda.titulo;
                document.getElementById('tipo').value = demanda.tipo;
                document.getElementById('origem').value = demanda.origem;
                document.getElementById('numeroOrdem').value = (demanda.numeroOrdem !== undefined && demanda.numeroOrdem !== null) ? String(demanda.numeroOrdem) : '0';
                document.getElementById('prioridade').value = demanda.prioridade;
                document.getElementById('dataAbertura').value = demanda.dataAbertura || '';
                document.getElementById('vencimento').value = demanda.vencimento;
                document.getElementById('status').value = demanda.status;
                document.getElementById('progresso').value = demanda.progresso;
                this.demandaModal = demanda;
                this.atualizarTituloModal();
                this.atualizarInsightsModal();
                this.montarNotasModal(demanda);
                this.restaurarBotaoSalvar();

                // Botão Excluir do cabeçalho do modal substitui a antiga coluna "Ações" da
                // tabela — onclick reatribuído (não addEventListener) pra não empilhar
                // handlers de aberturas anteriores do modal.
                const btnExcluir = document.getElementById('btnExcluirDemanda');
                btnExcluir.style.display = '';
                btnExcluir.onclick = async () => {
                    if (await this.excluirDemanda(numero)) {
                        this.fecharModal();
                    }
                };

                document.getElementById('modalDemanda').classList.add('active');
            }

            // ===== SISTEMA DE ORDENAÇÃO SIMPLIFICADO =====
            // Move demandas para cima ou para baixo dentro do mesmo grupo (frente)
            moverDemanda(numero, frente, direcao) {
                // Encontrar a linha atual e a adjacente no DOM
                const tr = document.querySelector(`tr[data-numero="${numero}"]`);
                if (!tr) return;
                
                const tbody = tr.closest('tbody');
                const trVizinho = direcao === 'up' ? tr.previousElementSibling : tr.nextElementSibling;
                
                // Verificar se pode mover (vizinho existe e é da mesma frente)
                if (!trVizinho || !trVizinho.dataset.numero) return;
                
                const numeroVizinho = trVizinho.dataset.numero;
                const demandaAtual = this.demandas.find(d => d.numero === numero);
                const demandaVizinha = this.demandas.find(d => d.numero === numeroVizinho);
                
                if (!demandaAtual || !demandaVizinha) return;
                
                // Verificar se são da mesma frente
                const getFrenteDemanda = (d) => d.origem === 'C4C' || d.origem === 'C4C Cloud' ? 'C4C' :
                                              d.origem === 'MKT' || d.origem === 'MKT Mosaic' ? 'MKT' :
                                              d.origem === 'SD' || d.origem === 'SAP' || d.origem === 'SAP SD' ? 'SAP' : d.origem;
                
                if (getFrenteDemanda(demandaAtual) !== getFrenteDemanda(demandaVizinha)) return;
                // Concluídas estão fora da sequência de priorização
                if (demandaAtual.status === 'Concluído' || demandaVizinha.status === 'Concluído') return;
                
                // Animação visual
                tr.classList.add(direcao === 'up' ? 'row-moving-up' : 'row-moving-down');
                
                // Mover elemento no DOM
                if (direcao === 'up') {
                    tbody.insertBefore(tr, trVizinho);
                } else {
                    tbody.insertBefore(trVizinho, tr);
                }
                
                setTimeout(() => tr.classList.remove('row-moving-up', 'row-moving-down'), 200);
                
                // RECALCULAR numeroOrdem baseado na nova posição visual para TODA a frente
                const frenteAtual = getFrenteDemanda(demandaAtual);
                const linhasDaFrente = Array.from(tbody.querySelectorAll(`tr.group-item[data-frente="${frente}"]`));
                
                let posicaoOrdem = 0;
                linhasDaFrente.forEach((linha) => {
                    const numDemanda = linha.dataset.numero;
                    const demanda = this.demandas.find(d => d.numero === numDemanda);
                    // Atribuir nova ordem sequencial (começando de 1); concluídas ficam fora da sequência
                    if (demanda && demanda.status !== 'Concluído') demanda.numeroOrdem = ++posicaoOrdem;
                });
                
                
                // Salvar dados
                this.salvarDados();
                
                // Re-renderizar tabela após um pequeno delay para mostrar valores atualizados
                setTimeout(() => this.filtrarDemandas(), 300);
            }

            // Copia número + título (e descrição, se houver) da demanda para a área de
            // transferência, formatado como texto simples pronto pra colar em Teams/e-mail.
            async copiarLinhaDemanda(numero) {
                const d = this.demandas.find(d => d.numero === numero);
                if (!d) return;

                let texto = `${d.numero} - ${d.titulo}`;
                if (d.descricao && d.descricao.trim()) {
                    texto += `\n${d.descricao.trim()}`;
                }

                try {
                    if (navigator.clipboard && window.isSecureContext) {
                        await navigator.clipboard.writeText(texto);
                    } else {
                        // Fallback para contexto não-seguro (http) ou navegador sem Clipboard API
                        const textarea = document.createElement('textarea');
                        textarea.value = texto;
                        textarea.style.position = 'fixed';
                        textarea.style.opacity = '0';
                        document.body.appendChild(textarea);
                        textarea.select();
                        document.execCommand('copy');
                        document.body.removeChild(textarea);
                    }
                    this.mostrarToast('📋 Demanda copiada — cole em Teams, e-mail etc.');
                } catch (err) {
                    console.error('Erro ao copiar demanda:', err);
                    this.mostrarToast('❌ Não foi possível copiar', 'error');
                }
            }

            async excluirDemanda(numero) {
                const confirmado = await this.mostrarConfirmacao({
                    icon: '🗑️',
                    title: 'Excluir Demanda',
                    message: `Tem certeza que deseja excluir a demanda ${numero}? Esta ação não pode ser desfeita.`,
                    confirmText: 'Excluir',
                    cancelText: 'Cancelar',
                    type: 'danger'
                });
                
                if (!confirmado) return false;

                // PROTEÇÃO: Backup antes de excluir
                this.criarBackup('antes_excluir_' + numero);
                
                const qtdAntes = this.demandas.length;
                const origemExcluida = (this.demandas.find(d => d.numero === numero) || {}).origem;
                this.demandas = this.demandas.filter(d => d.numero !== numero);
                if (origemExcluida) this.renumerarFrente(origemExcluida); // fecha o buraco na sequência
                
                // Verificação: Só deve ter removido 1 demanda
                if (qtdAntes - this.demandas.length !== 1) {
                    console.error(`🚫 ERRO: Exclusão removeu ${qtdAntes - this.demandas.length} demandas!`);
                    const backup = this.recuperarBackup();
                    if (backup) {
                        this.demandas = backup.demandas.map(d => new Demanda(d));
                        this.mostrarToast('❌ Erro na exclusão - dados restaurados', 'error');
                        this.renderizar();
                        return false;
                    }
                }

                // Otimista: atualiza a tela primeiro, grava no Supabase em seguida —
                // mesmo padrão do salvarDemanda(), pra não deixar a UI "travada"
                // esperando a rede antes de mostrar a exclusão.
                this.mostrarToast('🗑️ Demanda excluída');
                this.renderizar();
                await this.salvarDados();
                return true;
            }

            // Atualiza indicadores visuais (setas) nos headers da tabela
            // Mostra qual coluna está ordenada e em qual direção
            atualizarIndicadoresSort() {
                document.querySelectorAll('thead th[data-sort]').forEach(th => {
                    const icon = th.querySelector('.sort-icon');
                    if (th.dataset.sort === this.sortColumn) {
                        icon.textContent = this.sortDirection === 'asc' ? '↑' : '↓';
                        icon.style.opacity = '1';
                        icon.style.color = 'var(--primary)';
                    } else {
                        icon.textContent = '↕';
                        icon.style.opacity = '0.5';
                        icon.style.color = 'inherit';
                    }
                });
            }

            // Filtra demandas por busca (texto), tipo, status, prioridade e SLA
            // Aplica múltiplos filtros em cascata e re-renderiza a tabela
            filtrarDemandas() {
                // Coleta valores dos filtros da UI
                // Busca ignora acentuação e pontuação — "atendimento" encontra "atendiménto." ou "atendimento,"
                const termoBusca = document.getElementById('searchDemand').value;
                const tipo = document.getElementById('filterTipo').value;
                const status = document.getElementById('filterStatus').value;
                const prioridade = document.getElementById('filterPrioridade').value;
                const sla = document.getElementById('filterSLA').value;
                const mostrarConcluidos = document.getElementById('toggleConcluidos')?.checked || false;

                // Aplica cada filtro se valor não vazio
                let filtradas = this.demandas.filter(d => {
                    const matchBusca = demandaCorrespondeBusca(d, termoBusca);
                    const matchTipo = !tipo || d.tipo === tipo;
                    const matchStatus = !status || d.status === status;
                    const matchPrioridade = !prioridade || d.prioridade === prioridade;
                    const matchConcluido = mostrarConcluidos || d.status !== 'Concluído';

                    let matchSLA = true;
                    if (sla === 'dentro') matchSLA = d.obterStatusSLA() === 'dentro';
                    if (sla === 'vencendo') matchSLA = ['vencendo', 'hoje', 'amanha'].includes(d.obterStatusSLA());
                    if (sla === 'vencido') matchSLA = d.obterStatusSLA() === 'vencido';

                    // Grupo de status vindo do drill-down da Reunião Semanal (ex.: "Em andamento" cobre vários status).
                    // Só se aplica quando setado; fica limpo assim que o usuário mexe manualmente nos filtros de Demandas.
                    const matchGrupoStatus = !this.filtroGrupoStatus || this.filtroGrupoStatus.includes(d.status);

                    return matchBusca && matchTipo && matchStatus && matchPrioridade && matchSLA && matchConcluido && matchGrupoStatus;
                });

                // Aplica ordenação se coluna foi selecionada
                if (this.sortColumn) {
                    filtradas.sort((a, b) => {
                        let valA = a[this.sortColumn];
                        let valB = b[this.sortColumn];

                        // Tratamento especial para números
                        if (!isNaN(valA) && !isNaN(valB)) {
                            valA = parseInt(valA);
                            valB = parseInt(valB);
                        } else if (typeof valA === 'string') {
                            valA = valA.toLowerCase();
                            valB = valB.toLowerCase();
                        }

                        if (valA < valB) return this.sortDirection === 'asc' ? -1 : 1;
                        if (valA > valB) return this.sortDirection === 'asc' ? 1 : -1;
                        return 0;
                    });
                }

                this.renderizarTabelaDemandas(filtradas);
            }

            // Renderiza tabela de demandas com ações (editar, concluir, deletar)
            // Se demandas vazio, mostra empty state
            // Se demandas passadas, renderiza apenas essas (filtradas)
            // Agrupa demandas por frente (origem)
            renderizarTabelaDemandas(demandas = this.demandas) {
                const tbody = document.getElementById('demandasTable');

                if (!tbody) return;

                // Empty state quando nenhuma demanda
                if (!demandas || demandas.length === 0) {
                    tbody.innerHTML = `<tr><td colspan="9" class="text-center" style="padding: 2rem;"><div class="empty-state"><div class="empty-state-icon">📋</div><div class="empty-state-text">Nenhuma demanda encontrada</div></div></td></tr>`;
                    return;
                }

                // Agrupa demandas por origem (frente) MANTENDO A ORDEM DO ARRAY
                const grupos = {};
                demandas.forEach((d, idx) => {
                    if (!grupos[d.origem]) grupos[d.origem] = [];
                    // Guardar índice original para preservar ordem (anexar ao objeto original)
                    d._ordemOriginal = idx;
                    grupos[d.origem].push(d);
                });

                // Ordem de exibição das frentes
                const ordemFrentes = ['C4C', 'SD', 'ESG', 'Dev Interno', 'MKT'];
                const frentesOrdenadas = ordemFrentes.filter(f => grupos[f]).concat(Object.keys(grupos).filter(f => !ordemFrentes.includes(f)));

                const htmlGrupos = frentesOrdenadas.map(frente => {
                    let demandasFrente = grupos[frente];

                    // Ordenar automaticamente por Priorização (numeroOrdem) dentro de cada frente
                    // Menor número = maior prioridade (aparece primeiro)
                    // Demandas com status "Concluído" vão sempre para o final
                    demandasFrente = demandasFrente.sort((a, b) => {
                        // Primeiro critério: Concluído vai para o final
                        const aIsConcluido = a.status === 'Concluído' ? 1 : 0;
                        const bIsConcluido = b.status === 'Concluído' ? 1 : 0;
                        if (aIsConcluido !== bIsConcluido) return aIsConcluido - bIsConcluido;
                        
                        // Segundo critério: ordenar por numeroOrdem
                        const ordemA = a.numeroOrdem !== undefined && a.numeroOrdem !== null && a.numeroOrdem !== '' ? Number(a.numeroOrdem) : 9999;
                        const ordemB = b.numeroOrdem !== undefined && b.numeroOrdem !== null && b.numeroOrdem !== '' ? Number(b.numeroOrdem) : 9999;
                        return ordemA - ordemB;
                    });

                    // Encolhida por padrão — só expande se a frente estiver no Set frentesExpandidas (persistido em localStorage)
                    const frenteExpandida = this.frentesExpandidas.has(frente);

                    // Resumo do grupo (mesma régua dos cards por frente do Dashboard): atrasadas e
                    // críticas/alta só entre as em aberto + barra em aberto / em teste / concluídas.
                    const abertasF = demandasFrente.filter(d => d.status !== 'Concluído');
                    const emTesteF = abertasF.filter(d => STATUS_GRUPO_TESTE.includes(d.status)).length;
                    const emAbertoF = abertasF.length - emTesteF;
                    const concluidasF = demandasFrente.length - abertasF.length;
                    const atrasadasF = abertasF.filter(d => { const r = d.obterSLARestante(); return r !== null && r < 0; }).length;
                    const criticasF = abertasF.filter(d => d.prioridade === 'Crítica' || d.prioridade === 'Alta').length;
                    const paradasF = abertasF.filter(d => infoDemandaParada(d)).length;
                    const corFrente = corDaFrente(frente);
                    const corTesteF = CORES_STATUS['Em Testes Integrados'] || '#1e3a8a';
                    const corConcluidaF = CORES_STATUS['Concluído'] || '#15803d';
                    const segF = (n, c, rot) => (n ? `<i style="flex: ${n}; --c: ${c};" title="${rot}: ${n}"></i>` : '');
                    const chipsF = [
                        atrasadasF ? `<span class="dm-grupo-chip" style="--c: #dc2626;">${atrasadasF} atrasada${atrasadasF > 1 ? 's' : ''}</span>` : '',
                        criticasF ? `<span class="dm-grupo-chip" style="--c: #ea580c;">${criticasF} crítica${criticasF > 1 ? 's' : ''}/alta</span>` : '',
                        paradasF ? `<span class="dm-grupo-chip" style="--c: #b45309;" title="Em aberto sem movimento há ${DIAS_DEMANDA_PARADA} dias ou mais">${paradasF} parada${paradasF > 1 ? 's' : ''}</span>` : '',
                        !atrasadasF && !criticasF && !paradasF && abertasF.length ? '<span class="dm-grupo-chip" style="--c: #16a34a;">sem alertas</span>' : ''
                    ].join('');
                    const legendaF = [
                        `${emAbertoF} em aberto`,
                        emTesteF ? `${emTesteF} em teste` : '',
                        concluidasF ? `${concluidasF} concluída${concluidasF > 1 ? 's' : ''}` : ''
                    ].filter(Boolean).join(' · ');

                    // Header do grupo (frente) - clicável para expandir/encolher, badge de cor da frente + contagem + resumo
                    let html = `
                        <tr class="group-header" data-frente="${escapeHtml(frente)}" onclick="app.toggleFrente('${escapeAttrJs(frente)}')" style="cursor: pointer;">
                            <td colspan="9" class="dm-grupo-td">
                                <div class="dm-grupo">
                                    <span class="group-chevron" style="display: inline-flex; transition: transform 0.15s ease; transform: rotate(${frenteExpandida ? '90' : '0'}deg); opacity: 0.6;">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
                                    </span>
                                    ${getBadgeFrente(frente)}
                                    <span class="dm-grupo-total">${demandasFrente.length} demanda${demandasFrente.length > 1 ? 's' : ''}</span>
                                    ${chipsF ? `<span class="dm-grupo-chips">${chipsF}</span>` : ''}
                                    <span class="dm-grupo-situacao">
                                        <span class="dm-grupo-barra" role="img" aria-label="${legendaF}">${segF(emAbertoF, corFrente, 'Em aberto')}${segF(emTesteF, corTesteF, 'Em teste')}${segF(concluidasF, corConcluidaF, 'Concluídas')}</span>
                                        <span class="dm-grupo-leg">${legendaF}</span>
                                    </span>
                                </div>
                            </td>
                        </tr>
                    `;

                    // Linhas de demandas
                    html += demandasFrente.map((d, idx) => {
                        // Escapados uma vez aqui: usados tanto em texto quanto dentro de
                        // atributos onclick (numero vira argumento de string JS ali embaixo).
                        const numEsc = escapeHtml(d.numero);
                        const numJsEsc = escapeAttrJs(d.numero);
                        const frenteJsEsc = escapeAttrJs(frente);
                        const tituloEsc = escapeHtml(d.titulo);
                        const statusSLA = d.obterStatusSLA();
                        const badgeSLA = {
                            'dentro': `<span class="badge badge-success">✓ Dentro SLA</span>`,
                            'vencendo': `<span class="badge badge-warning">⚠️ Vencendo</span>`,
                            'vencido': `<span class="badge badge-danger">✗ Vencido</span>`,
                            'hoje': `<span class="badge badge-warning">Hoje</span>`,
                            'amanha': `<span class="badge badge-info">Amanhã</span>`,
                            'concluido': `<span class="badge badge-success">✓ Concluído</span>`
                        }[statusSLA] || '';

                        // Verde neon (mesma paleta do ícone de status abaixo) para número e título
                        // quando a demanda está Concluída — destaque visual imediato na tabela.
                        const isConcluido = d.status === 'Concluído';
                        const corNumeroTitulo = isConcluido
                            ? 'color: #10b981; text-shadow: 0 0 8px rgba(16, 185, 129, 0.6);'
                            : 'color: var(--text-primary);';

                        // Ícone de status especial: Concluído (verde). Sem placeholder: o espaço vai para o título
                        let iconeStatus = '';
                        if (isConcluido) {
                            // Ícone OK verde para demandas concluídas
                            iconeStatus = '<span title="Concluído" style="display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; background: linear-gradient(135deg, #10b981, #059669); border-radius: 6px; box-shadow: 0 0 12px rgba(16, 185, 129, 0.5), 0 0 20px rgba(16, 185, 129, 0.3);"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>';
                        }

                        return `
                            <tr class="group-item" data-numero="${numEsc}" data-frente="${escapeHtml(frente)}" style="${frenteExpandida ? '' : 'display: none;'} color: var(--text-primary); background: transparent; cursor: pointer; --st: ${CORES_STATUS[d.status] || '#94a3b8'};" onclick="app.editarDemanda('${numJsEsc}')">
                                <td style="text-align: center; padding: 1rem 0.5rem;" onclick="event.stopPropagation();">
                                    <button class="btn btn-xs btn-secondary dm-acao" onclick="app.copiarLinhaDemanda('${numJsEsc}')" title="Copiar número e descrição (Teams, e-mail...)" aria-label="Copiar número e descrição">
                                        <span data-icon="copy"></span>
                                    </button>
                                </td>
                                <td style="${corNumeroTitulo}"><span class="num-com-link"><strong>${numEsc}</strong>${htmlLinkCentral(d.numeroTicket || d.numero)}</span>${(d.numeroTicket && d.numeroTicket !== d.numero) || (d.numeroCss && d.numeroCss !== d.numero) || d.dataAbertura ? `<div class="num-refs">${d.numeroTicket && d.numeroTicket !== d.numero ? `<span title="Ticket na Central de Serviços">Ticket ${escapeHtml(d.numeroTicket)}</span>` : ''}${d.numeroCss && d.numeroCss !== d.numero ? `<span title="Número da CSS">CSS ${escapeHtml(d.numeroCss)}</span>` : ''}${d.dataAbertura ? `<span class="num-abertura" title="Aberta em ${escapeHtml(dataCurtaISO(d.dataAbertura, true))}">${escapeHtml(dataCurtaISO(d.dataAbertura))}</span>` : ''}</div>` : ''}</td>
                                <td class="dm-col-titulo" style="${corNumeroTitulo}"><span class="dm-titulo" title="${tituloEsc}">${tituloEsc}</span>${templateDemandaParada(infoDemandaParada(d))}</td>
                                <td style="text-align: center;">
                                    <div class="order-controls" onclick="event.stopPropagation();" style="display: flex; align-items: center; justify-content: center; gap: 0.4rem;">
                                        <button class="order-btn dm-acao" onclick="app.moverDemanda('${numJsEsc}', '${frenteJsEsc}', 'up')" title="Subir prioridade" aria-label="Subir prioridade">▲</button>
                                        <span class="badge" style="background: linear-gradient(135deg, #2d5a8c, #1f3a54); color: #ffffff; font-weight: 700; padding: 0.4rem 0.6rem; border-radius: 6px; min-width: 32px; text-align: center;">${isConcluido || !d.numeroOrdem ? '—' : d.numeroOrdem + 'º'}</span>
                                        <button class="order-btn dm-acao" onclick="app.moverDemanda('${numJsEsc}', '${frenteJsEsc}', 'down')" title="Descer prioridade" aria-label="Descer prioridade">▼</button>
                                        ${iconeStatus}
                                    </div>
                                </td>
                                <td>${templateTipoDemanda(d.tipo)}</td>
                                <td><span class="badge ${d.status === 'Em Testes Integrados' ? 'status-em-testes-integrados' : 'badge-status-glass'}" style="--c: ${CORES_STATUS[d.status] || '#64748b'}; --t: ${textoSobreCor(CORES_STATUS[d.status] || '#64748b')}; ${d.status === 'Em Testes Integrados' ? 'background: linear-gradient(135deg, #1e3a8a, #1d4ed8); color: #fff; font-weight: 600;' : ''}">${escapeHtml(d.status)}</span></td>
                                <td>${templateBadgePrioridade(d.prioridade)}</td>
                                <td>
                                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                                        <div class="progress-bar" style="flex: 1;">
                                            <div class="progress-fill" style="width: ${progressoExibido(d)}%"></div>
                                        </div>
                                        <small>${progressoExibido(d)}%</small>
                                    </div>
                                </td>
                                <td>${templatePrazoDemanda(d)}</td>
                            </tr>
                        `;
                    }).join('');

                    return html;
                }).join('');

                tbody.innerHTML = htmlGrupos;

                // Renderizar ícones após inserir HTML dinamicamente
                document.querySelectorAll('[data-icon]').forEach(el => {
                    const iconName = el.dataset.icon;
                    if (ICONS[iconName] && !el.innerHTML) {
                        el.innerHTML = ICONS[iconName];
                    }
                });

                // Inicializar Lucide icons se disponível
            }

            // Expande/encolhe as linhas de uma frente na tabela de Demandas sem re-renderizar tudo
            // Estado persistido em localStorage para sobreviver a reload/troca de aba
            toggleFrente(frente) {
                if (this.frentesExpandidas.has(frente)) {
                    this.frentesExpandidas.delete(frente);
                } else {
                    this.frentesExpandidas.add(frente);
                }
                localStorage.setItem('cockpit_frentes_expandidas', JSON.stringify([...this.frentesExpandidas]));

                const expandida = this.frentesExpandidas.has(frente);
                document.querySelectorAll(`tr.group-item[data-frente="${frente}"]`).forEach(tr => {
                    tr.style.display = expandida ? '' : 'none';
                });
                const chevron = document.querySelector(`tr.group-header[data-frente="${frente}"] .group-chevron`);
                if (chevron) chevron.style.transform = `rotate(${expandida ? '90' : '0'}deg)`;
            }

            // Gera cards dinâmicos baseados nos tipos de status existentes
            gerarCardsStatus() {
                const container = document.getElementById('cardsStatusGrid');
                if (!container) return;
                
                // Conta demandas por status
                const statusCount = {};
                this.demandas.forEach(d => {
                    statusCount[d.status] = (statusCount[d.status] || 0) + 1;
                });
                
                // Ícones para cada status
                const iconesPorStatus = {
                    'Aguardando CSS': 'users',
                    'Aguardando Retorno TI': 'clock',
                    'Ajuste Backlog': 'list-restart',
                    'Concluído': 'check-circle',
                    'Em Análise Inicial': 'search',
                    'Em Andamento': 'play-circle',
                    'Em Orçamentação': 'file-text',
                    'Em Testes Integrados': 'check-square',
                    'Enviar a Produção': 'package',
                    'Pausado': 'pause-circle',
                    'Pendente': 'hourglass',
                    'Realizar Deploy': 'rocket',
                    'Testes Com Erros': 'x-circle'
                };
                
                // Total de demandas primeiro — não conta Concluído: o KPI "Total" representa
                // o volume de trabalho em aberto, não o histórico acumulado.
                const total = this.demandas.length;
                const totalAtivas = this.demandas.filter(d => d.status !== 'Concluído').length;

                // Gera HTML dos cards
                let html = `
                    <div class="card card-clickable" onclick="app.trocarAba('demandas')" title="Clique para ver todas as demandas">
                        <div class="card-header">
                            <div class="card-title">Total</div>
                            <div class="card-icon" data-lucide="package"></div>
                        </div>
                        <div class="card-value">${totalAtivas}</div>
                        <div class="card-subtitle">Demandas ativas (exclui concluídas)</div>
                    </div>
                `;
                
                // Ordena por quantidade (maior primeiro) e gera cards
                const statusOrdenados = Object.entries(statusCount)
                    .sort((a, b) => b[1] - a[1]);
                
                statusOrdenados.forEach(([status, count]) => {
                    const cor = CORES_STATUS[status] || '#6b7280';
                    const icone = iconesPorStatus[status] || 'circle';
                    const percentual = total > 0 ? Math.round(count / total * 100) : 0;
                    const statusEscaped = escapeAttrJs(status);
                    const statusHtml = escapeHtml(status);
                    const isTestesIntegrados = status === 'Em Testes Integrados';

                    html += `
                        <div class="card card-clickable ${isTestesIntegrados ? 'card-testes-integrados' : ''}" onclick="app.filtrarPorStatus('${statusEscaped}')" title="Clique para ver demandas: ${statusHtml}">
                            <div class="card-header">
                                <div class="card-title">${statusHtml}</div>
                                <div class="card-icon" data-lucide="${icone}"></div>
                            </div>
                            <div class="card-value" style="color: ${cor};">${count}</div>
                            ${templateBarraProgresso(percentual, cor)}
                            <div class="card-subtitle" style="color: ${cor};">${percentual}% do total</div>
                        </div>
                    `;
                });
                
                container.innerHTML = html;
            }
            
            // Filtra demandas por status e navega para a aba de demandas
            filtrarPorStatus(status) {
                // Primeiro, ativa a aba de demandas sem resetar filtros
                this.ativarAbaSemResetarFiltros('demandas');
                this.filtroGrupoStatus = null; // um filtro de status único substitui qualquer grupo vindo da Reunião Semanal

                // Agora atualiza o input hidden do filtro de status
                const hiddenInput = document.getElementById('filterStatus');
                if (hiddenInput) {
                    hiddenInput.value = status;
                }
                
                // Atualiza a aparência do custom select de status
                const customSelect = document.querySelector('.custom-select[data-filter="status"]');
                if (customSelect) {
                    // Atualiza o texto do trigger
                    const trigger = customSelect.querySelector('.custom-select-trigger span:first-child');
                    if (trigger) {
                        trigger.textContent = status || 'Todos os Status';
                    }
                    
                    // Atualiza a classe active das opções
                    const options = customSelect.querySelectorAll('.custom-select-option');
                    options.forEach(opt => {
                        opt.classList.remove('active');
                        if (opt.dataset.value === status) {
                            opt.classList.add('active');
                        }
                    });
                }
                
                // Aplica o filtro (chama filtrarDemandas que já existe)
                this.filtrarDemandas();
                
                // Atualiza ícones
                this.atualizarIcones();
                
                // Mostra toast informativo
                this.mostrarToast(`🔍 Filtrando por: ${status}`);
            }

            // Atualiza todos os cards e métricas do dashboard com dados atualizados
            // Calcula: total, abertas, concluídas, atrasadas, pendentes, testes integrados
            // Distribui por tipo e prioridade, calcula taxa de conclusão e SLA
            atualizarDashboard() {
                // Gera cards dinâmicos por status
                this.gerarCardsStatus();
                
                const total = this.demandas.length;

                // Cards por frente (C4C, SAP, ESG...): montados a partir dos dados, com tendência de
                // 8 semanas, situação e alertas — ver cards-frente.js
                if (typeof this.renderizarCardsFrente === 'function') this.renderizarCardsFrente();

                // Criticidade (apenas demandas ativas - não concluídas/pausadas)
                const ativas = this.demandas.filter(d => !['Concluído', 'Pausado'].includes(d.status));
                const criticas = ativas.filter(d => d.prioridade === 'Crítica').length;
                const alta = ativas.filter(d => d.prioridade === 'Alta').length;
                const media = ativas.filter(d => d.prioridade === 'Média').length;
                const baixa = ativas.filter(d => d.prioridade === 'Baixa').length;

                document.getElementById('criticalCount').textContent = criticas;
                document.getElementById('highCount').textContent = alta;
                document.getElementById('mediumCount').textContent = media;
                document.getElementById('lowCount').textContent = baixa;

                // Gráficos
                this.desenharGraficoStatus();
                this.desenharGraficoTipo();
                this.desenharGraficoSLA();
                this.desenharGraficoPrioridade();
                if (typeof this.desenharGraficoFrente === 'function') this.desenharGraficoFrente();
                if (typeof this.desenharGraficoLinhaTempo === 'function') this.desenharGraficoLinhaTempo();

                // Renderizar ícones Lucide após atualizar dashboard
            }

            // Renderiza gráfico de barras com distribuição de demandas por status
            // Filtra apenas status que têm demandas (evita barras vazias)
            desenharGraficoStatus() {
                const canvas = document.getElementById('chartStatus');
                if (!canvas) return;

                // Conta demandas agrupadas por status
                const ctx = canvas.getContext('2d');
                const statusCount = {};
                STATUS.forEach(s => statusCount[s] = 0);
                this.demandas.forEach(d => statusCount[d.status]++);

                // Filtra apenas status com dados
                const labels = STATUS.filter(s => statusCount[s] > 0);
                const dados = labels.map(s => statusCount[s]);
                const cores = labels.map(s => CORES_STATUS[s]);

                this.desenharGraficoBarras(ctx, labels, dados, cores, canvas.width, canvas.height);
            }

            desenharGraficoTipo() {
                const canvas = document.getElementById('chartTipo');
                if (!canvas) return;

                const ctx = canvas.getContext('2d');
                const tipoCount = {};
                TIPOS.forEach(t => tipoCount[t] = 0);
                this.demandas.forEach(d => tipoCount[d.tipo]++);

                const labels = TIPOS.filter(t => tipoCount[t] > 0);
                const dados = labels.map(t => tipoCount[t]);
                const cores = labels.map(t => CORES_TIPO[t]);

                this.desenharGraficoPizza(ctx, labels, dados, cores, canvas.width, canvas.height);
            }

            desenharGraficoSLA() {
                const canvas = document.getElementById('chartSLA');
                if (!canvas) return;

                const ctx = canvas.getContext('2d');
                const slaInside = this.demandas.filter(d => d.obterStatusSLA() === 'dentro').length;
                const slaWarning = this.demandas.filter(d => ['vencendo', 'hoje', 'amanha'].includes(d.obterStatusSLA())).length;
                const slaOverdue = this.demandas.filter(d => d.obterStatusSLA() === 'vencido').length;

                this.desenharGraficoPizza(ctx, ['Dentro SLA', 'Vencendo', 'Vencido'], [slaInside, slaWarning, slaOverdue], ['#10b981', '#f59e0b', '#ef4444'], canvas.width, canvas.height);
            }

            desenharGraficoPrioridade() {
                const canvas = document.getElementById('chartPrioridade');
                if (!canvas) return;

                const ctx = canvas.getContext('2d');
                const prioridadeCount = {};
                PRIORIDADES.forEach(p => prioridadeCount[p] = 0);
                this.demandas.forEach(d => prioridadeCount[d.prioridade]++);

                const labels = PRIORIDADES;
                const dados = labels.map(p => prioridadeCount[p]);
                const cores = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981'];

                this.desenharGraficoBarras(ctx, labels, dados, cores, canvas.width, canvas.height);
            }

            // Renderiza gráfico de barras HORIZONTAL com animações e efeitos de hover
            // Animação suave de entrada, gradientes, sombras, cantos arredondados, hover com zoom
            desenharGraficoBarras(ctx, labels, dados, cores, width, height) {
                const canvas = ctx.canvas;
                
                // Armazena dados para uso no hover
                canvas._chartData = { labels, dados, cores, width, height };
                
                // Configura evento de hover se ainda não configurado
                if (!canvas._hoverConfigured) {
                    canvas._hoverConfigured = true;
                    canvas._hoverIndex = -1;
                    
                    canvas.addEventListener('mousemove', (e) => {
                        const rect = canvas.getBoundingClientRect();
                        const scaleX = canvas.width / rect.width;
                        const scaleY = canvas.height / rect.height;
                        const mouseX = (e.clientX - rect.left) * scaleX;
                        const mouseY = (e.clientY - rect.top) * scaleY;
                        
                        const data = canvas._chartData;
                        if (!data) return;
                        
                        const paddingLeft = 185;
                        const paddingTop = 30;
                        const paddingBottom = 30;
                        const graphHeight = data.height - paddingTop - paddingBottom;
                        const barSpacing = graphHeight / data.labels.length;
                        const barHeight = barSpacing * 0.7;
                        
                        let newHoverIndex = -1;
                        data.labels.forEach((_, i) => {
                            const y = paddingTop + (i + 0.5) * barSpacing - barHeight / 2;
                            if (mouseX >= paddingLeft && mouseY >= y && mouseY <= y + barHeight) {
                                newHoverIndex = i;
                            }
                        });
                        
                        if (newHoverIndex !== canvas._hoverIndex) {
                            canvas._hoverIndex = newHoverIndex;
                            canvas.style.cursor = newHoverIndex >= 0 ? 'pointer' : 'default';
                            app.redesenharGraficoBarras(canvas);
                        }
                    });
                    
                    canvas.addEventListener('mouseleave', () => {
                        canvas._hoverIndex = -1;
                        canvas.style.cursor = 'default';
                        app.redesenharGraficoBarras(canvas);
                    });
                }
                
                // Anime as barras com entrada gradual
                const animacaoGrafico = (cvs) => {
                    if (!cvs._animacaoIniciada) {
                        cvs._animacaoIniciada = true;
                        let progresso = 0;
                        const duracao = 800; // ms
                        const inicio = Date.now();

                        const animar = () => {
                            progresso = Math.min((Date.now() - inicio) / duracao, 1);
                            cvs._animacaoProgresso = progresso;
                            if (progresso < 1) {
                                requestAnimationFrame(animar);
                            }
                        };
                        requestAnimationFrame(animar);
                    }
                };

                animacaoGrafico(canvas);
                this.redesenharGraficoBarras(canvas);
            }
            
            // Redesenha gráfico de barras (usado para hover)
            redesenharGraficoBarras(canvas) {
                const data = canvas._chartData;
                if (!data) return;
                
                const { labels, dados, cores, width, height } = data;
                const ctx = canvas.getContext('2d');
                const progresso = canvas._animacaoProgresso || 1;
                const hoverIndex = canvas._hoverIndex || -1;
                
                ctx.clearRect(0, 0, width, height);

                const paddingLeft = 185;
                const paddingRight = 60;
                const paddingTop = 30;
                const paddingBottom = 30;
                const graphWidth = width - paddingLeft - paddingRight;
                const graphHeight = height - paddingTop - paddingBottom;
                const barHeight = graphHeight / labels.length * 0.7;
                const barSpacing = graphHeight / labels.length;
                const maxValue = Math.max(...dados, 1);

                // Detectar tema (texto branco no escuro, azul-marinho no claro)
                const { corTexto, corEixo } = this.coresTextoGrafico();

                // Eixo X (horizontal) com efeito de brilho
                ctx.strokeStyle = corEixo;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(paddingLeft, paddingTop);
                ctx.lineTo(paddingLeft, height - paddingBottom);
                ctx.lineTo(width - paddingRight, height - paddingBottom);
                ctx.stroke();

                // Barras horizontais com animação de entrada e hover
                dados.forEach((valor, i) => {
                    // Atraso escalonado para cada barra (efeito cascata)
                    const atraso = Math.max(0, progresso - (i * 0.1));
                    const barWidthAnimado = (valor / maxValue) * graphWidth * Math.min(atraso / 0.9, 1);
                    const x = paddingLeft;
                    let y = paddingTop + (i + 0.5) * barSpacing - barHeight / 2;
                    
                    // Efeito de hover - aumenta a barra
                    const isHovered = i === hoverIndex;
                    const hoverScale = isHovered ? 1.15 : 1;
                    const actualBarHeight = barHeight * hoverScale;
                    const yOffset = isHovered ? (barHeight - actualBarHeight) / 2 : 0;
                    y += yOffset;

                    // Sombra da barra (mais intensa no hover)
                    ctx.shadowColor = isHovered ? 'rgba(0, 0, 0, 0.5)' : 'rgba(0, 0, 0, 0.3)';
                    ctx.shadowBlur = isHovered ? 15 : 8;
                    ctx.shadowOffsetX = isHovered ? 3 : 2;
                    ctx.shadowOffsetY = isHovered ? 3 : 2;

                    // Gradiente nas barras (mais brilhante no hover)
                    const gradient = ctx.createLinearGradient(x, y, x, y + actualBarHeight);
                    if (isHovered) {
                        gradient.addColorStop(0, cores[i]);
                        gradient.addColorStop(0.3, cores[i] + 'ff');
                        gradient.addColorStop(0.7, cores[i] + 'ff');
                        gradient.addColorStop(1, cores[i]);
                    } else {
                        gradient.addColorStop(0, cores[i]);
                        gradient.addColorStop(0.5, cores[i] + 'dd');
                        gradient.addColorStop(1, cores[i]);
                    }
                    ctx.fillStyle = gradient;

                    // Barra com canto arredondado (usa largura animada)
                    ctx.beginPath();
                    ctx.roundRect(x, y, barWidthAnimado, actualBarHeight, [4, 4, 4, 4]);
                    ctx.fill();

                    // Borda brilhante no topo da barra (mais visível no hover)
                    ctx.strokeStyle = isHovered ? 'rgba(255, 255, 255, 0.4)' : 'rgba(255, 255, 255, 0.2)';
                    ctx.lineWidth = isHovered ? 2 : 1;
                    ctx.beginPath();
                    ctx.roundRect(x, y, barWidthAnimado, actualBarHeight, [4, 4, 4, 4]);
                    ctx.stroke();

                    // Limpar sombra para textos
                    ctx.shadowColor = 'transparent';

                    // Label à esquerda (maior no hover)
                    ctx.fillStyle = corTexto;
                    ctx.font = isHovered ? 'bold 16px Inter' : 'bold 14px Inter';
                    ctx.textAlign = 'right';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(labels[i], paddingLeft - 15, y + actualBarHeight / 2);

                    // Valor no final da barra com efeito (só mostra quando barra está visível)
                    if (barWidthAnimado > 20) {
                        ctx.fillStyle = isHovered ? '#fff' : cores[i];
                        ctx.font = isHovered ? 'bold 18px Inter' : 'bold 15px Inter';
                        ctx.textAlign = 'left';
                        ctx.fillText(valor.toString(), x + barWidthAnimado + 12, y + actualBarHeight / 2);
                    } else {
                        ctx.fillStyle = isHovered ? '#fff' : cores[i];
                        ctx.font = isHovered ? 'bold 16px Inter' : 'bold 14px Inter';
                        ctx.textAlign = 'left';
                        ctx.fillText(valor.toString(), x + barWidthAnimado + 5, y + actualBarHeight / 2);
                    }
                });
            }

            // Cor de texto/eixos dos gráficos de canvas: branco no tema escuro, azul-marinho no claro
            coresTextoGrafico() {
                const claro = document.body.classList.contains('theme-light');
                return {
                    corTexto: claro ? '#16293d' : '#ffffff',
                    corEixo: claro ? 'rgba(22, 41, 61, 0.35)' : 'rgba(255, 255, 255, 0.35)'
                };
            }

            desenharGraficoPizza(ctx, labels, dados, cores, width, height) {
                const canvas = ctx.canvas;
                
                // Armazena dados para uso no hover
                canvas._pieData = { labels, dados, cores, width, height };
                
                // Configura evento de hover se ainda não configurado
                if (!canvas._pieHoverConfigured) {
                    canvas._pieHoverConfigured = true;
                    canvas._pieHoverIndex = -1;
                    
                    canvas.addEventListener('mousemove', (e) => {
                        const rect = canvas.getBoundingClientRect();
                        const scaleX = canvas.width / rect.width;
                        const scaleY = canvas.height / rect.height;
                        const mouseX = (e.clientX - rect.left) * scaleX;
                        const mouseY = (e.clientY - rect.top) * scaleY;
                        
                        const data = canvas._pieData;
                        if (!data) return;
                        
                        const centerX = data.width / 2;
                        const centerY = data.height / 2;
                        const radius = Math.min(data.width, data.height) / 2 - 40;
                        
                        // Calcula distância e ângulo do mouse em relação ao centro
                        const dx = mouseX - centerX;
                        const dy = mouseY - centerY;
                        const distance = Math.sqrt(dx * dx + dy * dy);
                        
                        let newHoverIndex = -1;
                        
                        if (distance <= radius) {
                            let angle = Math.atan2(dy, dx);
                            // Ajusta para começar do topo (-PI/2)
                            angle = angle + Math.PI / 2;
                            if (angle < 0) angle += 2 * Math.PI;
                            
                            const total = data.dados.reduce((s, v) => s + v, 1);
                            let currentAngle = 0;
                            
                            for (let i = 0; i < data.dados.length; i++) {
                                const sliceAngle = (data.dados[i] / total) * 2 * Math.PI;
                                if (angle >= currentAngle && angle < currentAngle + sliceAngle) {
                                    newHoverIndex = i;
                                    break;
                                }
                                currentAngle += sliceAngle;
                            }
                        }
                        
                        if (newHoverIndex !== canvas._pieHoverIndex) {
                            canvas._pieHoverIndex = newHoverIndex;
                            canvas.style.cursor = newHoverIndex >= 0 ? 'pointer' : 'default';
                            app.redesenharGraficoPizza(canvas);
                        }
                    });
                    
                    canvas.addEventListener('mouseleave', () => {
                        canvas._pieHoverIndex = -1;
                        canvas.style.cursor = 'default';
                        app.redesenharGraficoPizza(canvas);
                    });
                }
                
                this.redesenharGraficoPizza(canvas);
            }
            
            // Redesenha gráfico de pizza (usado para hover)
            redesenharGraficoPizza(canvas) {
                const data = canvas._pieData;
                if (!data) return;
                
                const { labels, dados, cores, width, height } = data;
                const ctx = canvas.getContext('2d');
                const hoverIndex = canvas._pieHoverIndex ?? -1;
                
                ctx.clearRect(0, 0, width, height);

                const centerX = width / 2;
                const centerY = height / 2;
                const baseRadius = Math.min(width, height) / 2 - 40;
                const total = dados.reduce((s, v) => s + v, 1);

                // Detectar tema (texto branco no escuro, azul-marinho no claro)
                const { corTexto } = this.coresTextoGrafico();

                let currentAngle = -Math.PI / 2;

                dados.forEach((valor, i) => {
                    const sliceAngle = (valor / total) * 2 * Math.PI;
                    const isHovered = i === hoverIndex;
                    
                    // Efeito de hover - expande a fatia
                    const radius = isHovered ? baseRadius * 1.12 : baseRadius;
                    const offset = isHovered ? 8 : 0;
                    
                    // Calcula deslocamento para fora no hover
                    const midAngle = currentAngle + sliceAngle / 2;
                    const offsetX = isHovered ? Math.cos(midAngle) * offset : 0;
                    const offsetY = isHovered ? Math.sin(midAngle) * offset : 0;
                    
                    // Sombra para fatia em hover
                    if (isHovered) {
                        ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
                        ctx.shadowBlur = 15;
                        ctx.shadowOffsetX = 3;
                        ctx.shadowOffsetY = 3;
                    } else {
                        ctx.shadowColor = 'transparent';
                    }

                    // Desenhar fatia com gradiente
                    const gradient = ctx.createRadialGradient(
                        centerX + offsetX, centerY + offsetY, 0,
                        centerX + offsetX, centerY + offsetY, radius
                    );
                    if (isHovered) {
                        gradient.addColorStop(0, cores[i] + 'ff');
                        gradient.addColorStop(0.7, cores[i]);
                        gradient.addColorStop(1, cores[i] + 'cc');
                    } else {
                        gradient.addColorStop(0, cores[i] + 'dd');
                        gradient.addColorStop(1, cores[i]);
                    }
                    
                    ctx.fillStyle = gradient;
                    ctx.beginPath();
                    ctx.moveTo(centerX + offsetX, centerY + offsetY);
                    ctx.arc(centerX + offsetX, centerY + offsetY, radius, currentAngle, currentAngle + sliceAngle);
                    ctx.closePath();
                    ctx.fill();
                    
                    // Borda para fatia em hover
                    if (isHovered) {
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
                        ctx.lineWidth = 2;
                        ctx.stroke();
                    }
                    
                    ctx.shadowColor = 'transparent';

                    // Label (maior no hover)
                    const labelAngle = currentAngle + sliceAngle / 2;
                    const labelRadius = isHovered ? radius * 0.65 : baseRadius * 0.7;
                    const labelX = centerX + offsetX + Math.cos(labelAngle) * labelRadius;
                    const labelY = centerY + offsetY + Math.sin(labelAngle) * labelRadius;

                    // Número sobre a fatia colorida: branco com contorno escuro fino (legível nos dois temas)
                    ctx.fillStyle = '#ffffff';
                    ctx.font = isHovered ? 'bold 16px Inter' : 'bold 13px Inter';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.lineWidth = 3;
                    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
                    ctx.strokeText(valor.toString(), labelX, labelY);
                    ctx.fillText(valor.toString(), labelX, labelY);

                    currentAngle += sliceAngle;
                });

                // Legenda (na parte inferior esquerda)
                let legendY = height - 25;
                labels.forEach((label, i) => {
                    const isHovered = i === hoverIndex;
                    
                    ctx.fillStyle = cores[i];
                    ctx.fillRect(15, legendY - 8, isHovered ? 14 : 10, isHovered ? 14 : 10);
                    
                    if (isHovered) {
                        ctx.strokeStyle = '#fff';
                        ctx.lineWidth = 1;
                        ctx.strokeRect(15, legendY - 8, 14, 14);
                    }
                    
                    ctx.fillStyle = corTexto;
                    ctx.font = isHovered ? 'bold 14px Inter' : '13px Inter';
                    ctx.textAlign = 'left';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(label, 35, legendY);
                    legendY -= 20;
                });
            }

            obterEmojiPorIcone(nomeIcone) {
                const mapa = {
                    'bar-chart-3': '▲', 'hourglass': '▹', 'alert-circle': '⚠',
                    'award': '◆', 'clipboard-check': '✓', 'zap': '★',
                    'loader': '◉', 'check-circle': '✓', 'package': '▢',
                    'clock': '◉', 'briefcase': '▭', 'leaf': '✤',
                    'trending-up': '▲', 'settings': '⚙'
                };
                return mapa[nomeIcone] || '●';
            }

            // ====== REUNIÃO SEMANAL ======
            // Visão executiva pra reunião semanal: KPIs de estado atual (fotografia de agora,
            // independem do período) + entregas do período selecionado + visão por frente.
            // Nada de dado novo — tudo derivado de this.demandas. Ver contexto.md pra
            // detalhes do agrupamento de status e das decisões de período.
            renderizarReuniaoSemanal() {
                const container = document.getElementById('reuniaoContainer');
                if (!container) return;

                try {
                    const f = this.filtroReuniao;
                    const { inicio, fim } = intervaloDoPeriodo(f);

                    // Filtros de estado (frente/status/responsável/prioridade/sistema/tipo), sem período —
                    // usado só pra "Concluídas no período" (que filtra por dataConclusao, não dataAbertura;
                    // uma demanda concluída neste período pode ter sido aberta em qualquer período anterior).
                    const baseEstado = this.demandas.filter(d => {
                        const mFrente = !f.frente || (d.origem || '').trim() === f.frente;
                        const mStatus = !f.status || d.status === f.status;
                        const mResp = !f.responsavel || (d.responsavel || '').trim() === f.responsavel;
                        const mPrio = !f.prioridade || d.prioridade === f.prioridade;
                        const mSist = !f.sistema || (d.sistema || '').trim() === f.sistema;
                        const mTipo = !f.tipo || d.tipo === f.tipo;
                        return mFrente && mStatus && mResp && mPrio && mSist && mTipo;
                    });

                    // Mesmos filtros de estado + aberta dentro do período selecionado (dataAbertura) —
                    // base de KPIs/Visão por Frente, que agora seguem o período escolhido.
                    const baseFiltrada = baseEstado.filter(d => dataDentroDoPeriodo(d.dataAbertura, inicio, fim));

                    const total = baseFiltrada.length;
                    const emAndamento = baseFiltrada.filter(d => STATUS_GRUPO_ANDAMENTO.includes(d.status)).length;
                    const emTeste = baseFiltrada.filter(d => STATUS_GRUPO_TESTE.includes(d.status)).length;
                    const atrasadas = baseFiltrada.filter(d => d.status !== 'Concluído' && d.obterStatusSLA() === 'vencido').length;
                    const concluidasNoPeriodo = baseEstado.filter(d => d.status === 'Concluído' && dataDentroDoPeriodo(d.dataConclusao, inicio, fim)).length;

                    const rotulosPeriodo = { semana_anterior: 'Semana anterior', mes_atual: 'Mês atual' };
                    const fmtData = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
                    const rotuloPeriodo = `${rotulosPeriodo[f.periodo] || 'Semana anterior'} (${fmtData(inicio)} a ${fmtData(fim)})`;

                    // Visão por frente — agora segue o período selecionado (mesma base dos KPIs).
                    // frentesDemandas guarda as demandas de cada coluna (mesmo conjunto que soma o
                    // total da torre) pra alimentar o modal ao clicar numa torre, sem duplicar a
                    // lógica de filtro.
                    const frentes = {};
                    const frentesDemandas = {};
                    baseFiltrada.forEach(d => {
                        const nome = (d.origem || '').trim() || 'Outro';
                        if (!frentes[nome]) frentes[nome] = { total: 0, andamento: 0, teste: 0, concluida: 0, atrasada: 0 };
                        (frentesDemandas[nome] || (frentesDemandas[nome] = [])).push(d);
                        const fr = frentes[nome];
                        fr.total++;
                        if (d.status === 'Concluído') { fr.concluida++; return; }
                        if (STATUS_GRUPO_ANDAMENTO.includes(d.status)) fr.andamento++;
                        if (STATUS_GRUPO_TESTE.includes(d.status)) fr.teste++;
                        if (d.obterStatusSLA() === 'vencido') fr.atrasada++;
                    });
                    const frentesArr = Object.entries(frentes).sort((a, b) => b[1].total - a[1].total);
                    const maxFrenteTotal = Math.max(1, ...frentesArr.map(([, v]) => v.total));
                    this.reuniaoFrentesDemandas = frentesDemandas;

                    // KPIs extras, gráficos (frente de atuação e fluxo semanal) e "leitura do cenário"
                    // vêm de refino-ui.js, derivados só de baseFiltrada/baseEstado (nada é gravado).
                    const panorama = this.htmlPanoramaReuniao(baseFiltrada, baseEstado, {
                        dentroPeriodo: (s) => dataDentroDoPeriodo(s, inicio, fim),
                        rotuloCurto: rotulosPeriodo[f.periodo] || 'Semana anterior'
                    });

                    // Valores distintos já usados nos dados (frente/responsável/sistema são texto
                    // livre — sem lista fixa nem normalização, ver contexto.md)
                    const valoresDistintos = (campo) => [...new Set(this.demandas.map(d => (d[campo] || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

                    // Só semana anterior / mês (a pedido do usuário) — "semana atual" e "personalizado"
                    // foram removidos pra manter a tela sempre olhando pra um período fechado.
                    const opcoesPeriodo = [
                        { v: 'semana_anterior', l: 'Semana anterior' },
                        { v: 'mes_atual', l: 'Mês' }
                    ];
                    const htmlSelectPeriodo = () => {
                        const atual = opcoesPeriodo.find(o => o.v === f.periodo) || opcoesPeriodo[0];
                        const botoes = opcoesPeriodo.map(o => `<button type="button" class="custom-select-option${o.v === atual.v ? ' active' : ''}" data-value="${o.v}">${o.l}</button>`).join('');
                        return `<div class="custom-select" data-reu-filter="periodo">
                            <button class="custom-select-trigger" type="button"><span>${atual.l}</span><span class="custom-select-icon">▼</span></button>
                            <div class="custom-select-menu">${botoes}</div>
                            <input type="hidden" value="${atual.v}">
                        </div>`;
                    };
                    const htmlSelect = (chave, labelTodos, valores) => {
                        const valorAtual = f[chave] || '';
                        const labelAtual = valorAtual ? escapeHtml(valorAtual) : labelTodos;
                        const itens = [{ v: '', l: labelTodos }, ...valores.map(v => ({ v, l: v }))];
                        const botoes = itens.map(it => `<button type="button" class="custom-select-option${it.v === valorAtual ? ' active' : ''}" data-value="${escapeHtml(it.v)}">${escapeHtml(it.l)}</button>`).join('');
                        return `<div class="custom-select" data-reu-filter="${chave}">
                            <button class="custom-select-trigger" type="button"><span>${labelAtual}</span><span class="custom-select-icon">▼</span></button>
                            <div class="custom-select-menu">${botoes}</div>
                            <input type="hidden" value="${escapeHtml(valorAtual)}">
                        </div>`;
                    };

                    // Filtros minimalistas: período em pílulas + botão "Filtros" que abre o painel com os
                    // demais; filtros ativos viram chips removíveis na própria linha.
                    const rotulosFiltro = { frente: 'Frente', status: 'Status', responsavel: 'Responsável', prioridade: 'Prioridade', sistema: 'Sistema', tipo: 'Tipo' };
                    const filtrosAtivos = Object.keys(rotulosFiltro).filter(k => f[k]);
                    const filtrosAbertos = !!this.reuniaoFiltrosAbertos;
                    const htmlPeriodoSeg = opcoesPeriodo.map(o =>
                        `<button type="button" class="reu-seg-btn${o.v === f.periodo ? ' ativo' : ''}" data-reu-periodo="${o.v}">${o.l}</button>`).join('');
                    const htmlChips = filtrosAtivos.map(k =>
                        `<button type="button" class="reu-chip" data-reu-limpar="${k}" title="Remover filtro">${rotulosFiltro[k]}: ${escapeHtml(f[k])} <span aria-hidden="true">&times;</span></button>`).join('');

                    // Pontos automáticos da reunião: o que está em teste/validação (estado atual) e o que foi
                    // concluído no período já entram sozinhos — vêm dos dados, não são gravados.
                    const porNumero = (a, b) => String(a.numero).localeCompare(String(b.numero), 'pt-BR', { numeric: true });
                    const pontosTeste = baseEstado.filter(d => STATUS_GRUPO_TESTE.includes(d.status)).sort(porNumero);
                    const pontosConcluidos = baseEstado.filter(d => d.status === 'Concluído' && dataDentroDoPeriodo(d.dataConclusao, inicio, fim)).sort(porNumero);
                    const htmlPontoAuto = (d, classe, icone) => `
                        <li class="reu-ponto-item reu-ponto-auto ${classe}" data-numero="${escapeHtml(d.numero)}" onclick="app.editarDemanda(this.dataset.numero)" title="Abrir demanda">
                            <span class="reu-ponto-ico" aria-hidden="true">${icone}</span>
                            <span class="reu-ponto-texto"><b>${escapeHtml(d.numero)}</b> ${escapeHtml(d.titulo)}<small>${escapeHtml(d.status)}${d.origem ? ' · ' + escapeHtml(d.origem) : ''}</small></span>
                        </li>`;

                    container.innerHTML = `
                        <style>
                            .reu { display: grid; gap: 1.5rem; }
                            /* A barra tem 7 filtros (mais que os 5 da aba Demandas) e quebra linha em
                               telas menores — sem isto, um dropdown aberto fica coberto pelo filtro da
                               linha seguinte, porque style.css dá o mesmo z-index pra todo .custom-select
                               independente de estar aberto ou fechado. */
                            .reu .custom-select.open { z-index: 60; }
                            .reu-head h2 { font-size: 1.35rem; font-weight: 700; letter-spacing: -0.02em; margin-bottom: 0.2rem; }
                            .reu-head p { color: var(--text-tertiary); font-size: 0.85rem; }
                            /* Filtros minimalistas */
                            .reu-filtros { position: relative; z-index: 30; display: grid; gap: 0.6rem; }
                            .reu-filtros-linha { display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem; }
                            .reu-seg { display: inline-flex; padding: 3px; border-radius: 999px; background: rgba(148,163,184,0.16); border: 1px solid var(--glass-border); }
                            .reu-seg-btn { border: 0; background: transparent; color: var(--text-secondary); font: inherit; font-size: 0.8rem; font-weight: 700; padding: 0.4rem 0.95rem; border-radius: 999px; cursor: pointer; transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease; }
                            .reu-seg-btn.ativo { background: linear-gradient(135deg, #005a9c, #00a9dc); color: #fff; box-shadow: 0 4px 12px rgba(0,90,156,0.35); }
                            .reu-filtros-toggle { display: inline-flex; align-items: center; gap: 0.4rem; border: 1px solid var(--glass-border); background: rgba(148,163,184,0.12); color: var(--text-secondary); font: inherit; font-size: 0.8rem; font-weight: 700; padding: 0.4rem 0.85rem; border-radius: 999px; cursor: pointer; }
                            .reu-filtros-toggle:hover, .reu-filtros-toggle[aria-expanded="true"] { background: rgba(0,169,220,0.16); color: var(--text-primary); }
                            .reu-filtros-toggle b { min-width: 1.25rem; height: 1.25rem; display: inline-flex; align-items: center; justify-content: center; border-radius: 999px; background: #00a9dc; color: #fff; font-size: 0.7rem; }
                            .reu-filtros-toggle .reu-seta { font-size: 0.6rem; transition: transform 0.2s ease; }
                            .reu-filtros-toggle[aria-expanded="true"] .reu-seta { transform: rotate(180deg); }
                            .reu-chip { display: inline-flex; align-items: center; gap: 0.35rem; border: 1px solid rgba(0,169,220,0.4); background: rgba(0,169,220,0.14); color: var(--text-primary); font: inherit; font-size: 0.75rem; font-weight: 600; padding: 0.3rem 0.65rem; border-radius: 999px; cursor: pointer; }
                            .reu-chip:hover { background: rgba(220,38,38,0.14); border-color: rgba(220,38,38,0.4); }
                            .reu-limpar { border: 0; background: transparent; color: var(--text-tertiary); font: inherit; font-size: 0.75rem; font-weight: 700; text-decoration: underline; cursor: pointer; padding: 0.3rem 0.4rem; }
                            .reu-filtros-painel { display: none; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 0.6rem; padding: 0.7rem; border-radius: 18px; background: var(--glass); border: 1px solid var(--glass-border); -webkit-backdrop-filter: blur(22px) saturate(190%); backdrop-filter: blur(22px) saturate(190%); }
                            .reu-filtros.aberto .reu-filtros-painel { display: grid; }
                            /* Pontos automáticos (teste = azul, concluídos = verde preenchido) */
                            .reu-pontos-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.4rem; align-items: start; }
                            .reu-pontos-col { min-width: 0; }
                            .reu-pontos-sub { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; margin-bottom: 0.7rem; font-size: 0.74rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--text-tertiary); }
                            .reu-pontos-sub b { min-width: 1.5rem; text-align: center; padding: 0.05rem 0.45rem; border-radius: 999px; background: rgba(148,163,184,0.2); color: var(--text-secondary); font-size: 0.72rem; }
                            .reu-ponto-auto { cursor: pointer; align-items: flex-start; transition: transform 0.15s ease, background 0.15s ease; }
                            .reu-ponto-auto:hover { transform: translateY(-1px); background: rgba(0,169,220,0.12); }
                            .reu-ponto-ico { flex-shrink: 0; width: 1.5rem; height: 1.5rem; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; font-size: 0.8rem; font-weight: 800; }
                            .reu-ponto-auto.teste .reu-ponto-ico { background: rgba(29,78,216,0.18); color: #3b82f6; }
                            .reu-ponto-auto.feito .reu-ponto-ico { background: #16a34a; color: #fff; box-shadow: 0 3px 8px rgba(22,163,74,0.4); }
                            .reu-ponto-auto.feito .reu-ponto-texto { color: var(--text-tertiary); }
                            .reu-ponto-auto .reu-ponto-texto { font-size: 0.9rem; }
                            .reu-ponto-auto .reu-ponto-texto small { display: block; margin-top: 0.15rem; font-size: 0.72rem; color: var(--text-tertiary); }
                            .reu-ponto-auto .reu-ponto-texto b { font-variant-numeric: tabular-nums; margin-right: 0.25rem; color: var(--text-primary); }
                            .reu-pontos-vazio { padding: 1rem; text-align: center; font-size: 0.8rem; color: var(--text-tertiary); border: 1.5px dashed var(--glass-border); border-radius: 12px; }
                            @media (max-width: 1100px) { .reu-pontos-grid { grid-template-columns: minmax(0, 1fr); } }
                            .reu-kpis { display: grid; grid-template-columns: repeat(5, 1fr); gap: 1rem; }
                            .reu-kpi { background: var(--glass); border: 1px solid var(--glass-border); border-radius: 16px; padding: 1.1rem 1.2rem; border-left: 4px solid var(--kc, #3b82f6); }
                            .reu-kpi.clickable { cursor: pointer; transition: transform 0.15s ease, background 0.15s ease; }
                            .reu-kpi.clickable:hover { transform: translateY(-2px); background: rgba(148,163,184,0.08); }
                            .reu-kpi .v { font-size: 2rem; font-weight: 700; line-height: 1; color: var(--kc); font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
                            .reu-kpi .l { font-size: 0.78rem; color: var(--text-secondary); margin-top: 0.35rem; font-weight: 500; }
                            .reu-kpi .s { font-size: 0.7rem; color: var(--text-tertiary); margin-top: 0.1rem; }
                            .reu-panel { background: var(--glass); border: 1px solid var(--glass-border); border-radius: 16px; padding: 1.3rem; }
                            .reu-panel-title { font-size: 0.95rem; font-weight: 600; margin-bottom: 1rem; }
                            /* Badge na coluna 1, barra + estatísticas empilhadas na coluna 2 — evita
                               que os 5 números da coluna de estatísticas fiquem espremidos ao lado da
                               barra (já aconteceu com 3 colunas lado a lado: número invadia a barra). */
                            .reu-empty { padding: 2rem; text-align: center; color: var(--text-tertiary); }
                            /* Divide a tela entre a Visão por Frente (torres) e o bloco de pontos da
                               reunião — colapsa pra 1 coluna em telas menores. */
                            .reu-split { display: block; }
                            /* Torres (gráfico de colunas empilhadas) — a barra fica numa zona de altura
                               fixa (.reu-torre-barwrap) pra que o rótulo/frente de todas as colunas
                               alinhe na mesma linha, mesmo com alturas de torre diferentes. */
                            .reu-torres { display: flex; align-items: flex-start; gap: 1.25rem; overflow-x: auto; padding-bottom: 0.25rem; }
                            .reu-torre-col { flex: 1; min-width: 76px; max-width: 130px; display: flex; flex-direction: column; align-items: center; cursor: pointer; transition: transform 0.15s ease; }
                            .reu-torre-col:hover { transform: translateY(-2px); }
                            .reu-torre-col:hover .reu-torre-bar { box-shadow: 0 0 0 1px var(--glass-border) inset, 0 0 14px rgba(139,92,246,0.4); }
                            .reu-torre-barwrap { height: 180px; width: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; }
                            .reu-torre-valor { font-size: 0.85rem; font-weight: 700; color: var(--text-primary); margin-bottom: 0.35rem; font-variant-numeric: tabular-nums; }
                            .reu-torre-bar { width: 100%; max-width: 58px; border-radius: 8px 8px 3px 3px; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 0 0 1px var(--glass-border) inset; }
                            .reu-torre-label { margin-top: 0.7rem; }
                            .reu-torre-atraso { margin-top: 0.3rem; font-size: 0.68rem; color: #ef4444; font-weight: 600; min-height: 1em; }
                            .reu-torres-legenda { display: flex; gap: 1.2rem; flex-wrap: wrap; margin-top: 1.2rem; padding-top: 1rem; border-top: 1px solid var(--glass-border); font-size: 0.72rem; color: var(--text-tertiary); }
                            .reu-torres-legenda span { display: inline-flex; align-items: center; gap: 0.4rem; }
                            .reu-torres-legenda i { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
                            .reu-insights { display: flex; flex-direction: column; gap: 0.6rem; }
                            .reu-insight { display: flex; align-items: flex-start; gap: 0.6rem; padding: 0.6rem 0.75rem; border-radius: 10px; background: rgba(148,163,184,0.06); font-size: 0.85rem; color: var(--text-secondary); line-height: 1.4; }
                            .reu-insight span { flex-shrink: 0; }
                            /* Pontos para a reunião — lista curta em tópicos, ao lado da Visão por
                               Frente (.reu-split). Só localStorage, sem sincronizar com Supabase. */
                            .reu-pontos { display: flex; flex-direction: column; min-height: 320px; padding: 1.6rem; }
                            .reu-pontos .reu-panel-title { font-size: 1.15rem; }
                            .reu-pontos-form { display: flex; gap: 0.75rem; margin-bottom: 1.25rem; }
                            .reu-pontos-form input { flex: 1; font-size: 1rem; padding: 0.8rem 1rem; }
                            .reu-pontos-lista { display: flex; flex-direction: column; gap: 0.65rem; list-style: none; margin: 0; padding: 0; max-height: 60vh; overflow-y: auto; }
                            .reu-ponto-item { display: flex; align-items: flex-start; gap: 0.8rem; padding: 0.85rem 1rem; border-radius: 12px; background: rgba(148,163,184,0.06); font-size: 1rem; color: var(--text-secondary); line-height: 1.5; }
                            .reu-ponto-num { flex-shrink: 0; font-weight: 700; color: var(--text-tertiary); font-variant-numeric: tabular-nums; }
                            .reu-ponto-texto { flex: 1; word-break: break-word; white-space: pre-wrap; }
                            .reu-ponto-remover { flex-shrink: 0; background: none; border: none; color: var(--text-tertiary); font-size: 1.1rem; line-height: 1; cursor: pointer; padding: 0 0.15rem; transition: color 0.15s ease; }
                            .reu-ponto-remover:hover { color: #ef4444; }
                            @media (max-width: 1100px) { .reu-kpis { grid-template-columns: repeat(2, 1fr); } }
                        </style>

                        <div class="reu">
                            <div class="reu-head">
                                <h2>Reunião Semanal</h2>
                                <p>${escapeHtml(rotuloPeriodo)} · ${total} demanda(s) no filtro atual</p>
                            </div>

                            <div class="reu-filtros${filtrosAbertos ? ' aberto' : ''}">
                                <div class="reu-filtros-linha">
                                    <div class="reu-seg" role="group" aria-label="Período">${htmlPeriodoSeg}</div>
                                    <button type="button" class="reu-filtros-toggle" data-reu-toggle aria-expanded="${filtrosAbertos}">
                                        Filtros${filtrosAtivos.length ? ` <b>${filtrosAtivos.length}</b>` : ''} <span class="reu-seta" aria-hidden="true">▼</span>
                                    </button>
                                    ${htmlChips}
                                    ${filtrosAtivos.length ? '<button type="button" class="reu-limpar" data-reu-limpar-tudo>Limpar</button>' : ''}
                                </div>
                                <div class="reu-filtros-painel">
                                    ${htmlSelect('frente', 'Todas as Frentes', valoresDistintos('origem'))}
                                    ${htmlSelect('status', 'Todos os Status', STATUS)}
                                    ${htmlSelect('responsavel', 'Todos os Responsáveis', valoresDistintos('responsavel'))}
                                    ${htmlSelect('prioridade', 'Todas as Prioridades', PRIORIDADES)}
                                    ${htmlSelect('sistema', 'Todos os Sistemas', valoresDistintos('sistema'))}
                                    ${htmlSelect('tipo', 'Todos os Tipos', TIPOS)}
                                </div>
                            </div>

                            <div class="reu-kpis">
                                <div class="reu-kpi" style="--kc:#8b5cf6;">
                                    <div class="v">${total}</div>
                                    <div class="l">Total de demandas</div>
                                    <div class="s">no filtro atual</div>
                                </div>
                                <div class="reu-kpi clickable" style="--kc:#3b82f6;" onclick="app.filtrarPorGrupoStatus('andamento')">
                                    <div class="v">${emAndamento}</div>
                                    <div class="l">Em andamento</div>
                                    <div class="s">clique para ver a lista</div>
                                </div>
                                <div class="reu-kpi clickable" style="--kc:#1d4ed8;" onclick="app.filtrarPorGrupoStatus('teste')">
                                    <div class="v">${emTeste}</div>
                                    <div class="l">Em teste/validação</div>
                                    <div class="s">clique para ver a lista</div>
                                </div>
                                <div class="reu-kpi clickable" style="--kc:#16a34a;" onclick="app.filtrarPorStatus('Concluído')">
                                    <div class="v">${concluidasNoPeriodo}</div>
                                    <div class="l">Concluídas no período</div>
                                    <div class="s">${escapeHtml(rotulosPeriodo[f.periodo] || 'Semana anterior')}</div>
                                </div>
                                <div class="reu-kpi clickable" style="--kc:#dc2626;" onclick="app.filtrarPorSLA('vencido')">
                                    <div class="v">${atrasadas}</div>
                                    <div class="l">Atrasadas</div>
                                    <div class="s">vencimento passado, não concluídas</div>
                                </div>
                            </div>

                            ${panorama.kpis}
                            ${panorama.graficos}

                            <div class="reu-split">
                                <div class="reu-panel reu-pontos">
                                    <div class="reu-panel-title">Pontos para a Reunião</div>
                                    <div class="reu-pontos-grid">
                                        <div class="reu-pontos-col">
                                            <div class="reu-pontos-sub"><span>Em teste / validação</span><b>${pontosTeste.length}</b></div>
                                            ${pontosTeste.length
                                                ? `<ul class="reu-pontos-lista">${pontosTeste.map(d => htmlPontoAuto(d, 'teste', '◐')).join('')}</ul>`
                                                : '<div class="reu-pontos-vazio">Nenhuma demanda em teste.</div>'}
                                        </div>
                                        <div class="reu-pontos-col">
                                            <div class="reu-pontos-sub"><span>Concluídas no período</span><b>${pontosConcluidos.length}</b></div>
                                            ${pontosConcluidos.length
                                                ? `<ul class="reu-pontos-lista">${pontosConcluidos.map(d => htmlPontoAuto(d, 'feito', '✓')).join('')}</ul>`
                                                : '<div class="reu-pontos-vazio">Nenhuma conclusão no período.</div>'}
                                        </div>
                                        <div class="reu-pontos-col">
                                            <div class="reu-pontos-sub"><span>Anotações</span><b>${this.pontosReuniao.length}</b></div>
                                            <form class="reu-pontos-form" onsubmit="app.submeterPontoReuniao(event)">
                                                <input type="text" id="inputNovoPontoReuniao" class="form-input" placeholder="Adicionar ponto..." maxlength="300" autocomplete="off">
                                                <button type="submit" class="btn btn-neon-green btn-sm">Adicionar</button>
                                            </form>
                                            ${this.pontosReuniao.length ? `
                                                <ul class="reu-pontos-lista">
                                                    ${this.pontosReuniao.map((p, i) => `
                                                        <li class="reu-ponto-item">
                                                            <span class="reu-ponto-num">${i + 1}.</span>
                                                            <span class="reu-ponto-texto">${escapeHtml(p.texto)}</span>
                                                            <button type="button" class="reu-ponto-remover" onclick="app.removerPontoReuniao(${p.id})" title="Remover">&times;</button>
                                                        </li>
                                                    `).join('')}
                                                </ul>
                                            ` : '<div class="reu-pontos-vazio">Nenhum ponto adicionado ainda.</div>'}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div class="reu-panel">
                                <div class="reu-panel-title">Insights</div>
                                ${panorama.leitura}
                            </div>
                        </div>
                    `;

                    this.wireFiltrosReuniao(container);
                    setTimeout(() => { if (typeof lucide !== 'undefined') lucide.createIcons(); }, 50);
                } catch (err) {
                    console.error('Erro ao renderizar Reunião Semanal:', err);
                    container.innerHTML = '<div style="padding: 2rem; text-align: center; color: var(--text-secondary);">Erro ao carregar Reunião Semanal</div>';
                }
            }

            // Liga os dropdowns .custom-select[data-reu-filter] da Reunião Semanal — recriados a
            // cada render, então são religados aqui (não reaproveita inicializarCustomSelects()
            // pra não duplicar listener nos dropdowns globais da aba Demandas, que continuam no
            // DOM mesmo com a aba escondida). O "fechar ao clicar fora" já é coberto pelo
            // listener global de .custom-select cadastrado em inicializarCustomSelects().
            wireFiltrosReuniao(container) {
                // Período (pílulas), botão Filtros (abre/fecha o painel) e chips de filtros ativos
                container.querySelectorAll('[data-reu-periodo]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        this.filtroReuniao.periodo = btn.dataset.reuPeriodo;
                        this.renderizarReuniaoSemanal();
                    });
                });
                container.querySelector('[data-reu-toggle]')?.addEventListener('click', () => {
                    this.reuniaoFiltrosAbertos = !this.reuniaoFiltrosAbertos;
                    this.renderizarReuniaoSemanal();
                });
                container.querySelectorAll('[data-reu-limpar]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        this.filtroReuniao[btn.dataset.reuLimpar] = '';
                        this.renderizarReuniaoSemanal();
                    });
                });
                container.querySelector('[data-reu-limpar-tudo]')?.addEventListener('click', () => {
                    ['frente', 'status', 'responsavel', 'prioridade', 'sistema', 'tipo'].forEach(k => { this.filtroReuniao[k] = ''; });
                    this.renderizarReuniaoSemanal();
                });

                container.querySelectorAll('.custom-select[data-reu-filter]').forEach(select => {
                    const chave = select.dataset.reuFilter;
                    const trigger = select.querySelector('.custom-select-trigger');

                    trigger.addEventListener('click', () => {
                        container.querySelectorAll('.custom-select').forEach(s => { if (s !== select) s.classList.remove('open'); });
                        select.classList.toggle('open');
                    });

                    select.querySelectorAll('.custom-select-option').forEach(option => {
                        option.addEventListener('click', () => {
                            this.filtroReuniao[chave] = option.dataset.value;
                            this.renderizarReuniaoSemanal();
                        });
                    });
                });
            }

            // Drill-down da Reunião Semanal: "Em andamento"/"Em teste/validação" cobrem vários
            // status ao mesmo tempo — não dá pra usar o dropdown de Status (valor único) da aba
            // Demandas, por isso o grupo fica num estado à parte (this.filtroGrupoStatus),
            // consumido por filtrarDemandas(). `grupo` é 'andamento' ou 'teste'.
            filtrarPorGrupoStatus(grupo) {
                const mapa = {
                    andamento: { lista: STATUS_GRUPO_ANDAMENTO, rotulo: 'Em andamento' },
                    teste: { lista: STATUS_GRUPO_TESTE, rotulo: 'Em teste/validação' }
                };
                const cfg = mapa[grupo];
                if (!cfg) return;

                this.ativarAbaSemResetarFiltros('demandas');
                this.filtroGrupoStatus = cfg.lista;

                // O dropdown de Status único fica em "Todos" pra não conflitar visualmente com o grupo
                const hiddenStatus = document.getElementById('filterStatus');
                if (hiddenStatus) hiddenStatus.value = '';
                const selectStatus = document.querySelector('.custom-select[data-filter="status"]');
                if (selectStatus) {
                    const label = selectStatus.querySelector('.custom-select-trigger span:first-child');
                    if (label) label.textContent = 'Todos os Status';
                    selectStatus.querySelectorAll('.custom-select-option').forEach(opt => opt.classList.toggle('active', opt.dataset.value === ''));
                }

                this.filtrarDemandas();
                this.mostrarToast(`📋 ${cfg.rotulo}`);
            }

            // Drill-down do KPI "Atrasadas" da Reunião Semanal — reaproveita o dropdown de SLA
            // que já existe na aba Demandas (#filterSLA), não precisa de estado novo.
            filtrarPorSLA(valor) {
                this.ativarAbaSemResetarFiltros('demandas');
                this.filtroGrupoStatus = null;

                const hidden = document.getElementById('filterSLA');
                if (hidden) hidden.value = valor;
                const select = document.querySelector('.custom-select[data-filter="sla"]');
                if (select) {
                    const opt = select.querySelector(`.custom-select-option[data-value="${valor}"]`);
                    const label = select.querySelector('.custom-select-trigger span:first-child');
                    if (label && opt) label.textContent = opt.textContent;
                    select.querySelectorAll('.custom-select-option').forEach(o => o.classList.toggle('active', o.dataset.value === valor));
                }

                this.filtrarDemandas();
            }

            // ===== PONTOS PARA A REUNIÃO =====
            // Lista curta de tópicos anotados na Reunião Semanal (ao lado da Visão por Frente),
            // só pra apoiar a apresentação — não é uma demanda, não vai pro Supabase, fica só no
            // localStorage deste navegador.
            submeterPontoReuniao(e) {
                e.preventDefault();
                const input = document.getElementById('inputNovoPontoReuniao');
                this.adicionarPontoReuniao(input ? input.value : '');
            }

            adicionarPontoReuniao(texto) {
                const t = (texto || '').trim();
                if (!t) return;
                this.pontosReuniao.push({ id: Date.now(), texto: t });
                localStorage.setItem('cockpit_pontos_reuniao', JSON.stringify(this.pontosReuniao));
                this.renderizarReuniaoSemanal();
                document.getElementById('inputNovoPontoReuniao')?.focus();
            }

            removerPontoReuniao(id) {
                this.pontosReuniao = this.pontosReuniao.filter(p => p.id !== id);
                localStorage.setItem('cockpit_pontos_reuniao', JSON.stringify(this.pontosReuniao));
                this.renderizarReuniaoSemanal();
            }

            // ===== MODAL DE DEMANDAS DA TORRE =====
            // Clique numa torre da Visão por Frente abre as demandas que compõem exatamente
            // aquela coluna (this.reuniaoFrentesDemandas, calculado no último render de
            // renderizarReuniaoSemanal — mesmo conjunto que soma o total da torre, sem duplicar
            // a lógica de filtro/período aqui).
            abrirModalTorreDemandas(nome) {
                const lista = this.reuniaoFrentesDemandas[nome] || [];
                const modal = document.getElementById('modalTorreDemandas');
                const titulo = document.getElementById('modalTorreDemandasTitulo');
                const corpo = document.getElementById('modalTorreDemandasCorpo');
                if (!modal || !titulo || !corpo) return;

                titulo.innerHTML = `${getBadgeFrente(nome)} <span style="font-weight: 400; color: var(--text-tertiary); font-size: 0.9rem;">${lista.length} demanda${lista.length !== 1 ? 's' : ''} no filtro atual</span>`;

                const ordenadas = [...lista].sort((a, b) => (a.status === 'Concluído') - (b.status === 'Concluído') || normalizarTexto(a.titulo).localeCompare(normalizarTexto(b.titulo)));
                corpo.innerHTML = ordenadas.length ? ordenadas.map(d => {
                    const isConcluido = d.status === 'Concluído';
                    const vencido = !isConcluido && d.obterStatusSLA() === 'vencido';
                    const corTexto = isConcluido ? 'color:#10b981;text-shadow:0 0 8px rgba(16,185,129,0.5);' : '';
                    return `<div class="modal-torre-item" onclick="app.abrirDemandaDaTorre('${escapeAttrJs(d.numero)}')">
                        <div class="modal-torre-item-topo">
                            <span class="modal-torre-item-numero" style="${corTexto}">${escapeHtml(d.numero)}</span>
                            ${templateBadgePrioridade(d.prioridade)}
                        </div>
                        <div class="modal-torre-item-titulo" style="${corTexto}">${escapeHtml(d.titulo)}</div>
                        <div class="modal-torre-item-rodape">
                            <span class="modal-torre-item-status${vencido ? ' vencido' : ''}">${escapeHtml(d.status)}</span>
                            ${d.responsavel ? `<span class="modal-torre-item-resp">${escapeHtml(d.responsavel)}</span>` : ''}
                        </div>
                    </div>`;
                }).join('') : '<div class="reu-empty">Nenhuma demanda nesta frente para o filtro atual.</div>';

                modal.classList.add('active');
            }

            fecharModalTorreDemandas() {
                document.getElementById('modalTorreDemandas')?.classList.remove('active');
            }

            // Item clicado dentro do modal da torre: fecha o modal e abre a demanda pra
            // edição/consulta, reaproveitando editarDemanda() (não depende da aba Demandas
            // estar ativa).
            abrirDemandaDaTorre(numero) {
                this.fecharModalTorreDemandas();
                this.editarDemanda(numero);
            }

            // Insights = análise de gestão (não repete o Dashboard). Combina um bloco
            // OPERACIONAL (o que agir agora: SLA, envelhecimento, gargalos) com um bloco
            // GERENCIAL (tendência/saúde: throughput, tempo médio, saúde por frente).
            // Todos os números saem dos campos reais das demandas (sem histórico de
            // transição de status, então "idade" = tempo desde a abertura).
            renderizarInsights() {
                const container = document.getElementById('insightsContainer');
                if (!container) return;

                try {
                    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
                    const MS_DIA = 86400000;
                    const parseData = (s) => { if (!s) return null; const d = new Date(s); return isNaN(d) ? null : d; };
                    const diasDe = (s) => { const d = parseData(s); return d === null ? null : Math.floor((hoje - d) / MS_DIA); };
                    const slaDe = (d) => d.obterStatusSLA ? d.obterStatusSLA() : 'dentro';
                    const idade = (d) => { const x = diasDe(d.dataAbertura); return x === null ? 0 : Math.max(0, x); };
                    const fmtIdade = (n) => n >= 365 ? `${Math.floor(n / 365)}a` : n >= 30 ? `${Math.floor(n / 30)}m` : `${n}d`;

                    // ===== Conjuntos base =====
                    const total = this.demandas.length;
                    const concluidas = this.demandas.filter(d => d.status === 'Concluído');
                    const abertas = this.demandas.filter(d => d.status !== 'Concluído');

                    // ===== SLA (operacional) =====
                    const comPrazo = abertas.filter(d => d.vencimento);
                    const vencidas = abertas.filter(d => slaDe(d) === 'vencido');
                    const vencendo = abertas.filter(d => ['hoje', 'amanha', 'vencendo'].includes(slaDe(d)));
                    const noPrazo = comPrazo.filter(d => slaDe(d) === 'dentro');
                    const semPrazo = abertas.filter(d => !d.vencimento);
                    const pctNoPrazo = comPrazo.length ? Math.round(noPrazo.length / comPrazo.length * 100) : 100;

                    // ===== Envelhecimento (aging) das abertas =====
                    const faixas = [
                        { rot: '0–7 dias', min: 0, max: 7, cor: '#10b981', qtd: 0 },
                        { rot: '8–30 dias', min: 8, max: 30, cor: '#3b82f6', qtd: 0 },
                        { rot: '31–90 dias', min: 31, max: 90, cor: '#f59e0b', qtd: 0 },
                        { rot: '+90 dias', min: 91, max: Infinity, cor: '#ef4444', qtd: 0 }
                    ];
                    abertas.forEach(d => { const i = idade(d); const f = faixas.find(f => i >= f.min && i <= f.max); if (f) f.qtd++; });
                    const maxFaixa = Math.max(1, ...faixas.map(f => f.qtd));

                    // Paradas há mais tempo (abertas mais antigas)
                    const maisAntigas = abertas.map(d => ({ d, i: idade(d) })).sort((a, b) => b.i - a.i).slice(0, 6);

                    // Agir agora: abertas Crítica/Alta vencidas ou vencendo, priorizadas
                    const pesoPrio = { 'Crítica': 0, 'Alta': 1, 'Média': 2, 'Baixa': 3 };
                    const agirAgora = abertas
                        .filter(d => ['Crítica', 'Alta'].includes(d.prioridade) && ['vencido', 'hoje', 'amanha', 'vencendo'].includes(slaDe(d)))
                        .sort((a, b) => (pesoPrio[a.prioridade] ?? 9) - (pesoPrio[b.prioridade] ?? 9) || ((a.obterSLARestante?.() ?? 999) - (b.obterSLARestante?.() ?? 999)))
                        .slice(0, 6);

                    // ===== Gerencial =====
                    const em30d = (s) => { const x = diasDe(s); return x !== null && x >= 0 && x <= 30; };
                    const novas30 = this.demandas.filter(d => em30d(d.dataAbertura)).length;
                    const concl30 = concluidas.filter(d => em30d(d.dataConclusao)).length;
                    const saldo30 = novas30 - concl30;

                    const duracoes = concluidas.map(d => {
                        const a = parseData(d.dataAbertura), c = parseData(d.dataConclusao);
                        return (a && c && c >= a) ? Math.round((c - a) / MS_DIA) : null;
                    }).filter(x => x !== null);
                    const tempoMedio = duracoes.length ? Math.round(duracoes.reduce((s, x) => s + x, 0) / duracoes.length) : null;
                    const pctConcluidas = total ? Math.round(concluidas.length / total * 100) : 0;

                    // Health score explicável: 60% aderência a SLA + 40% ausência de envelhecimento
                    const semEnvelhecimento = abertas.length ? Math.round(abertas.filter(d => idade(d) <= 30).length / abertas.length * 100) : 100;
                    const healthScore = Math.round(pctNoPrazo * 0.6 + semEnvelhecimento * 0.4);
                    const healthCor = healthScore >= 80 ? '#10b981' : healthScore >= 50 ? '#f59e0b' : '#ef4444';
                    const healthStatus = healthScore >= 80 ? 'Saudável' : healthScore >= 50 ? 'Atenção' : 'Crítico';

                    // Saúde por frente
                    const frentes = {};
                    this.demandas.forEach(d => {
                        const f = d.origem || 'Outro';
                        if (!frentes[f]) frentes[f] = { abertas: 0, vencidas: 0, comPrazo: 0, noPrazo: 0, somaProg: 0 };
                        const fr = frentes[f];
                        if (d.status !== 'Concluído') {
                            fr.abertas++; fr.somaProg += Number(d.progresso) || 0;
                            if (d.vencimento) { fr.comPrazo++; if (slaDe(d) === 'vencido') fr.vencidas++; else if (slaDe(d) === 'dentro') fr.noPrazo++; }
                        }
                    });
                    const frentesArr = Object.entries(frentes).filter(([, v]) => v.abertas > 0).sort((a, b) => b[1].abertas - a[1].abertas);

                    const abrir = (numero) => `onclick="app.editarDemanda('${escapeAttrJs(numero)}')"`;

                    container.innerHTML = `
                        <style>
                            .ins { display: grid; gap: 1.5rem; }
                            .ins-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 1rem; }
                            .ins-head h2 { font-size: 1.35rem; font-weight: 700; letter-spacing: -0.02em; }
                            .ins-head p { color: var(--text-tertiary); font-size: 0.85rem; margin-top: 0.15rem; }
                            .ins-health { display: flex; align-items: center; gap: 1rem; padding: 0.8rem 1.4rem; border-radius: 16px;
                                background: linear-gradient(135deg, ${healthCor}22, ${healthCor}0d); border: 1px solid ${healthCor}44; }
                            .ins-health-score { font-size: 2.6rem; font-weight: 800; line-height: 1; color: ${healthCor}; font-variant-numeric: tabular-nums; }
                            .ins-health-meta { font-size: 0.75rem; color: var(--text-secondary); line-height: 1.5; }
                            .ins-health-meta b { color: ${healthCor}; }
                            .ins-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; }
                            .ins-kpi { background: var(--glass); border: 1px solid var(--glass-border); border-radius: 16px; padding: 1.1rem 1.2rem;
                                border-left: 4px solid var(--kc, #3b82f6); }
                            .ins-kpi .v { font-size: 2rem; font-weight: 700; line-height: 1; color: var(--kc); font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
                            .ins-kpi .l { font-size: 0.78rem; color: var(--text-secondary); margin-top: 0.35rem; font-weight: 500; }
                            .ins-kpi .s { font-size: 0.7rem; color: var(--text-tertiary); margin-top: 0.1rem; }
                            .ins-section-title { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-tertiary);
                                font-weight: 600; display: flex; align-items: center; gap: 0.5rem; }
                            .ins-section-title i { width: 15px; height: 15px; }
                            .ins-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; }
                            .ins-panel { background: var(--glass); border: 1px solid var(--glass-border); border-radius: 16px; padding: 1.3rem; }
                            .ins-panel-title { font-size: 0.95rem; font-weight: 600; margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem; }
                            .ins-panel-title i { width: 17px; height: 17px; opacity: 0.8; }
                            .aging-row { display: grid; grid-template-columns: 92px 1fr 40px; align-items: center; gap: 0.75rem; margin-bottom: 0.7rem; }
                            .aging-row:last-child { margin-bottom: 0; }
                            .aging-lbl { font-size: 0.8rem; color: var(--text-secondary); }
                            .aging-track { height: 10px; background: rgba(148,163,184,0.12); border-radius: 6px; overflow: hidden; }
                            .aging-fill { height: 100%; border-radius: 6px; transition: width 0.4s ease; }
                            .aging-val { font-size: 0.85rem; font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; }
                            .ins-list { display: flex; flex-direction: column; gap: 0.5rem; }
                            .ins-item { display: flex; align-items: center; gap: 0.7rem; padding: 0.6rem 0.75rem; border-radius: 10px;
                                background: rgba(148,163,184,0.06); cursor: pointer; transition: all 0.18s ease; }
                            .ins-item:hover { background: rgba(148,163,184,0.13); transform: translateX(3px); }
                            .ins-chip { font-size: 0.68rem; font-weight: 700; padding: 0.2rem 0.55rem; border-radius: 6px; white-space: nowrap; font-variant-numeric: tabular-nums; }
                            .ins-item-txt { flex: 1; font-size: 0.85rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                            .ins-empty { text-align: center; padding: 1.6rem; color: var(--text-tertiary); font-size: 0.85rem; }
                            .ins-mgmt { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
                            .ins-stat { background: var(--glass); border: 1px solid var(--glass-border); border-radius: 16px; padding: 1.2rem; text-align: center; }
                            .ins-stat .v { font-size: 1.9rem; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
                            .ins-stat .l { font-size: 0.78rem; color: var(--text-secondary); margin-top: 0.4rem; }
                            .ins-stat .s { font-size: 0.68rem; color: var(--text-tertiary); margin-top: 0.2rem; }
                            .frente-row { display: grid; grid-template-columns: 130px 60px 1fr 74px; align-items: center; gap: 0.9rem; padding: 0.6rem 0; border-top: 1px solid var(--border-color); }
                            .frente-row:first-of-type { border-top: none; }
                            .frente-abertas { font-size: 0.85rem; font-weight: 700; font-variant-numeric: tabular-nums; }
                            .frente-abertas span { font-weight: 400; color: var(--text-tertiary); font-size: 0.72rem; }
                            .prog-track { height: 8px; background: rgba(148,163,184,0.12); border-radius: 5px; overflow: hidden; }
                            .prog-fill { height: 100%; border-radius: 5px; }
                            .frente-sla { font-size: 0.78rem; font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; }
                            @media (max-width: 900px) {
                                .ins-kpis { grid-template-columns: repeat(2, 1fr); }
                                .ins-grid2, .ins-mgmt { grid-template-columns: 1fr; }
                            }
                        </style>

                        <div class="ins">
                            <div class="ins-head">
                                <div>
                                    <h2>Insights</h2>
                                    <p>Análise de ${total} demanda${total !== 1 ? 's' : ''} · ${abertas.length} em aberto · ${hoje.toLocaleDateString('pt-BR')}</p>
                                </div>
                                <div class="ins-health">
                                    <div class="ins-health-score">${healthScore}</div>
                                    <div class="ins-health-meta">
                                        Saúde do portfólio: <b>${healthStatus}</b><br>
                                        ${pctNoPrazo}% no prazo · ${semEnvelhecimento}% sem envelhecer
                                    </div>
                                </div>
                            </div>

                            ${typeof this.htmlPanoramaInsights === 'function' ? this.htmlPanoramaInsights(this.demandas) : ''}

                            <!-- KPIs de SLA -->
                            <div class="ins-kpis">
                                <div class="ins-kpi" style="--kc:#10b981;">
                                    <div class="v">${noPrazo.length}</div>
                                    <div class="l">No prazo</div>
                                    <div class="s">${pctNoPrazo}% das abertas com prazo</div>
                                </div>
                                <div class="ins-kpi" style="--kc:#f59e0b;">
                                    <div class="v">${vencendo.length}</div>
                                    <div class="l">Vencendo (≤ 3 dias)</div>
                                    <div class="s">exigem atenção próxima</div>
                                </div>
                                <div class="ins-kpi" style="--kc:#ef4444;">
                                    <div class="v">${vencidas.length}</div>
                                    <div class="l">Vencidas</div>
                                    <div class="s">SLA estourado</div>
                                </div>
                                <div class="ins-kpi" style="--kc:#64748b;">
                                    <div class="v">${semPrazo.length}</div>
                                    <div class="l">Sem prazo</div>
                                    <div class="s">falta definir vencimento</div>
                                </div>
                            </div>

                            <!-- OPERACIONAL -->
                            <div class="ins-section-title"><i data-lucide="target"></i> Operacional · o que agir agora</div>
                            <div class="ins-grid2">
                                <div class="ins-panel">
                                    <div class="ins-panel-title"><i data-lucide="hourglass"></i> Envelhecimento das abertas</div>
                                    ${faixas.map(f => `
                                        <div class="aging-row">
                                            <span class="aging-lbl">${f.rot}</span>
                                            <div class="aging-track"><div class="aging-fill" style="width:${Math.round(f.qtd / maxFaixa * 100)}%; background:${f.cor};"></div></div>
                                            <span class="aging-val" style="color:${f.cor};">${f.qtd}</span>
                                        </div>`).join('')}
                                </div>
                                <div class="ins-panel">
                                    <div class="ins-panel-title"><i data-lucide="alert-triangle"></i> Prioridade alta em risco de SLA</div>
                                    <div class="ins-list">
                                        ${agirAgora.length ? agirAgora.map(d => {
                                            const venc = slaDe(d) === 'vencido';
                                            const cor = venc ? '#ef4444' : '#f59e0b';
                                            const rest = d.obterSLARestante ? d.obterSLARestante() : null;
                                            const lbl = venc ? `${Math.abs(rest ?? 0)}d atrás` : rest === 0 ? 'HOJE' : rest === 1 ? 'amanhã' : `${rest}d`;
                                            return `<div class="ins-item" ${abrir(d.numero)}>
                                                <span class="ins-chip" style="background:${cor}22;color:${cor};">${lbl}</span>
                                                <span class="ins-item-txt" title="${escapeHtml(d.titulo)}">${escapeHtml(d.titulo)}</span>
                                                ${getBadgeFrente(d.origem)}
                                            </div>`;
                                        }).join('') : '<div class="ins-empty">✅ Nenhuma prioridade alta em risco de SLA</div>'}
                                    </div>
                                </div>
                            </div>

                            <div class="ins-panel">
                                <div class="ins-panel-title"><i data-lucide="clock"></i> Paradas há mais tempo</div>
                                <div class="ins-list">
                                    ${maisAntigas.length ? maisAntigas.map(({ d, i }) => {
                                        const cor = i > 90 ? '#ef4444' : i > 30 ? '#f59e0b' : '#3b82f6';
                                        return `<div class="ins-item" ${abrir(d.numero)}>
                                            <span class="ins-chip" style="background:${cor}22;color:${cor};">${fmtIdade(i)}</span>
                                            <span class="ins-item-txt" title="${escapeHtml(d.titulo)}">${escapeHtml(d.titulo)}</span>
                                            <span class="ins-chip" style="background:rgba(148,163,184,0.14);color:var(--text-secondary);">${escapeHtml(d.status)}</span>
                                            ${getBadgeFrente(d.origem)}
                                        </div>`;
                                    }).join('') : '<div class="ins-empty">Nenhuma demanda aberta</div>'}
                                </div>
                            </div>

                            <!-- GERENCIAL -->
                            <div class="ins-section-title"><i data-lucide="trending-up"></i> Gerencial · tendência e saúde</div>
                            <div class="ins-mgmt">
                                <div class="ins-stat">
                                    <div class="v" style="color:${saldo30 > 0 ? '#f59e0b' : '#10b981'};">${saldo30 > 0 ? '+' : ''}${saldo30}</div>
                                    <div class="l">Saldo do backlog (30d)</div>
                                    <div class="s">${novas30} novas · ${concl30} concluídas</div>
                                </div>
                                <div class="ins-stat">
                                    <div class="v" style="color:#3b82f6;">${tempoMedio !== null ? tempoMedio + 'd' : '—'}</div>
                                    <div class="l">Tempo médio de conclusão</div>
                                    <div class="s">${duracoes.length ? 'base: ' + duracoes.length + ' concluída' + (duracoes.length !== 1 ? 's' : '') : 'sem datas suficientes'}</div>
                                </div>
                                <div class="ins-stat">
                                    <div class="v" style="color:#10b981;">${pctConcluidas}%</div>
                                    <div class="l">Taxa de conclusão</div>
                                    <div class="s">${concluidas.length} de ${total}</div>
                                </div>
                            </div>

                            <div class="ins-panel">
                                <div class="ins-panel-title"><i data-lucide="layers"></i> Saúde por frente <span style="font-weight:400;font-size:0.75rem;color:var(--text-tertiary);margin-left:auto;">abertas · progresso médio · % no prazo</span></div>
                                ${frentesArr.map(([f, v]) => {
                                    const prog = v.abertas ? Math.round(v.somaProg / v.abertas) : 0;
                                    const pct = v.comPrazo ? Math.round(v.noPrazo / v.comPrazo * 100) : null;
                                    const pctCor = pct === null ? 'var(--text-tertiary)' : pct >= 70 ? '#10b981' : pct >= 40 ? '#f59e0b' : '#ef4444';
                                    return `<div class="frente-row">
                                        ${getBadgeFrente(f)}
                                        <span class="frente-abertas">${v.abertas} <span>abertas</span></span>
                                        <div class="prog-track"><div class="prog-fill" style="width:${prog}%; background:${corDaFrente(f)};"></div></div>
                                        <span class="frente-sla" style="color:${pctCor};">${pct === null ? 's/ prazo' : pct + '% ✓'}</span>
                                    </div>`;
                                }).join('')}
                            </div>
                        </div>
                    `;

                    setTimeout(() => { if (typeof lucide !== 'undefined') lucide.createIcons(); }, 50);
                } catch (err) {
                    console.error('Erro ao renderizar Insights:', err);
                    container.innerHTML = '<div style="padding: 2rem; text-align: center; color: var(--text-secondary);">Erro ao carregar Insights</div>';
                }
            }

            // ================================================================
            // TIMELINE — Visão gerencial de demandas no tempo
            // ================================================================

            // Estado interno da Timeline
            _timelineState = {
                periodo: 'mes',        // 'semana' | 'mes' | 'trimestre'
                offset: 0,            // deslocamento em relação ao período atual (0 = atual)
                filtroFrente: '',     // '' = Todas
                filtroStatus: '',
                filtroPrioridade: '',
                filtroBusca: '',
                mostrarConcluidas: false,
                frentesColapsadas: {} // { 'C4C': true, ... }
            };

            // Retorna { inicio, fim } (Date) para o período atual da timeline
            // (demandasFiltradas só é usado pelo período "geral", que cobre o ciclo de vida
            // completo das demandas em vez de uma janela fixa de calendário)
            _timelineIntervalo(demandasFiltradas) {
                const hoje = new Date();
                hoje.setHours(0, 0, 0, 0);
                const s = this._timelineState;

                if (s.periodo === 'geral') {
                    return this._timelineIntervaloCompleto(demandasFiltradas || [], hoje);
                }

                if (s.periodo === 'semana') {
                    const diaSemana = hoje.getDay();
                    const seg = new Date(hoje);
                    seg.setDate(hoje.getDate() - (diaSemana === 0 ? 6 : diaSemana - 1) + (s.offset * 7));
                    const dom = new Date(seg);
                    dom.setDate(seg.getDate() + 6);
                    dom.setHours(23, 59, 59, 999);
                    return { inicio: seg, fim: dom };
                }

                if (s.periodo === 'trimestre') {
                    const mesAtual = hoje.getMonth() + (s.offset * 3);
                    const ano = hoje.getFullYear() + Math.floor(mesAtual / 12);
                    const mes = ((mesAtual % 12) + 12) % 12;
                    const trimInicio = Math.floor(mes / 3) * 3;
                    const inicio = new Date(ano, trimInicio, 1);
                    const fim = new Date(ano, trimInicio + 3, 0, 23, 59, 59, 999);
                    return { inicio, fim };
                }

                // padrão: mês
                const mesAtual = hoje.getMonth() + s.offset;
                const ano = hoje.getFullYear() + Math.floor(mesAtual / 12);
                const mes = ((mesAtual % 12) + 12) % 12;
                const inicio = new Date(ano, mes, 1);
                const fim = new Date(ano, mes + 1, 0, 23, 59, 59, 999);
                return { inicio, fim };
            }

            // Intervalo do período "Completo": vai do mês da data mais antiga (abertura) ao mês
            // da data mais recente (vencimento/conclusão) entre as demandas filtradas — assim
            // uma demanda de mai/2026 a dez/2026 aparece com seu período inteiro, sem cortes.
            _timelineIntervaloCompleto(demandas, hoje) {
                let min = null;
                let max = null;
                demandas.forEach(d => {
                    [d.dataAbertura, d.vencimento, d.dataConclusao].forEach(dataStr => {
                        if (!dataStr) return;
                        const data = new Date(dataStr + 'T00:00:00');
                        if (isNaN(data.getTime())) return;
                        if (!min || data < min) min = data;
                        if (!max || data > max) max = data;
                    });
                });
                if (!min || !max) {
                    min = hoje;
                    max = hoje;
                }
                const inicio = new Date(min.getFullYear(), min.getMonth(), 1);
                const fim = new Date(max.getFullYear(), max.getMonth() + 1, 0, 23, 59, 59, 999);
                return { inicio, fim };
            }

            // Gera array de meses (cada um com { inicio, fim, rotulo, mes }) dentro do intervalo —
            // usado no período "Completo", onde cada coluna do cabeçalho representa um mês inteiro
            _timelineMeses(intervalo) {
                const mesesAbrev = ['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'];
                const meses = [];
                const cursor = new Date(intervalo.inicio.getFullYear(), intervalo.inicio.getMonth(), 1);

                while (cursor <= intervalo.fim) {
                    const inicioMes = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
                    const fimMesReal = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 23, 59, 59, 999);

                    meses.push({
                        inicio: inicioMes,
                        fim: new Date(Math.min(fimMesReal.getTime(), intervalo.fim.getTime())),
                        rotulo: mesesAbrev[cursor.getMonth()],
                        mes: String(cursor.getFullYear())
                    });

                    cursor.setMonth(cursor.getMonth() + 1);
                }
                return meses;
            }

            // Gera array de semanas (cada uma com { inicio, fim, rotulo }) dentro do intervalo
            _timelineSemanas(intervalo) {
                const semanas = [];
                const cursor = new Date(intervalo.inicio);
                // Ajusta para segunda-feira
                const diaSemana = cursor.getDay();
                if (diaSemana !== 1) {
                    cursor.setDate(cursor.getDate() + (diaSemana === 0 ? 1 : 1 - diaSemana + (diaSemana === 0 ? 0 : 0)));
                    // Simples: volta para segunda
                    const ds = cursor.getDay();
                    cursor.setDate(cursor.getDate() - (ds === 0 ? 6 : ds - 1));
                }

                while (cursor <= intervalo.fim) {
                    const fimSemana = new Date(cursor);
                    fimSemana.setDate(cursor.getDate() + 6);
                    fimSemana.setHours(23, 59, 59, 999);

                    const mesAbrev = ['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'][cursor.getMonth()];
                    semanas.push({
                        inicio: new Date(cursor),
                        fim: new Date(Math.min(fimSemana.getTime(), intervalo.fim.getTime())),
                        rotulo: `${cursor.getDate()}/${cursor.getMonth()+1}`,
                        mes: mesAbrev
                    });

                    cursor.setDate(cursor.getDate() + 7);
                }
                return semanas;
            }

            // Filtra demandas conforme estado atual da timeline
            _timelineFiltrarDemandas() {
                const s = this._timelineState;
                let demandas = [...this.demandas];

                // Filtro de frente (origem)
                if (s.filtroFrente) {
                    demandas = demandas.filter(d => {
                        const frente = (d.origem && String(d.origem).trim()) || 'Outro';
                        const canonica = ALIAS_FRENTE[frente] || frente;
                        // Agrupa Linhas/Dev Interno como "Linhas"
                        if (s.filtroFrente === 'Linhas') return canonica === 'Dev Interno' || frente === 'Linhas';
                        return canonica === s.filtroFrente;
                    });
                }

                // Filtro de status
                if (s.filtroStatus) {
                    demandas = demandas.filter(d => d.status === s.filtroStatus);
                }

                // Filtro de prioridade
                if (s.filtroPrioridade) {
                    demandas = demandas.filter(d => d.prioridade === s.filtroPrioridade);
                }

                // Filtro de busca
                if (s.filtroBusca) {
                    demandas = demandas.filter(d => demandaCorrespondeBusca(d, s.filtroBusca));
                }

                // Mostrar/ocultar concluídas
                if (!s.mostrarConcluidas) {
                    demandas = demandas.filter(d => d.status !== 'Concluído');
                }

                return demandas;
            }

            // Agrupa demandas por frente
            _timelineAgruparPorFrente(demandas) {
                const grupos = {};
                const ordemFrentes = ['C4C', 'SAP', 'MKT', 'ESG', 'Linhas', 'Outro'];

                demandas.forEach(d => {
                    const frenteRaw = (d.origem && String(d.origem).trim()) || 'Outro';
                    const canonica = ALIAS_FRENTE[frenteRaw] || frenteRaw;
                    // Mapeia Dev Interno -> Linhas
                    let grupo = canonica;
                    if (grupo === 'Dev Interno') grupo = 'Linhas';

                    if (!grupos[grupo]) grupos[grupo] = [];
                    grupos[grupo].push(d);
                });

                // Ordena grupos conforme ordemFrentes
                const resultado = [];
                ordemFrentes.forEach(f => {
                    if (grupos[f] && grupos[f].length > 0) {
                        resultado.push({ frente: f, demandas: grupos[f] });
                    }
                });
                // Adiciona frentes não listadas
                Object.keys(grupos).forEach(f => {
                    if (!ordemFrentes.includes(f)) {
                        resultado.push({ frente: f, demandas: grupos[f] });
                    }
                });

                return resultado;
            }

            // Calcula posição percentual de uma data dentro do intervalo da timeline
            _timelinePosicaoData(dataStr, intervalo) {
                if (!dataStr) return null;
                const data = new Date(dataStr + 'T12:00:00');
                const total = intervalo.fim.getTime() - intervalo.inicio.getTime();
                if (total <= 0) return null;
                const pos = (data.getTime() - intervalo.inicio.getTime()) / total;
                return Math.max(0, Math.min(1, pos));
            }

            // Retorna classe CSS de status para a barra
            _timelineClasseStatus(status) {
                const s = (status || '').toLowerCase();
                if (s.includes('pendente')) return 'status-pendente';
                if (s.includes('andamento') || s.includes('análise') || s.includes('teste') || s.includes('produção') || s.includes('deploy') || s.includes('orçamentação') || s.includes('aguardando')) return 'status-em-andamento';
                if (s.includes('concluído')) return 'status-concluido';
                if (s.includes('pausado')) return 'status-pausado';
                return 'status-default';
            }

            // Verifica se a demanda está atrasada
            _timelineEstaAtrasada(d) {
                if (!d.vencimento) return false;
                if (d.status === 'Concluído') return false;
                const hoje = new Date();
                hoje.setHours(0, 0, 0, 0);
                const venc = new Date(d.vencimento + 'T00:00:00');
                return venc < hoje;
            }

            // Renderiza a timeline completa
            renderizarTimeline() {
                const container = document.getElementById('timelineContainer');
                if (!container) return;

                const s = this._timelineState;
                const animar = !!this._timelineAnimar;
                this._timelineAnimar = false;
                let idxBarra = 0;
                const hoje = new Date();
                hoje.setHours(12, 0, 0, 0);

                // Filtra e agrupa primeiro: o período "Completo" precisa das demandas já
                // filtradas para calcular o intervalo (início/fim reais das demandas exibidas)
                const demandasFiltradas = this._timelineFiltrarDemandas();
                const grupos = this._timelineAgruparPorFrente(demandasFiltradas);

                const intervalo = this._timelineIntervalo(demandasFiltradas);
                const colunas = s.periodo === 'geral' ? this._timelineMeses(intervalo) : this._timelineSemanas(intervalo);

                // KPIs
                const total = demandasFiltradas.length;
                const emAndamento = demandasFiltradas.filter(d => d.status !== 'Concluído' && d.status !== 'Pausado').length;
                const atrasadas = demandasFiltradas.filter(d => this._timelineEstaAtrasada(d)).length;
                const vencendo7dias = demandasFiltradas.filter(d => {
                    if (!d.vencimento || d.status === 'Concluído') return false;
                    const venc = new Date(d.vencimento + 'T00:00:00');
                    const diff = Math.ceil((venc - hoje) / (1000 * 60 * 60 * 24));
                    return diff >= 0 && diff <= 7;
                }).length;
                const concluidas = demandasFiltradas.filter(d => d.status === 'Concluído').length;

                // Monta HTML
                let html = '<div class="timeline-wrapper">';

                // === Resumo superior ===
                html += '<div class="timeline-summary">';
                html += `<div class="timeline-kpi total"><div class="timeline-kpi-value">${total}</div><div class="timeline-kpi-label">Total</div></div>`;
                html += `<div class="timeline-kpi andamento"><div class="timeline-kpi-value">${emAndamento}</div><div class="timeline-kpi-label">Em andamento</div></div>`;
                html += `<div class="timeline-kpi atrasadas"><div class="timeline-kpi-value">${atrasadas}</div><div class="timeline-kpi-label">Atrasadas</div></div>`;
                html += `<div class="timeline-kpi vencendo"><div class="timeline-kpi-value">${vencendo7dias}</div><div class="timeline-kpi-label">Vencendo 7d</div></div>`;
                html += `<div class="timeline-kpi concluidas"><div class="timeline-kpi-value">${concluidas}</div><div class="timeline-kpi-label">Concluídas</div></div>`;
                html += '</div>';

                // === Filtros ===
                html += '<div class="timeline-filters">';
                // Busca
                html += `<div class="search-box"><input type="text" id="timelineSearch" placeholder="Buscar por ticket, CSS, título ou palavras..." value="${escapeHtml(s.filtroBusca)}"></div>`;
                // Frente
                html += '<select id="timelineFiltroFrente">';
                html += `<option value="" ${s.filtroFrente === '' ? 'selected' : ''}>Todas as Frentes</option>`;
                ['C4C','SAP','MKT','ESG','Linhas'].forEach(f => {
                    html += `<option value="${f}" ${s.filtroFrente === f ? 'selected' : ''}>${f}</option>`;
                });
                html += '</select>';
                // Status
                html += '<select id="timelineFiltroStatus">';
                html += `<option value="" ${s.filtroStatus === '' ? 'selected' : ''}>Todos os Status</option>`;
                STATUS.forEach(st => {
                    html += `<option value="${st}" ${s.filtroStatus === st ? 'selected' : ''}>${st}</option>`;
                });
                html += '</select>';
                // Prioridade
                html += '<select id="timelineFiltroPrioridade">';
                html += `<option value="" ${s.filtroPrioridade === '' ? 'selected' : ''}>Todas as Prioridades</option>`;
                PRIORIDADES.forEach(p => {
                    html += `<option value="${p}" ${s.filtroPrioridade === p ? 'selected' : ''}>${p}</option>`;
                });
                html += '</select>';
                // Mostrar concluídas
                html += `<label class="timeline-toggle-concluidas"><input type="checkbox" id="timelineToggleConcluidas" ${s.mostrarConcluidas ? 'checked' : ''}> Concluídas</label>`;
                html += '</div>';

                // === Navegação de período ===
                const rotuloPeriodo = (() => {
                    const meses = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
                    if (s.periodo === 'geral') {
                        const mesesAbrev = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
                        const iniIgualFim = intervalo.inicio.getMonth() === intervalo.fim.getMonth() && intervalo.inicio.getFullYear() === intervalo.fim.getFullYear();
                        if (iniIgualFim) return `${mesesAbrev[intervalo.inicio.getMonth()]}/${intervalo.inicio.getFullYear()}`;
                        return `${mesesAbrev[intervalo.inicio.getMonth()]}/${intervalo.inicio.getFullYear()} – ${mesesAbrev[intervalo.fim.getMonth()]}/${intervalo.fim.getFullYear()}`;
                    }
                    if (s.periodo === 'semana') {
                        const ini = intervalo.inicio;
                        const fim = intervalo.fim;
                        return `Semana ${ini.getDate()}/${ini.getMonth()+1} – ${fim.getDate()}/${fim.getMonth()+1}/${fim.getFullYear()}`;
                    }
                    if (s.periodo === 'trimestre') {
                        const tri = Math.floor(intervalo.inicio.getMonth() / 3) + 1;
                        return `${tri}º Trimestre ${intervalo.inicio.getFullYear()}`;
                    }
                    return `${meses[intervalo.inicio.getMonth()]} ${intervalo.inicio.getFullYear()}`;
                })();

                html += '<div class="timeline-period-nav">';
                html += `<button class="timeline-period-btn ${s.periodo === 'semana' ? 'active' : ''}" data-periodo="semana">Semana</button>`;
                html += `<button class="timeline-period-btn ${s.periodo === 'mes' ? 'active' : ''}" data-periodo="mes">Mês</button>`;
                html += `<button class="timeline-period-btn ${s.periodo === 'trimestre' ? 'active' : ''}" data-periodo="trimestre">Trimestre</button>`;
                html += `<button class="timeline-period-btn ${s.periodo === 'geral' ? 'active' : ''}" data-periodo="geral" title="Mostra o período inteiro de cada demanda, do início ao fim">Completo</button>`;
                if (s.periodo !== 'geral') {
                    html += '<div class="timeline-nav-arrows">';
                    html += '<button id="timelinePrev" title="Anterior">◀</button>';
                    html += `<button id="timelineHoje" title="Hoje" style="font-weight:600;">Hoje</button>`;
                    html += '<button id="timelineNext" title="Próximo">▶</button>';
                    html += '</div>';
                }
                html += `<span class="timeline-period-label">${rotuloPeriodo}</span>`;
                html += '</div>';

                // === Gantt ===
                html += `<div class="timeline-gantt${animar ? ' anim' : ''}" id="timelineGantt">`;
                html += '<div class="timeline-gantt-inner">';

                // Cabeçalho de semanas (ou meses, no período "Completo")
                html += '<div class="timeline-header">';
                html += '<div class="timeline-header-labels">Frente / Demanda</div>';
                html += '<div class="timeline-header-weeks">';
                colunas.forEach(sem => {
                    html += `<div class="timeline-week-header"><span class="month-label">${sem.mes}</span><span class="week-label">${sem.rotulo}</span></div>`;
                });
                html += '</div></div>';

                // Container das linhas — cada linha já reserva sua própria coluna de label
                // (520px), então a linha HOJE precisa compensar essa mesma largura via calc()
                // para ficar alinhada com as colunas de data do cabeçalho.
                html += '<div class="timeline-rows-container">';

                // Linha HOJE
                const hojePos = this._timelinePosicaoData(dataLocalISO(hoje), intervalo);
                if (hojePos !== null && hojePos >= 0 && hojePos <= 1) {
                    html += `<div class="timeline-today-line" style="left:calc(520px + (100% - 520px) * ${hojePos.toFixed(4)});">`;
                    html += '<div class="timeline-today-label">HOJE</div>';
                    html += '</div>';
                }

                // Grupos de frente
                grupos.forEach(grupo => {
                    const colapsado = s.frentesColapsadas[grupo.frente] || false;
                    const corFrente = corDaFrente(grupo.frente);

                    html += `<div class="timeline-frente-group ${colapsado ? 'collapsed' : ''}" data-frente="${escapeHtml(grupo.frente)}">`;
                    html += '<div class="timeline-frente-header">';
                    html += `<span class="timeline-frente-caret">▼</span>`;
                    html += `<span class="frente-badge" style="--fc:${corFrente}; --ft:${textoSobreCor(corFrente)};">${escapeHtml(grupo.frente)}</span>`;
                    html += `<span class="timeline-frente-nome" style="color:${corFrente};">${escapeHtml(grupo.frente)}</span>`;
                    html += `<span class="timeline-frente-count">— ${grupo.demandas.length} demanda${grupo.demandas.length !== 1 ? 's' : ''}</span>`;
                    html += '</div>';

                    if (!colapsado) {
                        grupo.demandas.forEach(d => {
                            const atrasada = this._timelineEstaAtrasada(d);
                            const statusCls = this._timelineClasseStatus(d.status);
                            const prog = progressoExibido(d);
                            const prioCls = (d.prioridade || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

                            // Posições
                            const posAbertura = this._timelinePosicaoData(d.dataAbertura, intervalo);
                            const posVencimento = this._timelinePosicaoData(d.vencimento, intervalo);
                            const posConclusao = this._timelinePosicaoData(d.dataConclusao, intervalo);

                            // Se não tem datas, usa fallback
                            const barLeft = posAbertura !== null ? posAbertura : 0;
                            const barRight = posVencimento !== null ? posVencimento : (posAbertura !== null ? Math.min(1, posAbertura + 0.1) : 0.1);
                            const barWidth = Math.max(0.01, barRight - barLeft);

                            html += '<div class="timeline-row" data-demanda-id="' + d.id + '">';
                            // Label: número + título (quebra de linha), descrição resumida e linha de dados
                            const corSt = CORES_STATUS[d.status] || '#94a3b8';
                            const fmtCurta = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? `${m[3]}/${m[2]}` : ''; };
                            const dtAb = fmtCurta(d.dataAbertura);
                            const dtVc = fmtCurta(d.vencimento);
                            let prazoHtml = '';
                            if (d.status === 'Concluído') {
                                prazoHtml = '<span class="tl-prazo ok">Concluída</span>';
                            } else if (d.vencimento) {
                                const dv = new Date(d.vencimento + 'T00:00:00');
                                const h0 = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
                                const dif = Math.round((dv - h0) / 86400000);
                                if (!isNaN(dif)) {
                                    if (dif < 0) prazoHtml = `<span class="tl-prazo atraso">Atrasada ${-dif} d</span>`;
                                    else if (dif === 0) prazoHtml = '<span class="tl-prazo alerta">Vence hoje</span>';
                                    else if (dif <= 3) prazoHtml = `<span class="tl-prazo alerta">Faltam ${dif} d</span>`;
                                    else prazoHtml = `<span class="tl-prazo">Faltam ${dif} d</span>`;
                                }
                            }
                            const descCurta = (d.descricao && d.descricao.trim() && d.descricao.trim() !== (d.titulo || '').trim()) ? d.descricao.trim() : '';
                            html += '<div class="timeline-row-label">';
                            html += `<span class="timeline-priority-dot ${prioCls}" title="Prioridade: ${escapeHtml(d.prioridade)}"></span>`;
                            html += '<div class="tl-info">';
                            html += `<div class="tl-linha1">${d.numero ? `<span class="tl-num">${escapeHtml(d.numero)}</span>` : ''}<span class="demanda-titulo" title="${escapeHtml(d.titulo)}">${escapeHtml(d.titulo)}</span></div>`;
                            if (descCurta) html += `<div class="tl-desc" title="${escapeHtml(descCurta)}">${escapeHtml(descCurta)}</div>`;
                            html += '<div class="tl-linha2">';
                            html += `<span class="tl-status" style="--sc:${corSt};">${escapeHtml(d.status)}</span>`;
                            if (dtAb || dtVc) html += `<span class="tl-datas">${dtAb || '—'} → ${dtVc || '—'}</span>`;
                            html += prazoHtml;
                            html += '</div></div>';
                            html += '</div>';
                            // Barras
                            html += '<div class="timeline-row-bars">';
                            html += `<div class="timeline-bar ${statusCls} ${atrasada ? 'atrasada' : ''}" style="left:${barLeft * 100}%; width:${barWidth * 100}%; --i:${Math.min(idxBarra, 40)};" data-demanda-id="${d.id}">`;
                            html += `<div class="timeline-bar-fill" style="width:${prog}%;"></div>`;
                            html += '</div>';
                            // Percentual em pastilha escura com texto branco (legível sobre qualquer cor de barra)
                            const fimBarra = barLeft + barWidth;
                            const pctPos = fimBarra <= 0.9
                                ? `left:calc(${(fimBarra * 100).toFixed(2)}% + 8px);`
                                : `right:calc(${((1 - fimBarra) * 100).toFixed(2)}% + 5px);`;
                            html += `<span class="timeline-pct" style="${pctPos} --i:${Math.min(idxBarra, 40)};" title="Progresso: ${prog}%">${prog}%</span>`;
                            // Marcos
                            const iAnim = Math.min(idxBarra, 40);
                            idxBarra++;
                            if (posAbertura !== null) {
                                html += `<div class="timeline-milestone abertura" style="left:${posAbertura * 100}%; --i:${iAnim};" title="Abertura: ${d.dataAbertura}"></div>`;
                            }
                            if (posVencimento !== null) {
                                html += `<div class="timeline-milestone vencimento" style="left:${posVencimento * 100}%; --i:${iAnim};" title="Vencimento: ${d.vencimento}"></div>`;
                            }
                            if (posConclusao !== null && d.status === 'Concluído') {
                                html += `<div class="timeline-milestone conclusao" style="left:${posConclusao * 100}%; --i:${iAnim};" title="Conclusão: ${d.dataConclusao}"></div>`;
                            }
                            html += '</div></div>';
                        });
                    }

                    html += '</div>'; // fim timeline-frente-group
                });

                if (grupos.length === 0) {
                    html += '<div style="padding: 3rem; text-align: center; color: var(--text-tertiary);">Nenhuma demanda encontrada para os filtros atuais.</div>';
                }

                html += '</div>'; // fim timeline-rows-container
                html += '</div></div>'; // fim gantt-inner / gantt

                html += '</div>'; // fim timeline-wrapper

                container.innerHTML = html;

                // === Event listeners ===
                this._timelineBindEvents();

                // Atualiza ícones Lucide
                setTimeout(() => this.atualizarIcones(), 50);
            }

            // Vincula eventos da timeline
            _timelineBindEvents() {
                const self = this;

                // Filtro de busca
                const searchEl = document.getElementById('timelineSearch');
                if (searchEl) {
                    searchEl.addEventListener('input', () => {
                        self._timelineState.filtroBusca = searchEl.value.trim();
                        self.renderizarTimeline();
                    });
                }

                // Filtro de frente
                const filtroFrente = document.getElementById('timelineFiltroFrente');
                if (filtroFrente) {
                    filtroFrente.addEventListener('change', () => {
                        self._timelineState.filtroFrente = filtroFrente.value;
                        self.renderizarTimeline();
                    });
                }

                // Filtro de status
                const filtroStatus = document.getElementById('timelineFiltroStatus');
                if (filtroStatus) {
                    filtroStatus.addEventListener('change', () => {
                        self._timelineState.filtroStatus = filtroStatus.value;
                        self.renderizarTimeline();
                    });
                }

                // Filtro de prioridade
                const filtroPrioridade = document.getElementById('timelineFiltroPrioridade');
                if (filtroPrioridade) {
                    filtroPrioridade.addEventListener('change', () => {
                        self._timelineState.filtroPrioridade = filtroPrioridade.value;
                        self.renderizarTimeline();
                    });
                }

                // Toggle concluídas
                const toggleConc = document.getElementById('timelineToggleConcluidas');
                if (toggleConc) {
                    toggleConc.addEventListener('change', () => {
                        self._timelineState.mostrarConcluidas = toggleConc.checked;
                        self.renderizarTimeline();
                    });
                }

                // Botões de período
                document.querySelectorAll('.timeline-period-btn[data-periodo]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        self._timelineState.periodo = btn.dataset.periodo;
                        self._timelineState.offset = 0;
                        self.renderizarTimeline();
                    });
                });

                // Navegação anterior/próximo
                const btnPrev = document.getElementById('timelinePrev');
                const btnNext = document.getElementById('timelineNext');
                const btnHoje = document.getElementById('timelineHoje');
                if (btnPrev) btnPrev.addEventListener('click', () => { self._timelineState.offset--; self.renderizarTimeline(); });
                if (btnNext) btnNext.addEventListener('click', () => { self._timelineState.offset++; self.renderizarTimeline(); });
                if (btnHoje) btnHoje.addEventListener('click', () => { self._timelineState.offset = 0; self.renderizarTimeline(); });

                // Collapse/expand grupos de frente
                document.querySelectorAll('.timeline-frente-header').forEach(header => {
                    header.addEventListener('click', () => {
                        const group = header.closest('.timeline-frente-group');
                        const frente = group.dataset.frente;
                        self._timelineState.frentesColapsadas[frente] = !self._timelineState.frentesColapsadas[frente];
                        self.renderizarTimeline();
                    });
                });

                // Clique na barra ou título -> painel de detalhes
                document.querySelectorAll('.timeline-bar, .timeline-row-label .demanda-titulo').forEach(el => {
                    el.addEventListener('click', (e) => {
                        e.stopPropagation();
                        const row = el.closest('.timeline-row');
                        const demandaId = parseInt(row.dataset.demandaId);
                        const demanda = self.demandas.find(d => d.id === demandaId);
                        if (demanda) self._timelineMostrarDetalhes(demanda);
                    });
                });

                // Clique na linha toda também abre detalhes
                document.querySelectorAll('.timeline-row').forEach(row => {
                    row.addEventListener('click', (e) => {
                        // Não dispara se clicou no header do grupo
                        if (e.target.closest('.timeline-frente-header')) return;
                        const demandaId = parseInt(row.dataset.demandaId);
                        const demanda = self.demandas.find(d => d.id === demandaId);
                        if (demanda) self._timelineMostrarDetalhes(demanda);
                    });
                });
            }

            // Exibe painel lateral com detalhes da demanda
            _timelineMostrarDetalhes(demanda) {
                // Remove painel anterior se existir
                const existente = document.querySelector('.timeline-detail-panel');
                if (existente) existente.remove();
                const overlayExistente = document.querySelector('.timeline-overlay');
                if (overlayExistente) overlayExistente.remove();

                const prog = progressoExibido(demanda);
                const atrasada = this._timelineEstaAtrasada(demanda);
                const corFrente = corDaFrente(demanda.origem);

                const panel = document.createElement('div');
                panel.className = 'timeline-detail-panel open';
                panel.innerHTML = `
                    <div class="timeline-detail-header">
                        <h3>${escapeHtml(demanda.numero)}</h3>
                        <button class="timeline-detail-close" id="timelineDetailClose">&times;</button>
                    </div>
                    <div class="timeline-detail-body">
                        <div class="timeline-detail-field">
                            <span class="timeline-detail-field-label">Título</span>
                            <span class="timeline-detail-field-value" style="font-weight:600;">${escapeHtml(demanda.titulo)}</span>
                        </div>
                        <div class="timeline-detail-field">
                            <span class="timeline-detail-field-label">Frente</span>
                            <span class="timeline-detail-field-value">${getBadgeFrente(demanda.origem)}</span>
                        </div>
                        <div class="timeline-detail-field">
                            <span class="timeline-detail-field-label">Categoria / Tipo</span>
                            <span class="timeline-detail-field-value"${demanda.tipo === 'Incidente' ? ' style="color: #e11d1d; font-weight: 700;"' : demanda.tipo === 'Melhoria' ? ' style="color: #16a34a; font-weight: 700;"' : ''}>${escapeHtml(demanda.tipo || '-')}</span>
                        </div>
                        <div class="timeline-detail-field">
                            <span class="timeline-detail-field-label">Status</span>
                            <span class="timeline-detail-field-value">${escapeHtml(demanda.status)}${atrasada ? ' <span style="color:#ef4444;font-size:0.75rem;">(ATRASADA)</span>' : ''}</span>
                        </div>
                        <div class="timeline-detail-field">
                            <span class="timeline-detail-field-label">Prioridade</span>
                            <span class="timeline-detail-field-value">${templateBadgePrioridade(demanda.prioridade)}</span>
                        </div>
                        <div class="timeline-detail-field">
                            <span class="timeline-detail-field-label">Progresso</span>
                            <div class="timeline-detail-progress">
                                <div class="progress-bar"><div class="progress-fill" style="width:${prog}%;"></div></div>
                                <span style="font-size:0.8rem;color:var(--text-tertiary);margin-top:0.25rem;display:inline-block;">${prog}%</span>
                            </div>
                        </div>
                        <div class="timeline-detail-field">
                            <span class="timeline-detail-field-label">Data de Abertura</span>
                            <span class="timeline-detail-field-value">${demanda.dataAbertura || '-'}</span>
                        </div>
                        <div class="timeline-detail-field">
                            <span class="timeline-detail-field-label">Vencimento</span>
                            <span class="timeline-detail-field-value" style="${atrasada ? 'color:#ef4444;' : ''}">${demanda.vencimento || '-'}${atrasada ? ' (vencido)' : ''}</span>
                        </div>
                        ${demanda.dataConclusao ? `
                        <div class="timeline-detail-field">
                            <span class="timeline-detail-field-label">Data de Conclusão</span>
                            <span class="timeline-detail-field-value">${demanda.dataConclusao}</span>
                        </div>` : ''}
                        ${demanda.solicitante ? `
                        <div class="timeline-detail-field">
                            <span class="timeline-detail-field-label">Solicitante</span>
                            <span class="timeline-detail-field-value">${escapeHtml(demanda.solicitante)}</span>
                        </div>` : ''}
                        ${demanda.descricao ? `
                        <div class="timeline-detail-field">
                            <span class="timeline-detail-field-label">Descrição</span>
                            <span class="timeline-detail-field-value" style="font-size:0.82rem;color:var(--text-secondary);">${escapeHtml(demanda.descricao)}</span>
                        </div>` : ''}
                    </div>
                `;

                const overlay = document.createElement('div');
                overlay.className = 'timeline-overlay active';

                const fechar = () => {
                    panel.classList.remove('open');
                    overlay.classList.remove('active');
                    setTimeout(() => { panel.remove(); overlay.remove(); }, 300);
                };

                overlay.addEventListener('click', fechar);
                panel.querySelector('#timelineDetailClose').addEventListener('click', fechar);

                document.body.appendChild(overlay);
                document.body.appendChild(panel);

                // Anima entrada
                requestAnimationFrame(() => {
                    panel.classList.add('open');
                    overlay.classList.add('active');
                });
            }

            getDemandas() {
                return this.demandas;
            }

            // Modal de confirmação personalizado (substitui confirm() do navegador)
            mostrarConfirmacao(options = {}) {
                return new Promise((resolve) => {
                    const modal = document.getElementById('confirmModal');
                    const iconEl = document.getElementById('confirmIcon');
                    const titleEl = document.getElementById('confirmTitle');
                    const messageEl = document.getElementById('confirmMessage');
                    const okBtn = document.getElementById('confirmOkBtn');
                    const cancelBtn = document.getElementById('confirmCancelBtn');

                    // Configurar conteúdo
                    iconEl.textContent = options.icon || '⚠️';
                    titleEl.textContent = options.title || 'Confirmação';
                    messageEl.textContent = options.message || 'Tem certeza que deseja realizar esta ação?';
                    okBtn.textContent = options.confirmText || 'Confirmar';
                    cancelBtn.textContent = options.cancelText || 'Cancelar';

                    // Estilo do botão OK baseado no tipo
                    okBtn.className = 'btn';
                    if (options.type === 'danger') {
                        okBtn.classList.add('btn-danger');
                    } else {
                        okBtn.classList.add('btn-primary');
                    }

                    // Mostrar modal
                    modal.classList.add('active');

                    // Handlers
                    const handleConfirm = () => {
                        modal.classList.remove('active');
                        cleanup();
                        resolve(true);
                    };

                    const handleCancel = () => {
                        modal.classList.remove('active');
                        cleanup();
                        resolve(false);
                    };

                    const handleKeydown = (e) => {
                        if (e.key === 'Escape') handleCancel();
                        if (e.key === 'Enter') handleConfirm();
                    };

                    const handleBackdrop = (e) => {
                        if (e.target === modal) handleCancel();
                    };

                    const cleanup = () => {
                        okBtn.removeEventListener('click', handleConfirm);
                        cancelBtn.removeEventListener('click', handleCancel);
                        document.removeEventListener('keydown', handleKeydown);
                        modal.removeEventListener('click', handleBackdrop);
                    };

                    okBtn.addEventListener('click', handleConfirm);
                    cancelBtn.addEventListener('click', handleCancel);
                    document.addEventListener('keydown', handleKeydown);
                    modal.addEventListener('click', handleBackdrop);
                });
            }

            // Aviso no rodapé: ícone Lucide + cor por tipo (success = verde, error, warning, info).
            // Um emoji no início da mensagem (legado) só indica o ícone/tipo e é removido do texto.
            mostrarToast(mensagem, tipo) {
                const toast = document.getElementById('toast');
                if (!toast) return;
                const icon = toast.querySelector('#toastIcon');
                const msg = toast.querySelector('#toastMessage');

                const MAPA_EMOJI = {
                    '✅': ['check-circle-2', 'success'], '✔': ['check-circle-2', 'success'], '💾': ['save', 'success'],
                    '✏': ['pencil', 'success'], '🗑': ['trash-2', 'success'],
                    '❌': ['circle-x', 'error'], '⛔': ['circle-x', 'error'],
                    '⚠': ['triangle-alert', 'warning'], '📖': ['book-open', 'warning'],
                    '🔄': ['refresh-cw', 'info'], '🌙': ['moon', 'info'], '☀': ['sun', 'info'],
                    '📋': ['clipboard-check', 'info'], 'ℹ': ['info', 'info']
                };
                const ICONE_TIPO = { success: 'check-circle-2', error: 'circle-x', warning: 'triangle-alert', info: 'info' };

                const texto = String(mensagem ?? '');
                const m = texto.match(/^((?:\p{Extended_Pictographic}\uFE0F?)+)\s*/u);
                const emoji = m ? m[1].replace(/\uFE0F/g, '') : '';
                const corpo = m ? texto.slice(m[0].length) : texto;
                const [icoEmoji, tipoEmoji] = MAPA_EMOJI[emoji] || [];

                let tom = tipo && ICONE_TIPO[tipo] ? tipo : (tipoEmoji || null);
                if (!tom) tom = /^(erro|falha|n[aã]o foi poss)/i.test(corpo) ? 'error' : 'success';
                const nomeIcone = icoEmoji || ICONE_TIPO[tom];

                toast.classList.remove('show', 'toast--success', 'toast--error', 'toast--warning', 'toast--info');
                toast.classList.add('toast--' + tom);
                const duracao = tom === 'error' || tom === 'warning' ? 5000 : 3200;
                toast.style.setProperty('--toast-dur', duracao + 'ms');
                icon.innerHTML = `<i data-lucide="${nomeIcone}"></i>`;
                msg.textContent = corpo;
                if (typeof lucide !== 'undefined') lucide.createIcons();

                void toast.offsetWidth; // reinicia a animação quando um aviso substitui o outro
                toast.classList.add('show');

                clearTimeout(this._toastTimer);
                this._toastTimer = setTimeout(() => toast.classList.remove('show'), duracao);
            }

            // Troca entre tema escuro e claro
            // Tema claro: fundo cinza #f3f4f2, cards glass, texto escuro
            // Tema escuro: fundo gradiente azul-escuro, vidro, texto claro
            // Salva preferência no localStorage['tema']
            trocarTema(tema, silencioso = false) {
                const config = this.THEMES[tema] || this.THEMES.dark;

                localStorage.setItem('tema', tema);

                this.aplicarVariaveisTema(config.vars);
                this.aplicarClasseTema(tema);
                this.aplicarBackgroundTema(tema);
                this.atualizarBotoesTema(tema);
                this.atualizarInputsTema(tema);

                if (!silencioso) {
                    this.atualizarDashboard(); // gráficos de canvas precisam ser redesenhados com as cores do novo tema
                    this.mostrarToast(tema === 'dark' ? '🌙 Modo escuro ativado' : '☀️ Modo claro ativado');
                }
            }


            // Função central que re-renderiza a UI após qualquer modificação
            // Atualiza dashboard (métricas/cards/gráficos) e tabela de demandas
            renderizar() {
                this.atualizarDashboard();
                const abaAtiva = document.querySelector('.tab.active')?.dataset.tab || 'dashboard';

                if (abaAtiva !== 'dashboard') {
                    this.renderizarConteudoAba(abaAtiva);
                }

                // Renderizar ícones após atualizações
                setTimeout(() => this.atualizarIcones(), 100);
            }
        }

        // ====== INICIALIZAÇÃO ======
        // ÍCONES SVG LUCIDE MINIMALISTAS - COMPLETO
        const ICONS = {
            zap: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>',
            moon: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>',
            sun: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>',
            settings: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="3"></circle><path d="M12 1v6m0 6v6M4.22 4.22l4.24 4.24m2.12 2.12l4.24 4.24M1 12h6m6 0h6m-17.78 7.78l4.24-4.24m2.12-2.12l4.24-4.24M4.22 19.78l4.24-4.24m2.12-2.12l4.24-4.24"></path></svg>',
            plus: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>',
            check: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>',
            x: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>',
            copy: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg>',
            download: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>',
            lock: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="11" width="18" height="11" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>',
            unlock: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="11" width="18" height="11" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 9.9-1"></path></svg>',
            share: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path><polyline points="16 6 12 2 8 6"></polyline><line x1="12" y1="2" x2="12" y2="15"></line></svg>',
            upload: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>',
            trash: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>',
            edit: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>',
            list: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>',
            grid: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>',
            search: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>',
            filter: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>',
            alert: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3.05h16.94a2 2 0 0 0 1.71-3.05L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
            info: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>',
            refresh: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36M20.49 15a9 9 0 0 1-14.85 3.36"></path></svg>',
            'refresh-cw': '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L20.49 4"></path><path d="M20.49 15a9 9 0 0 1-14.85 3.36L3.51 20"></path></svg>',
            chart: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="2" x2="12" y2="22"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>',
            clock: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>',
        };

        function renderIcon(iconName) {
            return ICONS[iconName] || '';
        }

        window.app = null;

        document.addEventListener('DOMContentLoaded', () => {

            window.app = new CockpitApp();

            // Renderiza os ícones inline (SVG) marcados com data-icon
            document.querySelectorAll('[data-icon]').forEach(el => {
                const iconName = el.dataset.icon;
                if (ICONS[iconName]) {
                    el.innerHTML = ICONS[iconName];
                } else if (el.dataset.icon) {
                    console.warn(`Ícone não encontrado: ${iconName}`);
                }
            });

            // Garante barra de rolagem vertical quando o conteúdo excede a área visível
            setTimeout(() => {
                const contentArea = document.querySelector('.content-area');
                if (contentArea && contentArea.scrollHeight > contentArea.clientHeight) {
                    contentArea.style.overflowY = 'scroll';
                }
            }, 1000);
        });

        // Inicializar Lucide Icons após biblioteca carregar
        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
