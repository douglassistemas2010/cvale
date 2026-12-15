// =====================================================================
// ios-claro.js — estrutura e comportamento do acabamento estilo iOS no tema claro
// (visual em ios-claro.css). Carregado DEPOIS de refino-ui.js (que cria o .tab-slider).
//
//  - agrupa cabeçalho + aviso de sincronização + abas em .ios-barra (barra de vidro
//    flutuante) e os botões de aba em .ios-seg (segmented control). No tema escuro
//    esses dois wrappers são "display: contents" e não alteram nada;
//  - mede a altura da barra aberta em --ios-topo (espaço reservado no topo da área rolável);
//  - liga a classe body.ios-compacto ao rolar (barra encolhe);
//  - passa a posição do cursor para --mx/--my nos cartões (luz que acompanha o mouse).
//    Só altera `style` (não classes): a guarda de contraste observa classes e não
//    deve rodar a cada movimento do mouse.
// =====================================================================
(function () {
    'use strict';

    const app = document.querySelector('.app-container');
    const header = app && app.querySelector(':scope > .header');
    const tabs = app && app.querySelector(':scope > .tabs');
    const aviso = document.getElementById('avisoSync');
    const area = document.getElementById('contentArea');
    if (!app || !header || !tabs || !area) return;

    const body = document.body;
    const claro = () => body.classList.contains('theme-light');
    const reduzMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');

    // ---------- Estrutura: barra única e cápsula das abas ----------
    const barra = document.createElement('div');
    barra.className = 'ios-barra';
    app.insertBefore(barra, header);
    barra.appendChild(header);
    if (aviso && aviso.parentElement === app) barra.appendChild(aviso);
    barra.appendChild(tabs);

    const botoes = Array.from(tabs.querySelectorAll(':scope > .tab'));
    if (botoes.length) {
        const seg = document.createElement('div');
        seg.className = 'ios-seg';
        tabs.insertBefore(seg, botoes[0]);
        botoes.forEach((b) => seg.appendChild(b));
    }
    // o indicador deslizante (refino-ui.js) recalcula a posição no evento resize
    window.dispatchEvent(new Event('resize'));

    // ---------- Altura da barra aberta → --ios-topo ----------
    // Só cresce, a não ser num "reinício" (janela redimensionada, troca de tema, aviso de
    // sincronização aparecendo/sumindo): enquanto a barra anima de compacta para aberta, as
    // alturas intermediárias são menores e não podem mexer no espaço reservado (o conteúdo tremeria).
    let alturaAberta = 0;
    function medir(reiniciar) {
        if (!claro() || body.classList.contains('ios-compacto')) return;
        const h = Math.ceil(barra.getBoundingClientRect().height);
        if (h > 0 && (reiniciar === true ? h !== alturaAberta : h > alturaAberta)) {
            alturaAberta = h;
            body.style.setProperty('--ios-topo', h + 'px');
        }
    }
    if (window.ResizeObserver) new ResizeObserver(() => medir(false)).observe(barra);
    window.addEventListener('resize', () => medir(true));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => medir(true));
    window.addEventListener('load', () => medir(true));
    if (aviso) {
        new MutationObserver(() => requestAnimationFrame(() => medir(true)))
            .observe(aviso, { attributes: true, attributeFilter: ['hidden'] });
    }

    // ---------- Barra compacta ao rolar ----------
    // Liga acima de 48px e desliga abaixo de 16px (folga evita piscar perto do limite).
    function atualizarCompacto() {
        const atual = body.classList.contains('ios-compacto');
        const y = area.scrollTop;
        const deve = claro() && (atual ? y > 16 : y > 48);
        if (deve !== atual) body.classList.toggle('ios-compacto', deve);
    }
    area.addEventListener('scroll', atualizarCompacto, { passive: true });

    // Troca de tema (só ela: a própria classe ios-compacto também muda o body e é ignorada)
    let temaAtual = claro();
    new MutationObserver(() => {
        if (claro() === temaAtual) return;
        temaAtual = claro();
        if (!temaAtual) body.classList.remove('ios-compacto');
        requestAnimationFrame(() => {
            medir(true);
            atualizarCompacto();
            window.dispatchEvent(new Event('resize'));
        });
    }).observe(body, { attributes: true, attributeFilter: ['class'] });

    medir(true);

    // ---------- Luz que acompanha o cursor ----------
    const CARTOES = '#tab-dashboard .card, #tab-dashboard .stat-small, #tab-dashboard .tipo-card, '
        + '.chart-container, .reu-kpi, .ins-kpi, .ins-stat, .timeline-kpi';
    let ultimo = null;
    let agendado = false;
    document.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || !claro() || reduzMovimento.matches) return;
        ultimo = e;
        if (agendado) return;
        agendado = true;
        requestAnimationFrame(() => {
            agendado = false;
            const alvo = ultimo.target && ultimo.target.closest ? ultimo.target.closest(CARTOES) : null;
            if (!alvo) return;
            const r = alvo.getBoundingClientRect();
            alvo.style.setProperty('--mx', Math.round(ultimo.clientX - r.left) + 'px');
            alvo.style.setProperty('--my', Math.round(ultimo.clientY - r.top) + 'px');
        });
    }, { passive: true });
})();
