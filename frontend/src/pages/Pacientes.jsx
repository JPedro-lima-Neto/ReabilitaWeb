
import React, { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import './Pacientes.css';

export default function Pacientes() {
    const [pacientes, setPacientes] = useState([]);
    const [prescricoes, setPrescricoes] = useState([]);
    const [pacienteSelecionado, setPacienteSelecionado] = useState(null);
    const [busca, setBusca] = useState('');
    const [carregando, setCarregando] = useState(true);

    const [mostrarCadastro, setMostrarCadastro] = useState(false);
    const [nome, setNome] = useState('');
    const [cpf, setCpf] = useState('');
    const [cartaoSus, setCartaoSus] = useState('');
    const [erroCadastro, setErroCadastro] = useState('');

    function carregarDados() {
        return Promise.all([
            api.get('/pacientes'),
            api.get('/prescricoes')
        ]).then(([pacientesResponse, prescricoesResponse]) => {
            setPacientes(pacientesResponse.data);
            setPrescricoes(prescricoesResponse.data);

            if (pacientesResponse.data.length > 0) {
                setPacienteSelecionado((atual) => {
                    if (!atual) {
                        return pacientesResponse.data[0];
                    }

                    return pacientesResponse.data.find(
                        (paciente) => paciente._id === atual._id
                    ) || pacientesResponse.data[0];
                });
            } else {
                setPacienteSelecionado(null);
            }
        });
    }

    useEffect(() => {
        carregarDados()
            .catch(() => {
                alert('Não foi possível carregar os dados dos pacientes.');
            })
            .finally(() => {
                setCarregando(false);
            });
    }, []);

    const pacientesFiltrados = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        const numeros = termo.replace(/\D/g, '');

        if (!termo) {
            return pacientes;
        }

        return pacientes.filter((paciente) => {
            const nomePaciente = paciente.nome?.toLowerCase() || '';
            const cpfPaciente = paciente.cpf?.replace(/\D/g, '') || '';
            const susPaciente = paciente.cartaoSus?.replace(/\D/g, '') || '';

            return (
                nomePaciente.includes(termo) ||
                cpfPaciente.includes(numeros) ||
                susPaciente.includes(numeros)
            );
        });
    }, [pacientes, busca]);

    const prescricoesPaciente = useMemo(() => {
        if (!pacienteSelecionado) {
            return [];
        }

        return prescricoes
            .filter(
                (prescricao) =>
                    prescricao.paciente?._id === pacienteSelecionado._id
            )
            .sort(
                (a, b) =>
                    new Date(b.createdAt) - new Date(a.createdAt)
            );
    }, [prescricoes, pacienteSelecionado]);

    const totalExercicios = useMemo(() => {
        return prescricoesPaciente.reduce(
            (total, prescricao) =>
                total + (prescricao.exercicios?.length || 0),
            0
        );
    }, [prescricoesPaciente]);

    const dataEntrada = useMemo(() => {
        if (!pacienteSelecionado?.createdAt) {
            return '-';
        }

        return new Date(
            pacienteSelecionado.createdAt
        ).toLocaleDateString('pt-BR');
    }, [pacienteSelecionado]);

    function formatarCpf(valor) {
        return valor
            .replace(/\D/g, '')
            .slice(0, 11)
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    }

    function formatarCartaoSus(valor) {
        return valor.replace(/\D/g, '').slice(0, 15);
    }

    async function cadastrarPaciente(e) {
        e.preventDefault();
        setErroCadastro('');

        const dadosPaciente = {
            nome: nome.trim(),
            cpf: cpf.replace(/\D/g, ''),
            cartaoSus: cartaoSus.replace(/\D/g, '')
        };

        if (dadosPaciente.cartaoSus.length !== 15) {
            setErroCadastro('O Cartão SUS deve conter 15 números.');
            return;
        }

        try {
            const response = await api.post('/pacientes', dadosPaciente);

            setPacientes((listaAtual) => [
                ...listaAtual,
                response.data
            ]);

            setPacienteSelecionado(response.data);

            setNome('');
            setCpf('');
            setCartaoSus('');
            setMostrarCadastro(false);
        } catch (erro) {
            setErroCadastro(
                erro.response?.data?.erro ||
                'Não foi possível cadastrar o paciente.'
            );
        }
    }

    function cancelarCadastro() {
        setMostrarCadastro(false);
        setNome('');
        setCpf('');
        setCartaoSus('');
        setErroCadastro('');
    }

    async function gerarRelatorioCompleto() {
        if (!pacienteSelecionado) {
            return;
        }

        try {
            const response = await api.get(
                `/pacientes/${pacienteSelecionado._id}/relatorio`,
                {
                    responseType: 'blob'
                }
            );

            const url = URL.createObjectURL(response.data);
            const link = document.createElement('a');

            const nomeArquivo = pacienteSelecionado.nome
                .trim()
                .replace(/\s+/g, '-')
                .toLowerCase();

            link.href = url;
            link.download = `relatorio-${nomeArquivo}.pdf`;

            document.body.appendChild(link);
            link.click();
            link.remove();

            URL.revokeObjectURL(url);
        } catch {
            alert('Não foi possível gerar o relatório completo.');
        }
    }

    async function baixarPdfPrescricao(id, nomePaciente) {
        try {
            const response = await api.get(
                `/prescricoes/${id}/pdf`,
                {
                    responseType: 'blob'
                }
            );

            const url = URL.createObjectURL(response.data);
            const link = document.createElement('a');

            const nomeArquivo = nomePaciente
                .trim()
                .replace(/\s+/g, '-')
                .toLowerCase();

            link.href = url;
            link.download = `prescricao-${nomeArquivo}.pdf`;

            document.body.appendChild(link);
            link.click();
            link.remove();

            URL.revokeObjectURL(url);
        } catch {
            alert('Não foi possível baixar a prescrição.');
        }
    }

    if (carregando) {
        return (
            <div className="pacientes-carregando">
                Carregando...
            </div>
        );
    }

    return (
        <div className="pacientes-page">
            <aside className="filtro-pacientes">
                <div className="filtro-header">
                    <h2>👥 Pacientes</h2>
                    <p>
                        Gerencie seus pacientes e consulte o histórico clínico.
                    </p>
                </div>

                <button
                    type="button"
                    className="botao-novo-paciente"
                    onClick={() => {
                        setMostrarCadastro((valorAtual) => !valorAtual);
                        setErroCadastro('');
                    }}
                >
                    + Novo Paciente
                </button>

                {mostrarCadastro && (
                    <form
                        className="cadastro-paciente"
                        onSubmit={cadastrarPaciente}
                    >
                        <div>
                            <label htmlFor="nome-paciente">
                                Nome completo
                            </label>
                            <input
                                id="nome-paciente"
                                type="text"
                                placeholder="Digite o nome completo"
                                value={nome}
                                onChange={(e) => setNome(e.target.value)}
                                required
                            />
                        </div>

                        <div>
                            <label htmlFor="cpf-paciente">
                                CPF
                            </label>
                            <input
                                id="cpf-paciente"
                                type="text"
                                placeholder="000.000.000-00"
                                value={cpf}
                                onChange={(e) => setCpf(formatarCpf(e.target.value))}
                                maxLength={14}
                                required
                            />
                        </div>

                        <div>
                            <label htmlFor="sus-paciente">
                                Cartão Nacional de Saúde (SUS)
                            </label>
                            <input
                                id="sus-paciente"
                                type="text"
                                placeholder="Digite os 15 números"
                                value={cartaoSus}
                                onChange={(e) => setCartaoSus(formatarCartaoSus(e.target.value))}
                                maxLength={15}
                                inputMode="numeric"
                                required
                            />
                            <small className="ajuda-cartao-sus">
                                Informe os 15 dígitos do Cartão SUS.
                            </small>
                        </div>

                        {erroCadastro && (
                            <p className="erro-cadastro-paciente">
                                {erroCadastro}
                            </p>
                        )}

                        <div className="acoes-cadastro-paciente">
                            <button
                                type="button"
                                className="botao-cancelar-cadastro"
                                onClick={cancelarCadastro}
                            >
                                Cancelar
                            </button>

                            <button
                                type="submit"
                                className="botao-salvar-paciente"
                            >
                                Cadastrar
                            </button>
                        </div>
                    </form>
                )}

                <div className="campo-busca-paciente">
                    <input
                        type="text"
                        placeholder="Buscar paciente..."
                        value={busca}
                        onChange={(e) => setBusca(e.target.value)}
                    />

                    <button type="button" aria-label="Buscar paciente">
                        🔍
                    </button>
                </div>

                <div className="lista-pacientes">
                    {pacientesFiltrados.map((paciente) => (
                        <button
                            type="button"
                            key={paciente._id}
                            className={`paciente-item ${
                                pacienteSelecionado?._id === paciente._id
                                    ? 'ativo'
                                    : ''
                            }`}
                            onClick={() => setPacienteSelecionado(paciente)}
                        >
                            <span className="paciente-item-icon">
                                👤
                            </span>

                            <span className="paciente-item-dados">
                                <strong>{paciente.nome}</strong>
                                <small>CPF: {paciente.cpf}</small>
                            </span>
                        </button>
                    ))}

                    {!pacientesFiltrados.length && (
                        <div className="nenhum-paciente">
                            Nenhum paciente encontrado.
                        </div>
                    )}
                </div>
            </aside>

            <section className="historico-clinico">
                {!pacienteSelecionado ? (
                    <div className="selecione-paciente">
                        <span>👥</span>
                        <h2>Nenhum paciente selecionado</h2>
                        <p>
                            Selecione um paciente na lista para visualizar
                            seu histórico clínico.
                        </p>
                    </div>
                ) : (
                    <>
                        <header className="historico-clinico-header">
                            <div>
                                <h1>HISTÓRICO E EVOLUÇÃO CLÍNICA</h1>

                                <h3>
                                    Paciente: {pacienteSelecionado.nome}
                                </h3>

                                <div className="dados-identificacao-paciente">
                                    <p>
                                        <strong>CPF:</strong>{' '}
                                        {pacienteSelecionado.cpf}
                                    </p>

                                    <p>
                                        <strong>Cartão SUS:</strong>{' '}
                                        {pacienteSelecionado.cartaoSus || 'Não informado'}
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                className="botao-imprimir-historico"
                                onClick={gerarRelatorioCompleto}
                            >
                                📄 Gerar Relatório Completo
                            </button>
                        </header>

                        <div className="linha-separadora" />

                        <section className="resumo-paciente">
                            <div className="resumo-card">
                                <span>Consultas Registradas</span>
                                <strong>{prescricoesPaciente.length}</strong>
                            </div>

                            <div className="resumo-card">
                                <span>Total de Exercícios Passados</span>
                                <strong>{totalExercicios}</strong>
                            </div>

                            <div className="resumo-card">
                                <span>Data de Entrada</span>
                                <strong className="data-resumo">
                                    {dataEntrada}
                                </strong>
                            </div>
                        </section>

                        <section className="timeline-section">
                            <h2>📋 Linha do Tempo de Atendimentos</h2>

                            {prescricoesPaciente.length === 0 ? (
                                <div className="sem-atendimentos">
                                    Nenhuma prescrição registrada
                                    para este paciente.
                                </div>
                            ) : (
                                <div className="timeline-lista">
                                    {prescricoesPaciente.map((prescricao) => (
                                        <article
                                            className="atendimento-card"
                                            key={prescricao._id}
                                        >
                                            <header className="atendimento-header">
                                                <strong>
                                                    🗓️ Atendimento:{' '}
                                                    {new Date(
                                                        prescricao.createdAt
                                                    ).toLocaleString(
                                                        'pt-BR',
                                                        {
                                                            dateStyle: 'short',
                                                            timeStyle: 'short'
                                                        }
                                                    )}
                                                </strong>

                                                <div className="acoes-atendimento">
                                                    <span>
                                                        Prescrição Registrada
                                                    </span>

                                                    <button
                                                        type="button"
                                                        className="botao-pdf-atendimento"
                                                        onClick={() =>
                                                            baixarPdfPrescricao(
                                                                prescricao._id,
                                                                pacienteSelecionado.nome
                                                            )
                                                        }
                                                    >
                                                        📥 Baixar PDF
                                                    </button>
                                                </div>
                                            </header>

                                            <div className="atendimento-conteudo">
                                                <p className="queixa">
                                                    ⚠️{' '}
                                                    <strong>
                                                        Queixa Clínica / Sintomas:
                                                    </strong>{' '}
                                                    {prescricao.queixa || 'Não informada'}
                                                </p>

                                                <div className="exercicios-prescritos">
                                                    <span>🏋️</span>

                                                    <p>
                                                        <strong>
                                                            Exercícios Prescritos:
                                                        </strong>{' '}
                                                        {prescricao.exercicios
                                                            ?.map(
                                                                (item) =>
                                                                    `${item.exercicio?.nome || 'Exercício'} (${item.dosagem})`
                                                            )
                                                            .join(', ')}
                                                    </p>
                                                </div>

                                                <div className="orientacoes-atendimento">
                                                    💡{' '}
                                                    <strong>
                                                        Orientações ao Paciente:
                                                    </strong>{' '}
                                                    {prescricao.orientacoes ||
                                                        'Nenhuma orientação adicional.'}
                                                </div>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            )}
                        </section>
                    </>
                )}
            </section>
        </div>
    );
}