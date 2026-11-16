import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Search,
    X,
    Check,
    ArrowUp,
    ArrowDown,
    Trash2,
    History,
    Save,
    Loader2,
    ChevronDown,
    AlertCircle,
    FileText,
    LayoutList,
    ClipboardList
} from 'lucide-react';
import api from '../services/api';
import './NovaPrescricao.css';

const CONFIG_KEY = 'reabilitaweb:configuracaoPdf';

const CONFIG_PADRAO = {
    modelo: 'classico',
    mostrarDescricao: true,
    mostrarQueixa: true,
    mostrarOrientacoes: true,
    mostrarAssinatura: true,
    mostrarCpf: true,
    mostrarDataNascimento: false,
    orientacao: 'portrait',
    tamanhoFonte: 'normal',
    corPrincipal: 'azul',
    mostrarCabecalhoClinica: true,
    mostrarNumeroPrescricao: false
};

const DOSAGEM_PADRAO = {
    series: 3,
    repeticoes: 10,
    sustentacao: '',
    frequencia: '1x ao dia'
};

const FREQUENCIAS = [
    '1x ao dia',
    '2x ao dia',
    '3x ao dia',
    '3x por semana',
    'Dias alternados'
];

const MODELOS = [
    {
        valor: 'classico',
        titulo: 'Clássico',
        descricao: 'Layout tradicional e completo',
        icone: FileText
    },
    {
        valor: 'compacto',
        titulo: 'Compacto',
        descricao: 'Ideal para muitos exercícios',
        icone: LayoutList
    },
    {
        valor: 'detalhado',
        titulo: 'Detalhado',
        descricao: 'Mais informações clínicas',
        icone: ClipboardList
    }
];

const ELEMENTOS = [
    {
        campo: 'mostrarDescricao',
        titulo: 'Descrição dos exercícios',
        descricao: 'Mostra como fazer cada exercício.'
    },
    {
        campo: 'mostrarQueixa',
        titulo: 'Queixa clínica',
        descricao: 'Mostra a queixa principal do paciente.'
    },
    {
        campo: 'mostrarOrientacoes',
        titulo: 'Recomendações e cuidados',
        descricao: 'Mostra as orientações no final do documento.'
    },
    {
        campo: 'mostrarAssinatura',
        titulo: 'Assinatura e carimbo',
        descricao: 'Adiciona área de assinatura do profissional.'
    },
    {
        campo: 'mostrarCpf',
        titulo: 'CPF do paciente',
        descricao: 'Mostra o CPF junto aos dados pessoais.'
    },
    {
        campo: 'mostrarDataNascimento',
        titulo: 'Data de nascimento',
        descricao: 'Aparece quando o paciente tem esse dado.'
    },
    {
        campo: 'mostrarCabecalhoClinica',
        titulo: 'Cabeçalho com nome da clínica',
        descricao: 'Adiciona identificação institucional.'
    },
    {
        campo: 'mostrarNumeroPrescricao',
        titulo: 'Número da prescrição',
        descricao: 'Usa o identificador da prescrição no documento.'
    }
];

const CORES = [
    { valor: 'azul', rotulo: 'Azul' },
    { valor: 'verde', rotulo: 'Verde' },
    { valor: 'roxo', rotulo: 'Roxo' },
    { valor: 'preto', rotulo: 'Preto' }
];

function lerConfiguracaoSalva() {
    try {
        const salva = localStorage.getItem(CONFIG_KEY);

        if (!salva) {
            return CONFIG_PADRAO;
        }

        return { ...CONFIG_PADRAO, ...JSON.parse(salva) };
    } catch {
        return CONFIG_PADRAO;
    }
}

function montarDosagem(item) {
    const partes = [
        `${item.series} ${Number(item.series) === 1 ? 'série' : 'séries'} de ${item.repeticoes} repetições`
    ];

    if (Number(item.sustentacao) > 0) {
        partes.push(`${item.sustentacao}s de sustentação`);
    }

    if (item.frequencia) {
        partes.push(item.frequencia);
    }

    return partes.join(', ');
}

function lerDosagem(texto) {
    const dosagem = { ...DOSAGEM_PADRAO };

    if (!texto) {
        return dosagem;
    }

    const seriesRep = texto.match(/(\d+)\s*s[ée]ries?\s*de\s*(\d+)/i);
    const sustentacao = texto.match(/(\d+)\s*s\s*de\s*sustenta/i);
    const frequencia = FREQUENCIAS.find((opcao) => texto.includes(opcao));

    if (seriesRep) {
        dosagem.series = Number(seriesRep[1]);
        dosagem.repeticoes = Number(seriesRep[2]);
    }

    if (sustentacao) {
        dosagem.sustentacao = Number(sustentacao[1]);
    }

    if (frequencia) {
        dosagem.frequencia = frequencia;
    }

    return dosagem;
}

export default function NovaPrescricao() {
    const [pacientes, setPacientes] = useState([]);
    const [exercicios, setExercicios] = useState([]);
    const [prescricoes, setPrescricoes] = useState([]);
    const [paciente, setPaciente] = useState('');
    const [itens, setItens] = useState([]);
    const [orientacoes, setOrientacoes] = useState('');
    const [queixa, setQueixa] = useState('');
    const [busca, setBusca] = useState('');
    const [categoriaAtiva, setCategoriaAtiva] = useState('todas');
    const [pdfAberto, setPdfAberto] = useState(false);
    const [padraoSalvo, setPadraoSalvo] = useState(false);
    const [carregando, setCarregando] = useState(true);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState('');
    const [configuracaoPdf, setConfiguracaoPdf] = useState(lerConfiguracaoSalva);

    const navigate = useNavigate();

    useEffect(() => {
        Promise.all([
            api.get('/pacientes'),
            api.get('/exercicios'),
            api.get('/prescricoes').catch(() => ({ data: [] }))
        ])
            .then(([pacientesResponse, exerciciosResponse, prescricoesResponse]) => {
                setPacientes(pacientesResponse.data);
                setExercicios(exerciciosResponse.data);
                setPrescricoes(prescricoesResponse.data);
            })
            .catch(() => {
                setErro('Não foi possível carregar os dados.');
            })
            .finally(() => {
                setCarregando(false);
            });
    }, []);

    const mapaExercicios = useMemo(() => {
        const mapa = new Map();

        exercicios.forEach((exercicio) => {
            mapa.set(exercicio._id, exercicio);
        });

        return mapa;
    }, [exercicios]);

    const categorias = useMemo(() => {
        return [...new Set(exercicios.map((exercicio) => exercicio.categoria))];
    }, [exercicios]);

    const gruposVisiveis = useMemo(() => {
        const termo = busca.trim().toLowerCase();

        return categorias
            .filter(
                (categoria) =>
                    categoriaAtiva === 'todas' || categoriaAtiva === categoria
            )
            .map((categoria) => ({
                categoria,
                lista: exercicios.filter((exercicio) => {
                    if (exercicio.categoria !== categoria) {
                        return false;
                    }

                    if (!termo) {
                        return true;
                    }

                    return (
                        exercicio.nome?.toLowerCase().includes(termo) ||
                        exercicio.descricao?.toLowerCase().includes(termo)
                    );
                })
            }))
            .filter((grupo) => grupo.lista.length > 0);
    }, [categorias, categoriaAtiva, exercicios, busca]);

    const pacienteSelecionado = useMemo(() => {
        return pacientes.find((item) => item._id === paciente) || null;
    }, [pacientes, paciente]);

    const ultimaPrescricao = useMemo(() => {
        if (!paciente) {
            return null;
        }

        return (
            prescricoes
                .filter((prescricao) => prescricao.paciente?._id === paciente)
                .sort(
                    (a, b) =>
                        new Date(b.createdAt).getTime() -
                        new Date(a.createdAt).getTime()
                )[0] || null
        );
    }, [prescricoes, paciente]);

    function contagemPorCategoria(categoria) {
        return itens.filter(
            (item) => mapaExercicios.get(item.exercicio)?.categoria === categoria
        ).length;
    }

    function alternarExercicio(id) {
        setItens((itensAtuais) => {
            if (itensAtuais.some((item) => item.exercicio === id)) {
                return itensAtuais.filter((item) => item.exercicio !== id);
            }

            return [...itensAtuais, { exercicio: id, ...DOSAGEM_PADRAO }];
        });
    }

    function alterarItem(id, campo, valor) {
        setItens((itensAtuais) =>
            itensAtuais.map((item) =>
                item.exercicio === id ? { ...item, [campo]: valor } : item
            )
        );
    }

    function moverItem(indice, direcao) {
        setItens((itensAtuais) => {
            const destino = indice + direcao;

            if (destino < 0 || destino >= itensAtuais.length) {
                return itensAtuais;
            }

            const copia = [...itensAtuais];
            [copia[indice], copia[destino]] = [copia[destino], copia[indice]];

            return copia;
        });
    }

    function repetirUltima() {
        if (!ultimaPrescricao) {
            return;
        }

        const reaproveitados = (ultimaPrescricao.exercicios || [])
            .map((item) => {
                const id = item.exercicio?._id || item.exercicio;

                if (!mapaExercicios.has(id)) {
                    return null;
                }

                return { exercicio: id, ...lerDosagem(item.dosagem) };
            })
            .filter(Boolean);

        setItens(reaproveitados);

        if (!queixa.trim()) {
            setQueixa(ultimaPrescricao.queixa || '');
        }

        if (!orientacoes.trim()) {
            setOrientacoes(ultimaPrescricao.orientacoes || '');
        }
    }

    function alterarConfiguracao(campo, valor) {
        setPadraoSalvo(false);
        setConfiguracaoPdf((atual) => ({ ...atual, [campo]: valor }));
    }

    function salvarConfiguracaoPadrao() {
        try {
            localStorage.setItem(CONFIG_KEY, JSON.stringify(configuracaoPdf));
            setPadraoSalvo(true);
        } catch {
            setErro('Não foi possível salvar a configuração como padrão.');
        }
    }

    async function salvar(e) {
        e.preventDefault();

        setErro('');
        setSalvando(true);

        try {
            await api.post('/prescricoes', {
                paciente,
                exercicios: itens.map((item) => ({
                    exercicio: item.exercicio,
                    dosagem: montarDosagem(item)
                })),
                queixa,
                orientacoes,
                configuracaoPdf
            });

            navigate('/prescricoes');
        } catch (erroSalvar) {
            setErro(
                erroSalvar.response?.data?.erro ||
                    'Não foi possível salvar a prescrição.'
            );
        } finally {
            setSalvando(false);
        }
    }

    return (
        <div className="np-pagina">
            <header className="np-topo">
                <h1>Nova prescrição</h1>
                <p>Escolha o paciente, monte o plano de exercícios e gere o PDF.</p>
            </header>

            <form className="np-layout" onSubmit={salvar}>
                <div className="np-principal">
                    <section className="np-bloco">
                        <div className="np-bloco-cabecalho">
                            <h2>Paciente</h2>

                            {ultimaPrescricao && (
                                <button
                                    type="button"
                                    className="np-botao-texto"
                                    onClick={repetirUltima}
                                >
                                    <History size={16} />
                                    Repetir última prescrição (
                                    {new Date(ultimaPrescricao.createdAt).toLocaleDateString('pt-BR')}
                                    )
                                </button>
                            )}
                        </div>

                        <div className="np-campos-paciente">
                            <div className="np-campo">
                                <label htmlFor="np-paciente">Paciente</label>

                                <select
                                    id="np-paciente"
                                    value={paciente}
                                    onChange={(e) => setPaciente(e.target.value)}
                                    required
                                >
                                    <option value="">Selecione um paciente</option>

                                    {pacientes.map((item) => (
                                        <option key={item._id} value={item._id}>
                                            {item.nome} — {item.cpf}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="np-campo">
                                <label htmlFor="np-queixa">Queixa principal</label>

                                <input
                                    id="np-queixa"
                                    type="text"
                                    placeholder="Ex: dor lombar"
                                    value={queixa}
                                    onChange={(e) => setQueixa(e.target.value)}
                                />
                            </div>
                        </div>
                    </section>

                    <section className="np-bloco">
                        <div className="np-bloco-cabecalho">
                            <h2>Exercícios</h2>
                            <span className="np-contagem">
                                {exercicios.length} disponíveis
                            </span>
                        </div>

                        <div className="np-busca">
                            <Search size={18} className="np-busca-icone" />

                            <input
                                type="text"
                                placeholder="Buscar exercício por nome ou descrição"
                                aria-label="Buscar exercício"
                                value={busca}
                                onChange={(e) => setBusca(e.target.value)}
                            />

                            {busca && (
                                <button
                                    type="button"
                                    className="np-busca-limpar"
                                    aria-label="Limpar busca"
                                    onClick={() => setBusca('')}
                                >
                                    <X size={16} />
                                </button>
                            )}
                        </div>

                        <div className="np-categorias" role="group" aria-label="Categorias">
                            <button
                                type="button"
                                className={categoriaAtiva === 'todas' ? 'ativo' : ''}
                                aria-pressed={categoriaAtiva === 'todas'}
                                onClick={() => setCategoriaAtiva('todas')}
                            >
                                Todas
                            </button>

                            {categorias.map((categoria) => {
                                const total = contagemPorCategoria(categoria);

                                return (
                                    <button
                                        type="button"
                                        key={categoria}
                                        className={categoriaAtiva === categoria ? 'ativo' : ''}
                                        aria-pressed={categoriaAtiva === categoria}
                                        onClick={() => setCategoriaAtiva(categoria)}
                                    >
                                        {categoria}
                                        {total > 0 && <em>{total}</em>}
                                    </button>
                                );
                            })}
                        </div>

                        {carregando && (
                            <div className="np-grade">
                                {[0, 1, 2, 3, 4, 5].map((indice) => (
                                    <div className="np-esqueleto" key={indice} />
                                ))}
                            </div>
                        )}

                        {!carregando && gruposVisiveis.length === 0 && (
                            <div className="np-vazio">
                                <strong>Nenhum exercício encontrado</strong>
                                <p>Tente outro termo ou escolha outra categoria.</p>
                            </div>
                        )}

                        {gruposVisiveis.map(({ categoria, lista }) => (
                            <div className="np-grupo" key={categoria}>
                                {categoriaAtiva === 'todas' && <h3>{categoria}</h3>}

                                <div className="np-grade">
                                    {lista.map((exercicio) => {
                                        const item = itens.find(
                                            (atual) => atual.exercicio === exercicio._id
                                        );

                                        return (
                                            <article
                                                className={`np-card ${item ? 'selecionado' : ''}`}
                                                key={exercicio._id}
                                            >
                                                <label className="np-card-topo">
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean(item)}
                                                        onChange={() => alternarExercicio(exercicio._id)}
                                                    />

                                                    <span className="np-check" aria-hidden="true">
                                                        <Check size={14} strokeWidth={3} />
                                                    </span>

                                                    <span className="np-card-texto">
                                                        <strong>{exercicio.nome}</strong>

                                                        {exercicio.descricao && (
                                                            <small>{exercicio.descricao}</small>
                                                        )}
                                                    </span>
                                                </label>

                                                {item && (
                                                    <div className="np-dosagem">
                                                        <div className="np-dosagem-campo">
                                                            <label htmlFor={`series-${exercicio._id}`}>
                                                                Séries
                                                            </label>

                                                            <input
                                                                id={`series-${exercicio._id}`}
                                                                type="number"
                                                                min="1"
                                                                max="20"
                                                                value={item.series}
                                                                onChange={(e) =>
                                                                    alterarItem(
                                                                        exercicio._id,
                                                                        'series',
                                                                        e.target.value
                                                                    )
                                                                }
                                                            />
                                                        </div>

                                                        <div className="np-dosagem-campo">
                                                            <label htmlFor={`rep-${exercicio._id}`}>
                                                                Repetições
                                                            </label>

                                                            <input
                                                                id={`rep-${exercicio._id}`}
                                                                type="number"
                                                                min="1"
                                                                max="100"
                                                                value={item.repeticoes}
                                                                onChange={(e) =>
                                                                    alterarItem(
                                                                        exercicio._id,
                                                                        'repeticoes',
                                                                        e.target.value
                                                                    )
                                                                }
                                                            />
                                                        </div>

                                                        <div className="np-dosagem-campo">
                                                            <label htmlFor={`hold-${exercicio._id}`}>
                                                                Sustentação (s)
                                                            </label>

                                                            <input
                                                                id={`hold-${exercicio._id}`}
                                                                type="number"
                                                                min="0"
                                                                max="300"
                                                                placeholder="—"
                                                                value={item.sustentacao}
                                                                onChange={(e) =>
                                                                    alterarItem(
                                                                        exercicio._id,
                                                                        'sustentacao',
                                                                        e.target.value
                                                                    )
                                                                }
                                                            />
                                                        </div>

                                                        <div className="np-dosagem-campo">
                                                            <label htmlFor={`freq-${exercicio._id}`}>
                                                                Frequência
                                                            </label>

                                                            <select
                                                                id={`freq-${exercicio._id}`}
                                                                value={item.frequencia}
                                                                onChange={(e) =>
                                                                    alterarItem(
                                                                        exercicio._id,
                                                                        'frequencia',
                                                                        e.target.value
                                                                    )
                                                                }
                                                            >
                                                                {FREQUENCIAS.map((opcao) => (
                                                                    <option key={opcao} value={opcao}>
                                                                        {opcao}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                    </div>
                                                )}
                                            </article>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </section>

                    <section className="np-bloco">
                        <div className="np-bloco-cabecalho">
                            <h2>Recomendações e cuidados</h2>
                        </div>

                        <textarea
                            className="np-textarea"
                            aria-label="Recomendações e cuidados"
                            placeholder="Digite orientações adicionais para o paciente"
                            value={orientacoes}
                            onChange={(e) => setOrientacoes(e.target.value)}
                        />
                    </section>

                    <section className="np-bloco">
                        <button
                            type="button"
                            className="np-pdf-toggle"
                            aria-expanded={pdfAberto}
                            onClick={() => setPdfAberto((valor) => !valor)}
                        >
                            <span>
                                <strong>Configuração do PDF</strong>
                                <small>
                                    Modelo, elementos e aparência do documento
                                </small>
                            </span>

                            <ChevronDown
                                size={20}
                                className={pdfAberto ? 'girado' : ''}
                            />
                        </button>

                        {pdfAberto && (
                            <div className="np-pdf">
                                <div className="np-modelos">
                                    {MODELOS.map(({ valor, titulo, descricao, icone: Icone }) => (
                                        <button
                                            type="button"
                                            key={valor}
                                            className={`np-modelo ${
                                                configuracaoPdf.modelo === valor ? 'ativo' : ''
                                            }`}
                                            aria-pressed={configuracaoPdf.modelo === valor}
                                            onClick={() => alterarConfiguracao('modelo', valor)}
                                        >
                                            <Icone size={24} />
                                            <strong>{titulo}</strong>
                                            <small>{descricao}</small>
                                        </button>
                                    ))}
                                </div>

                                <div className="np-pdf-grade">
                                    <div className="np-pdf-coluna">
                                        <h3>Elementos do documento</h3>

                                        {ELEMENTOS.map(({ campo, titulo, descricao }) => (
                                            <label className="np-opcao" key={campo}>
                                                <input
                                                    type="checkbox"
                                                    checked={configuracaoPdf[campo]}
                                                    onChange={(e) =>
                                                        alterarConfiguracao(campo, e.target.checked)
                                                    }
                                                />

                                                <span>
                                                    <strong>{titulo}</strong>
                                                    <small>{descricao}</small>
                                                </span>
                                            </label>
                                        ))}
                                    </div>

                                    <div className="np-pdf-coluna">
                                        <h3>Aparência</h3>

                                        <div className="np-campo">
                                            <label htmlFor="np-orientacao">Orientação da página</label>

                                            <select
                                                id="np-orientacao"
                                                value={configuracaoPdf.orientacao}
                                                onChange={(e) =>
                                                    alterarConfiguracao('orientacao', e.target.value)
                                                }
                                            >
                                                <option value="portrait">Retrato</option>
                                                <option value="landscape">Paisagem</option>
                                            </select>
                                        </div>

                                        <div className="np-campo">
                                            <label htmlFor="np-fonte">Tamanho da fonte</label>

                                            <select
                                                id="np-fonte"
                                                value={configuracaoPdf.tamanhoFonte}
                                                onChange={(e) =>
                                                    alterarConfiguracao('tamanhoFonte', e.target.value)
                                                }
                                            >
                                                <option value="pequena">Pequena</option>
                                                <option value="normal">Normal</option>
                                                <option value="grande">Grande</option>
                                            </select>
                                        </div>

                                        <div className="np-campo">
                                            <span className="np-rotulo">Cor principal</span>

                                            <div className="np-cores">
                                                {CORES.map(({ valor, rotulo }) => (
                                                    <button
                                                        type="button"
                                                        key={valor}
                                                        title={rotulo}
                                                        aria-label={rotulo}
                                                        aria-pressed={configuracaoPdf.corPrincipal === valor}
                                                        className={`np-cor np-cor-${valor} ${
                                                            configuracaoPdf.corPrincipal === valor
                                                                ? 'ativo'
                                                                : ''
                                                        }`}
                                                        onClick={() =>
                                                            alterarConfiguracao('corPrincipal', valor)
                                                        }
                                                    />
                                                ))}
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            className="np-botao-secundario"
                                            onClick={salvarConfiguracaoPadrao}
                                        >
                                            <Save size={16} />
                                            {padraoSalvo
                                                ? 'Salvo como padrão'
                                                : 'Salvar como padrão'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </section>
                </div>

                <aside className="np-resumo" aria-label="Resumo da prescrição">
                    <div className="np-resumo-cabecalho">
                        <h2>Resumo</h2>

                        <p>
                            {pacienteSelecionado
                                ? pacienteSelecionado.nome
                                : 'Nenhum paciente selecionado'}
                        </p>
                    </div>

                    <div className="np-resumo-lista">
                        {itens.length === 0 ? (
                            <p className="np-resumo-vazio">
                                Marque os exercícios ao lado para montar o plano. A ordem
                                aqui é a ordem no PDF.
                            </p>
                        ) : (
                            <ol>
                                {itens.map((item, indice) => (
                                    <li key={item.exercicio}>
                                        <span className="np-ordem">{indice + 1}</span>

                                        <div className="np-resumo-info">
                                            <strong>
                                                {mapaExercicios.get(item.exercicio)?.nome ||
                                                    'Exercício'}
                                            </strong>
                                            <small>{montarDosagem(item)}</small>
                                        </div>

                                        <div className="np-resumo-acoes">
                                            <button
                                                type="button"
                                                aria-label="Mover para cima"
                                                disabled={indice === 0}
                                                onClick={() => moverItem(indice, -1)}
                                            >
                                                <ArrowUp size={15} />
                                            </button>

                                            <button
                                                type="button"
                                                aria-label="Mover para baixo"
                                                disabled={indice === itens.length - 1}
                                                onClick={() => moverItem(indice, 1)}
                                            >
                                                <ArrowDown size={15} />
                                            </button>

                                            <button
                                                type="button"
                                                aria-label="Remover exercício"
                                                className="remover"
                                                onClick={() => alternarExercicio(item.exercicio)}
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </div>

                    {erro && (
                        <div className="np-erro" role="alert">
                            <AlertCircle size={16} />
                            <span>{erro}</span>
                        </div>
                    )}

                    <div className="np-resumo-rodape">
                        <div className="np-total">
                            <strong>{itens.length}</strong>
                            <span>{itens.length === 1 ? 'exercício' : 'exercícios'}</span>
                        </div>

                        <button
                            type="submit"
                            className="np-botao-salvar"
                            disabled={!paciente || !itens.length || salvando}
                        >
                            {salvando && <Loader2 size={18} className="girando" />}
                            {salvando ? 'Salvando...' : 'Salvar e gerar prescrição'}
                        </button>

                        <button
                            type="button"
                            className="np-botao-cancelar"
                            onClick={() => navigate('/')}
                        >
                            Cancelar
                        </button>
                    </div>
                </aside>
            </form>
        </div>
    );
}