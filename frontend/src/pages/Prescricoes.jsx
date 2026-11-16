import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Search,
    X,
    Plus,
    Download,
    Loader2,
    FileText,
    ArrowDownUp,
    ChevronLeft,
    ChevronRight,
    AlertCircle
} from 'lucide-react';
import api from '../services/api';
import './Prescricoes.css';

const POR_PAGINA = 10;

const PERIODOS = [
    { valor: 'todos', rotulo: 'Todas' },
    { valor: '7', rotulo: '7 dias' },
    { valor: '30', rotulo: '30 dias' },
    { valor: '90', rotulo: '90 dias' }
];

function iniciais(nome) {
    if (!nome) {
        return '?';
    }

    const partes = nome.trim().split(/\s+/);
    const primeira = partes[0]?.[0] || '';
    const ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';

    return (primeira + ultima).toUpperCase();
}

function slug(texto) {
    return (texto || 'paciente')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .toLowerCase();
}

function formatarData(valor) {
    return new Date(valor).toLocaleDateString('pt-BR');
}

function formatarHora(valor) {
    return new Date(valor).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit'
    });
}

export default function Prescricoes() {
    const [lista, setLista] = useState([]);
    const [busca, setBusca] = useState('');
    const [periodo, setPeriodo] = useState('todos');
    const [maisRecentes, setMaisRecentes] = useState(true);
    const [pagina, setPagina] = useState(1);
    const [carregando, setCarregando] = useState(true);
    const [baixandoId, setBaixandoId] = useState(null);
    const [erro, setErro] = useState('');

    const navigate = useNavigate();

    useEffect(() => {
        api.get('/prescricoes')
            .then((response) => {
                setLista(response.data);
            })
            .catch(() => {
                setErro('Não foi possível carregar as prescrições.');
            })
            .finally(() => {
                setCarregando(false);
            });
    }, []);

    useEffect(() => {
        setPagina(1);
    }, [busca, periodo, maisRecentes]);

    const listaFiltrada = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        const limite =
            periodo === 'todos'
                ? null
                : Date.now() - Number(periodo) * 24 * 60 * 60 * 1000;

        const filtrada = lista.filter((prescricao) => {
            if (limite && new Date(prescricao.createdAt).getTime() < limite) {
                return false;
            }

            if (!termo) {
                return true;
            }

            const nome = prescricao.paciente?.nome?.toLowerCase() || '';
            const cpf = prescricao.paciente?.cpf?.toLowerCase() || '';
            const data = formatarData(prescricao.createdAt);
            const exercicios = (prescricao.exercicios || [])
                .map((item) => item.exercicio?.nome?.toLowerCase() || '')
                .join(' ');

            return (
                nome.includes(termo) ||
                cpf.includes(termo) ||
                data.includes(termo) ||
                exercicios.includes(termo)
            );
        });

        return filtrada.sort((a, b) => {
            const diferenca =
                new Date(b.createdAt).getTime() -
                new Date(a.createdAt).getTime();

            return maisRecentes ? diferenca : -diferenca;
        });
    }, [lista, busca, periodo, maisRecentes]);

    const totalPaginas = Math.max(
        1,
        Math.ceil(listaFiltrada.length / POR_PAGINA)
    );

    const paginaAtual = Math.min(pagina, totalPaginas);

    const itensPagina = useMemo(() => {
        const inicio = (paginaAtual - 1) * POR_PAGINA;
        return listaFiltrada.slice(inicio, inicio + POR_PAGINA);
    }, [listaFiltrada, paginaAtual]);

    const resumo = useMemo(() => {
        const limite = Date.now() - 30 * 24 * 60 * 60 * 1000;

        const ultimos30 = lista.filter(
            (prescricao) => new Date(prescricao.createdAt).getTime() >= limite
        ).length;

        const pacientesUnicos = new Set(
            lista.map((prescricao) => prescricao.paciente?._id).filter(Boolean)
        ).size;

        return {
            total: lista.length,
            ultimos30,
            pacientes: pacientesUnicos
        };
    }, [lista]);

    const filtrosAtivos = busca.trim() !== '' || periodo !== 'todos';

    function limparFiltros() {
        setBusca('');
        setPeriodo('todos');
    }

    async function baixarPdf(prescricao) {
        setErro('');
        setBaixandoId(prescricao._id);

        try {
            const response = await api.get(
                `/prescricoes/${prescricao._id}/pdf`,
                { responseType: 'blob' }
            );

            const url = URL.createObjectURL(response.data);
            const link = document.createElement('a');
            const data = new Date(prescricao.createdAt)
                .toISOString()
                .slice(0, 10);

            link.href = url;
            link.download = `prescricao-${slug(
                prescricao.paciente?.nome
            )}-${data}.pdf`;

            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
        } catch {
            setErro('Não foi possível baixar o PDF. Tente novamente.');
        } finally {
            setBaixandoId(null);
        }
    }

    function renderExercicios(prescricao) {
        const nomes = (prescricao.exercicios || [])
            .map((item) => item.exercicio?.nome)
            .filter(Boolean);

        if (!nomes.length) {
            return <span className="prescricao-sem-exercicios">Nenhum exercício</span>;
        }

        const visiveis = nomes.slice(0, 2);
        const restantes = nomes.length - visiveis.length;

        return (
            <div className="prescricao-chips">
                {visiveis.map((nome) => (
                    <span className="chip-exercicio" key={nome} title={nome}>
                        {nome}
                    </span>
                ))}

                {restantes > 0 && (
                    <span
                        className="chip-exercicio chip-mais"
                        title={nomes.slice(2).join(', ')}
                    >
                        +{restantes}
                    </span>
                )}
            </div>
        );
    }

    return (
        <div className="historico-page">
            <header className="historico-topo">
                <div className="historico-titulo">
                    <h1>Histórico de prescrições</h1>
                    <p>Consulte, filtre e baixe os planos emitidos para seus pacientes.</p>
                </div>

                <button
                    type="button"
                    className="botao-nova"
                    onClick={() => navigate('/prescricoes/nova')}
                >
                    <Plus size={18} />
                    Nova prescrição
                </button>
            </header>

            <section className="historico-resumo" aria-label="Resumo">
                <div className="resumo-item">
                    <strong>{resumo.total}</strong>
                    <span>prescrições emitidas</span>
                </div>

                <div className="resumo-item">
                    <strong>{resumo.ultimos30}</strong>
                    <span>nos últimos 30 dias</span>
                </div>

                <div className="resumo-item">
                    <strong>{resumo.pacientes}</strong>
                    <span>pacientes atendidos</span>
                </div>
            </section>

            <section className="historico-painel">
                <div className="historico-ferramentas">
                    <div className="campo-busca">
                        <Search size={18} className="campo-busca-icone" />

                        <input
                            type="text"
                            placeholder="Buscar por paciente, CPF, data ou exercício"
                            aria-label="Buscar prescrições"
                            value={busca}
                            onChange={(e) => setBusca(e.target.value)}
                        />

                        {busca && (
                            <button
                                type="button"
                                className="campo-busca-limpar"
                                aria-label="Limpar busca"
                                onClick={() => setBusca('')}
                            >
                                <X size={16} />
                            </button>
                        )}
                    </div>

                    <div className="filtro-periodo" role="group" aria-label="Período">
                        {PERIODOS.map((item) => (
                            <button
                                type="button"
                                key={item.valor}
                                className={periodo === item.valor ? 'ativo' : ''}
                                aria-pressed={periodo === item.valor}
                                onClick={() => setPeriodo(item.valor)}
                            >
                                {item.rotulo}
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        className="botao-ordenar"
                        onClick={() => setMaisRecentes((valor) => !valor)}
                    >
                        <ArrowDownUp size={16} />
                        {maisRecentes ? 'Mais recentes' : 'Mais antigas'}
                    </button>
                </div>

                {erro && (
                    <div className="historico-erro" role="alert">
                        <AlertCircle size={18} />
                        <span>{erro}</span>

                        <button
                            type="button"
                            aria-label="Fechar aviso"
                            onClick={() => setErro('')}
                        >
                            <X size={16} />
                        </button>
                    </div>
                )}

                {carregando ? (
                    <div className="historico-esqueleto" aria-busy="true">
                        {[0, 1, 2, 3, 4].map((indice) => (
                            <div className="esqueleto-linha" key={indice} />
                        ))}
                    </div>
                ) : (
                    <div className="historico-tabela-wrapper">
                        <table className="historico-tabela">
                            <thead>
                                <tr>
                                    <th>Paciente</th>
                                    <th>Emissão</th>
                                    <th>Exercícios</th>
                                    <th className="coluna-acao">Ação</th>
                                </tr>
                            </thead>

                            <tbody>
                                {itensPagina.map((prescricao) => {
                                    const total = prescricao.exercicios?.length || 0;
                                    const baixando = baixandoId === prescricao._id;

                                    return (
                                        <tr key={prescricao._id}>
                                            <td data-rotulo="Paciente">
                                                <div className="celula-paciente">
                                                    <span className="avatar-paciente">
                                                        {iniciais(prescricao.paciente?.nome)}
                                                    </span>

                                                    <div>
                                                        <strong>
                                                            {prescricao.paciente?.nome ||
                                                                'Paciente não encontrado'}
                                                        </strong>

                                                        {prescricao.paciente?.cpf && (
                                                            <small>{prescricao.paciente.cpf}</small>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>

                                            <td data-rotulo="Emissão">
                                                <div className="celula-data">
                                                    <strong>{formatarData(prescricao.createdAt)}</strong>
                                                    <small>{formatarHora(prescricao.createdAt)}</small>
                                                </div>
                                            </td>

                                            <td data-rotulo="Exercícios">
                                                <div className="celula-exercicios">
                                                    <span className="contador-exercicios">
                                                        {total} {total === 1 ? 'exercício' : 'exercícios'}
                                                    </span>

                                                    {renderExercicios(prescricao)}
                                                </div>
                                            </td>

                                            <td className="coluna-acao">
                                                <button
                                                    type="button"
                                                    className="botao-pdf"
                                                    disabled={baixando}
                                                    onClick={() => baixarPdf(prescricao)}
                                                >
                                                    {baixando ? (
                                                        <Loader2 size={16} className="girando" />
                                                    ) : (
                                                        <Download size={16} />
                                                    )}
                                                    {baixando ? 'Gerando...' : 'Baixar PDF'}
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>

                        {!listaFiltrada.length && (
                            <div className="historico-vazio">
                                <span className="historico-vazio-icone">
                                    <FileText size={28} />
                                </span>

                                {filtrosAtivos ? (
                                    <>
                                        <strong>Nenhuma prescrição encontrada</strong>
                                        <p>Ajuste a busca ou o período para ver mais resultados.</p>

                                        <button
                                            type="button"
                                            className="botao-secundario"
                                            onClick={limparFiltros}
                                        >
                                            Limpar filtros
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <strong>Você ainda não emitiu prescrições</strong>
                                        <p>Crie o primeiro plano de exercícios para um paciente.</p>

                                        <button
                                            type="button"
                                            className="botao-nova"
                                            onClick={() => navigate('/prescricoes/nova')}
                                        >
                                            <Plus size={18} />
                                            Nova prescrição
                                        </button>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {!carregando && listaFiltrada.length > 0 && (
                    <footer className="historico-rodape">
                        <span>
                            Mostrando{' '}
                            {(paginaAtual - 1) * POR_PAGINA + 1}
                            {'–'}
                            {Math.min(paginaAtual * POR_PAGINA, listaFiltrada.length)} de{' '}
                            {listaFiltrada.length}
                        </span>

                        <div className="paginacao">
                            <button
                                type="button"
                                aria-label="Página anterior"
                                disabled={paginaAtual === 1}
                                onClick={() => setPagina(paginaAtual - 1)}
                            >
                                <ChevronLeft size={18} />
                            </button>

                            <span>
                                {paginaAtual} / {totalPaginas}
                            </span>

                            <button
                                type="button"
                                aria-label="Próxima página"
                                disabled={paginaAtual === totalPaginas}
                                onClick={() => setPagina(paginaAtual + 1)}
                            >
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    </footer>
                )}
            </section>
        </div>
    );
}