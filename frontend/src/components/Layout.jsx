
import React from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Layout.css';

const navegacao = [
    {
        to: '/',
        label: 'Início',
        icon: '⌂',
        end: true
    },
    {
        to: '/prescricoes/nova',
        label: 'Nova Prescrição',
        icon: '＋'
    },
    {
        to: '/prescricoes',
        label: 'Histórico de Prescrição',
        icon: '▤',
        end: true
    },
    {
        to: '/pacientes',
        label: 'Pacientes e Relatórios',
        icon: '♧',
        end: true
    }
];

export default function Layout() {
    const { logout, usuario } = useAuth();
    const location = useLocation();

    const paginaAtual = navegacao.find((item) => {
        if (item.to === '/') {
            return location.pathname === '/';
        }

        return location.pathname === item.to ||
            location.pathname.startsWith(`${item.to}/`);
    });

    return (
        <div className="app-layout">
            <aside className="sidebar">
                <div className="sidebar-brand">
                    <div className="sidebar-logo">
                        <img src="/logo-icone.svg" alt="ReabilitaWEB" />
                    </div>

                    <div className="sidebar-brand-text">
                        <strong>ReabilitaWEB</strong>
                        <span>Gestão de reabilitação</span>
                    </div>
                </div>

                <div className="sidebar-separador" />

                <div className="sidebar-section-title">
                    MENU PRINCIPAL
                </div>

                <nav className="sidebar-nav">
                    {navegacao.map((item) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            className={({ isActive }) =>
                                `sidebar-link ${isActive ? 'ativo' : ''}`
                            }
                        >
                            <span className="sidebar-icon">
                                {item.icon}
                            </span>

                            <span className="sidebar-link-text">
                                {item.label}
                            </span>
                        </NavLink>
                    ))}
                </nav>

                <div className="sidebar-footer">
                    <div className="sidebar-user">
                        <div className="sidebar-user-avatar">
                            {usuario?.nome?.charAt(0).toUpperCase() || 'P'}
                        </div>

                        <div className="sidebar-user-info">
                            <strong>
                                {usuario?.nome || 'Profissional'}
                            </strong>
                            <span>Área profissional</span>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="sidebar-sair"
                        onClick={logout}
                    >
                        <span className="sidebar-sair-icon">↪</span>
                        <span>Sair da conta</span>
                    </button>
                </div>
            </aside>

            <main className="conteudo-principal">
                <header className="conteudo-header">
                    <div>
                        <span className="conteudo-breadcrumb">
                            ReabilitaWEB / {paginaAtual?.label || 'Página'}
                        </span>
                        <h1>{paginaAtual?.label || 'Painel'}</h1>
                    </div>
                </header>

                <div className="conteudo-area">
                    <Outlet />
                </div>
            </main>
        </div>
    );
}