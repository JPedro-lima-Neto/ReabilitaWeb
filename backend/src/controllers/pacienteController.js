
import mongoose from 'mongoose';

import Paciente from '../models/Paciente.js';
import Prescricao from '../models/Prescricao.js';
import { gerarRelatorioPaciente } from '../services/relatorioService.js';

function obterUsuarioId(req) {
    return req.usuario?.id || req.usuario?._id;
}

function validarId(id) {
    return mongoose.Types.ObjectId.isValid(id);
}

function filtrarDados(dados) {
    const camposPermitidos = ['cpf', 'nome'];

    return Object.fromEntries(
        camposPermitidos
            .filter(campo =>
                Object.prototype.hasOwnProperty.call(dados, campo)
            )
            .map(campo => [campo, dados[campo]])
    );
}

function responderErro(res, erro) {
    if (res.headersSent) {
        return;
    }

    if (erro.code === 11000) {
        return res.status(409).json({
            erro: 'Já existe um paciente com esse CPF na sua conta.'
        });
    }

    const erroValidacao =
        erro.name === 'ValidationError' ||
        erro.name === 'CastError';

    return res.status(erroValidacao ? 400 : 500).json({
        erro: erroValidacao
            ? erro.message
            : 'Erro interno ao processar a solicitação.'
    });
}

export async function listar(req, res) {
    try {
        const pacientes = await Paciente.find({
            usuario: obterUsuarioId(req)
        }).sort({
            nome: 1
        });

        res.json(pacientes);
    } catch (erro) {
        responderErro(res, erro);
    }
}

export async function obter(req, res) {
    try {
        if (!validarId(req.params.id)) {
            return res.status(400).json({
                erro: 'Identificador de paciente inválido.'
            });
        }

        const paciente = await Paciente.findOne({
            _id: req.params.id,
            usuario: obterUsuarioId(req)
        });

        if (!paciente) {
            return res.status(404).json({
                erro: 'Paciente não encontrado.'
            });
        }

        res.json(paciente);
    } catch (erro) {
        responderErro(res, erro);
    }
}

export async function criar(req, res) {
    try {
        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
            return res.status(400).json({
                erro: 'Dados do paciente inválidos.'
            });
        }

        const dados = filtrarDados(req.body);

        if (!dados.cpf || !dados.nome) {
            return res.status(400).json({
                erro: 'CPF e nome são obrigatórios.'
            });
        }

        const paciente = await Paciente.create({
            ...dados,
            usuario: obterUsuarioId(req)
        });

        res.status(201).json(paciente);
    } catch (erro) {
        responderErro(res, erro);
    }
}

export async function atualizar(req, res) {
    try {
        if (!validarId(req.params.id)) {
            return res.status(400).json({
                erro: 'Identificador de paciente inválido.'
            });
        }

        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
            return res.status(400).json({
                erro: 'Dados do paciente inválidos.'
            });
        }

        const dados = filtrarDados(req.body);

        if (Object.keys(dados).length === 0) {
            return res.status(400).json({
                erro: 'Nenhum dado válido para atualização.'
            });
        }

        const paciente = await Paciente.findOneAndUpdate(
            {
                _id: req.params.id,
                usuario: obterUsuarioId(req)
            },
            {
                $set: dados
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!paciente) {
            return res.status(404).json({
                erro: 'Paciente não encontrado.'
            });
        }

        res.json(paciente);
    } catch (erro) {
        responderErro(res, erro);
    }
}

export async function remover(req, res) {
    try {
        if (!validarId(req.params.id)) {
            return res.status(400).json({
                erro: 'Identificador de paciente inválido.'
            });
        }

        const usuarioId = obterUsuarioId(req);

        const paciente = await Paciente.findOneAndDelete({
            _id: req.params.id,
            usuario: usuarioId
        });

        if (!paciente) {
            return res.status(404).json({
                erro: 'Paciente não encontrado.'
            });
        }

        await Prescricao.deleteMany({
            paciente: paciente._id,
            usuario: usuarioId
        });

        res.status(204).end();
    } catch (erro) {
        responderErro(res, erro);
    }
}

export async function relatorio(req, res) {
    try {
        if (!validarId(req.params.id)) {
            return res.status(400).json({
                erro: 'Identificador de paciente inválido.'
            });
        }

        const usuarioId = obterUsuarioId(req);

        const paciente = await Paciente.findOne({
            _id: req.params.id,
            usuario: usuarioId
        });

        if (!paciente) {
            return res.status(404).json({
                erro: 'Paciente não encontrado.'
            });
        }

        const prescricoes = await Prescricao.find({
            paciente: paciente._id,
            usuario: usuarioId
        })
            .populate('exercicios.exercicio')
            .sort({
                createdAt: 1
            });

        const nomeArquivo = paciente.nome
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9-]/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '')
            .toLowerCase();

        res.setHeader('Content-Type', 'application/pdf');

        res.setHeader(
            'Content-Disposition',
            `inline; filename="relatorio-${nomeArquivo || 'paciente'}.pdf"`
        );

        await gerarRelatorioPaciente(
            paciente,
            prescricoes,
            res
        );
    } catch (erro) {
        responderErro(res, erro);
    }
}