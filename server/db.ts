import pg from 'pg';
import {readFile} from 'node:fs/promises';
export const pool=new pg.Pool({connectionString:process.env.DATABASE_URL || 'postgresql://periodika:periodika@127.0.0.1:55432/periodika',max:10});
export async function migrate(){await pool.query(await readFile(new URL('../server/schema.sql',import.meta.url),'utf8'));}
export async function transaction<T>(fn:(q:pg.PoolClient)=>Promise<T>):Promise<T>{
 const q=await pool.connect();try{await q.query('BEGIN');const value=await fn(q);await q.query('COMMIT');return value;}catch(e){await q.query('ROLLBACK');throw e;}finally{q.release();}
}
