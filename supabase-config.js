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

    async entrar() {
        if (!supabaseClient) {
            alert('Configure o Supabase em supabase-config.js antes de entrar.');
            return;
        }
        const email = window.prompt('E-mail de acesso (modo edição):');
        if (!email) return;
        const senha = window.prompt('Senha:');
        if (!senha) return;

        const { error } = await supabaseClient.auth.signInWithPassword({ email, password: senha });
        if (error) {
            alert('Não foi possível entrar: ' + error.message);
            return;
        }
        this.atualizarIndicador();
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
