import { Router } from 'express';
import * as userService from '../services/userService.js';

const router = Router();

router.get('/', userService.getUsers);
router.post('/', userService.createUser);
router.delete('/:id', userService.deleteUser);

export default router;
