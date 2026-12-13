const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'mitagi_dev_secret_change_in_prod';

function requireAuth(req, res, next) {
    const token = req.cookies?.mitagi_token;
    if (!token) {
        return res.status(401).json({ error: 'No autorizado: Token no proporcionado' });
    }
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ error: 'No autorizado: Token inválido o expirado' });
    }
}

function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({ error: 'Prohibido: Permisos insuficientes' });
        }
        next();
    };
}

module.exports = {
    requireAuth,
    requireRole,
    JWT_SECRET
};
