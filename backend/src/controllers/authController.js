
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import Usuario from '../models/Usuario.js';

function tokenPara(usuario) {
    return jwt.sign(
        {
            id: usuario._id.toString(),
            email: usuario.email,
            tipo: usuario.tipo
        },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRES_IN || '8h'
        }
    );
}

function validarEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function responderErro(res, erro) {
    if (res.headersSent) {
        return;
    }

    if (erro.code === 11000) {
        return res.status(409).json({
            erro: 'Email já cadastrado.'
        });
    }

    if (erro.name === 'ValidationError') {
        return res.status(400).json({
            erro: erro.message
        });
    }

    console.error('Erro de autenticação:', erro);

    return res.status(500).json({
        erro: 'Não foi possível processar a solicitação.'
    });
}

export async function registrar(req, res) {
    try {
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                erro: 'Configuração de autenticação indisponível.'
            });
        }

        const { nome, email, senha } = req.body || {};

        if (
            typeof nome !== 'string' ||
            typeof email !== 'string' ||
            typeof senha !== 'string' ||
            !nome.trim() ||
            !email.trim() ||
            !senha
        ) {
            return res.status(400).json({
                erro: 'Nome, email e senha são obrigatórios.'
            });
        }

        const nomeNormalizado = nome.trim();
        const emailNormalizado = email.trim().toLowerCase();

        if (!validarEmail(emailNormalizado)) {
            return res.status(400).json({
                erro: 'Informe um email válido.'
            });
        }

        if (senha.length < 8) {
            return res.status(400).json({
                erro: 'A senha deve possuir pelo menos 8 caracteres.'
            });
        }

        if (Buffer.byteLength(senha, 'utf8') > 72) {
            return res.status(400).json({
                erro: 'A senha não pode ultrapassar 72 bytes.'
            });
        }

        const existente = await Usuario.findOne({
            email: emailNormalizado
        });

        if (existente) {
            return res.status(409).json({
                erro: 'Email já cadastrado.'
            });
        }

        const senhaHash = await bcrypt.hash(senha, 10);

        const usuario = await Usuario.create({
            nome: nomeNormalizado,
            email: emailNormalizado,
            senhaHash,
            tipo: 'profissional'
        });

        res.status(201).json({
            usuario: {
                id: usuario._id,
                nome: usuario.nome,
                email: usuario.email
            },
            token: tokenPara(usuario)
        });
    } catch (erro) {
        responderErro(res, erro);
    }
}

export async function login(req, res) {
    try {
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                erro: 'Configuração de autenticação indisponível.'
            });
        }

        const { email, senha } = req.body || {};

        if (
            typeof email !== 'string' ||
            typeof senha !== 'string' ||
            !email.trim() ||
            !senha
        ) {
            return res.status(400).json({
                erro: 'Email e senha são obrigatórios.'
            });
        }

        const emailNormalizado = email.trim().toLowerCase();

        const usuario = await Usuario.findOne({
            email: emailNormalizado
        });

        if (!usuario) {
            return res.status(401).json({
                erro: 'Email ou senha inválidos.'
            });
        }

        const senhaValida = await bcrypt.compare(
            senha,
            usuario.senhaHash
        );

        if (!senhaValida) {
            return res.status(401).json({
                erro: 'Email ou senha inválidos.'
            });
        }

        res.json({
            usuario: {
                id: usuario._id,
                nome: usuario.nome,
                email: usuario.email
            },
            token: tokenPara(usuario)
        });
    } catch (erro) {
        responderErro(res, erro);
    }
}