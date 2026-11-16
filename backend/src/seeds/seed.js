
import 'dotenv/config';
import fs from 'node:fs';
import { connectDatabase } from '../config/database.js';
import Exercicio from '../models/Exercicio.js';

async function carregarExercicios() {
    try {
        await connectDatabase();

        const arquivo = new URL('./exercicios.json', import.meta.url);

        const conteudo = fs.readFileSync(arquivo, 'utf8');
        const dados = JSON.parse(conteudo);

        if (!Array.isArray(dados)) {
            throw new Error('O arquivo de exercícios deve conter uma lista.');
        }

        if (dados.length === 0) {
            console.log('Nenhum exercício encontrado para carregar.');
            return;
        }

        const exerciciosValidos = dados.filter((exercicio) => {
            return (
                exercicio &&
                typeof exercicio.nome === 'string' &&
                exercicio.nome.trim().length > 0
            );
        });

        if (exerciciosValidos.length === 0) {
            throw new Error('Nenhum exercício válido encontrado.');
        }

        const operacoes = exerciciosValidos.map((exercicio) => ({
            updateOne: {
                filter: {
                    nome: exercicio.nome.trim()
                },
                update: {
                    $set: {
                        ...exercicio,
                        nome: exercicio.nome.trim()
                    }
                },
                upsert: true
            }
        }));

        const resultado = await Exercicio.bulkWrite(operacoes);

        console.log(
            `${exerciciosValidos.length} exercícios processados.`
        );

        console.log(
            `${resultado.upsertedCount} novos exercícios adicionados.`
        );

        console.log(
            `${resultado.modifiedCount} exercícios atualizados.`
        );
    } catch (erro) {
        console.error('Erro ao carregar exercícios:', erro.message);
        process.exitCode = 1;
    } finally {
        const mongoose = await import('mongoose');
        await mongoose.default.connection.close();
    }
}

await carregarExercicios();