import { resolve } from 'node:path';
import { cwd } from 'node:process';

export const uiAuthStatePath = resolve(cwd(), 'playwright/.auth/user.json');
