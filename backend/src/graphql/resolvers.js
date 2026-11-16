
import mongoose from 'mongoose';

import Paciente from '../models/Paciente.js';
import Exercicio from '../models/Exercicio.js';
import Prescricao from '../models/Prescricao.js';

const populate = [
    {
        path: 'paciente'
    },
    {
        path: 'exercicios.exercicio'
    }
];

function obterUsuarioId(context) {
    const usuarioId = context?.usuario?.id || context?.usuario?._id;

    if (!usuarioId) {
        throw new Error('Usuário não autenticado.');
    }

    return usuarioId;
}

function validarId(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new Error('Identificador inválido.');
    }

    return id;
}

export const resolvers = {
    Query: {
        pacientes: (_, __, context) => {
            const usuarioId = obterUsuarioId(context);

            return Paciente.find({
                usuario: usuarioId
            })
                .sort({
                    nome: 1
                })
                .exec();
        },

        paciente: (_, { id }, context) => {
            const usuarioId = obterUsuarioId(context);

            return Paciente.findOne({
                _id: validarId(id),
                usuario: usuarioId
            }).exec();
        },

        exercicios: (_, { categoria }) => {
            const filtro = categoria
                ? { categoria }
                : {};

            return Exercicio.find(filtro)
                .sort({
                    categoria: 1,
                    nome: 1
                })
                .exec();
        },

        prescricoes: (_, __, context) => {
            const usuarioId = obterUsuarioId(context);

            return Prescricao.find({
                usuario: usuarioId
            })
                .populate({
                    path: 'paciente',
                    match: {
                        usuario: usuarioId
                    }
                })
                .populate({
                    path: 'exercicios.exercicio'
                })
                .sort({
                    createdAt: -1
                })
                .exec();
        },

        prescricao: async (_, { id }, context) => {
            const usuarioId = obterUsuarioId(context);

            const prescricao = await Prescricao.findOne({
                _id: validarId(id),
                usuario: usuarioId
            })
                .populate({
                    path: 'paciente',
                    match: {
                        usuario: usuarioId
                    }
                })
                .populate({
                    path: 'exercicios.exercicio'
                })
                .exec();

            if (!prescricao || !prescricao.paciente) {
                return null;
            }

            return prescricao;
        },

        dashboard: async (_, __, context) => {
            const usuarioId = obterUsuarioId(context);

            const [pacientes, prescricoes, recentes] = await Promise.all([
                Paciente.countDocuments({
                    usuario: usuarioId
                }).exec(),

                Prescricao.countDocuments({
                    usuario: usuarioId
                }).exec(),

                Prescricao.find({
                    usuario: usuarioId
                })
                    .populate({
                        path: 'paciente',
                        match: {
                            usuario: usuarioId
                        }
                    })
                    .populate({
                        path: 'exercicios.exercicio'
                    })
                    .sort({
                        createdAt: -1
                    })
                    .limit(5)
                    .exec()
            ]);

            return {
                pacientes,
                prescricoes,
                recentes: recentes.filter(
                    (prescricao) => prescricao.paciente
                )
            };
        }
    },

    Paciente: {
        createdAt: (paciente) => paciente.createdAt?.toISOString()
    },

    Prescricao: {
        createdAt: (prescricao) => prescricao.createdAt?.toISOString()
    }
};