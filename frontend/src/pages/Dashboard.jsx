
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { graphql } from '../services/api';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import './Dashboard.css';

export default function Dashboard() {
    const [dados, setDados] = useState(null);
    const [erro, setErro] = useState(false);
    const [baixando, setBaixando] = useState(null);

    const { usuario } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        graphql(`
            query Dashboard {
                dashboard {
                    pacientes
                    prescricoes
                    recentes {
                        id
                        createdAt
                        paciente {
                            nome
                        }
                        exercicios {
                            dosagem
                        }
                    }
                }
            }
        `)
            .then((resposta) => {
                setDados(resposta.dashboard);
            })
            .catch((erro) => {
                console.error('Erro no GraphQL:', erro.message);
                setErro(true);
            });
    }, []);

    const resumoRecentes = useMemo(() => {
        if (!dados?.recentes?.length) {
            return {
                total: 0,
                exercicios: 0
            };
        }

        return {
            total: dados.recentes.length,
            exercicios: dados.recentes.reduce(
                (total, prescricao) =>
                    total + (prescricao.exercicios?.length || 0),
                0
            )
        };
    }, [dados]);

    const ultimaPrescricao = dados?.recentes?.[0];

    function formatarData(data) {
        if (!data) {
            return '-';
        }

        return new Date(data).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'long',
            year: 'numeric'
        });
    }

    async function baixarPdf(id, nomePaciente) {
        try {
            setBaixando(id);

            const response = await api.get(
                `/prescricoes/${id}/pdf`,
                {
                    responseType: 'blob'
                }
            );

            const url = URL.createObjectURL(response.data);
            const link = document.createElement('a');

            const nomeArquivo = (nomePaciente || 'paciente')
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
        } finally {
            setBaixando(null);
        }
    }

    if (!dados && erro) {
        return (
            <div className="dashboard-erro">
                <span>⚠️</span>
                <h2>Não foi possível carregar o painel</h2>
                <p>Verifique sua conexão e tente novamente.</p>
                <button
                    type="button"
                    onClick={() => window.location.reload()}
                >
                    Tentar novamente
                </button>
            </div>
        );
    }

    if (!dados) {
        return (
            <div className="dashboard-carregando">
                Carregando painel...
            </div>
        );
    }

    return (
        <main className="dashboard">
            <section className="dashboard-boas-vindas">
                <div className="avatar-profissional">
                    {usuario?.nome?.charAt(0).toUpperCase() || 'F'}
                </div>

                <div className="boas-vindas-texto">
                    <span className="boas-vindas-legenda">
                        PAINEL DO PROFISSIONAL
                    </span>

                    <h1>
                        Olá, {usuario?.nome || 'Profissional'}! 👋
                    </h1>

                    <p>
                        Acompanhe seus atendimentos e organize sua rotina.
                    </p>
                </div>
            </section>

            <section className="dashboard-resumo">
                <div className="resumo-info">
                    <span className="resumo-info-icone">📋</span>

                    <div>
                        <span>Prescrições recentes</span>
                        <strong>{resumoRecentes.total}</strong>
                        <small>Registros carregados no painel</small>
                    </div>
                </div>

                <div className="resumo-info">
                    <span className="resumo-info-icone">🏋️</span>

                    <div>
                        <span>Exercícios prescritos</span>
                        <strong>{resumoRecentes.exercicios}</strong>
                        <small>Nas prescrições recentes</small>
                    </div>
                </div>

                <div className="resumo-info">
                    <span className="resumo-info-icone">👥</span>

                    <div>
                        <span>Pacientes cadastrados</span>
                        <strong>{dados.pacientes}</strong>
                        <small>Na sua base de pacientes</small>
                    </div>
                </div>
            </section>

            <section className="dashboard-acoes">
                <div className="dashboard-secao-header">
                    <div>
                        <span className="secao-legenda">ACESSO RÁPIDO</span>
                        <h2>O que você deseja fazer?</h2>
                        <p>Escolha uma ação para continuar seu trabalho.</p>
                    </div>
                </div>

                <div className="dashboard-acoes-grid">
                    <button
                        type="button"
                        className="acao-card acao-principal"
                        onClick={() => navigate('/prescricoes/nova')}
                    >
                        <span className="acao-icone">✚</span>

                        <span className="acao-card-texto">
                            <strong>Nova Prescrição</strong>
                            <small>
                                Criar um plano de exercícios para um paciente.
                            </small>
                        </span>

                        <span className="acao-seta">→</span>
                    </button>

                    <button
                        type="button"
                        className="acao-card"
                        onClick={() => navigate('/pacientes')}
                    >
                        <span className="acao-icone acao-icone-verde">👥</span>

                        <span className="acao-card-texto">
                            <strong>Pacientes</strong>
                            <small>
                                Consultar cadastros e históricos clínicos.
                            </small>
                        </span>

                        <span className="acao-seta">→</span>
                    </button>

                    <button
                        type="button"
                        className="acao-card"
                        onClick={() => navigate('/prescricoes')}
                    >
                        <span className="acao-icone acao-icone-roxo">📂</span>

                        <span className="acao-card-texto">
                            <strong>Histórico</strong>
                            <small>
                                Consultar todas as prescrições realizadas.
                            </small>
                        </span>

                        <span className="acao-seta">→</span>
                    </button>
                </div>
            </section>

            <section className="dashboard-recentes">
                <div className="recentes-header">
                    <div>
                        <span className="secao-legenda">ACOMPANHAMENTO</span>
                        <h2>Prescrições recentes</h2>
                        <p>
                            Acompanhe os últimos registros realizados.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="botao-ver-todas"
                        onClick={() => navigate('/prescricoes')}
                    >
                        Ver todas <span>→</span>
                    </button>
                </div>

                {dados.recentes?.length > 0 ? (
                    <div className="recentes-lista">
                        {dados.recentes.map((prescricao) => (
                            <article
                                className="prescricao-recente"
                                key={prescricao.id}
                            >
                                <div className="prescricao-recente-icone">
                                    📋
                                </div>

                                <div className="prescricao-recente-info">
                                    <strong>
                                        {prescricao.paciente?.nome || 'Paciente'}
                                    </strong>

                                    <span>
                                        {formatarData(prescricao.createdAt)}
                                    </span>
                                </div>

                                <div className="prescricao-recente-exercicios">
                                    <strong>
                                        {prescricao.exercicios?.length || 0}
                                    </strong>
                                    <span>exercícios</span>
                                </div>

                                <button
                                    type="button"
                                    className="botao-baixar-recente"
                                    disabled={baixando === prescricao.id}
                                    onClick={() =>
                                        baixarPdf(
                                            prescricao.id,
                                            prescricao.paciente?.nome
                                        )
                                    }
                                >
                                    {baixando === prescricao.id
                                        ? 'Baixando...'
                                        : '↓ Baixar PDF'}
                                </button>
                            </article>
                        ))}
                    </div>
                ) : (
                    <div className="recentes-vazio">
                        <span>📋</span>
                        <strong>Nenhuma prescrição registrada</strong>
                        <p>
                            Quando você criar uma prescrição, ela aparecerá
                            aqui.
                        </p>

                        <button
                            type="button"
                            onClick={() => navigate('/prescricoes/nova')}
                        >
                            Criar primeira prescrição
                        </button>
                    </div>
                )}

                {ultimaPrescricao && (
                    <div className="ultima-atividade">
                        <span className="ultima-atividade-ponto" />
                        <p>
                            Última atividade registrada:{' '}
                            <strong>
                                {formatarData(ultimaPrescricao.createdAt)}
                            </strong>
                        </p>
                    </div>
                )}
            </section>
        </main>
    );
}