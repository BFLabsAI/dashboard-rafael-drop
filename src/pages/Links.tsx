import { useEffect, useState } from 'react';
import { ExternalLink, Link2, Plus, Save } from 'lucide-react';
import { Layout } from '../components/Layout';
import { supabase } from '../lib/supabase';

const STATUS_OPTIONS = [
    'valor cheio',
    '10% de desconto',
    '20% de desconto',
    'grupo whatsapp',
] as const;

type LinkStatus = typeof STATUS_OPTIONS[number];

interface AgentLink {
    id: number;
    produto: string | null;
    status: string | null;
    link: string | null;
    ativo: boolean | null;
    created_at: string | null;
}

function isHttpUrl(value: string): boolean {
    return /^https?:\/\//i.test(value);
}

function formatCreatedAt(value: string | null): string {
    if (!value) return 'Não informado';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Não informado';

    return date.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function getErrorMessage(error: unknown): string {
    if (error instanceof Error && error.message) return error.message;

    if (typeof error === 'object' && error !== null) {
        const record = error as Record<string, unknown>;
        const parts = ['message', 'details', 'hint']
            .map((key) => record[key])
            .filter((part): part is string => typeof part === 'string' && part.trim().length > 0);

        if (parts.length > 0) return parts.join(' | ');
    }

    return 'Erro desconhecido.';
}

export function Links() {
    const [links, setLinks] = useState<AgentLink[]>([]);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState({
        produto: '',
        status: 'valor cheio' as LinkStatus,
        link: '',
    });

    async function fetchLinks() {
        try {
            setFetchError(null);
            const { data, error } = await supabase
                .from('links_agenteia')
                .select('id, produto, status, link, ativo, created_at')
                .order('created_at', { ascending: false });

            if (error) throw error;
            setLinks((data as AgentLink[]) || []);
        } catch (error) {
            console.error('Error fetching links:', error);
            setFetchError(getErrorMessage(error));
            setLinks([]);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchLinks();
    }, []);

    async function handleCreateLink(e: React.FormEvent) {
        e.preventDefault();

        if (!form.produto.trim() || !form.link.trim()) {
            alert('Preencha o nome do produto e o link.');
            return;
        }

        setSaving(true);
        try {
            const { error } = await supabase
                .from('links_agenteia')
                .insert([{
                    produto: form.produto.trim(),
                    status: form.status,
                    link: form.link.trim(),
                    ativo: true,
                }]);

            if (error) throw error;

            setForm({
                produto: '',
                status: 'valor cheio',
                link: '',
            });
            setShowForm(false);
            await fetchLinks();
        } catch (error) {
            console.error('Error creating link:', error);
            alert(`Erro ao cadastrar link: ${getErrorMessage(error)}`);
        } finally {
            setSaving(false);
        }
    }

    async function handleToggleActive(linkId: number, nextValue: boolean) {
        try {
            const { error } = await supabase
                .from('links_agenteia')
                .update({ ativo: nextValue })
                .eq('id', linkId);

            if (error) throw error;

            setLinks((current) =>
                current.map((item) =>
                    item.id === linkId ? { ...item, ativo: nextValue } : item
                )
            );
        } catch (error) {
            console.error('Error updating ativo:', error);
            alert(`Erro ao atualizar status do link: ${getErrorMessage(error)}`);
        }
    }

    return (
        <Layout>
            <div className="space-y-8">
                <div className="bg-navy-800 p-6 rounded-3xl border border-navy-700 shadow-xl flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h2 className="text-xl font-bold text-white">Links do Agente</h2>
                        <p className="text-sm text-slate-400 mt-2">
                            Gerencie os links usados pelo agente de IA na tabela <span className="text-neon-blue font-medium">links_agenteia</span>.
                        </p>
                    </div>
                    <button
                        onClick={() => setShowForm((current) => !current)}
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-neon-blue text-navy-900 font-bold hover:bg-white transition-colors"
                    >
                        <Plus size={18} />
                        Acrescentar link
                    </button>
                </div>

                {showForm && (
                    <form onSubmit={handleCreateLink} className="bg-navy-800 p-6 rounded-3xl border border-navy-700 shadow-xl space-y-5">
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-2">
                                    Nome do produto
                                </label>
                                <input
                                    type="text"
                                    value={form.produto}
                                    onChange={(e) => setForm((current) => ({ ...current, produto: e.target.value }))}
                                    placeholder="Ex: ABC do Drop"
                                    className="w-full px-4 py-3 bg-navy-900 border border-navy-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-neon-blue"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-2">
                                    Status
                                </label>
                                <select
                                    value={form.status}
                                    onChange={(e) => setForm((current) => ({ ...current, status: e.target.value as LinkStatus }))}
                                    className="w-full px-4 py-3 bg-navy-900 border border-navy-700 rounded-xl text-white focus:outline-none focus:border-neon-blue"
                                >
                                    {STATUS_OPTIONS.map((statusOption) => (
                                        <option key={statusOption} value={statusOption}>
                                            {statusOption}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-2">
                                    Link
                                </label>
                                <input
                                    type="text"
                                    value={form.link}
                                    onChange={(e) => setForm((current) => ({ ...current, link: e.target.value }))}
                                    placeholder="https://..."
                                    className="w-full px-4 py-3 bg-navy-900 border border-navy-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-neon-blue"
                                />
                            </div>
                        </div>

                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={saving}
                                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-emerald-500 text-navy-900 font-bold hover:bg-emerald-400 transition-colors disabled:opacity-50"
                            >
                                <Save size={18} />
                                {saving ? 'Salvando...' : 'Salvar link'}
                            </button>
                        </div>
                    </form>
                )}

                {fetchError && (
                    <div className="rounded-3xl border border-red-500/40 bg-red-500/10 px-5 py-4 text-sm text-red-100">
                        Erro ao carregar dados do Supabase: {fetchError}
                    </div>
                )}

                {loading ? (
                    <div className="flex items-center justify-center h-64">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-neon-blue"></div>
                    </div>
                ) : links.length === 0 ? (
                    <div className="bg-navy-800 rounded-3xl border border-navy-700 shadow-xl p-10 text-center">
                        <div className="w-16 h-16 mx-auto rounded-2xl bg-navy-900 border border-navy-700 flex items-center justify-center mb-4">
                            <Link2 className="text-slate-500" size={28} />
                        </div>
                        <h3 className="text-lg font-bold text-white">Nenhum link encontrado</h3>
                        <p className="text-sm text-slate-400 mt-2">
                            Cadastre o primeiro link para começar.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                        {links.map((item) => (
                            <div key={item.id} className="bg-navy-800 rounded-3xl border border-navy-700 shadow-xl p-6 space-y-5">
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <h3 className="text-lg font-bold text-white">{item.produto || 'Produto sem nome'}</h3>
                                        <p className="text-sm text-slate-400 mt-2">{item.status || 'Sem status'}</p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => handleToggleActive(item.id, !(item.ativo ?? false))}
                                        className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors border-2 ${(item.ativo ?? false)
                                            ? 'bg-emerald-500 border-emerald-400'
                                            : 'bg-navy-700 border-navy-600'
                                            }`}
                                    >
                                        <span
                                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${(item.ativo ?? false) ? 'translate-x-6' : 'translate-x-1'
                                                }`}
                                        />
                                    </button>
                                </div>

                                <div className="grid grid-cols-1 gap-3">
                                    <div className="rounded-2xl border border-navy-700 bg-navy-900/50 px-4 py-3">
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Status</p>
                                        <p className="text-sm text-slate-200 mt-1">{item.status || 'Não informado'}</p>
                                    </div>

                                    <div className="rounded-2xl border border-navy-700 bg-navy-900/50 px-4 py-3">
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Data de criação</p>
                                        <p className="text-sm text-slate-200 mt-1">{formatCreatedAt(item.created_at)}</p>
                                    </div>

                                    <div className="rounded-2xl border border-navy-700 bg-navy-900/50 px-4 py-3">
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Ativo</p>
                                        <p className="text-sm text-slate-200 mt-1">{item.ativo ? 'Sim' : 'Não'}</p>
                                    </div>
                                </div>

                                {item.link && (
                                    <a
                                        href={isHttpUrl(item.link) ? item.link : `https://${item.link}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-neon-blue text-navy-900 font-bold hover:bg-white transition-colors"
                                    >
                                        <span className="truncate">{item.link}</span>
                                        <ExternalLink size={18} className="shrink-0" />
                                    </a>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </Layout>
    );
}
