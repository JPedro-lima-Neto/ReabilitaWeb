
import jwt from 'jsonwebtoken';

export function auth(req, res, next) {
    const secret = process.env.JWT_SECRET;

    if (!secret) {
        return res.status(500).json({
            erro: 'Configuração de autenticação indisponível.'
        });
    }

    const authorization = req.headers.authorization;

    if (!authorization) {
        return res.status(401).json({
            erro: 'Token não informado.'
        });
    }

    const partes = authorization.trim().split(/\s+/);

    if (
        partes.length !== 2 ||
        partes[0] !== 'Bearer' ||
        !partes[1]
    ) {
        return res.status(401).json({
            erro: 'Formato do token inválido.'
        });
    }

    try {
        const payload = jwt.verify(partes[1], secret);

        if (!payload || typeof payload !== 'object') {
            return res.status(401).json({
                erro: 'Token inválido ou expirado.'
            });
        }

        req.usuario = payload;

        return next();
    } catch {
        return res.status(401).json({
            erro: 'Token inválido ou expirado.'
        });
    }
}