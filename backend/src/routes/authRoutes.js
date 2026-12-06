
import { Router } from 'express';

import {
    registrar,
    login
} from '../controllers/authController.js';
import { limitarTentativasLogin } from '../middleware/limiteLogin.js';

const router = Router();

router.post('/register', registrar);
router.post('/login', limitarTentativasLogin, login);

export default router;