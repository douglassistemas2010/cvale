// ============================================
// CONFIGURAÇÃO SUPABASE - Minhas Atividades
// ============================================
// Preencha SUPABASE_URL e SUPABASE_ANON_KEY com os valores do seu projeto
// (Supabase > Project Settings > API). A anon key é pública por design
// (protegida pelas políticas de RLS criadas em supabase/schema.sql) —
// pode ficar neste arquivo mesmo em repositório público no GitHub.
const SUPABASE_URL = 'https://chnebivdbwabitgvmkat.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_u5aedyAAum54EeiDdk4vBQ_E6JQmzRL';

// db.schema: 'cvale' — este app usa uma gaveta (schema) própria dentro do
// banco-principal compartilhado, em vez do schema "public" padrão. O schema
// "cvale" também precisa estar em Project Settings > API > Exposed schemas.
// Se a biblioteca (CDN jsdelivr) não carregar — rede bloqueada ou sem internet —, o cliente fica
// null em vez de quebrar este arquivo (antes o erro deixava CockpitAuth/supabaseClient inacessíveis
// e toda gravação falhava em silêncio). O app mostra o aviso de "sem conexão com o servidor".
const supabaseClient = (() => {
    if (!SUPABASE_URL.startsWith('http')) return null;
    if (!window.supabase) {
        console.warn('⚠️ Biblioteca do Supabase não carregou (CDN bloqueada ou sem rede).');
        return null;
    }
    return window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { db: { schema: 'cvale' } });
})();

if (!supabaseClient) {
    console.warn('⚠️ Supabase não configurado (supabase-config.js). Rodando apenas com localStorage/SEED.');
}

// Estado de autenticação (somente o dono do cockpit consegue gravar — ver RLS em schema.sql)
const CockpitAuth = {
    usuario: null,

    async inicializar() {
        if (!supabaseClient) return;
        const { data } = await supabaseClient.auth.getSession();
        this.usuario = data?.session?.user || null;
        this.atualizarIndicador();

        supabaseClient.auth.onAuthStateChange((_evento, session) => {
            const estavaLogado = this.estaLogado();
            this.usuario = session?.user || null;
            this.atualizarIndicador();
            // Avisa o app (inclui login feito em outra janela do mesmo perfil, que chega pelo storage)
            if (estavaLogado !== this.estaLogado()) {
                window.dispatchEvent(new CustomEvent('cockpit-auth', { detail: { logado: this.estaLogado() } }));
            }
        });
    },

    estaLogado() {
        return !!this.usuario;
    },

    // Abre o modal de login (#loginModal no index.html) e resolve quando ele fecha — logado ou não.
    // Antes usava window.prompt, que mostrava a senha em texto aberto e não deixava o gerenciador de
    // senhas do Edge preencher. O erro aparece dentro do modal, sem fechar, para tentar de novo.
    entrar() {
        if (!supabaseClient) {
            alert('Sem conexão com o servidor: a biblioteca do Supabase não carregou nesta rede.');
            return Promise.resolve();
        }
        const modal = document.getElementById('loginModal');
        const form = document.getElementById('loginForm');
        const campoEmail = document.getElementById('loginEmail');
        const campoSenha = document.getElementById('loginSenha');
        const erro = document.getElementById('loginErro');
        const botao = document.getElementById('loginEntrar');
        const cancelar = document.getElementById('loginCancelar');
        if (!modal || !form) return Promise.resolve();
        // Já aberto (ex.: Ctrl+Alt+L de novo): devolve o mesmo login, sem registrar eventos em dobro.
        if (this.loginAberto) return this.loginAberto;

        this.loginAberto = new Promise((resolve) => {
            erro.hidden = true;
            erro.textContent = '';
            campoSenha.value = '';
            modal.classList.add('active');
            // Foco depois que o modal fica visível (durante a transição de entrada o campo não aceita foco)
            setTimeout(() => (campoEmail.value ? campoSenha : campoEmail).focus(), 80);

            const fechar = () => {
                modal.classList.remove('active');
                limpar();
                this.loginAberto = null;
                resolve();
            };
            const mostrarErro = (texto) => {
                erro.textContent = texto;
                erro.hidden = false;
                campoSenha.select();
            };
            const aoEnviar = async (e) => {
                e.preventDefault();
                botao.disabled = true;
                botao.textContent = 'Entrando…';
                try {
                    const { data, error } = await supabaseClient.auth.signInWithPassword({
                        email: campoEmail.value.trim(),
                        password: campoSenha.value
                    });
                    if (error) {
                        mostrarErro('Não foi possível entrar: ' + error.message);
                        return;
                    }
                    this.usuario = data?.user || this.usuario;
                    campoSenha.value = '';
                    this.atualizarIndicador();
                    fechar();
                } catch (err) {
                    mostrarErro('Sem resposta do servidor. Verifique a conexão e tente de novo.');
                } finally {
                    botao.disabled = false;
                    botao.textContent = 'Entrar';
                }
            };
            const aoTeclar = (e) => { if (e.key === 'Escape') fechar(); };
            const aoClicarFundo = (e) => { if (e.target === modal) fechar(); };
            const limpar = () => {
                form.removeEventListener('submit', aoEnviar);
                cancelar.removeEventListener('click', fechar);
                document.removeEventListener('keydown', aoTeclar);
                modal.removeEventListener('click', aoClicarFundo);
            };
            form.addEventListener('submit', aoEnviar);
            cancelar.addEventListener('click', fechar);
            document.addEventListener('keydown', aoTeclar);
            modal.addEventListener('click', aoClicarFundo);
        });
        return this.loginAberto;
    },

    async sair() {
        if (!supabaseClient) return;
        await supabaseClient.auth.signOut();
        this.atualizarIndicador();
    },

    atualizarIndicador() {
        // Importar só aparece no modo edição (grava no servidor; sem login ficaria só local)
        document.getElementById('btnImportDemandas')?.classList.toggle('oculto-ui', !this.estaLogado());
        const btn = document.getElementById('btnAuthSupabase');
        if (!btn) return;
        if (this.estaLogado()) {
            btn.innerHTML = '<span data-icon="unlock" style="margin-right: 0.25rem;"></span>Modo edição';
            btn.title = 'Logado como ' + this.usuario.email + ' — clique para sair';
        } else {
            btn.innerHTML = '<span data-icon="lock" style="margin-right: 0.25rem;"></span>Somente leitura';
            btn.title = 'Clique para entrar e habilitar edição/gravação';
        }
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }
};
