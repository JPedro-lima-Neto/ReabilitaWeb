
import PDFDocument from 'pdfkit';

const AZUL = '#1a438e';
const AZUL_CLARO = '#eef4ff';
const CINZA = '#64748b';
const CINZA_CLARO = '#f8fafc';
const VERMELHO_CLARO = '#fff1f2';
const VERDE_CLARO = '#f0fdf4';
const MARGEM = 60;

function formatarData(data) {
    if (!data) {
        return '-';
    }

    const dataConvertida = new Date(data);

    if (Number.isNaN(dataConvertida.getTime())) {
        return '-';
    }

    return new Intl.DateTimeFormat('pt-BR').format(dataConvertida);
}

function formatarDataHora(data) {
    if (!data) {
        return '-';
    }

    const dataConvertida = new Date(data);

    if (Number.isNaN(dataConvertida.getTime())) {
        return '-';
    }

    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short'
    }).format(dataConvertida);
}

function normalizarTexto(texto) {
    return String(texto || '')
        .trim()
        .toLowerCase()
        .replace(/[.,;:!?]/g, '')
        .replace(/\s+/g, ' ');
}

function garantirEspaco(doc, altura = 100) {
    const limite = doc.page.height - doc.page.margins.bottom;

    if (doc.y + altura > limite) {
        doc.addPage();
    }
}

function obterLargura(doc) {
    return doc.page.width - MARGEM * 2;
}

function medirTexto(doc, texto, opcoes = {}) {
    return doc.heightOfString(String(texto || ''), {
        width: opcoes.width || obterLargura(doc),
        font: opcoes.font || 'Helvetica',
        fontSize: opcoes.fontSize || 9,
        lineGap: opcoes.lineGap || 0
    });
}

function adicionarTituloSecao(doc, titulo) {
    garantirEspaco(doc, 45);

    doc
        .fillColor(AZUL)
        .font('Helvetica-Bold')
        .fontSize(12)
        .text(titulo);

    doc.moveDown(0.7);
}

function calcularResumo(paciente, prescricoes) {
    const frequenciaExercicios = {};
    const frequenciaQueixas = {};

    let totalExercicios = 0;

    prescricoes.forEach((prescricao) => {
        const exercicios = Array.isArray(prescricao.exercicios)
            ? prescricao.exercicios
            : [];

        exercicios.forEach((item) => {
            const nome = item.exercicio?.nome;

            if (!nome) {
                return;
            }

            totalExercicios += 1;

            frequenciaExercicios[nome] =
                (frequenciaExercicios[nome] || 0) + 1;
        });

        if (prescricao.queixa) {
            const chave = normalizarTexto(prescricao.queixa);

            if (!chave) {
                return;
            }

            if (!frequenciaQueixas[chave]) {
                frequenciaQueixas[chave] = {
                    texto: prescricao.queixa.trim(),
                    quantidade: 0
                };
            }

            frequenciaQueixas[chave].quantidade += 1;
        }
    });

    const exerciciosMaisUsados = Object.entries(frequenciaExercicios)
        .map(([nome, quantidade]) => ({
            nome,
            quantidade
        }))
        .sort((a, b) => b.quantidade - a.quantidade);

    const queixasMaisFrequentes = Object.values(frequenciaQueixas)
        .sort((a, b) => b.quantidade - a.quantidade);

    const datas = prescricoes
        .map((prescricao) => new Date(prescricao.createdAt))
        .filter((data) => !Number.isNaN(data.getTime()))
        .sort((a, b) => a - b);

    return {
        atendimentos: prescricoes.length,
        totalExercicios,
        exerciciosDiferentes: Object.keys(frequenciaExercicios).length,
        primeiroAtendimento: datas[0] || null,
        ultimoAtendimento: datas[datas.length - 1] || null,
        exerciciosMaisUsados,
        queixasMaisFrequentes,
        dataCadastro: paciente.createdAt
    };
}

function adicionarTitulo(doc, paciente) {
    doc
        .fillColor(AZUL)
        .font('Helvetica-Bold')
        .fontSize(9)
        .text(
            'CENTRO UNIVERSITÁRIO UNIFACISA - CLÍNICA ESCOLA',
            { align: 'center' }
        );

    doc
        .moveDown(0.7)
        .fontSize(17)
        .text(
            'RELATÓRIO DE ACOMPANHAMENTO FISIOTERAPÊUTICO',
            { align: 'center' }
        );

    doc.moveDown(1.5);

    doc
        .fillColor('#111827')
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(`Paciente: ${paciente.nome || '-'}`);

    doc
        .moveDown(0.25)
        .font('Helvetica')
        .fontSize(9)
        .text(`CPF: ${paciente.cpf || '-'}`);

    if (paciente.dataNascimento) {
        doc
            .moveDown(0.25)
            .text(`Data de nascimento: ${formatarData(paciente.dataNascimento)}`);
    }

    if (paciente.telefone) {
        doc
            .moveDown(0.25)
            .text(`Telefone: ${paciente.telefone}`);
    }

    const y = doc.y + 10;

    doc
        .moveTo(MARGEM, y)
        .lineTo(doc.page.width - MARGEM, y)
        .strokeColor('#cbd5e1')
        .lineWidth(1)
        .stroke();

    doc.y = y + 20;
}

function adicionarCardResumo(doc, titulo, valor, x, y, largura) {
    doc
        .save()
        .fillColor(CINZA_CLARO)
        .roundedRect(x, y, largura, 65, 8)
        .fill()
        .restore();

    doc
        .fillColor(CINZA)
        .font('Helvetica-Bold')
        .fontSize(8)
        .text(titulo, x + 8, y + 12, {
            width: largura - 16,
            align: 'center'
        });

    doc
        .fillColor('#111827')
        .font('Helvetica-Bold')
        .fontSize(17)
        .text(String(valor), x + 8, y + 31, {
            width: largura - 16,
            align: 'center'
        });
}

function adicionarResumo(doc, resumo) {
    garantirEspaco(doc, 175);

    adicionarTituloSecao(doc, 'RESUMO DO ACOMPANHAMENTO');

    const larguraTotal = obterLargura(doc);
    const gap = 10;
    const largura = (larguraTotal - gap * 2) / 3;
    const y = doc.y;

    adicionarCardResumo(doc, 'ATENDIMENTOS', resumo.atendimentos, MARGEM, y, largura);
    adicionarCardResumo(doc, 'EXERCÍCIOS PRESCRITOS', resumo.totalExercicios, MARGEM + largura + gap, y, largura);
    adicionarCardResumo(doc, 'EXERCÍCIOS DIFERENTES', resumo.exerciciosDiferentes, MARGEM + (largura + gap) * 2, y, largura);

    doc.y = y + 80;

    doc
        .fillColor('#334155')
        .font('Helvetica')
        .fontSize(9)
        .text(`Primeiro atendimento: ${formatarData(resumo.primeiroAtendimento)}`);

    doc.moveDown(0.3).text(`Último atendimento: ${formatarData(resumo.ultimoAtendimento)}`);
    doc.moveDown(0.3).text(`Paciente cadastrado em: ${formatarData(resumo.dataCadastro)}`);
    doc.moveDown(1.5);
}

function adicionarQueixas(doc, resumo) {
    adicionarTituloSecao(doc, 'QUEIXAS REGISTRADAS');

    if (resumo.queixasMaisFrequentes.length === 0) {
        garantirEspaco(doc, 30);

        doc
            .fillColor(CINZA)
            .font('Helvetica')
            .fontSize(9)
            .text('Nenhuma queixa clínica foi registrada.');

        doc.moveDown(1.5);
        return;
    }

    resumo.queixasMaisFrequentes.forEach((item) => {
        const largura = obterLargura(doc);
        const larguraTexto = largura - 24;

        doc.font('Helvetica-Bold').fontSize(9);

        const alturaTexto = medirTexto(doc, item.texto, {
            width: larguraTexto,
            font: 'Helvetica-Bold',
            fontSize: 9
        });

        const altura = Math.max(48, alturaTexto + 34);

        garantirEspaco(doc, altura + 12);

        const y = doc.y;

        doc
            .save()
            .fillColor(VERMELHO_CLARO)
            .roundedRect(MARGEM, y, largura, altura, 6)
            .fill()
            .restore();

        doc
            .fillColor('#991b1b')
            .font('Helvetica-Bold')
            .fontSize(9)
            .text(item.texto, MARGEM + 12, y + 9, {
                width: larguraTexto
            });

        doc
            .fillColor(CINZA)
            .font('Helvetica')
            .fontSize(8)
            .text(
                `Registrada em ${item.quantidade} atendimento${item.quantidade !== 1 ? 's' : ''}`,
                MARGEM + 12,
                y + altura - 18
            );

        doc.y = y + altura + 10;
    });

    doc.moveDown(0.5);
}

function adicionarExerciciosMaisUsados(doc, resumo) {
    adicionarTituloSecao(doc, 'EXERCÍCIOS MAIS UTILIZADOS');

    if (resumo.exerciciosMaisUsados.length === 0) {
        garantirEspaco(doc, 30);

        doc
            .fillColor(CINZA)
            .font('Helvetica')
            .fontSize(9)
            .text('Nenhum exercício registrado.');

        doc.moveDown(1.5);
        return;
    }

    resumo.exerciciosMaisUsados.slice(0, 10).forEach((item, indice) => {
        const titulo = `${indice + 1}. ${item.nome}`;
        const descricao = `Prescrito em ${item.quantidade} atendimento${item.quantidade !== 1 ? 's' : ''}`;

        doc.font('Helvetica-Bold').fontSize(9);

        const alturaTitulo = medirTexto(doc, titulo, {
            font: 'Helvetica-Bold',
            fontSize: 9
        });

        garantirEspaco(doc, alturaTitulo + 35);

        doc
            .fillColor('#111827')
            .font('Helvetica-Bold')
            .fontSize(9)
            .text(titulo);

        doc
            .moveDown(0.15)
            .fillColor(CINZA)
            .font('Helvetica')
            .fontSize(8)
            .text(descricao);

        doc.moveDown(0.7);
    });

    doc.moveDown(0.5);
}

function adicionarTextoComTitulo(doc, titulo, texto, cor = '#111827') {
    if (!texto) {
        return;
    }

    const largura = obterLargura(doc);

    doc.font('Helvetica').fontSize(9);

    const alturaTexto = medirTexto(doc, texto, {
        width: largura,
        font: 'Helvetica',
        fontSize: 9,
        lineGap: 2
    });

    garantirEspaco(doc, Math.min(alturaTexto + 35, 100));

    doc
        .fillColor(cor)
        .font('Helvetica-Bold')
        .fontSize(9)
        .text(titulo);

    doc
        .moveDown(0.2)
        .fillColor('#111827')
        .font('Helvetica')
        .fontSize(9)
        .text(String(texto), {
            width: largura,
            lineGap: 2
        });

    doc.moveDown(0.7);
}

function adicionarOrientacoes(doc, texto) {
    if (!texto) {
        return;
    }

    const largura = obterLargura(doc);
    const larguraTexto = largura - 24;

    doc.font('Helvetica').fontSize(8);

    const alturaTexto = medirTexto(doc, texto, {
        width: larguraTexto,
        font: 'Helvetica',
        fontSize: 8
    });

    const altura = alturaTexto + 34;
    const limiteDisponivel = doc.page.height - doc.page.margins.bottom - doc.y;

    if (altura > limiteDisponivel) {
        if (limiteDisponivel < 65) {
            doc.addPage();
        } else {
            doc
                .fillColor('#166534')
                .font('Helvetica-Bold')
                .fontSize(8)
                .text('Orientações ao paciente');

            doc
                .moveDown(0.2)
                .fillColor('#334155')
                .font('Helvetica')
                .fontSize(8)
                .text(texto, {
                    width: largura,
                    lineGap: 2
                });

            doc.moveDown(0.7);
            return;
        }
    }

    const y = doc.y;

    doc
        .save()
        .fillColor(VERDE_CLARO)
        .roundedRect(MARGEM, y, largura, altura, 6)
        .fill()
        .restore();

    doc
        .fillColor('#166534')
        .font('Helvetica-Bold')
        .fontSize(8)
        .text('Orientações ao paciente', MARGEM + 12, y + 9);

    doc
        .fillColor('#334155')
        .font('Helvetica')
        .fontSize(8)
        .text(texto, MARGEM + 12, y + 22, {
            width: larguraTexto,
            lineGap: 1
        });

    doc.y = y + altura + 8;
}

function adicionarLinhaDoTempo(doc, prescricoes) {
    adicionarTituloSecao(doc, 'EVOLUÇÃO DOS ATENDIMENTOS');

    if (prescricoes.length === 0) {
        garantirEspaco(doc, 30);

        doc
            .fillColor(CINZA)
            .font('Helvetica')
            .fontSize(9)
            .text('Nenhum atendimento registrado.');

        return;
    }

    prescricoes.forEach((prescricao, indice) => {
        garantirEspaco(doc, 55);

        const largura = obterLargura(doc);
        const y = doc.y;

        doc
            .save()
            .fillColor(AZUL_CLARO)
            .roundedRect(MARGEM, y, largura, 32, 6)
            .fill()
            .restore();

        doc
            .fillColor(AZUL)
            .font('Helvetica-Bold')
            .fontSize(9)
            .text(
                `Atendimento ${indice + 1} — ${formatarDataHora(prescricao.createdAt)}`,
                MARGEM + 12,
                y + 10,
                { width: largura - 24 }
            );

        doc.y = y + 45;

        adicionarTextoComTitulo(doc, 'Queixa / Sintomas', prescricao.queixa, '#991b1b');

        garantirEspaco(doc, 30);

        doc
            .fillColor(AZUL)
            .font('Helvetica-Bold')
            .fontSize(9)
            .text('Exercícios prescritos');

        doc.moveDown(0.3);

        const exercicios = Array.isArray(prescricao.exercicios)
            ? prescricao.exercicios
            : [];

        if (exercicios.length === 0) {
            garantirEspaco(doc, 20);

            doc
                .fillColor(CINZA)
                .font('Helvetica')
                .fontSize(8)
                .text('Nenhum exercício informado.');

            doc.moveDown(0.5);
        } else {
            exercicios.forEach((item) => {
                const nome = item.exercicio?.nome || 'Exercício';
                const dosagem = item.dosagem || 'Dosagem não informada';
                const texto = `• ${nome} — ${dosagem}`;

                doc.font('Helvetica').fontSize(8);

                const altura = medirTexto(doc, texto, {
                    font: 'Helvetica',
                    fontSize: 8,
                    lineGap: 2
                });

                garantirEspaco(doc, altura + 8);

                doc
                    .fillColor('#111827')
                    .font('Helvetica')
                    .fontSize(8)
                    .text(texto, {
                        width: largura - 5,
                        indent: 5,
                        lineGap: 2
                    });
            });

            doc.moveDown(0.5);
        }

        adicionarOrientacoes(doc, prescricao.orientacoes);

        doc.moveDown(0.8);
    });
}

function adicionarRodape(doc) {
    garantirEspaco(doc, 120);

    const centro = doc.page.width / 2;

    doc.moveDown(2);

    doc
        .moveTo(centro - 170, doc.y)
        .lineTo(centro + 170, doc.y)
        .strokeColor('#111827')
        .lineWidth(1)
        .stroke();

    doc
        .moveDown(0.4)
        .fillColor('#111827')
        .font('Helvetica-Bold')
        .fontSize(8)
        .text('ASSINATURA E CARIMBO DO PROFISSIONAL', { align: 'center' });

    doc
        .font('Helvetica-Oblique')
        .fontSize(7)
        .text('CENTRO UNIVERSITÁRIO UNIFACISA - CLÍNICA ESCOLA', { align: 'center' });

    doc
        .moveDown(0.4)
        .fillColor(CINZA)
        .font('Helvetica')
        .fontSize(7)
        .text(`Relatório emitido em ${formatarData(new Date())}`, { align: 'center' });
}

function validarStream(stream) {
    if (!stream || typeof stream.write !== 'function') {
        throw new Error('Stream de saída do PDF inválido.');
    }
}

export function gerarRelatorioPaciente(paciente, prescricoes, stream) {
    if (!paciente || typeof paciente !== 'object') {
        throw new Error('Dados do paciente não foram informados.');
    }

    if (!Array.isArray(prescricoes)) {
        throw new Error('A lista de prescrições deve ser um array.');
    }

    validarStream(stream);

    const doc = new PDFDocument({
        size: 'A4',
        margins: {
            top: 55,
            bottom: 65,
            left: MARGEM,
            right: MARGEM
        },
        bufferPages: false
    });

    doc.pipe(stream);

    const prescricoesOrdenadas = [...prescricoes].sort((a, b) => {
        const dataA = new Date(a.createdAt).getTime();
        const dataB = new Date(b.createdAt).getTime();

        if (Number.isNaN(dataA)) {
            return 1;
        }

        if (Number.isNaN(dataB)) {
            return -1;
        }

        return dataA - dataB;
    });

    const resumo = calcularResumo(paciente, prescricoesOrdenadas);

    adicionarTitulo(doc, paciente);
    adicionarResumo(doc, resumo);
    adicionarQueixas(doc, resumo);
    adicionarExerciciosMaisUsados(doc, resumo);
    adicionarLinhaDoTempo(doc, prescricoesOrdenadas);
    adicionarRodape(doc);

    doc.end();

    return doc;
}

function adicionarTituloPrescricao(doc) {
    doc
        .fillColor(AZUL)
        .font('Helvetica-Bold')
        .fontSize(9)
        .text('CENTRO UNIVERSITÁRIO UNIFACISA - CLÍNICA ESCOLA', {
            align: 'center'
        });

    doc
        .moveDown(0.7)
        .fontSize(17)
        .text('PRESCRIÇÃO FISIOTERAPÊUTICA', {
            align: 'center'
        });

    doc.moveDown(1.5);
}

function adicionarDadosPacientePrescricao(doc, paciente) {
    doc
        .fillColor('#111827')
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(`Paciente: ${paciente?.nome || '-'}`);

    doc
        .moveDown(0.25)
        .font('Helvetica')
        .fontSize(9)
        .text(`CPF: ${paciente?.cpf || '-'}`);

    if (paciente?.dataNascimento) {
        doc
            .moveDown(0.25)
            .text(`Data de nascimento: ${formatarData(paciente.dataNascimento)}`);
    }

    if (paciente?.telefone) {
        doc
            .moveDown(0.25)
            .text(`Telefone: ${paciente.telefone}`);
    }

    const y = doc.y + 10;

    doc
        .moveTo(MARGEM, y)
        .lineTo(doc.page.width - MARGEM, y)
        .strokeColor('#cbd5e1')
        .lineWidth(1)
        .stroke();

    doc.y = y + 20;
}

function adicionarExerciciosPrescricao(doc, exercicios) {
    adicionarTituloSecao(doc, 'EXERCÍCIOS PRESCRITOS');

    if (!Array.isArray(exercicios) || exercicios.length === 0) {
        doc
            .fillColor(CINZA)
            .font('Helvetica')
            .fontSize(9)
            .text('Nenhum exercício informado.');

        doc.moveDown(1);
        return;
    }

    exercicios.forEach((item, indice) => {
        const nome = item.exercicio?.nome || 'Exercício';
        const categoria = item.exercicio?.categoria;
        const dosagem = item.dosagem || 'Dosagem não informada';
        const titulo = `${indice + 1}. ${nome}`;

        doc.font('Helvetica-Bold').fontSize(10);

        const alturaTitulo = medirTexto(doc, titulo, {
            font: 'Helvetica-Bold',
            fontSize: 10
        });

        const alturaDosagem = medirTexto(doc, dosagem, {
            font: 'Helvetica',
            fontSize: 9
        });

        const alturaCategoria = categoria
            ? medirTexto(doc, `Categoria: ${categoria}`, {
                font: 'Helvetica',
                fontSize: 8
            })
            : 0;

        const altura = alturaTitulo + alturaDosagem + alturaCategoria + 34;

        garantirEspaco(doc, altura);

        const y = doc.y;

        doc
            .save()
            .fillColor(CINZA_CLARO)
            .roundedRect(MARGEM, y, obterLargura(doc), altura, 7)
            .fill()
            .restore();

        doc
            .fillColor(AZUL)
            .font('Helvetica-Bold')
            .fontSize(10)
            .text(titulo, MARGEM + 12, y + 9, {
                width: obterLargura(doc) - 24
            });

        let yTexto = doc.y + 4;

        doc
            .fillColor('#111827')
            .font('Helvetica')
            .fontSize(9)
            .text(dosagem, MARGEM + 12, yTexto, {
                width: obterLargura(doc) - 24,
                lineGap: 2
            });

        yTexto = doc.y + 4;

        if (categoria) {
            doc
                .fillColor(CINZA)
                .font('Helvetica')
                .fontSize(8)
                .text(`Categoria: ${categoria}`, MARGEM + 12, yTexto, {
                    width: obterLargura(doc) - 24
                });
        }

        doc.y = y + altura + 10;
    });
}

function adicionarInformacaoPrescricao(doc, titulo, texto, cor = '#111827') {
    if (!texto) {
        return;
    }

    const largura = obterLargura(doc);
    const alturaTexto = medirTexto(doc, texto, {
        width: largura,
        font: 'Helvetica',
        fontSize: 9,
        lineGap: 2
    });

    garantirEspaco(doc, Math.min(alturaTexto + 40, 100));

    doc
        .fillColor(cor)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(titulo);

    doc
        .moveDown(0.3)
        .fillColor('#111827')
        .font('Helvetica')
        .fontSize(9)
        .text(String(texto), {
            width: largura,
            lineGap: 2
        });

    doc.moveDown(0.8);
}

function adicionarRodapePrescricao(doc) {
    garantirEspaco(doc, 100);

    doc.moveDown(2);

    const centro = doc.page.width / 2;

    doc
        .moveTo(centro - 170, doc.y)
        .lineTo(centro + 170, doc.y)
        .strokeColor('#111827')
        .lineWidth(1)
        .stroke();

    doc
        .moveDown(0.4)
        .fillColor('#111827')
        .font('Helvetica-Bold')
        .fontSize(8)
        .text('ASSINATURA E CARIMBO DO PROFISSIONAL', {
            align: 'center'
        });

    doc
        .font('Helvetica-Oblique')
        .fontSize(7)
        .text('CENTRO UNIVERSITÁRIO UNIFACISA - CLÍNICA ESCOLA', {
            align: 'center'
        });

    doc
        .moveDown(0.4)
        .fillColor(CINZA)
        .font('Helvetica')
        .fontSize(7)
        .text(`Prescrição emitida em ${formatarData(new Date())}`, {
            align: 'center'
        });
}

export function gerarPdfPrescricao(prescricao, stream) {
    if (!prescricao || typeof prescricao !== 'object') {
        throw new Error('Dados da prescrição não foram informados.');
    }

    validarStream(stream);

    const paciente = prescricao.paciente || {};

    const doc = new PDFDocument({
        size: 'A4',
        margins: {
            top: 55,
            bottom: 65,
            left: MARGEM,
            right: MARGEM
        }
    });

    doc.pipe(stream);

    adicionarTituloPrescricao(doc);
    adicionarDadosPacientePrescricao(doc, paciente);
    adicionarInformacaoPrescricao(
        doc,
        'QUEIXA / SINTOMAS',
        prescricao.queixa,
        '#991b1b'
    );
    adicionarExerciciosPrescricao(doc, prescricao.exercicios);
    adicionarInformacaoPrescricao(
        doc,
        'ORIENTAÇÕES AO PACIENTE',
        prescricao.orientacoes,
        '#166534'
    );
    adicionarRodapePrescricao(doc);

    doc.end();

    return doc;
}