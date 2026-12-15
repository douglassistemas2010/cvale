// =====================================================================
// cards-frente.js — cards "Distribuição por frente" do Dashboard, com contexto
// (estilo em cards-frente.css). Carregado DEPOIS de app.js.
//
// Antes os 4 cards eram fixos no index.html (C4C, ESG, MKT, SAP), com cores antigas e sem
// Dev Interno/Outro. Agora são montados a partir dos dados, um por frente com demandas, na
// cor oficial da frente (corDaFrente). Cada card mostra:
//   - total de demandas e participação no total;
//   - mini linha de tendência: demandas EM ABERTO no fim de cada uma das últimas 8 semanas
//     (abertura ≤ data e ainda não concluída nela — data de conclusão via metricasDemanda);
//   - variação contra a semana passada (▲ cresceu o em aberto, ▼ diminuiu);
//   - barra segmentada: em aberto / em teste / concluídas;
//   - alertas: atrasadas e críticas/alta (só das em aberto).
// Usa globais de app.js: CockpitApp, corDaFrente, ALIAS_FRENTE, STATUS_GRUPO_TESTE,
// CORES_STATUS, metricasDemanda, escapeHtml.
// =====================================================================
(function () {
    'use strict';

    if (typeof CockpitApp === 'undefined') return;

    const ORDEM = ['C4C', 'SAP', 'ESG', 'Dev Interno', 'MKT', 'Outro'];
    const SEMANAS = 8;
    const DIA = 86400000;

    const canon = (origem) => {
        const nome = (origem && String(origem).trim()) || 'Outro';
        return (typeof ALIAS_FRENTE !== 'undefined' && ALIAS_FRENTE[nome]) || nome;
    };
    const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
    const meiaNoite = (t) => new Date(t.getFullYear(), t.getMonth(), t.getDate());

    // Concluída com data conhecida (campo Data Conclusão ou mudança para "Concluído" no histórico).
    // Em 15/12/2026, 32 das 40 concluídas NÃO tinham data nenhuma: metricasDemanda() usa "hoje"
    // nesse caso, o que as faria parecer abertas em todas as semanas passadas e criaria quedas
    // falsas na tendência. Por isso elas ficam FORA da série (continuam no total e na barra).
    function conclusaoConhecida(d) {
        if (d.status !== 'Concluído') return true;
        if (d.dataConclusao) return true;
        return (Array.isArray(d.historico) ? d.historico : [])
            .some((h) => h && h.tipo === 'status' && /→\s*Concluído/.test(String(h.texto || '')));
    }

    // Em aberto no fim do dia `data`: aberta até essa data e não concluída até ela
    function abertaEm(info, data) {
        if (!info.abertura || info.abertura > data) return false;
        return !info.concluida || info.fim > data;
    }

    // Linha + área (SVG 100×36, esticado na largura do card)
    function sparkline(serie, cor) {
        const max = Math.max(1, ...serie);
        const min = Math.min(...serie);
        const faixa = Math.max(1, max - min);
        const pontos = serie.map((v, i) => [
            (i / (serie.length - 1)) * 100,
            32 - ((v - min) / faixa) * 26 // 6px de folga no topo, 4px embaixo
        ]);
        const linha = pontos.map((p) => p.map((n) => n.toFixed(2)).join(',')).join(' ');
        const area = `0,36 ${linha} 100,36`;
        const [ux, uy] = pontos[pontos.length - 1];
        const id = 'fcg' + Math.random().toString(36).slice(2, 8);
        return `<svg class="fc-spark" viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true" style="--sc:${cor}">
            <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="${cor}" stop-opacity=".32"/><stop offset="1" stop-color="${cor}" stop-opacity="0"/>
            </linearGradient></defs>
            <line class="fc-grade" x1="0" y1="12" x2="100" y2="12"/><line class="fc-grade" x1="0" y1="24" x2="100" y2="24"/>
            <polygon class="fc-area" points="${area}" fill="url(#${id})"/>
            <polyline class="fc-linha" points="${linha}" pathLength="100" vector-effect="non-scaling-stroke"/>
            <circle class="fc-ponto-halo" cx="${ux.toFixed(2)}" cy="${uy.toFixed(2)}" r="3"/>
            <circle class="fc-ponto" cx="${ux.toFixed(2)}" cy="${uy.toFixed(2)}" r="1.6"/>
        </svg>`;
    }

    CockpitApp.prototype.renderizarCardsFrente = function () {
        const grid = document.getElementById('cardsTipoGrid');
        if (!grid) return;
        const demandas = this.demandas || [];
        const total = demandas.length;
        const hoje = meiaNoite(new Date());
        const fimSemanas = Array.from({ length: SEMANAS }, (_, i) => new Date(hoje.getTime() - (SEMANAS - 1 - i) * 7 * DIA));
        const grupoTeste = typeof STATUS_GRUPO_TESTE !== 'undefined' ? STATUS_GRUPO_TESTE : [];
        const corTeste = (typeof CORES_STATUS !== 'undefined' && CORES_STATUS['Em Testes Integrados']) || '#1e3a8a';
        const corConcluida = (typeof CORES_STATUS !== 'undefined' && CORES_STATUS['Concluído']) || '#15803d';

        // agrupa por frente (com aliases: SD → SAP etc.)
        const porFrente = new Map();
        demandas.forEach((d) => {
            const f = canon(d.origem);
            if (!porFrente.has(f)) porFrente.set(f, []);
            porFrente.get(f).push(d);
        });
        const frentes = [
            ...ORDEM.filter((f) => porFrente.has(f)),
            ...[...porFrente.keys()].filter((f) => !ORDEM.includes(f)).sort((a, b) => a.localeCompare(b, 'pt-BR'))
        ];

        grid.classList.add('fc-grid');
        grid.innerHTML = frentes.map((frente, i) => {
            const lista = porFrente.get(frente);
            const cor = corDaFrente(frente);
            const nome = escapeHtml(frente);
            const infos = lista.map((d) => ({ d, ...metricasDemanda(d) }));
            const abertas = infos.filter((x) => !x.concluida);
            const emTeste = abertas.filter((x) => grupoTeste.includes(x.d.status)).length;
            const emAberto = abertas.length - emTeste;
            const concluidas = lista.length - abertas.length;
            const atrasadas = abertas.filter((x) => {
                const r = typeof x.d.obterSLARestante === 'function' ? x.d.obterSLARestante() : null;
                return r !== null && r < 0;
            }).length;
            const criticas = abertas.filter((x) => x.d.prioridade === 'Crítica' || x.d.prioridade === 'Alta').length;

            const naSerie = infos.filter((x) => conclusaoConhecida(x.d));
            const foraSerie = infos.length - naSerie.length;
            const serie = fimSemanas.map((data) => naSerie.filter((x) => abertaEm(x, data)).length);
            const delta = serie[serie.length - 1] - serie[serie.length - 2];
            const tendencia = delta > 0
                ? `<span class="fc-tend sobe" title="Demandas em aberto cresceram em relação à semana passada">▲ ${delta} em aberto na semana</span>`
                : delta < 0
                    ? `<span class="fc-tend desce" title="Demandas em aberto diminuíram em relação à semana passada">▼ ${-delta} em aberto na semana</span>`
                    : '<span class="fc-tend igual" title="Sem variação de demandas em aberto na semana">● estável na semana</span>';

            const seg = (n, c, rot) => (n ? `<i style="flex:${n};--c:${c}" title="${rot}: ${n}"></i>` : '');
            const chips = [
                atrasadas ? `<span class="fc-chip" style="--c:#dc2626">${atrasadas} atrasada${atrasadas > 1 ? 's' : ''}</span>` : '',
                criticas ? `<span class="fc-chip" style="--c:#ea580c">${criticas} crítica${criticas > 1 ? 's' : ''}/alta</span>` : '',
                !atrasadas && !criticas && abertas.length ? '<span class="fc-chip" style="--c:#16a34a">sem alertas</span>' : ''
            ].join('');

            return `<div class="tipo-card fc-card" style="--card-color:${cor};--d:${i}" data-frente="${nome}">
                <span class="fc-fio" aria-hidden="true"></span>
                <div class="fc-topo">
                    ${getBadgeFrente(frente)}
                    <span class="fc-share" title="Participação no total de demandas">${pct(lista.length, total)}% do total</span>
                </div>
                <div class="fc-meio">
                    <div class="fc-num">
                        <b class="tipo-card-value">${lista.length}</b>
                        <span class="tipo-card-label">demandas</span>
                    </div>
                    <div class="fc-spark-caixa" title="Em aberto no fim de cada semana (últimas ${SEMANAS}): ${serie.join(' → ')}${foraSerie ? ` · ${foraSerie} concluída${foraSerie > 1 ? 's' : ''} sem data de conclusão fora da tendência` : ''}">
                        ${sparkline(serie, cor)}
                        <span class="fc-spark-rot">8 sem.</span>
                    </div>
                </div>
                ${tendencia}
                <div class="fc-seg" role="img" aria-label="${emAberto} em aberto, ${emTeste} em teste, ${concluidas} concluídas">
                    ${seg(emAberto, cor, 'Em aberto')}${seg(emTeste, corTeste, 'Em teste')}${seg(concluidas, corConcluida, 'Concluídas')}
                </div>
                <div class="fc-leg">
                    <span style="--c:${cor}"><i></i>${emAberto} aberto</span>
                    <span style="--c:${corTeste}"><i></i>${emTeste} teste</span>
                    <span style="--c:${corConcluida}"><i></i>${concluidas} concl.</span>
                </div>
                ${chips ? `<div class="fc-chips">${chips}</div>` : ''}
            </div>`;
        }).join('') || '<p class="fc-vazio">Sem demandas para distribuir por frente.</p>';
    };
})();
