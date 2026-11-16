
import mongoose from 'mongoose';

import Exercicio from '../models/Exercicio.js';
import Prescricao from '../models/Prescricao.js';

const camposPermitidos = [
    'categoria',
    'nome',
    'descricao'
];

function validarId(id) {
    return mongoose.Types.ObjectId.isValid(id);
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

    if (erro.code === 11000) {
        return res.status(409).json({
            erro: 'Já existe um exercício com esse nome.'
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
        const filtro = {};

        if (req.query.categoria) {
            filtro.categoria = req.query.categoria
                .trim()
                .toLowerCase();
        }

        const exercicios = await Exercicio.find(filtro).sort({
            categoria: 1,
            nome: 1
        });

        res.json(exercicios);
    } catch (erro) {
        responderErro(res, erro);
    }
}

export async function obter(req, res) {
    try {
        if (!validarId(req.params.id)) {
            return res.status(400).json({
                erro: 'Identificador de exercício inválido.'
            });
        }

        const exercicio = await Exercicio.findById(req.params.id);

        if (!exercicio) {
            return res.status(404).json({
                erro: 'Exercício não encontrado.'
            });
        }

        res.json(exercicio);
    } catch (erro) {
        responderErro(res, erro);
    }
}

export async function criar(req, res) {
    try {
        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
            return res.status(400).json({
                erro: 'Dados do exercício inválidos.'
            });
        }

        const dados = filtrarDados(req.body);

        if (!dados.categoria || !dados.nome || !dados.descricao) {
            return res.status(400).json({
                erro: 'Categoria, nome e descrição são obrigatórios.'
            });
        }

        const exercicio = await Exercicio.create(dados);

        res.status(201).json(exercicio);
    } catch (erro) {
        responderErro(res, erro);
    }
}

export async function atualizar(req, res) {
    try {
        if (!validarId(req.params.id)) {
            return res.status(400).json({
                erro: 'Identificador de exercício inválido.'
            });
        }

        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
            return res.status(400).json({
                erro: 'Dados do exercício inválidos.'
            });
        }

        const dados = filtrarDados(req.body);

        if (Object.keys(dados).length === 0) {
            return res.status(400).json({
                erro: 'Nenhum dado válido para atualização.'
            });
        }

        const exercicio = await Exercicio.findByIdAndUpdate(
            req.params.id,
            {
                $set: dados
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!exercicio) {
            return res.status(404).json({
                erro: 'Exercício não encontrado.'
            });
        }

        res.json(exercicio);
    } catch (erro) {
        responderErro(res, erro);
    }
}

export async function remover(req, res) {
    try {
        if (!validarId(req.params.id)) {
            return res.status(400).json({
                erro: 'Identificador de exercício inválido.'
            });
        }

        const exercicio = await Exercicio.findById(req.params.id);

        if (!exercicio) {
            return res.status(404).json({
                erro: 'Exercício não encontrado.'
            });
        }

        const utilizado = await Prescricao.exists({
            'exercicios.exercicio': exercicio._id
        });

        if (utilizado) {
            return res.status(409).json({
                erro: 'Não é possível excluir um exercício utilizado em prescrições.'
            });
        }

        await Exercicio.deleteOne({
            _id: exercicio._id
        });

        res.status(204).end();
    } catch (erro) {
        responderErro(res, erro);
    }
}