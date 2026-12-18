// ============================================
// ACOMPANHAMENTO DE DEMANDAS VENCIDAS POR E-MAIL (Outlook)
// ============================================
// Botão "Acompanhar" no cabeçalho abre o Outlook com UM e-mail (assunto + corpo) de todas as demandas
// vencidas (as mesmas que o app chama de "atrasadas": `obterStatusSLA() === 'vencido'`, ou seja,
// em aberto, não pausadas e com vencimento anterior a hoje).
//  - Quem recebe: o usuário digita os e-mails (não existe e-mail no cadastro da demanda). O último
//    valor digitado fica lembrado por frente em localStorage.
//  - Nada é enviado pelo app: abre o rascunho no Outlook (link de compose na web ou mailto:) com o corpo em texto
//    simples e copia a tabela formatada (Ctrl+A no corpo e Ctrl+V). Saída apenas pelo Outlook. Sem servidor, sem credenciais.
//  - Nenhum dado da demanda é alterado.
// Carregado DEPOIS de app.js (usa window.app, ALIAS_FRENTE, CORES_PRIORIDADE, corDaFrente, urlCentralServicos).
(function () {
    'use strict';

    const CHAVE = 'cockpit_cobranca_email_v1';
    const AZUL = '#0a6fb5';
    const DIAS_ATRASO_CRITICO = 7;
    const REGEX_EMAIL = /^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]+$/;

    const MSG_INICIAL = 'Prezados,\n\nEspero que estejam bem.';
    // Sem "Atenciosamente": a assinatura do próprio Outlook já fecha o e-mail.
    const MSG_FINAL = 'Pedimos, por gentileza, que nos retornem com:\n- o andamento atual de cada demanda;\n- a nova previsão de conclusão.\n\nSe alguma já tiver sido concluída ou não for mais necessária, basta nos avisar para atualizarmos o acompanhamento.\n\nA equipe GECLI agradece a colaboração e permanece à disposição.';
    // Versão dos textos padrão: textos gravados por versões anteriores são trocados uma vez pelos novos.
    const VERSAO_TEXTOS = 3;

    const esc = (valor) => String(valor === null || valor === undefined ? '' : valor)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

    const ICONE_MAIL = '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"></rect><path d="m22 7-10 6L2 7"></path></svg>';

    // Estado da tela (o que não é preferência gravada)
    const estado = { frente: '', desmarcadas: new Set(), construido: false };

    // ---------- preferências ----------
    function lerPrefs() {
        try {
            const p = JSON.parse(localStorage.getItem(CHAVE) || '{}') || {};
            const textosAtuais = p.versaoTextos === VERSAO_TEXTOS;
            return {
                versaoTextos: VERSAO_TEXTOS,
                para: p.para && typeof p.para === 'object' ? p.para : {},
                inicial: textosAtuais && typeof p.inicial === 'string' ? p.inicial : MSG_INICIAL,
                final: textosAtuais && typeof p.final === 'string' ? p.final : MSG_FINAL,
                descricao: p.descricao !== false,
                ultima: p.ultima === true,
                web: p.web !== false
            };
        } catch (e) {
            return { versaoTextos: VERSAO_TEXTOS, para: {}, inicial: MSG_INICIAL, final: MSG_FINAL, descricao: true, ultima: false, web: true };
        }
    }
    function gravarPrefs(parcial) {
        try {
            localStorage.setItem(CHAVE, JSON.stringify({ ...lerPrefs(), ...parcial }));
        } catch (e) { /* armazenamento indisponível: segue sem lembrar */ }
    }

    // ---------- dados ----------
    function frenteDe(d) {
        const nome = (d.origem && String(d.origem).trim()) || 'Outro';
        return (typeof ALIAS_FRENTE !== 'undefined' && ALIAS_FRENTE[nome]) || nome;
    }

    function vencidas() {
        const todas = window.app && window.app.getDemandas ? window.app.getDemandas() : [];
        return todas
            .filter(d => d.obterStatusSLA() === 'vencido')
            .map(d => ({ d, atraso: Math.max(1, -d.obterSLARestante()), frente: frenteDe(d) }))
            .sort((a, b) => b.atraso - a.atraso || String(a.d.numero).localeCompare(String(b.d.numero)));
    }

    function fmtData(iso) {
        const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        return m ? `${m[3]}/${m[2]}/${m[1]}` : '—';
    }
    const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

    // Contexto só quando acrescenta algo além do título (muitas descrições repetem o título)
    function temContexto(d) {
        const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9à-ú]+/g, ' ').trim();
        const dsc = norm(d.descricao), ttl = norm(d.titulo);
        return !!dsc && !(dsc.includes(ttl) && dsc.length <= ttl.length + 20) && !ttl.includes(dsc);
    }

    function resumir(texto, max) {
        const t = String(texto || '').replace(/\s+/g, ' ').trim();
        return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
    }

    function ultimaInteracao(d) {
        const notas = (Array.isArray(d.notas) ? d.notas : [])
            .filter(n => n && String(n.texto || '').trim() && n.em && !isNaN(Date.parse(n.em)))
            .sort((a, b) => Date.parse(b.em) - Date.parse(a.em));
        return notas[0] || null;
    }

    function lerDestinatarios(texto) {
        const itens = String(texto || '').split(/[;,\s]+/).filter(Boolean);
        return { validos: itens.filter(i => REGEX_EMAIL.test(i)), invalidos: itens.filter(i => !REGEX_EMAIL.test(i)) };
    }

    // ---------- montagem do e-mail ----------
    function assuntoDe(quantidade) {
        return `GECLI | Acompanhamento de Demandas Vencidas - ${quantidade} ${quantidade === 1 ? 'Pendência' : 'Pendências'}`;
    }

    // Contexto gerado a partir dos dados: quantidade, data da posição e gravidade dos atrasos
    function contextoDe(itens) {
        const n = itens.length;
        const maior = itens.reduce((m, i) => Math.max(m, i.atraso), 0);
        const criticas = itens.filter(i => i.atraso > DIAS_ATRASO_CRITICO).length;
        const resumo = n === 1
            ? `No acompanhamento de ${fmtData(dataLocalISO())}, identificamos 1 demanda com prazo vencido há ${plural(maior, 'dia', 'dias')}.`
            : `No acompanhamento de ${fmtData(dataLocalISO())}, identificamos ${n} demandas com prazo vencido. O maior atraso é de ${plural(maior, 'dia', 'dias')}`
                + (criticas ? `, e ${criticas === 1 ? '1 delas já passa' : `${criticas} delas já passam`} de ${DIAS_ATRASO_CRITICO} dias.` : '.');
        return `${resumo}\n\n${n === 1 ? 'Segue a demanda:' : 'Segue a relação, da mais atrasada para a mais recente:'}`;
    }

    function paragrafosHtml(texto) {
        return String(texto || '').trim().split(/\n{2,}/).filter(Boolean)
            .map(p => `<p style="margin:0 0 12px 0;">${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
    }

    function montarEmail(itens, opcoes) {
        const hoje = fmtData(dataLocalISO());
        const maior = itens.reduce((m, i) => Math.max(m, i.atraso), 0);
        const criticas = itens.filter(i => i.atraso > DIAS_ATRASO_CRITICO).length;
        const assunto = assuntoDe(itens.length);

        const TD = 'padding:9px 10px;border:1px solid #e5e7eb;vertical-align:top;font-size:13px;color:#1f2937;';
        const TH = `padding:9px 10px;background:${AZUL};color:#ffffff;font-size:12px;font-weight:600;text-align:left;`;

        const linhas = itens.map(({ d, atraso, frente }, indice) => {
            const fundo = indice % 2 ? '#f8fafc' : '#ffffff';
            const url = urlCentralServicos(d.numeroTicket || d.numero);
            const ticket = d.numeroTicket && d.numeroTicket !== d.numero
                ? `<br><span style="color:#6b7280;font-size:12px;">Ticket ${url ? `<a href="${esc(url)}" style="color:${AZUL};">${esc(d.numeroTicket)}</a>` : esc(d.numeroTicket)}</span>`
                : '';
            // Contexto só quando acrescenta algo além do título (muitas descrições repetem o título)
            const descricao = opcoes.descricao && temContexto(d)
                ? `<br><span style="color:#4b5563;font-size:12px;"><i>Contexto:</i> ${esc(resumir(d.descricao, 260))}</span>` : '';
            const nota = opcoes.ultima ? ultimaInteracao(d) : null;
            const interacao = nota
                ? `<br><span style="color:#6b7280;font-size:12px;"><i>Última interação (${fmtData(nota.em)}${nota.autor ? ', ' + esc(nota.autor) : ''}):</i> ${esc(resumir(nota.texto, 220))}</span>` : '';
            const corPrio = CORES_PRIORIDADE[d.prioridade] || '#475569';
            const corAtraso = atraso > DIAS_ATRASO_CRITICO ? '#b91c1c' : '#c2410c';
            const T = `${TD}background:${fundo};`;
            return `<tr>
<td bgcolor="${fundo}" style="${T}white-space:nowrap;font-weight:700;">${esc(d.numero)}</td>
<td bgcolor="${fundo}" style="${T}"><b>${esc(d.titulo)}</b>${ticket}${descricao}${interacao}</td>
<td bgcolor="${fundo}" style="${T}white-space:nowrap;"><span style="color:${corDaFrente(frente)};">&#9679;</span> ${esc(frente)}</td>
<td bgcolor="${fundo}" style="${T}white-space:nowrap;color:${corPrio};font-weight:600;">${esc(d.prioridade || '—')}</td>
<td bgcolor="${fundo}" style="${T}white-space:nowrap;">${esc(d.status || '—')}</td>
<td bgcolor="${fundo}" style="${T}white-space:nowrap;">${fmtData(d.vencimento)}</td>
<td bgcolor="${fundo}" style="${T}white-space:nowrap;color:${corAtraso};font-weight:700;">${plural(atraso, 'dia', 'dias')}</td>
</tr>`;
        }).join('\n');

        const html = `<div style="font-family:'Segoe UI',Calibri,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1f2937;">
${paragrafosHtml(opcoes.inicial)}
${paragrafosHtml(contextoDe(itens))}
<table cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;margin:4px 0 14px 0;"><tr>
<td bgcolor="#fef2f2" style="background:#fef2f2;border-left:4px solid #dc2626;padding:9px 12px;font-size:13px;color:#7f1d1d;">
<b>${plural(itens.length, 'pendência', 'pendências')}</b> · maior atraso: <b>${plural(maior, 'dia', 'dias')}</b>${criticas ? ` · <b>${criticas}</b> com mais de ${DIAS_ATRASO_CRITICO} dias` : ''} · posição de ${hoje}
</td></tr></table>
<table cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;border:1px solid #e5e7eb;">
<tr>
<th bgcolor="${AZUL}" style="${TH}">Nº</th>
<th bgcolor="${AZUL}" style="${TH}">Demanda</th>
<th bgcolor="${AZUL}" style="${TH}">Frente</th>
<th bgcolor="${AZUL}" style="${TH}">Prioridade</th>
<th bgcolor="${AZUL}" style="${TH}">Situação</th>
<th bgcolor="${AZUL}" style="${TH}">Prazo previsto</th>
<th bgcolor="${AZUL}" style="${TH}">Atraso</th>
</tr>
${linhas}
</table>
<div style="height:14px;line-height:14px;">&nbsp;</div>
${paragrafosHtml(opcoes.final)}
</div>`;

        return { assunto, html, texto: montarTexto(itens, opcoes) };
    }

    // ---------- saídas ----------
    async function copiarFormatado(html, texto) {
        try {
            if (navigator.clipboard && window.ClipboardItem && window.isSecureContext) {
                await navigator.clipboard.write([new ClipboardItem({
                    'text/html': new Blob([html], { type: 'text/html' }),
                    'text/plain': new Blob([texto], { type: 'text/plain' })
                })]);
                return true;
            }
        } catch (e) { /* cai no plano B */ }
        // Plano B: copia o mesmo HTML (já com estilos inline) a partir de um elemento temporário
        const temp = document.createElement('div');
        try {
            temp.style.cssText = 'position:fixed;left:-9999px;top:0;';
            temp.innerHTML = html;
            document.body.appendChild(temp);
            const faixa = document.createRange();
            faixa.selectNodeContents(temp);
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(faixa);
            const ok = document.execCommand('copy');
            sel.removeAllRanges();
            return ok;
        } catch (e) {
            return false;
        } finally {
            temp.remove();
        }
    }

    // Rascunho no Outlook com assunto e corpo JÁ preenchidos (texto simples; a tabela colorida vai para a área de
    // transferência). Limites MEDIDOS em 18/12/2026 nesta estação (novo Outlook 1.2026.1207, Edge):
    //  - Outlook na web (link de compose): corpo de 7 mil caracteres (URL de 14 mil) chegou inteiro, com acentos e quebras.
    //  - mailto:: o novo Outlook aceita 20 mil, MAS o Edge/Chrome no Windows descarta em silêncio protocolo externo com
    //    mais de 2048 caracteres. Por isso o mailto só é usado se couber; senão vai pelo Outlook na web, sem cortar nada.
    const LIMITE_MAILTO = 2000;
    const LIMITE_URL_WEB = 12000;

    // O link (mailto ou Outlook na web) só aceita texto simples: HTML aparece com as tags (testado em 18/12/2026).
    // Por isso a "tabela" é uma linha por demanda com colunas separadas por " | " (o Outlook usa fonte proporcional,
    // então alinhar com espaços não funciona). A tabela colorida de verdade vai para a área de transferência.
    // A coluna Prioridade só entra quando há prioridades diferentes (todas iguais é ruído).
    function linhaTabela({ d, atraso, frente }, indice, comPrioridade) {
        const demanda = d.numeroTicket && d.numeroTicket !== d.numero ? `${d.numero} (ticket ${d.numeroTicket})` : d.numero;
        return [
            indice + 1,
            demanda,
            resumir(d.titulo, 80),
            frente,
            ...(comPrioridade ? [d.prioridade || '-'] : []),
            d.status || '-',
            d.vencimento ? fmtData(d.vencimento) : '-',
            plural(atraso, 'dia', 'dias')
        ].join(' | ');
    }

    function tabelaTexto(lista) {
        const comPrioridade = new Set(lista.map(i => i.d.prioridade || '-')).size > 1;
        const cabecalho = ['Nº', 'Demanda', 'Título', 'Frente', ...(comPrioridade ? ['Prioridade'] : []), 'Situação', 'Prazo previsto', 'Atraso'].join(' | ');
        return [cabecalho, ...lista.map((item, i) => linhaTabela(item, i, comPrioridade))].join('\n');
    }

    function detalheTexto({ d }, opcoes, comDescricao) {
        const partes = [];
        if (comDescricao && temContexto(d)) partes.push(resumir(d.descricao, 260));
        const nota = opcoes.ultima ? ultimaInteracao(d) : null;
        if (nota) partes.push(`última interação em ${fmtData(nota.em)}: ${resumir(nota.texto, 200)}`);
        return partes.length ? `- Demanda ${d.numero}: ${partes.join(' | ')}` : '';
    }

    // Corpo em texto simples. `n` limita a quantidade de demandas (só em último caso, com aviso no próprio e-mail).
    function montarTexto(itens, opcoes, n = itens.length, comDescricao = opcoes.descricao !== false) {
        const resto = itens.length - n;
        const lista = itens.slice(0, n);
        const detalhes = lista.map(item => detalheTexto(item, opcoes, comDescricao)).filter(Boolean);
        return [
            String(opcoes.inicial || '').trim(),
            contextoDe(itens),
            tabelaTexto(lista),
            detalhes.length ? `Observações:\n${detalhes.join('\n')}` : '',
            resto > 0 ? `(+ ${plural(resto, 'demanda vencida não listada', 'demandas vencidas não listadas')} por limite de tamanho do e-mail)` : '',
            String(opcoes.final || '').trim()
        ].filter(Boolean).join('\n\n');
    }

    function montarMailto(para, itens, opcoes, web) {
        const assunto = encodeURIComponent(assuntoDe(itens.length));
        const lista = para.map(e => encodeURIComponent(e).replace(/%40/g, '@')).join(',');
        const urlWeb = (texto) => `https://outlook.office.com/mail/deeplink/compose?to=${lista}&subject=${assunto}&body=${encodeURIComponent(texto)}`;
        const urlMailto = (texto) => `mailto:${lista}?subject=${assunto}&body=${encodeURIComponent(texto.replace(/\n/g, '\r\n'))}`;
        const total = itens.length;
        const completo = montarTexto(itens, opcoes);

        if (!web) {
            const url = urlMailto(completo);
            if (url.length <= LIMITE_MAILTO) return { url, web: false, trocou: false, incluidos: total, total };
        }
        // Outlook na web: preferência do usuário ou e-mail grande demais para o mailto
        if (urlWeb(completo).length <= LIMITE_URL_WEB) return { url: urlWeb(completo), web: true, trocou: !web, incluidos: total, total };
        // Muito grande até para o web: tira descrições antes de cortar demandas
        const semDescricao = montarTexto(itens, opcoes, total, false);
        if (urlWeb(semDescricao).length <= LIMITE_URL_WEB) return { url: urlWeb(semDescricao), web: true, trocou: !web, incluidos: total, total };
        let n = total;
        while (n > 1 && urlWeb(montarTexto(itens, opcoes, n, false)).length > LIMITE_URL_WEB) n--;
        return { url: urlWeb(montarTexto(itens, opcoes, n, false)), web: true, trocou: !web, incluidos: n, total };
    }

    function abrirNoOutlook(url) {
        const a = document.createElement('a');
        a.href = url;
        if (/^https?:/i.test(url)) { a.target = '_blank'; a.rel = 'noopener'; }
        document.body.appendChild(a);
        a.click();
        a.remove();
    }

    const toast = (msg, tipo) => { if (window.app && window.app.mostrarToast) window.app.mostrarToast(msg, tipo); };

    // ---------- tela ----------
    const $ = (id) => document.getElementById(id);

    function construir() {
        if (estado.construido) return;
        const prefs = lerPrefs();
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.id = 'modalCobranca';
        modal.innerHTML = `
<div class="modal-content cob-content" role="dialog" aria-modal="true" aria-labelledby="cobTitulo">
    <div class="modal-header">
        <h2 class="modal-title" id="cobTitulo">Acompanhamento de demandas vencidas</h2>
        <div class="modal-header-actions"><button class="modal-close" id="cobFechar" aria-label="Fechar">&times;</button></div>
    </div>
    <div class="cob-grid">
        <div class="cob-col">
            <div class="cob-campo">
                <label class="form-label" for="cobPara">Para (e-mails separados por ; ou vírgula)</label>
                <input type="text" class="form-input" id="cobPara" placeholder="nome@cvale.com.br; outro@cvale.com.br" autocomplete="off" spellcheck="false">
                <div class="cob-dica" id="cobParaDica"></div>
            </div>
            <div class="cob-campo">
                <span class="form-label">Frente</span>
                <div class="cob-chips" id="cobFrentes"></div>
            </div>
            <div class="cob-campo">
                <span class="form-label" id="cobListaTitulo">Demandas no e-mail</span>
                <div class="cob-lista" id="cobLista"></div>
            </div>
            <div class="cob-campo">
                <label class="form-label" for="cobInicial">Mensagem inicial</label>
                <textarea class="form-textarea cob-texto" id="cobInicial" rows="4"></textarea>
            </div>
            <div class="cob-campo">
                <label class="form-label" for="cobFinal">Mensagem final</label>
                <textarea class="form-textarea cob-texto" id="cobFinal" rows="4"></textarea>
            </div>
            <div class="cob-opcoes">
                <label class="cob-check"><input type="checkbox" id="cobDescricao"> Incluir descrição da demanda</label>
                <label class="cob-check"><input type="checkbox" id="cobUltima"> Incluir última interação (nota)</label>
                <label class="cob-check"><input type="checkbox" id="cobWeb"> Abrir no Outlook na web (desmarcado: Outlook do Windows; textos longos vão sempre pela web)</label>
            </div>
        </div>
        <div class="cob-col">
            <div class="cob-assunto"><span class="cob-assunto-rotulo">Assunto</span><span id="cobAssunto"></span></div>
            <div class="cob-previa" id="cobPrevia" aria-label="Pré-visualização do e-mail"></div>
            <div class="cob-acoes">
                <button type="button" class="btn btn-primary" id="cobAbrir" title="Abre o rascunho no Outlook com o corpo preenchido">${ICONE_MAIL}<span>Abrir no Outlook</span></button>
            </div>
            <div class="cob-dica">O app não envia nada: o Outlook abre com o rascunho e você revisa e envia por lá. O corpo vai em texto simples; a tabela colorida fica copiada — Ctrl+A no corpo e Ctrl+V.</div>
        </div>
    </div>
</div>`;
        document.body.appendChild(modal);

        $('cobInicial').value = prefs.inicial;
        $('cobFinal').value = prefs.final;
        $('cobDescricao').checked = prefs.descricao;
        $('cobUltima').checked = prefs.ultima;
        $('cobWeb').checked = prefs.web;

        $('cobFechar').addEventListener('click', fechar);
        let pressionouFundo = false;
        modal.addEventListener('mousedown', (e) => { pressionouFundo = e.target === modal; });
        modal.addEventListener('click', (e) => { if (e.target === modal && pressionouFundo) fechar(); pressionouFundo = false; });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('active')) fechar(); });

        $('cobPara').addEventListener('input', () => {
            const para = { ...lerPrefs().para, [estado.frente]: $('cobPara').value };
            gravarPrefs({ para });
            atualizarDicaPara();
        });
        $('cobInicial').addEventListener('input', () => { gravarPrefs({ inicial: $('cobInicial').value }); atualizarPrevia(); });
        $('cobFinal').addEventListener('input', () => { gravarPrefs({ final: $('cobFinal').value }); atualizarPrevia(); });
        $('cobDescricao').addEventListener('change', () => { gravarPrefs({ descricao: $('cobDescricao').checked }); atualizarPrevia(); });
        $('cobUltima').addEventListener('change', () => { gravarPrefs({ ultima: $('cobUltima').checked }); atualizarPrevia(); });
        $('cobWeb').addEventListener('change', () => gravarPrefs({ web: $('cobWeb').checked }));

        $('cobFrentes').addEventListener('click', (e) => {
            const b = e.target.closest('[data-frente]');
            if (!b) return;
            estado.frente = b.dataset.frente;
            estado.desmarcadas.clear();
            carregarPara();
            atualizar();
        });
        $('cobLista').addEventListener('change', (e) => {
            const c = e.target.closest('input[data-num]');
            if (!c) return;
            if (c.checked) estado.desmarcadas.delete(c.dataset.num); else estado.desmarcadas.add(c.dataset.num);
            atualizarPrevia();
            atualizarContagem();
        });

        $('cobAbrir').addEventListener('click', abrirNoOutlookDoModal);

        estado.construido = true;
    }

    function carregarPara() {
        $('cobPara').value = lerPrefs().para[estado.frente] || '';
        atualizarDicaPara();
    }

    function atualizarDicaPara() {
        const { validos, invalidos } = lerDestinatarios($('cobPara').value);
        const dica = $('cobParaDica');
        dica.classList.toggle('cob-erro', invalidos.length > 0);
        dica.textContent = invalidos.length
            ? `E-mail inválido: ${invalidos.join(', ')}`
            : (validos.length ? plural(validos.length, 'destinatário', 'destinatários') : 'Digite quem vai receber o e-mail.');
    }

    function itensDaFrente() {
        return vencidas().filter(i => !estado.frente || i.frente === estado.frente);
    }
    function itensSelecionados() {
        return itensDaFrente().filter(i => !estado.desmarcadas.has(String(i.d.numero)));
    }

    function atualizar() {
        const todas = vencidas();
        const frentes = [...new Set(todas.map(i => i.frente))];
        if (estado.frente && !frentes.includes(estado.frente)) estado.frente = '';

        const chip = (valor, rotulo, qtd) =>
            `<button type="button" class="cob-chip${estado.frente === valor ? ' ativo' : ''}" data-frente="${esc(valor)}" aria-pressed="${estado.frente === valor}">${esc(rotulo)} <b>${qtd}</b></button>`;
        $('cobFrentes').innerHTML = chip('', 'Todas', todas.length) +
            frentes.map(f => chip(f, f, todas.filter(i => i.frente === f).length)).join('');

        $('cobLista').innerHTML = itensDaFrente().map(({ d, atraso }) => `
<label class="cob-item">
    <input type="checkbox" data-num="${esc(d.numero)}" ${estado.desmarcadas.has(String(d.numero)) ? '' : 'checked'}>
    <span class="cob-item-texto"><b>${esc(d.numero)}</b> ${esc(d.titulo)}</span>
    <span class="cob-item-atraso">${atraso}d</span>
</label>`).join('') || '<div class="cob-vazio">Nenhuma demanda vencida.</div>';

        atualizarContagem();
        atualizarPrevia();
    }

    function atualizarContagem() {
        $('cobListaTitulo').textContent = `Demandas no e-mail (${itensSelecionados().length} de ${itensDaFrente().length})`;
    }

    function opcoesEmail() {
        return {
            frente: estado.frente,
            inicial: $('cobInicial').value,
            final: $('cobFinal').value,
            descricao: $('cobDescricao').checked,
            ultima: $('cobUltima').checked
        };
    }

    function atualizarPrevia() {
        const itens = itensSelecionados();
        const previa = $('cobPrevia');
        const semItens = !itens.length;
        ['cobAbrir'].forEach(id => { $(id).disabled = semItens; });
        if (semItens) {
            previa.innerHTML = '<div class="cob-vazio">Nenhuma demanda selecionada.</div>';
            $('cobAssunto').textContent = '—';
            return;
        }
        const { assunto, html } = montarEmail(itens, opcoesEmail());
        $('cobAssunto').textContent = assunto;
        previa.innerHTML = html;
    }

    async function abrirNoOutlookDoModal() {
        const itens = itensSelecionados();
        if (!itens.length) return;
        const { html, texto } = montarEmail(itens, opcoesEmail());
        const { validos, invalidos } = lerDestinatarios($('cobPara').value);

        if (!validos.length || invalidos.length) {
            toast(invalidos.length ? `E-mail inválido: ${invalidos.join(', ')}` : 'Informe ao menos um e-mail em "Para".', 'warning');
            $('cobPara').focus();
            return;
        }
        await abrirRascunho(validos, itens, opcoesEmail(), html, texto, $('cobWeb').checked);
    }

    // Outlook com o corpo JÁ preenchido (texto simples). Em paralelo copia a tabela formatada:
    // para trocar o texto pela tabela, selecione o corpo (Ctrl+A) e cole (Ctrl+V).
    async function abrirRascunho(para, itens, opcoes, html, texto, web) {
        const copiou = await copiarFormatado(html, texto); // antes de abrir o Outlook (depois a página perde o foco)
        const r = montarMailto(para, itens, opcoes, web);
        abrirNoOutlook(r.url);
        const cortou = r.incluidos < r.total;
        const onde = r.web ? 'Outlook na web' : 'Outlook';
        const partes = [cortou ? `${onde} aberto com ${r.incluidos} de ${r.total} demandas (limite de tamanho).` : `${onde} aberto com assunto e corpo preenchidos (${plural(r.total, 'pendência', 'pendências')}).`];
        if (r.trocou) partes.push('O texto passou do limite do link do Outlook do Windows, por isso foi aberto na web.');
        if (copiou) partes.push(cortou ? 'A tabela completa foi copiada: Ctrl+A no corpo e Ctrl+V.' : 'Quer a tabela colorida? Ctrl+A no corpo e Ctrl+V.');
        if (!para.length) partes.push('Defina os destinatários em "Opções do e-mail".');
        toast(partes.join(' '), cortou ? 'warning' : 'info');
    }

    // Clique direto em "Cobrar": abre o Outlook com tudo preenchido (todas as vencidas, destinatários salvos).
    async function cobrarDireto() {
        if (!window.app) return;
        const itens = vencidas();
        if (!itens.length) {
            toast('Nenhuma demanda vencida no momento.', 'success');
            return;
        }
        const prefs = lerPrefs();
        const { validos } = lerDestinatarios(prefs.para['']);
        const opcoes = { frente: '', inicial: prefs.inicial, final: prefs.final, descricao: prefs.descricao, ultima: prefs.ultima };
        const { html, texto } = montarEmail(itens, opcoes);
        await abrirRascunho(validos, itens, opcoes, html, texto, prefs.web);
    }

    function abrir() {
        if (!window.app) return;
        if (!vencidas().length) {
            toast('Nenhuma demanda vencida no momento. 🎉', 'success');
            return;
        }
        construir();
        estado.frente = '';
        estado.desmarcadas.clear();
        carregarPara();
        atualizar();
        $('modalCobranca').classList.add('active');
    }

    function fechar() {
        $('modalCobranca')?.classList.remove('active');
    }

    document.getElementById('btnCobrarEmail')?.addEventListener('click', cobrarDireto);
    document.getElementById('btnCobrarOpcoes')?.addEventListener('click', abrir);
    window.CobrancaEmail = { abrir, fechar, cobrarDireto, montarEmail, montarMailto };
})();
