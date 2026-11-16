
import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';

import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';

import { connectDatabase } from './config/database.js';
import { auth } from './middleware/auth.js';

import authRoutes from './routes/authRoutes.js';
import pacienteRoutes from './routes/pacienteRoutes.js';
import exercicioRoutes from './routes/exercicioRoutes.js';
import prescricaoRoutes from './routes/prescricaoRoutes.js';

import { dashboard } from './controllers/dashboardController.js';

import { typeDefs } from './graphql/schema.js';
import { resolvers } from './graphql/resolvers.js';

const port = process.env.PORT || 3000;
const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret) {
    throw new Error('JWT_SECRET não foi configurado no arquivo .env');
}

const frontendUrls = (
    process.env.FRONTEND_URL || 'http://localhost:5173'
)
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean);

async function iniciarServidor() {
    await connectDatabase();

    const app = express();

    app.use(
        cors({
            origin: (origin, callback) => {
                if (!origin || frontendUrls.includes(origin)) {
                    return callback(null, true);
                }

                return callback(new Error('Origem não permitida pelo CORS'));
            },
            methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
            allowedHeaders: ['Content-Type', 'Authorization'],
            optionsSuccessStatus: 204
        })
    );

    app.use(express.json());

    app.get('/api/health', (req, res) => {
        res.status(200).json({
            status: 'ok',
            projeto: 'ReabilitaWeb'
        });
    });

    app.use('/api/auth', authRoutes);

    app.use('/api/pacientes', auth, pacienteRoutes);

    app.use('/api/exercicios', auth, exercicioRoutes);

    app.use('/api/prescricoes', auth, prescricaoRoutes);

    app.get('/api/dashboard', auth, dashboard);

    const apollo = new ApolloServer({
        typeDefs,
        resolvers
    });

    await apollo.start();

    app.use(
        '/graphql',
        expressMiddleware(apollo, {
            context: async ({ req }) => {
                const authorization = req.headers.authorization || '';

                const token = authorization.startsWith('Bearer ')
                    ? authorization.slice(7).trim()
                    : null;

                if (!token) {
                    throw new Error('Não autenticado');
                }

                try {
                    const usuario = jwt.verify(token, jwtSecret);

                    if (!usuario || typeof usuario !== 'object') {
                        throw new Error('Token inválido');
                    }

                    return { usuario };
                } catch {
                    throw new Error('Token inválido ou expirado');
                }
            }
        })
    );

    const server = app.listen(port, () => {
        console.log(`API em http://localhost:${port}`);
        console.log(`GraphQL em http://localhost:${port}/graphql`);
    });

    let encerrando = false;

    const encerrarServidor = async (sinal) => {
        if (encerrando) {
            return;
        }

        encerrando = true;

        console.log(`\n${sinal} recebido. Encerrando servidor...`);

        server.close(async (erro) => {
            if (erro) {
                console.error('Erro ao encerrar servidor:', erro);
                process.exit(1);
            }

            try {
                await apollo.stop();
                console.log('Servidor encerrado corretamente.');
                process.exit(0);
            } catch (erroApollo) {
                console.error('Erro ao encerrar GraphQL:', erroApollo);
                process.exit(1);
            }
        });
    };

    process.on('SIGINT', () => encerrarServidor('SIGINT'));
    process.on('SIGTERM', () => encerrarServidor('SIGTERM'));

    server.on('error', (erro) => {
        console.error('Erro no servidor HTTP:', erro);
        process.exit(1);
    });
}

iniciarServidor().catch((erro) => {
    console.error('Falha ao iniciar o ReabilitaWeb:', erro);
    process.exit(1);
});