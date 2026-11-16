
import mongoose from 'mongoose';

const exercicioSchema = new mongoose.Schema(
    {
        categoria: {
            type: String,
            required: true,
            trim: true,
            lowercase: true
        },
        nome: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            lowercase: true
        },
        descricao: {
            type: String,
            required: true,
            trim: true
        }
    },
    {
        timestamps: true
    }
);

exercicioSchema.index({
    categoria: 1,
    nome: 1
});

export default mongoose.model('Exercicio', exercicioSchema);