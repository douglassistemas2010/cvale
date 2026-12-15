// ============================================
// RELATÓRIO HTML COMPARTILHÁVEL - panorama das demandas em arquivo único
// ============================================
// Gera um .html autossuficiente (sem Supabase, sem login): CSS, JavaScript, ícones, gráficos
// (SVG/HTML) e os dados ficam DENTRO do arquivo. Pode ser enviado por e-mail/Teams e aberto
// offline em qualquer navegador moderno. Visual no padrão oficial das apresentações C.Vale; a
// fonte Plus Jakarta Sans vem do Google Fonts só se houver internet (offline cai na Segoe UI).
//  - KPIs, gráficos (frente, status, categoria, prazo) e resumo por frente;
//  - lista de demandas separada por frente (C4C, SAP, ESG...) e, dentro dela, por categoria;
//  - filtros (frente, categoria, busca, concluídas) e detalhes com descrição e interações;
//  - mostra quando os dados foram atualizados e quando o relatório foi gerado.
// O histórico de auditoria NÃO entra (deixa o arquivo leve). Os prazos são calculados em
// relação à data de geração (é uma fotografia; não muda conforme o dia em que for aberto).
// Carregado DEPOIS de app.js; usado por CockpitApp.exportarRelatorioHtml().
const RelatorioHtml = (() => {
    'use strict';

    const ORDEM_FRENTES = ['C4C', 'SAP', 'ESG', 'Dev Interno', 'MKT', 'Outro'];
    const ALIAS_FRENTES = { 'SD': 'SAP', 'SAP SD': 'SAP', 'C4C Cloud': 'C4C', 'MKT Mosaic': 'MKT', 'Outros': 'Outro' };
    // Cores fixas (o relatório não tem as variáveis de tema do app)
    // Paleta do padrão oficial de apresentações C.Vale (navy/azul/ciano/dourado/ok)
    const COR_FRENTE = {
        // Mesmas cores de CORES_FRENTE do app (azul-céu, azul forte, verde, laranja, amarelo, cinza)
        'C4C': '#38bdf8', 'SAP': '#1d4ed8', 'ESG': '#15803d',
        'Dev Interno': '#f97316', 'MKT': '#facc15', 'Outro': '#6b7280'
    };
    // Ícones no estilo Lucide (traço 2, cantos arredondados), embutidos no arquivo
    const IC = {
        camadas: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
        caixa: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
        teste: '<path d="M9 3h6"/><path d="M10 3v6L4.6 18.4A1.75 1.75 0 0 0 6.1 21h11.8a1.75 1.75 0 0 0 1.5-2.6L14 9V3"/><path d="M7 15h10"/>',
        relogio: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
        chama: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
        ok: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
        sincronia: '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',
        arquivo: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
        calendario: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
        pizza: '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
        grade: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
        lista: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
        busca: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
        imprimir: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
        expandir: '<path d="m7 6 5 5 5-5"/><path d="m7 13 5 5 5-5"/>',
        limpar: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
        externo: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'
    };
    const ico = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ''}</svg>`;
    const COR_PRIORIDADE = { 'Crítica': '#dc2626', 'Alta': '#ea580c', 'Média': '#ca8a04', 'Baixa': '#16a34a' };

    function frenteCanonica(origem) {
        const nome = (origem && String(origem).trim()) || 'Outro';
        return ALIAS_FRENTES[nome] || nome;
    }

    // Logo da C.Vale embutida como data URL (só funciona servido por http; em file:// segue sem logo)
    async function carregarLogo(caminho) {
        try {
            const resp = await fetch(caminho, { cache: 'force-cache' });
            if (!resp.ok) return '';
            const blob = await resp.blob();
            return await new Promise((resolve) => {
                const leitor = new FileReader();
                leitor.onload = () => resolve(String(leitor.result || ''));
                leitor.onerror = () => resolve('');
                leitor.readAsDataURL(blob);
            });
        } catch (e) {
            return '';
        }
    }

    function montarPayload(demandas, meta) {
        const frentesPresentes = new Set(demandas.map(d => frenteCanonica(d.origem)));
        const frentes = [
            ...ORDEM_FRENTES.filter(f => frentesPresentes.has(f)),
            ...[...frentesPresentes].filter(f => !ORDEM_FRENTES.includes(f)).sort((a, b) => a.localeCompare(b, 'pt-BR'))
        ].map(nome => ({ nome, cor: COR_FRENTE[nome] || COR_FRENTE.Outro }));

        const tiposPresentes = new Set(demandas.map(d => d.tipo || 'Sem categoria'));
        const tipos = [
            ...(meta.tipos || []).filter(t => tiposPresentes.has(t)),
            ...[...tiposPresentes].filter(t => !(meta.tipos || []).includes(t)).sort((a, b) => a.localeCompare(b, 'pt-BR'))
        ];

        const lista = demandas.map(d => ({
            numero: String(d.numero || ''),
            ticket: String(d.numeroTicket || ''),
            css: String(d.numeroCss || ''),
            link: meta.urlTicket ? meta.urlTicket(d.numeroTicket || d.numero) : '',
            titulo: String(d.titulo || ''),
            descricao: String(d.descricao || ''),
            tipo: d.tipo || 'Sem categoria',
            status: String(d.status || ''),
            prioridade: String(d.prioridade || ''),
            frente: frenteCanonica(d.origem),
            sistema: String(d.sistema || ''),
            solicitante: String(d.solicitante || ''),
            responsavel: String(d.responsavel || ''),
            abertura: String(d.dataAbertura || ''),
            vencimento: String(d.vencimento || ''),
            conclusao: String(d.dataConclusao || ''),
            progresso: Math.max(0, Math.min(100, Number(meta.progresso ? meta.progresso(d) : d.progresso) || 0)),
            ordem: d.numeroOrdem === '' || d.numeroOrdem === null || d.numeroOrdem === undefined ? null : Number(d.numeroOrdem),
            notas: (Array.isArray(d.notas) ? d.notas : [])
                .filter(n => n && String(n.texto || '').trim())
                .map(n => ({ autor: String(n.autor || ''), em: n.em || '', texto: String(n.texto || '') }))
                .sort((a, b) => String(b.em).localeCompare(String(a.em)))
        }));

        return {
            versao: 1,
            geradoEm: new Date().toISOString(),
            dadosAtualizadoEm: meta.dadosAtualizadoEm || null,
            dadosOrigem: meta.dadosOrigem || '',
            responsavel: meta.responsavel || '',
            frentes,
            tipos,
            coresStatus: meta.coresStatus || {},
            coresTipo: meta.coresTipo || {},
            coresPrioridade: COR_PRIORIDADE,
            prioridades: meta.prioridades || ['Crítica', 'Alta', 'Média', 'Baixa'],
            statusTeste: meta.statusTeste || [],
            demandas: lista
        };
    }

    // ===== Código que roda DENTRO do relatório (serializado com toString; não usa nada daqui de fora) =====
    function runtime(IC) {
        'use strict';
        const D = JSON.parse(document.getElementById('dados-relatorio').textContent);
        const $ = (sel) => document.querySelector(sel);
        const ico = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ''}</svg>`;
        const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[c]));
        const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ');
        const DIA = 86400000;
        const ref = new Date(D.geradoEm);
        const hoje = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
        const dataLocal = (s) => {
            const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
            return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
        };
        const fmtData = (s) => {
            const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
            return m ? `${m[3]}/${m[2]}/${m[1]}` : '—';
        };
        const fmtDataHora = (iso) => {
            const t = iso ? new Date(iso) : null;
            if (!t || isNaN(t.getTime())) return '';
            return t.toLocaleDateString('pt-BR') + ' às ' + t.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        };
        const corFrente = Object.fromEntries(D.frentes.map(f => [f.nome, f.cor]));
        const corStatus = (s) => D.coresStatus[s] || '#64748b';
        // Texto do selo sólido de status: branco se atingir 4,5:1 sobre a cor, senão grafite.
        const textoStatus = (s) => {
            const m = /^#?([0-9a-f]{6})$/i.exec(corStatus(s));
            if (!m) return '#fff';
            const c = (i) => { const v = parseInt(m[1].substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
            const lum = 0.2126 * c(0) + 0.7152 * c(2) + 0.0722 * c(4);
            return 1.05 / (lum + 0.05) >= 4.5 ? '#fff' : '#1f2937';
        };
        const corTipo = (t) => D.coresTipo[t] || '#64748b';

        function prazo(d) {
            if (d.status === 'Concluído') return { k: 'ok', txt: 'Concluída' };
            if (d.status === 'Pausado') return { k: 'sem', txt: 'Pausada' };
            const v = dataLocal(d.vencimento);
            if (!v) return { k: 'sem', txt: 'Sem prazo' };
            const dias = Math.round((v - hoje) / DIA);
            if (dias < 0) return { k: 'atraso', txt: `Atrasada ${-dias}d` };
            if (dias === 0) return { k: 'hoje', txt: 'Vence hoje' };
            if (dias <= 3) return { k: 'breve', txt: `Vence em ${dias}d` };
            return { k: 'emdia', txt: `Em dia · ${dias}d` };
        }
        D.demandas.forEach(d => {
            d._prazo = prazo(d);
            d._aberta = d.status !== 'Concluído';
            d._teste = D.statusTeste.includes(d.status);
            d._busca = norm([d.numero, d.ticket, d.css, d.titulo, d.descricao, d.tipo, d.status, d.prioridade,
                d.frente, d.sistema, d.solicitante, d.responsavel, d.notas.map(n => n.texto + ' ' + n.autor).join(' ')].join(' '));
        });

        // ---------- Cabeçalho ----------
        $('#atualizadoEm').textContent = D.dadosAtualizadoEm ? fmtDataHora(D.dadosAtualizadoEm) : 'não informado';
        $('#atualizadoRotulo').textContent = D.dadosOrigem === 'registro' ? 'Último registro em' : 'Dados atualizados em';
        $('#geradoEm').textContent = fmtDataHora(D.geradoEm);
        document.querySelectorAll('.refPrazo').forEach(el => { el.textContent = hoje.toLocaleDateString('pt-BR'); });
        if (D.responsavel) $('#responsavel').textContent = D.responsavel;
        $('#frentesLinha').innerHTML = D.frentes.map(f => esc(f.nome)).join('<i>·</i>');

        // ---------- KPIs ----------
        const todas = D.demandas;
        const abertas = todas.filter(d => d._aberta);
        const kpi = {
            total: todas.length,
            abertas: abertas.length,
            teste: abertas.filter(d => d._teste).length,
            atrasadas: abertas.filter(d => d._prazo.k === 'atraso').length,
            criticas: abertas.filter(d => d.prioridade === 'Crítica' || d.prioridade === 'Alta').length,
            concluidas: todas.length - abertas.length
        };
        const pct = (a, b) => b ? Math.round((a / b) * 100) : 0;
        const KPIS = [
            { rot: 'Total de demandas', val: kpi.total, sub: `${D.frentes.length} frente(s)`, cls: 'navy', ic: 'camadas' },
            { rot: 'Em aberto', val: kpi.abertas, sub: `${pct(kpi.abertas, kpi.total)}% do total`, cls: 'azul', ic: 'caixa' },
            { rot: 'Em teste / validação', val: kpi.teste, sub: 'testes, deploy e produção', cls: 'ciano', ic: 'teste' },
            { rot: 'Atrasadas', val: kpi.atrasadas, sub: kpi.atrasadas ? 'precisam de atenção' : 'nenhuma atrasada', cls: kpi.atrasadas ? 'vermelho' : 'verde', ic: 'relogio' },
            { rot: 'Críticas / Alta', val: kpi.criticas, sub: 'em aberto', cls: 'laranja', ic: 'chama' },
            { rot: 'Concluídas', val: kpi.concluidas, sub: `${pct(kpi.concluidas, kpi.total)}% de entrega`, cls: 'verde', ic: 'ok' }
        ];
        $('#kpis').innerHTML = KPIS.map((k, i) => `
            <div class="kpi kpi-${k.cls} rise" style="--d:${i + 2}"><span class="kpi-ic">${ico(k.ic)}</span>
            <span class="kpi-rot">${esc(k.rot)}</span><b>${k.val}</b><small>${esc(k.sub)}</small></div>`).join('');

        // ---------- Gráficos ----------
        function rosca(itens, centro, rotuloCentro) {
            const total = itens.reduce((s, i) => s + i.valor, 0);
            const R = 42, C = 2 * Math.PI * R;
            let acumulado = 0;
            const arcos = total ? itens.filter(i => i.valor > 0).map(i => {
                const tam = (i.valor / total) * C;
                const arco = `<circle r="${R}" cx="60" cy="60" fill="none" stroke="${esc(i.cor)}" stroke-width="16"
                    stroke-dasharray="${tam.toFixed(2)} ${(C - tam).toFixed(2)}" stroke-dashoffset="${(-acumulado).toFixed(2)}"><title>${esc(i.rot)}: ${i.valor}</title></circle>`;
                acumulado += tam;
                return arco;
            }).join('') : `<circle r="${R}" cx="60" cy="60" fill="none" stroke="#e2e8f0" stroke-width="16"/>`;
            const legenda = itens.map(i => `
                <li><i style="background:${esc(i.cor)}"></i><span>${esc(i.rot)}</span><b>${i.valor}</b><em>${pct(i.valor, total)}%</em></li>`).join('');
            return `<div class="rosca"><svg viewBox="0 0 120 120" role="img" aria-label="${esc(rotuloCentro)}">
                <g transform="rotate(-90 60 60)">${arcos}</g>
                <text x="60" y="58" text-anchor="middle" class="rosca-num">${centro}</text>
                <text x="60" y="74" text-anchor="middle" class="rosca-rot">${esc(rotuloCentro)}</text></svg>
                <ul class="legenda">${legenda}</ul></div>`;
        }
        function barras(itens) {
            const max = Math.max(1, ...itens.map(i => i.valor));
            return `<ul class="barras">${itens.map(i => `
                <li><span class="b-rot" title="${esc(i.rot)}">${esc(i.rot)}</span>
                <span class="b-trilho"><i style="width:${(i.valor / max) * 100}%;background:${esc(i.cor)}${i.valor ? ';min-width:3px' : ''}"></i></span>
                <b>${i.valor}</b></li>`).join('')}</ul>`;
        }
        const contar = (lista, chave) => lista.reduce((m, d) => (m[d[chave]] = (m[d[chave]] || 0) + 1, m), {});

        const porFrente = contar(abertas, 'frente');
        $('#gFrente').innerHTML = rosca(D.frentes.map(f => ({ rot: f.nome, valor: porFrente[f.nome] || 0, cor: f.cor })), kpi.abertas, 'em aberto');

        const porStatus = contar(todas, 'status');
        $('#gStatus').innerHTML = barras(Object.keys(porStatus)
            .sort((a, b) => porStatus[b] - porStatus[a] || a.localeCompare(b, 'pt-BR'))
            .map(s => ({ rot: s, valor: porStatus[s], cor: corStatus(s) })));

        const porTipo = contar(todas, 'tipo');
        $('#gTipo').innerHTML = barras(D.tipos.map(t => ({ rot: t, valor: porTipo[t] || 0, cor: corTipo(t) }))
            .sort((a, b) => b.valor - a.valor));

        const FAIXAS = [
            { k: 'atraso', rot: 'Atrasadas', cor: '#dc2626' },
            { k: 'hoje', rot: 'Vencem hoje', cor: '#ea580c' },
            { k: 'breve', rot: 'Vencem em até 3 dias', cor: '#ca8a04' },
            { k: 'emdia', rot: 'Em dia', cor: '#2563eb' },
            { k: 'sem', rot: 'Sem prazo / pausadas', cor: '#94a3b8' }
        ];
        const porPrazo = contar(abertas.map(d => ({ k: d._prazo.k })), 'k');
        const totAb = Math.max(1, abertas.length);
        $('#gPrazo').innerHTML = `
            <div class="empilhada">${FAIXAS.filter(f => porPrazo[f.k]).map(f =>
                `<i style="width:${(porPrazo[f.k] / totAb) * 100}%;background:${f.cor}" title="${esc(f.rot)}: ${porPrazo[f.k]}"></i>`).join('') || '<i style="width:100%;background:#e2e8f0"></i>'}</div>
            <ul class="legenda legenda-linha">${FAIXAS.map(f => `
                <li><i style="background:${f.cor}"></i><span>${esc(f.rot)}</span><b>${porPrazo[f.k] || 0}</b></li>`).join('')}</ul>
            ${barras(D.prioridades.map(p => ({ rot: p, valor: abertas.filter(d => d.prioridade === p).length, cor: D.coresPrioridade[p] || '#64748b' })))}
            <p class="nota-graf">Prioridade das demandas em aberto</p>`;

        // ---------- Resumo por frente ----------
        $('#frentes').innerHTML = D.frentes.map(f => {
            const ds = todas.filter(d => d.frente === f.nome);
            const ab = ds.filter(d => d._aberta);
            const conc = ds.length - ab.length;
            const atr = ab.filter(d => d._prazo.k === 'atraso').length;
            const tst = ab.filter(d => d._teste).length;
            return `<button type="button" class="frente-card" data-frente="${esc(f.nome)}" style="--c:${esc(f.cor)}" title="Ver as demandas de ${esc(f.nome)}">
                <span class="fc-nome">${esc(f.nome)}</span>
                <span class="fc-total"><b>${ds.length}</b> demanda(s)</span>
                <span class="fc-linha"><span>Em aberto <b>${ab.length}</b></span><span>Em teste <b>${tst}</b></span>
                <span class="${atr ? 'fc-alerta' : ''}">Atrasadas <b>${atr}</b></span></span>
                <span class="fc-barra" title="${pct(conc, ds.length)}% concluído"><i style="width:${pct(conc, ds.length)}%"></i></span>
                <span class="fc-pct">${pct(conc, ds.length)}% concluído</span>
            </button>`;
        }).join('');

        // ---------- Filtros e lista ----------
        const filtro = { frente: '', tipo: '', busca: '', concluidas: false };
        const chips = (alvo, valores, chave, todosRot) => {
            $(alvo).innerHTML = [`<button type="button" class="chip" data-${chave}="">${esc(todosRot)}</button>`,
                ...valores.map(v => `<button type="button" class="chip" data-${chave}="${esc(v.nome)}" style="--c:${esc(v.cor)}"><i></i>${esc(v.nome)}</button>`)].join('');
        };
        chips('#chipsFrente', D.frentes, 'frente', 'Todas as frentes');
        chips('#chipsTipo', D.tipos.map(t => ({ nome: t, cor: corTipo(t) })), 'tipo', 'Todas as categorias');

        const ordenar = (a, b) => (a._aberta === b._aberta ? 0 : a._aberta ? -1 : 1)
            || ((a.ordem ?? 9999) - (b.ordem ?? 9999))
            || String(a.vencimento || '9999').localeCompare(String(b.vencimento || '9999'))
            || a.titulo.localeCompare(b.titulo, 'pt-BR');

        // Uma demanda = uma linha da lista. Nº e botão "Central" abrem o chamado na Central de
        // Serviços; clicar no resto da linha expande os detalhes.
        function linha(d) {
            const pz = d._prazo;
            const refs = [
                d.ticket && d.ticket !== d.numero ? `Ticket ${esc(d.ticket)}` : '',
                d.css && d.css !== d.numero ? `CSS ${esc(d.css)}` : ''
            ].filter(Boolean).join(' · ');
            const abrir = (conteudo, cls, rotulo) => d.link
                ? `<a class="${cls}" href="${esc(d.link)}" target="_blank" rel="noopener noreferrer" title="Abrir o chamado ${esc(d.numero)} na Central de Serviços" aria-label="${esc(rotulo)}">${conteudo}</a>`
                : '';
            const numero = abrir(`#${esc(d.numero)}`, 'num num-link', `Abrir o chamado ${d.numero} na Central de Serviços`)
                || `<span class="num">#${esc(d.numero)}</span>`;
            const acao = abrir(`${ico('externo')}<span>Central</span>`, 'btn-central', `Abrir o chamado ${d.numero} na Central de Serviços`)
                || '<span class="sem-link" title="Número sem chamado na Central de Serviços">sem chamado</span>';
            const link = abrir(`${ico('externo')}Abrir chamado na Central de Serviços`, 'lk', `Abrir o chamado ${d.numero} na Central de Serviços`);
            const campos = [
                ['Abertura', fmtData(d.abertura)], ['Vencimento', fmtData(d.vencimento)],
                ['Conclusão', d.conclusao ? fmtData(d.conclusao) : ''], ['Responsável', d.responsavel],
                ['Solicitante', d.solicitante], ['Sistema', d.sistema],
                ['Priorização', d.ordem === null || isNaN(d.ordem) ? '' : String(d.ordem)]
            ].filter(c => c[1] && c[1] !== '—');
            const notas = d.notas.length ? `<div class="notas"><h5>Interações (${d.notas.length})</h5>${d.notas.map(n => `
                <div class="nota"><div class="nota-cab"><b>${esc(n.autor || 'Registro')}</b><span>${esc(fmtDataHora(n.em) || 'sem data')}</span></div>
                <p>${esc(n.texto)}</p></div>`).join('')}</div>` : '<p class="vazio-mini">Sem interações registradas.</p>';
            const sub = [refs, d.responsavel ? esc(d.responsavel) : '', d.sistema ? esc(d.sistema) : ''].filter(Boolean).join(' · ');
            return `<details class="dem${d._aberta ? '' : ' dem-ok'}" style="--st:${esc(corStatus(d.status))}">
                <summary class="lin">
                    <span class="c-seta" aria-hidden="true"></span>
                    <span class="c-num">${numero}</span>
                    <span class="c-tit"><b>${esc(d.titulo || '(sem título)')}</b>${sub ? `<small>${sub}</small>` : ''}</span>
                    <span class="c-st"><span class="pill pill-st" style="--p:${esc(corStatus(d.status))};--t:${textoStatus(d.status)}">${esc(d.status)}</span></span>
                    <span class="c-pri">${d.prioridade ? `<span class="pill pill-linha" style="--p:${esc(D.coresPrioridade[d.prioridade] || '#64748b')}">${esc(d.prioridade)}</span>` : ''}</span>
                    <span class="c-venc"><b>${esc(fmtData(d.vencimento))}</b><span class="prazo prazo-${pz.k}">${esc(pz.txt)}</span></span>
                    <span class="c-prog"><span class="prog-trilho"><i style="width:${d.progresso}%"></i></span>${d.progresso}%</span>
                    <span class="c-acao">${acao}</span>
                </summary>
                <div class="dem-corpo">
                    ${d.descricao ? `<p class="desc">${esc(d.descricao)}</p>` : ''}
                    <dl class="campos">${campos.map(c => `<div><dt>${esc(c[0])}</dt><dd>${esc(c[1])}</dd></div>`).join('')}</dl>
                    ${link}
                    ${notas}
                </div>
            </details>`;
        }

        function renderLista() {
            const termos = norm(filtro.busca).split(/\s+/).filter(Boolean);
            const visiveis = todas.filter(d =>
                (filtro.concluidas || d._aberta) &&
                (!filtro.frente || d.frente === filtro.frente) &&
                (!filtro.tipo || d.tipo === filtro.tipo) &&
                termos.every(t => d._busca.includes(t)));

            document.querySelectorAll('#chipsFrente .chip').forEach(c => c.classList.toggle('ativo', c.dataset.frente === filtro.frente));
            document.querySelectorAll('#chipsTipo .chip').forEach(c => c.classList.toggle('ativo', c.dataset.tipo === filtro.tipo));
            $('#contador').textContent = `${visiveis.length} de ${todas.length} demanda(s)`;

            if (!visiveis.length) {
                $('#lista').innerHTML = `<div class="vazio"><b>Nenhuma demanda encontrada.</b>
                    <span>Ajuste a busca ou os filtros.</span><button type="button" class="btn" id="limparVazio">Limpar filtros</button></div>`;
                return;
            }
            $('#lista').innerHTML = D.frentes.map(f => {
                const daFrente = visiveis.filter(d => d.frente === f.nome);
                if (!daFrente.length) return '';
                const atr = daFrente.filter(d => d._prazo.k === 'atraso').length;
                const grupos = D.tipos.map(t => {
                    const itens = daFrente.filter(d => d.tipo === t).sort(ordenar);
                    if (!itens.length) return '';
                    return `<div class="cat"><h4><i style="background:${esc(corTipo(t))}"></i>${esc(t)}<span>${itens.length}</span></h4>
                        <div class="tabela" role="list">
                            <div class="lin lin-cab" aria-hidden="true"><span></span><span>Nº</span><span>Demanda</span><span>Status</span>
                            <span>Prioridade</span><span>Vencimento</span><span>Progresso</span><span>Chamado</span></div>
                            ${itens.map(linha).join('')}
                        </div></div>`;
                }).join('');
                return `<section class="frente" id="frente-${esc(norm(f.nome).replace(/\s+/g, '-'))}" style="--c:${esc(f.cor)}">
                    <header><span class="fr-ic">${ico('camadas')}</span><h3>${esc(f.nome)}</h3><span>${daFrente.length} demanda(s)${atr ? ` · <b class="alerta">${atr} atrasada(s)</b>` : ''}</span></header>
                    ${grupos}</section>`;
            }).join('');
        }

        document.addEventListener('click', (e) => {
            const alvo = e.target.closest('[data-frente], [data-tipo], #limparVazio, #limparFiltros, #btnImprimir, #btnExpandir');
            if (!alvo) return;
            if (alvo.id === 'btnImprimir') { window.print(); return; }
            if (alvo.id === 'btnExpandir') {
                const abrir = alvo.dataset.estado !== 'aberto';
                document.querySelectorAll('#lista details').forEach(d => { d.open = abrir; });
                alvo.dataset.estado = abrir ? 'aberto' : '';
                alvo.querySelector('span').textContent = abrir ? 'Recolher detalhes' : 'Expandir detalhes';
                return;
            }
            if (alvo.id === 'limparVazio' || alvo.id === 'limparFiltros') {
                Object.assign(filtro, { frente: '', tipo: '', busca: '' });
                $('#busca').value = '';
            } else if ('frente' in alvo.dataset) {
                filtro.frente = alvo.dataset.frente;
                if (alvo.classList.contains('frente-card')) {
                    // Card do resumo: mostra a frente inteira (sem categoria/busca); se ela só tem
                    // concluídas, liga "Mostrar concluídas" para a lista não aparecer vazia.
                    Object.assign(filtro, { tipo: '', busca: '' });
                    $('#busca').value = '';
                    if (!filtro.concluidas && !todas.some(d => d._aberta && d.frente === filtro.frente)) {
                        filtro.concluidas = true;
                        $('#concluidas').checked = true;
                    }
                    renderLista();
                    $('#demandas').scrollIntoView({ behavior: 'smooth', block: 'start' });
                    return;
                }
            } else if ('tipo' in alvo.dataset) {
                filtro.tipo = alvo.dataset.tipo;
            }
            renderLista();
        });
        $('#busca').addEventListener('input', (e) => { filtro.busca = e.target.value; renderLista(); });
        $('#concluidas').addEventListener('change', (e) => { filtro.concluidas = e.target.checked; renderLista(); });
        // Impressão/PDF: abre todos os detalhes e mostra também as concluídas
        window.addEventListener('beforeprint', () => document.querySelectorAll('#lista details').forEach(d => { d.dataset.antes = d.open ? '1' : ''; d.open = true; }));
        window.addEventListener('afterprint', () => document.querySelectorAll('#lista details').forEach(d => { d.open = d.dataset.antes === '1'; }));
        renderLista();
    }

    // Padrão visual oficial C.Vale (mesma linguagem do Treinamento Prático C4C): navy/azul/ciano,
    // Plus Jakarta Sans, capa escura com cards de vidro, kicker ciano, painéis arredondados.
    const CSS = `
:root{--navy:#003a5c;--navy2:#00294a;--azul:#005a9c;--ciano:#00a9dc;--ceu:#e4f0f8;--papel:#f4f8fc;--ink:#16293d;--muted:#5b7088;
--ouro:#f5c242;--okc:#14966b;--linha:#dde7f1;--card:#fff;--sombra:0 16px 38px rgba(0,60,110,.10);
--azul2:var(--azul);--fonte:"Plus Jakarta Sans","Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,sans-serif}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;font-family:var(--fonte);color:var(--ink);background:var(--papel);font-size:14px;line-height:1.45;-webkit-font-smoothing:antialiased}
svg.i{width:1em;height:1em;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
/* Largura e margem laterais fluidas: a margem cresce com a tela (16px no celular → 56px em monitor largo)
   e o conteúdo vai até 1560px, sem a faixa vazia que sobrava dos lados em 1920px. */
.wrap{--gutter:clamp(16px,3.2vw,56px);max-width:1560px;margin:0 auto;padding:0 var(--gutter) 40px}
/* ---- Capa escura (padrão .dark + .split .right das apresentações) ---- */
.topo{position:relative;overflow:hidden;color:#fff;padding:30px 0 96px;background:linear-gradient(135deg,var(--navy2),var(--navy) 55%,#04507f)}
.topo::before{content:"";position:absolute;left:0;right:0;top:0;height:6px;background:linear-gradient(90deg,var(--azul),var(--ciano));pointer-events:none}
.topo::after{content:"";position:absolute;right:-8%;top:-40%;width:58%;height:180%;pointer-events:none;transform:skewX(-14deg);
background:radial-gradient(circle at 25% 30%,rgba(255,255,255,.18),transparent 45%),repeating-linear-gradient(115deg,rgba(255,255,255,.05) 0 2px,transparent 2px 36px),
linear-gradient(160deg,rgba(10,111,181,.55),rgba(0,169,220,.35))}
.topo .wrap{position:relative;z-index:1;padding-bottom:0;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(280px,.9fr);gap:32px;align-items:center}
.marca{display:flex;flex-direction:column;gap:0}
.logos{display:flex;align-items:center;gap:16px;margin-bottom:22px}
.logos .logo{background:rgba(255,255,255,.95);border-radius:14px;padding:8px 14px;display:flex;align-items:center;box-shadow:0 10px 26px rgba(0,20,40,.25)}
.logos .logo img{height:34px;display:block}
.logos .sep{width:2px;height:30px;background:rgba(255,255,255,.3)}
.logos .prod{font-weight:800;font-size:14px;letter-spacing:.02em;color:#cfe6f4}
.chip-tag{font-size:12px;font-weight:800;letter-spacing:.18em;color:#7fd8f5;text-transform:uppercase}
h1{margin:8px 0 0;font-size:42px;line-height:1.05;font-weight:800;letter-spacing:-.03em}
.sub{font-size:17px;font-weight:700;color:#cfe6f4;margin-top:12px}
.accent-line{width:140px;height:6px;border-radius:99px;background:var(--ciano);margin:20px 0 16px}
.steps-line{font-size:15px;font-weight:700;color:#fff;letter-spacing:.02em}.steps-line i{font-style:normal;color:#7fd8f5;margin:0 10px}
.datas{display:flex;flex-direction:column;gap:12px}
.glass{background:linear-gradient(145deg,rgba(255,255,255,.30),rgba(255,255,255,.10));border:1.5px solid rgba(255,255,255,.5);
backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 18px 40px rgba(0,30,60,.28),inset 0 1px 0 rgba(255,255,255,.55);
border-radius:22px;color:#fff;display:flex;align-items:center;gap:14px;padding:14px 18px}
.datas .glass:nth-child(2){margin-left:22px}.datas .glass:nth-child(3){margin-left:44px}
.glass .ic{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;background:rgba(255,255,255,.92);color:var(--azul);font-size:22px;flex:none}
.glass small{display:block;font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#bfe6f7}
.glass b{display:block;font-size:17px;font-weight:800;letter-spacing:-.01em}
.glass.destaque{border-color:rgba(245,194,66,.85)}.glass.destaque .ic{background:var(--ouro);color:var(--navy2)}
/* ---- KPIs ---- */
main.wrap{margin-top:-62px;position:relative;z-index:2}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:14px}
.kpi{position:relative;overflow:hidden;background:var(--card);border-radius:24px;padding:16px 18px 14px;box-shadow:var(--sombra);border:1px solid var(--linha);
display:flex;flex-direction:column;gap:2px}
.kpi::after{content:"";position:absolute;right:-30px;top:-30px;width:110px;height:110px;border-radius:50%;pointer-events:none;
background:radial-gradient(circle,color-mix(in srgb,var(--k) 16%,transparent),transparent 70%)}
.kpi-ic{display:grid;place-items:center;width:38px;height:38px;border-radius:12px;font-size:19px;margin-bottom:8px;
color:var(--k);background:color-mix(in srgb,var(--k) 12%,#fff)}
.kpi-rot{font-size:12px;color:var(--muted);font-weight:700}.kpi b{font-size:34px;line-height:1.1;font-weight:800;letter-spacing:-.03em;color:var(--ink)}
.kpi small{font-size:11.5px;color:var(--muted);font-weight:600}
.kpi-navy{--k:#003a5c}.kpi-azul{--k:#005a9c}.kpi-ciano{--k:#0090bd}.kpi-vermelho{--k:#d92d20}.kpi-laranja{--k:#d97706}.kpi-verde{--k:#14966b}
/* ---- Títulos de seção (kicker ciano + título) ---- */
.secao{margin:38px 0 14px}
.kicker{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:800;letter-spacing:.16em;color:var(--ciano);text-transform:uppercase}
.kicker svg{font-size:16px;stroke-width:2.4}
h2{font-size:26px;margin:4px 0 0;font-weight:800;letter-spacing:-.02em;color:var(--ink)}
.graficos{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px}
.painel{position:relative;overflow:hidden;background:var(--card);border:1px solid var(--linha);border-radius:28px;padding:20px 22px;box-shadow:var(--sombra)}
.painel::before{content:"";position:absolute;left:0;right:0;top:0;height:5px;background:linear-gradient(90deg,var(--azul),var(--ciano));pointer-events:none}
.painel h3{margin:4px 0 14px;font-size:12px;font-weight:800;color:var(--azul);text-transform:uppercase;letter-spacing:.12em}
.rosca{display:flex;align-items:center;gap:16px;flex-wrap:wrap}.rosca svg{width:140px;height:140px;flex:none}
.rosca circle{transition:opacity .2s}.rosca circle:hover{opacity:.75}
.rosca-num{font-size:24px;font-weight:800;fill:var(--ink)}.rosca-rot{font-size:9px;fill:var(--muted);font-weight:600}
.legenda{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;flex:1;min-width:140px}
.legenda li{display:flex;align-items:center;gap:8px;font-size:13px}.legenda i{width:10px;height:10px;border-radius:3px;flex:none}
.legenda span{flex:1}.legenda b{font-weight:800}.legenda em{font-style:normal;color:var(--muted);font-size:12px;width:36px;text-align:right}
.legenda-linha{flex-direction:row;flex-wrap:wrap;gap:6px 14px;margin:10px 0 14px}.legenda-linha span{flex:none}
.barras{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px}
.barras li{display:grid;grid-template-columns:minmax(90px,150px) 1fr 30px;align-items:center;gap:10px;font-size:12.5px}
.b-rot{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.barras b{text-align:right;font-weight:800}
.b-trilho{height:10px;background:#eef3f9;border-radius:99px;overflow:hidden}.b-trilho i{display:block;height:100%;border-radius:99px}
.empilhada{display:flex;height:16px;border-radius:99px;overflow:hidden;background:#eef3f9}.empilhada i{display:block;height:100%}
.nota-graf{margin:8px 0 0;font-size:11.5px;color:var(--muted)}
.frentes{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}
.frente-card{all:unset;position:relative;overflow:hidden;box-sizing:border-box;cursor:pointer;background:var(--card);border:1px solid var(--linha);border-radius:24px;padding:18px 18px 16px;
display:flex;flex-direction:column;gap:7px;box-shadow:var(--sombra);transition:transform .15s,box-shadow .15s}
.frente-card::before{content:"";position:absolute;left:0;right:0;top:0;height:5px;background:var(--c);pointer-events:none}
.frente-card::after{content:"";position:absolute;right:-40px;top:-40px;width:130px;height:130px;border-radius:50%;pointer-events:none;
background:radial-gradient(circle,color-mix(in srgb,var(--c) 14%,transparent),transparent 70%)}
.frente-card:hover,.frente-card:focus-visible{transform:translateY(-3px);box-shadow:0 22px 44px rgba(0,60,110,.16)}
.frente-card:focus-visible{outline:3px solid var(--ouro);outline-offset:2px}
.fc-nome{font-weight:800;font-size:20px;letter-spacing:-.02em;color:var(--c)}.fc-total{font-size:12.5px;color:var(--muted)}.fc-total b{color:var(--ink);font-size:16px}
.fc-linha{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;color:var(--muted)}.fc-linha b{color:var(--ink)}.fc-alerta b{color:#d92d20}
.fc-barra{height:8px;background:var(--ceu);border-radius:99px;overflow:hidden;margin-top:2px}.fc-barra i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--c),color-mix(in srgb,var(--c) 60%,#fff))}
.fc-pct{font-size:11.5px;color:var(--muted);font-weight:600}
.filtros{position:sticky;top:0;z-index:5;background:rgba(244,248,252,.86);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);padding:12px 0;display:flex;flex-direction:column;gap:10px;border-bottom:1px solid var(--linha)}
.linha-f{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.campo-busca{flex:1;min-width:220px;position:relative;display:flex;align-items:center}
.campo-busca svg{position:absolute;left:14px;font-size:17px;color:var(--muted);pointer-events:none}
.busca{width:100%;height:42px;border:1px solid #cddbe8;border-radius:14px;padding:0 14px 0 40px;font:inherit;background:#fff;color:var(--ink);box-shadow:0 2px 8px rgba(0,60,110,.04)}
.busca:focus{outline:3px solid color-mix(in srgb,var(--ciano) 45%,#fff);border-color:var(--ciano)}
.chip{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:7px 13px;border-radius:999px;background:#fff;border:1px solid #d3e0ec;font-size:12.5px;font-weight:700;color:var(--ink);transition:background .15s,border-color .15s}
.chip i{width:8px;height:8px;border-radius:50%;background:var(--c)}
.chip:hover{border-color:var(--ciano)}.chip:focus-visible{outline:3px solid var(--ouro);outline-offset:1px}
.chip.ativo{background:var(--navy);border-color:var(--navy);color:#fff}.chip.ativo i{box-shadow:0 0 0 2px #fff}
.switch{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;cursor:pointer;user-select:none}
.switch input{appearance:none;width:38px;height:22px;border-radius:99px;background:#c5d3e0;position:relative;cursor:pointer;transition:background .2s;margin:0}
.switch input::after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .2s;box-shadow:0 1px 3px rgba(0,0,0,.2)}
.switch input:checked{background:var(--ciano)}.switch input:checked::after{transform:translateX(16px)}
.switch input:focus-visible{outline:3px solid var(--ouro);outline-offset:2px}
.acoes{display:inline-flex;flex-wrap:wrap;gap:8px}
.contador{margin-left:auto;font-size:12.5px;color:var(--muted);font-weight:700}
.btn{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 15px;border-radius:12px;background:#fff;border:1px solid #cddbe8;font-size:12.5px;font-weight:800;color:var(--azul);transition:background .15s,transform .15s}
.btn svg{font-size:16px}.btn:hover{background:var(--ceu)}.btn:focus-visible{outline:3px solid var(--ouro);outline-offset:1px}
.btn.solid{background:linear-gradient(90deg,#0a6fb5,var(--ciano));border-color:transparent;color:#fff;box-shadow:0 6px 16px rgba(0,110,180,.25)}
.btn.solid:hover{transform:translateY(-1px)}
.frente{position:relative;overflow:hidden;margin-top:22px;background:var(--card);border:1px solid var(--linha);border-radius:28px;padding:10px 22px 22px;box-shadow:var(--sombra)}
.frente::before{content:"";position:absolute;left:0;right:0;top:0;height:6px;background:linear-gradient(90deg,var(--c),color-mix(in srgb,var(--c) 45%,#fff));pointer-events:none}
.frente>header{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:14px 0 4px}
.fr-ic{display:grid;place-items:center;width:40px;height:40px;border-radius:13px;font-size:20px;color:var(--c);background:color-mix(in srgb,var(--c) 12%,#fff)}
.frente h3{margin:0;font-size:24px;font-weight:800;letter-spacing:-.02em;color:var(--ink)}.frente>header span{color:var(--muted);font-size:13px;font-weight:600}
.alerta{color:#d92d20}
.cat h4{display:flex;align-items:center;gap:8px;margin:18px 0 10px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.12em;color:var(--azul)}
.cat h4 i{width:10px;height:10px;border-radius:3px}.cat h4 span{background:var(--ceu);color:var(--ink);border-radius:99px;padding:1px 9px;font-size:11.5px;letter-spacing:0}
/* ---- Lista de demandas (linhas) ---- */
.tabela{border:1px solid var(--linha);border-radius:18px;overflow:hidden;background:#fff}
.lin{display:grid;grid-template-columns:18px 92px minmax(0,1fr) 168px 92px 138px 112px 108px;gap:12px;align-items:center;padding:11px 16px}
.lin-cab{background:var(--papel);border-bottom:1px solid var(--linha);border-left:4px solid transparent;font-size:10.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);padding-top:9px;padding-bottom:9px}
.dem{border-bottom:1px solid var(--linha);border-left:4px solid var(--st);transition:background .15s}
.dem:last-child{border-bottom:0}
.dem:hover{background:#f7fbfe}.dem[open]{background:#fbfdff}
.dem-ok>summary{opacity:.72}
.dem summary{list-style:none;cursor:pointer}
.dem summary::-webkit-details-marker{display:none}.dem summary:focus-visible{outline:3px solid var(--ouro);outline-offset:-3px}
.c-seta::before{content:"";display:block;width:7px;height:7px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:rotate(-45deg);transition:transform .15s}
.dem[open] .c-seta::before{transform:rotate(45deg)}
.num{font-weight:800;color:var(--azul);font-size:12.5px;white-space:nowrap}
.num-link{text-decoration:none;border-bottom:1.5px dashed color-mix(in srgb,var(--ciano) 60%,#fff)}.num-link:hover{color:var(--ciano);border-bottom-style:solid}
.num-link:focus-visible,.btn-central:focus-visible{outline:3px solid var(--ouro);outline-offset:2px;border-radius:6px}
.c-tit{display:flex;flex-direction:column;min-width:0}
.c-tit b{font-weight:800;font-size:13.5px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.c-tit small{font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.c-st .pill{display:inline-block;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;vertical-align:middle}
.c-venc{display:flex;flex-direction:column;align-items:flex-start;gap:3px;font-size:12.5px}.c-venc b{font-weight:700}
.c-prog{display:inline-flex;align-items:center;gap:7px;font-weight:800;font-size:12px}
.btn-central{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;border-radius:10px;font-size:12px;font-weight:800;text-decoration:none;color:#fff;
background:linear-gradient(90deg,#0a6fb5,var(--ciano));box-shadow:0 4px 12px rgba(0,110,180,.22);transition:transform .15s}
.btn-central:hover{transform:translateY(-1px)}.btn-central svg{font-size:14px}
.sem-link{font-size:11.5px;color:#8a9bb0;font-style:italic}
.refs{font-size:11.5px;color:var(--muted)}
.pill{font-size:11px;font-weight:700;padding:2px 9px;border-radius:99px;color:color-mix(in srgb,var(--p) 72%,#000);background:color-mix(in srgb,var(--p) 13%,#fff);border:1px solid color-mix(in srgb,var(--p) 30%,#fff)}
.pill-linha{background:#fff}
.pill-st{background:var(--p);color:var(--t,#fff);border-color:color-mix(in srgb,var(--p) 78%,#000)}
.prazo{font-size:10.5px;font-weight:800;padding:1px 8px;border-radius:99px;white-space:nowrap}
.prazo-atraso{background:#fee4e2;color:#b42318}.prazo-hoje{background:#ffedd5;color:#c2410c}.prazo-breve{background:#fef3c7;color:#a15c07}
.prazo-emdia{background:var(--ceu);color:var(--azul)}.prazo-sem{background:#eef2f6;color:#5b7088}.prazo-ok{background:#dcf5ea;color:#0e7a55}
.prog-trilho{width:64px;height:6px;background:var(--ceu);border-radius:99px;overflow:hidden}.prog-trilho i{display:block;height:100%;background:var(--st)}
.dem-corpo{padding:2px 16px 16px 46px;border-top:1px dashed var(--linha)}
.desc{white-space:pre-wrap;margin:12px 0;font-size:13.5px}
.campos{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin:12px 0}
.campos div{background:var(--papel);border-radius:12px;padding:7px 11px}.campos dt{font-size:10.5px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);font-weight:800}
.campos dd{margin:0;font-weight:700;font-size:13px;word-break:break-word}
.lk{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:800;color:var(--azul);text-decoration:none;margin-bottom:6px;padding:6px 12px;border-radius:10px;background:var(--ceu)}
.lk:hover{background:#d3e7f5}.lk:focus-visible{outline:3px solid var(--ouro)}
.notas h5{margin:12px 0 8px;font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:.1em;color:var(--azul)}
.nota{border-left:3px solid color-mix(in srgb,var(--ciano) 45%,#fff);padding:4px 0 4px 11px;margin-bottom:8px}
.nota-cab{display:flex;flex-wrap:wrap;gap:8px;font-size:12px;color:var(--muted)}.nota-cab b{color:var(--ink)}
.nota p{margin:3px 0 0;white-space:pre-wrap;font-size:13px}
.vazio-mini{font-size:12.5px;color:var(--muted)}
.vazio{margin-top:22px;text-align:center;padding:44px 20px;background:var(--card);border:1.5px dashed #c5d6e6;border-radius:28px;display:flex;flex-direction:column;gap:8px;align-items:center}
.vazio span{color:var(--muted)}
footer.rodape{margin-top:40px;display:flex;flex-wrap:wrap;gap:8px 18px;justify-content:space-between;align-items:center;font-size:12px;color:var(--muted);
padding:16px 22px;border-radius:20px;background:var(--card);border:1px solid var(--linha)}
footer.rodape b{color:var(--azul)}
.rise{animation:rise .55s cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(var(--d,0) * 60ms)}
@keyframes rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@media (max-width:900px){.topo .wrap{grid-template-columns:1fr}.datas .glass:nth-child(n){margin-left:0}h1{font-size:34px}}
/* Lista em telas menores: cada linha vira um bloco compacto (nº + Central no topo, título, etiquetas) */
@media (max-width:1080px){.lin{display:flex;flex-wrap:wrap;gap:7px 10px;padding:12px 14px}.lin.lin-cab{display:none}
.c-seta{order:0}.c-num{order:1}.c-acao{order:2;margin-left:auto}.c-tit{order:3;flex-basis:100%}.c-st{order:4;max-width:100%}.c-pri{order:5}
.c-venc{order:6;flex-direction:row;align-items:center;gap:6px}.c-prog{order:7}.c-pri:empty{display:none}.dem-corpo{padding-left:16px}}
@media (max-width:640px){.wrap{padding-bottom:32px}h1{font-size:29px}.topo{padding-bottom:84px}.contador{margin-left:0;width:100%}
.barras li{grid-template-columns:minmax(80px,110px) 1fr 28px}.kpis{grid-template-columns:1fr 1fr}.kpi b{font-size:28px}h2{font-size:22px}
.frente{padding:8px 12px 14px}.filtros{position:static;background:transparent;backdrop-filter:none;-webkit-backdrop-filter:none}}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important;scroll-behavior:auto!important}}
@media print{body{background:#fff;font-size:12px}.topo{padding:18px 0 24px}.topo::after{display:none}
main.wrap{margin-top:14px}.filtros,.acoes{display:none}.kpi,.painel,.frente,.frente-card,.btn-central{box-shadow:none}
.kpi,.painel,.frente-card,.dem{break-inside:avoid}.c-seta{visibility:hidden}
.rise{animation:none}.frente{break-inside:auto}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
`;

    function gerar(demandas, meta = {}) {
        const payload = montarPayload(demandas, meta);
        // "<" vira \u003c: nenhum texto de demanda consegue fechar a tag <script> dos dados
        const json = JSON.stringify(payload).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
        const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        const logo = /^data:image\/(png|jpeg|svg\+xml|webp);base64,[A-Za-z0-9+/=]+$/.test(meta.logo || '') ? meta.logo : '';
        const dataTitulo = new Date().toLocaleDateString('pt-BR');

        return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="generator" content="Minhas Atividades - C.Vale">
<title>Panorama de Demandas — ${esc(dataTitulo)}</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>${CSS}</style>
</head>
<body>
<header class="topo">
  <div class="wrap">
    <div class="marca rise" style="--d:0">
      <div class="logos">
        ${logo ? `<span class="logo"><img src="${logo}" alt="C.Vale"></span><span class="sep"></span>` : ''}
        <span class="prod">GECLI · Minhas Atividades</span>
      </div>
      <span class="chip-tag">Relatório de acompanhamento</span>
      <h1>Panorama de Demandas</h1>
      <div class="sub" id="responsavel">${esc(meta.responsavel || '')}</div>
      <div class="accent-line"></div>
      <div class="steps-line" id="frentesLinha"></div>
    </div>
    <div class="datas">
      <div class="glass destaque rise" style="--d:1"><span class="ic">${ico('sincronia')}</span>
        <div><small id="atualizadoRotulo">Dados atualizados em</small><b id="atualizadoEm">—</b></div></div>
      <div class="glass rise" style="--d:2"><span class="ic">${ico('arquivo')}</span>
        <div><small>Relatório gerado em</small><b id="geradoEm">—</b></div></div>
      <div class="glass rise" style="--d:3"><span class="ic">${ico('calendario')}</span>
        <div><small>Prazos calculados em</small><b class="refPrazo">—</b></div></div>
    </div>
  </div>
</header>
<main class="wrap">
  <section class="kpis" id="kpis" aria-label="Indicadores"></section>

  <div class="secao"><span class="kicker">${ico('pizza')}Indicadores</span><h2>Visão geral</h2></div>
  <section class="graficos">
    <div class="painel"><h3>Em aberto por frente</h3><div id="gFrente"></div></div>
    <div class="painel"><h3>Por status</h3><div id="gStatus"></div></div>
    <div class="painel"><h3>Por categoria</h3><div id="gTipo"></div></div>
    <div class="painel"><h3>Prazo das demandas em aberto</h3><div id="gPrazo"></div></div>
  </section>

  <div class="secao"><span class="kicker">${ico('grade')}Frentes</span><h2>Resumo por frente</h2></div>
  <section class="frentes" id="frentes"></section>

  <div class="secao" id="demandas"><span class="kicker">${ico('lista')}Demandas</span><h2>Demandas por frente e categoria</h2></div>
  <div class="filtros">
    <div class="linha-f">
      <label class="campo-busca">${ico('busca')}<input type="search" class="busca" id="busca" placeholder="Buscar por nº, ticket, título, sistema, pessoa..." aria-label="Buscar demandas"></label>
      <label class="switch"><input type="checkbox" id="concluidas"> Mostrar concluídas</label>
      <span class="acoes"><button type="button" class="btn" id="btnExpandir">${ico('expandir')}<span>Expandir detalhes</span></button>
      <button type="button" class="btn" id="limparFiltros">${ico('limpar')}Limpar filtros</button>
      <button type="button" class="btn solid" id="btnImprimir">${ico('imprimir')}Imprimir / PDF</button></span>
    </div>
    <div class="linha-f" id="chipsFrente" aria-label="Filtrar por frente"></div>
    <div class="linha-f"><span id="chipsTipo" class="linha-f" aria-label="Filtrar por categoria"></span><span class="contador" id="contador"></span></div>
  </div>
  <div id="lista"></div>

  <footer class="rodape"><span><b>C.Vale</b> · GECLI · Minhas Atividades</span>
  <span>Prazos calculados em relação a <b class="refPrazo">—</b> (data de geração). Arquivo único: abre offline, sem login.</span></footer>
</main>
<script type="application/json" id="dados-relatorio">${json}</script>
<script>(${runtime.toString()})(${JSON.stringify(IC).replace(/</g, '\\u003c')});</script>
</body>
</html>`;
    }

    return { gerar, carregarLogo, frenteCanonica };
})();
