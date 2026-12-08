import {randomBytes,scrypt as scryptCallback,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(scryptCallback);
export async function hashPassword(password:string){const salt=randomBytes(16).toString('hex');return salt+':'+(await scrypt(password,salt,64) as Buffer).toString('hex');}
export async function verifyPassword(password:string,encoded:string){const [salt,value]=encoded.split(':');const actual=await scrypt(password,salt,64) as Buffer;return timingSafeEqual(actual,Buffer.from(value,'hex'));}
export const tokenHash=(v:string)=>createHash('sha256').update(v).digest('hex');
export const newToken=()=>randomBytes(32).toString('hex');
