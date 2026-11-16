
import Paciente from '../models/Paciente.js';
import Prescricao from '../models/Prescricao.js';

export async function dashboard(req, res) {
    try {
        const usuarioId = req.usuario?.id || req.usuario?._id;

        const [pacientes, prescricoes, recentes] = await Promise.all([
            Paciente.countDocuments({
                usuario: usuarioId
            }),

            Prescricao.countDocuments({
                usuario: usuarioId
            }),

            Prescricao.find({
                usuario: usuarioId
            })
                .populate({
                    path: 'paciente',
                    match: {
                        usuario: usuarioId
                    }
                })
                .sort({
                    createdAt: -1
                })
                .limit(5)
        ]);

        res.json({
            pacientes,
            prescricoes,
            recentes: recentes.filter(
                prescricao => prescricao.paciente
            )
        });
    } catch (erro) {
        console.error('Erro ao carregar dashboard:', erro);

        res.status(500).json({
            erro: 'Não foi possível carregar os dados do painel.'
        });
    }
}