import { useEffect, useState } from 'react';
import { ExternalLink, Images, Plus, Save, X } from 'lucide-react';
import { Layout } from '../components/Layout';
import { supabase } from '../lib/supabase';

const TYPE_OPTIONS = ['autoridade', 'financeiro', 'alunos'] as const;

type ProofType = typeof TYPE_OPTIONS[number];

interface SocialProof {
    id: number;
    nome_arquivo: string | null;
    link_arquivo: string | null;
    status: boolean | null;
    created_at: string | null;
    tipo: string | null;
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

function isVideoUrl(url: string | null): boolean {
    if (!url) return false;
    return /\.(mp4|mov|webm|ogg|m4v)$/i.test(url);
}

function sanitizeFileName(fileName: string): string {
    const normalized = fileName.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return normalized
        .toLowerCase()
        .replace(/[^a-z0-9._-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
}

export function ProvaSocial() {
    const [items, setItems] = useState<SocialProof[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [showForm, setShowForm] = useState(false);
    const [selectedItem, setSelectedItem] = useState<SocialProof | null>(null);
    const [form, setForm] = useState({
        tipo: 'autoridade' as ProofType,
        ativo: true,
        file: null as File | null,
    });

    async function fetchItems() {
        try {
            setFetchError(null);
            const { data, error } = await supabase
                .from('prova_social_agente_ia')
                .select('id, nome_arquivo, link_arquivo, status, created_at, tipo')
                .order('created_at', { ascending: false });

            if (error) throw error;
            setItems((data as SocialProof[]) || []);
        } catch (error) {
            console.error('Error fetching social proofs:', error);
            setFetchError(getErrorMessage(error));
            setItems([]);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchItems();
    }, []);

    async function handleCreate(e: React.FormEvent) {
        e.preventDefault();
        if (!form.file) {
            alert('Selecione uma imagem ou vídeo.');
            return;
        }

        setSaving(true);
        try {
            const safeName = `${Date.now()}-${sanitizeFileName(form.file.name)}`;
            const filePath = `${form.tipo}/${safeName}`;

            const { error: uploadError } = await supabase
                .storage
                .from('prova_social_agenteia')
                .upload(filePath, form.file, {
                    cacheControl: '3600',
                    upsert: false,
                });

            if (uploadError) throw uploadError;

            const { data: publicUrlData } = supabase
                .storage
                .from('prova_social_agenteia')
                .getPublicUrl(filePath);

            const { error: insertError } = await supabase
                .from('prova_social_agente_ia')
                .insert([{
                    nome_arquivo: form.file.name,
                    link_arquivo: publicUrlData.publicUrl,
                    status: form.ativo,
                    tipo: form.tipo,
                }]);

            if (insertError) throw insertError;

            setForm({
                tipo: 'autoridade',
                ativo: true,
                file: null,
            });
            setShowForm(false);
            await fetchItems();
        } catch (error) {
            console.error('Error creating social proof:', error);
            alert(`Erro ao cadastrar prova social: ${getErrorMessage(error)}`);
        } finally {
            setSaving(false);
        }
    }

    async function handleToggleStatus(itemId: number, nextValue: boolean) {
        try {
            const { error } = await supabase
                .from('prova_social_agente_ia')
                .update({ status: nextValue })
                .eq('id', itemId);

            if (error) throw error;

            setItems((current) =>
                current.map((item) =>
                    item.id === itemId ? { ...item, status: nextValue } : item
                )
            );
        } catch (error) {
            console.error('Error updating status:', error);
            alert(`Erro ao atualizar status: ${getErrorMessage(error)}`);
        }
    }

    return (
        <Layout>
            <div className="space-y-8">
                <div className="bg-navy-800 p-6 rounded-3xl border border-navy-700 shadow-xl flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h2 className="text-xl font-bold text-white">Prova Social</h2>
                        <p className="text-sm text-slate-400 mt-2">
                            Arquivos do bucket <span className="text-neon-blue font-medium">prova_social_agenteia</span> vinculados pela tabela <span className="text-neon-blue font-medium">prova_social_agente_ia</span>.
                        </p>
                    </div>
                    <button
                        onClick={() => setShowForm((current) => !current)}
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-neon-blue text-navy-900 font-bold hover:bg-white transition-colors"
                    >
                        <Plus size={18} />
                        Acrescentar prova social
                    </button>
                </div>

                {showForm && (
                    <form onSubmit={handleCreate} className="bg-navy-800 p-6 rounded-3xl border border-navy-700 shadow-xl space-y-5">
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-2">
                                    Tipo
                                </label>
                                <select
                                    value={form.tipo}
                                    onChange={(e) => setForm((current) => ({ ...current, tipo: e.target.value as ProofType }))}
                                    className="w-full px-4 py-3 bg-navy-900 border border-navy-700 rounded-xl text-white focus:outline-none focus:border-neon-blue"
                                >
                                    {TYPE_OPTIONS.map((typeOption) => (
                                        <option key={typeOption} value={typeOption}>
                                            {typeOption}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-2">
                                    Arquivo
                                </label>
                                <input
                                    type="file"
                                    accept="image/*,video/*"
                                    onChange={(e) => setForm((current) => ({ ...current, file: e.target.files?.[0] || null }))}
                                    className="w-full px-4 py-3 bg-navy-900 border border-navy-700 rounded-xl text-white file:mr-4 file:border-0 file:bg-neon-blue file:px-3 file:py-1.5 file:rounded-lg file:text-navy-900 file:font-bold"
                                />
                            </div>

                            <div className="flex items-end">
                                <div className="w-full rounded-2xl border border-navy-700 bg-navy-900 px-4 py-3 flex items-center justify-between">
                                    <div>
                                        <p className="text-sm font-medium text-slate-300">Ativo</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setForm((current) => ({ ...current, ativo: !current.ativo }))}
                                        className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors border-2 ${form.ativo ? 'bg-emerald-500 border-emerald-400' : 'bg-navy-700 border-navy-600'}`}
                                    >
                                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${form.ativo ? 'translate-x-6' : 'translate-x-1'}`} />
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={saving}
                                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-emerald-500 text-navy-900 font-bold hover:bg-emerald-400 transition-colors disabled:opacity-50"
                            >
                                <Save size={18} />
                                {saving ? 'Salvando...' : 'Salvar prova social'}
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
                ) : items.length === 0 ? (
                    <div className="bg-navy-800 rounded-3xl border border-navy-700 shadow-xl p-10 text-center">
                        <div className="w-16 h-16 mx-auto rounded-2xl bg-navy-900 border border-navy-700 flex items-center justify-center mb-4">
                            <Images className="text-slate-500" size={28} />
                        </div>
                        <h3 className="text-lg font-bold text-white">Nenhuma prova social encontrada</h3>
                        <p className="text-sm text-slate-400 mt-2">
                            Cadastre a primeira imagem ou vídeo para começar.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                        {items.map((item) => (
                            <div key={item.id} className="bg-navy-800 rounded-3xl border border-navy-700 shadow-xl p-6 space-y-5">
                                <button
                                    type="button"
                                    onClick={() => setSelectedItem(item)}
                                    className="w-full aspect-video rounded-2xl overflow-hidden border border-navy-700 bg-navy-900 flex items-center justify-center hover:border-neon-blue/50 transition-colors"
                                >
                                    {item.link_arquivo ? (
                                        isVideoUrl(item.link_arquivo) ? (
                                            <video src={item.link_arquivo} className="w-full h-full object-cover" muted />
                                        ) : (
                                            <img src={item.link_arquivo} alt={item.nome_arquivo || 'Prova social'} className="w-full h-full object-cover" />
                                        )
                                    ) : (
                                        <Images className="text-slate-500" size={32} />
                                    )}
                                </button>

                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <h3 className="text-lg font-bold text-white">{item.nome_arquivo || 'Arquivo sem nome'}</h3>
                                        <p className="text-sm text-slate-400 mt-2 capitalize">{item.tipo || 'Sem tipo'}</p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => handleToggleStatus(item.id, !(item.status ?? false))}
                                        className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors border-2 ${(item.status ?? false) ? 'bg-emerald-500 border-emerald-400' : 'bg-navy-700 border-navy-600'}`}
                                    >
                                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${(item.status ?? false) ? 'translate-x-6' : 'translate-x-1'}`} />
                                    </button>
                                </div>

                                <div className="grid grid-cols-1 gap-3">
                                    <div className="rounded-2xl border border-navy-700 bg-navy-900/50 px-4 py-3">
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Tipo</p>
                                        <p className="text-sm text-slate-200 mt-1 capitalize">{item.tipo || 'Não informado'}</p>
                                    </div>
                                    <div className="rounded-2xl border border-navy-700 bg-navy-900/50 px-4 py-3">
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Data de criação</p>
                                        <p className="text-sm text-slate-200 mt-1">{formatCreatedAt(item.created_at)}</p>
                                    </div>
                                    <div className="rounded-2xl border border-navy-700 bg-navy-900/50 px-4 py-3">
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Ativo</p>
                                        <p className="text-sm text-slate-200 mt-1">{item.status ? 'Sim' : 'Não'}</p>
                                    </div>
                                </div>

                                {item.link_arquivo && (
                                    <a
                                        href={item.link_arquivo}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-neon-blue text-navy-900 font-bold hover:bg-white transition-colors"
                                    >
                                        <span className="truncate">{item.link_arquivo}</span>
                                        <ExternalLink size={18} className="shrink-0" />
                                    </a>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {selectedItem && (
                    <div className="fixed inset-0 z-50 bg-navy-900/90 backdrop-blur-sm p-4 flex items-center justify-center">
                        <div className="w-full max-w-5xl bg-navy-800 rounded-3xl border border-navy-700 shadow-2xl overflow-hidden">
                            <div className="flex items-center justify-between px-6 py-4 border-b border-navy-700">
                                <div>
                                    <h3 className="text-lg font-bold text-white">{selectedItem.nome_arquivo || 'Visualização'}</h3>
                                    <p className="text-sm text-slate-400 capitalize mt-1">{selectedItem.tipo || 'Sem tipo'}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSelectedItem(null)}
                                    className="p-2 rounded-full bg-navy-900 text-slate-400 hover:text-white hover:bg-navy-700 transition-colors"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                            <div className="bg-black flex items-center justify-center max-h-[80vh] min-h-[50vh]">
                                {selectedItem.link_arquivo && isVideoUrl(selectedItem.link_arquivo) ? (
                                    <video src={selectedItem.link_arquivo} controls className="max-h-[80vh] w-full" />
                                ) : selectedItem.link_arquivo ? (
                                    <img src={selectedItem.link_arquivo} alt={selectedItem.nome_arquivo || 'Prova social'} className="max-h-[80vh] w-full object-contain" />
                                ) : (
                                    <div className="text-slate-500">Arquivo indisponível</div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </Layout>
    );
}
