// Limita tentativas de login com senha errada.
// Regra: após MAX_FALHAS falhas em JANELA_MS para o mesmo IP e e-mail,
// novas tentativas são bloqueadas até o fim da janela.
// Os contadores ficam em memória e são zerados quando o servidor reinicia.

const MAX_FALHAS = 5;
const JANELA_MS = 15 * 60 * 1000;

const tentativas = new Map();

function chaveDaTentativa(req) {
    const email = String(req.body?.email || '').trim().toLowerCase();
    return `${req.ip}|${email}`;
}

function obterRegistro(chave) {
    const registro = tentativas.get(chave);

    if (registro && registro.expiraEm <= Date.now()) {
        tentativas.delete(chave);
        return null;
    }

    return registro || null;
}

export function limitarTentativasLogin(req, res, next) {
    const chave = chaveDaTentativa(req);
    const registro = obterRegistro(chave);

    if (registro && registro.falhas >= MAX_FALHAS) {
        const minutos = Math.ceil((registro.expiraEm - Date.now()) / 60000);

        res.set('Retry-After', String(minutos * 60));

        return res.status(429).json({
            erro: `Muitas tentativas de login. Tente novamente em ${minutos} minuto(s).`
        });
    }

    res.on('finish', () => {
        if (res.statusCode === 401) {
            const atual = obterRegistro(chave) || {
                falhas: 0,
                expiraEm: Date.now() + JANELA_MS
            };

            atual.falhas += 1;
            tentativas.set(chave, atual);
        } else if (res.statusCode === 200) {
            tentativas.delete(chave);
        }
    });

    return next();
}

// Limpeza periódica para a memória não crescer sem limite.
setInterval(() => {
    const agora = Date.now();

    for (const [chave, registro] of tentativas) {
        if (registro.expiraEm <= agora) {
            tentativas.delete(chave);
        }
    }
}, JANELA_MS).unref();
