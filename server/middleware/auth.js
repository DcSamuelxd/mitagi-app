const jwt = require('jsonwebtoken');
const { db } = require('../db');
const { getJwtSecret } = require('../security');

const JWT_SECRET = getJwtSecret();

function requireAuth(req, res, next) {
    const token = req.cookies?.mitagi_token;
    if (!token) {
        return res.status(401).json({ error: 'No autorizado: Token no proporcionado' });
    }
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        if (decoded.purpose) throw new Error('bad token purpose');
        const row = db.prepare('SELECT id, username, full_name, role, active, must_change_password, token_version FROM users WHERE id = ?').get(decoded.id);
        if (!row || !row.active || (decoded.tv && (row.token_version || 1) !== decoded.tv)) {
            return res.status(401).json({ error: 'No autorizado: sesión revocada o inactiva' });
        }
        req.user = {
            id: row.id,
            username: row.username,
            full_name: row.full_name,
            role: row.role,
            must_change_password: !!row.must_change_password
        };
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
