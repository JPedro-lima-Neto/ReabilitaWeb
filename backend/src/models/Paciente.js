
import mongoose from 'mongoose';

const pacienteSchema = new mongoose.Schema(
    {
        cpf: {
            type: String,
            required: true,
            trim: true,
            set: valor => valor?.replace(/\D/g, ''),
            validate: {
                validator: cpf => /^\d{11}$/.test(cpf),
                message: 'O CPF deve possuir 11 dígitos.'
            }
        },
        nome: {
            type: String,
            required: true,
            trim: true
        },
        usuario: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Usuario',
            required: true
        }
    },
    {
        timestamps: true
    }
);

pacienteSchema.index(
    {
        cpf: 1,
        usuario: 1
    },
    {
        unique: true
    }
);

export default mongoose.model('Paciente', pacienteSchema);