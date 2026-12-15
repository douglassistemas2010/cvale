// ============================================
// RELATÓRIO HTML COMPARTILHÁVEL - panorama das demandas em arquivo único
// ============================================
// Gera um .html autossuficiente (sem Supabase, sem login): CSS, JavaScript, ícones, gráficos
// (SVG/HTML) e os dados ficam DENTRO do arquivo. Pode ser enviado por e-mail/Teams e aberto
// offline em qualquer navegador moderno. Visual minimalista em vidro (estilo iOS) com animação de
// abertura; fontes Manrope + Instrument Serif vêm do Google Fonts só se houver internet (offline cai
// na Segoe UI / Georgia).
//  - KPIs, gráficos animados e interativos (frente, status, categoria, prazo) e resumo por frente;
//  - lista de demandas por frente (C4C, SAP, ESG...) — melhorias, incidentes etc. juntos, por data de
//    abertura —, cada frente pode ser recolhida;
//  - INTEGRIDADE: todas as demandas do app entram no arquivo (o gerador recusa se faltar alguma) e o
//    relatório mostra a conferência sistema × relatório × soma das frentes;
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
        externo: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
        alerta: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
        ordenar: '<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>',
        recolher: '<path d="m7 20 5-5 5 5"/><path d="m7 4 5 5 5-5"/>'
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

        // Trava de integridade: o relatório nunca pode sair com demanda faltando.
        if (lista.length !== demandas.length) {
            throw new Error(`relatório incompleto (${lista.length} de ${demandas.length} demandas). Nada foi gerado.`);
        }

        return {
            versao: 2,
            totalOrigem: demandas.length,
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
        const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
        const ico = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ''}</svg>`;
        const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[c]));
        const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ');
        const reduzMovimento = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
        const pct = (a, b) => b ? Math.round((a / b) * 100) : 0;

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
        const todas = D.demandas;
        const abertas = todas.filter(d => d._aberta);

        // ---------- Animação: números contando e blocos surgindo ao entrar na tela ----------
        function contarAte(el) {
            const alvo = Number(el.dataset.n) || 0;
            if (reduzMovimento || !alvo) { el.textContent = String(alvo); return; }
            const t0 = performance.now();
            const dur = 1100;
            const passo = (t) => {
                const p = Math.min(1, (t - t0) / dur);
                el.textContent = String(Math.round(alvo * (1 - Math.pow(1 - p, 3))));
                if (p < 1) requestAnimationFrame(passo);
            };
            requestAnimationFrame(passo);
        }
        function revelar(el) {
            if (el.classList.contains('vis')) return;
            el.classList.add('vis');
            $$('[data-n]', el).forEach(contarAte);
        }
        function observarRevelacao() {
            const alvos = $$('.revela:not(.vis)');
            if (reduzMovimento || !('IntersectionObserver' in window)) { alvos.forEach(revelar); return; }
            const io = new IntersectionObserver((entradas) => entradas.forEach(e => {
                if (e.isIntersecting) { revelar(e.target); io.unobserve(e.target); }
            }), { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
            alvos.forEach(el => io.observe(el));
        }

        // ---------- Cabeçalho ----------
        $('#atualizadoEm').textContent = D.dadosAtualizadoEm ? fmtDataHora(D.dadosAtualizadoEm) : 'não informado';
        $('#atualizadoRotulo').textContent = D.dadosOrigem === 'registro' ? 'Último registro em' : 'Dados atualizados em';
        $('#geradoEm').textContent = fmtDataHora(D.geradoEm);
        $$('.refPrazo').forEach(el => { el.textContent = hoje.toLocaleDateString('pt-BR'); });
        $('#resumoTopo').textContent = `${todas.length} demandas · ${abertas.length} em aberto · ${D.frentes.length} frente(s)`;
        $('#frentesLinha').innerHTML = D.frentes.map(f => `<span style="--c:${esc(f.cor)}"><i></i>${esc(f.nome)}</span>`).join('');

        // ---------- Conferência de integridade (sistema × relatório × soma das frentes) ----------
        const totalOrigem = Number(D.totalOrigem);
        const somaFrentes = D.frentes.reduce((s, f) => s + todas.filter(d => d.frente === f.nome).length, 0);
        const integro = totalOrigem === todas.length && somaFrentes === todas.length;
        const conf = $('#conferencia');
        conf.classList.add(integro ? 'conf-ok' : 'conf-erro');
        conf.innerHTML = integro
            ? `${ico('ok')}<span>Conferência: <b>${todas.length}</b> de <b>${totalOrigem}</b> demandas do sistema estão neste relatório</span>`
            : `${ico('alerta')}<span>Atenção: o sistema tinha <b>${totalOrigem}</b> demandas e o relatório tem <b>${todas.length}</b> (soma das frentes: ${somaFrentes}). Gere o relatório novamente.</span>`;

        // ---------- KPIs ----------
        const kpi = {
            total: todas.length,
            abertas: abertas.length,
            teste: abertas.filter(d => d._teste).length,
            atrasadas: abertas.filter(d => d._prazo.k === 'atraso').length,
            criticas: abertas.filter(d => d.prioridade === 'Crítica' || d.prioridade === 'Alta').length,
            concluidas: todas.length - abertas.length
        };
        const KPIS = [
            { rot: 'Total de demandas', val: kpi.total, sub: `${D.frentes.length} frente(s)`, cls: 'navy', ic: 'camadas' },
            { rot: 'Em aberto', val: kpi.abertas, sub: `${pct(kpi.abertas, kpi.total)}% do total`, cls: 'azul', ic: 'caixa' },
            { rot: 'Em teste / validação', val: kpi.teste, sub: 'testes, deploy e produção', cls: 'ciano', ic: 'teste' },
            { rot: 'Atrasadas', val: kpi.atrasadas, sub: kpi.atrasadas ? 'precisam de atenção' : 'nenhuma atrasada', cls: kpi.atrasadas ? 'vermelho' : 'verde', ic: 'relogio' },
            { rot: 'Críticas / Alta', val: kpi.criticas, sub: 'em aberto', cls: 'laranja', ic: 'chama' },
            { rot: 'Concluídas', val: kpi.concluidas, sub: `${pct(kpi.concluidas, kpi.total)}% de entrega`, cls: 'verde', ic: 'ok' }
        ];
        $('#kpis').innerHTML = KPIS.map((k, i) => `
            <div class="kpi vidro revela kpi-${k.cls}" style="--d:${i}"><span class="kpi-ic">${ico(k.ic)}</span>
            <span class="kpi-rot">${esc(k.rot)}</span><b class="num-tab" data-n="${k.val}">0</b><small>${esc(k.sub)}</small></div>`).join('');

        // ---------- Gráficos (SVG/HTML animados, com destaque ao passar o mouse) ----------
        // Rosca: cada fatia é um arco que "se desenha" ao aparecer; passar o mouse na fatia ou na
        // legenda destaca a fatia e mostra o valor dela no centro.
        function rosca(itens, centro, rotuloCentro) {
            const total = itens.reduce((s, i) => s + i.valor, 0);
            const R = 46, C = 2 * Math.PI * R;
            const ativos = itens.filter(i => i.valor > 0).length;
            const vao = ativos > 1 ? 1.8 : 0;
            let acumulado = 0, ordem = 0;
            const arcos = itens.map((i, k) => {
                if (!i.valor) return '';
                const tam = (i.valor / total) * C;
                const arco = `<circle class="seg" data-k="${k}" r="${R}" cx="60" cy="60"
                    data-tip="${esc(i.rot)}: ${i.valor} (${pct(i.valor, total)}%)"
                    style="--cor:${esc(i.cor)};--da:${Math.max(0.6, tam - vao).toFixed(2)}px;--dc:${C.toFixed(2)}px;--i:${ordem++}"
                    stroke-dashoffset="${(-acumulado).toFixed(2)}"></circle>`;
                acumulado += tam;
                return arco;
            }).join('');
            const legenda = itens.map((i, k) => `
                <li data-k="${k}" data-v="${i.valor}" data-r="${esc(i.rot)}" style="--cor:${esc(i.cor)};--i:${k}">
                <i></i><span>${esc(i.rot)}</span><b class="num-tab">${i.valor}</b><em>${pct(i.valor, total)}%</em></li>`).join('');
            return `<div class="rosca" data-centro="${centro}" data-rot="${esc(rotuloCentro)}">
                <svg viewBox="0 0 120 120" role="img" aria-label="${esc(rotuloCentro)}">
                <circle class="trilho" r="${R}" cx="60" cy="60"></circle>
                <g transform="rotate(-90 60 60)">${arcos}</g>
                <text x="60" y="60" text-anchor="middle" class="rosca-num num-tab" data-n="${centro}">0</text>
                <text x="60" y="75" text-anchor="middle" class="rosca-rot">${esc(rotuloCentro)}</text></svg>
                <ul class="legenda">${legenda}</ul></div>`;
        }
        function ligarRosca(host) {
            const caixa = host.querySelector('.rosca');
            if (!caixa) return;
            const num = caixa.querySelector('.rosca-num');
            const rot = caixa.querySelector('.rosca-rot');
            const ativar = (k) => {
                $$('[data-k]', caixa).forEach(e => e.classList.toggle('on', e.dataset.k === k));
                caixa.classList.toggle('hov', k !== null);
                const li = k === null ? null : caixa.querySelector(`li[data-k="${k}"]`);
                num.textContent = li ? li.dataset.v : caixa.dataset.centro;
                rot.textContent = li ? li.dataset.r : caixa.dataset.rot;
            };
            caixa.addEventListener('mouseover', (e) => {
                const t = e.target.closest('[data-k]');
                if (t && caixa.contains(t)) ativar(t.dataset.k);
            });
            caixa.addEventListener('mouseleave', () => ativar(null));
        }
        // Barras: crescem em sequência ao aparecer; brilho de vidro na barra e realce da linha no hover
        function barras(itens) {
            const max = Math.max(1, ...itens.map(i => i.valor));
            const total = itens.reduce((s, i) => s + i.valor, 0);
            return `<ul class="barras">${itens.map((i, k) => `
                <li style="--i:${k}" data-tip="${esc(i.rot)}: ${i.valor} (${pct(i.valor, total)}%)">
                <span class="b-rot">${esc(i.rot)}</span>
                <span class="b-trilho"><i style="--w:${i.valor ? Math.max(2.5, (i.valor / max) * 100).toFixed(1) : 0}%;--cor:${esc(i.cor)}"></i></span>
                <b class="num-tab">${i.valor}</b></li>`).join('')}</ul>`;
        }
        const contar = (lista, chave) => lista.reduce((m, d) => (m[d[chave]] = (m[d[chave]] || 0) + 1, m), {});

        const porFrente = contar(abertas, 'frente');
        $('#gFrente').innerHTML = rosca(D.frentes.map(f => ({ rot: f.nome, valor: porFrente[f.nome] || 0, cor: f.cor })), kpi.abertas, 'em aberto');
        ligarRosca($('#gFrente'));

        const porStatus = contar(todas, 'status');
        $('#gStatus').innerHTML = barras(Object.keys(porStatus)
            .sort((a, b) => porStatus[b] - porStatus[a] || a.localeCompare(b, 'pt-BR'))
            .map(s => ({ rot: s, valor: porStatus[s], cor: corStatus(s) })));

        const porTipo = contar(todas, 'tipo');
        $('#gTipo').innerHTML = rosca(D.tipos.map(t => ({ rot: t, valor: porTipo[t] || 0, cor: corTipo(t) }))
            .sort((a, b) => b.valor - a.valor), todas.length, 'demandas');
        ligarRosca($('#gTipo'));

        const FAIXAS = [
            { k: 'atraso', rot: 'Atrasadas', cor: '#ef4444' },
            { k: 'hoje', rot: 'Vencem hoje', cor: '#f97316' },
            { k: 'breve', rot: 'Vencem em até 3 dias', cor: '#eab308' },
            { k: 'emdia', rot: 'Em dia', cor: '#3b82f6' },
            { k: 'sem', rot: 'Sem prazo / pausadas', cor: '#94a3b8' }
        ];
        const porPrazo = contar(abertas.map(d => ({ k: d._prazo.k })), 'k');
        const totAb = Math.max(1, abertas.length);
        $('#gPrazo').innerHTML = `
            <div class="empilhada">${FAIXAS.filter(f => porPrazo[f.k]).map((f, i) =>
                `<i style="--w:${((porPrazo[f.k] / totAb) * 100).toFixed(2)}%;--cor:${f.cor};--i:${i}" data-tip="${esc(f.rot)}: ${porPrazo[f.k]} (${pct(porPrazo[f.k], totAb)}%)"></i>`).join('')}</div>
            <ul class="legenda legenda-linha">${FAIXAS.map(f => `
                <li style="--cor:${f.cor}"><i></i><span>${esc(f.rot)}</span><b class="num-tab">${porPrazo[f.k] || 0}</b></li>`).join('')}</ul>
            ${barras(D.prioridades.map(p => ({ rot: p, valor: abertas.filter(d => d.prioridade === p).length, cor: D.coresPrioridade[p] || '#64748b' })))}
            <p class="nota-graf">Prioridade das demandas em aberto</p>`;

        // ---------- Resumo por frente ----------
        $('#frentes').innerHTML = D.frentes.map((f, i) => {
            const ds = todas.filter(d => d.frente === f.nome);
            const ab = ds.filter(d => d._aberta);
            const conc = ds.length - ab.length;
            const atr = ab.filter(d => d._prazo.k === 'atraso').length;
            const tst = ab.filter(d => d._teste).length;
            return `<button type="button" class="frente-card vidro revela" data-frente="${esc(f.nome)}" style="--c:${esc(f.cor)};--d:${i}" title="Ver as demandas de ${esc(f.nome)}">
                <span class="fc-topo"><span class="fc-dot"></span><span class="fc-nome">${esc(f.nome)}</span><span class="fc-total"><b class="num-tab" data-n="${ds.length}">0</b> demanda(s)</span></span>
                <span class="fc-linha"><span>Em aberto <b>${ab.length}</b></span><span>Em teste <b>${tst}</b></span>
                <span class="${atr ? 'fc-alerta' : ''}">Atrasadas <b>${atr}</b></span></span>
                <span class="fc-barra" title="${pct(conc, ds.length)}% concluído"><i style="--w:${pct(conc, ds.length)}%"></i></span>
                <span class="fc-pct">${pct(conc, ds.length)}% concluído</span>
            </button>`;
        }).join('');

        // ---------- Filtros e lista ----------
        // Começa mostrando TODAS as demandas (inclusive concluídas): nada some do relatório por padrão.
        const filtro = { frente: '', tipo: '', busca: '', concluidas: true };
        const recolhidas = new Set();   // frentes recolhidas pelo usuário (mantidas entre filtros)
        let maisAntigasPrimeiro = true; // ordem por data de abertura
        const chips = (alvo, valores, chave, todosRot) => {
            $(alvo).innerHTML = [`<button type="button" class="chip" data-${chave}="">${esc(todosRot)}</button>`,
                ...valores.map(v => `<button type="button" class="chip" data-${chave}="${esc(v.nome)}" style="--c:${esc(v.cor)}"><i></i>${esc(v.nome)}</button>`)].join('');
        };
        chips('#chipsFrente', D.frentes, 'frente', 'Todas as frentes');
        chips('#chipsTipo', D.tipos.map(t => ({ nome: t, cor: corTipo(t) })), 'tipo', 'Todas as categorias');

        // Dentro da frente: melhorias, incidentes etc. juntos, por data de abertura (sem data vão ao fim)
        const porAbertura = (a, b) => {
            const x = a.abertura || '', y = b.abertura || '';
            if (x !== y) {
                if (!x) return 1;
                if (!y) return -1;
                return maisAntigasPrimeiro ? x.localeCompare(y) : y.localeCompare(x);
            }
            return a.numero.localeCompare(b.numero, 'pt-BR', { numeric: true });
        };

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
                ['Conclusão', d.conclusao ? fmtData(d.conclusao) : ''], ['Categoria', d.tipo], ['Responsável', d.responsavel],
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
                    <span class="c-abre"><small>Abertura</small>${esc(fmtData(d.abertura))}</span>
                    <span class="c-tit"><b>${esc(d.titulo || '(sem título)')}</b>
                        <small><span class="tag" style="--c:${esc(corTipo(d.tipo))}">${esc(d.tipo)}</span>${sub ? `<span class="sub-txt">${sub}</span>` : ''}</small></span>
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

        const idFrente = (nome) => 'frente-' + norm(nome).trim().replace(/\s+/g, '-');

        function renderLista() {
            const termos = norm(filtro.busca).split(/\s+/).filter(Boolean);
            const visiveis = todas.filter(d =>
                (filtro.concluidas || d._aberta) &&
                (!filtro.frente || d.frente === filtro.frente) &&
                (!filtro.tipo || d.tipo === filtro.tipo) &&
                termos.every(t => d._busca.includes(t)));

            $$('#chipsFrente .chip').forEach(c => c.classList.toggle('ativo', c.dataset.frente === filtro.frente));
            $$('#chipsTipo .chip').forEach(c => c.classList.toggle('ativo', c.dataset.tipo === filtro.tipo));
            const filtrando = visiveis.length !== todas.length;
            $('#contador').innerHTML = `<b class="num-tab">${visiveis.length}</b> de ${todas.length} demanda(s)${filtrando ? ' <span class="filtrado">· filtro ativo</span>' : ''}`;
            $('#btnOrdem span').textContent = maisAntigasPrimeiro ? 'Abertura: mais antigas primeiro' : 'Abertura: mais recentes primeiro';

            if (!visiveis.length) {
                $('#lista').innerHTML = `<div class="vazio vidro"><b>Nenhuma demanda encontrada.</b>
                    <span>Ajuste a busca ou os filtros.</span><button type="button" class="btn" id="limparVazio">Limpar filtros</button></div>`;
                return;
            }
            $('#lista').innerHTML = D.frentes.map((f, i) => {
                const daFrente = visiveis.filter(d => d.frente === f.nome).sort(porAbertura);
                if (!daFrente.length) return '';
                const ab = daFrente.filter(d => d._aberta).length;
                const atr = daFrente.filter(d => d._prazo.k === 'atraso').length;
                const rec = recolhidas.has(f.nome);
                return `<section class="frente vidro${rec ? ' recolhida' : ''}" id="${esc(idFrente(f.nome))}" style="--c:${esc(f.cor)};--d:${i}">
                    <button type="button" class="fr-cab" data-recolher="${esc(f.nome)}" aria-expanded="${!rec}" title="${rec ? 'Expandir' : 'Recolher'} ${esc(f.nome)}">
                        <span class="fr-dot"></span><h3>${esc(f.nome)}</h3>
                        <span class="fr-meta"><b class="num-tab">${daFrente.length}</b> demanda(s) · ${ab} em aberto${atr ? ` · <b class="alerta">${atr} atrasada(s)</b>` : ''}</span>
                        <span class="fr-chev" aria-hidden="true"></span>
                    </button>
                    <div class="fr-corpo"><div class="fr-corpo-in">
                        <div class="tabela" role="list">
                            <div class="lin lin-cab" aria-hidden="true"><span></span><span>Nº</span><span>Abertura</span><span>Demanda</span><span>Status</span>
                            <span>Prioridade</span><span>Vencimento</span><span>Progresso</span><span>Chamado</span></div>
                            ${daFrente.map(linha).join('')}
                        </div>
                    </div></div>
                </section>`;
            }).join('');

            // Conferência da própria lista: toda demanda filtrada precisa ter virado uma linha
            const linhas = $$('#lista .dem').length;
            const aviso = $('#avisoLista');
            aviso.hidden = linhas === visiveis.length;
            if (!aviso.hidden) aviso.textContent = `Atenção: ${visiveis.length} demandas deveriam aparecer e a lista mostra ${linhas}.`;
            atualizarBotaoFrentes();
        }

        function atualizarBotaoFrentes() {
            const todasRecolhidas = $$('#lista .frente').length > 0 && $$('#lista .frente:not(.recolhida)').length === 0;
            const b = $('#btnFrentes');
            b.dataset.estado = todasRecolhidas ? 'recolhido' : '';
            b.querySelector('span').textContent = todasRecolhidas ? 'Expandir frentes' : 'Recolher frentes';
        }
        function alternarFrente(nome, recolher) {
            const sec = document.getElementById(idFrente(nome));
            if (recolher) recolhidas.add(nome); else recolhidas.delete(nome);
            if (sec) {
                sec.classList.toggle('recolhida', recolher);
                const cab = sec.querySelector('.fr-cab');
                cab.setAttribute('aria-expanded', String(!recolher));
                cab.title = `${recolher ? 'Expandir' : 'Recolher'} ${nome}`;
            }
        }

        document.addEventListener('click', (e) => {
            const alvo = e.target.closest('[data-recolher], [data-frente], [data-tipo], #limparVazio, #limparFiltros, #btnImprimir, #btnExpandir, #btnFrentes, #btnOrdem');
            if (!alvo) return;
            if (alvo.id === 'btnImprimir') { window.print(); return; }
            if ('recolher' in alvo.dataset) {
                alternarFrente(alvo.dataset.recolher, !recolhidas.has(alvo.dataset.recolher));
                atualizarBotaoFrentes();
                return;
            }
            if (alvo.id === 'btnFrentes') {
                const recolher = alvo.dataset.estado !== 'recolhido';
                D.frentes.forEach(f => alternarFrente(f.nome, recolher));
                atualizarBotaoFrentes();
                return;
            }
            if (alvo.id === 'btnOrdem') { maisAntigasPrimeiro = !maisAntigasPrimeiro; renderLista(); return; }
            if (alvo.id === 'btnExpandir') {
                const abrir = alvo.dataset.estado !== 'aberto';
                $$('#lista details').forEach(d => { d.open = abrir; });
                alvo.dataset.estado = abrir ? 'aberto' : '';
                alvo.querySelector('span').textContent = abrir ? 'Recolher detalhes' : 'Expandir detalhes';
                return;
            }
            if (alvo.id === 'limparVazio' || alvo.id === 'limparFiltros') {
                Object.assign(filtro, { frente: '', tipo: '', busca: '', concluidas: true });
                $('#busca').value = '';
                $('#concluidas').checked = true;
            } else if ('frente' in alvo.dataset) {
                filtro.frente = alvo.dataset.frente;
                if (alvo.classList.contains('frente-card')) {
                    // Card do resumo: mostra a frente inteira (sem categoria/busca) e garante que está aberta
                    Object.assign(filtro, { tipo: '', busca: '' });
                    $('#busca').value = '';
                    recolhidas.delete(filtro.frente);
                    renderLista();
                    $('#demandas').scrollIntoView({ behavior: reduzMovimento ? 'auto' : 'smooth', block: 'start' });
                    return;
                }
            } else if ('tipo' in alvo.dataset) {
                filtro.tipo = alvo.dataset.tipo;
            }
            renderLista();
        });
        $('#busca').addEventListener('input', (e) => { filtro.busca = e.target.value; renderLista(); });
        $('#concluidas').addEventListener('change', (e) => { filtro.concluidas = e.target.checked; renderLista(); });

        // Dica flutuante em vidro (barras, fatias e faixas de prazo)
        const dica = document.createElement('div');
        dica.className = 'dica';
        dica.setAttribute('role', 'tooltip');
        document.body.appendChild(dica);
        document.addEventListener('mousemove', (e) => {
            const t = e.target.closest && e.target.closest('[data-tip]');
            if (!t) { dica.classList.remove('on'); return; }
            if (dica.textContent !== t.dataset.tip) dica.textContent = t.dataset.tip;
            dica.classList.add('on');
            const x = Math.min(window.innerWidth - dica.offsetWidth - 12, e.clientX + 14);
            const y = Math.min(window.innerHeight - dica.offsetHeight - 12, e.clientY + 18);
            dica.style.transform = `translate(${Math.max(8, x)}px, ${y}px)`;
        });

        // Impressão/PDF: tudo visível, frentes e detalhes abertos
        window.addEventListener('beforeprint', () => {
            $$('.revela').forEach(revelar);
            $$('#lista .frente.recolhida').forEach(s => { s.dataset.antes = '1'; s.classList.remove('recolhida'); });
            $$('#lista details').forEach(d => { d.dataset.antes = d.open ? '1' : ''; d.open = true; });
        });
        window.addEventListener('afterprint', () => {
            $$('#lista .frente[data-antes="1"]').forEach(s => { s.classList.add('recolhida'); delete s.dataset.antes; });
            $$('#lista details').forEach(d => { d.open = d.dataset.antes === '1'; });
        });

        renderLista();
        observarRevelacao();
        requestAnimationFrame(() => document.body.classList.add('pronto'));
    }

    // Visual minimalista em vidro (estilo iOS): fundo claro com "aurora" suave para o vidro ter o que
    // desfocar, capa escura com brilho animado, Manrope (texto) + Instrument Serif (títulos).
    const CSS = `
:root{--bg:#f3f5f8;--ink:#0b1524;--ink2:#334155;--muted:#677489;--line:rgba(15,23,42,.08);--line2:rgba(15,23,42,.13);
--vidro:rgba(255,255,255,.62);--vidro-borda:rgba(255,255,255,.9);--acento:#0a6fb5;--acento2:#00a9dc;--ok:#16a34a;--erro:#dc2626;
--sombra:0 1px 1px rgba(15,23,42,.03),0 12px 32px -14px rgba(15,23,42,.22);--sombra-hover:0 2px 4px rgba(15,23,42,.05),0 26px 50px -18px rgba(15,23,42,.32);
--raio:22px;--ease:cubic-bezier(.2,.8,.2,1);
--fonte:"Manrope","Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,sans-serif;--serif:"Instrument Serif","Iowan Old Style",Georgia,serif}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;font-family:var(--fonte);color:var(--ink);background:var(--bg);font-size:14px;line-height:1.5;-webkit-font-smoothing:antialiased;overflow-x:hidden}
/* Aurora de fundo: manchas de cor desfocadas que se movem devagar (é o que o vidro desfoca) */
body::before{content:"";position:fixed;inset:-25vmax;z-index:-1;pointer-events:none;
background:radial-gradient(38vmax 38vmax at 12% 18%,rgba(0,169,220,.17),transparent 62%),radial-gradient(34vmax 34vmax at 88% 12%,rgba(10,111,181,.14),transparent 62%),
radial-gradient(42vmax 42vmax at 72% 88%,rgba(124,58,237,.09),transparent 62%),radial-gradient(30vmax 30vmax at 22% 82%,rgba(16,185,129,.08),transparent 62%);
animation:aurora 26s ease-in-out infinite alternate}
@keyframes aurora{to{transform:translate3d(3vmax,-2vmax,0) rotate(6deg) scale(1.06)}}
svg.i{width:1em;height:1em;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
.num-tab{font-variant-numeric:tabular-nums}
/* Largura e margem laterais fluidas (16px no celular → 56px em monitor largo), conteúdo até 1560px */
.wrap{--gutter:clamp(16px,3.2vw,56px);max-width:1560px;margin:0 auto;padding:0 var(--gutter) 40px}
.vidro{background:var(--vidro);-webkit-backdrop-filter:blur(22px) saturate(180%);backdrop-filter:blur(22px) saturate(180%);
border:1px solid var(--vidro-borda);border-radius:var(--raio);box-shadow:var(--sombra),inset 0 1px 0 rgba(255,255,255,.95)}
/* ---- Entrada: blocos surgem desfocados e sobem ao entrar na tela ---- */
/* animação só "para trás" (backwards): depois de entrar, o hover dos cards responde sem atraso */
.revela{opacity:0}
.revela.vis{opacity:1;animation:entra .8s var(--ease) backwards;animation-delay:calc(var(--d,0) * 70ms)}
/* ---- Capa ---- */
.topo{position:relative;overflow:hidden;color:#fff;padding:34px 0 104px;background:#0b1524;isolation:isolate}
.topo::before{content:"";position:absolute;inset:-40%;z-index:-1;pointer-events:none;
background:radial-gradient(closest-side at 20% 35%,rgba(0,169,220,.55),transparent),radial-gradient(closest-side at 78% 25%,rgba(10,111,181,.6),transparent),
radial-gradient(closest-side at 60% 85%,rgba(124,58,237,.35),transparent);filter:blur(40px);opacity:0;animation:capaLuz 1.6s var(--ease) .1s forwards,capaDeriva 22s ease-in-out 1.7s infinite alternate}
.topo::after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;opacity:.5;
background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px);background-size:44px 44px;
-webkit-mask-image:radial-gradient(ellipse at 30% 30%,#000,transparent 75%);mask-image:radial-gradient(ellipse at 30% 30%,#000,transparent 75%)}
@keyframes capaLuz{to{opacity:.9}}
@keyframes capaDeriva{to{transform:translate3d(4%,-3%,0) rotate(8deg)}}
.topo .wrap{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(280px,.85fr);gap:36px;align-items:center;padding-bottom:0}
.entra{animation:entra .9s var(--ease) backwards;animation-delay:calc(var(--d,0) * 110ms + .15s)}
@keyframes entra{from{opacity:0;transform:translateY(16px) scale(.985);filter:blur(8px)}}
.marca{display:flex;align-items:center;gap:14px;margin-bottom:26px;flex-wrap:wrap}
.marca .logo{background:rgba(255,255,255,.95);border-radius:14px;padding:7px 12px;display:flex;align-items:center;box-shadow:0 10px 26px rgba(0,0,0,.25)}
.marca .logo img{height:30px;display:block}
.marca .prod{display:flex;flex-direction:column;line-height:1.25}
.marca .prod b{font-size:13px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#7fd8f5}
.marca .prod span{font-size:15px;font-weight:600;color:#e6eef6}
.chip-tag{display:inline-flex;align-items:center;gap:8px;font-size:11.5px;font-weight:700;letter-spacing:.18em;color:rgba(255,255,255,.62);text-transform:uppercase}
.chip-tag::before{content:"";width:22px;height:1px;background:currentColor}
h1{margin:10px 0 0;font-family:var(--serif);font-weight:400;font-size:clamp(40px,5.6vw,72px);line-height:.98;letter-spacing:-.01em}
h1 em{font-style:italic;background:linear-gradient(90deg,#7fd8f5,#c4b5fd 60%,#7fd8f5);background-size:200% auto;-webkit-background-clip:text;background-clip:text;color:transparent;animation:brilho 6s linear infinite}
@keyframes brilho{to{background-position:200% center}}
.sub{font-size:15px;font-weight:600;color:rgba(255,255,255,.72);margin-top:16px}
.frentes-linha{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}
.frentes-linha span{display:inline-flex;align-items:center;gap:7px;padding:5px 12px;border-radius:99px;font-size:12px;font-weight:700;
background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.frentes-linha i{width:8px;height:8px;border-radius:50%;background:var(--c);box-shadow:0 0 10px var(--c)}
.datas{display:flex;flex-direction:column;gap:10px}
.cvidro{display:flex;align-items:center;gap:14px;padding:13px 16px;border-radius:20px;color:#fff;
background:linear-gradient(145deg,rgba(255,255,255,.16),rgba(255,255,255,.05));border:1px solid rgba(255,255,255,.22);
-webkit-backdrop-filter:blur(18px) saturate(160%);backdrop-filter:blur(18px) saturate(160%);box-shadow:0 18px 40px rgba(0,0,0,.25),inset 0 1px 0 rgba(255,255,255,.25);
transition:transform .35s var(--ease),background .35s}
.cvidro:hover{transform:translateX(-4px);background:linear-gradient(145deg,rgba(255,255,255,.22),rgba(255,255,255,.08))}
.cvidro .ic{display:grid;place-items:center;width:40px;height:40px;border-radius:13px;background:rgba(255,255,255,.92);color:var(--acento);font-size:19px;flex:none}
.cvidro small{display:block;font-size:10.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.6)}
.cvidro b{display:block;font-size:16px;font-weight:700}
.cvidro.destaque .ic{background:linear-gradient(135deg,#7fd8f5,#00a9dc);color:#06263d}
.conf{display:flex;align-items:center;gap:10px;padding:11px 15px;border-radius:16px;font-size:12.5px;font-weight:600;line-height:1.35}
.conf svg{font-size:18px}
.conf-ok{background:rgba(22,163,74,.16);border:1px solid rgba(74,222,128,.4);color:#d1fae5}.conf-ok svg{color:#4ade80}
.conf-erro{background:rgba(220,38,38,.25);border:1px solid rgba(248,113,113,.6);color:#fff}.conf-erro svg{color:#fca5a5}
/* ---- KPIs ---- */
main.wrap{margin-top:-64px;position:relative;z-index:2}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px}
.kpi{position:relative;overflow:hidden;padding:16px 18px 14px;display:flex;flex-direction:column;gap:1px;transition:transform .45s var(--ease),box-shadow .45s var(--ease)}
.kpi::after{content:"";position:absolute;right:-36px;top:-36px;width:120px;height:120px;border-radius:50%;pointer-events:none;opacity:.7;transition:transform .6s var(--ease),opacity .4s;
background:radial-gradient(circle,color-mix(in srgb,var(--k) 22%,transparent),transparent 70%)}
.kpi:hover{transform:translateY(-4px);box-shadow:var(--sombra-hover),0 0 0 1px color-mix(in srgb,var(--k) 22%,transparent),inset 0 1px 0 #fff}
.kpi:hover::after{transform:scale(1.5);opacity:1}
.kpi-ic{display:grid;place-items:center;width:36px;height:36px;border-radius:12px;font-size:18px;margin-bottom:10px;color:var(--k);background:color-mix(in srgb,var(--k) 12%,#fff)}
.kpi-rot{font-size:12px;color:var(--muted);font-weight:600}
.kpi b{font-size:36px;line-height:1.1;font-weight:800;letter-spacing:-.04em;color:var(--ink)}
.kpi small{font-size:11.5px;color:var(--muted);font-weight:500}
.kpi-navy{--k:#0b1524}.kpi-azul{--k:#0a6fb5}.kpi-ciano{--k:#0891b2}.kpi-vermelho{--k:#dc2626}.kpi-laranja{--k:#ea580c}.kpi-verde{--k:#16a34a}
/* ---- Seções ---- */
.secao{margin:44px 0 16px;display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap}
.kicker{display:flex;align-items:center;gap:8px;font-size:11.5px;font-weight:700;letter-spacing:.16em;color:var(--acento);text-transform:uppercase}
.kicker svg{font-size:15px}
h2{font-family:var(--serif);font-weight:400;font-size:36px;line-height:1.05;margin:6px 0 0;letter-spacing:-.005em;color:var(--ink)}
.secao p{margin:0;color:var(--muted);font-size:13px}
/* ---- Gráficos ---- */
.graficos{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}
.painel{position:relative;padding:20px 22px;transition:transform .45s var(--ease),box-shadow .45s var(--ease)}
.painel:hover{transform:translateY(-3px);box-shadow:var(--sombra-hover),inset 0 1px 0 #fff}
.painel h3{display:flex;align-items:center;gap:8px;margin:0 0 16px;font-size:11.5px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.14em}
.painel h3::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--acento2);box-shadow:0 0 0 4px color-mix(in srgb,var(--acento2) 18%,transparent)}
.rosca{display:flex;align-items:center;gap:18px;flex-wrap:wrap}
.rosca svg{width:150px;height:150px;flex:none;overflow:visible}
.rosca .trilho{fill:none;stroke:rgba(15,23,42,.06);stroke-width:13}
.seg{fill:none;stroke:var(--cor);stroke-width:13;stroke-dasharray:0px var(--dc);cursor:pointer;
transition:stroke-dasharray 1.2s var(--ease) calc(var(--i) * 110ms + .1s),stroke-width .3s var(--ease),opacity .3s,filter .3s}
.vis .seg{stroke-dasharray:var(--da) var(--dc)}
.rosca.hov .seg{opacity:.28}
.rosca .seg.on{opacity:1;stroke-width:18;filter:drop-shadow(0 0 5px var(--cor))}
.rosca-num{font-size:26px;font-weight:800;fill:var(--ink);letter-spacing:-.03em}
.rosca-rot{font-size:8.5px;fill:var(--muted);font-weight:600;text-transform:uppercase;letter-spacing:.08em}
.legenda{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px;flex:1;min-width:150px}
.legenda li{display:flex;align-items:center;gap:9px;font-size:13px;padding:5px 8px;border-radius:10px;cursor:default;transition:background .25s,transform .25s var(--ease),opacity .3s}
.legenda li:hover,.legenda li.on{background:color-mix(in srgb,var(--cor) 12%,transparent);transform:translateX(3px)}
.rosca.hov .legenda li:not(.on){opacity:.45}
.legenda i{width:10px;height:10px;border-radius:4px;flex:none;background:var(--cor);box-shadow:0 0 0 3px color-mix(in srgb,var(--cor) 18%,transparent)}
.legenda span{flex:1}.legenda b{font-weight:800}.legenda em{font-style:normal;color:var(--muted);font-size:12px;width:38px;text-align:right}
.legenda-linha{flex-direction:row;flex-wrap:wrap;gap:2px 6px;margin:10px 0 14px}.legenda-linha li{padding:3px 8px}.legenda-linha span{flex:none}
.barras{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}
.barras li{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) 30px;align-items:center;gap:10px;font-size:12.5px;padding:4px 6px;border-radius:10px;transition:background .25s,transform .25s var(--ease)}
.barras li:hover{background:rgba(15,23,42,.045);transform:translateX(3px)}
.b-rot{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--ink2)}.barras b{text-align:right;font-weight:800}
.b-trilho{height:12px;background:rgba(15,23,42,.06);border-radius:99px;overflow:hidden}
.b-trilho i{display:block;height:100%;width:0;border-radius:99px;
background:linear-gradient(180deg,rgba(255,255,255,.5),rgba(255,255,255,0) 60%),var(--cor);box-shadow:0 2px 8px -2px color-mix(in srgb,var(--cor) 70%,transparent);
transition:width 1.1s var(--ease) calc(var(--i) * 70ms + .15s),filter .25s}
.vis .b-trilho i{width:var(--w)}
.barras li:hover .b-trilho i{filter:brightness(1.08) saturate(1.15)}
.empilhada{display:flex;gap:3px;height:18px;border-radius:99px;overflow:visible}
.empilhada i{display:block;height:100%;width:0;border-radius:99px;cursor:pointer;background:linear-gradient(180deg,rgba(255,255,255,.45),rgba(255,255,255,0) 60%),var(--cor);
transition:width 1.1s var(--ease) calc(var(--i) * 90ms + .2s),transform .25s var(--ease)}
.vis .empilhada i{width:var(--w)}
.empilhada i:hover{transform:scaleY(1.35)}
.nota-graf{margin:8px 0 0;font-size:11.5px;color:var(--muted)}
.dica{position:fixed;left:0;top:0;z-index:50;pointer-events:none;padding:7px 11px;border-radius:12px;font-size:12px;font-weight:700;color:var(--ink);
background:rgba(255,255,255,.82);border:1px solid rgba(255,255,255,.95);-webkit-backdrop-filter:blur(16px) saturate(180%);backdrop-filter:blur(16px) saturate(180%);
box-shadow:0 12px 30px -10px rgba(15,23,42,.35);opacity:0;transition:opacity .15s}
.dica.on{opacity:1}
/* ---- Resumo por frente ---- */
.frentes{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}
.frente-card{all:unset;position:relative;overflow:hidden;box-sizing:border-box;cursor:pointer;padding:18px;display:flex;flex-direction:column;gap:10px;
transition:transform .45s var(--ease),box-shadow .45s var(--ease)}
.frente-card.vidro{border-radius:var(--raio)}
.frente-card::after{content:"";position:absolute;right:-50px;top:-50px;width:150px;height:150px;border-radius:50%;pointer-events:none;transition:transform .6s var(--ease);
background:radial-gradient(circle,color-mix(in srgb,var(--c) 22%,transparent),transparent 70%)}
.frente-card:hover,.frente-card:focus-visible{transform:translateY(-4px);box-shadow:var(--sombra-hover),0 0 0 1px color-mix(in srgb,var(--c) 30%,transparent)}
.frente-card:hover::after{transform:scale(1.4)}
.frente-card:focus-visible{outline:2px solid var(--acento);outline-offset:3px}
.fc-topo{display:flex;align-items:center;gap:9px}
.fc-dot{width:10px;height:10px;border-radius:50%;background:var(--c);box-shadow:0 0 0 4px color-mix(in srgb,var(--c) 20%,transparent)}
.fc-nome{font-weight:800;font-size:18px;letter-spacing:-.02em;color:var(--ink);flex:1}
.fc-total{font-size:12px;color:var(--muted)}.fc-total b{color:var(--ink);font-size:16px;font-weight:800}
.fc-linha{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;color:var(--muted)}.fc-linha b{color:var(--ink)}.fc-alerta b{color:var(--erro)}
.fc-barra{height:6px;background:rgba(15,23,42,.07);border-radius:99px;overflow:hidden}
.fc-barra i{display:block;height:100%;width:0;border-radius:99px;background:var(--c);transition:width 1.2s var(--ease) .3s}
.vis .fc-barra i{width:var(--w)}
.fc-pct{font-size:11.5px;color:var(--muted);font-weight:600}
/* ---- Filtros ---- */
.filtros{position:sticky;top:10px;z-index:5;padding:12px 14px;display:flex;flex-direction:column;gap:10px;border-radius:20px}
.linha-f{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.campo-busca{flex:1;min-width:220px;position:relative;display:flex;align-items:center}
.campo-busca svg{position:absolute;left:14px;font-size:16px;color:var(--muted);pointer-events:none}
.busca{width:100%;height:40px;border:1px solid var(--line2);border-radius:13px;padding:0 14px 0 40px;font:inherit;background:rgba(255,255,255,.8);color:var(--ink);transition:border-color .2s,box-shadow .2s}
.busca:focus{outline:none;border-color:var(--acento2);box-shadow:0 0 0 4px color-mix(in srgb,var(--acento2) 20%,transparent)}
.chip{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;background:rgba(255,255,255,.75);border:1px solid var(--line2);
font-size:12.5px;font-weight:600;color:var(--ink2);transition:background .2s,border-color .2s,transform .2s var(--ease)}
.chip i{width:8px;height:8px;border-radius:50%;background:var(--c)}
.chip:hover{border-color:var(--acento2);transform:translateY(-1px)}.chip:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
.chip.ativo{background:var(--ink);border-color:var(--ink);color:#fff}.chip.ativo i{box-shadow:0 0 0 2px #fff}
.switch{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600;cursor:pointer;user-select:none;color:var(--ink2)}
.switch input{appearance:none;width:40px;height:24px;border-radius:99px;background:#cfd6df;position:relative;cursor:pointer;transition:background .25s;margin:0}
.switch input::after{content:"";position:absolute;top:2px;left:2px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .3s var(--ease);box-shadow:0 2px 5px rgba(0,0,0,.2)}
.switch input:checked{background:#34c759}.switch input:checked::after{transform:translateX(16px)}
.switch input:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
.acoes{display:inline-flex;flex-wrap:wrap;gap:8px}
.contador{margin-left:auto;font-size:12.5px;color:var(--muted);font-weight:600}.contador b{color:var(--ink)}.filtrado{color:#b45309}
.btn{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 14px;border-radius:12px;background:rgba(255,255,255,.8);border:1px solid var(--line2);
font-size:12.5px;font-weight:700;color:var(--ink2);transition:background .2s,transform .2s var(--ease),box-shadow .2s}
.btn svg{font-size:15px}.btn:hover{background:#fff;transform:translateY(-1px);box-shadow:0 6px 16px -8px rgba(15,23,42,.3)}.btn:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
.btn.solid{background:var(--ink);border-color:var(--ink);color:#fff}
.aviso-lista{margin:14px 0 0;padding:10px 14px;border-radius:14px;background:#fee2e2;color:#991b1b;font-weight:700;font-size:13px}
/* ---- Frentes da lista (recolhíveis) ---- */
.frente{margin-top:16px;padding:0;overflow:hidden;animation:entra .6s var(--ease) backwards;animation-delay:calc(var(--d,0) * 60ms)}
.fr-cab{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:16px 20px;cursor:pointer;position:relative;transition:background .25s}
.fr-cab::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--c)}
.fr-cab:hover{background:rgba(255,255,255,.55)}.fr-cab:focus-visible{outline:2px solid var(--acento);outline-offset:-3px}
.fr-dot{width:12px;height:12px;border-radius:50%;background:var(--c);box-shadow:0 0 0 5px color-mix(in srgb,var(--c) 18%,transparent)}
.frente h3{margin:0;font-family:var(--serif);font-weight:400;font-size:28px;letter-spacing:-.005em;color:var(--ink)}
.fr-meta{color:var(--muted);font-size:13px;font-weight:600}.fr-meta b{color:var(--ink)}
.fr-chev{margin-left:auto;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:rgba(15,23,42,.05);transition:transform .45s var(--ease),background .25s}
.fr-chev::before{content:"";width:7px;height:7px;border-right:2px solid var(--ink2);border-bottom:2px solid var(--ink2);transform:translateY(-2px) rotate(45deg)}
.recolhida .fr-chev{transform:rotate(-90deg)}
.fr-cab:hover .fr-chev{background:rgba(15,23,42,.09)}
.fr-corpo{display:grid;grid-template-rows:1fr;transition:grid-template-rows .5s var(--ease)}
.recolhida .fr-corpo{grid-template-rows:0fr}
.fr-corpo-in{min-height:0;overflow:hidden;padding:0 14px 14px;transition:opacity .4s,padding .5s var(--ease)}
.recolhida .fr-corpo-in{opacity:0;padding-bottom:0}
.alerta{color:var(--erro)}
/* ---- Linhas de demanda ---- */
.tabela{border:1px solid var(--line);border-radius:16px;overflow:hidden;background:rgba(255,255,255,.72)}
.lin{display:grid;grid-template-columns:14px 96px 82px minmax(0,1fr) 158px 86px 128px 100px 98px;gap:12px;align-items:center;padding:11px 16px}
.lin-cab{background:rgba(15,23,42,.03);border-bottom:1px solid var(--line);border-left:3px solid transparent;font-size:10.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);padding-top:9px;padding-bottom:9px}
.dem{border-bottom:1px solid var(--line);border-left:3px solid var(--st);transition:background .2s}
.dem:last-child{border-bottom:0}
.dem:hover{background:rgba(255,255,255,.95)}.dem[open]{background:#fff}
.dem-ok>summary{opacity:.66}
.dem summary{list-style:none;cursor:pointer}
.dem summary::-webkit-details-marker{display:none}.dem summary:focus-visible{outline:2px solid var(--acento);outline-offset:-3px}
.c-seta::before{content:"";display:block;width:6px;height:6px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:rotate(-45deg);transition:transform .3s var(--ease)}
.dem[open] .c-seta::before{transform:rotate(45deg)}
.num{font-weight:800;color:var(--acento);font-size:12.5px;white-space:nowrap}
.num-link{text-decoration:none;border-bottom:1.5px dashed color-mix(in srgb,var(--acento2) 55%,#fff)}.num-link:hover{color:var(--acento2);border-bottom-style:solid}
.num-link:focus-visible,.btn-central:focus-visible{outline:2px solid var(--acento);outline-offset:2px;border-radius:6px}
.c-abre{font-size:12.5px;font-weight:600;color:var(--ink2);white-space:nowrap}.c-abre small{display:none}
.c-tit{display:flex;flex-direction:column;gap:3px;min-width:0}
.c-tit b{font-weight:700;font-size:13.5px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.c-tit small{display:flex;align-items:center;gap:8px;min-width:0;font-size:11.5px;color:var(--muted)}
.sub-txt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.tag{flex:none;display:inline-flex;align-items:center;gap:5px;font-size:10.5px;font-weight:700;color:var(--ink2);padding:1px 8px;border-radius:99px;background:color-mix(in srgb,var(--c) 12%,#fff);border:1px solid color-mix(in srgb,var(--c) 28%,#fff)}
.tag::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--c)}
.c-st .pill{display:inline-block;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;vertical-align:middle}
.c-venc{display:flex;flex-direction:column;align-items:flex-start;gap:3px;font-size:12.5px}.c-venc b{font-weight:700}
.c-prog{display:inline-flex;align-items:center;gap:7px;font-weight:700;font-size:12px}
.btn-central{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 11px;border-radius:10px;font-size:12px;font-weight:700;text-decoration:none;color:#fff;
background:var(--ink);box-shadow:0 6px 14px -6px rgba(11,21,36,.5);transition:transform .2s var(--ease),background .2s}
.btn-central:hover{transform:translateY(-1px);background:var(--acento)}.btn-central svg{font-size:13px}
.sem-link{font-size:11.5px;color:#8a97a8;font-style:italic}
.pill{font-size:11px;font-weight:700;padding:2px 9px;border-radius:99px;color:color-mix(in srgb,var(--p) 72%,#000);background:color-mix(in srgb,var(--p) 12%,#fff);border:1px solid color-mix(in srgb,var(--p) 28%,#fff)}
.pill-linha{background:#fff}
.pill-st{background:var(--p);color:var(--t,#fff);border-color:color-mix(in srgb,var(--p) 78%,#000)}
.prazo{font-size:10.5px;font-weight:700;padding:1px 8px;border-radius:99px;white-space:nowrap}
.prazo-atraso{background:#fee2e2;color:#b91c1c}.prazo-hoje{background:#ffedd5;color:#c2410c}.prazo-breve{background:#fef3c7;color:#a16207}
.prazo-emdia{background:#e0f2fe;color:#0369a1}.prazo-sem{background:#eef2f6;color:#5b6b80}.prazo-ok{background:#dcfce7;color:#15803d}
.prog-trilho{width:60px;height:6px;background:rgba(15,23,42,.08);border-radius:99px;overflow:hidden}.prog-trilho i{display:block;height:100%;background:var(--st);border-radius:99px}
.dem-corpo{padding:2px 16px 16px 42px;border-top:1px dashed var(--line);animation:abre .35s var(--ease)}
@keyframes abre{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
.desc{white-space:pre-wrap;margin:12px 0;font-size:13.5px;color:var(--ink2)}
.campos{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin:12px 0}
.campos div{background:rgba(15,23,42,.035);border-radius:12px;padding:7px 11px}.campos dt{font-size:10.5px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);font-weight:700}
.campos dd{margin:0;font-weight:700;font-size:13px;word-break:break-word}
.lk{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;color:var(--acento);text-decoration:none;margin-bottom:6px;padding:6px 12px;border-radius:10px;background:#e0f2fe}
.lk:hover{background:#cdeafd}.lk:focus-visible{outline:2px solid var(--acento)}
.notas h5{margin:12px 0 8px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.12em;color:var(--muted)}
.nota{border-left:2px solid color-mix(in srgb,var(--acento2) 45%,#fff);padding:4px 0 4px 11px;margin-bottom:8px}
.nota-cab{display:flex;flex-wrap:wrap;gap:8px;font-size:12px;color:var(--muted)}.nota-cab b{color:var(--ink)}
.nota p{margin:3px 0 0;white-space:pre-wrap;font-size:13px}
.vazio-mini{font-size:12.5px;color:var(--muted)}
.vazio{margin-top:22px;text-align:center;padding:44px 20px;display:flex;flex-direction:column;gap:8px;align-items:center}
.vazio span{color:var(--muted)}
footer.rodape{margin-top:40px;display:flex;flex-wrap:wrap;gap:8px 18px;justify-content:space-between;align-items:center;font-size:12px;color:var(--muted);padding:16px 22px}
footer.rodape b{color:var(--ink)}
/* Aparição suave da página inteira ao abrir */
body:not(.pronto) main{opacity:0}
main{transition:opacity .6s var(--ease)}
@media (max-width:900px){.topo .wrap{grid-template-columns:1fr}}
/* Lista em telas menores: cada linha vira um bloco compacto */
@media (max-width:1180px){.lin{display:flex;flex-wrap:wrap;gap:7px 10px;padding:12px 14px}.lin.lin-cab{display:none}
.c-seta{order:0}.c-num{order:1}.c-abre{order:2}.c-abre small{display:inline;margin-right:4px;color:var(--muted);font-weight:500}.c-acao{order:3;margin-left:auto}.c-tit{order:4;flex-basis:100%}
.c-st{order:5;max-width:100%}.c-pri{order:6}.c-venc{order:7;flex-direction:row;align-items:center;gap:6px}.c-prog{order:8}.c-pri:empty{display:none}.dem-corpo{padding-left:16px}}
@media (max-width:640px){.wrap{padding-bottom:32px}.topo{padding-bottom:88px}.contador{margin-left:0;width:100%}
.kpis{grid-template-columns:1fr 1fr}.kpi b{font-size:28px}h2{font-size:28px}
.frente h3{font-size:24px}.fr-corpo-in{padding:0 8px 8px}.filtros{position:static}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}
.revela{opacity:1}body:not(.pronto) main{opacity:1}}
@media print{body{background:#fff;font-size:12px}body::before,.topo::before,.topo::after{display:none}.topo{padding:18px 0 24px;background:#0b1524}
.revela{opacity:1!important}.revela,.entra{animation:none!important}main{opacity:1!important}
main.wrap{margin-top:14px}.filtros,.acoes,.fr-chev,.dica{display:none}.vidro{background:#fff;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;border:1px solid #e2e8f0}
.kpi,.painel,.frente-card,.dem{break-inside:avoid}.c-seta{visibility:hidden}.frente{break-inside:auto;animation:none}
.recolhida .fr-corpo{grid-template-rows:1fr}.recolhida .fr-corpo-in{opacity:1}
.seg{stroke-dasharray:var(--da) var(--dc)!important}.b-trilho i,.empilhada i,.fc-barra i{width:var(--w)!important}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
`;

    function gerar(demandas, meta = {}) {
        const payload = montarPayload(demandas, meta);
        // "<" vira \u003c: nenhum texto de demanda consegue fechar a tag <script> dos dados
        const json = JSON.stringify(payload).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
        const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        const logo = /^data:image\/(png|jpeg|svg\+xml|webp);base64,[A-Za-z0-9+/=]+$/.test(meta.logo || '') ? meta.logo : '';
        const dataTitulo = new Date().toLocaleDateString('pt-BR');
        const responsavel = String(meta.responsavel || '').trim() || 'Douglas Araújo Gomes';

        return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="generator" content="Minhas Atividades - C.Vale">
<title>Panorama de Demandas — ${esc(dataTitulo)}</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>${CSS}</style>
</head>
<body>
<header class="topo">
  <div class="wrap">
    <div>
      <div class="marca entra" style="--d:0">
        ${logo ? `<span class="logo"><img src="${logo}" alt="C.Vale"></span>` : ''}
        <span class="prod"><b>GECLI - Funcional</b><span>${esc(responsavel)}</span></span>
      </div>
      <span class="chip-tag entra" style="--d:1">Relatório de acompanhamento</span>
      <h1 class="entra" style="--d:2">Panorama de <em>Demandas</em></h1>
      <div class="sub entra" style="--d:3" id="resumoTopo"></div>
      <div class="frentes-linha entra" style="--d:4" id="frentesLinha"></div>
    </div>
    <div class="datas">
      <div class="cvidro destaque entra" style="--d:3"><span class="ic">${ico('sincronia')}</span>
        <div><small id="atualizadoRotulo">Dados atualizados em</small><b id="atualizadoEm">—</b></div></div>
      <div class="cvidro entra" style="--d:4"><span class="ic">${ico('arquivo')}</span>
        <div><small>Relatório gerado em</small><b id="geradoEm">—</b></div></div>
      <div class="cvidro entra" style="--d:5"><span class="ic">${ico('calendario')}</span>
        <div><small>Prazos calculados em</small><b class="refPrazo">—</b></div></div>
      <div class="conf entra" style="--d:6" id="conferencia" role="status"></div>
    </div>
  </div>
</header>
<main class="wrap">
  <section class="kpis" id="kpis" aria-label="Indicadores"></section>

  <div class="secao"><div><span class="kicker">${ico('pizza')}Indicadores</span><h2>Visão geral</h2></div></div>
  <section class="graficos">
    <div class="painel vidro revela" style="--d:0"><h3>Em aberto por frente</h3><div id="gFrente"></div></div>
    <div class="painel vidro revela" style="--d:1"><h3>Por status</h3><div id="gStatus"></div></div>
    <div class="painel vidro revela" style="--d:2"><h3>Por categoria</h3><div id="gTipo"></div></div>
    <div class="painel vidro revela" style="--d:3"><h3>Prazo das demandas em aberto</h3><div id="gPrazo"></div></div>
  </section>

  <div class="secao"><div><span class="kicker">${ico('grade')}Frentes</span><h2>Resumo por frente</h2></div></div>
  <section class="frentes" id="frentes"></section>

  <div class="secao" id="demandas"><div><span class="kicker">${ico('lista')}Demandas</span><h2>Demandas por frente</h2></div>
    <p>Melhorias, incidentes e demais categorias juntas, por data de abertura. Clique no nome da frente para recolher.</p></div>
  <div class="filtros vidro">
    <div class="linha-f">
      <label class="campo-busca">${ico('busca')}<input type="search" class="busca" id="busca" placeholder="Buscar por nº, ticket, título, sistema, pessoa..." aria-label="Buscar demandas"></label>
      <label class="switch"><input type="checkbox" id="concluidas" checked> Mostrar concluídas</label>
      <span class="acoes">
        <button type="button" class="btn" id="btnOrdem">${ico('ordenar')}<span>Abertura: mais antigas primeiro</span></button>
        <button type="button" class="btn" id="btnFrentes">${ico('recolher')}<span>Recolher frentes</span></button>
        <button type="button" class="btn" id="btnExpandir">${ico('expandir')}<span>Expandir detalhes</span></button>
        <button type="button" class="btn" id="limparFiltros">${ico('limpar')}Limpar filtros</button>
        <button type="button" class="btn solid" id="btnImprimir">${ico('imprimir')}Imprimir / PDF</button></span>
    </div>
    <div class="linha-f" id="chipsFrente" aria-label="Filtrar por frente"></div>
    <div class="linha-f"><span id="chipsTipo" class="linha-f" aria-label="Filtrar por categoria"></span><span class="contador" id="contador"></span></div>
  </div>
  <p class="aviso-lista" id="avisoLista" role="alert" hidden></p>
  <div id="lista"></div>

  <footer class="rodape vidro"><span><b>C.Vale</b> · GECLI - Funcional · ${esc(responsavel)}</span>
  <span>Prazos calculados em relação a <b class="refPrazo">—</b> (data de geração). Arquivo único: abre offline, sem login.</span></footer>
</main>
<script type="application/json" id="dados-relatorio">${json}</script>
<script>(${runtime.toString()})(${JSON.stringify(IC).replace(/</g, '\\u003c')});</script>
</body>
</html>`;
    }

    return { gerar, carregarLogo, frenteCanonica };
})();
