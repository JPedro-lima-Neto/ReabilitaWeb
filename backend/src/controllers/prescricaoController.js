
import mongoose from 'mongoose';

import Prescricao from '../models/Prescricao.js';
import Paciente from '../models/Paciente.js';
import { gerarPdfPrescricao } from '../services/pdfService.js';

const camposPermitidos = [
    'paciente',
    'exercicios',
    'queixa',
    'orientacoes',
    'configuracaoPdf'
];

function obterUsuarioId(req) {
    return req.usuario?.id || req.usuario?._id;
}

function validarId(id) {
    return mongoose.Types.ObjectId.isValid(id);
}

function popularPrescricao(query, usuarioId) {
    return query
        .populate({
            path: 'paciente',
            match: { usuario: usuarioId }
        })
        .populate({
            path: 'exercicios.exercicio'
        });
}

function filtrarDados(dados) {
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

    const erroValidacao =
        erro.name === 'ValidationError' ||
        erro.name === 'CastError' ||
        erro.code === 11000;

    return res.status(erroValidacao ? 400 : 500).json({
        erro: erroValidacao
            ? erro.message
            : 'Erro interno ao processar a solicitação.'
    });
}

export async function listar(req, res) {
    try {
        const usuarioId = obterUsuarioId(req);

        const prescricoes = await popularPrescricao(
            Prescricao.find({ usuario: usuarioId })
                .sort({ createdAt: -1 }),
            usuarioId
        );

        res.json(
            prescricoes.filter(prescricao => prescricao.paciente)
        );
    } catch (erro) {
        responderErro(res, erro);
    }
}

export async function obter(req, res) {
    try {
        const usuarioId = obterUsuarioId(req);

        if (!validarId(req.params.id)) {
            return res.status(400).json({
                erro: 'Identificador de prescrição inválido.'
            });
        }

        const prescricao = await popularPrescricao(
            Prescricao.findOne({
                _id: req.params.id,
                usuario: usuarioId
            }),
            usuarioId
        );

        if (!prescricao || !prescricao.paciente) {
            return res.status(404).json({
                erro: 'Prescrição não encontrada.'
            });
        }

        res.json(prescricao);
    } catch (erro) {
        responderErro(res, erro);
    }
}

export async function criar(req, res) {
    try {
        const usuarioId = obterUsuarioId(req);

        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
            return res.status(400).json({
                erro: 'Dados da prescrição inválidos.'
            });
        }

        if (!validarId(req.body.paciente)) {
            return res.status(400).json({
                erro: 'Paciente inválido.'
            });
        }

        const paciente = await Paciente.findOne({
            _id: req.body.paciente,
            usuario: usuarioId
        });

        if (!paciente) {
            return res.status(400).json({
                erro: 'Paciente inválido.'
            });
        }

        const dados = filtrarDados(req.body);

        const prescricao = await Prescricao.create({
            ...dados,
            usuario: usuarioId
        });

        await popularPrescricao(
            Prescricao.findById(prescricao._id),
            usuarioId
        );

        const prescricaoCompleta = await popularPrescricao(
            Prescricao.findById(prescricao._id),
            usuarioId
        );

        if (!prescricaoCompleta || !prescricaoCompleta.paciente) {
            return res.status(500).json({
                erro: 'Não foi possível carregar a prescrição criada.'
            });
        }

        res.status(201).json(prescricaoCompleta);
    } catch (erro) {
        responderErro(res, erro);
    }
}

export async function atualizar(req, res) {
    try {
        const usuarioId = obterUsuarioId(req);

        if (!validarId(req.params.id)) {
            return res.status(400).json({
                erro: 'Identificador de prescrição inválido.'
            });
        }

        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
            return res.status(400).json({
                erro: 'Dados da prescrição inválidos.'
            });
        }

        const dados = filtrarDados(req.body);

        if (Object.keys(dados).length === 0) {
            return res.status(400).json({
                erro: 'Nenhum dado válido para atualização.'
            });
        }

        if (
            Object.prototype.hasOwnProperty.call(dados, 'paciente')
        ) {
            if (!validarId(dados.paciente)) {
                return res.status(400).json({
                    erro: 'Paciente inválido.'
                });
            }

            const paciente = await Paciente.findOne({
                _id: dados.paciente,
                usuario: usuarioId
            });

            if (!paciente) {
                return res.status(400).json({
                    erro: 'Paciente inválido.'
                });
            }
        }

        const prescricao = await popularPrescricao(
            Prescricao.findOneAndUpdate(
                {
                    _id: req.params.id,
                    usuario: usuarioId
                },
                { $set: dados },
                {
                    new: true,
                    runValidators: true
                }
            ),
            usuarioId
        );

        if (!prescricao || !prescricao.paciente) {
            return res.status(404).json({
                erro: 'Prescrição não encontrada.'
            });
        }

        res.json(prescricao);
    } catch (erro) {
        responderErro(res, erro);
    }
}

export async function remover(req, res) {
    try {
        const usuarioId = obterUsuarioId(req);

        if (!validarId(req.params.id)) {
            return res.status(400).json({
                erro: 'Identificador de prescrição inválido.'
            });
        }

        const prescricao = await Prescricao.findOneAndDelete({
            _id: req.params.id,
            usuario: usuarioId
        });

        if (!prescricao) {
            return res.status(404).json({
                erro: 'Prescrição não encontrada.'
            });
        }

        res.status(204).end();
    } catch (erro) {
        responderErro(res, erro);
    }
}

export async function pdf(req, res) {
    try {
        const usuarioId = obterUsuarioId(req);

        if (!validarId(req.params.id)) {
            return res.status(400).json({
                erro: 'Identificador de prescrição inválido.'
            });
        }

        const prescricao = await popularPrescricao(
            Prescricao.findOne({
                _id: req.params.id,
                usuario: usuarioId
            }),
            usuarioId
        );

        if (!prescricao || !prescricao.paciente) {
            return res.status(404).json({
                erro: 'Prescrição não encontrada.'
            });
        }

        const nomePaciente = prescricao.paciente.nome
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9-]/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '');

        res.setHeader('Content-Type', 'application/pdf');

        res.setHeader(
            'Content-Disposition',
            `inline; filename="prescricao-${nomePaciente || 'paciente'}.pdf"`
        );

        await gerarPdfPrescricao(prescricao, res);
    } catch (erro) {
        responderErro(res, erro);
    }
}