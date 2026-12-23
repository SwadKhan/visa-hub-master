const { createRemoteJWKSet, jwtVerify } = require('jose');

// The Firebase project whose signed-in users may call this API.
const projectId = process.env.FIREBASE_PROJECT_ID || 'visa-hub-8885f';

const googleKeys = createRemoteJWKSet(
    new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

// Accepts only a valid Firebase ID token and sets req.userEmail from it.
async function requireUser(req, res, next) {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) {
        return res.status(401).send({ error: 'Please log in' });
    }
    try {
        const { payload } = await jwtVerify(token, googleKeys, {
            issuer: `https://securetoken.google.com/${projectId}`,
            audience: projectId,
            algorithms: ['RS256'],
        });
        if (!payload.sub || !payload.email) {
            return res.status(401).send({ error: 'Please log in' });
        }
        req.userEmail = payload.email;
    } catch (error) {
        return res.status(401).send({ error: 'Please log in again' });
    }
    next();
}

module.exports = { requireUser };
