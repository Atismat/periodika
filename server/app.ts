import express,{type Request,type Response,type NextFunction} from 'express';
import helmet from 'helmet';
import {z,ZodError} from 'zod';
import path from 'node:path';
import {pool} from './db.js';
import {CatalogRepository,SubscriptionRepository} from './repositories.js';
import {SubscriptionService} from './services.js';
import {AppError,effectiveStatus} from './domain.js';
import {hashPassword,verifyPassword,tokenHash,newToken} from './security.js';
type User={id:number,email:string,name:string,role:string};
declare global {namespace Express {interface Request{user?:User}}}
const id=z.coerce.number().int().positive(),months=z.number().int().min(1).max(24);
const credentials=z.object({email:z.email().max(254).transform(v=>v.toLowerCase()),password:z.string().min(8).max(128)});
const publication=z.object({title:z.string().trim().min(2).max(120),kind:z.enum(['magazine','newspaper']),category:z.string().trim().min(2).max(60),description:z.string().trim().min(5).max(1500),price:z.number().int().min(1).max(10000000),active:z.boolean().default(true)});
export function createApp(){
 const app=express();app.disable('x-powered-by');app.use(helmet());app.use(express.json({limit:'32kb'}));
 // Fixed-size local limiter: adequate for a single-instance teaching deployment.
 const attempts=new Map<string,{n:number,until:number}>();
 app.use('/api/auth',(req,res,next)=>{const key=req.ip||'local';const now=Date.now();for(const [k,v]of attempts)if(v.until<now)attempts.delete(k);const v=attempts.get(key)||{n:0,until:now+60000};v.n++;attempts.set(key,v);if(v.n>30)return res.status(429).json({error:'Слишком много попыток. Повторите через минуту'});next();});
 app.get('/api/health',async(_req,res)=>{await pool.query('SELECT 1');res.json({status:'ok'});});
 app.post('/api/auth/register',async(req,res)=>{const data=credentials.extend({name:z.string().trim().min(2).max(80)}).parse(req.body);const u=(await pool.query('INSERT INTO users(email,name,password_hash) VALUES($1,$2,$3) RETURNING id,email,name,role',[data.email,data.name,await hashPassword(data.password)])).rows[0];res.status(201).json(u);});
 app.post('/api/auth/login',async(req,res)=>{const data=credentials.parse(req.body);const user=(await pool.query('SELECT * FROM users WHERE email=$1',[data.email])).rows[0];if(!user||!await verifyPassword(data.password,user.password_hash))throw new AppError(401,'Неверный email или пароль');const token=newToken();await pool.query('INSERT INTO sessions(token_hash,user_id) VALUES($1,$2)',[tokenHash(token),user.id]);res.json({token,user:{id:user.id,email:user.email,name:user.name,role:user.role}});});
 app.get('/api/publications',async(req,res)=>{const query=z.object({search:z.string().max(120).default(''),kind:z.enum(['','magazine','newspaper']).default(''),page:z.coerce.number().int().min(1).max(10000).default(1)}).parse(req.query);res.json(await new CatalogRepository(pool).list(query.search,query.kind,query.page));});
 app.use('/api',async(req,_res,next)=>{const token=req.headers.authorization?.replace(/^Bearer /,'');if(!token)throw new AppError(401,'Войдите в личный кабинет');const user=(await pool.query('SELECT u.id,u.email,u.name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE token_hash=$1 AND expires_at>now()',[tokenHash(token)])).rows[0];if(!user)throw new AppError(401,'Сессия истекла');req.user=user;next();});
 app.get('/api/me',(req,res)=>res.json(req.user));
 app.post('/api/logout',async(req,res)=>{await pool.query('DELETE FROM sessions WHERE token_hash=$1',[tokenHash(req.headers.authorization!.slice(7))]);res.status(204).end();});
 app.get('/api/subscriptions',async(req,res)=>{const rows=await new SubscriptionRepository(pool).list(req.user!.id);res.json(rows.map(s=>({...s,effective_status:effectiveStatus(s)})));});
 app.get('/api/subscriptions/:id/events',async(req,res)=>{const sid=id.parse(req.params.id);const s=(await pool.query('SELECT user_id FROM subscriptions WHERE id=$1',[sid])).rows[0];if(!s||s.user_id!==req.user!.id)throw new AppError(404,'Подписка не найдена');res.json(await new SubscriptionRepository(pool).events(sid));});
 const service=new SubscriptionService();
 const key=(req:Request)=>z.string().min(8).max(100).parse(req.headers['idempotency-key']);
 app.post('/api/subscriptions',async(req,res)=>{const data=z.object({publicationId:id,months,address:z.string().trim().min(10).max(500)}).parse(req.body);res.status(201).json(await service.execute(req.user!.id,key(req),{action:'create',...data}));});
 app.post('/api/subscriptions/:id/renew',async(req,res)=>{const data=z.object({months}).parse(req.body);res.json(await service.execute(req.user!.id,key(req),{action:'renew',id:id.parse(req.params.id),months:data.months}));});
 app.post('/api/subscriptions/:id/cancel',async(req,res)=>{res.json(await service.execute(req.user!.id,key(req),{action:'cancel',id:id.parse(req.params.id)}));});
 const admin=(req:Request,_res:Response,next:NextFunction)=>{if(req.user!.role!=='admin')throw new AppError(403,'Доступ только администратору');next();};
 app.get('/api/admin/publications',admin,async(_req,res)=>res.json((await pool.query('SELECT * FROM publications ORDER BY id')).rows));
 app.post('/api/admin/publications',admin,async(req,res)=>{const d=publication.parse(req.body);res.status(201).json((await pool.query('INSERT INTO publications(title,kind,category,description,price,active) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[d.title,d.kind,d.category,d.description,d.price,d.active])).rows[0]);});
 app.put('/api/admin/publications/:id',admin,async(req,res)=>{const d=publication.parse(req.body);const r=await pool.query('UPDATE publications SET title=$1,kind=$2,category=$3,description=$4,price=$5,active=$6 WHERE id=$7 RETURNING *',[d.title,d.kind,d.category,d.description,d.price,d.active,id.parse(req.params.id)]);if(!r.rowCount)throw new AppError(404,'Издание не найдено');res.json(r.rows[0]);});
 app.use('/api',(_req,_res)=>{throw new AppError(404,'Маршрут не найден');});
 app.use(express.static(path.resolve('dist/client')));
 app.get('/{*path}',(_req,res)=>res.sendFile(path.resolve('dist/client/index.html')));
 app.use((err:any,_req:Request,res:Response,_next:NextFunction)=>{if(err instanceof ZodError)return res.status(400).json({error:'Проверьте заполнение полей',details:err.issues.map(i=>({field:i.path.join('.'),message:i.message}))});if(err instanceof AppError)return res.status(err.status).json({error:err.message});if(err.code==='23505')return res.status(409).json({error:'Такая запись уже существует'});if(err.type==='entity.parse.failed')return res.status(400).json({error:'Некорректный JSON'});console.error(err);res.status(500).json({error:'Внутренняя ошибка сервера'});});
 return app;
}
