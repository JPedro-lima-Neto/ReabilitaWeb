
import mongoose from 'mongoose';

export async function connectDatabase() {
    const uri = process.env.MONGODB_URI;

    if (!uri) {
        throw new Error(
            'A variável MONGODB_URI não foi configurada.'
        );
    }

    try {
        await mongoose.connect(uri);

        console.log('MongoDB conectado.');

        return mongoose.connection;
    } catch (error) {
        console.error(
            'Erro ao conectar ao MongoDB:',
            error.message
        );

        throw error;
    }
}